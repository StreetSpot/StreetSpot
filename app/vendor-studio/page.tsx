"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ArrowLeft, CheckCircle2, CircleHelp, LockKeyhole, Store } from "lucide-react"
import { VendorDashboard } from "@/components/vendor-dashboard"

type AccessState = "loading" | "signed-out" | "ready" | "error"

const vendorFeatures = ["vendor_bronze", "vendor_silver", "vendor_gold", "vendor_lifetime"]
const featureNames: Record<string, string> = {
  vendor_bronze: "Bronze Vendor",
  vendor_silver: "Silver Vendor",
  vendor_gold: "Gold Vendor",
  vendor_lifetime: "Lifetime Gold Premier",
}

export default function VendorStudioPage() {
  const [access, setAccess] = useState<AccessState>("loading")
  const [email, setEmail] = useState("")
  const [features, setFeatures] = useState<string[]>([])
  const [managementPlatform, setManagementPlatform] = useState<"web" | "google_play">("web")
  const [businessName, setBusinessName] = useState("")

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        let auth = await fetch("/api/auth/me", { cache: "no-store" })
        if (auth.status === 401) {
          const refresh = await fetch("/api/auth/refresh", { method: "POST", cache: "no-store" })
          if (refresh.ok) auth = await fetch("/api/auth/me", { cache: "no-store" })
        }
        if (auth.status === 401) {
          if (!cancelled) setAccess("signed-out")
          return
        }
        if (!auth.ok) throw new Error("Account verification failed.")
        const authResult = await auth.json() as { user?: { email?: string } }
        const entitlementResponse = await fetch("/api/entitlements", { cache: "no-store" })
        if (!entitlementResponse.ok) throw new Error("Purchase access could not be checked.")
        const entitlementResult = await entitlementResponse.json() as { activeFeatures?: string[]; entitlements?: Array<{ feature: string; billing_provider?: "stripe" | "google_play"; management_platform?: "web" | "google_play" }> }
        if (cancelled) return
        setEmail(authResult.user?.email ?? "")
        const activeVendorFeatures = Array.isArray(entitlementResult.activeFeatures)
          ? entitlementResult.activeFeatures.filter(feature => vendorFeatures.includes(feature))
          : []
        setFeatures(activeVendorFeatures)
        const manager = entitlementResult.entitlements?.find(item => activeVendorFeatures.includes(item.feature))
        setManagementPlatform(manager?.management_platform ?? (manager?.billing_provider === "google_play" ? "google_play" : "web"))
        try {
          setBusinessName(window.localStorage.getItem("streetspot_business_name") ?? "")
        } catch {
          setBusinessName("")
        }
        setAccess("ready")
      } catch {
        if (!cancelled) setAccess("error")
      }
    }
    void load()
    return () => { cancelled = true }
  }, [])

  function saveBusinessName() {
    const name = businessName.trim().slice(0, 100)
    setBusinessName(name)
    try { window.localStorage.setItem("streetspot_business_name", name) } catch { /* dashboard remains usable for this session */ }
  }

  const activeFeature = features.includes("vendor_lifetime")
    ? "vendor_lifetime"
    : ["vendor_gold", "vendor_silver", "vendor_bronze"].find(feature => features.includes(feature)) ?? ""

  return (
    <main className="min-h-dvh bg-[#f6f7f2] px-4 py-8 text-slate-900 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600"><ArrowLeft className="h-4 w-4" /> Back to StreetSpot</Link>
        <div className="mb-6 flex items-start gap-3">
          <span className="rounded-2xl bg-white p-3 text-[#258052] shadow-sm"><Store className="h-6 w-6" /></span>
          <div><p className="text-xs font-bold uppercase tracking-[.18em] text-[#258052]">StreetSpot Vendor Studio</p><h1 className="mt-1 text-3xl font-black">Your purchase. Your business. Your dashboard.</h1><p className="mt-2 text-sm leading-6 text-slate-600">Sign in with the same account used at checkout. Your verified vendor plan and business tools appear here.</p></div>
        </div>

        {access === "loading" && <p role="status" className="rounded-xl border border-slate-200 bg-white p-4 text-sm">Checking your StreetSpot account and purchase access…</p>}
        {access === "signed-out" && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-extrabold">Sign in to access your purchase</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Use the same StreetSpot account you used at checkout. If you do not have an account yet, choose Create account. After sign-in, StreetSpot will return you to this dashboard.</p>
            <Link href="/account?next=%2Fvendor-studio" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#258052] px-5 py-3 text-sm font-bold text-white">Sign in / Create account</Link>
          </section>
        )}
        {access === "error" && (
          <section role="alert" className="rounded-2xl border border-amber-200 bg-white p-6">
            <h2 className="font-extrabold">We could not verify your account access</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">No new payment is needed to check access. Refresh this page. If the problem continues, email support@streetspotapp.com with your payment receipt and the email address on your StreetSpot account.</p>
            <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold">Retry access check</button>
          </section>
        )}
        {access === "ready" && (
          <>
            <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Signed in as</p><p className="font-semibold">{email || "Your StreetSpot account"}</p></div>
                {activeFeature ? <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-800"><CheckCircle2 className="h-4 w-4" /> {featureNames[activeFeature]} active</span> : <span className="rounded-full bg-amber-50 px-3 py-2 text-sm font-bold text-amber-900">No active vendor plan found</span>}
              </div>
              {activeFeature ? (
                <div className="mt-3 space-y-2"><p className="text-sm leading-6 text-slate-600">Your paid vendor access is confirmed. Next: claim or create your business listing, complete its description, set your location, and use Go Live to publish it on the map.</p>{activeFeature === "vendor_lifetime" ? <a className="inline-flex text-sm font-semibold text-[#258052] underline" href="mailto:support@streetspotapp.com?subject=StreetSpot%20lifetime%20purchase">Contact support about your lifetime purchase</a> : <a className="inline-flex text-sm font-semibold text-[#258052] underline" href={managementPlatform === "google_play" ? "https://play.google.com/store/account/subscriptions" : "mailto:support@streetspotapp.com?subject=StreetSpot%20subscription%20management"}>{managementPlatform === "google_play" ? "Manage or cancel in Google Play subscriptions" : "Manage or cancel through the StreetSpot website"}</a>}</div>
              ) : (
                <p className="mt-3 text-sm leading-6 text-slate-600">You can review and prepare your business listing here. A paid vendor plan is required before the listing can go live. If you already paid, do not purchase again—contact support with your receipt so the payment can be matched to this account.</p>
              )}
              <div className="mt-3 flex flex-wrap gap-3 text-sm font-semibold text-[#258052]">
                <Link href="/vendors#vendor-plans" className="underline underline-offset-4">Compare vendor plans</Link>
                <Link href="/support" className="underline underline-offset-4">Get purchase help</Link>
              </div>
            </section>
            <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5">
              <label className="block text-sm font-bold">Business name <span className="font-normal text-slate-500">(used for your listing)</span>
                <input value={businessName} onChange={event => setBusinessName(event.target.value)} onBlur={saveBusinessName} maxLength={100} placeholder="Enter the business you own or are authorized to represent" className="mt-2 h-11 w-full rounded-xl border border-slate-300 px-3 font-normal" />
              </label>
              <p className="mt-2 text-xs leading-5 text-slate-500">You can also claim an existing business from the list below. Do not create a duplicate listing if your business is already listed.</p>
            </section>
            {businessName.trim() ? <VendorDashboard businessName={businessName.trim()} /> : (
              <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-sm leading-6 text-slate-600">
                Enter your business name above to open the vendor tools, or use the claim-a-business list after choosing a name.
              </section>
            )}
          </>
        )}
        <p className="mt-6 flex items-center gap-2 text-xs leading-5 text-slate-500"><LockKeyhole className="h-4 w-4 shrink-0" /> StreetSpot verifies paid access on the server. Never send your card number or password to support.</p>
        <p className="mt-2 text-xs text-slate-500"><CircleHelp className="mr-1 inline h-3.5 w-3.5" /> Need help? support@streetspotapp.com</p>
      </div>
    </main>
  )
}
