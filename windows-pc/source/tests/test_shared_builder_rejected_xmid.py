"""PC builder must finish checking the library without deleting bad files."""
import tempfile
import unittest
from pathlib import Path
from karaoke.shared_catalog_builder import build_pc
from test_shared_catalog_builder import _xmid


class RejectedXmidTests(unittest.TestCase):
    def test_bad_package_does_not_abort_scan_or_replace_db_without_consent(self):
        for cached in (False, True):
            with self.subTest(cached=cached), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                home = root / "Installed"
                home.mkdir()
                songs = root / "SONGS"
                songs.mkdir()
                midi = b"MThd\x00\x00\x00\x06\x00\x00\x00\x01\x00\x60MTrk\x00\x00\x00\x04\x00\xff\x2f\x00"
                (songs / "001.xmid").write_bytes(_xmid("001", "รักน้องพร", "Artist", midi))
                bad = songs / "000.xmid"
                bad.write_bytes(_xmid("000", "Invalid", "Artist", b"BAD!"))
                original = bad.read_bytes()
                (songs / "002.xmid").write_bytes(_xmid("002", "Another", "Artist", midi))
                cache = root / "cache" if cached else None
                rejected = []
                preview = build_pc(home, songs, publish=False, cache_dir=cache, rejected=rejected)
                self.assertEqual(preview["accepted"], 2)
                self.assertEqual(preview["rejected"], 1)
                self.assertEqual(rejected[0]["path"], "SONGS/000.xmid")
                pending = home / "DB/.online-pending.sqlite3"
                with self.assertRaisesRegex(ValueError, "XMID"):
                    build_pc(home, songs, cache_dir=cache, rejected=rejected)
                self.assertFalse(pending.exists())
                result = build_pc(home, songs, cache_dir=cache, rejected=rejected, allow_rejected=True)
                self.assertEqual(result["accepted"], 2)
                self.assertEqual(result["rejected"], 1)
                self.assertTrue(pending.is_file())
                before = pending.read_bytes()
                with self.assertRaisesRegex(ValueError, "XMID"):
                    build_pc(home, songs, cache_dir=cache, rejected=rejected)
                self.assertEqual(pending.read_bytes(), before)
                self.assertEqual(bad.read_bytes(), original)
