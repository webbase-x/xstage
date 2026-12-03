import hashlib
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

from karaoke.local_catalog_migration import migrate


class LocalCatalogMigrationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.source = self.root / "original.sqlite3"
        self.songs = self.root / "SONGS"
        self.songs.mkdir()
        self.output = self.root / "shared.sqlite3"
        with closing(sqlite3.connect(self.source)) as db:
            db.execute("""CREATE TABLE songs(id INTEGER PRIMARY KEY, path TEXT, code TEXT,
                title TEXT, artist TEXT, format TEXT, kind TEXT, playable INT,
                duplicate_of INT, duplicate_state TEXT, first_lyric TEXT, rhythm TEXT,
                key_signature TEXT, bpm TEXT, search TEXT, favorite INT,
                source_catalog TEXT, user_edited INT)""")
            db.execute("INSERT INTO songs VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                (7, r"G:\\My Drive\\XStageKaraoke\\SONGS\\04890.xmid".replace(chr(92)*2,chr(92)),
                 "04890", "รักน้องพร [รำวง]", "สดใส", "XMID", "MIDI", 1, 0, "",
                 "รักน้องพร", "", "C", "70", "04890 รักน้องพร สดใส", 0, "", 0))
            db.commit()
        self.before = self.source.read_bytes()

    def test_inventory_only_preserves_thai_metadata_and_portable_path(self):
        inventory = {"04890.xmid":{"path":"SONGS/04890.xmid","size":123,
                                    "md5Checksum":"a"*32}}
        result = migrate(self.source, None, self.output, inventory=inventory)
        self.assertEqual(result["accepted"], 1)
        with closing(sqlite3.connect(self.output)) as db:
            self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
            self.assertEqual(db.execute("SELECT value FROM catalog_meta WHERE key='pcSchema'").fetchone()[0], "shared-v1")
            self.assertEqual(db.execute("SELECT code,title,path FROM songs WHERE title LIKE ?", ("%รักน้องพร%",)).fetchone(),
                             ("04890","รักน้องพร [รำวง]","SONGS/04890.xmid"))
        self.assertEqual(self.source.read_bytes(), self.before)

    def test_local_known_file_hash_only(self):
        raw = b"synthetic package bytes"
        (self.songs / "04890.xmid").write_bytes(raw)
        migrate(self.source, self.songs, self.output)
        import json
        with closing(sqlite3.connect(self.output)) as db:
            row = json.loads(db.execute("SELECT payload FROM songs").fetchone()[0])
        self.assertEqual(row["xmid"]["md5Checksum"], hashlib.md5(raw).hexdigest())
        self.assertTrue(row["pendingDriveLink"])

    def test_missing_metadata_fails_without_partial_output(self):
        with self.assertRaises(ValueError):
            migrate(self.source, None, self.output, inventory={})
        self.assertFalse(self.output.exists())
        self.assertEqual(self.source.read_bytes(), self.before)

    def test_existing_destination_is_never_overwritten(self):
        self.output.write_bytes(b"keep")
        with self.assertRaises(FileExistsError):
            migrate(self.source, self.songs, self.output)
        self.assertEqual(self.output.read_bytes(), b"keep")
