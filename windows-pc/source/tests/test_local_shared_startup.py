"""Regression for an installed portable master copied over a PC-mode DB."""
import hashlib
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

from karaoke.local_master import activate
from karaoke.shared_catalog_builder import SCHEMA
from karaoke.shared_song_library import SharedSongLibrary


class LocalSharedStartupTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.home = Path(self.tmp.name) / "installed"
        self.data = self.home / "data"
        self.data.mkdir(parents=True)
        self.db = self.home / "DB" / "songs.sqlite3"
        self.db.parent.mkdir()
        self.root = Path(self.tmp.name) / "XStageKaraoke"
        self.source = self.root / "SONGS"
        self.source.mkdir(parents=True)
        with closing(sqlite3.connect(self.db)) as db:
            db.executescript(SCHEMA)
            db.executemany("INSERT INTO catalog_meta VALUES (?,?)", {
                "format": "xstage-sqlite3-v1", "schemaVersion": "1",
                "kind": "snapshot", "pcSchema": "shared-v1", "pathBase": "SONGS",
                "generation": "startup-fixture"
            }.items())
            db.execute("""INSERT INTO songs(id,ordinal,web_song_id,path,kind,search,
                code,title,artist,source_format,payload) VALUES (1,0,'fixture',
                'SONGS/04890.xmid','MIDI','04890 รักน้องพร','04890','รักน้องพร',
                'สดใส','XMID','{}')""")
            db.commit()

    def fingerprint(self):
        return hashlib.sha256(self.db.read_bytes()).hexdigest(), self.db.stat().st_mtime_ns

    def test_copied_shared_master_activates_without_touching_db(self):
        settings = {"library_mode": "pc", "catalog_source": str(self.root)}
        before = self.fingerprint()
        self.assertEqual(activate(self.home, self.data, settings, installed=True), self.db)
        self.assertEqual(settings["library_mode"], "google-drive")
        self.assertTrue(settings["shared_local_master"])
        self.assertEqual(settings["shared_source_songs"], str(self.source))
        self.assertNotIn("shared_drive_root", settings)
        self.assertEqual(SharedSongLibrary(self.home, settings, database=self.db).count(), 1)
        self.assertEqual(activate(self.home, self.data, settings, installed=True), self.db)
        self.assertEqual(self.fingerprint(), before)
        self.assertEqual(list(self.db.parent.glob("*.bak")), [])
        self.assertFalse(self.db.with_name(self.db.name+"-wal").exists())

    def test_missing_source_does_not_create_new_library(self):
        settings = {}
        activate(self.home, self.data, settings, installed=True)
        self.assertEqual(settings["shared_source_songs"], str(self.home / "SONGS"))
        self.assertFalse((self.home / "SONGS").exists())

    def test_invalid_shared_schema_does_not_switch_mode(self):
        with closing(sqlite3.connect(self.db)) as db:
            db.execute("UPDATE catalog_meta SET value='invalid' WHERE key='schemaVersion'")
            db.commit()
        settings = {"library_mode": "pc"}
        before = self.fingerprint()
        with self.assertRaises(ValueError):
            activate(self.home, self.data, settings, installed=True)
        self.assertEqual(settings, {"library_mode": "pc"})
        self.assertEqual(self.fingerprint(), before)

    def test_incomplete_online_mode_recovers_local_shared_master(self):
        settings = {"library_mode": "google-drive", "catalog_source": str(self.source)}
        before = self.fingerprint()
        activate(self.home, self.data, settings, installed=True)
        self.assertTrue(settings["shared_local_master"])
        self.assertEqual(settings["shared_source_songs"], str(self.source))
        self.assertEqual(self.fingerprint(), before)

    def test_explicit_remote_selection_is_not_overridden(self):
        settings = {"library_mode": "google-drive", "shared_drive_root": str(self.root)}
        before = self.fingerprint()
        activate(self.home, self.data, settings, installed=True)
        self.assertNotIn("shared_local_master", settings)
        self.assertEqual(settings["shared_drive_root"], str(self.root))
        self.assertEqual(self.fingerprint(), before)
