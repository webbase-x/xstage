"""Fast PC index must never read XMID MIDI bytes or publish an unverified catalog."""
import hashlib
import sqlite3
import struct
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from karaoke.fast_local_catalog import build_fast
from karaoke.local_master import activate
from karaoke.shared_song_library import SharedSongLibrary, validate_shared
from karaoke.xmid_reader import read_xmid, read_xmid_index, HEADER


def text(value):
    raw = value.encode("utf-8")
    return struct.pack("<I", len(raw)) + raw


def fixture(title="เพลงทดสอบ"):
    midi = b"MThd" + b"midi fixture not parsed by fast index" * 1024
    metadata = (b"".join(text(s) for s in ("id", "12345", "v1", title, "ศิลปิน", "timed"))
                + struct.pack("<I", 1) + struct.pack("<dd", 0, 1)
                + text("เนื้อร้องแรก") + text("timed") + struct.pack("<I", 0))
    return (HEADER.pack(b"XSTGPLS1", 1, len(metadata), len(midi),
                        hashlib.sha256(midi).digest(), hashlib.sha256(metadata).digest())
            + metadata + midi)


class FastLocalCatalogTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.home = Path(self.tmp.name) / "PC"
        self.home.mkdir()
        self.songs = Path(self.tmp.name) / "Music"
        self.songs.mkdir()
        self.file = self.songs / "12345.xmid"
        self.file.write_bytes(fixture())

    def test_metadata_only_does_not_hash_or_read_midi(self):
        original = Path.open
        reads = []
        class Spy:
            def __init__(self, fp):
                self.fp = fp
            def __enter__(self):
                return self
            def __exit__(self, *exc):
                self.fp.close()
            def read(self, n=-1):
                result = self.fp.read(n)
                reads.append(len(result))
                return result
        def opened(path, *args, **kwargs):
            return Spy(original(path, *args, **kwargs)) if path == self.file else original(path, *args, **kwargs)
        with patch.object(Path, "open", opened), \
                patch("karaoke.xmid_reader.hashlib.sha256", side_effect=AssertionError("unexpected SHA256")), \
                patch("karaoke.xmid_reader.hashlib.md5", side_effect=AssertionError("unexpected MD5")):
            metadata = read_xmid_index(self.file)
        self.assertEqual(metadata["title"], "เพลงทดสอบ")
        self.assertEqual(metadata["artist"], "ศิลปิน")
        self.assertEqual(metadata["firstLyric"], "เนื้อร้องแรก")
        self.assertLess(sum(reads), 1024)
        # Full verification still rejects a changed MIDI payload; the fast
        # index explicitly does not certify playback.
        raw = bytearray(self.file.read_bytes())
        raw[-1] ^= 1
        self.file.write_bytes(raw)
        self.assertEqual(read_xmid_index(self.file)["title"], "เพลงทดสอบ")
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            read_xmid(self.file)

    def test_build_activate_search_and_block_shared_export(self):
        canonical = self.home / "DB" / "songs.sqlite3"
        canonical.parent.mkdir()
        canonical.write_bytes(b"unchanged canonical fixture")
        first = build_fast(self.home, self.songs)
        self.assertEqual(first["accepted"], 1)
        self.assertEqual(canonical.read_bytes(), b"unchanged canonical fixture")
        staged = Path(first["database"])
        with self.assertRaises(ValueError):
            validate_shared(self.home, staged)
        settings = {"fast_local_index": {"source": first["source"],
                                        "pendingGeneration": first["generation"]}}
        active = activate(self.home, self.home / "data", settings, installed=True)
        self.assertEqual(active.name, "songs-fast.sqlite3")
        self.assertEqual(canonical.read_bytes(), b"unchanged canonical fixture")
        library = SharedSongLibrary(self.home, settings, database=active, fast_source=first["source"])
        rows = library.search("เพลงทดสอบ")
        self.assertEqual(len(rows), 1)
        self.assertTrue(Path(library.get(rows[0]["id"])["path"]).samefile(self.file))
        with self.assertRaises(ValueError):
            validate_shared(self.home, active)
        with self.assertRaises(ValueError):
            SharedSongLibrary(self.home, settings, database=active, fast_source=str(self.home))
        with closing(sqlite3.connect(active)) as db:
            self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
        with patch("karaoke.fast_local_catalog.read_xmid_index", side_effect=AssertionError("cache miss")):
            second = build_fast(self.home, self.songs)
        self.assertEqual(second["reused"], 1)
        self.file.write_bytes(fixture("เพลงใหม่"))
        third = build_fast(self.home, self.songs)
        self.assertEqual(third["reused"], 0)
        with closing(sqlite3.connect(third["database"])) as db:
            self.assertEqual(db.execute("SELECT title FROM songs").fetchone()[0], "เพลงใหม่")
        self.assertEqual(canonical.read_bytes(), b"unchanged canonical fixture")


if __name__ == "__main__":
    unittest.main()
