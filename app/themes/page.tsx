import type { Metadata } from "next"
import Link from "next/link"
import { ThemePurchaseAccess } from "@/components/theme-purchase-access"
import { HybridBillingButton } from "@/components/hybrid-billing-button"
import { HybridBillingPrice } from "@/components/hybrid-billing-price"
import { ArrowLeft, Check, Palette, Sparkles, Crown, ShoppingBag } from "lucide-react"

export const metadata: Metadata = {
  title: "Theme Studio for Local Businesses and Vendors",
  description: "Choose and apply an available StreetSpot theme to your business listing and live map pin. Optional branding packages for vendors, food trucks, pop-ups, and local creators.",
  alternates: { canonical: "/themes" },
  openGraph: {
    title: "StreetSpot Theme Studio | Customize Your Brand",
    description: "Apply an unlocked theme to your business listing and live map pin.",
    url: "https://streetspotapp.com/themes",
    type: "website",
  },
}

const offers = [
  {
    id: "street-style",
    name: "Street Style Pack",
    price: "$4.99",
    billing: "one-time",
    description: "Apply the Street Style treatment to your business listing and live map pin.",
    features: ["Street Style listing and map-pin styling", "Theme preference saved to your account", "One-time purchase with no renewal"],
    icon: ShoppingBag,
    style: "from-orange-500 to-orange-600",
    checkout: "/api/billing/checkout?plan=street_style",
    badge: "One-time purchase",
  },
  {
    id: "creator",
    name: "Creator Themes",
    price: "$9.99",
    billing: "/month",
    description: "Unlock Street Style and Creator theme choices for your business listing and live map pin.",
    features: ["Street Style and Creator theme choices", "Saved theme preference across sessions", "Access while your subscription is active"],
    icon: Palette,
    style: "from-emerald-600 to-green-700",
    checkout: "/api/billing/checkout?plan=creator",
    badge: "Monthly subscription",
  },
  {
    id: "brand-studio",
    name: "Brand Studio",
    price: "$19.99",
    billing: "/month",
    description: "Unlock the full Theme Studio selection, including the Brand Studio treatment for your listing and live map pin.",
    features: ["All Creator theme choices", "Premium Brand Studio listing and map-pin styling", "Saved theme preference across sessions", "Access while your subscription is active"],
    icon: Crown,
    style: "from-orange-600 to-emerald-700",
    checkout: "/api/billing/checkout?plan=brand_studio",
    badge: "Premium subscription",
  },
]

export default function ThemesPage() {
  return (
    <main className="min-h-dvh bg-[#f6f7f2] px-4 py-8 text-slate-900 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-950"><ArrowLeft className="h-4 w-4" /> Back to StreetSpot</Link>
        <div className="mb-8 max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-bold uppercase tracking-wide text-emerald-800"><Sparkles className="h-3.5 w-3.5" /> StreetSpot Theme Studio</div>
          <h1 className="text-3xl font-black tracking-tight sm:text-5xl">Make your spot look like yours.</h1>
          <p className="mt-3 text-base leading-7 text-slate-600">Choose an unlocked theme for your business listing and live map pin. Your selection is saved to your StreetSpot account and can be applied to your current or future listing. Everyday discovery stays free.</p>
        </div>

        <ThemePurchaseAccess />

        <div className="grid gap-4 md:grid-cols-3">
          {offers.map((offer) => {
            const Icon = offer.icon
            return <section key={offer.id} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className={`bg-gradient-to-br ${offer.style} p-5 text-white`}>
                <div className="mb-7 flex items-center justify-between"><span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide">{offer.badge}</span><Icon className="h-5 w-5" /></div>
                <div className="rounded-xl border border-white/25 bg-black/10 p-4 backdrop-blur-sm">
                  <div className="flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-900"><Icon className="h-6 w-6" /></div><div><div className="text-xs font-medium text-white/80">YOUR STREETSPOT</div><div className="text-lg font-black">Your Brand</div><div className="text-xs text-white/80">Local. Live. Yours.</div></div></div>
                </div>
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h2 className="text-xl font-extrabold">{offer.name}</h2>
                <p className="mt-2 min-h-[60px] text-sm leading-6 text-slate-600">{offer.description}</p>
                <div className="my-4 flex items-baseline gap-1"><span className="text-3xl font-black"><HybridBillingPrice plan={offer.id === "street-style" ? "street_style" : offer.id === "brand-studio" ? "brand_studio" : "creator"} fallbackPrice={offer.price} /></span><span className="text-sm text-slate-500">{offer.billing}</span></div>
                <ul className="mb-6 space-y-2 text-sm text-slate-700">{offer.features.map((feature) => <li key={feature} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{feature}</li>)}</ul>
                {offer.checkout ? <HybridBillingButton plan={offer.id === "street-style" ? "street_style" : offer.id === "brand-studio" ? "brand_studio" : "creator"} href={offer.checkout} label="Continue to secure checkout" className={`mt-auto flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r ${offer.style} px-4 py-3 text-sm font-bold text-white hover:brightness-105`} /> : <div className="mt-auto rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-center text-xs font-semibold leading-5 text-amber-900">Checkout is not connected yet. This plan will not charge you until its payment link is configured.</div>}
              </div>
            </section>
          })}
        </div>
        <p className="mt-6 text-center text-xs leading-5 text-slate-500">Subscriptions renew until canceled. One-time purchases do not renew. Final theme availability and benefits are shown before payment. Need help? <a className="underline underline-offset-2" href="mailto:support@streetspotapp.com?subject=StreetSpot%20Theme%20Studio">Contact StreetSpot support</a>.</p>
      </div>
    </main>
  )
}
