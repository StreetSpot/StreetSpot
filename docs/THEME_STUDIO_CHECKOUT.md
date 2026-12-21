# StreetSpot Stripe checkout configuration

The website and Android Trusted Web Activity use the same StreetSpot web origin. Paid checkout is routed through `/api/billing/checkout`; customers must be signed in before they are redirected to Stripe. After sign-in, the selected plan is preserved so checkout resumes automatically.

## Current live payment links

These are the current active Stripe links verified in the StreetSpot live account on 2026-12-21. Each current link redirects to `https://streetspotapp.com/success` after payment.

| Offer | Price | Billing | Stripe Payment Link |
|---|---:|---|---|
| Bronze Premier Pin | $9.99 | Monthly | https://buy.stripe.com/7sYdRb77I9hCdzSf281VK07 |
| Silver Premier Pin | $24.99 | Monthly | https://buy.stripe.com/bJe7sNcs28dy3ZibPW1VK08 |
| Gold Premier Pin | $49.99 | Monthly | https://buy.stripe.com/14A8wR77IdxScvObPW1VK09 |
| Street Style Pack | $4.99 | One-time | https://buy.stripe.com/bJe6oJeAa51m9jCaLS1VK04 |
| Creator Themes | $9.99 | Monthly | https://buy.stripe.com/00wdRb2RsgK4anGbPW1VK05 |
| Brand Studio | $19.99 | Monthly | https://buy.stripe.com/7sY00lajU2TeeDWcU01VK06 |
| Private Invitation Hosting | $4.99 | One-time | https://buy.stripe.com/3cI4gBfEegK4cvOcU01VK0a |
| Hosted Event Package | $14.99 | One-time | https://buy.stripe.com/6oUaEZ1NogK41Ra1bi1VK0b |
| Signature Event Package | $29.99 | One-time | https://buy.stripe.com/28EdRbbnY65q7bu07e1VK0c |

## Payment fulfillment

The Stripe webhook handler validates Stripe signatures and calls the Supabase `sync_stripe_entitlement` RPC using a shared secret. The RPC exists in the production database and is executable only by `service_role` and `postgres`. The webhook endpoint rejects an invalid signature, confirming the Stripe webhook signing secret is configured.

The live account currently has no successful Checkout Session or paid entitlement rows in the inspected records. Therefore a complete successful-payment-to-entitlement test has not yet been demonstrated. Never grant paid access based on a browser return URL or client-side state alone.

## Legacy links

Older payment links remain active in Stripe for backward compatibility but are no longer used by the current checkout route. They have not been deactivated. Stripe's update-payment-link API requires confirmation of StreetSpot's Stripe Tax setup before any live Payment Link settings are changed.
