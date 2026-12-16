import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../app/api/stripe/webhook/route.ts", import.meta.url), "utf8");
const activeLinks = {
  plink_1UcN3PRqYQhupz6Byforpvbi: "vendor_bronze",
  plink_1UcN3RRqYQhupz6BWt85aGoG: "vendor_silver",
  plink_1UcN3TRqYQhupz6BPDSYgas7: "vendor_gold",
  plink_1UcN3iRqYQhupz6BUV4hYprd: "theme_street_style",
  plink_1UcN3jRqYQhupz6BMeEBFFxc: "theme_creator",
  plink_1UcN3lRqYQhupz6BKRG22YO3: "theme_brand_studio",
  plink_1UcN3nRqYQhupz6BfJvSbjHG: "event_hosting_invite",
  plink_1UcN3oRqYQhupz6BwfudniB3: "event_hosting_hosted",
  plink_1UcN3qRqYQhupz6Bbh2bKQM5: "event_hosting_signature",
};
for (const [paymentLink, feature] of Object.entries(activeLinks)) {
  assert.ok(source.includes(paymentLink + ': "' + feature + '"'), paymentLink + " must map to " + feature);
  console.log("PASS " + paymentLink + " -> " + feature);
}
console.log("PASS all " + Object.keys(activeLinks).length + " current live checkout links map to an entitlement");
