"use client"

type DigitalGoodDetails = {
  itemId: string
  title?: string
  description?: string
  price?: { currency: string; value: string }
}
type DigitalGoodPurchase = { itemId: string; purchaseToken: string; acknowledged: boolean }
type DigitalGoodsService = {
  getDetails(skus: string[]): Promise<DigitalGoodDetails[]>
  listPurchases(): Promise<DigitalGoodPurchase[]>
  acknowledge?(purchaseToken: string, itemType: "onetime" | "subscription"): Promise<void>
}
type PlayPaymentResponse = {
  details: { purchaseToken?: string }
  complete(result: "success" | "fail" | "unknown"): Promise<void>
}
type PlayPaymentRequest = {
  show(): Promise<PlayPaymentResponse>
}
type PlayPaymentRequestConstructor = new (
  methods: Array<{ supportedMethods: string; data: { sku: string } }>,
  details: { total: { label: string; amount: { currency: string; value: string } } },
) => PlayPaymentRequest

declare global {
  interface Window {
    getDigitalGoodsService?: (provider: string) => Promise<DigitalGoodsService>
    PaymentRequest?: PlayPaymentRequestConstructor
  }
}

const PLAY_PROVIDER = "https://play.google.com/billing"
const PLAY_ENABLED = process.env.NEXT_PUBLIC_GOOGLE_PLAY_BILLING_ENABLED === "true"

export function isGooglePlayAppShell() {
  if (typeof window === "undefined") return false
  const android = /Android/i.test(navigator.userAgent)
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches
    || Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  return android && Boolean(standalone)
}

export async function getGooglePlayBillingService() {
  if (!PLAY_ENABLED) throw new Error("Google Play Billing is not enabled for this app build yet.")
  const readiness = await fetch("/api/google-play/status", { cache: "no-store" })
  const status = await readiness.json().catch(() => null) as { enabled?: boolean } | null
  if (!readiness.ok || !status?.enabled) throw new Error("StreetSpot server verification is not ready for Google Play purchases yet.")
  if (typeof window === "undefined" || !window.getDigitalGoodsService) {
    throw new Error("Google Play Billing is unavailable in this Android app build. Update the Play Store app wrapper and try again.")
  }
  return window.getDigitalGoodsService(PLAY_PROVIDER)
}

export async function getGooglePlayProductDetails(sku: string) {
  const service = await getGooglePlayBillingService()
  const details = await service.getDetails([sku])
  return details.find(item => item.itemId === sku) ?? null
}

export async function purchaseWithGooglePlay(sku: string, eventId?: string) {
  const service = await getGooglePlayBillingService()
  const details = await service.getDetails([sku])
  const product = details.find(item => item.itemId === sku)
  if (!product) throw new Error("This product is not active in Google Play Console yet.")
  if (!window.PaymentRequest) throw new Error("The Google Play purchase interface is unavailable. Update Chrome or the Android app and retry.")

  const currency = product.price?.currency || "USD"
  const value = product.price?.value || "0.00"
  const request = new window.PaymentRequest(
    [{ supportedMethods: PLAY_PROVIDER, data: { sku } }],
    { total: { label: product.title || "StreetSpot purchase", amount: { currency, value } } },
  )
  const response = await request.show()
  const token = response.details?.purchaseToken
  if (!token) {
    await response.complete("fail")
    throw new Error("Google Play did not return a purchase token. No StreetSpot access was changed.")
  }

  try {
    const verification = await fetch("/api/google-play/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: sku, purchaseToken: token, ...(eventId ? { eventId } : {}) }),
      cache: "no-store",
    })
    const result = await verification.json() as { ok?: boolean; pending?: boolean; error?: string }
    if (!verification.ok || !result.ok) {
      throw new Error(result.error || "StreetSpot could not verify this Google Play purchase.")
    }
    await response.complete("success")
    return { pending: Boolean(result.pending) }
  } catch (error) {
    await response.complete("fail").catch(() => undefined)
    throw error
  }
}

export async function restoreGooglePlayPurchases() {
  const service = await getGooglePlayBillingService()
  const purchases = await service.listPurchases()
  const restored: string[] = []
  const pending: string[] = []
  const errors: string[] = []
  for (const purchase of purchases) {
    if (!purchase.purchaseToken || !purchase.itemId) continue
    try {
      const response = await fetch("/api/google-play/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: purchase.itemId, purchaseToken: purchase.purchaseToken }),
        cache: "no-store",
      })
      const result = await response.json() as { ok?: boolean; pending?: boolean; error?: string }
      if (response.status === 202 || result.pending) pending.push(purchase.itemId)
      else if (response.ok && result.ok) restored.push(purchase.itemId)
      else errors.push(result.error || purchase.itemId)
    } catch {
      errors.push(purchase.itemId)
    }
  }
  return { restored, pending, errors }
}
