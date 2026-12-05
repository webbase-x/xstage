"""Exercise the remembered common baseline and guarded restart activation."""
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
import sqlite3
import unittest
from unittest.mock import patch

from karaoke.reconciliation_checkpoint import prepare, remember_if_equal, queue_activation
from karaoke.local_master import snapshot, activate, export_portable
from karaoke.portable_catalog_sync import sync_bidirectional
from karaoke.shared_catalog_builder import build
from karaoke.shared_drive_layout import setup
from test_shared_catalog_builder import _xmid

MIDI = bytes.fromhex("4d546864000000060000000100604d54726b0000000400ff2f00")


class CheckpointTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        base = Path(temp.name).resolve()
        self.home = base / "App"
        self.home.mkdir()
        self.music = base / "Music"
        self.music.mkdir()
        self.root = base / "XStageKaraoke"
        setup(self.root)
        song = _xmid("10001", "Original", "Artist", MIDI)
        (self.music / "10001.xmid").write_bytes(song)
        (self.root / "SONGS/10001.xmid").write_bytes(song)
        result = build(self.home, source_songs=self.music, local_only=True, deduplicate=False)
        self.local = self.home / "DB/songs.sqlite3"
        snapshot(Path(result["database"]), self.local)
        self.cloud = self.root / "DB/songs.sqlite3"
        snapshot(self.local, self.cloud)
        self.settings = {"catalog_drive_root": str(self.root)}

    def make_candidate(self):
        checkpoint = remember_if_equal(self.home, self.music, self.root)
        self.assertIsNotNone(checkpoint)
        (self.root / "SONGS/10002.xmid").write_bytes(_xmid("10002", "Added", "Artist", MIDI))
        build(self.root, deduplicate=False)
        sync_bidirectional(self.home, self.music, self.root, copy=True)
        result = prepare(self.home, self.music, self.root)
        self.assertEqual(result["conflict_count"], 0)
        self.assertIsNotNone(result["candidate"])
        return result["ticket"]

    def test_equal_baseline_is_reused(self):
        first = prepare(self.home, self.music, self.root)
        self.assertTrue(first["unchanged"])
        baseline = Path(first["baseline"])
        stamp = baseline.stat().st_mtime_ns
        second = prepare(self.home, self.music, self.root)
        self.assertEqual(first["baseline"], second["baseline"])
        self.assertEqual(baseline.stat().st_mtime_ns, stamp)
        self.assertIsNone(second["candidate"])

    def test_guarded_restart_and_explicit_export(self):
        ticket = self.make_candidate()
        before = self.local.read_bytes(), self.cloud.read_bytes()
        pending = queue_activation(self.home, self.music, self.root, ticket)
        self.assertEqual((self.local.read_bytes(), self.cloud.read_bytes()), before)
        self.settings["pending_online_master"] = pending
        activate(self.home, self.home / "data", self.settings, installed=True)
        self.assertEqual(self.cloud.read_bytes(), before[1])
        with closing(sqlite3.connect(self.local)) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM songs").fetchone()[0], 2)
        self.assertTrue(list(self.local.parent.glob("online-*.sqlite3.bak")))
        guard = self.settings["reconcile_export_guard"]
        export_portable(self.home, self.root, overwrite=True, expected_revision=guard["revisions"][1])
        self.assertTrue(prepare(self.home, self.music, self.root)["unchanged"])

    def test_changed_cloud_blocks_restart(self):
        ticket = self.make_candidate()
        pending = queue_activation(self.home, self.music, self.root, ticket)
        self.settings["pending_online_master"] = pending
        before = self.local.read_bytes()
        with closing(sqlite3.connect(self.cloud)) as db:
            db.execute("UPDATE catalog_meta SET value='new-generation' WHERE key='generation'")
            db.commit()
        with self.assertRaises(ValueError):
            activate(self.home, self.home / "data", self.settings, installed=True)
        self.assertEqual(self.local.read_bytes(), before)

    def test_changed_library_blocks_activation(self):
        ticket = self.make_candidate()
        pending = queue_activation(self.home, self.music, self.root, ticket)
        self.settings["pending_online_master"] = pending
        other = self.root.parent / "Other"
        setup(other)
        self.settings["catalog_drive_root"] = str(other)
        before = self.local.read_bytes()
        with self.assertRaises(ValueError):
            activate(self.home, self.home / "data", self.settings, installed=True)
        self.assertEqual(self.local.read_bytes(), before)

    def test_stale_export_revision_preserves_cloud(self):
        ticket = self.make_candidate()
        self.settings["pending_online_master"] = queue_activation(self.home, self.music, self.root, ticket)
        activate(self.home, self.home / "data", self.settings, installed=True)
        with closing(sqlite3.connect(self.cloud)) as db:
            db.execute("UPDATE catalog_meta SET value='changed' WHERE key='generation'")
            db.commit()
        before = self.cloud.read_bytes()
        with self.assertRaises(ValueError):
            export_portable(self.home, self.root, overwrite=True, expected_revision=ticket["revisions"][1])
        self.assertEqual(self.cloud.read_bytes(), before)

    def test_copy_failure_preserves_checkpoint(self):
        baseline = remember_if_equal(self.home, self.music, self.root)
        before = baseline.read_bytes()
        for path in (self.local, self.cloud):
            with closing(sqlite3.connect(path)) as db:
                db.execute("UPDATE songs SET title='Edited'")
                db.commit()
        with patch("karaoke.reconciliation_checkpoint.snapshot", side_effect=OSError("simulated interruption")):
            with self.assertRaises(OSError):
                remember_if_equal(self.home, self.music, self.root)
        self.assertEqual(baseline.read_bytes(), before)
        self.assertFalse(list(self.local.parent.glob(".reconcile-checkpoint-*.part")))
