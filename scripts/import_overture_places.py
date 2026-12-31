#!/usr/bin/env python3
"""Import a deterministic global sample of Overture Places into StreetSpot's claimable catalog.

This intentionally creates only unclaimed, non-live candidates. It never publishes a vendor.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

DEFAULT_RELEASE = "latest"
BUSINESS_TAXONOMY = (
    "services_and_business",
    "shopping",
    "food_and_drink",
    "health_care",
    "lifestyle_services",
    "travel_and_transportation",
    "cultural_and_historic",
    "sports_and_recreation",
    "lodging",
    "arts_and_entertainment",
)
OVERTURE_ATTRIBUTION = "© Overture Maps Foundation."
FOURSQUARE_ATTRIBUTION = (
    "Data from Foursquare. Copyright 2024 Foursquare Labs, Inc. All rights reserved. "
    "Available under Apache 2.0. Foursquare data was transformed to the Overture schema. "
    "Changed: 2026-03-18. NOTICE.txt: https://opensource.foursquare.com/places-notice-txt/."
)


def resolve_release(requested: str) -> str:
    if requested.lower() != "latest":
        return requested
    request = urllib.request.Request(
        "https://stac.overturemaps.org/catalog.json",
        headers={"Accept": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        catalog = json.loads(response.read().decode("utf-8"))
    release = catalog.get("latest") if isinstance(catalog, dict) else None
    if not isinstance(release, str) or not release:
        raise RuntimeError("Overture STAC catalog did not return a latest release.")
    return release


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--release", default=DEFAULT_RELEASE)
    parser.add_argument("--min-confidence", type=float, default=0.92)
    parser.add_argument("--sample-modulus", type=int, default=1000)
    parser.add_argument("--sample-bucket", type=int, default=0)
    parser.add_argument("--sample-offset", type=int, default=0)
    parser.add_argument("--max-rows", type=int, default=10000)
    parser.add_argument("--batch-size", type=int, default=250)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    if not 0.0 <= args.min_confidence <= 1.0:
        parser.error("--min-confidence must be between 0 and 1")
    if args.sample_modulus < 1 or not 0 <= args.sample_bucket < args.sample_modulus:
        parser.error("sample bucket must be in [0, sample-modulus)")
    if args.sample_offset < 0:
        parser.error("--sample-offset must be zero or greater")
    if args.max_rows < 1 or args.max_rows > 100000:
        parser.error("--max-rows must be between 1 and 100000")
    if args.batch_size < 1 or args.batch_size > 500:
        parser.error("--batch-size must be between 1 and 500")
    if not args.release.replace("-", "").replace(".", "").isalnum():
        parser.error("invalid Overture release identifier")
    return args


def api_request(url: str, api_key: str, method: str = "GET", payload: Any = None) -> Any:
    body = None if payload is None else json.dumps(payload, ensure_ascii=False).encode("utf-8")
    headers = {
        "apikey": api_key,
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    if method != "GET":
        headers["Prefer"] = "resolution=ignore-duplicates,return=minimal"
    request = urllib.request.Request(url, data=body, headers=headers, method=method)
    for attempt in range(6):
        try:
            with urllib.request.urlopen(request, timeout=90) as response:
                raw = response.read()
                if not raw:
                    return None
                return json.loads(raw.decode("utf-8"))
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")[:1000]
            if exc.code in (429, 500, 502, 503, 504) and attempt < 5:
                time.sleep(min(2 ** attempt, 30))
                continue
            raise RuntimeError(f"Supabase REST {exc.code}: {detail}") from exc
        except (TimeoutError, urllib.error.URLError) as exc:
            if attempt == 5:
                raise RuntimeError(f"Supabase request failed: {exc}") from exc
            time.sleep(min(2 ** attempt, 30))
    raise RuntimeError("Supabase request exhausted retries")


def license_summary(raw_sources: Any) -> str:
    if isinstance(raw_sources, str):
        try:
            raw_sources = json.loads(raw_sources)
        except json.JSONDecodeError:
            raw_sources = []
    if not isinstance(raw_sources, list):
        return "source_license=not_provided"
    items = []
    for source in raw_sources:
        if not isinstance(source, dict):
            continue
        provider = str(source.get("provider") or source.get("dataset") or "unknown").strip().lower()
        resource = str(source.get("resource") or "").strip().lower()
        version = str(source.get("version") or "").strip()
        license_name = str(source.get("license") or "not_provided")
        label = provider + (f"/{resource}" if resource else "") + (f"@{version}" if version else "")
        items.append(f"{label}:{license_name}")
    return "source_licenses=" + ",".join(sorted(set(items))) if items else "source_license=not_provided"


def normalize_source_metadata(sources: Any) -> list[dict[str, str]]:
    if isinstance(sources, str):
        try:
            sources = json.loads(sources)
        except json.JSONDecodeError:
            sources = []
    if isinstance(sources, dict):
        sources = [sources]
    if not isinstance(sources, list):
        return []
    normalized = []
    for source in sources:
        if not isinstance(source, dict):
            continue
        normalized.append({
            "provider": str(source.get("provider") or source.get("dataset") or "unknown").strip(),
            "resource": str(source.get("resource") or "").strip(),
            "version": str(source.get("version") or "").strip(),
            "license": str(source.get("license") or "not_provided").strip(),
        })
    return sorted(normalized, key=lambda item: (item["provider"], item["resource"], item["version"], item["license"]))


def attribution_notice_for_sources(sources: list[dict[str, str]]) -> str:
    notices = [OVERTURE_ATTRIBUTION]
    for source in sources:
        provider = source.get("provider", "unknown").strip()
        resource = source.get("resource", "").strip()
        version = source.get("version", "").strip()
        license_name = source.get("license", "not_provided").strip()
        if "foursquare" in provider.lower():
            notice = FOURSQUARE_ATTRIBUTION
        else:
            label = provider + (f"/{resource}" if resource else "") + (f"@{version}" if version else "")
            notice = f"Source: {label}; license: {license_name}."
        if notice not in notices:
            notices.append(notice)
    return " ".join(notices)


def make_candidate(row: tuple[Any, ...], release: str) -> tuple[dict[str, Any], dict[str, Any], dict[str, Any]]:
    (
        source_id, name, basic_category, primary_category, confidence,
        street, locality, region, postcode, country, longitude, latitude, sources,
    ) = row
    source_metadata = normalize_source_metadata(sources)
    address_parts = [street, locality, region, postcode, country]
    address = ", ".join(str(part).strip() for part in address_parts if part and str(part).strip())
    category = str(basic_category or primary_category or "local_business").strip()[:80]
    source_providers = sorted({item["provider"] for item in source_metadata})
    source_resources = sorted({item["resource"] for item in source_metadata if item["resource"]})
    source_versions = sorted({item["version"] for item in source_metadata if item["version"]})
    source_licenses = sorted({item["license"] for item in source_metadata})
    attribution_notice = attribution_notice_for_sources(source_metadata)
    description = " | ".join((
        "Unclaimed candidate — Overture Maps Places source record",
        f"release={release}",
        f"category={category}",
        f"confidence={float(confidence):.4f}",
        f"address={address}",
        license_summary(source_metadata),
        attribution_notice,
        "Status=unclaimed; not live; owner verification required before publishing",
    ))
    seed_id = f"seed-overture-{source_id}"
    vendor = {
        "seed_id": seed_id,
        "name": str(name).strip()[:160],
        "description": description[:2000],
        "category": "local_business",
        "is_live": False,
        "is_premium": False,
        "closing_time": "22:00",
    }
    location = {
        "seed_id": seed_id,
        "latitude": float(latitude),
        "longitude": float(longitude),
    }
    provenance = {
        "source_record_id": str(source_id),
        "source_release": release,
        "source_provider": ", ".join(source_providers) or "unknown",
        "source_resource": ", ".join(source_resources) or None,
        "source_version": ", ".join(source_versions) or None,
        "source_license": ", ".join(source_licenses) or "not_provided",
        "source_confidence": float(confidence),
        "source_metadata": source_metadata,
        "attribution_notice": attribution_notice,
    }
    return vendor, location, provenance


def rest_url(base_url: str, path: str) -> str:
    return base_url.rstrip("/") + "/rest/v1/" + path


def import_batch(base_url: str, key: str, candidates: list[tuple[dict[str, Any], dict[str, Any], dict[str, Any]]]) -> tuple[int, int]:
    vendors = [item[0] for item in candidates]
    ids = [vendor["seed_id"] for vendor in vendors]
    query = urllib.parse.urlencode({"on_conflict": "seed_id"})
    api_request(rest_url(base_url, f"vendors?{query}"), key, "POST", vendors)

    quoted_ids = ",".join('"' + value.replace('"', '\\"') + '"' for value in ids)
    select_query = urllib.parse.urlencode({
        "seed_id": f"in.({quoted_ids})",
        "select": "id,seed_id,owner_id,is_live",
        "limit": str(len(ids)),
    })
    rows = api_request(rest_url(base_url, f"vendors?{select_query}"), key)
    by_seed = {row["seed_id"]: row for row in rows or []}

    provenance_rows = []
    location_rows = []
    for _, location, provenance in candidates:
        vendor = by_seed.get(location["seed_id"])
        if not vendor:
            continue
        provenance_rows.append({"vendor_id": vendor["id"], **provenance})
        if vendor.get("owner_id") is not None or vendor.get("is_live") is True:
            continue
        location_rows.append({
            "vendor_id": vendor["id"],
            "latitude": location["latitude"],
            "longitude": location["longitude"],
            "is_live": False,
        })
    if provenance_rows:
        api_request(
            rest_url(base_url, "rpc/store_vendor_source_provenance"),
            key,
            "POST",
            {"p_rows": provenance_rows},
        )
    if location_rows:
        location_query = urllib.parse.urlencode({"on_conflict": "vendor_id"})
        api_request(rest_url(base_url, f"vendor_locations?{location_query}"), key, "POST", location_rows)
    return len(vendors), len(location_rows)


def main() -> int:
    args = parse_args()
    base_url = os.environ.get("SUPABASE_URL", "").strip()
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not args.dry_run and (not base_url or not service_key):
        print("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required unless --dry-run is used.", file=sys.stderr)
        return 2
    if base_url and not base_url.startswith("https://"):
        print("SUPABASE_URL must use HTTPS.", file=sys.stderr)
        return 2

    import duckdb

    connection = duckdb.connect(database=":memory:")
    connection.execute("SET threads = 2")
    connection.execute("SET memory_limit = '6GB'")
    connection.execute("INSTALL httpfs")
    connection.execute("LOAD httpfs")
    connection.execute("INSTALL spatial")
    connection.execute("LOAD spatial")
    connection.execute("SET s3_region = 'us-west-2'")
    release = resolve_release(args.release)

    category_sql = ", ".join("'" + value + "'" for value in BUSINESS_TAXONOMY)
    source = (
        f"s3://overturemaps-us-west-2/release/{release}/"
        "theme=places/type=place/*"
    )
    query = f"""
        SELECT
            id,
            names.primary AS name,
            basic_category,
            taxonomy.primary AS primary_category,
            confidence,
            addresses[1].freeform AS street,
            addresses[1].locality AS locality,
            addresses[1].region AS region,
            addresses[1].postcode AS postcode,
            addresses[1].country AS country,
            ST_X(geometry) AS longitude,
            ST_Y(geometry) AS latitude,
            CAST(sources AS JSON) AS sources
        FROM read_parquet('{source}')
        WHERE
            names.primary IS NOT NULL
            AND trim(names.primary) <> ''
            AND confidence >= {args.min_confidence}
            AND operating_status IS DISTINCT FROM 'permanently_closed'
            AND taxonomy.hierarchy[1] IN ({category_sql})
            AND geometry IS NOT NULL
            AND hash(id) % {args.sample_modulus} = {args.sample_bucket}
        ORDER BY hash(id)
        LIMIT {args.max_rows}
        OFFSET {args.sample_offset}
    """
    print(
        f"Scanning Overture release {release}; confidence >= {args.min_confidence}; "
        f"sample {args.sample_bucket}/{args.sample_modulus}; max rows {args.max_rows}; "
        f"dry run={args.dry_run}",
        flush=True,
    )
    cursor = connection.execute(query)
    staged = 0
    inserted_vendors = 0
    inserted_locations = 0
    batch: list[tuple[dict[str, Any], dict[str, Any], dict[str, Any]]] = []
    while True:
        rows = cursor.fetchmany(args.batch_size)
        if not rows:
            break
        for row in rows:
            try:
                vendor, location, provenance = make_candidate(row, release)
                if not (-90 <= location["latitude"] <= 90 and -180 <= location["longitude"] <= 180):
                    continue
                batch.append((vendor, location, provenance))
            except (TypeError, ValueError):
                continue
        if len(batch) >= args.batch_size:
            staged += len(batch)
            if args.dry_run:
                print(f"Validated {staged} candidates (dry run).", flush=True)
            else:
                vendors, locations = import_batch(base_url, service_key, batch)
                inserted_vendors += vendors
                inserted_locations += locations
                print(
                    f"Processed {staged}: vendor rows submitted={inserted_vendors}, "
                    f"location rows submitted={inserted_locations}",
                    flush=True,
                )
            batch = []
    if batch:
        staged += len(batch)
        if args.dry_run:
            print(f"Validated {staged} candidates (dry run).", flush=True)
        else:
            vendors, locations = import_batch(base_url, service_key, batch)
            inserted_vendors += vendors
            inserted_locations += locations

    print(json.dumps({
        "release": release,
        "sample_bucket": args.sample_bucket,
        "sample_modulus": args.sample_modulus,
        "confidence_floor": args.min_confidence,
        "validated_candidates": staged,
        "vendor_rows_submitted": 0 if args.dry_run else inserted_vendors,
        "location_rows_submitted": 0 if args.dry_run else inserted_locations,
        "dry_run": args.dry_run,
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
