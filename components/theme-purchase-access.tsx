"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { CheckCircle2, CircleHelp, LockKeyhole } from "lucide-react"

const labels: Record<string, string> = {
  theme_street_style: "Street Style Pack",
  theme_creator: "Creator Themes",
  theme_brand_studio: "Brand Studio",
}

export function ThemePurchaseAccess() {
  const [state, setState] = useState<"loading" | "signed-out" | "ready" | "error">("loading")
  const [active, setActive] = useState<string[]>([])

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
          if (!cancelled) setState("signed-out")
          return
        }
        if (!auth.ok) throw new Error("Account verification failed.")
        const response = await fetch("/api/entitlements", { cache: "no-store" })
        if (!response.ok) throw new Error("Purchase access could not be checked.")
        const result = await response.json() as { activeFeatures?: string[] }
        if (cancelled) return
        setActive(Array.isArray(result.activeFeatures) ? result.activeFeatures.filter(feature => Object.hasOwn(labels, feature)) : [])
        setState("ready")
      } catch {
        if (!cancelled) setState("error")
      }
    }
    void load()
    return () => { cancelled = true }
  }, [])

  return (
    <section className="mb-8 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm" aria-live="polite">
      <div className="flex items-center gap-2"><LockKeyhole className="h-5 w-5 text-[#258052]" /><h2 className="text-lg font-extrabold">Your Theme Studio access</h2></div>
      {state === "loading" && <p className="mt-2 text-sm text-slate-600">Checking your signed-in account for purchased themes…</p>}
      {state === "signed-out" && <div className="mt-2"><p className="text-sm leading-6 text-slate-600">Sign in with the same StreetSpot account used at checkout to see your purchased themes here. New customers can create an account first.</p><Link href="/account?next=%2Fthemes" className="mt-3 inline-flex min-h-10 items-center rounded-xl bg-[#258052] px-4 py-2 text-sm font-bold text-white">Sign in / Create account</Link></div>}
      {state === "error" && <p role="alert" className="mt-2 text-sm text-amber-900">StreetSpot could not verify your purchase access. Refresh this page. Do not pay again while access is being checked.</p>}
      {state === "ready" && active.length > 0 && <div className="mt-3"><p className="text-sm text-slate-600">These purchases are recorded as active on your StreetSpot account:</p><ul className="mt-2 space-y-2">{active.map(feature => <li key={feature} className="flex items-center gap-2 text-sm font-bold text-emerald-800"><CheckCircle2 className="h-4 w-4" />{labels[feature]}</li>)}</ul><p className="mt-3 text-sm leading-6 text-slate-600">Next, set up or claim the business listing the branding belongs to. Use the same account so your purchase and listing stay connected.</p><Link href="/vendor-studio" className="mt-3 inline-flex min-h-10 items-center rounded-xl bg-[#258052] px-4 py-2 text-sm font-bold text-white">Set up / claim my business</Link></div>}
      {state === "ready" && active.length === 0 && <p className="mt-2 text-sm leading-6 text-slate-600">No active theme purchase is attached to this account yet. Sign in before checkout so StreetSpot can attach the purchase to your account.</p>}
      <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-slate-500"><CircleHelp className="mt-0.5 h-3.5 w-3.5 shrink-0" /> If you paid and a package is missing, do not purchase it again. Email support@streetspotapp.com with the receipt date and product name.</p>
    </section>
  )
}
