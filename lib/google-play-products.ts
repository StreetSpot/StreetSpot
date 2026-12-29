export type GooglePlayProductType = "subscription" | "one_time"
export type BillingCategory = "vendor" | "theme" | "event"

export type GooglePlayProduct = {
  sku: string
  feature: string
  type: GooglePlayProductType
  category: BillingCategory
}

export const GOOGLE_PLAY_PRODUCTS = {
  bronze: { sku: "streetspot_vendor_bronze_monthly", feature: "vendor_bronze", type: "subscription", category: "vendor" },
  silver: { sku: "streetspot_vendor_silver_monthly", feature: "vendor_silver", type: "subscription", category: "vendor" },
  gold: { sku: "streetspot_vendor_gold_monthly", feature: "vendor_gold", type: "subscription", category: "vendor" },
  lifetime_premier: { sku: "streetspot_vendor_lifetime_gold", feature: "vendor_lifetime", type: "one_time", category: "vendor" },
  street_style: { sku: "streetspot_theme_street_style", feature: "theme_street_style", type: "one_time", category: "theme" },
  creator: { sku: "streetspot_theme_creator_monthly", feature: "theme_creator", type: "subscription", category: "theme" },
  brand_studio: { sku: "streetspot_theme_brand_studio_monthly", feature: "theme_brand_studio", type: "subscription", category: "theme" },
  event_invite: { sku: "streetspot_event_invite", feature: "event_hosting_invite", type: "one_time", category: "event" },
  event_hosted: { sku: "streetspot_event_hosted", feature: "event_hosting_hosted", type: "one_time", category: "event" },
  event_signature: { sku: "streetspot_event_signature", feature: "event_hosting_signature", type: "one_time", category: "event" },
} as const satisfies Record<string, GooglePlayProduct>

export type GooglePlayPlan = keyof typeof GOOGLE_PLAY_PRODUCTS

export function getGooglePlayProduct(plan: string): GooglePlayProduct | null {
  return Object.prototype.hasOwnProperty.call(GOOGLE_PLAY_PRODUCTS, plan)
    ? GOOGLE_PLAY_PRODUCTS[plan as GooglePlayPlan]
    : null
}

export function findGooglePlayProductBySku(sku: string): GooglePlayProduct | null {
  return Object.values(GOOGLE_PLAY_PRODUCTS).find(product => product.sku === sku) ?? null
}
