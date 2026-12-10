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
  const batches = await Promise.all(
    Array.from({ length: Math.ceil(seedIds.length / 100) }, (_, index) =>
      supabaseFetch<PublicCatalogRow[]>("rpc/get_public_seeded_vendor_catalog", {
        method: "POST",
        body: JSON.stringify({ p_seed_ids: seedIds.slice(index * 100, (index + 1) * 100) }),
      }),
    ),
  )
  const bySeed = new Map(batches.flat().map(row => [row.seed_id, row]))
  return SEEDED_CLAIMABLE_VENDORS.map(candidate => {
    const row = bySeed.get(candidate.id)
    const fixed = candidate.isFixedLocation === true
    const latitude = row?.latitude
    const longitude = row?.longitude
    const hasCoordinates = validCoordinates(latitude, longitude)
    const status = row?.claim_status ?? "UNCLAIMED"
    return {
      ...candidate,
      ...(fixed && hasCoordinates ? { lat: latitude as number, lng: longitude as number } : {}),
      claimed: status !== "UNCLAIMED",
      claimStatus: status,
    }
  })
}

async function loadDatabaseCatalog(offset: number, limit: number): Promise<ClaimableVendor[]> {
  const rows = await supabaseServiceFetch<DatabaseCandidate[]>(
    `vendors?seed_id=like.seed-*&is_live=eq.false&select=id,seed_id,name,description,category,owner_id,vendor_locations(latitude,longitude,is_live,updated_at),vendor_claims(status)&order=seed_id.asc`,
    { headers: { Range: `${offset}-${offset + limit - 1}` } },
  )
  const staticBySeed = new Map(SEEDED_CLAIMABLE_VENDORS.map(candidate => [candidate.id, candidate]))
  return rows.map(row => {
    const existing = staticBySeed.get(row.seed_id)
    const description = row.description ?? ""
    const metadata = parseDescription(description)
    const location = [...(row.vendor_locations ?? [])]
      .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))[0]
    const hasCoordinates = validCoordinates(location?.latitude, location?.longitude)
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
      ...(location && hasCoordinates ? { lat: location.latitude, lng: location.longitude, isFixedLocation: true } : {}),
      ...(description.includes("Overture Places candidate") || description.includes("Overture Maps Places")
        ? { source: "Overture Maps Places" }
        : existing?.source ? { source: existing.source } : {}),
      claimed: status !== "UNCLAIMED",
      claimStatus: status,
    }
  })
}

export async function GET(request: Request) {
  try {
    const requestedOffset = Number(new URL(request.url).searchParams.get("offset") ?? "0")
    const offset = Number.isSafeInteger(requestedOffset) && requestedOffset >= 0
      ? Math.min(requestedOffset, MAX_CANDIDATES)
      : 0
    if (offset >= MAX_CANDIDATES) {
      return NextResponse.json(
        { ok: true, vendors: [], nextOffset: null, truncated: true },
        { headers: { "Cache-Control": "no-store" } },
      )
    }
    const limit = Math.min(PAGE_SIZE, MAX_CANDIDATES - offset)
    const hasServiceKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY)
    const allStatic = hasServiceKey ? null : await loadStaticCatalog()
    const vendors = hasServiceKey
      ? await loadDatabaseCatalog(offset, limit)
      : (allStatic ?? []).slice(offset, offset + limit)
    const nextOffset = vendors.length === limit && offset + vendors.length < MAX_CANDIDATES
      ? offset + vendors.length
      : null
    return NextResponse.json(
      { ok: true, vendors, nextOffset, truncated: nextOffset !== null && offset + vendors.length >= MAX_CANDIDATES },
      { headers: { "Cache-Control": "no-store" } },
    )
  } catch (error) {
    return errorResponse(error)
  }
}
