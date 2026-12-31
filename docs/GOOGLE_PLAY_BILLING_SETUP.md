# StreetSpot hybrid billing: Google Play + Stripe

## Architecture

- Website checkout remains Stripe Payment Links at `/api/billing/checkout`; the existing Stripe webhook and entitlement RPC remain in place.
- The Android Play Store app is a Trusted Web Activity (TWA). Inside the standalone Android shell, the UI uses the Digital Goods API (`https://play.google.com/billing`) and Payment Request API. It never falls back to Stripe when Play Billing is unavailable.
- The web site uses Stripe. Android Chrome browser tabs that are not running as the installed standalone app remain web checkout.
- Both providers write to the same `account_entitlements` feature rows. Provider metadata identifies the subscription manager. Google Play purchase tokens are kept in a separate service-role-only purchase ledger for RTDN reconciliation.
- Google Play verification and RTDN run in Next.js server routes on Vercel. Supabase stores entitlements and purchase records; no Supabase Edge Function is required for this implementation.

## Product catalog

Create the following products in Play Console. Product IDs are permanent after creation. Configure the monthly subscription base plans and one-time prices to match StreetSpot's current offer/pricing, and verify local taxes and regional pricing in Play Console.

| StreetSpot offer | Product ID / SKU | Play product type | Current website reference price |
|---|---|---|---:|
| Bronze vendor plan | `streetspot_vendor_bronze_monthly` | Subscription, monthly base plan | $4.99/month |
| Silver vendor plan | `streetspot_vendor_silver_monthly` | Subscription, monthly base plan | $14.99/month |
| Gold vendor plan | `streetspot_vendor_gold_monthly` | Subscription, monthly base plan | $29.99/month |
| Lifetime Gold Premier | `streetspot_vendor_lifetime_gold` | One-time in-app product | $149.00 |
| Street Style theme pack | `streetspot_theme_street_style` | One-time in-app product | $4.99 |
| Creator Themes | `streetspot_theme_creator_monthly` | Subscription, monthly base plan | $9.99/month |
| Brand Studio | `streetspot_theme_brand_studio_monthly` | Subscription, monthly base plan | $19.99/month |
| Custom Invitation | `streetspot_event_invite` | One-time in-app product | $4.99 |
| Hosted Event | `streetspot_event_hosted` | One-time in-app product | $14.99 |
| Signature Celebration | `streetspot_event_signature` | One-time in-app product | $29.99 |

The client fetches localized Play product details and prices with `getDetails()`; the static website price is not used to calculate Android charges. Google Play determines the charged price from the Console product.

**Pricing reconciliation warning (verified 2026-12-29):** Production `/vendors` and `app/api/billing/checkout/route.ts` currently display and route Bronze/Silver/Gold to active Stripe links at $4.99/$14.99/$29.99 per month, plus the $149 lifetime link. Stripe also has nine additional active links not referenced by the current production checkout route; their vendor tiers are $9.99/$24.99/$49.99, while their theme/event amounts match the current production packages. Do not create Play Console products or change links/prices until the owner confirms which vendor price schedule is intended.

## Android TWA wrapper change (manual; source is not in this repository)

The repository contains the PWA and Digital Asset Links, but no Android Studio/Bubblewrap project or `twa-manifest.json`. Therefore the Play Billing capability cannot be enabled or rebuilt from this repository.

If the published app was generated with Bubblewrap, in the wrapper project's `twa-manifest.json`, enable:

```json
{
  "features": {
    "playBilling": {
      "enabled": true
    }
  }
}
```

Then run `bubblewrap update`, `bubblewrap build`, test the signed package, and upload a new AAB to an internal/closed Play testing track. Keep package name `com.plainjane.streetspot`, the existing signing identity, and the Digital Asset Links SHA-256 fingerprint aligned. Do not replace the Play App Signing certificate or change the application ID.

If the app was built in Android Studio instead, add the Android Browser Helper Play Billing library and the required `DelegationService` / manifest integration from Google's official TWA Play Billing demo. Do not add a native BillingClient to the Next.js repository; the native wrapper project owns that integration.

Official setup guide: https://developer.chrome.com/docs/android/trusted-web-activity/receive-payments-play-billing

## Google Play Console checklist

