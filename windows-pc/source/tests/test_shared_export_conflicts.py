"""Portable export must preserve additions on other platforms."""
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
import sqlite3
import threading

from karaoke.local_master import export_portable, snapshot, _reject_cloud_only_songs
from karaoke.shared_catalog_builder import build
from karaoke.shared_drive_layout import setup
from test_shared_catalog_builder import _xmid

MIDI = bytes.fromhex("4d546864000000060000000100604d54726b0000000400ff2f00")


class SharedExportConflictTests(TestCase):
    def setUp(self):
        self.temp = TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        base = Path(self.temp.name)
        self.home = base / "App"
        self.home.mkdir()
        self.music = base / "Music"
        self.music.mkdir()
        self.root = base / "XStageKaraoke"
        setup(self.root)
        self.a = _xmid("10001", "เพลงเดิม", "ศิลปิน", MIDI)
        self.b = _xmid("10002", "เพลงใหม่จากเว็บ", "ศิลปิน", MIDI)
        (self.music / "10001.xmid").write_bytes(self.a)
        (self.root / "SONGS/10001.xmid").write_bytes(self.a)
        (self.root / "SONGS/10002.xmid").write_bytes(self.b)
        self.target = self.root / "DB/songs.sqlite3"
        self.native = self.home / "DB/songs.sqlite3"
        build(self.root, deduplicate=False)
        self.rebuild_local()

    def rebuild_local(self):
        pending = build(self.home, source_songs=self.music, local_only=True,
                        deduplicate=False)
        snapshot(Path(pending["database"]), self.native)

    def test_cloud_only_song_blocks_confirmed_overwrite(self):
        original = self.target.read_bytes()
        local = self.native.read_bytes()
        with self.assertRaisesRegex(ValueError, "Cloud.*1"):
            export_portable(self.home, self.root, overwrite=True)
        self.assertEqual(self.target.read_bytes(), original)
        self.assertEqual(self.native.read_bytes(), local)
        self.assertEqual((self.root / "SONGS/10002.xmid").read_bytes(), self.b)
        self.assertFalse(list(self.target.parent.glob("*.bak")))
        self.assertFalse(list((self.home / "CACHE").glob(".export-*.sqlite3")))

    def test_reconciled_catalog_can_be_exported(self):
        (self.music / "10002.xmid").write_bytes(self.b)
        self.rebuild_local()
        self.assertEqual(export_portable(self.home, self.root, overwrite=True), self.target)
        with closing(sqlite3.connect(self.target)) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM songs").fetchone()[0], 2)
            self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")

    def test_cancel_never_changes_either_database(self):
        before = self.target.read_bytes(), self.native.read_bytes()
        cancel = threading.Event()
        cancel.set()
        with self.assertRaises(InterruptedError):
            _reject_cloud_only_songs(self.native, self.target, cancel)
        self.assertEqual((self.target.read_bytes(), self.native.read_bytes()), before)
