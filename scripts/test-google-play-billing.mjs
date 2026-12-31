import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"

const catalog = await readFile(new URL("../lib/google-play-products.ts", import.meta.url), "utf8")
const skus = [...catalog.matchAll(/sku:\s*"([^"]+)"/g)].map(match => match[1])
const productTypes = [...catalog.matchAll(/type:\s*"(subscription|one_time)"/g)].map(match => match[1])
const features = [...catalog.matchAll(/feature:\s*"([^"]+)"/g)]
const categories = [...catalog.matchAll(/category:\s*"(vendor|theme|event)"/g)]
assert.equal(skus.length, 10, "all ten Android digital products must be mapped")
assert.equal(new Set(skus).size, skus.length, "Google Play product IDs must be unique")
assert.equal(productTypes.filter(type => type === "subscription").length, 5)
assert.equal(productTypes.filter(type => type === "one_time").length, 5)
assert.equal(features.length, 10, "every SKU must map to an entitlement feature")
assert.equal(categories.length, 10, "every SKU must map to a product category")

const [verifyRoute, rtdnRoute, statusRoute, migration, client, billing, docs] = await Promise.all([
  readFile(new URL("../app/api/google-play/verify/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/api/webhooks/google-play/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../app/api/google-play/status/route.ts", import.meta.url), "utf8"),
  readFile(new URL("../supabase/migrations/20261231041937_hybrid_stripe_google_play_billing.sql", import.meta.url), "utf8"),
  readFile(new URL("../lib/google-play-billing-client.ts", import.meta.url), "utf8"),
  readFile(new URL("../lib/google-play-billing.ts", import.meta.url), "utf8"),
  readFile(new URL("../docs/GOOGLE_PLAY_BILLING_SETUP.md", import.meta.url), "utf8"),
])

assert.match(verifyRoute, /verifyGooglePlayPurchase/)
assert.match(statusRoute, /GOOGLE_PLAY_BILLING_ENABLED/)
assert.match(statusRoute, /isGooglePlayServiceAccountValid/)
assert.match(billing, /isGooglePlayServiceAccountValid/)
assert.ok(client.includes("/api/google-play/status"))
assert.match(verifyRoute, /acknowledgeGooglePlayPurchase/)
assert.match(verifyRoute, /requireUser/)
assert.match(verifyRoute, /EXISTING_ENTITLEMENT/)
assert.match(verifyRoute, /resolution=ignore-duplicates/)
assert.match(verifyRoute, /Never merge-overwrite its owner/)
assert.match(rtdnRoute, /verifyPubSubOidc/)
assert.match(rtdnRoute, /PURCHASE_NOT_ASSOCIATED/)
assert.match(rtdnRoute, /status:\s*503/)
assert.doesNotMatch(rtdnRoute, /pendingAssociation/)
assert.match(rtdnRoute, /verifyGooglePlayPurchase/)
assert.match(rtdnRoute, /google_play_rtdn_events/)
assert.match(migration, /billing_provider/)
assert.match(migration, /google_play_purchase_records/)
assert.match(migration, /google_play_rtdn_events/)
assert.match(migration, /refresh_vendor_entitlement_projection/)
assert.match(client, /getDigitalGoodsService/)
assert.match(client, /listPurchases/)
assert.match(client, /purchaseToken/)
assert.match(docs, /playBilling/)
assert.match(docs, /GOOGLE_PLAY_RTDN_AUDIENCE/)

console.log("Google Play billing smoke checks passed: 10 unique products, server verification/acknowledgement, RTDN, unified entitlement migration, TWA client, and setup documentation.")
