export const OVERTURE_ATTRIBUTION_NOTICE = "© Overture Maps Foundation."
export const FOURSQUARE_ATTRIBUTION_NOTICE =
  "Data from Foursquare. Copyright 2024 Foursquare Labs, Inc. All rights reserved. Available under Apache 2.0. Foursquare data was transformed to the Overture schema. Changed: 2026-03-18. NOTICE.txt: https://opensource.foursquare.com/places-notice-txt/."

export function sourceAttributionFromDescription(description: string | null | undefined): string | undefined {
  const sourceSegment = (description ?? "").split(" | ").find(segment => segment.startsWith("source_licenses="))
  if (!sourceSegment) return undefined
  const notices = [OVERTURE_ATTRIBUTION_NOTICE]
  for (const entry of sourceSegment.slice("source_licenses=".length).split(",").map(value => value.trim()).filter(Boolean)) {
    const separator = entry.lastIndexOf(":")
    const provider = (separator >= 0 ? entry.slice(0, separator) : entry).trim()
    const license = (separator >= 0 ? entry.slice(separator + 1) : "not_provided").trim()
    const notice = provider.toLowerCase().includes("foursquare")
      ? FOURSQUARE_ATTRIBUTION_NOTICE
      : `Source: ${provider}; license: ${license}.`
    if (!notices.includes(notice)) notices.push(notice)
  }
  return notices.join(" ")
}
