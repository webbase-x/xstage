"""Cold/warm Fast Build coverage for raw MIDI, NCN and KAR."""
import hashlib
import json
from pathlib import Path
import struct
import tempfile
import unittest
from unittest.mock import patch

from karaoke import shared_catalog_builder as builder


def midi(events):
    return bytes.fromhex("4d54686400000006000000010060") + b"MTrk" + struct.pack(">I", len(events)) + events


NOTES = bytes.fromhex("00 90 3c 40 60 80 3c 00 00 ff 2f 00")


class RawFastTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.songs = self.root / "SONGS"
        self.songs.mkdir()
        self.cache = self.root / "CACHE"

    def test_companion_containment_keeps_lexical_root_but_checks_resolved_root(self):
        song = self.songs / "10001.mid"
        song.write_bytes(midi(NOTES))
        companion = song.with_suffix(".lyr")
        companion.write_bytes(b"lyrics")
        canonical_root = self.root / "canonical-songs"
        original = Path.resolve
        def resolve(path, *args, **kwargs):
            if path == self.songs:
                return canonical_root
            if path == companion:
                return canonical_root / companion.name
            return original(path, *args, **kwargs)
        with patch.object(Path, "resolve", resolve):
            self.assertEqual(builder._safe_source_relative(song, song.name, companion),
                             companion.name)
        outside = self.root / "outside.lyr"
        outside.write_bytes(b"outside")
        with self.assertRaises(ValueError):
            builder._safe_source_relative(song, song.name, outside)

    def test_timed_midi_parses_once_and_retains_identity(self):
        song = self.songs / "10001.mid"
        song.write_bytes(midi(NOTES))
        side = song.with_suffix(".json")
        side.write_text(json.dumps({"schemaVersion": 1, "songCode": "10001",
            "title": "เพลง", "artist": "ศิลปิน",
            "lines": [{"startTime": 0, "endTime": 1, "text": "คำร้อง"}]}), encoding="utf-8")
        with patch.object(builder, "parse_structure", wraps=builder.parse_structure) as parse:
            row = builder._record(song.name, song, {}, fingerprint=False)
        self.assertEqual(parse.call_count, 1)
        self.assertEqual(row["webSongId"], "browser/midi/" + hashlib.md5(midi(NOTES)).hexdigest())
        self.assertEqual(row["firstLyric"], "คำร้อง")

    def test_ncn_metadata_uses_validated_lines_without_paint_allocation(self):
        song = self.songs / "10001.mid"
        song.write_bytes(midi(NOTES))
        lyr = song.with_suffix(".lyr")
        cur = song.with_suffix(".cur")
        lyr.write_bytes("เพลงไทย\nศิลปิน\nC\n.\nกิข\n".encode("cp874"))
        cur.write_bytes(struct.pack("<4H", 0, 0, 12, 24))
        with patch("karaoke.legacy.parse_ncn_lyrics", side_effect=AssertionError("catalog must not allocate paint cues")):
            row = builder._record(song.name, song, {}, fingerprint=False)
        self.assertEqual(row["firstLyric"], "กิข")
        self.assertEqual(row["midi"]["md5Checksum"], row["midiHash"])
        self.assertEqual(row["ncnSource"]["cur"]["md5Checksum"], hashlib.md5(cur.read_bytes()).hexdigest())
        cur.write_bytes(struct.pack("<4H", 0, 65535, 12, 24))
        with self.assertRaises(ValueError):
            builder._record(song.name, song, {}, fingerprint=False)

    def test_kar_and_midi_warm_cache_never_reparse(self):
        def meta(text):
            raw = text.encode("ascii")
            return bytes((0, 255, 1, len(raw))) + raw
        kar = self.songs / "10002.kar"
        kar.write_bytes(midi(meta("@KMIDI KARAOKE FILE") + meta("@TTitle") +
                             meta("@TArtist") + meta("/Hello") + NOTES))
        bare = self.songs / "10003.midi"
        bare.write_bytes(midi(NOTES))
        files = [(file.name, file) for file in (kar, bare)]
        def rows():
            return list(builder._verified_rows(files, self.songs, {}, self.cache, None, False, False))
        self.assertFalse(any(item[2] for item in rows()))
        with patch.object(builder, "parse_structure", side_effect=AssertionError("warm cache reparse")):
            self.assertTrue(all(item[2] for item in rows()))
        kar.write_bytes(midi(meta("@KMIDI KARAOKE FILE") + meta("@TNew title") +
                             meta("@TArtist") + meta("/Hello") + NOTES))
        changed = rows()
        self.assertFalse(changed[0][2])
        self.assertTrue(changed[1][2])
        self.assertEqual(changed[0][1]["title"], "New title")

    def test_conflicting_same_midi_sidecars_do_not_replace_catalog(self):
        for code in ("10001", "10002"):
            file = self.songs / (code + ".mid")
            file.write_bytes(midi(NOTES))
            file.with_suffix(".json").write_text(json.dumps({"schemaVersion": 1,
                "songCode": code, "title": code, "artist": "Artist",
                "lines": [{"startTime": 0, "endTime": 1, "text": code}]}), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "MIDI"):
            builder.build(self.root, source_songs=self.songs, local_only=True, publish=False,
                          deduplicate=False, cache_dir=self.cache)
