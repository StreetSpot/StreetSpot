import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, CheckCircle2, MapPin, Megaphone, Smartphone, Store } from "lucide-react"
import { HybridBillingButton } from "@/components/hybrid-billing-button"
import { HybridBillingPrice } from "@/components/hybrid-billing-price"
import type { GooglePlayPlan } from "@/lib/google-play-products"

export const metadata: Metadata = {
  title: "Get Your Local Business Seen",
  description: "Choose a monthly vendor plan or a one-time Lifetime Gold Premier offer, then publish your business location and hours so nearby customers can discover you.",
  alternates: { canonical: "https://streetspotapp.com/vendors" },
  openGraph: {
    title: "Get Your Local Business Seen | StreetSpot",
    description: "Put your food truck, pop-up, or local business on the map with StreetSpot.",
    url: "https://streetspotapp.com/vendors",
    type: "website",
  },
}

const plans = [
  { id: "bronze", name: "Bronze", price: "$4.99", cadence: "/ month", detail: "For a business starting its live map presence.", features: ["Bronze badge on your live pin", "Priority listing boost", "Basic business analytics"] },
  { id: "silver", name: "Silver", price: "$14.99", cadence: "/ month", detail: "For vendors who want stronger map visibility and menu promotion.", features: ["Silver badge and glow treatment", "Higher map placement", "Menu highlight", "Customer-favorites boost"] },
  { id: "gold", name: "Gold", price: "$29.99", cadence: "/ month", detail: "The highest recurring vendor visibility tier.", features: ["Pulsing gold map pin", "Top-of-map placement", "Featured vendor badge", "Priority in search", "Full analytics suite"] },
  { id: "lifetime_premier", name: "Lifetime Gold Premier", price: "$149", cadence: "one time", detail: "One payment for lifetime Gold Premier vendor benefits. No monthly fees.", features: ["All Gold visibility benefits", "Lifetime access to Gold tier", "No recurring subscription"], featured: true },
]

const benefits = [
  "Publish your business location and operating hours",
  "Help nearby customers discover your food truck, cart, or pop-up",
  "Keep your business details and live status up to date",
  "Share specials, event appearances, and relocation updates",
]

