import { createVerify } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { errorResponse, supabaseServiceFetch } from "@/lib/supabase-admin"
import { acknowledgeGooglePlayPurchase, isGooglePlayCredentialsConfigured, verifyGooglePlayPurchase } from "@/lib/google-play-billing"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type PurchaseRecord = {
  user_id: string
  feature: string
  product_id: string
  product_type: "subscription" | "one_time"
  purchase_token: string
  event_id: string | null
}

let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null

async function verifyPubSubOidc(request: NextRequest) {
  const audience = process.env.GOOGLE_PLAY_RTDN_AUDIENCE
  const expectedEmail = process.env.GOOGLE_PLAY_RTDN_SERVICE_ACCOUNT_EMAIL
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!audience || !expectedEmail || !token) return false

  const parts = token.split(".")
  if (parts.length !== 3) return false
  let header: { kid?: string; alg?: string }
  let claims: { iss?: string; aud?: string; exp?: number; email?: string; email_verified?: boolean }
  try {
    header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")) as typeof header
    claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as typeof claims
  } catch { return false }
  if (header.alg !== "RS256" || !header.kid) return false
  if (!["accounts.google.com", "https://accounts.google.com"].includes(claims.iss || "")) return false
  if (claims.aud !== audience || claims.email !== expectedEmail || claims.email_verified !== true) return false
  if (!claims.exp || claims.exp <= Math.floor(Date.now() / 1000)) return false

  try {
    if (!cachedGoogleCerts || cachedGoogleCerts.expiresAt < Date.now()) {
      const response = await fetch("https://www.googleapis.com/oauth2/v1/certs", { cache: "no-store", signal: AbortSignal.timeout(8000) })
      if (!response.ok) return false
      const certs = await response.json() as Record<string, string>
      const cacheControl = response.headers.get("cache-control") || ""
      const maxAge = Number(cacheControl.match(/max-age=(\d+)/)?.[1] || "300")
      cachedGoogleCerts = { certs, expiresAt: Date.now() + maxAge * 1000 }
    }
    const cert = cachedGoogleCerts.certs[header.kid]
    if (!cert) return false
    const verifier = createVerify("RSA-SHA256")
    verifier.update(parts[0] + "." + parts[1])
    verifier.end()
    return verifier.verify(cert, Buffer.from(parts[2], "base64url"))
  } catch { return false }
}

