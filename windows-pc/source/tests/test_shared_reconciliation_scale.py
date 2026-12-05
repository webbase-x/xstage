"""Bounded synthetic catalog performance checks; no user media or Drive API."""
from pathlib import Path
from tempfile import TemporaryDirectory
import time
import tracemalloc
import unittest
from unittest.mock import patch

from karaoke import shared_catalog_builder as builder
from karaoke.catalog_reconciliation import _choose, ABSENT, REMOVED
from karaoke.shared_drive_layout import setup
from test_shared_catalog_builder import _xmid

MIDI = bytes.fromhex("4d546864000000060000000100604d54726b0000000400ff2f00")


class ReconciliationScaleTests(unittest.TestCase):
    def test_shared_fast_build_1000_synthetic_packages_warm_noop(self):
        with TemporaryDirectory() as temp:
            root = Path(temp).resolve() / "XStageKaraoke"
            setup(root)
            cache = root / "CACHE" / "synthetic-index"
            count = 1000
            for i in range(count):
                code = "%06d" % i
                (root / "SONGS" / (code + ".xmid")).write_bytes(
                    _xmid(code, "เพลง " + code, "ศิลปิน", MIDI))
            start = time.perf_counter()
            cold = builder.build(root, cache_dir=cache, deduplicate=False)
            cold_seconds = time.perf_counter() - start
            db = root / "DB/songs.sqlite3"
            stamp = db.stat().st_mtime_ns
            start = time.perf_counter()
            with patch.object(builder, "_record", side_effect=AssertionError("warm re-read")):
                warm = builder.build(root, cache_dir=cache, deduplicate=False)
            warm_seconds = time.perf_counter() - start
            self.assertEqual(cold["accepted"], count)
            self.assertEqual(warm["reused"], count)
            self.assertTrue(warm["unchanged"])
            self.assertEqual(warm["generation"], cold["generation"])
            self.assertEqual(db.stat().st_mtime_ns, stamp)
            print("SCALE synthetic XMID count=%d cold_seconds=%.3f warm_seconds=%.3f warm_reused=%d" %
                  (count, cold_seconds, warm_seconds, warm["reused"]))

    def test_100000_three_way_decisions_and_tombstone_soak(self):
        # Exercise the actual resolution routine, not a claim about 100k files.
        old = ("live", {"title": "original"}, {})
        edit = ("live", {"title": "edited"}, {})
        choices = ((old, old, old, old), (edit, old, old, edit),
                   (old, edit, old, edit), (ABSENT, ABSENT, REMOVED, REMOVED),
                   (old, REMOVED, old, None))
        count = 100000
        start = time.perf_counter()
        tracemalloc.start()
        try:
            for i in range(count):
                a, b, base, expected = choices[i % len(choices)]
                if _choose(a, b, base, allow_removals=False) is not expected:
                    self.fail("unexpected three-way decision at %d" % i)
            _, peak = tracemalloc.get_traced_memory()
        finally:
            tracemalloc.stop()
        elapsed = time.perf_counter() - start
        self.assertLess(peak, 8 * 1024 * 1024, "decision loop must not accumulate per-song state")
        print("SCALE three_way_decisions=%d elapsed_seconds=%.3f loop_peak_bytes=%d" %
              (count, elapsed, peak))