export default function VendorsPage() {
  return (
    <main className="min-h-dvh bg-[#f6f7f2] text-[#17231f]">
      <section className="relative overflow-hidden border-b border-[#e1e5dc]">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(37,128,82,0.12),transparent_45%),radial-gradient(ellipse_at_bottom_left,rgba(240,100,53,0.12),transparent_42%)]" />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.1fr_.9fr] lg:items-center">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-[#d7e7d8] bg-white px-3 py-1.5 text-xs font-black uppercase tracking-[.18em] text-[#258052]">
              <Store className="h-4 w-4 text-[#f06435]" /> StreetSpot for businesses
            </p>
            <h1 className="mt-6 max-w-3xl text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">
              Get your local business <span className="text-[#258052]">seen.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-[#59645f] sm:text-lg">
              Put your food truck, cart, pop-up shop, or local business on the map. Create an account, choose a monthly plan or lifetime Gold Premier offer, and publish your location and hours so nearby customers can find you.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="#vendor-plans" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#f06435] px-6 py-3 font-black text-white transition hover:brightness-105">
                Compare vendor plans <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/account?next=%2F%3Fview%3Dfounder-login" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[#258052]/30 bg-white px-6 py-3 font-bold text-[#258052] transition hover:bg-[#eaf5ed]">
                Create a free account
              </Link>
              <Link href="/discover-local-spots" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[#258052]/30 bg-white px-6 py-3 font-bold text-[#258052] transition hover:bg-[#eaf5ed]">
                Explore local spots
              </Link>
            </div>
            <p className="mt-3 text-xs leading-5 text-[#7a857e]">Website purchases use Stripe. Purchases inside the StreetSpot Android Play Store app use Google Play Billing. Customer traffic and sales are not guaranteed.</p>
          </div>
          <div className="rounded-3xl border border-[#e1e5dc] bg-white p-6 shadow-xl shadow-[#17231f]/5 sm:p-8">
            <p className="text-xs font-black uppercase tracking-[.2em] text-[#f06435]">Built for local business</p>
            <h2 className="mt-3 text-2xl font-black sm:text-3xl">Your spot. Your hours. Your customers can find you.</h2>
            <ul className="mt-6 space-y-4">
              {benefits.map((benefit) => (
                <li key={benefit} className="flex gap-3 text-sm leading-6 text-[#46534c]">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#258052]" /> {benefit}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="vendor-plans" className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-black uppercase tracking-[.2em] text-[#258052]">Choose your plan</p>
          <h2 className="mt-3 text-3xl font-black sm:text-4xl">Pick the vendor tier that fits your business.</h2>
          <p className="mt-3 leading-7 text-[#59645f]">Choose a recurring plan or a one-time lifetime purchase. Website checkout uses Stripe; the Android Play Store app uses Google Play Billing. Your purchase is subject to the terms shown by the payment provider.</p>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {plans.map((plan) => (
            <article key={plan.id} className={`flex flex-col rounded-2xl border bg-white p-6 shadow-sm ${plan.featured ? "border-[#258052] ring-2 ring-[#258052]/10" : "border-[#e1e5dc]"}`}>
              <div className="flex items-center gap-3">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${plan.featured ? "bg-[#eaf5ed] text-[#258052]" : "bg-[#fff0e8] text-[#f06435]"}`}>
                  <Store className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-xl font-black">{plan.name}</h3>
                  <p className="text-xs text-[#7a857e]">{plan.id === "lifetime_premier" ? "One-time lifetime purchase" : "Vendor subscription"}</p>
                </div>
              </div>
              <p className="mt-5 text-4xl font-black tracking-tight text-[#17231f]"><HybridBillingPrice plan={plan.id as GooglePlayPlan} fallbackPrice={plan.price} /><span className="ml-1 text-sm font-semibold text-[#7a857e]">{plan.cadence}</span></p>
              <p className="mt-3 text-sm leading-6 text-[#59645f]">{plan.detail}</p>
              <ul className="mt-3 flex-1 space-y-2 text-sm text-[#46534c]">
                {plan.features.map(feature => <li key={feature} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#258052]" />{feature}</li>)}
              </ul>
              <p className="mt-4 text-xs text-[#7a857e]">{plan.id === "lifetime_premier" ? "One-time payment. No recurring fee." : "Monthly subscription; renewal terms are shown by your payment provider."}</p>
              <HybridBillingButton plan={plan.id as GooglePlayPlan} href={`/api/billing/checkout?plan=${plan.id}`} label="Continue" className={`mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-black transition ${plan.featured ? "bg-[#f06435] text-white hover:brightness-105" : "border border-[#258052]/30 text-[#258052] hover:bg-[#eaf5ed]"}`} />
            </article>
          ))}
        </div>

        <section aria-label="What happens after a vendor purchase" className="mt-10 rounded-2xl border border-[#d7e7d8] bg-white p-6">
          <h3 className="text-xl font-black">What happens after you purchase?</h3>
          <ol className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <li><strong className="block text-[#258052]">1. Sign in or create an account</strong><span className="mt-1 block leading-6 text-[#59645f]">Use the same StreetSpot account at checkout and when you return.</span></li>
            <li><strong className="block text-[#258052]">2. Your payment provider confirms</strong><span className="mt-1 block leading-6 text-[#59645f]">StreetSpot activates the plan only after Stripe or Google Play verifies the purchase.</span></li>
            <li><strong className="block text-[#258052]">3. Open Vendor Studio</strong><span className="mt-1 block leading-6 text-[#59645f]">Enter your business name, claim an existing listing, or create a new one.</span></li>
            <li><strong className="block text-[#258052]">4. Complete and publish</strong><span className="mt-1 block leading-6 text-[#59645f]">Add a real description, confirm your location and hours, then publish your live map pin.</span></li>
          </ol>
          <p className="mt-4 text-sm leading-6 text-[#59645f]">A paid plan does not automatically create a business listing or invent your location. If you paid but access is missing, do not pay again—contact <a className="font-bold text-[#258052] underline" href="mailto:support@streetspotapp.com">support@streetspotapp.com</a> with your receipt.</p>
          <Link href="/vendor-studio" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#258052] px-5 py-3 text-sm font-black text-white">Open Vendor Studio <ArrowRight className="h-4 w-4" /></Link>
        </section>
      </section>

      <section className="border-t border-[#e1e5dc] bg-white">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-12 sm:px-8 md:grid-cols-3">
          <div className="flex gap-3">
            <MapPin className="h-6 w-6 shrink-0 text-[#f06435]" />
            <div><h3 className="font-extrabold">Location-led discovery</h3><p className="mt-1 text-sm leading-6 text-[#59645f]">Make it easier for people nearby to find the places and vendors they care about.</p></div>
          </div>
          <div className="flex gap-3">
            <Smartphone className="h-6 w-6 shrink-0 text-[#258052]" />
            <div><h3 className="font-extrabold">Update your spot</h3><p className="mt-1 text-sm leading-6 text-[#59645f]">Keep your listing details and availability accurate as your business moves.</p></div>
          </div>
          <div className="flex gap-3">
            <Megaphone className="h-6 w-6 shrink-0 text-[#f06435]" />
            <div><h3 className="font-extrabold">Share your hustle</h3><p className="mt-1 text-sm leading-6 text-[#59645f]">Prepare business updates about specials, new locations, and event appearances.</p></div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#e1e5dc] px-5 py-6 text-center text-sm text-[#7a857e]">
        <Link href="/" className="font-semibold text-[#258052] hover:text-[#f06435]">StreetSpot home</Link>
        <span className="mx-3">·</span>
        <Link href="/terms" className="hover:text-[#258052]">Terms</Link>
        <span className="mx-3">·</span>
        <Link href="/privacy" className="hover:text-[#258052]">Privacy</Link>
      </footer>
    </main>
  )
}
