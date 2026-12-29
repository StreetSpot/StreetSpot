import "server-only"

import { createSign } from "node:crypto"

type GoogleServiceAccount = {
  client_email: string
  private_key: string
  token_uri?: string
}

type GoogleTokenResponse = { access_token: string; expires_in: number; token_type: string }
type GoogleApiError = { error?: { message?: string; status?: string } }

let cachedAccessToken: { value: string; expiresAt: number } | null = null

function getServiceAccount(): GoogleServiceAccount {
  const raw = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON
    || process.env.ANDROID_PUBLISHER_SERVICE_ACCOUNT_JSON
    || (process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_BASE64
      ? Buffer.from(process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_BASE64, "base64").toString("utf8")
      : "")
  if (!raw) throw new Error("Google Play service-account credentials are not configured")
  let account: GoogleServiceAccount
  try {
    account = JSON.parse(raw) as GoogleServiceAccount
  } catch {
    throw new Error("Google Play service-account credentials are invalid JSON")
  }
  if (!account.client_email || !account.private_key) {
    throw new Error("Google Play service-account credentials are incomplete")
  }
  return account
}

async function getAccessToken(): Promise<string> {
  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now() + 60_000) return cachedAccessToken.value
  const account = getServiceAccount()
  const now = Math.floor(Date.now() / 1000)
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url")
  const unsigned = [
    encode({ alg: "RS256", typ: "JWT" }),
    encode({ iss: account.client_email, scope: "https://www.googleapis.com/auth/androidpublisher", aud: account.token_uri || "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }),
  ].join(".")
  const signer = createSign("RSA-SHA256")
  signer.update(unsigned)
  signer.end()
  const assertion = unsigned + "." + signer.sign(account.private_key, "base64url")
  const response = await fetch(account.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  })
  if (!response.ok) throw new Error("Google OAuth token exchange failed")
  const result = await response.json() as GoogleTokenResponse
  cachedAccessToken = { value: result.access_token, expiresAt: Date.now() + result.expires_in * 1000 }
  return result.access_token
}

export type VerifiedGooglePlayPurchase = {
  productId: string
  productType: "subscription" | "one_time"
  status: "pending" | "active" | "past_due" | "canceled" | "inactive" | "refunded" | "revoked"
  rawState: string
  currentPeriodEnd: string | null
  autoRenewing: boolean | null
  cancelAtPeriodEnd: boolean
  acknowledged: boolean
  orderId: string | null
  canceledAt: string | null
  refundedAt: string | null
  revocationReason: string | null
}

async function playApi<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getAccessToken()
  const response = await fetch("https://androidpublisher.googleapis.com/androidpublisher/v3/applications/"
    + encodeURIComponent(process.env.GOOGLE_PLAY_PACKAGE_NAME || "com.plainjane.streetspot") + path, {
    ...init,
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
    signal: init?.signal ?? AbortSignal.timeout(15_000),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => null) as GoogleApiError | null
    const detail = error?.error?.status || error?.error?.message || response.statusText
    throw new Error("Google Play Developer API rejected the request (" + response.status + "): " + detail)
  }
  if (response.status === 204) return undefined as T
  return await response.json() as T
}

type SubscriptionV2 = {
  subscriptionState?: string
  acknowledgementState?: string
  latestOrderId?: string
  canceledStateContext?: { userInitiatedCancellation?: { cancelTime?: string } }
  lineItems?: Array<{
    productId?: string
    expiryTime?: string
    autoRenewingPlan?: { autoRenewEnabled?: boolean }
  }>
}

type ProductPurchase = {
  purchaseState?: number
  acknowledgementState?: number
  orderId?: string
  purchaseTimeMillis?: string
  consumptionState?: number
}

