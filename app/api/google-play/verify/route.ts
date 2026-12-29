import { NextRequest, NextResponse } from "next/server"
import { errorResponse, requireUser, supabaseServiceFetch } from "@/lib/supabase-admin"
import { acknowledgeGooglePlayPurchase, isGooglePlayCredentialsConfigured, verifyGooglePlayPurchase } from "@/lib/google-play-billing"
import { findGooglePlayProductBySku } from "@/lib/google-play-products"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const vendorFeatures = ["vendor_bronze", "vendor_silver", "vendor_gold", "vendor_lifetime"]
type EntitlementRow = { feature: string; status: string; billing_provider: string; purchase_token: string | null; current_period_end: string | null }

function isActive(row: EntitlementRow) {
  const end = row.current_period_end ? Date.parse(row.current_period_end) : null
  return (row.status === "active" && (end === null || end > Date.now())) || (row.status === "past_due" && end !== null && end > Date.now())
}

function conflictForPurchase(product: { feature: string; category: string }, rows: EntitlementRow[]) {
  const active = rows.filter(isActive)
  if (product.category === "vendor") return active.find(row => vendorFeatures.includes(row.feature))
  if (product.category === "theme") return active.find(row => row.feature.startsWith("theme_"))
  return undefined
}

async function persistGooglePlayPurchase(userId: string, purchaseToken: string, data: Record<string, unknown>) {
  const inserted = await supabaseServiceFetch<Array<{ user_id: string; feature: string }>>(
    "google_play_purchase_records?on_conflict=purchase_token",
    {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
      body: JSON.stringify({ ...data, user_id: userId, purchase_token: purchaseToken }),
    },
  )
  if (inserted.length) return true

  // A concurrent request may have claimed this token. Never merge-overwrite its owner.
  const owner = await supabaseServiceFetch<Array<{ user_id: string; feature: string }>>(
    "google_play_purchase_records?purchase_token=eq." + encodeURIComponent(purchaseToken) + "&select=user_id,feature&limit=1",
  )
  if (!owner[0] || owner[0].user_id !== userId || owner[0].feature !== data.feature) return false
  await supabaseServiceFetch("google_play_purchase_records?purchase_token=eq." + encodeURIComponent(purchaseToken), {
    method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify(data),
  })
  return true
}

