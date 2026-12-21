from __future__ import annotations

import unittest

from server.detector_stubs import install_detector_stubs

install_detector_stubs()

from server.analyze import _flatten_segments, _public_verdict  # noqa: E402


class FlattenSegmentsTest(unittest.TestCase):
    def test_skips_null_ranges_and_sorts_by_start(self) -> None:
        original = "abcdefghij"
        rows = _flatten_segments(
            original,
            [
                {
                    "segments": [
                        {"label": "AG", "source_ranges": [[6, 9]]},
                        {"label": "H", "source_ranges": [[None, 2], [0, 3]]},
                    ]
                }
            ],
        )
        self.assertEqual([row["start"] for row in rows], [0, 6])
        self.assertEqual(rows[0]["preview"], "abc")
        self.assertEqual(rows[1]["label"], "AG")
        self.assertEqual(rows[1]["length"], 3)

    def test_truncates_long_previews(self) -> None:
        original = "x" * 130
        rows = _flatten_segments(
            original,
            [{"segments": [{"label": "AA", "source_ranges": [[0, 130]]}]}],
        )
        self.assertEqual(len(rows), 1)
        self.assertTrue(rows[0]["preview"].endswith("…"))
        self.assertEqual(len(rows[0]["preview"]), 118)
        self.assertEqual(rows[0]["preview"][:117], "x" * 117)


class PublicVerdictTest(unittest.TestCase):
    def test_keeps_known_verdicts(self) -> None:
        for verdict in ("Human", "Mixed", "AI"):
            self.assertEqual(_public_verdict({"verdict": verdict}), verdict)

    def test_maps_missing_and_unsupported_to_not_applicable(self) -> None:
        self.assertEqual(_public_verdict({"status": "not_applicable"}), "not_applicable")
        self.assertEqual(_public_verdict({"verdict": None}), "not_applicable")
        self.assertEqual(
            _public_verdict({"status": "unsupported_language", "verdict": "Other"}),
            "not_applicable",
        )
        self.assertEqual(_public_verdict({"verdict": "unknown"}), "not_applicable")


if __name__ == "__main__":
    unittest.main()
