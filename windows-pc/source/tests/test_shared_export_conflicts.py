"""Portable export must preserve additions on other platforms."""
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
import sqlite3
import errno
import os
from unittest.mock import patch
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

    def prepare_changed_export(self):
        (self.music / "10002.xmid").write_bytes(self.b)
        third = _xmid("10003", "เพลงเพิ่มเติม", "ศิลปิน", MIDI)
        (self.music / "10003.xmid").write_bytes(third)
        (self.root / "SONGS/10003.xmid").write_bytes(third)
        self.rebuild_local()
        return self.target.read_bytes(), self.native.read_bytes()

    def test_full_destination_preserves_both_databases(self):
        before = self.prepare_changed_export()
        phase = [None]
        real_fsync = os.fsync
        def flush(fd):
            if phase[0] == "copy":
                raise OSError(errno.ENOSPC, "simulated destination full")
            return real_fsync(fd)
        with patch("karaoke.local_master.os.fsync", side_effect=flush):
            with self.assertRaises(OSError) as error:
                export_portable(self.home, self.root, overwrite=True,
                                progress=lambda event: phase.__setitem__(0, event["phase"]))
        self.assertEqual(error.exception.errno, errno.ENOSPC)
        self.assertEqual((self.target.read_bytes(), self.native.read_bytes()), before)
        self.assertFalse(list(self.target.parent.glob(".export-*.sqlite3")))

    def test_disconnected_destination_cleanup_does_not_hide_failure(self):
        before = self.prepare_changed_export()
        real_replace, real_unlink = os.replace, Path.unlink
        def replace(src, dst):
            if Path(dst) == self.target:
                raise OSError(errno.EIO, "simulated Drive disconnected")
            return real_replace(src, dst)
        def unlink(path, *args, **kwargs):
            if path.parent == self.target.parent and path.name.startswith(".export-"):
                raise PermissionError("simulated Drive still unavailable")
            return real_unlink(path, *args, **kwargs)
        with patch("karaoke.local_master.os.replace", side_effect=replace), patch.object(Path, "unlink", autospec=True, side_effect=unlink):
            with self.assertRaises(OSError) as error:
                export_portable(self.home, self.root, overwrite=True)
        self.assertEqual(error.exception.errno, errno.EIO)
        self.assertEqual((self.target.read_bytes(), self.native.read_bytes()), before)
        # Remove only this test's simulated orphan after access returns.
        for path in self.target.parent.glob(".export-*.sqlite3"):
            path.unlink()

    def test_cancel_during_copy_preserves_both_databases(self):
        before = self.prepare_changed_export()
        cancel = threading.Event()
        def progress(event):
            if event["phase"] == "copy" and event["done"] > 0:
                cancel.set()
        with self.assertRaises(InterruptedError):
            export_portable(self.home, self.root, overwrite=True, cancel=cancel, progress=progress)
        self.assertEqual((self.target.read_bytes(), self.native.read_bytes()), before)
        self.assertFalse(list(self.target.parent.glob(".export-*.sqlite3")))
