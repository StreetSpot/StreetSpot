# StreetSpot Stripe checkout configuration

The website and Android Trusted Web Activity use the same StreetSpot web origin. Paid checkout is routed through `/api/billing/checkout`; customers must be signed in before they are redirected to Stripe. After sign-in, the selected plan is preserved so checkout resumes automatically.

## Current live payment links — verified 2026-12-23

These ten active Stripe Payment Links are the links used by the current application checkout route. Amounts and billing intervals were verified against the live Stripe line items.

| Offer | Price | Billing | Stripe Payment Link |
|---|---:|---|---|
| Bronze Premier Pin | $4.99 | Monthly | https://buy.stripe.com/5kQaEZbnY65qgM4cU01VK0d |
| Silver Premier Pin | $14.99 | Monthly | https://buy.stripe.com/aFa5kF0JkgK4cvO1bi1VK0e |
| Gold Premier Pin | $29.99 | Monthly | https://buy.stripe.com/6oU7sNdw6ctO2Ve1bi1VK0f |
| Lifetime Gold Premier | $149.00 | One-time | https://buy.stripe.com/eVqbJ3dw63Xi53m9HO1VK0g |
| Street Style Pack | $4.99 | One-time | https://buy.stripe.com/14AcN7eAadxSeDW07e1VK0h |
| Creator Themes | $9.99 | Monthly | https://buy.stripe.com/9B6aEZ3Vw79u1Ra07e1VK0i |
| Brand Studio | $19.99 | Monthly | https://buy.stripe.com/dRmbJ34ZAdxS7bu07e1VK0j |
| Private Invitation Hosting | $4.99 | One-time | https://buy.stripe.com/3cIdRb63EalG1Raf281VK0k |
| Hosted Event Package | $14.99 | One-time | https://buy.stripe.com/fZu6oJajUctO3ZiaLS1VK0l |
| Signature Event Package | $29.99 | One-time | https://buy.stripe.com/8x200l3Vw51m1Ra8DK1VK0m |

## Payment fulfillment

The Stripe webhook handler validates Stripe signatures and calls the Supabase `sync_stripe_entitlement` RPC using a shared secret. The production webhook endpoint is enabled. The Supabase RPC is executable by `service_role`, and the pending subscription-state table has the required `service_role` privileges. The ten current Payment Links use Stripe's hosted confirmation page after payment rather than redirecting to StreetSpot's `/success` page. Webhook-confirmed entitlements remain the source of truth. Changing Payment Link after-completion settings requires checking Stripe Tax configuration first.

The live Stripe audit on 2026-12-23 found:
- 74 recent Checkout Sessions: 1 complete/paid and 73 expired/unpaid.
- The paid session was a $4.99 one-time Street Style Pack purchase.
- Stripe returned zero active subscription objects.
- The corresponding `theme_street_style` entitlement is active in Supabase.
- The successful event had zero pending webhook deliveries; the current event query returned no undelivered billing events.
- The returned PaymentIntent was successful. Expired/unpaid sessions are not card declines or revenue.

A successful vendor subscription purchase has not yet been demonstrated. The current checkout links and plan display are now aligned to the live $4.99 / $14.99 / $29.99 vendor pricing.

## Legacy links

Stripe currently has 19 active Payment Links. The ten links above are routed by the application. Nine older active links remain in Stripe for backward compatibility and have not been deactivated. The current application checkout route no longer sends customers to those legacy links.
