import { NextResponse } from "next/server"
import { SEEDED_CLAIMABLE_VENDORS, type ClaimableVendor } from "@/lib/claimable-vendors"
import { errorResponse, supabaseFetch, supabaseServiceFetch } from "@/lib/supabase-admin"

export const dynamic = "force-dynamic"

type ClaimStatus = "CLAIMED" | "PENDING_VERIFICATION" | "UNCLAIMED"

type PublicCatalogRow = {
  seed_id: string
  vendor_id: string
  name: string
  description: string
  category: string
  claim_status: ClaimStatus
  latitude: number | null
  longitude: number | null
}

type DatabaseCandidate = {
  id: string
  seed_id: string
  name: string
  description: string | null
  category: string | null
  owner_id: string | null
  vendor_locations: Array<{
    latitude: number
    longitude: number
    is_live: boolean
    updated_at: string
  }>
  vendor_claims: Array<{ status: string }>
}

type AttributionRow = {
  vendor_id: string
  source_provider: string
  source_license: string
  attribution_notice: string
}

const FOURSQUARE_ATTRIBUTION =
  "Data from Foursquare. Copyright 2024 Foursquare Labs, Inc. All rights reserved. Available under Apache 2.0. Foursquare data was transformed to the Overture schema. Changed: 2026-03-18. NOTICE.txt: https://opensource.foursquare.com/places-notice-txt/."

function fallbackSourceAttribution(metadata: Record<string, string>): string | undefined {
  const raw = metadata.source_licenses
  if (!raw) return undefined
  const notices = ["© Overture Maps Foundation."]
  for (const entry of raw.split(",").map(value => value.trim()).filter(Boolean)) {
    const separator = entry.lastIndexOf(":")
    const provider = (separator >= 0 ? entry.slice(0, separator) : entry).trim()
    const license = (separator >= 0 ? entry.slice(separator + 1) : "not_provided").trim()
    const notice = provider.toLowerCase().includes("foursquare")
      ? FOURSQUARE_ATTRIBUTION
      : `Source: ${provider}; license: ${license}.`
    if (!notices.includes(notice)) notices.push(notice)
  }
  return notices.join(" ")
}

const PAGE_SIZE = 1000
const MAX_CANDIDATES = 10000

function validCoordinates(latitude: unknown, longitude: unknown): boolean {
  return typeof latitude === "number" && Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 &&
    typeof longitude === "number" && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180
}

function parseDescription(description: string | null) {
  const fields: Record<string, string> = {}
  for (const segment of (description ?? "").split(" | ")) {
    const separator = segment.indexOf("=")
    if (separator > 0) fields[segment.slice(0, separator).trim()] = segment.slice(separator + 1).trim()
  }
  return fields
}

async function loadStaticCatalog(): Promise<ClaimableVendor[]> {
  const seedIds = SEEDED_CLAIMABLE_VENDORS.map(vendor => vendor.id)
  const catalog = await supabaseFetch<PublicCatalogRow[]>("rpc/get_public_seeded_vendor_catalog", {
    method: "POST",
    body: JSON.stringify({ p_seed_ids: seedIds }),
  })
  const bySeed = new Map(catalog.map(row => [row.seed_id, row]))
  return SEEDED_CLAIMABLE_VENDORS.map(candidate => {
    const row = bySeed.get(candidate.id)
    const latitude = row?.latitude
    const longitude = row?.longitude
    const hasCoordinates = validCoordinates(latitude, longitude)
    const status = row?.claim_status ?? "UNCLAIMED"
    return {
      ...candidate,
      ...(candidate.isFixedLocation && hasCoordinates
        ? { lat: latitude as number, lng: longitude as number }
        : {}),
      claimed: status !== "UNCLAIMED",
      claimStatus: status,
    }
  })
}

async function loadDatabaseCatalog(): Promise<ClaimableVendor[]> {
  const rows: DatabaseCandidate[] = []
  for (let offset = 0; offset < MAX_CANDIDATES; offset += PAGE_SIZE) {
    const page = await supabaseServiceFetch<DatabaseCandidate[]>(
      `vendors?seed_id=like.seed-*&is_live=eq.false&select=id,seed_id,name,description,category,owner_id,vendor_locations(latitude,longitude,is_live,updated_at),vendor_claims(status)&order=seed_id.asc`,
      { headers: { Range: `${offset}-${offset + PAGE_SIZE - 1}` } },
    )
    rows.push(...page)
    if (page.length < PAGE_SIZE) break
  }
  let attributionByVendorId = new Map<string, AttributionRow>()
  if (rows.length > 0) {
    try {
      const attributionRows = await supabaseServiceFetch<AttributionRow[]>(
        "rpc/get_vendor_source_attributions",
        {
          method: "POST",
          body: JSON.stringify({ p_vendor_ids: rows.map(row => row.id) }),
        },
      )
      attributionByVendorId = new Map(attributionRows.map(row => [row.vendor_id, row]))
    } catch {
      // The pending provenance RPC may not be applied yet; description metadata remains a safe fallback.
    }
  }
  const staticBySeed = new Map(SEEDED_CLAIMABLE_VENDORS.map(candidate => [candidate.id, candidate]))
  return rows.map(row => {
    const existing = staticBySeed.get(row.seed_id)
    const description = row.description ?? ""
    const metadata = parseDescription(description)
    const provenance = attributionByVendorId.get(row.id)
    const sourceAttribution = provenance?.attribution_notice?.trim() || fallbackSourceAttribution(metadata)
    const providerNames = provenance?.source_provider ?? metadata.source_licenses ?? ""
    const location = [...(row.vendor_locations ?? [])]
      .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))[0]
    const hasCoordinates = validCoordinates(location?.latitude, location?.longitude)
    const isOvertureCandidate = Boolean(provenance) || description.includes("Overture Places candidate") || description.includes("Overture Maps Places")
    const isFixedLocation = existing?.isFixedLocation ?? isOvertureCandidate
    const claims = row.vendor_claims ?? []
    const status: ClaimStatus = row.owner_id || claims.some(claim => claim.status === "approved")
      ? "CLAIMED"
      : claims.some(claim => claim.status === "pending")
        ? "PENDING_VERIFICATION"
        : "UNCLAIMED"

    return {
      ...existing,
      id: row.seed_id,
      name: row.name,
      cuisine: existing?.cuisine ?? metadata.category ?? row.category ?? undefined,
      city: existing?.city,
      state: existing?.state,
      country: existing?.country,
      area: existing?.area ?? metadata.address ?? undefined,
      address: existing?.address ?? metadata.address ?? undefined,
      ...(location && hasCoordinates && isFixedLocation
        ? { lat: location.latitude, lng: location.longitude, isFixedLocation: true }
        : {}),
      ...(isOvertureCandidate
        ? { source: providerNames.toLowerCase().includes("foursquare") ? "Overture Maps Places / Foursquare" : "Overture Maps Places" }
        : existing?.source ? { source: existing.source } : {}),
      ...(sourceAttribution ? { sourceAttribution } : {}),
      claimed: status !== "UNCLAIMED",
      claimStatus: status,
    }
  })
}

export async function GET() {
  try {
    const hasServiceKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY)
    const vendors = hasServiceKey ? await loadDatabaseCatalog() : await loadStaticCatalog()
    return NextResponse.json(
      { ok: true, vendors, truncated: hasServiceKey && vendors.length === MAX_CANDIDATES },
      { headers: { "Cache-Control": "no-store" } },
    )
  } catch (error) {
    return errorResponse(error)
  }
}