export async function POST(request: NextRequest) {
  try {
    if (process.env.GOOGLE_PLAY_BILLING_ENABLED !== "true" || !isGooglePlayCredentialsConfigured()) {
      return NextResponse.json({ ok: false, code: "PLAY_BILLING_DISABLED", error: "Google Play Billing is not enabled on this server yet." }, { status: 503 })
    }
    const user = await requireUser(request)
    let body: { productId?: unknown; purchaseToken?: unknown; eventId?: unknown }
    try { body = await request.json() as typeof body } catch {
      return NextResponse.json({ ok: false, error: "A Google Play purchase token is required." }, { status: 400 })
    }
    const productId = typeof body.productId === "string" ? body.productId : ""
    const purchaseToken = typeof body.purchaseToken === "string" ? body.purchaseToken : ""
    let eventId = typeof body.eventId === "string" ? body.eventId : null
    const product = findGooglePlayProductBySku(productId)
    if (!product || purchaseToken.length < 20 || purchaseToken.length > 4096) {
      return NextResponse.json({ ok: false, error: "The Google Play product or purchase token is invalid." }, { status: 400 })
    }

    const existingToken = await supabaseServiceFetch<Array<{ user_id: string; feature: string; event_id: string | null }>>(
      "google_play_purchase_records?purchase_token=eq." + encodeURIComponent(purchaseToken) + "&select=user_id,feature,event_id&limit=1",
    )
    eventId = eventId ?? existingToken[0]?.event_id ?? null
    if (product.category === "event" && (!eventId || !uuid.test(eventId))) {
      return NextResponse.json({ ok: false, error: "Save your private event draft before purchasing its hosting package." }, { status: 400 })
    }
    if (existingToken[0] && existingToken[0].user_id !== user.id) {
      return NextResponse.json({ ok: false, error: "This Google Play purchase is already associated with another StreetSpot account." }, { status: 409 })
    }
    if (existingToken[0] && existingToken[0].feature !== product.feature) {
      return NextResponse.json({ ok: false, error: "This purchase token belongs to a different product." }, { status: 409 })
    }
    if (existingToken[0]?.event_id && eventId && existingToken[0].event_id !== eventId) {
      return NextResponse.json({ ok: false, error: "This purchase token is already linked to a different private event." }, { status: 409 })
    }

    if (product.category === "event") {
      const events = await supabaseServiceFetch<Array<{ id: string; status: string; starts_at: string }>>(
        "private_events?id=eq." + encodeURIComponent(eventId!) + "&host_id=eq." + encodeURIComponent(user.id) + "&select=id,status,starts_at&limit=1",
      )
      const prior = await supabaseServiceFetch<Array<{ google_play_purchase_token: string | null }>>(
        "event_hosting_purchases?event_id=eq." + encodeURIComponent(eventId!) + "&select=google_play_purchase_token&limit=1",
      )
      const isExistingPurchaseRestore = prior[0]?.google_play_purchase_token === purchaseToken
      if (!events[0] || Date.parse(events[0].starts_at) <= Date.now() || (events[0].status !== "draft" && !isExistingPurchaseRestore)) {
        return NextResponse.json({ ok: false, error: "Only your own future event draft can be purchased; an existing purchase can be restored after publication." }, { status: 404 })
      }
      if (prior[0] && prior[0].google_play_purchase_token !== purchaseToken) {
        return NextResponse.json({ ok: false, error: "This event already has a confirmed hosting purchase." }, { status: 409 })
      }
      const pendingEventPurchase = await supabaseServiceFetch<Array<{ purchase_token: string }>>(
        "google_play_purchase_records?event_id=eq." + encodeURIComponent(eventId!) + "&status=in.(pending,active)&select=purchase_token&limit=1",
      )
      if (pendingEventPurchase[0] && pendingEventPurchase[0].purchase_token !== purchaseToken) {
        return NextResponse.json({ ok: false, error: "This event already has a pending or confirmed Google Play purchase." }, { status: 409 })
      }
    }

    if (product.category !== "event") {
      const existingEntitlements = await supabaseServiceFetch<EntitlementRow[]>(
        "account_entitlements?user_id=eq." + encodeURIComponent(user.id) + "&select=feature,status,billing_provider,purchase_token,current_period_end",
      )
      const activeConflict = conflictForPurchase(product, existingEntitlements)
      const pendingRecords = await supabaseServiceFetch<Array<{ feature: string; purchase_token: string }>>(
        "google_play_purchase_records?user_id=eq." + encodeURIComponent(user.id) + "&status=in.(pending,active,past_due)&select=feature,purchase_token",
      )
      const pendingConflict = product.category === "vendor"
        ? pendingRecords.find(row => vendorFeatures.includes(row.feature))
        : product.category === "theme" ? pendingRecords.find(row => row.feature.startsWith("theme_")) : undefined
      const blocking = activeConflict ?? (pendingConflict ? { ...pendingConflict, billing_provider: "google_play" } : undefined)
      if (blocking && blocking.purchase_token !== purchaseToken) {
        return NextResponse.json({ ok: false, code: "EXISTING_ENTITLEMENT", error: "Your account already has an active or pending " + blocking.feature.replaceAll("_", " ") + " entitlement. Do not purchase again.", managementPlatform: blocking.billing_provider === "google_play" ? "google_play" : "web" }, { status: 409 })
      }
    }

    const verified = await verifyGooglePlayPurchase(product.sku, purchaseToken, product.type)
    if (verified.status === "pending") {
      const saved = await persistGooglePlayPurchase(user.id, purchaseToken, {
        feature: product.feature, product_id: product.sku, sku: product.sku,
        product_type: product.type, status: "pending", event_id: eventId,
        raw_state: verified.rawState, updated_at: new Date().toISOString(),
      })
      if (!saved) return NextResponse.json({ ok: false, error: "This Google Play purchase token is already associated with another StreetSpot account or product." }, { status: 409 })
      return NextResponse.json({ ok: true, pending: true, message: "Google Play is still processing this purchase. Access activates after payment completes." }, { status: 202 })
    }
    if (["refunded", "revoked", "inactive"].includes(verified.status)) {
      return NextResponse.json({ ok: false, error: "Google Play does not report this as a completed, active purchase." }, { status: 402 })
    }

    const entitlements = product.category === "event" ? [] : await supabaseServiceFetch<EntitlementRow[]>(
      "account_entitlements?user_id=eq." + encodeURIComponent(user.id) + "&select=feature,status,billing_provider,purchase_token,current_period_end",
    )
    const conflict = conflictForPurchase(product, entitlements)
    const pendingPlayRecords = product.category === "event" ? [] : await supabaseServiceFetch<Array<{ feature: string; purchase_token: string; status: string }>>(
      "google_play_purchase_records?user_id=eq." + encodeURIComponent(user.id) + "&status=in.(pending,active,past_due)&select=feature,purchase_token,status",
    )
    const pendingConflict = product.category === "vendor"
      ? pendingPlayRecords.find(row => vendorFeatures.includes(row.feature))
      : product.category === "theme"
        ? pendingPlayRecords.find(row => row.feature.startsWith("theme_"))
        : undefined
    const blockingConflict = conflict ?? (pendingConflict ? { ...pendingConflict, billing_provider: "google_play", current_period_end: null } : undefined)
    if (blockingConflict && blockingConflict.purchase_token !== purchaseToken) {
      return NextResponse.json({
        ok: false, code: "EXISTING_ENTITLEMENT",
        error: "Your account already has an active or pending " + blockingConflict.feature.replaceAll("_", " ") + " entitlement. Do not purchase again. Manage it through " + (blockingConflict.billing_provider === "google_play" ? "Google Play subscriptions" : "the StreetSpot website") + ".",
        managementPlatform: blockingConflict.billing_provider === "google_play" ? "google_play" : "web",
      }, { status: 409 })
    }

    if (!verified.acknowledged) await acknowledgeGooglePlayPurchase(product.sku, purchaseToken, product.type)
    const now = new Date().toISOString()
    const saved = await persistGooglePlayPurchase(user.id, purchaseToken, {
      feature: product.feature, product_id: product.sku, sku: product.sku,
      product_type: product.type, provider_order_id: verified.orderId,
      status: verified.status, current_period_end: verified.currentPeriodEnd, auto_renewing: verified.autoRenewing,
      cancel_at_period_end: verified.cancelAtPeriodEnd, acknowledged: true, canceled_at: verified.canceledAt,
      refunded_at: verified.refundedAt, revocation_reason: verified.revocationReason, event_id: eventId,
      raw_state: verified.rawState, updated_at: now,
    })
    if (!saved) return NextResponse.json({ ok: false, error: "This Google Play purchase token is already associated with another StreetSpot account or product." }, { status: 409 })

    if (product.category === "event") {
      const tier = product.feature === "event_hosting_invite" ? "invite" : product.feature === "event_hosting_hosted" ? "hosted" : "signature"
      const guestLimit = tier === "invite" ? 1 : tier === "hosted" ? 50 : 200
      const inserted = await supabaseServiceFetch<Array<{ id: string }>>("event_hosting_purchases?on_conflict=event_id", {
        method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
        body: JSON.stringify({
          event_id: eventId, user_id: user.id, tier, status: "paid", guest_limit: guestLimit,
          billing_provider: "google_play", provider_customer_id: null, provider_subscription_id: null,
          purchase_token: purchaseToken, product_id: product.sku, sku: product.sku,
          google_play_purchase_token: purchaseToken, google_play_product_id: product.sku,
          provider_order_id: verified.orderId, current_period_end: null, canceled_at: null,
          refunded_at: null, revocation_reason: null, updated_at: now,
        }),
      })
      if (!inserted?.length) {
        const prior = await supabaseServiceFetch<Array<{ google_play_purchase_token: string | null }>>(
          "event_hosting_purchases?event_id=eq." + encodeURIComponent(eventId!) + "&select=google_play_purchase_token&limit=1",
        )
        if (prior[0]?.google_play_purchase_token !== purchaseToken) {
          return NextResponse.json({ ok: false, error: "This event already has a different confirmed purchase." }, { status: 409 })
        }
      }
    } else {
      await supabaseServiceFetch("account_entitlements?on_conflict=user_id,feature", {
        method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({
          user_id: user.id, feature: product.feature, status: verified.status,
          billing_provider: "google_play", provider_customer_id: null,
          provider_subscription_id: product.type === "subscription" ? purchaseToken : null,
          purchase_token: purchaseToken, product_id: product.sku, sku: product.sku,
          management_platform: "google_play", cancel_at_period_end: verified.cancelAtPeriodEnd,
          canceled_at: verified.canceledAt, refunded_at: null, revocation_reason: null,
          current_period_end: verified.currentPeriodEnd,
          stripe_customer_id: null, stripe_subscription_id: null, stripe_payment_intent_id: null,
          stripe_revocation_reason: null, updated_at: now,
        }),
      })
    }

    return NextResponse.json({ ok: true, pending: false, feature: product.feature, status: verified.status, currentPeriodEnd: verified.currentPeriodEnd, cancelAtPeriodEnd: verified.cancelAtPeriodEnd, managementPlatform: "google_play" }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("[google-play-verify] purchase verification failed", error)
    return errorResponse(error)
  }
}