export async function verifyGooglePlayPurchase(productId: string, purchaseToken: string, type: "subscription" | "one_time"): Promise<VerifiedGooglePlayPurchase> {
  if (type === "subscription") {
    const result = await playApi<SubscriptionV2>(
      "/purchases/subscriptionsv2/tokens/" + encodeURIComponent(purchaseToken),
    )
    const line = result.lineItems?.find(item => item.productId === productId) ?? result.lineItems?.[0]
    if (!line || (line.productId && line.productId !== productId)) {
      throw new Error("The Google Play purchase token does not match the requested subscription product")
    }
    const expiry = line.expiryTime ?? null
    const expiryMs = expiry ? Date.parse(expiry) : 0
    const state = result.subscriptionState || "UNKNOWN"
    const expired = state === "SUBSCRIPTION_STATE_EXPIRED" || (expiryMs > 0 && expiryMs <= Date.now())
    const missingExpiry = !expiry || !Number.isFinite(expiryMs)
    const grace = state === "SUBSCRIPTION_STATE_IN_GRACE_PERIOD"
    const canceled = state === "SUBSCRIPTION_STATE_CANCELED"
    const paused = state === "SUBSCRIPTION_STATE_PAUSED" || state === "SUBSCRIPTION_STATE_ON_HOLD"
    const pending = state === "SUBSCRIPTION_STATE_PENDING"
    const recognizedActive = state === "SUBSCRIPTION_STATE_ACTIVE" || canceled
    const autoRenew = line.autoRenewingPlan?.autoRenewEnabled ?? !canceled
    return {
      productId, productType: "subscription",
      status: pending ? "pending" : expired || missingExpiry || paused || state === "SUBSCRIPTION_STATE_PENDING_PURCHASE_CANCELED" || (!recognizedActive && !grace) ? "inactive" : grace ? "past_due" : "active",
      rawState: state, currentPeriodEnd: expiry, autoRenewing: autoRenew,
      cancelAtPeriodEnd: canceled || !autoRenew,
      acknowledged: result.acknowledgementState === "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED",
      orderId: result.latestOrderId ?? null,
      canceledAt: result.canceledStateContext?.userInitiatedCancellation?.cancelTime ?? null,
      refundedAt: null, revocationReason: expired ? "subscription_expired" : paused ? "subscription_paused" : null,
    }
  }

  const result = await playApi<ProductPurchase>(
    "/purchases/products/" + encodeURIComponent(productId) + "/tokens/" + encodeURIComponent(purchaseToken),
  )
  const state = result.purchaseState === 0 ? "PURCHASED" : result.purchaseState === 2 ? "PENDING" : "CANCELED"
  const purchased = result.purchaseState === 0
  const refunded = result.purchaseState === 1
  return {
    productId, productType: "one_time",
    status: purchased ? "active" : refunded ? "refunded" : result.purchaseState === 2 ? "pending" : "inactive",
    rawState: state, currentPeriodEnd: null, autoRenewing: null,
    cancelAtPeriodEnd: false,
    acknowledged: result.acknowledgementState === 1,
    orderId: result.orderId ?? null,
    canceledAt: null,
    refundedAt: refunded ? new Date().toISOString() : null,
    revocationReason: refunded ? "google_play_purchase_canceled" : null,
  }
}

export async function acknowledgeGooglePlayPurchase(productId: string, purchaseToken: string, type: "subscription" | "one_time") {
  if (type === "subscription") {
    await playApi(
      "/purchases/subscriptions/" + encodeURIComponent(productId) + "/tokens/" + encodeURIComponent(purchaseToken) + ":acknowledge",
      { method: "POST", body: JSON.stringify({}) },
    )
  } else {
    await playApi(
      "/purchases/products/" + encodeURIComponent(productId) + "/tokens/" + encodeURIComponent(purchaseToken) + ":acknowledge",
      { method: "POST", body: JSON.stringify({}) },
    )
  }
}

export function isGooglePlayCredentialsConfigured() {
  return Boolean(process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON || process.env.ANDROID_PUBLISHER_SERVICE_ACCOUNT_JSON || process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_BASE64)
}

export async function isGooglePlayServiceAccountValid() {
  try {
    await getAccessToken()
    return true
  } catch (error) {
    console.error("[google-play] service-account preflight failed", error instanceof Error ? error.message : "unknown error")
    return false
  }
}
