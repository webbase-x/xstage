"""Real PC builder regression: same SQLite as Online, no Studio DB writes."""
from __future__ import annotations

import hashlib
import io
import json
import sqlite3
import struct
import tempfile
import threading
import unittest
from contextlib import closing
import zipfile
from pathlib import Path

from karaoke.shared_catalog_builder import build
from karaoke.shared_song_library import SharedSongLibrary


def _text(value):
    data=str(value).encode("utf-8")
    return struct.pack("<I",len(data))+data


def _xmid(code,title,artist,midi):
    metadata=b"".join(_text(value) for value in
        ("studio-id",code,"v1",title,artist,"timed"))+struct.pack("<I",0)
    header=struct.pack("<8sIQQ32s32s",b"XSTGPLS1",1,len(metadata),len(midi),
        hashlib.sha256(midi).digest(),hashlib.sha256(metadata).digest())
    return header+metadata+midi


def _xsk(code,title,artist,midi):
    document={
        "format":"XSK","formatVersion":2,"schemaVersion":2,
        "songCode":code,"title":title,"artist":artist,
        "audio":{"file":"song.mid","size":len(midi),
                 "sha256":hashlib.sha256(midi).hexdigest()},
        "lines":[{"startTime":0,"endTime":1,"text":"ทดสอบ",
                  "characters":[{"startTime":0,"text":"ทดสอบ"}]}
                 ]
    }
    content=io.BytesIO()
    with zipfile.ZipFile(content,mode="w",compression=zipfile.ZIP_DEFLATED) as z:
        z.writestr("song.mid",midi)
        z.writestr("lyrics.json",json.dumps(document,ensure_ascii=False))
    return b"XSK2"+content.getvalue()


class SharedPcBuilderTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)/"XStageKaraoke"
        for name in ("SONGS/MIDI/XMID/1","DB","SOUNDFONT","FX"):
            (self.root/name).mkdir(parents=True,exist_ok=True)
        self.midi=(b"MThd"+b"\x00\x00\x00\x06"+b"\x00\x00\x00\x01\x00\x60"+
                   b"MTrk"+b"\x00\x00\x00\x04\x00\xff\x2f\x00")
        self.songs=self.root/"SONGS/MIDI/XMID/1"
        (self.songs/"10001.xmid").write_bytes(
            _xmid("10001","เพลงทดสอบ","ศิลปิน",self.midi))

    def test_inventory_counts_primary_files_and_reports_before_validation(self):
        from karaoke.shared_catalog_builder import _files
        nested = self.songs / "more"
        nested.mkdir()
        for filename in ("A.MID", "A.LYR", "A.CUR", "B.MP3", "B.JSON",
                         "C.WEBM", "D.XSK", "E.KAR", "notes.txt"):
            (nested / filename).write_bytes(b"fixture")
        events = []
        result = _files(self.root, None, progress=lambda info, message: events.append(info))
        self.assertEqual(len(result), 6)
        self.assertEqual(events[0]["phase"], "inventory")
        self.assertEqual(events[0]["scanned"], 0)
        self.assertIsNone(events[0]["total"])
        self.assertEqual(events[-1]["scanned"], 6)
        self.assertEqual(events[-1]["formats"],
                         {"XMID": 1, "MID": 1, "MP3": 1, "WEBM": 1, "XSK": 1, "KAR": 1})
        self.assertEqual([rel for rel, _ in result],
                         sorted((rel for rel, _ in result), key=str.casefold))

    def test_inventory_error_does_not_replace_old_catalog(self):
        from unittest.mock import patch
        from karaoke import shared_catalog_builder as builder
        build(self.root)
        old = self.root / "DB" / "songs.sqlite3"
        before = old.read_bytes()
        def unavailable(*args, **kwargs):
            kwargs["onerror"](PermissionError("Drive folder unavailable"))
            yield from ()
        with patch.object(builder.os, "walk", side_effect=unavailable):
            with self.assertRaisesRegex(PermissionError, "Drive folder unavailable"):
                build(self.root)
        self.assertEqual(old.read_bytes(), before)

    def test_inventory_and_verification_progress_have_distinct_phases(self):
        events = []
        result = build(self.root, progress=lambda info, message: events.append(info))
        self.assertEqual(result["accepted"], 1)
        self.assertEqual(events[0]["phase"], "inventory")
        checks = [e for e in events if e.get("phase") == "verify"]
        self.assertEqual(checks[0]["scanned"], 0)
        self.assertEqual(checks[-1]["scanned"], 1)
        self.assertEqual(checks[-1]["total"], 1)
        self.assertGreater(checks[-1]["rate"], 0)
        self.assertEqual(checks[-1]["eta_seconds"], 0)

    def test_xmid_catalog_reads_package_only_once_with_same_identity(self):
        from unittest.mock import patch
        from karaoke.shared_catalog_builder import _record
        from karaoke.xmid_reader import read_xmid, read_xmid_with_checksum
        file = self.songs / "10001.xmid"
        expected = hashlib.md5(file.read_bytes()).hexdigest()
        old_midi, old_doc = read_xmid(file)
        midi, doc, checksum = read_xmid_with_checksum(file)
        self.assertEqual((midi, doc, checksum), (old_midi, old_doc, expected))
        opened = []
        original_open = Path.open

        def counted_open(path, *args, **kwargs):
            if path == file:
                opened.append(path)
            return original_open(path, *args, **kwargs)

        with patch.object(Path, "open", counted_open):
            row = _record("MIDI/XMID/1/10001.xmid", file, {}, fingerprint=False)
        self.assertEqual(len(opened), 1)
        self.assertEqual(row["webSongId"], "browser/xmid/" + expected)
        self.assertEqual(row["xmid"]["md5Checksum"], expected)
        self.assertEqual(row["title"], "เพลงทดสอบ")

        corrupt = bytearray(file.read_bytes())
        corrupt[-1] ^= 1
        file.write_bytes(corrupt)
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            read_xmid_with_checksum(file)

    def test_timed_wav_portable_identity_and_incremental_lyrics(self):
        import wave
        import hashlib
        from karaoke.shared_catalog_builder import _pc_id
        audio = self.songs / "20001.wav"
        with wave.open(str(audio), "wb") as wav:
            wav.setparams((1, 2, 8000, 0, "NONE", "not compressed"))
            wav.writeframes(b"\\x00\\x01" * 800)
        lyrics = audio.with_suffix(".json")
        doc = {"schemaVersion": 1, "songCode": "20001", "title": "เพลงเสียง",
               "artist": "ศิลปิน", "lines": [{"startTime": 0, "text": "คำเดิม"}]}
        lyrics.write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
        cache = Path(self.tmp.name) / "audio-cache"
        first = build(self.root, cache_dir=cache)
        self.assertEqual(first["accepted"], 2)
        self.assertTrue(build(self.root, cache_dir=cache)["unchanged"])
        dbfile = self.root / "DB/songs.sqlite3"
        expected = "browser/" + hashlib.md5(audio.read_bytes()).hexdigest()
        with closing(sqlite3.connect(dbfile)) as db:
            ident, kind, midi_size, midi_hash, payload = db.execute(
                "SELECT id,kind,midi_size,midi_md5,payload FROM songs WHERE source_format='WAV'").fetchone()
        self.assertEqual((ident, kind, midi_size, midi_hash), (_pc_id(expected), "AUDIO", None, None))
        row = json.loads(payload)
        self.assertEqual(row["webSongId"], expected)
        self.assertEqual(row["audio"]["path"], "SONGS/MIDI/XMID/1/20001.wav")
        self.assertTrue(row["pendingDriveLink"])
        doc["lines"][0]["text"] = "คำใหม่"
        lyrics.write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
        second = build(self.root, cache_dir=cache)
        self.assertEqual(second["changed"], 1)
        self.assertNotEqual(second["generation"], first["generation"])
        with closing(sqlite3.connect(dbfile)) as db:
            self.assertEqual(db.execute("SELECT id,first_lyric FROM songs WHERE source_format='WAV'").fetchone(),
                             (ident, "คำใหม่"))
        original = dbfile.read_bytes()
        lyrics.unlink()
        with self.assertRaisesRegex(ValueError, "Lyrics JSON"):
            build(self.root, cache_dir=cache)
        self.assertEqual(dbfile.read_bytes(), original)

    def test_webm_timed_sidecar_shared_schema_and_native_video_classification(self):
        from karaoke.library import VIDEO_EXT
        from karaoke.ingest import Inspector
        from karaoke.shared_drive_sync import FORMATS, _flat_relative
        from karaoke.shared_catalog_builder import _pc_id
        import hashlib
        video = self.songs / "20003.webm"
        # Synthetic EBML header fixture; verifies indexing, not codec playback.
        video.write_bytes(bytes.fromhex("1a45dfa387428284") + b"webm")
        video.with_suffix(".json").write_text(json.dumps({
            "schemaVersion": 1, "songCode": "20003", "title": "Video",
            "artist": "Artist", "lines": [{"startTime": 0, "text": "Test"}]}),
            encoding="utf-8")
        self.assertIn(".webm", VIDEO_EXT)
        self.assertEqual(Inspector().inspect(video)[0]["kind"], "VIDEO")
        self.assertIn(".midi", FORMATS["SONGS"])
        self.assertEqual(_flat_relative(Path("20004.midi"), "SONGS"),
                         Path("MIDI/MID/SONG/2/20004.midi"))
        result = build(self.root)
        self.assertEqual(result["accepted"], 2)
        with closing(sqlite3.connect(self.root / "DB/songs.sqlite3")) as db:
            ident, kind, payload = db.execute(
                "SELECT id,kind,payload FROM songs WHERE source_format='WEBM'").fetchone()
            self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
        row = json.loads(payload)
        self.assertEqual(kind, "VIDEO")
        self.assertEqual(ident, _pc_id("browser/" + hashlib.md5(video.read_bytes()).hexdigest()))
        self.assertEqual(row["video"], row["audio"])
        self.assertTrue(row["lyrics"]["path"].endswith("20003.json"))
        before = (self.root / "DB/songs.sqlite3").read_bytes()
        video.write_bytes(bytes.fromhex("1a45dfa3") + b"matroska")
        with self.assertRaisesRegex(ValueError, "ส่วนหัวไฟล์"):
            build(self.root)
        self.assertEqual((self.root / "DB/songs.sqlite3").read_bytes(), before)

    def test_media_extension_is_not_sufficient_and_old_db_is_preserved(self):
        build(self.root)
        database = self.root / "DB/songs.sqlite3"
        previous = database.read_bytes()
        audio = self.songs / "30001.mp3"
        audio.write_bytes(b"not a media file")
        audio.with_suffix(".json").write_text(json.dumps({
            "schemaVersion": 1, "songCode": "30001", "lines": [{"startTime": 0, "text": "test"}]}),
            encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "ส่วนหัวไฟล์"):
            build(self.root)
        self.assertEqual(database.read_bytes(), previous)

    def test_native_ncn_and_instrumental_midi_portable_records(self):
        events = bytes.fromhex("00 90 3c 40 60 80 3c 00 00 ff 2f 00")
        midi = self.midi[:14] + b"MTrk" + struct.pack(">I", len(events)) + events
        native = self.root / "SONGS/MIDI/NCN"
        for part in ("SONG", "LYR", "CUR"):
            (native / part / "4").mkdir(parents=True)
        mid = native / "SONG/4/40001.mid"
        lyr = native / "LYR/4/40001.lyr"
        cur = native / "CUR/4/40001.cur"
        mid.write_bytes(midi)
        lyr.write_bytes("เพลงไทย\nศิลปิน\nC\n.\nกิข\n".encode("cp874"))
        cur.write_bytes(struct.pack("<4H", 0, 0, 12, 24))
        bare = self.songs / "40002.midi"
        bare.write_bytes(midi[:13] + bytes([97]) + midi[14:])
        cache = Path(self.tmp.name) / "native-cache"
        first = build(self.root, cache_dir=cache, deduplicate=False)
        self.assertEqual(first["accepted"], 3)
        dbfile = self.root / "DB/songs.sqlite3"
        with closing(sqlite3.connect(dbfile)) as db:
            ncn = json.loads(db.execute("SELECT payload FROM songs WHERE source_format='NCN'").fetchone()[0])
            smf = json.loads(db.execute("SELECT payload FROM songs WHERE source_format='SMF'").fetchone()[0])
        self.assertEqual(ncn["title"], "เพลงไทย")
        self.assertEqual(ncn["firstLyric"], "กิข")
        self.assertEqual(ncn["ncnSource"]["lyr"]["path"], "SONGS/MIDI/NCN/LYR/4/40001.lyr")
        self.assertEqual(ncn["ncnSource"]["cur"]["md5Checksum"], hashlib.md5(cur.read_bytes()).hexdigest())
        self.assertEqual(ncn["webSongId"], "browser/midi/" + hashlib.md5(midi).hexdigest())
        self.assertEqual(smf["lyricsMode"], "instrumental")
        again = build(self.root, cache_dir=cache, deduplicate=False)
        self.assertTrue(again["unchanged"])
        cur.write_bytes(struct.pack("<4H", 0, 1, 12, 24))
        changed = build(self.root, cache_dir=cache, deduplicate=False)
        self.assertEqual(changed["changed"], 1)
        self.assertNotEqual(changed["generation"], first["generation"])
        previous = dbfile.read_bytes()
        cur.write_bytes(struct.pack("<2H", 0, 0))
        with self.assertRaises(ValueError):
            build(self.root, cache_dir=cache, deduplicate=False)
        self.assertEqual(dbfile.read_bytes(), previous)
        cur.unlink()
        with self.assertRaisesRegex(ValueError, "LYR/CUR"):
            build(self.root, cache_dir=cache, deduplicate=False)
        self.assertEqual(dbfile.read_bytes(), previous)

    def test_midi_json_pair_detects_lyrics_only_change(self):
        events = bytes.fromhex("00 90 3c 40 60 80 3c 00 00 ff 2f 00")
        midi = self.midi[:14] + b"MTrk" + struct.pack(">I", len(events)) + events
        source = self.songs / "30001.mid"
        source.write_bytes(midi)
        companion = source.with_suffix(".json")
        doc = {"schemaVersion": 1, "songCode": "30001",
               "title": "เพลงคู่", "artist": "ศิลปิน",
               "lines": [{"startTime": 0, "endTime": 1, "text": "คำเดิม"}]}
        companion.write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
        cache = Path(self.tmp.name) / "pair-cache"
        first = build(self.root, cache_dir=cache, deduplicate=False)
        self.assertEqual(first["accepted"], 2)
        again = build(self.root, cache_dir=cache, deduplicate=False)
        self.assertTrue(again["unchanged"])
        dbfile = self.root / "DB/songs.sqlite3"
        def record():
            with closing(sqlite3.connect(dbfile)) as db:
                return json.loads(db.execute("SELECT payload FROM songs WHERE source_format='SMF'").fetchone()[0])
        before = record()
        self.assertEqual(before["webSongId"], "browser/midi/" + hashlib.md5(midi).hexdigest())
        self.assertEqual(before["lyrics"]["md5Checksum"], hashlib.md5(companion.read_bytes()).hexdigest())
        doc["lines"][0]["text"] = "คำใหม่"
        companion.write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
        changed = build(self.root, cache_dir=cache, deduplicate=False)
        self.assertEqual(changed["changed"], 1)
        self.assertNotEqual(changed["generation"], first["generation"])
        after = record()
        self.assertEqual(after["webSongId"], before["webSongId"])
        self.assertEqual(after["firstLyric"], "คำใหม่")
        self.assertNotEqual(after["lyrics"]["md5Checksum"], before["lyrics"]["md5Checksum"])
        self.assertEqual(source.read_bytes(), midi)
        previous = dbfile.read_bytes()
        companion.write_text("{}", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "schemaVersion"):
            build(self.root, cache_dir=cache, deduplicate=False)
        self.assertEqual(dbfile.read_bytes(), previous)

    def test_kar_original_file_roundtrip_and_duplicate_identity(self):
        from karaoke.shared_catalog_builder import _pc_id
        def meta(text):
            value = text.encode("ascii")
            return bytes((0, 0xff, 1, len(value))) + value
        events = (meta("@KMIDI KARAOKE FILE") + meta("@TOriginal title") +
                  meta("@TOriginal artist") + meta("/Hello") +
                  bytes.fromhex("00 90 3c 40 60 80 3c 00 00 ff 2f 00"))
        raw = self.midi[:14] + b"MTrk" + struct.pack(">I", len(events)) + events
        kar = self.songs / "20001.kar"
        kar.write_bytes(raw)
        (self.songs / "20002.kar").write_bytes(raw)
        cache = Path(self.tmp.name) / "kar-cache"
        first = build(self.root, cache_dir=cache, deduplicate=False)
        self.assertEqual((first["accepted"], first["duplicates"]), (2, 1))
        digest = hashlib.md5(raw).hexdigest()
        expected = "browser/midi/" + digest
        with closing(sqlite3.connect(self.root / "DB/songs.sqlite3")) as db:
            ident, web_id, title, artist, lyric, payload = db.execute(
                "SELECT id,web_song_id,title,artist,first_lyric,payload FROM songs WHERE source_format='KAR'").fetchone()
        self.assertEqual((ident, web_id, title, artist, lyric),
                         (_pc_id(expected), expected, "Original title", "Original artist", "Hello"))
        row = json.loads(payload)
        self.assertEqual(row["midi"]["md5Checksum"], digest)
        self.assertEqual(row["midi"]["path"], "SONGS/MIDI/XMID/1/20001.kar")
        self.assertTrue(row["pendingDriveLink"])
        self.assertEqual(kar.read_bytes(), raw)
        again = build(self.root, cache_dir=cache, deduplicate=False)
        self.assertTrue(again["unchanged"])
        self.assertEqual(again["generation"], first["generation"])

    def test_kar_without_lyrics_does_not_replace_existing_catalog(self):
        build(self.root)
        db = self.root / "DB/songs.sqlite3"
        original = db.read_bytes()
        (self.songs / "20001.kar").write_bytes(self.midi)
        with self.assertRaisesRegex(ValueError, "KAR"):
            build(self.root)
        self.assertEqual(db.read_bytes(), original)

    def test_metadata_and_identity_match_portable_schema(self):
        from karaoke.shared_catalog_builder import _pc_id
        # 100 BPM, G major, end of track.
        events = bytes.fromhex("00 ff 51 03 09 27 c0 00 ff 59 02 01 00 00 ff 2f 00")
        midi = self.midi[:14] + b"MTrk" + struct.pack(">I", len(events)) + events
        packed = _xsk("10003", "เพลงทดสอบข้อมูล", "ศิลปิน", midi)
        # XSK provides its lyric in JSON; metadata extraction is independent of dedup.
        (self.songs / "10001.xmid").unlink()
        path = self.songs / "10003.xsk"
        path.write_bytes(packed)
        cache = Path(self.tmp.name) / "cache"
        build(self.root, cache_dir=cache, deduplicate=False)
        expected = "browser/xsk/" + hashlib.md5(packed).hexdigest()
        with closing(sqlite3.connect(self.root / "DB/songs.sqlite3")) as db:
            row = db.execute("SELECT id,web_song_id,first_lyric,key_signature,bpm,search,payload FROM songs").fetchone()
            self.assertEqual(row[:4], (_pc_id(expected), expected, "ทดสอบ", "G"))
            self.assertAlmostEqual(float(row[4]), 100)
            self.assertIn("ทดสอบ", row[5])
            payload = json.loads(row[6])
            self.assertEqual(payload["firstLyric"], row[2])
            self.assertEqual(payload["keySignature"], row[3])
            self.assertEqual(payload["bpm"], row[4])
            self.assertNotIn("blob", payload)
        build(self.root, cache_dir=cache, deduplicate=True)
        with closing(sqlite3.connect(self.root / "DB/songs.sqlite3")) as db:
            self.assertEqual(db.execute("SELECT web_song_id FROM songs").fetchone()[0], expected)
        self.assertTrue(list((self.root / "BACKUP").glob("*.sqlite3.bak")))
        self.assertFalse(list((self.root / "DB").glob("*.bak")))

    def test_local_only_portable_snapshot_without_drive(self):
        from karaoke.local_master import activate
        home = Path(self.tmp.name) / "Installed"
        home.mkdir()
        source = self.root / "SONGS"
        result = build(home, source_songs=source, local_only=True, deduplicate=False)
        self.assertEqual(result["accepted"], 1)
        self.assertEqual(result["pending_drive_ids"], 1)
        self.assertFalse((home / "SONGS").exists())
        self.assertFalse((self.root / "DB/songs.sqlite3").exists())
        settings = {"pending_online_master": {"root": str(home), "generation": result["generation"],
                    "source_songs": str(source), "local_only": True}}
        master = activate(home, home / "data", settings, installed=True)
        self.assertEqual(master, home / "DB/songs.sqlite3")
        self.assertNotIn("shared_drive_root", settings)
        library = SharedSongLibrary(home, settings, database=master)
        self.assertEqual(library.count(), 1)
        self.assertTrue(Path(library.get(library.search("10001")[0]["id"])["path"]).samefile(self.songs / "10001.xmid"))
        self.assertTrue(library.path.samefile(master))

    def test_local_only_repeat_activation_does_not_rewrite_master(self):
        from karaoke.local_master import activate
        home = Path(self.tmp.name) / "Installed"
        home.mkdir()
        source = self.root / "SONGS"
        def stage():
            result = build(home, source_songs=source, local_only=True, deduplicate=False)
            settings["pending_online_master"] = {
                "root": str(home), "generation": result["generation"],
                "source_songs": str(source), "local_only": True}
            return result
        settings = {}
        first = stage()
        master = activate(home, home / "data", settings, installed=True)
        before = (hashlib.sha256(master.read_bytes()).hexdigest(), master.stat().st_mtime_ns)
        repeat = stage()
        self.assertTrue(repeat["unchanged"])
        self.assertEqual(repeat["generation"], first["generation"])
        self.assertEqual(activate(home, home / "data", settings, installed=True), master)
        self.assertEqual((hashlib.sha256(master.read_bytes()).hexdigest(),
                          master.stat().st_mtime_ns), before)
        self.assertEqual(list(master.parent.glob("*.sqlite3.bak")), [])
        self.assertNotIn("pending_online_master", settings)
        self.assertEqual(settings["shared_source_songs"], str(source))
        # Generation alone is not enough: preserve the different original as
        # a backup if the confirmed rebuild must replace it.
        with closing(sqlite3.connect(master)) as db:
            db.execute("UPDATE songs SET favorite=1")
            db.commit()
        stage()
        activate(home, home / "data", settings, installed=True)
        backups = list(master.parent.glob("*.sqlite3.bak"))
        self.assertEqual(len(backups), 1)
        with closing(sqlite3.connect(backups[0])) as db:
            self.assertEqual(db.execute("SELECT favorite FROM songs").fetchone()[0], 1)

    def test_export_portable_after_copy_without_rebuilding(self):
        from karaoke.local_master import activate, export_portable
        import shutil
        home = Path(self.tmp.name) / "Installed"
        home.mkdir()
        result = build(home, source_songs=self.root / "SONGS", local_only=True, deduplicate=False)
        settings = {"pending_online_master": {"root": str(home), "generation": result["generation"],
                    "source_songs": str(self.root / "SONGS"), "local_only": True}}
        source = activate(home, home / "data", settings, installed=True)
        before = source.read_bytes()
        destination = Path(self.tmp.name) / "User chosen cloud name"
        destination.mkdir()
        shutil.copytree(self.root / "SONGS", destination / "SONGS")
        (destination / "SOUNDFONT").mkdir()
        exported = export_portable(home, destination)
        self.assertEqual(exported, destination / "DB/songs.sqlite3")
        self.assertEqual(source.read_bytes(), before)
        self.assertEqual(SharedSongLibrary(destination, {}).count(), 1)
        unchanged = []
        stamp = exported.stat().st_mtime_ns
        self.assertEqual(export_portable(home, destination, on_unchanged=lambda: unchanged.append(True)), exported)
        self.assertEqual(unchanged, [True])
        self.assertEqual(exported.stat().st_mtime_ns, stamp)
        self.assertEqual(list(exported.parent.glob("*.bak")), [])
        old = exported.read_bytes()
        missing = destination / "SONGS/MIDI/XMID/1/10001.xmid"
        original = missing.read_bytes()
        missing.write_bytes(bytes([original[0] ^ 1]) + original[1:])
        with self.assertRaisesRegex(ValueError, "MD5"):
            export_portable(home, destination, overwrite=True)
        self.assertEqual(exported.read_bytes(), old)
        missing.write_bytes(original)
        missing.unlink()
        with self.assertRaises(ValueError):
            export_portable(home, destination, overwrite=True)
        self.assertEqual(exported.read_bytes(), old)
        shutil.copy2(self.songs / "10001.xmid", missing)
        stop = threading.Event()
        stop.set()
        with self.assertRaises(InterruptedError):
            export_portable(home, destination, overwrite=True, cancel=stop)
        self.assertEqual(exported.read_bytes(), old)
        # Same content is a no-op even with overwrite consent.
        export_portable(home, destination, overwrite=True)
        self.assertEqual(list(exported.parent.glob("*.bak")), [])
        # A changed valid cloud database still requires explicit consent.
        with closing(sqlite3.connect(exported)) as db:
            db.execute("UPDATE catalog_meta SET value='different-cloud-generation' WHERE key='generation'")
            db.commit()
        modified = exported.read_bytes()
        self.assertNotEqual(modified, old)
        with self.assertRaises(FileExistsError):
            export_portable(home, destination)
        self.assertEqual(exported.read_bytes(), modified)
        export_portable(home, destination, overwrite=True)
        self.assertEqual(len(list(exported.parent.glob("*.bak"))), 1)
        self.assertEqual(source.read_bytes(), before)

    def test_preview_and_publish_compatible_sqlite(self):
        before=build(self.root,publish=False)
        self.assertEqual(before["accepted"],1)
        self.assertFalse((self.root/"DB/songs.sqlite3").exists())
        result=build(self.root)
        self.assertEqual(result["accepted"],1)
        self.assertEqual(result["pending_drive_ids"],1)
        self.assertEqual(result["duplicates"],0)
        library=SharedSongLibrary(self.root,{})
        self.assertEqual(library.count(),1)
        row=library.search("10001")[0]
        self.assertEqual(row["title"],"เพลงทดสอบ")
        self.assertTrue(library.get(row["id"])["path"].endswith("10001.xmid"))
        with closing(sqlite3.connect(self.root/"DB/songs.sqlite3")) as db:
            self.assertEqual(db.execute("PRAGMA quick_check").fetchone()[0],"ok")
            self.assertEqual(db.execute(
                "SELECT value FROM catalog_meta WHERE key='pcSchema'").fetchone()[0],
                "shared-v1")
            payload=json.loads(db.execute("SELECT payload FROM songs").fetchone()[0])
        self.assertTrue(payload["pendingDriveLink"])
        self.assertFalse(payload["xmid"]["fileId"])
        self.assertFalse((self.root/"DB/songs.sqlite3-wal").exists())
        self.assertFalse((self.root/"DB/songs.sqlite3-shm").exists())

    def test_xmid_missing_artist_or_title_remains_searchable_and_cached(self):
        (self.songs/"10001.xmid").write_bytes(
            _xmid("10001","เพลงไม่มีศิลปิน","   ",self.midi))
        changed = bytearray(self.midi)
        changed[13] = 97
        (self.songs/"10002.xmid").write_bytes(
            _xmid("10002","","ศิลปินจริง",bytes(changed)))
        cache = Path(self.tmp.name) / "index-cache"
        preview = build(self.root, cache_dir=cache, publish=False)
        self.assertEqual(preview["accepted"], 2)
        result = build(self.root, cache_dir=cache)
        self.assertEqual(result["reused"], 2)
        with closing(sqlite3.connect(self.root/"DB/songs.sqlite3")) as db:
            rows = db.execute(
                "SELECT code,title,artist,playable,payload FROM songs ORDER BY code"
            ).fetchall()
            self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
        self.assertEqual(rows[0][:4], ("10001","เพลงไม่มีศิลปิน","ไม่ระบุศิลปิน",1))
        self.assertEqual(rows[1][:4], ("10002","10002","ศิลปินจริง",1))
        self.assertTrue(all(json.loads(row[4])["metadataComplete"] is False for row in rows))
        library = SharedSongLibrary(self.root,{})
        self.assertEqual(library.search("เพลงไม่มีศิลปิน")[0]["code"], "10001")
        self.assertEqual(library.search("10002")[0]["title"], "10002")

    def test_midi_dedup_and_distinct_xsk2(self):
        (self.songs/"10002.xmid").write_bytes(
            _xmid("10002","ซ้ำ","ศิลปินใหม่",self.midi))
        changed=bytearray(self.midi)
        changed[13]=97
        (self.songs/"10003.xsk").write_bytes(
            _xsk("10003","เพลง XSK","ศิลปิน XSK",bytes(changed)))
        stats=build(self.root)
        self.assertEqual(stats["scanned"],3)
        self.assertEqual(stats["accepted"],2)
        self.assertEqual(stats["duplicates"],1)
        lib=SharedSongLibrary(self.root,{})
        self.assertEqual({x["source_format"] for x in lib.search("")},
                         {"XMID","XSK"})

    def test_cancel_unchanged_old_database(self):
        old=self.root/"DB/songs.sqlite3"
        old.write_bytes(b"old-database-placeholder")
        stopped=threading.Event()
        stopped.set()
        with self.assertRaises(InterruptedError):
            build(self.root,cancel=stopped)
        self.assertEqual(old.read_bytes(),b"old-database-placeholder")

    def test_pc_preview_checksums_reused_by_package_preserving_build(self):
        from unittest.mock import patch
        from karaoke import shared_catalog_builder as builder
        home = Path(self.tmp.name) / "Installed"
        home.mkdir()
        cache = Path(self.tmp.name) / "pc-index-cache"
        source = self.root / "SONGS"
        preview = builder.build_pc(home, source, cache_dir=cache,
                                   publish=False, deduplicate=True)
        self.assertEqual(preview["accepted"], 1)
        self.assertEqual(preview["reused"], 0)
        # A new fast-cache file is empty; it must promote the full-check row
        # rather than opening the original XMID and hashing it again.
        with patch.object(builder, "_record", side_effect=AssertionError("unexpected rehash")):
            result = builder.build_pc(home, source, cache_dir=cache)
        self.assertEqual(result["accepted"], 1)
        self.assertEqual(result["reused"], 1)
        with closing(sqlite3.connect(result["database"])) as db:
            ident, payload = db.execute("SELECT web_song_id,payload FROM songs").fetchone()
            self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
        expected = hashlib.md5((self.songs / "10001.xmid").read_bytes()).hexdigest()
        self.assertEqual(ident, "browser/xmid/" + expected)
        self.assertEqual(json.loads(payload)["xmid"]["md5Checksum"], expected)
        # Promotion persists in the fast cache, even if the optional stronger
        # cache is no longer present.
        for path in cache.glob("shared-index-v2-*.sqlite3"):
            path.unlink()
        with patch.object(builder, "_record", side_effect=AssertionError("unexpected rehash")):
            again = builder.build_pc(home, source, cache_dir=cache)
        self.assertEqual(again["reused"], 1)
        self.assertTrue(again["unchanged"])
        # Changed bytes or explicit full verification must never use the shortcut.
        (self.songs / "10001.xmid").write_bytes(_xmid("10001", "Changed", "Artist", self.midi))
        changed = builder.build_pc(home, source, cache_dir=cache)
        self.assertEqual(changed["reused"], 0)
        self.assertEqual(changed["changed"], 1)
        verified = builder.build_pc(home, source, cache_dir=cache, full_verify=True)
        self.assertEqual(verified["reused"], 0)

    def test_warm_package_cache_checks_source_stamp_once(self):
        from unittest.mock import patch
        from karaoke import shared_catalog_builder as builder
        source = self.root / "SONGS"
        cache = Path(self.tmp.name) / "warm-cache"
        song = self.songs / "10001.xmid"
        files = [("MIDI/XMID/1/10001.xmid", song)]
        def rows(full=False):
            return list(builder._verified_rows(files, source, {}, cache, None, full, False))
        initial = rows()
        self.assertFalse(initial[0][2])
        with patch.object(builder, "_record_stamp", wraps=builder._record_stamp) as stamps, \
                patch.object(builder, "_record", side_effect=AssertionError("warm cache re-read source")):
            warm = rows()
        self.assertTrue(warm[0][2])
        self.assertEqual(stamps.call_count, 1)
        self.assertEqual(warm[0][1], initial[0][1])
        song.write_bytes(_xmid("10001", "Changed title", "Artist", self.midi))
        with patch.object(builder, "_record_stamp", wraps=builder._record_stamp) as stamps:
            changed = rows()
        self.assertFalse(changed[0][2])
        self.assertGreaterEqual(stamps.call_count, 2)
        self.assertEqual(changed[0][1]["title"], "Changed title")
        self.assertFalse(rows(full=True)[0][2])

    def test_fast_cache_reuses_verified_unchanged_files(self):
        cache = Path(self.tmp.name) / "index-cache"
        first = build(self.root, cache_dir=cache, publish=False)
        self.assertEqual(first["reused"], 0)
        second = build(self.root, cache_dir=cache)
        self.assertEqual(second["reused"], 1)
        full = build(self.root, cache_dir=cache, publish=False, full_verify=True)
        self.assertEqual(full["reused"], 0)
        (self.songs/"10001.xmid").write_bytes(
            _xmid("10001","เพลงใหม่ยาวกว่า","ศิลปิน",self.midi))
        changed = build(self.root, cache_dir=cache)
        self.assertEqual(changed["reused"], 0)
        self.assertEqual(SharedSongLibrary(self.root,{}).search("10001")[0]["title"],"เพลงใหม่ยาวกว่า")
        self.assertFalse((self.root/"DB/songs.sqlite3-wal").exists())

    def test_incremental_snapshot_noop_and_changed_rows(self):
        cache = Path(self.tmp.name) / "index-cache"
        first = build(self.root, cache_dir=cache)
        db = self.root / "DB/songs.sqlite3"
        before = db.read_bytes()
        stamp = db.stat().st_mtime_ns
        repeat = build(self.root, cache_dir=cache)
        self.assertTrue(repeat["unchanged"])
        self.assertEqual(repeat["generation"], first["generation"])
        self.assertEqual(repeat["reused"], 1)
        self.assertEqual(db.read_bytes(), before)
        self.assertEqual(db.stat().st_mtime_ns, stamp)
        self.assertEqual(list((self.root / "BACKUP").glob("*.bak")), [])
        second_midi = bytearray(self.midi)
        second_midi[13] = 97
        extra = self.songs / "10002.xmid"
        extra.write_bytes(_xmid("10002", "เพลงใหม่", "ศิลปิน", bytes(second_midi)))
        added = build(self.root, cache_dir=cache)
        self.assertEqual(added["accepted"], 2)
        self.assertEqual(added["reused"], 1)
        self.assertNotEqual(added["generation"], first["generation"])
        extra.unlink()
        removed = build(self.root, cache_dir=cache)
        self.assertEqual(removed["accepted"], 1)
        self.assertNotEqual(removed["generation"], added["generation"])
        self.assertEqual(SharedSongLibrary(self.root, {}).count(), 1)
        final = build(self.root, cache_dir=cache, full_verify=True)
        self.assertTrue(final["unchanged"])
        self.assertEqual(final["reused"], 0)
        self.assertEqual(final["generation"], removed["generation"])

    def test_paired_incremental_noop_preserves_both_snapshots(self):
        local = Path(self.tmp.name) / "Installed" / "DB" / "songs.sqlite3"
        cloud = self.root / "DB/songs.sqlite3"
        cache = Path(self.tmp.name) / "index-cache"
        first = build(self.root, local_database=local, cache_dir=cache)
        paths = (local, cloud)
        def fingerprint(path):
            return (hashlib.sha256(path.read_bytes()).hexdigest(), path.stat().st_mtime_ns)
        before = [fingerprint(path) for path in paths]
        repeat = build(self.root, local_database=local, cache_dir=cache)
        self.assertTrue(repeat["unchanged"])
        self.assertEqual(repeat["generation"], first["generation"])
        self.assertEqual([fingerprint(path) for path in paths], before)
        for directory in (local.parent.parent / "BACKUP", self.root / "BACKUP"):
            self.assertEqual(list(directory.glob("*.bak")), [])
        # A deleted local snapshot must be recreated, not skipped.
        local.unlink()
        repaired = build(self.root, local_database=local, cache_dir=cache)
        self.assertFalse(repaired.get("unchanged", False))
        self.assertTrue(local.is_file())
        # Changed song content must still update both destinations.
        (self.songs / "10001.xmid").write_bytes(
            _xmid("10001", "เพลงเปลี่ยน", "ศิลปิน", self.midi))
        changed = build(self.root, local_database=local, cache_dir=cache)
        self.assertNotEqual(changed["generation"], repaired["generation"])
        for path in paths:
            with closing(sqlite3.connect(path)) as db:
                self.assertEqual(db.execute("PRAGMA quick_check").fetchone()[0], "ok")
                self.assertEqual(db.execute("SELECT title FROM songs").fetchone()[0], "เพลงเปลี่ยน")
                self.assertEqual(db.execute("SELECT value FROM catalog_meta WHERE key='generation'").fetchone()[0],
                                 changed["generation"])

    def test_paired_incremental_detects_concurrent_local_change(self):
        local = Path(self.tmp.name) / "Installed" / "DB" / "songs.sqlite3"
        cloud = self.root / "DB/songs.sqlite3"
        build(self.root, local_database=local)
        before = cloud.read_bytes()
        edited = []
        def progress(*args):
            if not edited:
                with closing(sqlite3.connect(local)) as db:
                    db.execute("UPDATE songs SET favorite=1")
                    db.commit()
                edited.append(local.read_bytes())
        with self.assertRaisesRegex(ValueError, "เปลี่ยนระหว่าง"):
            build(self.root, local_database=local, progress=progress)
        self.assertTrue(edited)
        self.assertEqual(local.read_bytes(), edited[0])
        self.assertEqual(cloud.read_bytes(), before)

    def test_paired_incremental_rejects_live_sidecars_and_same_destination(self):
        local = Path(self.tmp.name) / "Installed" / "DB" / "songs.sqlite3"
        cloud = self.root / "DB/songs.sqlite3"
        build(self.root, local_database=local)
        before = (local.read_bytes(), cloud.read_bytes())
        # An interrupted/hot journal must not be ignored by immutable SQLite.
        sidecar = local.with_name(local.name + "-journal")
        sidecar.write_bytes(b"fixture")
        with self.assertRaisesRegex(ValueError, "กำลังใช้งาน"):
            build(self.root, local_database=local)
        self.assertEqual((local.read_bytes(), cloud.read_bytes()), before)
        self.assertEqual(sidecar.read_bytes(), b"fixture")
        with self.assertRaisesRegex(ValueError, "แยกจาก Drive"):
            build(self.root, local_database=cloud)

    def test_incremental_move_retains_previous_identity_and_rebinds_drive(self):
        from karaoke.shared_catalog_builder import _pc_id, _unique_moves
        cache = Path(self.tmp.name) / "index-cache"
        build(self.root, cache_dir=cache)
        db_path = self.root / "DB/songs.sqlite3"
        identity = "legacy/custom/song-10001"
        with closing(sqlite3.connect(db_path)) as db:
            payload = json.loads(db.execute("SELECT payload FROM songs").fetchone()[0])
            payload["webSongId"] = identity
            payload["xmid"]["fileId"] = "OldDriveFile123"
            payload["pendingDriveLink"] = False
            db.execute("UPDATE songs SET id=?,web_song_id=?,payload=?",
                       (_pc_id(identity), identity, json.dumps(payload)))
            db.commit()
        moved = self.root / "SONGS" / "ย้ายเพลง" / "new.xmid"
        moved.parent.mkdir()
        (self.songs / "10001.xmid").rename(moved)
        result = build(self.root, cache_dir=cache)
        self.assertEqual((result["added"], result["changed"], result["moved"],
                          result["removed"]), (0, 0, 1, 0))
        with closing(sqlite3.connect(db_path)) as db:
            ident, raw = db.execute("SELECT web_song_id,payload FROM songs").fetchone()
        self.assertEqual(ident, identity)
        row = json.loads(raw)
        self.assertEqual(row["xmid"]["path"], "SONGS/ย้ายเพลง/new.xmid")
        self.assertEqual(row["xmid"]["fileId"], "")
        self.assertTrue(row["pendingDriveLink"])
        self.assertTrue(build(self.root, cache_dir=cache)["unchanged"])
        self.assertEqual(_unique_moves({"old": ("hash", identity)},
                                      {"new": "hash", "copy": "hash"}), {})
        self.assertEqual(_unique_moves({"old": ("hash", identity), "copy": ("hash", "other")},
                                      {"new": "hash"}), {})

    def test_fast_cache_keeps_verified_work_on_cancel(self):
        cache = Path(self.tmp.name) / "index-cache"
        for n in range(10002, 10030):
            (self.songs/f"{n}.xmid").write_bytes(
                _xmid(str(n),"เพลง","ศิลปิน",self.midi))
        # Stop during a preview after a verified package has been saved.
        from unittest.mock import patch
        from karaoke import shared_catalog_builder as builder
        original = builder._record
        stop = threading.Event()
        def record(*args):
            row = original(*args)
            stop.set()
            return row
        with patch.object(builder,"_record",side_effect=record):
            with self.assertRaises(InterruptedError):
                build(self.root,cache_dir=cache,cancel=stop)
        self.assertFalse((self.root/"DB/songs.sqlite3").exists())
        result = build(self.root,cache_dir=cache)
        self.assertGreaterEqual(result["reused"],1)
        self.assertEqual(result["accepted"],1)

    def test_bad_xmid_does_not_publish(self):
        (self.songs/"10001.xmid").write_bytes(b"corrupt")
        with self.assertRaises(ValueError):
            build(self.root)
        self.assertFalse((self.root/"DB/songs.sqlite3").exists())

    def test_preserve_verified_drive_id_on_rebuild(self):
        build(self.root)
        db_path=self.root/"DB/songs.sqlite3"
        with closing(sqlite3.connect(db_path)) as db:
            source=db.execute("SELECT payload FROM songs").fetchone()[0]
            row=json.loads(source)
            row["xmid"]["fileId"]="verifiedDriveSongId123"
            row["pendingDriveLink"]=False
            db.execute("UPDATE songs SET payload=?",
                       (json.dumps(row,ensure_ascii=False),))
            db.commit()
        result=build(self.root)
        self.assertEqual(result["pending_drive_ids"],0)
        with closing(sqlite3.connect(db_path)) as db:
            record=json.loads(db.execute("SELECT payload FROM songs").fetchone()[0])
        self.assertEqual(record["xmid"]["fileId"],"verifiedDriveSongId123")
        self.assertEqual(len(list((self.root/"BACKUP").glob("*.bak"))),1)
        self.assertEqual(list((self.root/"CACHE").iterdir()),[])


if __name__ == "__main__":
    unittest.main()