export async function POST(request: NextRequest) {
  try {
    if (process.env.GOOGLE_PLAY_BILLING_ENABLED !== "true" || !isGooglePlayCredentialsConfigured()) {
      return NextResponse.json({ ok: false, error: "Google Play RTDN is not enabled." }, { status: 503 })
    }
    if (!await verifyPubSubOidc(request)) {
      return NextResponse.json({ ok: false, error: "Unauthorized Pub/Sub push." }, { status: 401 })
    }

    const envelope = await request.json() as {
      message?: { data?: string; messageId?: string }
      subscription?: string
    }
    const encoded = envelope.message?.data
    const messageId = envelope.message?.messageId
    if (!encoded || !messageId) return NextResponse.json({ ok: false, error: "Invalid Pub/Sub message envelope." }, { status: 400 })

    let notification: {
      packageName?: string
      subscriptionNotification?: { purchaseToken?: string; subscriptionId?: string; notificationType?: number }
      oneTimeProductNotification?: { purchaseToken?: string; productId?: string; notificationType?: number }
      voidedPurchaseNotification?: { purchaseToken?: string; orderId?: string; productType?: number }
    }
    try {
      notification = JSON.parse(Buffer.from(encoded, "base64").toString("utf8")) as typeof notification
    } catch {
      return NextResponse.json({ ok: false, error: "Invalid Pub/Sub notification data." }, { status: 400 })
    }
    const packageName = process.env.GOOGLE_PLAY_PACKAGE_NAME || "com.plainjane.streetspot"
    if (notification.packageName !== packageName) {
      return NextResponse.json({ ok: false, error: "Notification package does not match StreetSpot." }, { status: 400 })
    }
    const seen = await supabaseServiceFetch<Array<{ message_id: string }>>(
      "google_play_rtdn_events?message_id=eq." + encodeURIComponent(messageId) + "&select=message_id&limit=1",
    )
    if (seen[0]) return NextResponse.json({ received: true, duplicate: true })

    const token = notification.subscriptionNotification?.purchaseToken
      || notification.oneTimeProductNotification?.purchaseToken
      || notification.voidedPurchaseNotification?.purchaseToken
    if (!token) {
      await supabaseServiceFetch("google_play_rtdn_events", {
        method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
        body: JSON.stringify({ message_id: messageId }),
      })
      return NextResponse.json({ received: true, ignored: true })
    }

    const records = await supabaseServiceFetch<PurchaseRecord[]>(
      "google_play_purchase_records?purchase_token=eq." + encodeURIComponent(token) + "&select=user_id,feature,product_id,product_type,purchase_token,event_id&limit=1",
    )
    const record = records[0]
    if (!record) {
      // Pub/Sub must retry until the authenticated client associates this token.
      // Returning 2xx here would acknowledge and permanently drop a cancellation/refund event.
      return NextResponse.json(
        { ok: false, code: "PURCHASE_NOT_ASSOCIATED", error: "Purchase verification has not associated this token yet. Retry the notification." },
        { status: 503 },
      )
    }

    const baseVerified = await verifyGooglePlayPurchase(record.product_id, token, record.product_type)
    const subscriptionType = notification.subscriptionNotification?.notificationType
    const verified = notification.voidedPurchaseNotification || subscriptionType === 12
      ? { ...baseVerified, status: "revoked" as const, refundedAt: new Date().toISOString(), revocationReason: "google_play_revoked" }
      : subscriptionType === 13
        ? { ...baseVerified, status: "inactive" as const, revocationReason: "subscription_expired" }
        : baseVerified
    if (verified.status === "active" || verified.status === "past_due") {
      if (!verified.acknowledged) await acknowledgeGooglePlayPurchase(record.product_id, token, record.product_type)
    }

    const now = new Date().toISOString()
    const entitlementStatus = verified.status === "refunded" || verified.status === "revoked" ? "inactive" : verified.status
    await supabaseServiceFetch("google_play_purchase_records?purchase_token=eq." + encodeURIComponent(token), {
      method: "PATCH", headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        status: verified.status, provider_order_id: verified.orderId,
        current_period_end: verified.currentPeriodEnd, auto_renewing: verified.autoRenewing,
        cancel_at_period_end: verified.cancelAtPeriodEnd, acknowledged: verified.acknowledged || verified.status === "active" || verified.status === "past_due",
        canceled_at: verified.canceledAt, refunded_at: verified.refundedAt,
        revocation_reason: verified.revocationReason, raw_state: verified.rawState, updated_at: now,
      }),
    })

    if (record.event_id) {
      if (verified.status === "active") {
        const existing = await supabaseServiceFetch<Array<{ purchase_token: string | null; google_play_purchase_token: string | null }>>(
          "event_hosting_purchases?event_id=eq." + encodeURIComponent(record.event_id) + "&select=purchase_token,google_play_purchase_token&limit=1",
        )
        if (!existing[0]) {
          const tier = record.feature === "event_hosting_invite" ? "invite" : record.feature === "event_hosting_hosted" ? "hosted" : "signature"
          const guestLimit = tier === "invite" ? 1 : tier === "hosted" ? 50 : 200
          await supabaseServiceFetch("event_hosting_purchases?on_conflict=event_id", {
            method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
            body: JSON.stringify({
              event_id: record.event_id, user_id: record.user_id, tier, status: "paid", guest_limit: guestLimit,
              billing_provider: "google_play", purchase_token: token, google_play_purchase_token: token,
              product_id: record.product_id, sku: record.product_id, google_play_product_id: record.product_id,
              provider_order_id: verified.orderId, updated_at: now,
            }),
          })
        } else if (existing[0].purchase_token === token || existing[0].google_play_purchase_token === token) {
          await supabaseServiceFetch("event_hosting_purchases?event_id=eq." + encodeURIComponent(record.event_id), {
            method: "PATCH", headers: { Prefer: "return=minimal" },
            body: JSON.stringify({ status: "paid", provider_order_id: verified.orderId, updated_at: now }),
          })
        } else {
          console.error("[google-play-rtdn] event purchase conflicts with an existing provider purchase", { eventId: record.event_id })
        }
      } else if (verified.status === "refunded" || verified.status === "revoked" || verified.status === "inactive") {
        await supabaseServiceFetch("event_hosting_purchases?google_play_purchase_token=eq." + encodeURIComponent(token), {
          method: "PATCH", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ status: "refunded", refunded_at: verified.refundedAt ?? now, revocation_reason: verified.revocationReason ?? "google_play_revoked", updated_at: now }),
        })
        await supabaseServiceFetch("private_events?id=eq." + encodeURIComponent(record.event_id), {
          method: "PATCH", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ status: "canceled", updated_at: now }),
        })
      }
    } else {
      const matching = await supabaseServiceFetch<Array<{ user_id: string }>>(
        "account_entitlements?purchase_token=eq." + encodeURIComponent(token) + "&select=user_id&limit=1",
      )
      if (matching[0]) {
        await supabaseServiceFetch("account_entitlements?purchase_token=eq." + encodeURIComponent(token), {
          method: "PATCH", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({
            status: entitlementStatus, current_period_end: verified.currentPeriodEnd,
            cancel_at_period_end: verified.cancelAtPeriodEnd, canceled_at: verified.canceledAt,
            refunded_at: verified.refundedAt, revocation_reason: verified.revocationReason, updated_at: now,
          }),
        })
      } else if (verified.status === "active" || verified.status === "past_due") {
        const current = await supabaseServiceFetch<Array<{ feature: string; status: string; billing_provider: string; purchase_token: string | null; current_period_end: string | null }>>(
          "account_entitlements?user_id=eq." + encodeURIComponent(record.user_id) + "&select=feature,status,billing_provider,purchase_token,current_period_end",
        )
        const nowMs = Date.now()
        const active = current.filter(row => (row.status === "active" && (!row.current_period_end || Date.parse(row.current_period_end) > nowMs)) || (row.status === "past_due" && Boolean(row.current_period_end) && Date.parse(row.current_period_end!) > nowMs))
        const vendor = ["vendor_bronze", "vendor_silver", "vendor_gold", "vendor_lifetime"]
        const conflict = vendor.includes(record.feature)
          ? active.find(row => vendor.includes(row.feature))
          : record.feature.startsWith("theme_")
            ? active.find(row => row.feature.startsWith("theme_"))
            : undefined
        if (conflict && conflict.purchase_token !== token) {
          await supabaseServiceFetch("google_play_purchase_records?purchase_token=eq." + encodeURIComponent(token), {
            method: "PATCH", headers: { Prefer: "return=minimal" },
            body: JSON.stringify({ status: "revoked", revocation_reason: "conflicting_account_entitlement_requires_support", updated_at: now }),
          })
          console.error("[google-play-rtdn] completed purchase conflicts with another active account entitlement", { userId: record.user_id, feature: record.feature, provider: conflict.billing_provider })
        } else {
          await supabaseServiceFetch("account_entitlements?on_conflict=user_id,feature", {
            method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
            body: JSON.stringify({
              user_id: record.user_id, feature: record.feature, status: entitlementStatus,
              billing_provider: "google_play", provider_customer_id: null,
              provider_subscription_id: record.product_type === "subscription" ? token : null,
              purchase_token: token, product_id: record.product_id, sku: record.product_id,
              management_platform: "google_play", cancel_at_period_end: verified.cancelAtPeriodEnd,
              canceled_at: verified.canceledAt, refunded_at: verified.refundedAt,
              revocation_reason: verified.revocationReason, current_period_end: verified.currentPeriodEnd,
              stripe_customer_id: null, stripe_subscription_id: null, stripe_payment_intent_id: null,
              stripe_revocation_reason: null, updated_at: now,
            }),
          })
        }
      }
    }

    await supabaseServiceFetch("google_play_rtdn_events", {
      method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify({ message_id: messageId }),
    })
    return NextResponse.json({ received: true })
  } catch (error) {
    console.error("[google-play-rtdn] notification processing failed", error)
    return errorResponse(error)
  }
}
