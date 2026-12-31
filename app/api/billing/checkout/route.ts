import { NextRequest, NextResponse } from "next/server"
import { errorResponse, requireUser, supabaseFetch, supabaseServiceFetch } from "@/lib/supabase-admin"

export const dynamic = "force-dynamic"

const paymentLinks: Record<string, { url: string; audience: "vendor" | "theme" | "host" }> = {
  lifetime_premier: { url: "https://buy.stripe.com/eVqbJ3dw63Xi53m9HO1VK0g", audience: "vendor" },
  bronze: { url: "https://buy.stripe.com/5kQaEZbnY65qgM4cU01VK0d", audience: "vendor" },
  silver: { url: "https://buy.stripe.com/aFa5kF0JkgK4cvO1bi1VK0e", audience: "vendor" },
  gold: { url: "https://buy.stripe.com/6oU7sNdw6ctO2Ve1bi1VK0f", audience: "vendor" },
  street_style: { url: "https://buy.stripe.com/14AcN7eAadxSeDW07e1VK0h", audience: "theme" },
  creator: { url: "https://buy.stripe.com/9B6aEZ3Vw79u1Ra07e1VK0i", audience: "theme" },
  brand_studio: { url: "https://buy.stripe.com/dRmbJ34ZAdxS7bu07e1VK0j", audience: "theme" },
  event_invite: { url: "https://buy.stripe.com/3cIdRb63EalG1Raf281VK0k", audience: "host" },
  event_hosted: { url: "https://buy.stripe.com/fZu6oJajUctO3ZiaLS1VK0l", audience: "host" },
  event_signature: { url: "https://buy.stripe.com/8x200l3Vw51m1Ra8DK1VK0m", audience: "host" },
}
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function GET(request: NextRequest) {
  const plan = request.nextUrl.searchParams.get("plan") ?? ""
  const selected = paymentLinks[plan]
  if (!selected) return NextResponse.json({ ok: false, error: "Unknown checkout plan." }, { status: 404 })
  const eventId = request.nextUrl.searchParams.get("eventId") ?? ""
  if (selected.audience === "host" && !uuidPattern.test(eventId)) {
    return NextResponse.json({ ok: false, error: "Create an event draft before purchasing event hosting." }, { status: 400 })
  }

  let user
  try {
    user = await requireUser(request)
  } catch (error) {
    if (error instanceof Response && error.status !== 401) return error
    if (!(error instanceof Response)) return errorResponse(error)
    // Preserve the selected plan through sign-in so customers continue directly to Stripe afterward.
    const next = selected.audience === "host" ? "/host/invitations" : `${request.nextUrl.pathname}${request.nextUrl.search}`
    const login = new URL("/account", request.url)
    login.searchParams.set("next", next)
    return NextResponse.redirect(login, 302)
  }

  if (selected.audience === "vendor") {
    const entitlements = await supabaseFetch<Array<{ feature: string; status: string; current_period_end: string | null }>>(
      `account_entitlements?user_id=eq.${encodeURIComponent(user.id)}&select=feature,status,current_period_end`, {}, user.accessToken,
    )
    const now = Date.now()
    const hasVendorPlan = entitlements.some(item =>
      ["vendor_bronze", "vendor_silver", "vendor_gold", "vendor_lifetime"].includes(item.feature) &&
      ((item.status === "active" && (!item.current_period_end || Date.parse(item.current_period_end) > now)) ||
        (item.status === "past_due" && Boolean(item.current_period_end) && Date.parse(item.current_period_end!) > now))
    )
    if (hasVendorPlan) {
      const dashboard = new URL("/vendor-studio", request.url)
      dashboard.searchParams.set("billing", "active")
      return NextResponse.redirect(dashboard, 303)
    }
  }

  if (selected.audience === "theme") {
    const entitlements = await supabaseFetch<Array<{ feature: string; status: string; current_period_end: string | null }>>(
      `account_entitlements?user_id=eq.${encodeURIComponent(user.id)}&select=feature,status,current_period_end`, {}, user.accessToken,
    )
    const now = Date.now()
    const hasThemePlan = entitlements.some(item =>
      item.feature.startsWith("theme_") &&
      ((item.status === "active" && (!item.current_period_end || Date.parse(item.current_period_end) > now)) ||
        (item.status === "past_due" && Boolean(item.current_period_end) && Date.parse(item.current_period_end!) > now)),
    )
    if (hasThemePlan) {
      const studio = new URL("/themes", request.url)
      studio.searchParams.set("billing", "active")
      return NextResponse.redirect(studio, 303)
    }
  }

  if (selected.audience === "host") {
    const events = await supabaseFetch<Array<{ id: string; status: string; starts_at: string }>>(
      `private_events?id=eq.${encodeURIComponent(eventId)}&host_id=eq.${encodeURIComponent(user.id)}&select=id,status,starts_at&limit=1`,
      {},
      user.accessToken,
    )
    if (!events[0] || events[0].status !== "draft") {
      return NextResponse.json({ ok: false, error: "Only your own unpublished event draft can be checked out." }, { status: 404 })
    }
    if (Date.parse(events[0].starts_at) <= Date.now()) {
      return NextResponse.json({ ok: false, error: "Past events cannot be checked out." }, { status: 400 })
    }
    const existing = await supabaseServiceFetch<Array<{ id: string }>>(
      `event_hosting_purchases?event_id=eq.${encodeURIComponent(eventId)}&status=eq.paid&select=id&limit=1`,
    )
    const pendingGooglePlay = await supabaseServiceFetch<Array<{ id: string }>>(
      `google_play_purchase_records?event_id=eq.${encodeURIComponent(eventId)}&status=in.(pending,active)&select=id&limit=1`,
    )
    if (existing[0] || pendingGooglePlay[0]) return NextResponse.json({ ok: false, error: "This event already has a pending or confirmed hosting purchase. Do not pay again." }, { status: 409 })
  }

  const checkout = new URL(selected.url)
  // Stripe Payment Link client_reference_id accepts only letters, numbers, hyphens, and underscores.
  // Use an underscore separator so event purchases retain both the host and event IDs.
  checkout.searchParams.set("client_reference_id", selected.audience === "host" ? `${user.id}_${eventId}` : user.id)
  if (user.email) checkout.searchParams.set("prefilled_email", user.email)
  checkout.searchParams.set("utm_source", "streetspotapp")
  checkout.searchParams.set("utm_medium", "in_app")
  checkout.searchParams.set("utm_campaign", selected.audience === "vendor" ? "vendor_subscription" : selected.audience === "host" ? "event_hosting" : "theme_studio")
  const response = NextResponse.redirect(checkout, 302)
  response.headers.set("Cache-Control", "no-store")
  return response
}