1. Confirm the Play Developer account is active and the Google Payments merchant/payments profile is complete.
2. Link the Payments merchant account to the Play Developer account.
3. Confirm the existing StreetSpot app package is `com.plainjane.streetspot` and has an active internal, closed, or production track release.
4. Open **Monetize with Play > Products** (subscriptions and one-time products) and create/activate all ten product IDs above. For subscription products, create an active monthly base plan and set the intended regional prices.
5. Confirm product IDs match the constants in `lib/google-play-products.ts` exactly. IDs cannot be renamed after creation.
6. In Play Console **Setup > API access**, link the Cloud project. Create a dedicated service account for Android Publisher API access, grant it the minimum required app permissions to view product/purchase/subscription information and manage orders/subscriptions, and add its JSON key to Vercel as a server-only environment variable.
7. Add license tester Google accounts under Play Console **Settings > License testing**. Install the test build from the Play testing track using a license tester account; sideloaded builds do not reproduce all Play Billing behavior.
8. In Google Cloud, enable the Google Play Android Developer API and create a Pub/Sub topic for RTDN. Grant the Google Play developer notification publisher identity permission to publish to the topic.
9. In Play Console monetization settings, enable Real-time developer notifications and select the Pub/Sub topic.
10. Create a Pub/Sub push subscription targeting `https://streetspotapp.com/api/webhooks/google-play`. Configure authenticated push with an OIDC service account. Set the audience and email to match the Vercel environment variables below. Grant the Pub/Sub service agent permission to mint OIDC tokens for that push service account, and set a push acknowledgement deadline of at least 60 seconds to allow purchase-token verification to complete.
11. Upload and test the rebuilt TWA package with Play Billing enabled. Test a subscription purchase, pending purchase, cancellation, renewal, grace period, restore, one-time purchase, refund/revocation, and RTDN delivery.
12. Only after the above checks pass, enable the two feature flags in Vercel and deploy the reviewed PR.

## Environment variables

Set these in **Vercel > Project > Settings > Environment Variables**. Never put service-account JSON in a `NEXT_PUBLIC_*` variable or commit it to Git.

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_GOOGLE_PLAY_BILLING_ENABLED` | Vercel public build env | Set to `true` only after the rebuilt TWA supports Play Billing and product IDs are active. Otherwise `false`. |
| `GOOGLE_PLAY_BILLING_ENABLED` | Vercel server env | Server-side verification / RTDN feature gate. Keep `false` until credentials and RTDN are ready. |
| `GOOGLE_PLAY_PACKAGE_NAME` | Vercel server env | `com.plainjane.streetspot` |
| `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | Vercel server env | Full JSON contents of the dedicated Android Publisher service-account key. Use this OR the Base64 option. |
| `GOOGLE_PLAY_SERVICE_ACCOUNT_BASE64` | Vercel server env | Optional base64-encoded service-account JSON instead of the raw JSON variable. |
| `GOOGLE_PLAY_RTDN_AUDIENCE` | Vercel server env | Exact OIDC audience configured on the Pub/Sub push subscription. |
| `GOOGLE_PLAY_RTDN_SERVICE_ACCOUNT_EMAIL` | Vercel server env | Email address of the service account whose OIDC token Pub/Sub sends. |

The legacy `ANDROID_PUBLISHER_SERVICE_ACCOUNT_JSON` name is accepted as a compatibility fallback; use `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` for new configuration.

Existing server variables remain required: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and the Stripe webhook/sync variables. No Google Play secret belongs in Supabase client configuration. The migration is pending review and has not been applied to Supabase; the Google API credential is used by Vercel server routes.

## Supabase migration and rollout order

1. Review and apply `supabase/migrations/20261231041937_hybrid_stripe_google_play_billing.sql` to the intended Supabase project.
2. Confirm `account_entitlements` exposes the new provider columns and that the service-role-only `google_play_purchase_records` and `google_play_rtdn_events` tables exist.
3. Deploy the reviewed Next.js branch to a preview environment with server flags false. Existing Stripe checkout/webhooks remain available.
4. Rebuild/release the Android TWA with Play Billing enabled and create/activate the Play Console products.
5. Configure service-account and RTDN variables, verify authenticated Pub/Sub delivery, then set `GOOGLE_PLAY_BILLING_ENABLED=true`.
6. Set `NEXT_PUBLIC_GOOGLE_PLAY_BILLING_ENABLED=true` only in the build used by the Play Billing-enabled Android app. Rebuild the website deployment so the client flag is included.
7. Run license-tester purchase and restore tests before production rollout.

The code refuses to grant access from a client purchase response alone. The backend verifies purchase tokens with Android Publisher API, acknowledges verified purchases, and RTDN re-verifies state changes. Existing active account entitlements block a second purchase for the same vendor/theme benefit to reduce double billing.
