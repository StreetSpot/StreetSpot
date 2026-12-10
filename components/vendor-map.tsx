"use client"

import { useEffect, useState, useRef, useCallback } from "react"
import {
  MapPin,
  Clock,
  Navigation,
  List,
  X,
  Radio,
  Crown,
  Timer,
} from "lucide-react"
import {
  useActiveVendors,
  useVendorLoadStatus,
  getMinutesRemaining,
  type Vendor,
} from "@/lib/vendor-store"
import {
  useCommunitySpots,
  SPOT_TYPE_LABELS,
  type CommunitySpot,
} from "@/lib/community-store"
import { ConsentMessagePanel } from "@/components/messaging/consent-message-panel"
import { LocateControl } from "@/components/map/locate-control"
import { hasValidCoordinates } from "@/lib/geo"
import type { ClaimableVendor } from "@/lib/claimable-vendors"
import L from "leaflet"
import "leaflet/dist/leaflet.css"

function formatCountdown(closingTime: string): string {
  const mins = getMinutesRemaining(closingTime)
  if (mins <= 0) return "Closing now"
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h > 0) return `${h}h ${m}m left`
  return `${m}m left`
}

function formatCountdownShort(closingTime: string): string {
  const mins = getMinutesRemaining(closingTime)
  if (mins <= 0) return "NOW"
  if (mins < 60) return `${mins}m`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m > 0 ? `${h}h${m}m` : `${h}h`
}

function isClosingSoon(closingTime: string): boolean {
  return getMinutesRemaining(closingTime) <= 30
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]!)
}

function createVendorIcon(vendor: Vendor) {
  const closing = isClosingSoon(vendor.closingTime)
  const isPremium = vendor.isPremium
  const countdownLabel = formatCountdownShort(vendor.closingTime)
  const size = isPremium ? 42 : 36
  const pinColor = closing ? "#f06435" : "#f06435"
  const countdownColor = closing ? "#f06435" : "#258052"
  const countdownBg = closing ? "rgba(255,230,0,0.18)" : "rgba(40,94,232,0.12)"
  const countdownBorder = closing ? "rgba(255,230,0,0.4)" : "rgba(40,94,232,0.3)"
  let pinAnimation = ""
  if (isPremium) pinAnimation = "animation: pin-pulse-gold 2s ease-in-out infinite;"
  else if (closing) pinAnimation = "animation: pin-pulse-orange 1.8s ease-in-out infinite;"
  const countdownAnim =
    closing && !isPremium ? "animation: countdown-urgent 1.2s ease-in-out infinite;" : ""
  const premiumBadge = isPremium
    ? `<div style="position:absolute;top:-7px;right:-7px;width:18px;height:18px;background:linear-gradient(135deg,#f06435,#f06435);border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid #17231f;z-index:2;"><svg xmlns="http://www.w3.org/2000/svg" width="9" height="9" viewBox="0 0 24 24" fill="#17231f" stroke="none"><path d="M2 4l3 12h14l3-12-5 4-5-6-5 6z"/><path d="M5 16v4h14v-4"/></svg></div>`
    : ""
  const borderStyle = isPremium ? `border:3px solid #f06435;box-shadow:0 0 18px rgba(240,100,53,.28),0 0 34px rgba(240,100,53,.3);` : `border:3px solid #17231f;box-shadow:0 0 15px ${pinColor}99,0 0 28px rgba(37,128,82,.2);`
  return L.divIcon({
    html: `<div style="position:relative;width:${size}px;height:${size}px;"><div style="width:${size}px;height:${size}px;background:${isPremium ? "linear-gradient(135deg,#f06435,#f06435)" : pinColor};${borderStyle}border-radius:50%;display:flex;align-items:center;justify-content:center;${pinAnimation}"><svg xmlns="http://www.w3.org/2000/svg" width="${isPremium ? 17 : 15}" height="${isPremium ? 17 : 15}" viewBox="0 0 24 24" fill="none" stroke="#17231f" stroke-width="2.5"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg></div>${premiumBadge}<div style="position:absolute;bottom:-22px;left:50%;transform:translateX(-50%);background:${countdownBg};border:1px solid ${countdownBorder};border-radius:4px;padding:1px 6px;white-space:nowrap;font-size:10px;font-weight:700;color:${countdownColor};font-family:monospace;${countdownAnim}">${countdownLabel}</div></div>`,
    className: "",
    iconSize: [size, size + 22],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2 + 4)],
  })
}

