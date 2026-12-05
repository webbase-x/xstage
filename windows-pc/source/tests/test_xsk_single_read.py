"""Verify cold XSK catalog reads and canonical Web/PC identity."""
import hashlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile

from karaoke import shared_catalog_builder as builder


def package(midi, checksum=None):
    doc = {
        "format": "XSK", "formatVersion": 2, "schemaVersion": 2,
        "songCode": "10001", "title": "เพลงทดสอบ", "artist": "ศิลปิน",
        "audio": {"file": "song.mid", "size": len(midi),
                  "sha256": checksum or hashlib.sha256(midi).hexdigest()},
        "lines": [{"startTime": 0, "endTime": 1, "text": "ทดสอบ",
                   "characters": [{"startTime": 0, "text": "ทดสอบ"}]}],
    }
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("song.mid", midi)
        archive.writestr("lyrics.json", json.dumps(doc, ensure_ascii=False))
    return b"XSK2" + buffer.getvalue()


class XskSingleReadTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.file = Path(temp.name) / "10001.xsk"
        self.midi = bytes.fromhex("4d546864000000060000000100604d54726b0000000400ff2f00")

    def test_cold_fast_and_full_build_read_package_once(self):
        raw = package(self.midi)
        self.file.write_bytes(raw)
        expected = hashlib.md5(raw).hexdigest()
        original = Path.open
        for fingerprint in (False, True):
            with self.subTest(fingerprint=fingerprint):
                opens = []
                def counted(path, *args, **kwargs):
                    if path == self.file:
                        opens.append(path)
                    return original(path, *args, **kwargs)
                with patch.object(Path, "open", counted):
                    row = builder._record("10001.xsk", self.file, {},
                                          fingerprint=fingerprint)
                self.assertEqual(len(opens), 1)
                self.assertEqual(row["xsk"]["md5Checksum"], expected)
                self.assertEqual(row["webSongId"], "browser/xsk/" + expected)
                self.assertEqual(row["midiHash"], hashlib.md5(self.midi).hexdigest()
                                 if fingerprint else None)

    def test_bad_embedded_checksum_is_rejected_in_fast_mode(self):
        self.file.write_bytes(package(self.midi, "0" * 64))
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            builder._record("10001.xsk", self.file, {}, fingerprint=False)

    def test_growth_after_initial_stat_still_rejects_oversize(self):
        raw = package(self.midi)
        self.file.write_bytes(raw)
        real_stat = self.file.stat()
        from types import SimpleNamespace
        with patch.object(builder, "MAX_XSK_BYTES", len(raw) - 1), \
                patch.object(Path, "stat", return_value=SimpleNamespace(st_size=real_stat.st_size - 1)):
            with self.assertRaisesRegex(ValueError, "XSK"):
                builder._read_xsk(self.file)
