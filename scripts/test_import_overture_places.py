import unittest

from import_overture_places import attribution_notice_for_sources, license_summary, make_candidate, normalize_source_metadata


class OvertureImporterTests(unittest.TestCase):
    def test_candidate_is_unclaimed_and_non_live(self):
        vendor, location, provenance = make_candidate(
            (
                "12345678-1234-4234-8234-123456789abc",
                "Example Bakery",
                "bakery",
                "bakery",
                0.98,
                "10 Main Street",
                "Exampletown",
                "Example Region",
                "12345",
                "US",
                -80.5,
                34.1,
                '[{"dataset":"meta","license":"CDLA-Permissive-2.0"}]',
            ),
            "2026-11-18.0",
        )
        self.assertEqual(vendor["seed_id"], "seed-overture-12345678-1234-4234-8234-123456789abc")
        self.assertFalse(vendor["is_live"])
        self.assertFalse(vendor["is_premium"])
        self.assertIn("Unclaimed candidate", vendor["description"])
        self.assertIn("CDLA-Permissive-2.0", vendor["description"])
        self.assertIn("owner verification required before publishing", vendor["description"])
        self.assertEqual(location["latitude"], 34.1)
        self.assertEqual(location["longitude"], -80.5)
        self.assertEqual(provenance["source_record_id"], "12345678-1234-4234-8234-123456789abc")
        self.assertEqual(provenance["source_release"], "2026-11-18.0")
        self.assertIn("CDLA-Permissive-2.0", provenance["source_license"])
        self.assertEqual(provenance["source_metadata"][0]["provider"], "meta")

    def test_provider_specific_attribution_includes_foursquare_notice(self):
        notice = attribution_notice_for_sources([
            {"provider": "Foursquare", "resource": "places", "version": "2026-03-18", "license": "Apache-2.0"},
            {"provider": "Meta", "resource": "places", "version": "2026-11-18", "license": "CDLA-Permissive-2.0"},
        ])
        self.assertIn("© Overture Maps Foundation.", notice)
        self.assertIn("Copyright 2024 Foursquare Labs, Inc.", notice)
        self.assertIn("Apache 2.0", notice)
        self.assertIn("https://opensource.foursquare.com/places-notice-txt/", notice)
        self.assertIn("Source: Meta/places@2026-11-18; license: CDLA-Permissive-2.0.", notice)

    def test_source_metadata_normalizes_json_and_is_stable(self):
        raw = '[{"dataset":"meta","license":"CDLA-Permissive-2.0"}]'
        normalized = normalize_source_metadata(raw)
        self.assertEqual(normalized, [{"provider": "meta", "resource": "", "version": "", "license": "CDLA-Permissive-2.0"}])

    def test_license_summary_handles_missing_sources(self):
        self.assertEqual(license_summary(None), "source_license=not_provided")

    def test_license_summary_is_deterministic(self):
        sources = [
            {"dataset": "meta", "license": "CDLA-Permissive-2.0"},
            {"provider": "Foursquare", "resource": "places", "version": "2026-03-18", "license": "Apache-2.0"},
            {"dataset": "meta", "license": "CDLA-Permissive-2.0"},
        ]
        self.assertEqual(
            license_summary(sources),
            "source_licenses=foursquare/places@2026-03-18:Apache-2.0,meta:CDLA-Permissive-2.0",
        )


if __name__ == "__main__":
    unittest.main()
