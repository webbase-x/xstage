"""Two-way portable media sync never rewrites either SQLite snapshot."""
from contextlib import closing
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
from threading import Event
import unittest

from karaoke.local_master import snapshot
from karaoke.portable_catalog_sync import sync_bidirectional
from karaoke.shared_catalog_builder import build
from karaoke.shared_drive_layout import setup
from test_shared_catalog_builder import _xmid

MIDI = bytes.fromhex("4d546864000000060000000100604d54726b0000000400ff2f00")


class TwoWayMediaTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        base = Path(tmp.name)
        self.home = base / "App"
        self.home.mkdir()
        self.music = base / "Music"
        self.music.mkdir()
        self.root = base / "XStageKaraoke"
        setup(self.root)
        self.pc_song = self.music / "10001.xmid"
        self.cloud_song = self.root / "SONGS/10002.xmid"
        self.pc_song.write_bytes(_xmid("10001", "PC", "Artist", MIDI))
        self.cloud_song.write_bytes(_xmid("10002", "Cloud", "Artist", MIDI))
        pending = build(self.home, source_songs=self.music, local_only=True, deduplicate=False)
        self.pc_db = self.home / "DB/songs.sqlite3"
        snapshot(Path(pending["database"]), self.pc_db)
        build(self.root, deduplicate=False)
        self.cloud_db = self.root / "DB/songs.sqlite3"
        self.initial = self.pc_db.read_bytes(), self.cloud_db.read_bytes()

    def run_sync(self, **kwargs):
        return sync_bidirectional(self.home, self.music, self.root, **kwargs)

    def assert_databases_unchanged(self):
        self.assertEqual((self.pc_db.read_bytes(), self.cloud_db.read_bytes()), self.initial)

    def test_preview_then_copy_both_directions_then_noop(self):
        preview = self.run_sync()
        self.assertEqual((preview["missing"], preview["copied"]), (2, 0))
        result = self.run_sync(copy=True)
        self.assertEqual((result["pushed"], result["pulled"], result["conflict"]), (1, 1, 0))
        self.assertEqual((self.root / "SONGS/10001.xmid").read_bytes(), self.pc_song.read_bytes())
        self.assertEqual((self.music / "10002.xmid").read_bytes(), self.cloud_song.read_bytes())
        again = self.run_sync(copy=True)
        self.assertEqual((again["identical"], again["copied"]), (2, 0))
        self.assert_databases_unchanged()

    def test_conflicting_destination_blocks_all_copies(self):
        conflict = self.music / "10002.xmid"
        conflict.write_bytes(b"do not overwrite")
        result = self.run_sync(copy=True)
        self.assertGreater(result["conflict"], 0)
        self.assertEqual(result["copied"], 0)
        self.assertEqual(conflict.read_bytes(), b"do not overwrite")
        self.assertFalse((self.root / "SONGS/10001.xmid").exists())
        self.assert_databases_unchanged()

    def test_cancel_after_first_file_resumes_without_duplicate_copy(self):
        cancel = Event()
        def stop_after_copy(stats):
            if stats["copied"]:
                cancel.set()
        with self.assertRaises(InterruptedError):
            self.run_sync(copy=True, cancel=cancel, progress=stop_after_copy)
        result = self.run_sync(copy=True)
        self.assertEqual((result["identical"], result["copied"]), (1, 1))
        self.assert_databases_unchanged()

    def test_divergent_same_path_catalogs_block_all_copies(self):
        other = self.root / "SONGS/10001.xmid"
        other.write_bytes(_xmid("10001", "Different", "Artist", MIDI))
        build(self.root, deduplicate=False)
        self.initial = self.pc_db.read_bytes(), self.cloud_db.read_bytes()
        result = self.run_sync(copy=True)
        self.assertGreater(result["conflict"], 0)
        self.assertEqual(result["copied"], 0)
        self.assertFalse((self.music / "10002.xmid").exists())
        self.assert_databases_unchanged()

    def test_cloud_tombstone_blocks_resurrection(self):
        with closing(sqlite3.connect(self.pc_db)) as db:
            ident = db.execute("SELECT web_song_id FROM songs").fetchone()[0]
        with closing(sqlite3.connect(self.cloud_db)) as db:
            db.execute("INSERT INTO removed_songs VALUES (?)", (ident,))
            db.commit()
        self.initial = self.pc_db.read_bytes(), self.cloud_db.read_bytes()
        result = self.run_sync(copy=True)
        self.assertGreater(result["conflict"], 0)
        self.assertEqual(result["copied"], 0)
        self.assertFalse((self.root / "SONGS/10001.xmid").exists())
        self.assert_databases_unchanged()
