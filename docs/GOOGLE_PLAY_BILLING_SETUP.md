# StreetSpot hybrid billing: Google Play + Stripe

## Architecture

- Website checkout remains Stripe Payment Links at `/api/billing/checkout`; the existing Stripe webhook and entitlement RPC remain in place.
- The Android Play Store app is a Trusted Web Activity (TWA). Inside the standalone Android shell, the UI uses the Digital Goods API (`https://play.google.com/billing`) and Payment Request API. It never falls back to Stripe when Play Billing is unavailable.
- The web site uses Stripe. Android Chrome browser tabs that are not running as the installed standalone app remain web checkout.
- Both providers write to the same `account_entitlements` feature rows. Provider metadata identifies the subscription manager. Google Play purchase tokens are kept in a separate service-role-only purchase ledger for RTDN reconciliation.
- Google Play verification and RTDN run in Next.js server routes on Vercel. Supabase stores entitlements and purchase records; no Supabase Edge Function is required for this implementation.


## Verified production state and outstanding launch gates (2026-12-31 UTC)

- PR #31 is merged to main at cb989149bcb08092b0ca15c3ab2a9316b2355fff.
- Production Supabase project cdmxgadatzkbqcphkhqv is healthy and records migration 20261231041937_hybrid_stripe_google_play_billing.
- Production Vercel currently has no GOOGLE_PLAY_* or ANDROID_PUBLISHER_* variables. Both GOOGLE_PLAY_BILLING_ENABLED and NEXT_PUBLIC_GOOGLE_PLAY_BILLING_ENABLED are absent. This is intentional until the wrapper, products, credentials, and RTDN are ready.
- The production /api/google-play/status endpoint is fail-closed. A Play standalone app detects the Android shell and does not fall back to Stripe when Play Billing is unavailable. Website/browser checkout remains Stripe.
- No signed Android wrapper project or AAB was found in the checked repository/workstation paths. The current production app must not be described as having a working Play Billing client until the signed wrapper is rebuilt and tested.
- Stripe test mode is not connected in the current integration. No real customer payment is an acceptable test. Use Stripe test mode for website checkout lifecycle validation and Play license testers for Android.
- Production vendor catalog contains 97 seeded candidates; all 97 are unowned and unpublished. There are zero pending claims, zero live vendors, zero live vendor locations, and zero rows in private.vendor_source_provenance. These are claim candidates, not verified or active businesses. Only owner-initiated claims followed by staff verification and approval may transfer ownership or activate a listing.

### Google Play policy checks

- **Trader status:** Google's current deadline for existing developer accounts is February 1, 2027. The declaration is separate from identity verification and must be truthful for EEA/UK trader law. If the developer does not distribute in the EEA or UK, Google says non-trader may be declared; verify actual distribution and legal status in Play Console before submitting. A trader declaration also requires terms-of-service and contact details. See https://support.google.com/googleplay/android-developer/answer/17594752.
- **US external content links:** this is an optional program. Enrollment and API integration are required before using external content links to send Play users to external digital purchases. The current TWA billing component is designed to use Google Play Billing in the installed Android shell and fail closed while it is not ready; verify there are no other in-app Stripe purchase linkouts before deciding whether enrollment is necessary. If StreetSpot elects to use external purchase links, complete enrollment and required APIs before publishing those links. See https://support.google.com/googleplay/android-developer/answer/16470497.
- **RTDN:** Pub/Sub messages report state changes, not the full authoritative purchase state. The backend must call the Google Play Developer API after each notification and update its own state. See https://developer.android.com/google/play/billing/rtdn-reference.
- **Product tax categories:** review the applicable Play Console product tax categories for the actual SKUs and jurisdictions. Do not infer or change tax treatment from product names alone.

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

**Pricing source of truth:** The current production checkout route maps Bronze/Silver/Gold to the active Stripe offers at $4.99/$14.99/$29.99 per month, plus the $149 lifetime offer. The current theme offers are Street Style $4.99 one-time, Creator Themes $9.99/month, and Brand Studio $19.99/month; event packages are $4.99/$14.99/$29.99 one-time. Use the product table above for the Play catalog. Additional legacy Stripe links at older vendor prices are not referenced by the current checkout route; do not use those legacy links as Play product prices or deactivate them without a separate link-impact review.

## Android TWA wrapper change (manual; source is not in this repository)

The checked StreetSpot repositories do not contain an Android Studio/Bubblewrap project, twa-manifest.json, Gradle wrapper, Android manifest, or signed AAB. The Android wrapper source and signing identity must be located before a Play Billing-enabled build can be produced. Do not create a new package or replace the existing Play App Signing identity.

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
12. Only after the above checks pass, configure the server credentials and billing flags, rebuild the Play-enabled Android TWA, and release through the Play testing track before any production rollout.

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

Existing server variables remain required: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and the Stripe webhook/sync variables. No Google Play secret belongs in Supabase client configuration. The production migration has been applied. The Google API credential is used only by Vercel server routes and must never be exposed to the browser or Supabase client.

## Supabase migration and rollout order

1. Already completed: migration 20261231041937_hybrid_stripe_google_play_billing.sql was applied to production Supabase project cdmxgadatzkbqcphkhqv on 2026-12-31 UTC. The provider fields and service-role-only purchase/RTDN ledgers are present.
2. Keep both Play Billing flags disabled until the signed Android wrapper is located, rebuilt with Play Billing support, and installed from a Play testing track.
3. Create and activate all ten exact product IDs in Play Console, with subscription base plans and regional prices matching the product table above.
4. Link the Google Cloud project in Play Console, enable Android Publisher API, and configure a dedicated least-privilege service account. Store its credential only in a server-side Vercel environment variable.
5. Configure authenticated Pub/Sub RTDN push to https://streetspotapp.com/api/webhooks/google-play; verify OIDC audience/service-account identity and test delivery. The backend must call Android Publisher after each notification to retrieve authoritative purchase state.
6. Add license testers and run purchase, pending, restore, renewal, cancellation, grace/hold, expiry, refund/revoke, duplicate-message, and cross-provider conflict tests.
7. Only after all checks pass, configure server credentials and flags in Vercel, enable the client flag in the Play-enabled TWA build, deploy, and verify the production readiness endpoint. Do not enable either flag before the signed wrapper and Console products exist.

The code refuses to grant access from a client purchase response alone. The backend verifies purchase tokens with Android Publisher API, acknowledges verified purchases, and RTDN re-verifies state changes. Existing active account entitlements block a second purchase for the same vendor/theme benefit to reduce double billing.
