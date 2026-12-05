"""Exercise changed media propagation, recovery backups and catalog-only removal."""
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import sqlite3
import unittest

from karaoke.incremental_edit_plan import inspect_incremental, apply_incremental
from karaoke.reconciliation_checkpoint import remember_if_equal, prepare, queue_activation
from karaoke.local_master import snapshot, activate, export_portable
from karaoke.shared_catalog_builder import build
from karaoke.shared_drive_layout import setup
from test_shared_catalog_builder import _xmid

MIDI = bytes.fromhex("4d546864000000060000000100604d54726b0000000400ff2f00")


class IncrementalEditTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name).resolve()
        self.home = root / "App"
        self.home.mkdir()
        self.music = root / "Music"
        self.music.mkdir()
        self.drive = root / "XStageKaraoke"
        setup(self.drive)
        self.cloud_songs = self.drive / "SONGS"
        for code in ("10001", "10002"):
            data = _xmid(code, "Original " + code, "Artist", MIDI)
            for folder in (self.music, self.cloud_songs):
                (folder / (code + ".xmid")).write_bytes(data)
        result = build(self.home, source_songs=self.music, local_only=True, deduplicate=False)
        self.pc = self.home / "DB/songs.sqlite3"
        self.cloud = self.drive / "DB/songs.sqlite3"
        snapshot(Path(result["database"]), self.pc)
        snapshot(self.pc, self.cloud)
        self.assertIsNotNone(remember_if_equal(self.home, self.music, self.drive))

    def edit(self, side, code, title):
        folder = self.music if side == "pc" else self.cloud_songs
        file = folder / (code + ".xmid")
        file.write_bytes(_xmid(code, title, "Artist", MIDI))
        if side == "pc":
            result = build(self.home, source_songs=self.music, local_only=True, deduplicate=False)
            snapshot(Path(result["database"]), self.pc)
        else:
            build(self.drive, deduplicate=False)
        return file.read_bytes()

    def plan(self, **kwargs):
        return inspect_incremental(self.home, self.music, self.drive, **kwargs)

    def apply(self, plan, **kwargs):
        return apply_incremental(self.home, self.music, self.drive, plan, **kwargs)

    def test_edit_both_directions_with_verified_backup_and_retry(self):
        old = (self.music / "10001.xmid").read_bytes(), (self.cloud_songs / "10002.xmid").read_bytes()
        left = self.edit("pc", "10001", "PC edited")
        right = self.edit("cloud", "10002", "WEB edited")
        before = self.pc.read_bytes(), self.cloud.read_bytes()
        plan = self.plan()
        self.assertEqual((plan["push"], plan["pull"], plan["replacement"], plan["conflict"], plan["catalog_conflicts"]),
                         (1, 1, 2, 0, 0))
        with self.assertRaises(ValueError):
            self.apply(plan)
        result = self.apply(plan, allow_replacements=True)
        self.assertEqual(result["replaced"], 2)
        self.assertEqual((self.cloud_songs / "10001.xmid").read_bytes(), left)
        self.assertEqual((self.music / "10002.xmid").read_bytes(), right)
        backups = [Path(p) for p in result["backups"]]
        self.assertEqual({p.read_bytes() for p in backups}, set(old))
        for backup in backups:
            self.assertIn("destination", json.loads(backup.with_suffix(".json").read_text(encoding="utf8")))
        self.assertEqual((self.pc.read_bytes(), self.cloud.read_bytes()), before)
        retry = self.plan()
        self.assertEqual((retry["push"], retry["pull"], retry["replacement"]), (0, 0, 0))
        self.assertIsNotNone(prepare(self.home, self.music, self.drive)["candidate"])

    def test_concurrent_edit_conflicts_without_writes(self):
        left = self.edit("pc", "10001", "PC edited")
        right = self.edit("cloud", "10001", "WEB edited")
        plan = self.plan()
        self.assertGreater(plan["catalog_conflicts"], 0)
        with self.assertRaises(ValueError):
            self.apply(plan, allow_replacements=True)
        self.assertEqual((self.music / "10001.xmid").read_bytes(), left)
        self.assertEqual((self.cloud_songs / "10001.xmid").read_bytes(), right)

    def test_changed_destination_after_preview_is_not_overwritten(self):
        self.edit("pc", "10001", "PC edited")
        plan = self.plan()
        dest = self.cloud_songs / "10001.xmid"
        dest.write_bytes(b"untracked user edit")
        with self.assertRaises(ValueError):
            self.apply(plan, allow_replacements=True)
        self.assertEqual(dest.read_bytes(), b"untracked user edit")

    def test_confirmed_tombstone_propagates_catalog_only(self):
        with closing(sqlite3.connect(self.pc)) as db:
            ident = db.execute("SELECT web_song_id FROM songs WHERE code='10001'").fetchone()[0]
            db.execute("DELETE FROM songs WHERE web_song_id=?", (ident,))
            db.execute("INSERT INTO removed_songs VALUES (?)", (ident,))
            db.commit()
        self.assertGreater(self.plan()["catalog_conflicts"], 0)
        plan = self.plan(allow_removals=True)
        self.assertEqual((plan["catalog_conflicts"], plan["catalog_removals"]), (0, 1))
        self.apply(plan, allow_removals=True)
        merged = prepare(self.home, self.music, self.drive, allow_removals=True)
        pending = queue_activation(self.home, self.music, self.drive, merged["ticket"])
        settings = {"catalog_drive_root": str(self.drive), "pending_online_master": pending}
        activate(self.home, self.home / "data", settings, installed=True)
        with self.assertRaises(ValueError):
            export_portable(self.home, self.drive, overwrite=True)
        export_portable(self.home, self.drive, overwrite=True,
                        expected_revision=merged["ticket"]["revisions"][1], allow_catalog_removals=True)
        for path in (self.pc, self.cloud):
            with closing(sqlite3.connect(path)) as db:
                self.assertEqual(db.execute("SELECT web_song_id FROM removed_songs").fetchone()[0], ident)
                self.assertEqual(db.execute("SELECT COUNT(*) FROM songs").fetchone()[0], 1)
        self.assertTrue((self.music / "10001.xmid").is_file())
        self.assertTrue((self.cloud_songs / "10001.xmid").is_file())