function createGemIcon(spot: CommunitySpot) {
  const isSkate = spot.type === "skate_park" || spot.type === "skate_spot"
  const color = isSkate ? "#258052" : spot.claimed ? "#f06435" : "#f06435"
  const size = 28
  return L.divIcon({
    html: `<div style="width:${size}px;height:${size}px;background:${color};border:2px solid #17231f;border-radius:8px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,.4);"><span style="font-size:11px;font-weight:800;color:#17231f;">◆</span></div>`,
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  })
}

function createClaimableIcon() {
  const size = 34
  return L.divIcon({
    html: `<div style="width:${size}px;height:${size}px;background:#ffffff;border:3px solid #258052;border-radius:50% 50% 50% 4px;transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;box-shadow:0 2px 10px rgba(0,0,0,.25);"><div style="width:12px;height:12px;background:#f06435;border-radius:50%;border:2px solid #ffffff;"></div></div>`,
    className: "streetspot-claimable-pin",
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
  })
}

function VendorListItem({
  vendor,
  isSelected,
  onSelect,
}: {
  vendor: Vendor
  isSelected: boolean
  onSelect: (v: Vendor) => void
}) {
  const closing = isClosingSoon(vendor.closingTime)
  const minsLeft = getMinutesRemaining(vendor.closingTime)
  return (
    <button
      onClick={() => onSelect(vendor)}
      className={`w-full text-left rounded-lg border p-3 transition-all ${
        isSelected
          ? "border-primary/50 bg-primary/5"
          : vendor.isPremium
            ? "border-amber-500/30 bg-amber-500/[0.04] hover:bg-amber-500/[0.08]"
            : "border-border bg-card hover:bg-secondary/50"
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
            vendor.isPremium ? "bg-amber-500/15 ring-1 ring-amber-500/30" : "bg-primary/10"
          }`}
        >
          {vendor.isPremium ? (
            <Crown className="h-3.5 w-3.5 text-amber-500" />
          ) : (
            <MapPin className="h-3.5 w-3.5 text-primary" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-semibold text-foreground">{vendor.name}</p>
            {vendor.isPremium && (
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-500 ring-1 ring-amber-500/20">
                <Crown className="h-2.5 w-2.5" />Gold
              </span>
            )}
          </div>
          <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{vendor.description}</p>
          <div className="mt-1.5 flex items-center gap-3 text-xs text-muted-foreground">
            <span className={`flex items-center gap-1 font-mono ${closing ? "text-orange-400" : "text-muted-foreground"}`}>
              <Timer className="h-3 w-3" />
              {minsLeft > 0 ? formatCountdown(vendor.closingTime) : "Closing now"}
            </span>
            <span className="flex items-center gap-1 text-primary">
              <Radio className="h-3 w-3" />Live
            </span>
          </div>
        </div>
      </div>
    </button>
  )
}

export function VendorMap() {
  const activeVendors = useActiveVendors()
  const vendorLoadStatus = useVendorLoadStatus()
  const communitySpots = useCommunitySpots()
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null)
  const [claimablePins, setClaimablePins] = useState<ClaimableVendor[]>([])
  const [selectedGem, setSelectedGem] = useState<CommunitySpot | null>(null)
  const [showList, setShowList] = useState(false)
  const [userPosition, setUserPosition] = useState<[number, number] | null>(null)
  const [, setTick] = useState(0)
  const mapRef = useRef<L.Map | null>(null)
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const markersRef = useRef<L.Marker[]>([])
  const gemMarkersRef = useRef<L.Marker[]>([])
  const claimableMarkersRef = useRef<L.Marker[]>([])

  const validVendors = activeVendors.filter(hasValidCoordinates)
  const validSpots = communitySpots.filter((spot) => spot.isActive && hasValidCoordinates(spot))
  const fixedPins = claimablePins.filter((pin) => pin.isFixedLocation === true && typeof pin.lat === "number" && typeof pin.lng === "number" && Number.isFinite(pin.lat) && pin.lat >= -90 && pin.lat <= 90 && Number.isFinite(pin.lng) && pin.lng >= -180 && pin.lng <= 180)
  const sortedVendors = [...validVendors].sort((a, b) => {
    if (a.isPremium && !b.isPremium) return -1
    if (!a.isPremium && b.isPremium) return 1
    return b.createdAt - a.createdAt
  })
  const premiumVendors = sortedVendors.filter((v) => v.isPremium)
  const standardVendors = sortedVendors.filter((v) => !v.isPremium)
  const mapAnchor = validVendors[0] ?? validSpots[0] ?? (userPosition ? { lat: userPosition[0], lng: userPosition[1] } : fixedPins[0] ?? null)
  const anchorLat = mapAnchor?.lat ?? null
  const anchorLng = mapAnchor?.lng ?? null
  const anchorIsUserLocation = Boolean(userPosition && validVendors.length === 0 && validSpots.length === 0)

  useEffect(() => {
    const iv = setInterval(() => setTick((t) => t + 1), 10000)
    return () => clearInterval(iv)
  }, [])

  useEffect(() => {
    let cancelled = false
    const loadClaimablePins = async () => {
      try {
        const catalog: ClaimableVendor[] = []
        let offset = 0
        while (true) {
          const response = await fetch(`/api/vendor-candidates?offset=${offset}`, { cache: "no-store" })
          if (!response.ok) return
          const payload = await response.json() as { vendors?: ClaimableVendor[]; nextOffset?: number | null }
          if (!Array.isArray(payload.vendors)) return
          catalog.push(...payload.vendors)
          if (typeof payload.nextOffset !== "number") break
          offset = payload.nextOffset
        }
        if (!cancelled) setClaimablePins(catalog)
      } catch {
        // Keep live vendors and community spots usable if the claim catalog is unavailable.
      }
    }
    void loadClaimablePins()
    const interval = window.setInterval(() => void loadClaimablePins(), 60000)
    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [])

  const selectVendor = useCallback((vendor: Vendor) => {
    setSelectedVendor(vendor)
    setSelectedGem(null)
    setShowList(false)
    if (mapRef.current) mapRef.current.setView([vendor.lat, vendor.lng], 16, { animate: true })
  }, [])

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current || anchorLat === null || anchorLng === null) return
    const map = L.map(mapContainerRef.current, {
      center: [anchorLat, anchorLng],
      zoom: anchorIsUserLocation ? 15 : 13,
      zoomControl: false,
      attributionControl: false,
    })
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map)
    L.control.zoom({ position: "bottomright" }).addTo(map)
    L.control
      .attribution({ position: "bottomleft" })
      .addTo(map)
      .addAttribution(
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      )
    mapRef.current = map
  }, [anchorLat, anchorLng, anchorIsUserLocation])

  useEffect(() => () => {
      mapRef.current?.remove()
      mapRef.current = null
    }, [])

  useEffect(() => {
    if (!mapRef.current) return
    markersRef.current.forEach((m) => m.remove())
    markersRef.current = []
    const ordered = [...activeVendors.filter(hasValidCoordinates)].sort((a, b) => {
      if (a.isPremium && !b.isPremium) return 1
      if (!a.isPremium && b.isPremium) return -1
      return 0
    })
    ordered.forEach((vendor) => {
      const icon = createVendorIcon(vendor)
      const closing = isClosingSoon(vendor.closingTime)
      const countdownColor = closing ? "#f06435" : "#258052"
      const countdownBg = closing ? "rgba(255,230,0,0.1)" : "rgba(40,94,232,0.08)"
      const premiumLabel = vendor.isPremium
        ? `<div style="display:inline-flex;align-items:center;gap:4px;background:rgba(240,100,53,0.12);border:1px solid rgba(240,100,53,0.25);border-radius:4px;padding:2px 6px;font-size:10px;font-weight:700;color:#f06435;margin-bottom:6px;">Gold Vendor</div>`
        : ""
      const marker = L.marker([vendor.lat, vendor.lng], {
        icon,
        zIndexOffset: vendor.isPremium ? 1000 : 0,
      })
        .addTo(mapRef.current!)
        .bindPopup(
          `<div style="background:#ffffff;color:#17231f;padding:14px 16px;border-radius:10px;min-width:210px;font-family:system-ui,sans-serif;border:1px solid ${vendor.isPremium ? "rgba(214,163,77,0.3)" : "rgba(131,88,201,0.22)"};">${premiumLabel}<p style="font-weight:700;font-size:14px;margin:0 0 4px;color:#fff;">${escapeHtml(vendor.name)}</p><p style="font-size:12px;margin:0 0 10px;color:#647168;">${escapeHtml(vendor.description)}</p><div style="display:flex;justify-content:space-between;background:${countdownBg};border-radius:6px;padding:6px 10px;"><span style="font-size:11px;color:#647168;">Closes ${escapeHtml(vendor.closingTime)}</span><span style="font-size:11px;font-weight:700;color:${countdownColor};">${escapeHtml(formatCountdown(vendor.closingTime))}</span></div></div>`,
          { className: "streetspot-popup", closeButton: false }
        )
      marker.on("click", () => {
        setSelectedVendor(vendor)
        setSelectedGem(null)
      })
      markersRef.current.push(marker)
    })
  }, [activeVendors])

  useEffect(() => {
    if (!mapRef.current) return
    gemMarkersRef.current.forEach((m) => m.remove())
    gemMarkersRef.current = []
    communitySpots
      .filter((s) => s.isActive && hasValidCoordinates(s))
      .forEach((spot) => {
        const label = SPOT_TYPE_LABELS[spot.type] || spot.type
        const status = spot.claimStatus === "PENDING_VERIFICATION"
          ? "Claim pending verification"
          : spot.claimed
          ? spot.claimedBy
            ? `Claimed by ${spot.claimedBy}`
            : "Open gem"
          : "Unclaimed — owner can claim in app"
        const marker = L.marker([spot.lat, spot.lng], {
          icon: createGemIcon(spot),
          zIndexOffset: 100,
        })
          .addTo(mapRef.current!)
          .bindPopup(
            `<div style="background:#ffffff;color:#17231f;padding:12px 14px;border-radius:10px;min-width:180px;font-family:system-ui,sans-serif;border:1px solid rgba(131,88,201,0.22);"><p style="font-weight:700;font-size:13px;margin:0 0 4px;color:#fff;">${escapeHtml(spot.name)}</p><p style="font-size:11px;margin:0 0 6px;color:#f06435;">${escapeHtml(label)}</p><p style="font-size:11px;margin:0;color:#647168;">${escapeHtml(status)}</p>${spot.description ? `<p style="font-size:11px;margin:8px 0 0;color:#647168;">${escapeHtml(spot.description)}</p>` : ""}</div>`,
            { className: "streetspot-popup", closeButton: false }
          )
        marker.on("click", () => {
          setSelectedGem(spot)
          setSelectedVendor(null)
        })
        gemMarkersRef.current.push(marker)
      })
  }, [communitySpots])

  useEffect(() => {
    if (!mapRef.current) return
    claimableMarkersRef.current.forEach((marker) => marker.remove())
    claimableMarkersRef.current = []
    const liveSeedIds = new Set(activeVendors.map((vendor) => vendor.seedId).filter((value): value is string => Boolean(value)))
    fixedPins.filter((pin) => !liveSeedIds.has(pin.id)).forEach((pin) => {
      const status = pin.claimStatus === "PENDING_VERIFICATION"
        ? "Claim request pending verification"
        : pin.claimStatus === "CLAIMED"
          ? "Owner verified"
          : "Unclaimed · eligible owner can request a claim"
      const address = pin.address ? `<p style="font-size:11px;margin:0 0 8px;color:#647168;">${escapeHtml(pin.address)}</p>` : ""
      const sourceAttribution = pin.source === "Overture Maps Places"
        ? "© OpenStreetMap contributors, © Overture Maps Foundation."
        : "© OpenStreetMap contributors."
      const sourceLabel = pin.source ?? "OpenStreetMap"
      const claimLink = pin.claimStatus === "UNCLAIMED"
        ? `<a href="/?view=finder&tab=tools" style="display:block;text-align:center;margin-top:10px;padding:8px 10px;background:#258052;color:#ffffff;text-decoration:none;border-radius:6px;font-size:11px;font-weight:700;">Claim this business</a>`
        : ""
      const marker = L.marker([pin.lat!, pin.lng!], { icon: createClaimableIcon(), zIndexOffset: 50 })
        .addTo(mapRef.current!)
        .bindPopup(
          `<div style="background:#ffffff;color:#17231f;padding:12px 14px;border-radius:10px;min-width:190px;font-family:system-ui,sans-serif;border:1px solid rgba(37,128,82,.35);"><p style="font-weight:700;font-size:13px;margin:0 0 5px;color:#17231f;">${escapeHtml(pin.name)}</p>${address}<p style="font-size:11px;margin:0;color:#258052;">${escapeHtml(status)}</p>${claimLink}<p style="font-size:10px;margin:8px 0 0;color:#647168;">Source: ${escapeHtml(sourceLabel)}. ${sourceAttribution} Ownership and current details must be verified.</p></div>`,
          { className: "streetspot-popup", closeButton: false }
        )
      marker.on("click", () => {
        setSelectedVendor(null)
        setSelectedGem(null)
      })
      claimableMarkersRef.current.push(marker)
    })
  }, [fixedPins, activeVendors])

  const gemCount = communitySpots.filter((s) => s.isActive).length

  return (
    <div className="relative flex h-[calc(100dvh-57px)] flex-col">
      <div className="flex items-center justify-between border-b border-border bg-card px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
            <span className="text-sm font-medium text-foreground">
              {activeVendors.length} live{fixedPins.length > 0 ? ` · ${fixedPins.length} local businesses` : ""}{gemCount > 0 ? ` · ${gemCount} gems` : ""}
            </span>
          </div>
          {premiumVendors.length > 0 && (
            <span className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-500 ring-1 ring-amber-500/20">
              <Crown className="h-2.5 w-2.5" />
              {premiumVendors.length} Gold
            </span>
          )}
        </div>
        <button
          onClick={() => setShowList(!showList)}
          className="flex items-center gap-1.5 rounded-md border border-border bg-secondary px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
        >
          {showList ? (
            <>
              <X className="h-3.5 w-3.5" />
              <span>Close</span>
            </>
          ) : (
            <>
              <List className="h-3.5 w-3.5" />
              <span>List View</span>
            </>
          )}
        </button>
      </div>

      <div className="relative flex-1">
        <div ref={mapContainerRef} className="h-full w-full" />
        {!mapAnchor && (
          <div className="absolute inset-0 z-[300] flex items-center justify-center bg-muted/80 p-6 text-center">
            <div className="max-w-sm rounded-xl border border-border bg-card p-5 shadow-lg">
              <MapPin className="mx-auto mb-3 h-7 w-7 text-primary" />
              <p className="font-semibold text-foreground">Choose a map location</p>
              <p className="mt-2 text-sm text-muted-foreground">Real StreetSpot listings will appear here. You can also share your location using the locate button.</p>
            </div>
          </div>
        )}
        <LocateControl
          onLocated={(lat, lng) => {
            setUserPosition([lat, lng])
            if (mapRef.current) {
              mapRef.current.setView([lat, lng], 15, { animate: true })
            }
          }}
        />

        {showList && (
          <div className="absolute inset-0 z-[500] overflow-y-auto bg-background/95 backdrop-blur-sm p-4">
            {premiumVendors.length > 0 && (
              <div className="mb-5">
                <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-500">
                  <Crown className="h-3.5 w-3.5" />
                  Featured Vendors
                </h3>
                <div className="flex flex-col gap-2">
                  {premiumVendors.map((v) => (
                    <VendorListItem
                      key={v.id}
                      vendor={v}
                      isSelected={selectedVendor?.id === v.id}
                      onSelect={selectVendor}
                    />
                  ))}
                </div>
              </div>
            )}
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {premiumVendors.length > 0 ? "All Vendors" : "Active Vendors"}
            </h3>
            {standardVendors.length === 0 && premiumVendors.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <MapPin className="mb-3 h-8 w-8 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">
                  {vendorLoadStatus === "unavailable"
                    ? "Published vendor listings couldn't be loaded"
                    : vendorLoadStatus === "loading"
                      ? "Loading published vendor listings…"
                      : "No published vendor listings are available"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {vendorLoadStatus === "unavailable"
                    ? "The vendor service is temporarily unavailable. Try again shortly."
                    : vendorLoadStatus === "loading"
                      ? "Fetching the latest listings…"
                      : "Pin a spot in Discover & Tools to help build the map"}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {standardVendors.map((v) => (
                  <VendorListItem
                    key={v.id}
                    vendor={v}
                    isSelected={selectedVendor?.id === v.id}
                    onSelect={selectVendor}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {selectedVendor && !showList && (
          <div
            className={`absolute bottom-4 left-4 right-4 z-[500] max-h-[70vh] overflow-y-auto rounded-xl border bg-card p-4 shadow-xl shadow-black/40 md:left-auto md:right-4 md:max-w-sm ${
              selectedVendor.isPremium ? "border-amber-500/30" : "border-border"
            }`}
          >
            <div className="mb-3 flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-full ${
                    selectedVendor.isPremium
                      ? "bg-amber-500/15 ring-1 ring-amber-500/30"
                      : "bg-primary/10"
                  }`}
                >
                  {selectedVendor.isPremium ? (
                    <Crown className="h-4 w-4 text-amber-500" />
                  ) : (
                    <MapPin className="h-4 w-4 text-primary" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">{selectedVendor.name}</p>
                    {selectedVendor.isPremium && (
                      <span className="rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-500 ring-1 ring-amber-500/20">
                        Gold
                      </span>
                    )}
                  </div>
                  <p className="flex items-center gap-1 text-xs text-primary">
                    <Radio className="h-3 w-3" />
                    Live Now
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedVendor(null)}
                className="rounded-md p-1 text-muted-foreground hover:bg-secondary"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
              {selectedVendor.description}
            </p>
            <div
              className={`flex items-center justify-between rounded-lg px-3 py-2 ${
                isClosingSoon(selectedVendor.closingTime)
                  ? "bg-orange-500/[0.08]"
                  : "bg-secondary"
              }`}
            >
              <div
                className={`flex items-center gap-1.5 text-xs ${
                  isClosingSoon(selectedVendor.closingTime)
                    ? "text-orange-400"
                    : "text-muted-foreground"
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                <span>Closes at {selectedVendor.closingTime}</span>
              </div>
              <span
                className={`font-mono text-xs font-bold ${
                  isClosingSoon(selectedVendor.closingTime)
                    ? "text-orange-400"
                    : "text-sky-400"
                }`}
              >
                {formatCountdown(selectedVendor.closingTime)}
              </span>
            </div>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${selectedVendor.lat},${selectedVendor.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-primary text-xs font-medium text-primary-foreground hover:opacity-90"
            >
              <Navigation className="h-3.5 w-3.5" />
              Get Directions
            </a>
            <div className="mt-3">
              <ConsentMessagePanel vendorId={selectedVendor.id} vendorName={selectedVendor.name} />
            </div>
          </div>
        )}

        {selectedGem && !showList && !selectedVendor && (
          <div className="absolute bottom-4 left-4 right-4 z-[500] rounded-xl border border-border bg-card p-4 shadow-xl shadow-black/40 md:left-auto md:right-4 md:max-w-sm">
            <div className="mb-2 flex items-start justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">{selectedGem.name}</p>
                <p className="text-xs text-primary">
                  {SPOT_TYPE_LABELS[selectedGem.type]}
                  {selectedGem.claimed
                    ? selectedGem.claimedBy
                      ? ` · Claimed by ${selectedGem.claimedBy}`
                      : ""
                    : " · Unclaimed"}
                </p>
              </div>
              <button
                onClick={() => setSelectedGem(null)}
                className="rounded-md p-1 text-muted-foreground hover:bg-secondary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {selectedGem.description && (
              <p className="mb-2 text-xs text-muted-foreground">{selectedGem.description}</p>
            )}
            <p className="mb-2 text-[11px] text-muted-foreground">
              Spotted by {selectedGem.createdBy}
            </p>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${selectedGem.lat},${selectedGem.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-primary text-xs font-medium text-primary-foreground"
            >
              <Navigation className="h-3.5 w-3.5" />
              Get Directions
            </a>
          </div>
        )}
      </div>

      <style>{`
        .streetspot-popup .leaflet-popup-content-wrapper { background:transparent;box-shadow:none;border-radius:0;padding:0; }
        .streetspot-popup .leaflet-popup-content { margin:0; }
        .streetspot-popup .leaflet-popup-tip { background:#1a1b26;border:1px solid rgba(255,255,255,0.08); }
        .leaflet-control-zoom a { background:#1a1b26 !important;color:#e5e5e5 !important;border-color:rgba(255,255,255,0.08) !important; }
        .leaflet-control-zoom a:hover { background:#2a2b36 !important; }
      `}</style>
    </div>
  )
}
