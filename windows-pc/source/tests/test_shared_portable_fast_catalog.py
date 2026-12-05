"""Fast catalog interoperability without media MD5."""
import hashlib
import json
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch
from karaoke import portable_fast_catalog as fast
from karaoke.local_master import activate, export_portable
from karaoke.shared_song_library import SharedSongLibrary, validate_shared
from karaoke.portable_catalog_sync import _rows
from test_shared_catalog_builder import _xmid, _xsk


class PortableFastCatalogTests(unittest.TestCase):
    def test_metadata_only_shared_snapshot_export(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            home = root / "PC"
            source = root / "Music"
            drive = root / "XStageKaraoke"
            home.mkdir()
            source.mkdir()
            for name in ("SONGS", "DB", "SOUNDFONT", "FX"):
                (drive / name).mkdir(parents=True, exist_ok=True)
            midi = (b"MThd"+b"\x00\x00\x00\x06"+b"\x00\x00\x00\x01\x00\x60"+
                    b"MTrk"+b"\x00\x00\x00\x04\x00\xff\x2f\x00")
            media = {"10001.xmid": _xmid("10001", "เพลงหนึ่ง", "ศิลปิน", midi),
                     "10002.xsk": _xsk("10002", "เพลงสอง", "ศิลปิน", midi),
                     "10003.mid": midi}
            for name, raw in media.items():
                (source / name).write_bytes(raw)
                (drive / "SONGS" / name).write_bytes(raw)
            with patch.object(hashlib, "md5", side_effect=AssertionError("media MD5 called")), \
                 patch("karaoke.shared_catalog_builder.parse_structure", side_effect=AssertionError("MIDI parsed")):
                result = fast.build(home, source)
            self.assertEqual(result["accepted"], 3)
            stage = Path(result["database"])
            self.assertEqual(stage.name, ".online-pending.sqlite3")
            validate_shared(home, stage)
            with closing(sqlite3.connect(stage)) as db:
                docs = [json.loads(raw) for (raw,) in db.execute("SELECT payload FROM songs ORDER BY ordinal")]
                self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
                self.assertEqual(db.execute("SELECT count(*) FROM songs WHERE midi_md5 IS NOT NULL").fetchone()[0], 0)
            self.assertTrue(all(doc["identityMode"] == "path-size-v1" for doc in docs))
            self.assertTrue(all("md5Checksum" not in doc[key] for doc,key in zip(docs,("xmid","xsk","midi"))))
            with self.assertRaisesRegex(ValueError, "ซิงก์"):
                list(_rows(stage))
            settings = {"pending_online_master": {"root": str(home), "local_only": True,
                        "source_songs": str(source), "generation": result["generation"]}}
            db = activate(home, home / "data", settings, installed=True)
            self.assertEqual(db.name, "songs.sqlite3")
            self.assertFalse((home / "DB" / "songs-fast.sqlite3").exists())
            lib = SharedSongLibrary(home, settings, database=db)
            self.assertEqual(len(lib.search("เพลงหนึ่ง")), 1)
            with patch("karaoke.portable_catalog_sync._digest", side_effect=AssertionError("media MD5 called")):
                online = export_portable(home, drive)
            validate_shared(drive, online)
            with closing(sqlite3.connect(online)) as sql:
                self.assertEqual(sql.execute("SELECT count(*) FROM songs").fetchone()[0], 3)
            with patch.object(fast, "_record", side_effect=AssertionError("unchanged media reread")):
                again = fast.build(home, source)
            self.assertEqual(again["reused"], 3)
            (source / "10001.xmid").write_bytes(_xmid("10001", "เพลงแก้ไข", "ศิลปิน", midi))
            changed = fast.build(home, source)
            self.assertEqual(changed["reused"], 2)
            with closing(sqlite3.connect(changed["database"])) as sql:
                self.assertEqual(sql.execute("SELECT title FROM songs WHERE code='10001'").fetchone()[0], "เพลงแก้ไข")


if __name__ == "__main__":
    unittest.main()
