import { NextRequest, NextResponse } from "next/server"
import { errorResponse, requireUser, supabaseFetch } from "@/lib/supabase-admin"

export const dynamic = "force-dynamic"

type ThemeKey = "default" | "street_style" | "creator" | "brand_studio"
type Entitlement = {
  feature: string
  status: "active" | "inactive" | "past_due" | "canceled"
  current_period_end: string | null
}
const themeKeys = new Set<ThemeKey>(["default", "street_style", "creator", "brand_studio"])

async function getAccess(userId: string, accessToken: string) {
  const rows = await supabaseFetch<Entitlement[]>(
    `account_entitlements?user_id=eq.${encodeURIComponent(userId)}&select=feature,status,current_period_end`,
    {},
    accessToken,
  )
  const now = Date.now()
  return new Set(rows.filter(row => {
    if (row.status === "active") return !row.current_period_end || Date.parse(row.current_period_end) > now
    return row.status === "past_due" && Boolean(row.current_period_end) && Date.parse(row.current_period_end!) > now
  }).map(row => row.feature))
}

function canUseTheme(theme: ThemeKey, features: Set<string>) {
  if (theme === "default") return true
  const hasCreator = features.has("theme_creator") || features.has("theme_brand_studio")
  const hasBrandStudio = features.has("theme_brand_studio")
  if (theme === "street_style") return features.has("theme_street_style") || hasCreator
  if (theme === "creator") return hasCreator
  return hasBrandStudio
}

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser(request)
    const [preferences, features, vendors, billingRows] = await Promise.all([
      supabaseFetch<Array<{ theme_key: ThemeKey }>>(
        `vendor_branding_preferences?user_id=eq.${encodeURIComponent(user.id)}&select=theme_key&limit=1`,
        {},
        user.accessToken,
      ),
      getAccess(user.id, user.accessToken),
      supabaseFetch<Array<{ id: string }>>(
        `vendors?owner_id=eq.${encodeURIComponent(user.id)}&select=id`,
        {},
        user.accessToken,
      ),
      supabaseFetch<Array<{ feature: string; status: string; billing_provider: "stripe" | "google_play"; management_platform: "web" | "google_play"; current_period_end: string | null }>>(
        `account_entitlements?user_id=eq.${encodeURIComponent(user.id)}&select=feature,status,billing_provider,management_platform,current_period_end,updated_at&order=updated_at.desc`,
        {},
        user.accessToken,
      ),
    ])
    const now = Date.now()
    const activeThemeEntitlement = billingRows.find(row =>
      ["theme_creator", "theme_brand_studio"].includes(row.feature) &&
      ((row.status === "active" && (!row.current_period_end || Date.parse(row.current_period_end) > now)) ||
        (row.status === "past_due" && Boolean(row.current_period_end) && Date.parse(row.current_period_end!) > now)),
    )
    return NextResponse.json({
      ok: true,
      themeKey: preferences[0]?.theme_key ?? "default",
      activeFeatures: [...features],
      vendorCount: vendors.length,
      subscriptionManager: activeThemeEntitlement ? {
        billing_provider: activeThemeEntitlement.billing_provider,
        management_platform: activeThemeEntitlement.management_platform,
      } : null,
    }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requireUser(request)
    const body = await request.json().catch(() => null) as { themeKey?: unknown } | null
    const theme = typeof body?.themeKey === "string" && themeKeys.has(body.themeKey as ThemeKey)
      ? body.themeKey as ThemeKey
      : null
    if (!theme) {
      return NextResponse.json({ ok: false, error: "Choose one of the available StreetSpot themes." }, { status: 400 })
    }

    const features = await getAccess(user.id, user.accessToken)
    if (!canUseTheme(theme, features)) {
      return NextResponse.json({
        ok: false,
        error: "That theme is not included with your current purchase. Choose an unlocked theme or review the available Theme Studio packages.",
      }, { status: 403 })
    }

    const now = new Date().toISOString()
    await supabaseFetch<Array<{ user_id: string }>>("vendor_branding_preferences?on_conflict=user_id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify({ user_id: user.id, theme_key: theme, updated_at: now }),
    }, user.accessToken)

    const vendors = await supabaseFetch<Array<{ id: string }>>(
      `vendors?owner_id=eq.${encodeURIComponent(user.id)}&select=id`,
      { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ theme_key: theme, updated_at: now }) },
      user.accessToken,
    )

    return NextResponse.json({
      ok: true,
      themeKey: theme,
      updatedVendors: vendors.length,
      message: vendors.length
        ? "Your theme preference is saved and applied to your StreetSpot business listing."
        : "Your theme preference is saved to your account. It will be applied automatically when you publish your first business listing.",
    }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    return errorResponse(error)
  }
}
