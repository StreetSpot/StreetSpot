import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const webhookSource = readFileSync(new URL("../app/api/stripe/webhook/route.ts", import.meta.url), "utf8");
const checkoutSource = readFileSync(new URL("../app/api/billing/checkout/route.ts", import.meta.url), "utf8");
const activeLinks = {
  plink_1UcN3URqYQhupz6B5dZPsOb4: ["vendor_lifetime", "https://buy.stripe.com/eVqbJ3dw63Xi53m9HO1VK0g"],
  plink_1UReP2RqYQhupz6BuQnGOn2V: ["vendor_bronze", "https://buy.stripe.com/7sYdRb77I9hCdzSf281VK07"],
  plink_1UReP4RqYQhupz6BwvCYpcdE: ["vendor_silver", "https://buy.stripe.com/bJe7sNcs28dy3ZibPW1VK08"],
  plink_1URePARqYQhupz6BmO5D5JfN: ["vendor_gold", "https://buy.stripe.com/14A8wR77IdxScvObPW1VK09"],
  plink_1UReNwRqYQhupz6B9xJdRtRz: ["theme_street_style", "https://buy.stripe.com/bJe6oJeAa51m9jCaLS1VK04"],
  plink_1UReNyRqYQhupz6B9eqVW6cH: ["theme_creator", "https://buy.stripe.com/00wdRb2RsgK4anGbPW1VK05"],
  plink_1UReO0RqYQhupz6BkTD1VR1x: ["theme_brand_studio", "https://buy.stripe.com/7sY00lajU2TeeDWcU01VK06"],
  plink_1URgFxRqYQhupz6BILuhiyCw: ["event_hosting_invite", "https://buy.stripe.com/3cI4gBfEegK4cvOcU01VK0a"],
  plink_1URgG0RqYQhupz6Bf1xvQVwK: ["event_hosting_hosted", "https://buy.stripe.com/6oUaEZ1NogK41Ra1bi1VK0b"],
  plink_1URgG5RqYQhupz6B4wtYg0cj: ["event_hosting_signature", "https://buy.stripe.com/28EdRbbnY65q7bu07e1VK0c"],
};
for (const [paymentLink, [feature, url]] of Object.entries(activeLinks)) {
  assert.ok(webhookSource.includes(paymentLink + ': "' + feature + '"'), paymentLink + " must map to " + feature);
  assert.ok(checkoutSource.includes(url), paymentLink + " URL must be used by checkout");
  console.log("PASS " + paymentLink + " -> " + feature + " -> current Stripe URL");
}
console.log("PASS all " + Object.keys(activeLinks).length + " current live checkout links match checkout routing and entitlement mapping");
