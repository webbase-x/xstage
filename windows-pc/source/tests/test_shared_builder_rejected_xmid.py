"""PC builder must finish checking the library without deleting bad files."""
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch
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

    def test_140_rejected_packages_keep_valid_songs_and_reuse_cache(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            home = root / "Installed"
            home.mkdir()
            songs = root / "SONGS"
            songs.mkdir()
            midi = b"MThd\x00\x00\x00\x06\x00\x00\x00\x01\x00\x60MTrk\x00\x00\x00\x04\x00\xff\x2f\x00"
            for i in range(140):
                (songs / f"bad{i:03}.xmid").write_bytes(b"BAD!")
            (songs / "valid.xmid").write_bytes(_xmid("999", "Valid", "Artist", midi))
            rejected = []
            with patch("karaoke.shared_catalog_builder.time.sleep"):
                result = build_pc(home, songs, cache_dir=root / "cache",
                                  rejected=rejected, allow_rejected=True)
                self.assertEqual(result["accepted"], 1)
                self.assertEqual(result["rejected"], 140)
                self.assertTrue(all(item["attempts"] == 3 for item in rejected))
                with closing(sqlite3.connect(result["database"])) as db:
                    self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
                    self.assertEqual(db.execute("SELECT COUNT(*) FROM songs").fetchone()[0], 1)
                again = build_pc(home, songs, cache_dir=root / "cache",
                                 rejected=rejected, allow_rejected=True)
                self.assertTrue(again["unchanged"])
                self.assertEqual(again["reused"], 1)
            self.assertEqual(len(list(songs.glob("*.xmid"))), 141)

    def test_transient_validation_error_recovers(self):
        from karaoke import shared_catalog_builder as builder
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            home = root / "Installed"
            home.mkdir()
            songs = root / "SONGS"
            songs.mkdir()
            midi = b"MThd\x00\x00\x00\x06\x00\x00\x00\x01\x00\x60MTrk\x00\x00\x00\x04\x00\xff\x2f\x00"
            (songs / "valid.xmid").write_bytes(_xmid("999", "Valid", "Artist", midi))
            real = builder._record
            calls = []
            def flaky(*args, **kwargs):
                calls.append(1)
                if len(calls) == 1:
                    raise ValueError("transient validation failure")
                return real(*args, **kwargs)
            with patch.object(builder, "_record", side_effect=flaky), patch.object(builder.time, "sleep"):
                result = build_pc(home, songs, allow_rejected=True)
            self.assertEqual(result["accepted"], 1)
            self.assertEqual(result["rejected"], 0)
            self.assertEqual(len(calls), 2)


    def test_installed_pc_can_publish_with_program_files_root_read_only(self):
        from karaoke.local_master import activate
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            home = root / "Installed"
            home.mkdir()
            (home / "DB").mkdir()
            (home / "data").mkdir()
            songs = root / "SONGS"
            songs.mkdir()
            midi = b"MThd\x00\x00\x00\x06\x00\x00\x00\x01\x00\x60MTrk\x00\x00\x00\x04\x00\xff\x2f\x00"
            valid = songs / "valid.xmid"
            valid.write_bytes(_xmid("999", "Valid", "Artist", midi))
            for i in range(140):
                (songs / f"bad{i:03}.xmid").write_bytes(b"BAD!")
            real_mkdir = Path.mkdir
            def restricted(path, *args, **kwargs):
                if path.parent == home and path.name not in ("DB", "data"):
                    raise PermissionError(5, "Access is denied", str(path))
                return real_mkdir(path, *args, **kwargs)
            with patch.object(Path, "mkdir", restricted), patch("karaoke.shared_catalog_builder.time.sleep"):
                result = build_pc(home, songs, cache_dir=home / "data/index-cache",
                                  allow_rejected=True)
                self.assertEqual(result["accepted"], 1)
                self.assertEqual(result["rejected"], 140)
                pending = Path(result["database"])
                self.assertEqual(pending.parent, home / "DB")
                with closing(sqlite3.connect(pending)) as db:
                    self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
                # Changing valid metadata forces replacement of an existing pending file.
                valid.write_bytes(_xmid("999", "Changed title", "Artist", midi))
                updated = build_pc(home, songs, cache_dir=home / "data/index-cache",
                                   allow_rejected=True)
                self.assertNotEqual(updated["generation"], result["generation"])
                self.assertTrue(list((home / "DB").glob("*.sqlite3.bak")))
                settings = {"pending_online_master": {
                    "root": str(home), "generation": updated["generation"],
                    "source_songs": str(songs), "local_only": True}}
                master = activate(home, home / "data", settings, installed=True)
                self.assertEqual(master, home / "DB/songs.sqlite3")
                with closing(sqlite3.connect(master)) as db:
                    self.assertEqual(db.execute("SELECT title FROM songs").fetchone()[0], "Changed title")
            self.assertFalse((home / "CACHE").exists())
            self.assertFalse((home / "BACKUP").exists())
            self.assertEqual(len(list(songs.glob("*.xmid"))), 141)
            self.assertFalse(list((home / "DB").glob(".xstage-import-lock-*")))
            self.assertFalse(list((home / "DB").glob(".write-test-*")))
