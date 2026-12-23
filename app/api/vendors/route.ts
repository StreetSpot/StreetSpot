import { NextRequest } from "next/server"
import { errorResponse, requireUser, supabaseFetch, supabaseServiceFetch } from "@/lib/supabase-admin"
import { sourceAttributionFromDescription } from "@/lib/source-attribution"
import { normalizeSupabaseRelation } from "@/lib/normalize-supabase-relation"

export const dynamic = "force-dynamic"

const isValidCoordinate = (latitude: number, longitude: number) =>
  Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 &&
  Number.isFinite(longitude) && longitude >= -180 && longitude <= 180
const isValidClosingTime = (value: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)

interface VendorRow {
  id: string
  seed_id: string | null
  name: string
  description: string | null
  is_live: boolean
  is_premium: boolean
  theme_key: "default" | "street_style" | "creator" | "brand_studio"
  closing_time: string
  created_at: string
  vendor_locations: Array<{ latitude: number; longitude: number; is_live: boolean }> | { latitude: number; longitude: number; is_live: boolean } | null
}

function toPublicVendor(vendor: VendorRow) {
  const locations = normalizeSupabaseRelation(vendor.vendor_locations)
  const location = locations.find((item) => item.is_live)
  const createdAt = Date.parse(vendor.created_at)
  if (!location || !isValidCoordinate(location.latitude, location.longitude) || !isValidClosingTime(vendor.closing_time) || !Number.isFinite(createdAt)) return null
  return {
    id: vendor.id,
    name: vendor.name,
    description: vendor.description ?? "Street vendor",
    lat: location.latitude,
    lng: location.longitude,
    closingTime: vendor.closing_time,
    isLive: true,
    isPremium: vendor.is_premium === true,
    themeKey: vendor.theme_key ?? "default",
    createdAt,
    ...(vendor.seed_id?.startsWith("seed-overture-")
      ? { seedId: vendor.seed_id, source: "Overture Maps Places" }
      : {}),
    ...(sourceAttributionFromDescription(vendor.description)
      ? { sourceAttribution: sourceAttributionFromDescription(vendor.description) }
      : {}),
  }
}

export async function GET() {
  try {
    const rows = await supabaseFetch<VendorRow[]>(
      "vendors?is_live=eq.true&select=id,seed_id,name,description,is_live,is_premium,theme_key,closing_time,created_at,vendor_locations(latitude,longitude,is_live)&order=created_at.desc"
    )
    const vendors = rows.filter((vendor) => vendor.is_live)
      .map(toPublicVendor)
      .filter((vendor): vendor is NonNullable<typeof vendor> => vendor !== null)

    const hasServiceKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY)
    if (hasServiceKey && vendors.length > 0) {
      try {
        const attributionRows = await supabaseServiceFetch<Array<{
          vendor_id: string
          attribution_notice: string
        }>>(
          "rpc/get_vendor_source_attributions",
          {
            method: "POST",
            body: JSON.stringify({ p_vendor_ids: vendors.map(vendor => vendor.id) }),
          },
        )
        const byVendorId = new Map(attributionRows.map(row => [row.vendor_id, row.attribution_notice]))
        for (const vendor of vendors) {
          const notice = byVendorId.get(vendor.id)?.trim()
          if (notice) vendor.sourceAttribution = notice
        }
      } catch {
        // The attribution RPC is pending migration; keep description metadata as a fallback.
      }
    }
    return Response.json({ vendors }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request)
    const body = await request.json().catch(() => null) as Record<string, unknown> | null
    if (!body || typeof body !== "object" || Array.isArray(body)) return Response.json({ ok: false, code: "INVALID_JSON" }, { status: 400 })
    const name = typeof body.name === "string" ? body.name.trim() : ""
    const description = typeof body.description === "string" ? body.description.trim() : ""
    const category = typeof body.category === "string" ? body.category.trim().slice(0, 80) : "vendor"
    const closingTime = typeof body.closingTime === "string" ? body.closingTime : ""
    const lat = typeof body.lat === "number" ? body.lat : Number.NaN
    const lng = typeof body.lng === "number" ? body.lng : Number.NaN
    if (description.length < 20) return Response.json({ ok: false, code: "DESCRIPTION_REQUIRED", error: "Add an accurate business description of at least 20 characters before publishing." }, { status: 400 })
    if (name.length < 1 || name.length > 160 || description.length > 2000 || category.length > 80 || !isValidClosingTime(closingTime) || !isValidCoordinate(lat, lng)) {
      return Response.json({ ok: false, code: "INVALID_VENDOR" }, { status: 400 })
    }
    const id = await supabaseFetch<string>("rpc/publish_vendor", {
      method: "POST",
      body: JSON.stringify({ p_name: name, p_description: description, p_category: category, p_lat: lat, p_lng: lng, p_closing_time: closingTime }),
    }, user.accessToken)
    let isPremium = false
    let themeKey: VendorRow["theme_key"] = "default"
    try {
      const rows = await supabaseFetch<Array<{ is_premium: boolean; theme_key: VendorRow["theme_key"] }>>(
        `vendors?id=eq.${encodeURIComponent(id)}&owner_id=eq.${encodeURIComponent(user.id)}&select=is_premium,theme_key&limit=1`, {}, user.accessToken,
      )
      isPremium = rows[0]?.is_premium === true
      themeKey = rows[0]?.theme_key ?? "default"
    } catch {}
    return Response.json({
      ok: true,
      vendor: { id, name, description: description || "Street vendor", lat, lng, closingTime, isLive: true, isPremium, themeKey, createdAt: Date.now() },
    }, { status: 201, headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    return errorResponse(error)
  }
}
