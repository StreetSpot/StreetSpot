# StreetSpot Global Places Importer

The importer stages fixed-location businesses and public destinations from Overture Maps Places into StreetSpot's existing `vendors` and `vendor_locations` tables.

## Important scope

Overture Places describes stationary, publicly observable places. It explicitly excludes movable entities such as food carts, vehicles, and food trucks. This pipeline therefore expands the fixed-location business map; mobile vendors need a separate source and workflow.

The November 18, 2026 Overture Places release contains roughly 90 million features globally. The importer deliberately takes a deterministic hash partition rather than attempting to insert the entire corpus into StreetSpot in one run.

## Safety guarantees

- Every imported row uses a stable `seed-overture-{Overture feature ID}` seed key.
- New candidates are created with `is_live=false`, `is_premium=false`, and no owner.
- New location rows are created with `is_live=false`.
- Existing seed rows are ignored on conflict; existing names, descriptions, owners, live states, and coordinates are not overwritten.
- Candidates with missing names, invalid coordinates, low confidence, or permanently-closed status are excluded.
- Source dataset, provider, resource, version, release, record ID, confidence, license, and attribution details are written to the private `private.vendor_source_provenance` table through a service-role-only RPC. This metadata is separate from the owner-editable vendor description and is insert-only for the application. No phone numbers, email addresses, or personal contact fields are imported.
- The script uses only the Supabase service-role key in the GitHub Actions runtime. It is never written to source code or browser variables. Provenance is inserted through `public.store_vendor_source_provenance(jsonb)`, whose execute permission is restricted to `service_role`; the underlying table is in the existing non-exposed `private` schema with RLS enabled and no user-role table grants.

## One-time GitHub configuration

Add these repository Actions secrets:

- `SUPABASE_URL`: the StreetSpot Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: the project's service-role key. Never use a publishable/anon key here.

The same service-role key must also be configured as a server-only Vercel environment variable named `SUPABASE_SERVICE_ROLE_KEY` for the dynamic candidate API to display imported rows. Do not prefix it with `NEXT_PUBLIC_`.

## Run

1. Merge the workflow file into the repository default branch; GitHub only makes `workflow_dispatch` available after that.
2. Open **GitHub → StreetSpot/StreetSpot → Actions → StreetSpot Global Places Import** and select **Run workflow**.
3. Keep `dry_run=true` for the first run. Review the candidate count and logs.
4. Record the exact release identifier printed by the dry-run. For the write run, set `dry_run=false`, keep the first batch at 10,000 rows, and use sample bucket `0` of `1000` with offset `0`.
5. Repeat with offsets `10000`, `20000`, etc. within a bucket; then repeat with buckets 1, 2, 3, etc. to add more globally distributed candidates. Keep the exact same resolved release, sample modulus, DuckDB version, and confidence floor for every offset in a bucket. Never use `latest` for a continuation batch; if the release changes, restart that bucket at offset `0`.
6. Use a newer Overture release only as a new import sequence starting at offset `0`. The seed IDs make re-runs idempotent; existing rows are intentionally not overwritten. This importer is additive: it does not yet reconcile later source changes or removals against existing candidates.

## Current defaults

- Release: `latest` for initial discovery only; pin the exact resolved release for all continuation batches
- Confidence floor: `0.92`
- Sample: bucket `0` of `1000`
- Per-run cap: `10,000`
- Batch writes: 250 rows
- Dry run: enabled

A confidence score is an existence signal, not proof that a business is currently open or accurate. Imported listings remain candidates and must be claimed and verified before they can become live vendors.

## Attribution

Overture Places is published under source-dependent licenses including CDLA Permissive 2.0, Apache 2.0, and CC0. The importer preserves the upstream source/license names from each record. Review the official attribution requirements before redistributing derived data:

- https://docs.overturemaps.org/guides/places/
- https://docs.overturemaps.org/attribution/

## Third-party data notices

The Overture Places theme includes records sourced from multiple providers. The per-record `source_licenses` metadata is retained in StreetSpot. Overture's attribution page identifies Foursquare OS Places as Apache 2.0 data and requires preserving the complete notice below when using or redistributing that data through an API. The corresponding Apache 2.0 and CDLA Permissive 2.0 license texts are included in `LICENSES/`.

**Foursquare OS Places Notice**

© 2026 Foursquare Labs, Inc. All rights reserved.

The Foursquare OS Places dataset (the “Data”) is licensed under the Apache License, Version 2.0 (the “License”). You may not use, modify, or distribute the Data except in compliance with the License.

As set forth more fully in the License, if you use, modify, or distribute the Data, you must:
- provide recipients with a copy of the License.
- if applicable, include prominent notices to the extent you’ve changed the Data.
- preserve attribution to Foursquare, including preserving the full content of this NOTICE.txt file.

To ensure appropriate attribution to Foursquare, we recommend the following:
- if using/distributing the Data in flat file form as-is or after making changes/modifications: include this NOTICE.txt file, which may be modified to include an additional notice of your changes/modifications, if any.
- if using/distributing the Data in API form as-is or after making changes/modifications: include a copy of the content from this NOTICE.txt file prominently in your developer documentation for such API, which may be modified to include an additional notice of your changes/modifications, if any.

You may obtain a copy of the License at: https://www.apache.org/licenses/LICENSE-2.0. Unless required by applicable law or agreed to in writing, the Data distributed under the License is distributed on an “AS IS” BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.

See the License for the specific language governing permissions and limitations under the License.

Official notice: https://opensource.foursquare.com/places-notice-txt/

## Map API display cap

The dynamic claimable-candidate API returns up to 10,000 database candidates per request, matching the importer's default maximum batch size. Larger accumulated catalogs will need viewport-based pagination/clustering before further bulk imports are exposed to the map.
