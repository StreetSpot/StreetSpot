"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { CheckCircle2, CircleHelp, LockKeyhole, Palette } from "lucide-react"

type ThemeKey = "default" | "street_style" | "creator" | "brand_studio"
type AccessState = "loading" | "signed-out" | "ready" | "error"

const labels: Record<string, string> = {
  theme_street_style: "Street Style Pack",
  theme_creator: "Creator Themes",
  theme_brand_studio: "Brand Studio",
}
const themeOptions: Array<{ key: ThemeKey; name: string; detail: string; swatch: string }> = [
  { key: "default", name: "StreetSpot Default", detail: "Clean white, green, and orange", swatch: "from-white via-emerald-100 to-orange-200" },
  { key: "street_style", name: "Street Style", detail: "Dark street look with lime accents", swatch: "from-zinc-950 via-zinc-800 to-lime-300" },
  { key: "creator", name: "Creator", detail: "Green profile with orange highlights", swatch: "from-emerald-700 via-emerald-500 to-orange-400" },
  { key: "brand_studio", name: "Brand Studio", detail: "Bright branded profile treatment", swatch: "from-white via-orange-100 to-emerald-300" },
]

export function ThemePurchaseAccess() {
  const [state, setState] = useState<AccessState>("loading")
  const [active, setActive] = useState<string[]>([])
  const [selectedTheme, setSelectedTheme] = useState<ThemeKey>("default")
  const [vendorCount, setVendorCount] = useState(0)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState("")
  const [subscriptionManager, setSubscriptionManager] = useState<"web" | "google_play" | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const response = await fetch("/api/vendor-branding", { cache: "no-store" })
        if (response.status === 401) {
          if (!cancelled) setState("signed-out")
          return
        }
        if (!response.ok) throw new Error("Purchase access could not be checked.")
        const result = await response.json() as {
          activeFeatures?: string[]
          themeKey?: ThemeKey
          vendorCount?: number
          subscriptionManager?: { billing_provider?: "stripe" | "google_play"; management_platform?: "web" | "google_play" } | null
        }
        if (cancelled) return
        setActive(Array.isArray(result.activeFeatures)
          ? result.activeFeatures.filter(feature => Object.hasOwn(labels, feature))
          : [])
        if (result.themeKey && themeOptions.some(option => option.key === result.themeKey)) {
          setSelectedTheme(result.themeKey)
        }
        setVendorCount(typeof result.vendorCount === "number" ? result.vendorCount : 0)
        setSubscriptionManager(result.subscriptionManager?.management_platform ?? (result.subscriptionManager?.billing_provider === "google_play" ? "google_play" : result.subscriptionManager ? "web" : null))
        setState("ready")
      } catch {
        if (!cancelled) setState("error")
      }
    }
    void load()
    return () => { cancelled = true }
  }, [])

  const hasBrandStudio = active.includes("theme_brand_studio")
  const hasCreator = active.includes("theme_creator") || hasBrandStudio
  const unlocked = new Set<ThemeKey>([
    "default",
    ...(active.includes("theme_street_style") || hasCreator ? ["street_style" as const] : []),
    ...(hasCreator ? ["creator" as const] : []),
    ...(hasBrandStudio ? ["brand_studio" as const] : []),
  ])

  async function saveTheme() {
    if (!unlocked.has(selectedTheme)) return
    setSaving(true)
    setMessage("")
    try {
      const response = await fetch("/api/vendor-branding", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ themeKey: selectedTheme }),
        cache: "no-store",
      })
      const result = await response.json().catch(() => ({})) as { error?: string; message?: string }
      if (!response.ok) throw new Error(result.error || "Your theme could not be saved.")
      setMessage(result.message || "Your theme preference has been saved.")
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Your theme could not be saved. Try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="mb-8 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm" aria-live="polite">
      <div className="flex items-center gap-2"><LockKeyhole className="h-5 w-5 text-[#258052]" /><h2 className="text-lg font-extrabold">Your Theme Studio access</h2></div>
      {state === "loading" && <p className="mt-2 text-sm text-slate-600">Checking your signed-in account and purchased themes…</p>}
      {state === "signed-out" && <div className="mt-2"><p className="text-sm leading-6 text-slate-600">Sign in with the same StreetSpot account used at checkout to see and apply your purchased themes. New customers can create an account first.</p><Link href="/account?next=%2Fthemes" className="mt-3 inline-flex min-h-10 items-center rounded-xl bg-[#258052] px-4 py-2 text-sm font-bold text-white">Sign in / Create account</Link></div>}
      {state === "error" && <p role="alert" className="mt-2 text-sm text-amber-900">StreetSpot could not verify your purchase access. Refresh this page. Do not pay again while access is being checked.</p>}
      {state === "ready" && (
        <>
          {active.length > 0 ? (
            <div className="mt-3">
              <p className="text-sm text-slate-600">These purchases are recorded as active on your StreetSpot account:</p>
              <ul className="mt-2 space-y-2">{active.map(feature => <li key={feature} className="flex items-center gap-2 text-sm font-bold text-emerald-800"><CheckCircle2 className="h-4 w-4" />{labels[feature]}</li>)}</ul>
              {subscriptionManager === "google_play" ? <a className="mt-3 inline-flex text-sm font-semibold text-[#258052] underline" href="https://play.google.com/store/account/subscriptions">Manage or cancel in Google Play subscriptions</a> : subscriptionManager === "web" ? <a className="mt-3 inline-flex text-sm font-semibold text-[#258052] underline" href="mailto:support@streetspotapp.com?subject=StreetSpot%20theme%20subscription%20management">Manage website subscription through StreetSpot support</a> : null}
            </div>
          ) : (
            <p className="mt-2 text-sm leading-6 text-slate-600">The StreetSpot Default theme is free. No paid theme package is currently attached to this account. If you already paid, do not buy again—contact support with your receipt.</p>
          )}
          <div className="mt-4 rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2"><Palette className="h-4 w-4 text-[#258052]" /><h3 className="font-bold">Apply a business theme</h3></div>
            <p className="mt-1 text-sm leading-5 text-slate-600">Choose an unlocked theme and save it. StreetSpot applies it to your current listing or remembers it for a new listing. A Theme Studio purchase does not include a vendor subscription or create a business listing.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {themeOptions.map(option => {
                const available = unlocked.has(option.key)
                return (
                  <button key={option.key} type="button" disabled={!available} onClick={() => { setSelectedTheme(option.key); setMessage("") }} className={`flex items-center gap-3 rounded-xl border p-3 text-left disabled:cursor-not-allowed disabled:opacity-50 ${selectedTheme === option.key ? "border-[#258052] ring-2 ring-[#258052]/20" : "border-slate-200"}`}>
                    <span className={`h-10 w-10 shrink-0 rounded-lg border border-slate-200 bg-gradient-to-br ${option.swatch}`} />
                    <span className="min-w-0 flex-1"><strong className="block text-sm">{option.name}</strong><span className="block text-xs leading-5 text-slate-500">{available ? option.detail : "Included with its matching package"}</span></span>
                    {!available && <LockKeyhole className="h-4 w-4 shrink-0 text-slate-400" />}
                    {selectedTheme === option.key && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#258052]" />}
                  </button>
                )
              })}
            </div>
            <button type="button" onClick={() => void saveTheme()} disabled={saving || !unlocked.has(selectedTheme)} className="mt-4 min-h-11 rounded-xl bg-[#258052] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{saving ? "Saving theme…" : "Save and apply theme"}</button>
            {message && <p role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm leading-5 text-emerald-900">{message}</p>}
            <p className="mt-3 text-xs leading-5 text-slate-500">{vendorCount > 0 ? "Your theme is applied to your existing business listing." : "No business listing is linked yet. Your choice is saved to your account and will apply when you create or claim a listing. Publishing a live map pin requires an active vendor plan."}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/vendor-studio" className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold text-slate-800">Open Vendor Studio</Link>
              <Link href="/vendors" className="inline-flex min-h-10 items-center rounded-xl bg-[#258052] px-4 py-2 text-sm font-bold text-white">View vendor plans</Link>
            </div>
          </div>
        </>
      )}
      <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-slate-500"><CircleHelp className="mt-0.5 h-3.5 w-3.5 shrink-0" /> If you paid and a package is missing, do not purchase it again. Email support@streetspotapp.com with the receipt date and product name.</p>
    </section>
  )
}
