"""SQLite reconciliation never replaces either authoritative catalog."""
from contextlib import closing
from pathlib import Path
import json
import sqlite3
from tempfile import TemporaryDirectory
from threading import Event
import unittest

from karaoke.catalog_reconciliation import reconcile, _choose, ABSENT, REMOVED
from karaoke.local_master import snapshot
from karaoke.shared_catalog_builder import build
from karaoke.shared_drive_layout import setup
from karaoke.portable_catalog_sync import sync_bidirectional
from test_shared_catalog_builder import _xmid

MIDI = bytes.fromhex("4d546864000000060000000100604d54726b0000000400ff2f00")


class ReconciliationTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        base = Path(tmp.name).resolve()
        self.home = base / "App"
        self.home.mkdir()
        self.music = base / "Music"
        self.music.mkdir()
        self.root = base / "XStageKaraoke"
        setup(self.root)
        (self.music / "10001.xmid").write_bytes(_xmid("10001", "PC", "Artist", MIDI))
        (self.root / "SONGS/10002.xmid").write_bytes(_xmid("10002", "Cloud", "Artist", MIDI))
        pending = build(self.home, source_songs=self.music, local_only=True, deduplicate=False)
        self.pc_db = self.home / "DB/songs.sqlite3"
        snapshot(Path(pending["database"]), self.pc_db)
        build(self.root, deduplicate=False)
        self.cloud_db = self.root / "DB/songs.sqlite3"
        self.initial = self.pc_db.read_bytes(), self.cloud_db.read_bytes()

    def run_reconcile(self, **kwargs):
        return reconcile(self.home, self.music, self.root, **kwargs)

    def unchanged(self):
        self.assertEqual((self.pc_db.read_bytes(), self.cloud_db.read_bytes()), self.initial)

    def test_additive_preview_and_verified_candidate(self):
        preview = self.run_reconcile()
        self.assertEqual((preview["pc_only"], preview["cloud_only"], preview["conflict_count"]), (1, 1, 0))
        self.assertIsNone(preview["candidate"])
        sync_bidirectional(self.home, self.music, self.root, copy=True)
        result = self.run_reconcile(stage=True)
        candidate = Path(result["candidate"])
        self.assertEqual(candidate.parent, self.pc_db.parent)
        with closing(sqlite3.connect(candidate)) as db:
            rows = db.execute("SELECT id,web_song_id,payload FROM songs ORDER BY web_song_id").fetchall()
            self.assertEqual(len(rows), 2)
            self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
            for _, ident, payload in rows:
                song = json.loads(payload)
                self.assertEqual(song["webSongId"], ident)
                self.assertEqual(song["xmid"]["fileId"], "")
                self.assertTrue(song["pendingDriveLink"])
        self.unchanged()

    def test_missing_media_prevents_candidate(self):
        with self.assertRaisesRegex(ValueError, "ไฟล์เพลง"):
            self.run_reconcile(stage=True)
        self.assertFalse(list(self.pc_db.parent.glob("reconciled-*.sqlite3")))
        self.assertFalse(list(self.pc_db.parent.glob(".reconcile-*.part")))
        self.unchanged()

    def test_explicit_tombstone_conflicts_with_live_song(self):
        with closing(sqlite3.connect(self.pc_db)) as db:
            ident = db.execute("SELECT web_song_id FROM songs").fetchone()[0]
        with closing(sqlite3.connect(self.cloud_db)) as db:
            db.execute("INSERT INTO removed_songs VALUES (?)", (ident,))
            db.commit()
        self.initial = self.pc_db.read_bytes(), self.cloud_db.read_bytes()
        result = self.run_reconcile(stage=True)
        self.assertEqual(result["conflict_count"], 1)
        self.assertIsNone(result["candidate"])
        self.unchanged()

    def test_same_path_different_song_id_blocks_candidate(self):
        (self.root / "SONGS/10001.xmid").write_bytes(_xmid("10001", "Different", "Artist", MIDI))
        build(self.root, deduplicate=False)
        self.initial = self.pc_db.read_bytes(), self.cloud_db.read_bytes()
        result = self.run_reconcile(stage=True)
        self.assertGreater(result["conflict_count"], 0)
        self.assertIsNone(result["candidate"])
        self.unchanged()

    def test_cancel_never_stages(self):
        cancel = Event()
        cancel.set()
        with self.assertRaises(InterruptedError):
            self.run_reconcile(stage=True, cancel=cancel)
        self.assertFalse(list(self.pc_db.parent.glob("reconciled-*.sqlite3")))
        self.unchanged()

    def test_three_way_edit_and_removal_policy(self):
        old = ("live", {"title": "old"}, {})
        local = ("live", {"title": "PC edit"}, {})
        cloud = ("live", {"title": "WEB edit"}, {})
        self.assertIs(_choose(local, old, old, allow_removals=False), local)
        self.assertIs(_choose(old, cloud, old, allow_removals=False), cloud)
        self.assertIsNone(_choose(local, cloud, old, allow_removals=False))
        self.assertIsNone(_choose(ABSENT, old, old, allow_removals=True))
        self.assertIsNone(_choose(REMOVED, old, old, allow_removals=False))
        self.assertEqual(_choose(REMOVED, old, old, allow_removals=True), REMOVED)
        self.assertIsNone(_choose(local, local, REMOVED, allow_removals=True))
        self.assertIsNone(_choose(REMOVED, REMOVED, old, allow_removals=False))
