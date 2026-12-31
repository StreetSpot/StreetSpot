"use client"

import { useEffect, useMemo, useState } from "react"
import { getGooglePlayProduct, type GooglePlayPlan } from "@/lib/google-play-products"
import { getGooglePlayProductDetails, isGooglePlayAppShell, purchaseWithGooglePlay, restoreGooglePlayPurchases } from "@/lib/google-play-billing-client"

type Entitlement = { feature: string; status: string; current_period_end: string | null; billing_provider?: string; management_platform?: string }
type Props = {
  plan: GooglePlayPlan
  href: string
  label: string
  className?: string
  eventId?: string
  onSuccess?: () => void
}

const vendorFeatures = ["vendor_bronze", "vendor_silver", "vendor_gold", "vendor_lifetime"]

function active(entitlement: Entitlement) {
  const end = entitlement.current_period_end ? Date.parse(entitlement.current_period_end) : null
  return (entitlement.status === "active" && (end === null || end > Date.now()))
    || (entitlement.status === "past_due" && end !== null && end > Date.now())
}

export function HybridBillingButton({ plan, href, label, className, eventId, onSuccess }: Props) {
  const product = useMemo(() => getGooglePlayProduct(plan), [plan])
  const [platform, setPlatform] = useState<"checking" | "web" | "play" | "unavailable" | "signed-out">("checking")
  const [price, setPrice] = useState<string | null>(null)
  const [existing, setExisting] = useState<Entitlement | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState("")

  useEffect(() => {
    let mounted = true
    async function initialize() {
      const androidApp = isGooglePlayAppShell()
      if (!androidApp) {
        if (mounted) setPlatform("web")
        return
      }
      try {
        const response = await fetch("/api/entitlements", { cache: "no-store" })
        if (response.status === 401) {
          if (mounted) setPlatform("signed-out")
          return
        }
        if (!response.ok) throw new Error("StreetSpot could not verify your existing purchase access. No new payment was started; refresh and try again.")
        if (product?.category !== "event") {
          const payload = await response.json() as { entitlements?: Entitlement[] }
          const rows = Array.isArray(payload.entitlements) ? payload.entitlements.filter(active) : []
          const conflict = product?.category === "vendor"
            ? rows.find(row => vendorFeatures.includes(row.feature))
            : product?.category === "theme"
              ? rows.find(row => row.feature.startsWith("theme_"))
              : undefined
          if (conflict && mounted) {
            setExisting(conflict)
            setPlatform("play")
            return
          }
        }
        const details = product ? await getGooglePlayProductDetails(product.sku) : null
        if (!details) throw new Error("Product is not active in Google Play Console.")
        if (details.price) {
          setPrice(new Intl.NumberFormat(navigator.language, { style: "currency", currency: details.price.currency }).format(Number(details.price.value)))
        }
        if (mounted) setPlatform("play")
      } catch (error) {
        if (mounted) {
          setNotice(error instanceof Error ? error.message : "Google Play Billing is unavailable.")
          setPlatform("unavailable")
        }
      }
    }
    void initialize()
    return () => { mounted = false }
  }, [product])

  async function buy() {
    if (!product) return
    setBusy(true)
    setNotice("")
    try {
      const result = await purchaseWithGooglePlay(product.sku, eventId)
      setNotice(result.pending ? "Google Play is processing your payment. Access will activate when the purchase completes." : "Purchase verified. Your StreetSpot access is active.")
      if (!result.pending) onSuccess?.()
      if (!result.pending && !onSuccess) window.location.reload()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Google Play purchase could not be completed.")
    } finally {
      setBusy(false)
    }
  }

  async function restore() {
    setBusy(true)
    setNotice("")
    try {
      const result = await restoreGooglePlayPurchases()
      if (result.errors.length) setNotice("Some purchases could not be restored: " + result.errors.join(", "))
      else if (result.pending.length) setNotice("Google Play still has pending purchases. Completed purchases have been checked.")
      else setNotice(result.restored.length ? "Your Google Play purchases have been restored." : "No restorable Google Play purchases were found.")
      if (result.restored.length) onSuccess?.()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Purchases could not be restored.")
    } finally {
      setBusy(false)
    }
  }

  if (platform === "checking") {
    return <button type="button" disabled className={className || "inline-flex min-h-11 items-center justify-center rounded-xl border px-4 py-3 text-sm font-bold opacity-60"}>Checking payment options…</button>
  }
  if (platform === "web") {
    return <a href={href} className={className}>{label}</a>
  }
  if (platform === "signed-out") {
    return <div className="space-y-2"><a href={"/account?next=" + encodeURIComponent(typeof window === "undefined" ? "/" : window.location.pathname)} className={className}>Sign in to purchase</a><p className="text-xs text-slate-600">Use the same StreetSpot account on your website and Android app.</p></div>
  }
  if (platform === "unavailable") {
    return <div className="space-y-2"><button type="button" disabled className={className || "inline-flex min-h-11 items-center justify-center rounded-xl border px-4 py-3 text-sm font-bold opacity-60"}>Google Play Billing unavailable</button><p role="status" className="text-xs text-amber-800">{notice || "The Play Store billing service is not configured for this app yet."}</p></div>
  }

  const manageUrl = existing?.billing_provider === "google_play" ? "https://play.google.com/store/account/subscriptions" : "mailto:support@streetspotapp.com?subject=StreetSpot%20subscription%20management"
  if (existing) {
    const isRecurring = !["vendor_lifetime", "theme_street_style"].includes(existing.feature)
    return <div className="space-y-2"><p className="text-sm font-semibold">You already have active access to this feature.</p>{isRecurring && <a href={manageUrl} className="text-sm underline">{existing.billing_provider === "google_play" ? "Manage in Google Play subscriptions" : "Manage through the StreetSpot website"}</a>}</div>
  }

  return <div className="space-y-2">
    <button type="button" onClick={() => void buy()} disabled={busy} className={className || "inline-flex min-h-11 items-center justify-center rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-60"}>
      {busy ? "Contacting Google Play…" : price ? label + " · " + price : label}
    </button>
    {product?.category !== "event" && <button type="button" onClick={() => void restore()} disabled={busy} className="block text-xs font-semibold text-slate-600 underline disabled:opacity-50">Restore Google Play purchases</button>}
    {notice && <p role="status" className="text-xs text-slate-600">{notice}</p>}
  </div>
}
