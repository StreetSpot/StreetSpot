import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const webhookSource = readFileSync(new URL("../app/api/stripe/webhook/route.ts", import.meta.url), "utf8");
const checkoutSource = readFileSync(new URL("../app/api/billing/checkout/route.ts", import.meta.url), "utf8");
const vendorsSource = readFileSync(new URL("../app/vendors/page.tsx", import.meta.url), "utf8");
const premierStoreSource = readFileSync(new URL("../lib/premier-store.ts", import.meta.url), "utf8");
const currentLinks = {
  plink_1UcN3URqYQhupz6B5dZPsOb4: ["vendor_lifetime", "https://buy.stripe.com/eVqbJ3dw63Xi53m9HO1VK0g"],
  plink_1UcN3PRqYQhupz6Byforpvbi: ["vendor_bronze", "https://buy.stripe.com/5kQaEZbnY65qgM4cU01VK0d"],
  plink_1UcN3RRqYQhupz6BWt85aGoG: ["vendor_silver", "https://buy.stripe.com/aFa5kF0JkgK4cvO1bi1VK0e"],
  plink_1UcN3TRqYQhupz6BPDSYgas7: ["vendor_gold", "https://buy.stripe.com/6oU7sNdw6ctO2Ve1bi1VK0f"],
  plink_1UcN3iRqYQhupz6BUV4hYprd: ["theme_street_style", "https://buy.stripe.com/14AcN7eAadxSeDW07e1VK0h"],
  plink_1UcN3jRqYQhupz6BMeEBFFxc: ["theme_creator", "https://buy.stripe.com/9B6aEZ3Vw79u1Ra07e1VK0i"],
  plink_1UcN3lRqYQhupz6BKRG22YO3: ["theme_brand_studio", "https://buy.stripe.com/dRmbJ34ZAdxS7bu07e1VK0j"],
  plink_1UcN3nRqYQhupz6BfJvSbjHG: ["event_hosting_invite", "https://buy.stripe.com/3cIdRb63EalG1Raf281VK0k"],
  plink_1UcN3oRqYQhupz6BwfudniB3: ["event_hosting_hosted", "https://buy.stripe.com/fZu6oJajUctO3ZiaLS1VK0l"],
  plink_1UcN3qRqYQhupz6Bbh2bKQM5: ["event_hosting_signature", "https://buy.stripe.com/8x200l3Vw51m1Ra8DK1VK0m"],
};
for (const [paymentLink, [feature, url]] of Object.entries(currentLinks)) {
  assert.ok(webhookSource.includes(paymentLink + ': "' + feature + '"'), paymentLink + " must map to " + feature);
  assert.ok(checkoutSource.includes(url), paymentLink + " URL must be used by checkout");
  console.log("PASS " + paymentLink + " -> " + feature + " -> current Stripe URL");
}
for (const price of ["$4.99", "$14.99", "$29.99", "$149"]) {
  assert.ok(vendorsSource.includes(price), "Vendor page must display current price " + price);
  console.log("PASS vendor page pricing displays " + price);
}
for (const price of ["$4.99", "$14.99", "$29.99"]) {
  assert.ok(premierStoreSource.includes(price), "Premier upgrade modal must display current price " + price);
  console.log("PASS Premier upgrade pricing displays " + price);
}
for (const url of [
  "https://buy.stripe.com/5kQaEZbnY65qgM4cU01VK0d",
  "https://buy.stripe.com/aFa5kF0JkgK4cvO1bi1VK0e",
  "https://buy.stripe.com/6oU7sNdw6ctO2Ve1bi1VK0f",
]) {
  assert.ok(premierStoreSource.includes(url), "Premier tier catalog must reference current vendor checkout URL " + url);
}
console.log("PASS all " + Object.keys(currentLinks).length + " current live checkout links match checkout routing and entitlement mapping");
