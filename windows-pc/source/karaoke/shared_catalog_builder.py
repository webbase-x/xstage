"""Rebuild the exact XStage Karaoke Online+PC SQLite snapshot from Drive for desktop.

The Google Drive *folder* is shared; this code never opens the Song Studio DB.
A local PC cannot infer Google Drive file IDs. Unlinked packages are marked
pendingDriveLink in payload; Online verifies the Drive path and MD5 on demand.
"""
from __future__ import annotations

import hashlib
import io
import json
import os
import re
import secrets
import shutil
import sqlite3
import struct
import threading
import time
import unicodedata
import zipfile
from contextlib import closing, ExitStack
from pathlib import Path

from .xmid_reader import read_xmid_with_checksum
from .midi_structure import parse_structure
from .inspection_errors import ReviewRequired

MAX_PACKAGES = 300000
MAX_SQLITE_BYTES = 192 * 1048576
MAX_XSK_BYTES = 152 * 1048576
MAX_XSK_MEDIA = 128 * 1048576
# Intersection of native PC and browser media containers. Other formats need
# a separate conversion/codec contract; never silently relabel them.
PORTABLE_AUDIO = {".mp3", ".m4a", ".wav", ".aac", ".flac", ".ogg", ".oga"}
PORTABLE_VIDEO = {".mp4", ".webm"}
PORTABLE_MEDIA = PORTABLE_AUDIO | PORTABLE_VIDEO
SCHEMA = """
CREATE TABLE catalog_meta (key TEXT PRIMARY KEY NOT NULL,value TEXT NOT NULL);
CREATE TABLE songs (
 id INTEGER PRIMARY KEY NOT NULL,ordinal INTEGER NOT NULL,
 web_song_id TEXT UNIQUE NOT NULL,path TEXT NOT NULL,kind TEXT NOT NULL,
 search TEXT NOT NULL,favorite INTEGER NOT NULL DEFAULT 0,
 playable INTEGER NOT NULL DEFAULT 1,format TEXT NOT NULL DEFAULT '',
 first_lyric TEXT NOT NULL DEFAULT '',rhythm TEXT NOT NULL DEFAULT '',
 key_signature TEXT NOT NULL DEFAULT '',bpm TEXT NOT NULL DEFAULT '',
 source_catalog TEXT NOT NULL DEFAULT '',user_edited INTEGER NOT NULL DEFAULT 0,
 duplicate_of INTEGER NOT NULL DEFAULT 0,duplicate_state TEXT NOT NULL DEFAULT '',
 duplicate_preferred INTEGER NOT NULL DEFAULT 0,
 code TEXT NOT NULL,title TEXT NOT NULL,artist TEXT NOT NULL,
 source_format TEXT NOT NULL,original_filename TEXT NOT NULL DEFAULT '',
 original_relative_path TEXT NOT NULL DEFAULT '',original_file_size INTEGER,
 source_code TEXT NOT NULL DEFAULT '',midi_size INTEGER,midi_md5 TEXT,
 payload TEXT NOT NULL
);
CREATE UNIQUE INDEX songs_midi_md5_uq ON songs(midi_md5)
 WHERE midi_md5 IS NOT NULL;
CREATE INDEX songs_midi_size_idx ON songs(midi_size)
 WHERE midi_size IS NOT NULL;
CREATE INDEX songs_source_code_idx ON songs(source_code);
CREATE INDEX songs_code_idx ON songs(code);
CREATE INDEX songs_title_idx ON songs(title);
CREATE INDEX songs_artist_idx ON songs(artist);
CREATE INDEX songs_code ON songs(code);
CREATE INDEX songs_title ON songs(title COLLATE NOCASE,id);
CREATE INDEX songs_duplicate ON songs(duplicate_of);
CREATE UNIQUE INDEX songs_portable_path ON songs(path COLLATE NOCASE);
CREATE TABLE removed_songs (web_song_id TEXT PRIMARY KEY NOT NULL);
"""
INSERT = """INSERT INTO songs (
 id,ordinal,web_song_id,path,kind,search,format,code,title,artist,
 source_format,original_filename,original_relative_path,original_file_size,
 source_code,midi_size,midi_md5,payload,first_lyric,rhythm,key_signature,bpm
) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"""


def _stop(cancel):
    if cancel is not None and cancel.is_set():
        raise InterruptedError("ยกเลิกการสร้างฐานใหม่แล้ว ฐานเดิมยังไม่เปลี่ยน")


def _hash(path):
    digest = hashlib.md5()
    with Path(path).open("rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _pc_id(ident):
    h = 14695981039346656037
    for byte in ident.encode("utf-8"):
        h = ((h ^ byte) * 1099511628211) & ((1 << 64) - 1)
    return (h & ((1 << 53) - 1)) or 1


def _root(value, *, local_only=False):
    root = Path(value).expanduser()
    if root.is_symlink() or not root.is_dir() or root.name in ("", ".", ".."):
        raise ValueError("กรุณาเลือกโฟลเดอร์หลักของคลังเพลงบน Google Drive for desktop")
    root = root.resolve(strict=True)
    for kind in (() if local_only else ("SONGS", "SOUNDFONT")):
        child = root / kind
        if not child.is_dir() or child.is_symlink():
            raise ValueError("ไม่มีโฟลเดอร์ " + kind + " ใน XStageKaraoke")
    for kind in (("DB",) if local_only else ("DB", "CACHE", "BACKUP")):
        child = root / kind
        if child.is_symlink() or (child.exists() and not child.is_dir()):
            raise ValueError("โฟลเดอร์ " + kind + " ไม่ปลอดภัย")
    return root


def _read_xsk(path):
    if path.stat().st_size > MAX_XSK_BYTES:
        raise ValueError("XSK ใหญ่เกินขอบเขต")
    with path.open("rb") as stream:
        magic = stream.read(4)
        if magic != b"XSK2":
            raise ValueError("รองรับเฉพาะ XSK2 ที่ไม่เข้ารหัส")
        packed = stream.read(MAX_XSK_BYTES - len(magic) + 1)
    if len(packed) + len(magic) > MAX_XSK_BYTES:
        raise ValueError("XSK ใหญ่เกินขอบเขต")
    # Hash the exact bytes that are validated below, without reopening Drive media.
    digest = hashlib.md5(magic)
    digest.update(packed)
    with zipfile.ZipFile(io.BytesIO(packed)) as z:
        entries = z.infolist()
        if len(entries) != 2 or len({x.filename for x in entries}) != 2:
            raise ValueError("XSK ต้องมี MIDI และ JSON อย่างละ 1 ไฟล์")
        for item in entries:
            if (item.flag_bits & 1 or item.compress_type not in
                (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED) or
                item.file_size > MAX_XSK_MEDIA or
                not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,149}", item.filename)):
                raise ValueError("XSK มีไฟล์ภายในที่ไม่ปลอดภัย")
        metadata = [x for x in entries if x.filename.lower().endswith(".json")]
        if len(metadata) != 1 or metadata[0].file_size > 8 * 1048576:
            raise ValueError("XSK ไม่มี Lyrics JSON")
        doc = json.loads(z.read(metadata[0]).decode("utf-8"))
        info = doc.get("audio") or {}
        midi = [x for x in entries if x.filename == info.get("file")]
        if (len(midi) != 1 or not re.search(r"\.(mid|midi|kar)$", midi[0].filename, re.I)
            or doc.get("format") != "XSK" or doc.get("formatVersion") != 2
            or doc.get("schemaVersion") != 2 or
            not isinstance(doc.get("lines"), list) or not doc["lines"]):
            raise ValueError("XSK ไม่มี MIDI/metadata ที่ตรงกัน")
        raw = z.read(midi[0])
        if (len(raw) != info.get("size") or
            hashlib.sha256(raw).hexdigest() != str(info.get("sha256", "")).lower()
            or raw[:4] not in (b"MThd", b"NCN1")):
            raise ValueError("XSK MIDI ไม่ผ่านการตรวจ SHA-256")
        return raw, {"code": doc.get("songCode"), "title": doc.get("title"),
                     "artist": doc.get("artist"), "lines": doc.get("lines"),
                      "rhythm": doc.get("rhythm"), "keySignature": doc.get("keySignature"),
                      "bpm": doc.get("bpm")}, digest.hexdigest()


def _old_refs(path):
    refs = {}
    if not path.is_file():
        return refs
    try:
        with closing(sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
            for (payload,) in db.execute("SELECT payload FROM songs"):
                row = json.loads(payload)
                assets = [row.get(key) for key in ("xmid", "xsk", "midi", "audio", "video", "lyrics", "originalVideo")]
                native = row.get("ncnSource")
                if isinstance(native, dict):
                    assets.extend(native.get(key) for key in ("midi", "lyr", "cur"))
                for media in assets:
                    media = media if isinstance(media, dict) else {}
                    if media.get("fileId") and media.get("path") and media.get("md5Checksum"):
                        refs[(str(media["path"]).casefold(),
                              str(media["md5Checksum"]).lower())] = str(media["fileId"])
    except (sqlite3.Error, ValueError, TypeError, UnicodeError):
        # Old schemas may be incompatible; rebuild without reading them.
        return {}
    return refs


def _old_ids(path):
    if not path.is_file():
        return {}
    try:
        with closing(sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
            return {str(rel).casefold(): ident for rel, ident in db.execute(
                "SELECT original_relative_path,web_song_id FROM songs")
                if isinstance(ident, str) and re.fullmatch(r"[A-Za-z0-9_./:-]{1,240}", ident)}
    except (sqlite3.Error, ValueError):
        return {}


def _old_assets(path):
    """Read previous package identities without trusting old cloud file IDs."""
    if not path.is_file():
        return {}
    try:
        with closing(sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
            result = {}
            for rel, ident, payload in db.execute(
                    "SELECT original_relative_path,web_song_id,payload FROM songs"):
                row = json.loads(payload)
                media = row.get("xmid") or row.get("xsk") or (
                    row.get("midi") if row.get("sourceFormat") in ("KAR", "SMF", "NCN") else row.get("audio"))
                if not isinstance(media, dict) or not isinstance(ident, str):
                    continue
                digest = str(media.get("md5Checksum", "")).lower()
                if re.fullmatch(r"[0-9a-f]{32}", digest) and re.fullmatch(r"[A-Za-z0-9_./:-]{1,240}", ident):
                    result[str(rel).casefold()] = (_row_digest(row), ident)
            return result
    except (sqlite3.Error, ValueError, TypeError, AttributeError, KeyError):
        return {}


def _unique_moves(previous, current):
    """Recognize only unambiguous one-to-one moves of identical packages."""
    from collections import Counter
    old_counts = Counter(digest for digest, _ in previous.values())
    new_counts = Counter(current.values())
    missing = {digest: (key, ident) for key, (digest, ident) in previous.items()
               if key not in current and old_counts[digest] == 1}
    return {key: missing[digest] for key, digest in current.items()
            if key not in previous and new_counts[digest] == 1 and digest in missing}


def _midi_companion(file, inspector=None):
    """Only an existing same-stem JSON is portable; never synthesize a file."""
    companion = file.with_suffix(".json")
    if inspector is not None:
        companion = inspector.sibling(companion)
    if companion.is_symlink():
        raise ValueError("Lyrics JSON เป็นลิงก์ที่ไม่ปลอดภัย: " + str(companion))
    if companion.exists() and not companion.is_file():
        raise ValueError("Lyrics JSON ไม่ใช่ไฟล์ปกติ: " + str(companion))
    return companion if companion.is_file() else None


def _midi_sources(file, inspector):
    """Select one timed JSON, an original NCN trio, or the embedded MIDI stream."""
    companion = _midi_companion(file, inspector)
    if companion is not None:
        return (companion,)
    lyr, cur = inspector.ncn_pair(file)
    for path in (lyr, cur):
        if path.is_symlink():
            raise ValueError("NCN มีไฟล์ประกอบเป็นลิงก์: " + str(path))
    present = (lyr.is_file(), cur.is_file())
    if any(present) and not all(present):
        raise ValueError("NCN ต้องมีทั้ง LYR/CUR: " + str(file))
    return (lyr, cur) if all(present) else ()


def _safe_source_relative(file, relative, companion):
    # Keep the lexical root for relative paths and link checks. Windows
    # resolve() expands 8.3 aliases (RUNNER~1), unlike absolute().
    lexical_root = file.absolute().parents[len(Path(relative).parts) - 1]
    root = lexical_root.resolve(strict=True)
    absolute = companion.absolute()
    try:
        parts = absolute.relative_to(lexical_root).parts
        if not absolute.resolve(strict=True).is_relative_to(root):
            raise ValueError("outside root")
    except (ValueError, OSError) as error:
        raise ValueError("ไฟล์ประกอบอยู่นอก SONGS: " + str(companion)) from error
    cursor = absolute
    while cursor != lexical_root:
        if cursor.is_symlink() or getattr(cursor, "is_junction", lambda: False)():
            raise ValueError("ไฟล์ประกอบเป็นลิงก์: " + str(companion))
        cursor = cursor.parent
    if any(not p or p in (".", "..") or ":" in p or chr(92) in p or chr(0) in p for p in parts):
        raise ValueError("พาธไฟล์ประกอบไม่ปลอดภัย")
    return Path(*parts).as_posix()


def _files(root, cancel, source_songs=None, *, progress=None):
    songs = Path(source_songs).resolve(strict=True) if source_songs is not None else root / "SONGS"
    if not songs.is_dir():
        raise ValueError("ไม่พบโฟลเดอร์ต้นทางเพลง")
    files = []
    formats = {}
    directories = 0
    last_report = time.monotonic()
    def report():
        if progress:
            progress(dict(phase="inventory", scanned=len(files), total=None,
                          formats=dict(formats), directories=directories),
                     "กำลังนับไฟล์เพลงในทุกโฟลเดอร์")
    def failed_walk(error):
        # An inaccessible cloud directory is not proof its songs were deleted.
        # Never replace the catalog with a silently incomplete inventory.
        raise error
    report()
    for directory, folders, names in os.walk(songs, followlinks=False, onerror=failed_walk):
        _stop(cancel)
        directories += 1
        folders[:] = sorted(d for d in folders
                            if not (Path(directory) / d).is_symlink()
                            and not d.startswith("."))
        for name in sorted(names):
            _stop(cancel)
            file = Path(directory) / name
            ext = file.suffix.lower()
            if ext in ({".xmid", ".xsk", ".kar", ".mid", ".midi"} | PORTABLE_MEDIA) and not file.is_symlink():
                relative = file.relative_to(songs).as_posix()
                if any(c in (".", "..", "") or ":" in c or chr(92) in c or chr(0) in c for c in relative.split("/")):
                    raise ValueError("พาธเพลงไม่ปลอดภัย: " + relative)
                files.append((relative, file))
                formats[ext[1:].upper()] = formats.get(ext[1:].upper(), 0) + 1
                if len(files) > MAX_PACKAGES:
                    raise ValueError("มีไฟล์เกิน 300,000 รายการ")
            if progress and time.monotonic() - last_report >= 0.25:
                report()
                last_report = time.monotonic()
        if progress and time.monotonic() - last_report >= 0.25:
            report()
            last_report = time.monotonic()
    _stop(cancel)
    report()
    return sorted(files, key=lambda entry: entry[0].casefold())


def _catalog_metadata(doc, midi, *, parsed_song=None):
    """Only searchable text and musical metadata, never embedded media."""
    lines = doc.get("lines") or []
    lyric = " ".join(str(line.get("text") or "").strip()
                     for line in lines[:8] if isinstance(line, dict))[:512].strip()
    rhythm = str(doc.get("rhythm") or "").strip()[:80]
    key = str(doc.get("keySignature") or doc.get("key_signature") or "").strip()[:40]
    bpm = str(doc.get("bpm") or "").strip()[:32]
    try:
        song = parsed_song if parsed_song is not None else parse_structure(midi, legacy=True)
        if not lyric:
            lyric = " ".join(line.text for line in song.lyrics.lines[:8])[:512].strip()
        key = key or song.key_signature
        bpm = bpm or format(round(song.initial_bpm, 2), "g")
    except (ValueError, ReviewRequired, EOFError, struct.error):
        # Old packages may still be indexed; unknown metadata stays empty.
        pass
    return {"firstLyric": lyric, "rhythm": rhythm, "keySignature": key, "bpm": bpm}


def _kar_record(relative, file, old):
    """Index an original, self-contained Soft Karaoke file without converting it."""
    if not 14 <= file.stat().st_size <= MAX_XSK_MEDIA:
        raise ValueError("KAR มีขนาดไม่ถูกต้อง: " + relative)
    with file.open("rb") as stream:
        midi = stream.read(MAX_XSK_MEDIA + 1)
    if len(midi) > MAX_XSK_MEDIA:
        raise ValueError("KAR ใหญ่เกินขอบเขต: " + relative)
    song = parse_structure(midi, legacy=False)
    if not song.has_notes or not any(line.text.strip() for line in song.lyrics.lines):
        raise ValueError("KAR ไม่มีโน้ตหรือเนื้อร้องที่เล่นได้: " + relative)
    digest = hashlib.md5(midi).hexdigest()
    code = file.stem
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}", code):
        code = "KAR-" + digest[:16]
    media_path = "SONGS/" + relative
    file_id = old.get((media_path.casefold(), digest), "")
    title, artist = song.title.strip(), song.artist.strip()
    row = {
        "webSongId": "browser/midi/" + digest,
        "code": code, "sourceCode": code,
        "title": title or file.stem, "artist": artist or "ไม่ระบุศิลปิน",
        "metadataComplete": bool(title and artist),
        "sourceFormat": "KAR", "originalFilename": file.name,
        "originalRelativePath": relative, "originalFileSize": len(midi),
        "midiHash": digest, "midiSize": len(midi),
        "firstLyric": " ".join(line.text for line in song.lyrics.lines[:8])[:512].strip(),
        "rhythm": "", "keySignature": song.key_signature,
        "bpm": format(round(song.initial_bpm, 2), "g"),
        "midi": {"fileId": file_id, "md5Checksum": digest,
                 "size": len(midi), "path": media_path},
    }
    if not file_id:
        row["pendingDriveLink"] = True
    return row


def _midi_json_record(relative, file, old, companion=None):
    """Build the Online SMF record from the original MIDI and timed JSON pair."""
    import math
    from .lyrics import timed_json_lyrics, MAX_TIMED_JSON

    companion = companion if companion is not None else _midi_companion(file)
    if companion is None:
        raise ValueError("MIDI ไม่มี Lyrics JSON: " + relative)
    lyric_relative = _safe_source_relative(file, relative, companion)
    if not 14 <= file.stat().st_size <= MAX_XSK_MEDIA:
        raise ValueError("MIDI มีขนาดไม่ถูกต้อง: " + relative)
    with file.open("rb") as stream:
        midi = stream.read(MAX_XSK_MEDIA + 1)
    if len(midi) > MAX_XSK_MEDIA:
        raise ValueError("MIDI ใหญ่เกินขอบเขต: " + relative)
    song = parse_structure(midi, legacy=False)
    if not song.has_notes:
        raise ValueError("MIDI ไม่มีโน้ตที่เล่นได้: " + relative)
    with companion.open("rb") as stream:
        raw = stream.read(MAX_TIMED_JSON + 1)
    if not raw or len(raw) > MAX_TIMED_JSON:
        raise ValueError("Lyrics JSON ใหญ่เกินขอบเขต: " + relative)
    doc = json.loads(raw.decode("utf-8"))
    if not isinstance(doc, dict) or doc.get("schemaVersion") != 1:
        raise ValueError("Lyrics JSON ต้องใช้ schemaVersion 1 สำหรับ Online")
    timed_json_lyrics(doc)
    for line in doc["lines"]:
        end = line.get("endTime")
        if not line["text"].strip() or ("endTime" in line and (
                isinstance(end, bool) or not isinstance(end, (int, float)) or
                not math.isfinite(end) or end < line["startTime"])):
            raise ValueError("Lyrics JSON มีข้อความหรือ endTime ไม่ถูกต้อง")
    digest = hashlib.md5(midi).hexdigest()
    lyric_digest = hashlib.md5(raw).hexdigest()
    code = file.stem
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}", code):
        code = "MIDI-" + digest[:16]
    actual_code = str(doc.get("songCode") or code).strip()
    if not actual_code or len(actual_code) > 140 or any(
            ord(ch) < 32 or ch in "/\\" for ch in actual_code):
        raise ValueError("Lyrics JSON มีรหัสเพลงไม่ปลอดภัย")
    metadata = doc.get("metadata")
    metadata = metadata if isinstance(metadata, dict) else {}
    def clean(value, *, title=False):
        if not isinstance(value, str):
            return ""
        value = unicodedata.normalize("NFC", value).strip()[:200]
        if value.casefold() in ("x-stage karaoke", "x-stage song studio",
                "xstage karaoke", "xstage song studio", "unknown", "ไม่ทราบ",
                "ไม่ระบุ", "ไม่ระบุชื่อเพลง", "ไม่ระบุศิลปิน") or (title and value == code):
            return ""
        return value
    title = clean(doc.get("title"), title=True) or clean(metadata.get("title"), title=True)
    artist = clean(doc.get("artist")) or clean(metadata.get("artist"))
    def asset(path, checksum, size):
        return {"path": path, "size": size, "md5Checksum": checksum,
                "fileId": old.get((path.casefold(), checksum), "")}
    media = asset("SONGS/" + relative, digest, len(midi))
    lyric = asset("SONGS/" + lyric_relative,
                  lyric_digest, len(raw))
    row = {"webSongId": "browser/midi/" + digest, "code": code, "sourceCode": code,
           "title": title or "ไม่ระบุชื่อเพลง", "artist": artist or "ไม่ระบุศิลปิน",
           "metadataComplete": bool(title and artist), "sourceFormat": "SMF",
           "originalFilename": file.name, "originalRelativePath": relative,
           "originalFileSize": len(midi), "midiHash": digest, "midiSize": len(midi),
           "lyricsMode": "timed", **_catalog_metadata(doc, midi, parsed_song=song),
           "midi": media, "lyrics": lyric}
    if not media["fileId"] or not lyric["fileId"]:
        row["pendingDriveLink"] = True
    return row


def _raw_midi_record(relative, file, old, companions):
    from .legacy import ncn_body
    from .ncn_structure import validate_ncn
    from .lyrics import ncn_text_bytes
    if not 14 <= file.stat().st_size <= MAX_XSK_MEDIA:
        raise ValueError("MIDI มีขนาดไม่ถูกต้อง: " + relative)
    with file.open("rb") as stream:
        midi = stream.read(MAX_XSK_MEDIA + 1)
    if len(midi) > MAX_XSK_MEDIA:
        raise ValueError("MIDI ใหญ่เกินขอบเขต: " + relative)
    song = parse_structure(midi, legacy=False)
    if not song.has_notes:
        raise ValueError("MIDI ไม่มีโน้ตที่เล่นได้: " + relative)
    digest = hashlib.md5(midi).hexdigest()
    code = file.stem
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}", code):
        code = "MIDI-" + digest[:16]
    def asset(rel, raw, checksum=None):
        checksum = checksum or hashlib.md5(raw).hexdigest()
        path = "SONGS/" + rel
        return {"path": path, "size": len(raw), "md5Checksum": checksum,
                "fileId": old.get((path.casefold(), checksum), "")}
    media = asset(relative, midi, digest)
    title, artist = song.title.strip(), song.artist.strip()
    lyrics = song.lyrics
    native = None
    if companions:
        lyr, cur = companions
        lyr_rel = _safe_source_relative(file, relative, lyr)
        cur_rel = _safe_source_relative(file, relative, cur)
        with lyr.open("rb") as stream:
            raw = stream.read(1024 * 1024 + 1)
        with cur.open("rb") as stream:
            cues = stream.read(2 * 1024 * 1024 + 1)
        # The catalog only needs line text, not per-character paint objects.
        # validate_ncn already checks PPQ, cue completeness and song duration.
        lyrics = validate_ncn(raw, cues, song)
        body, _ = ncn_body(raw)
        values = struct.iter_unpack("<H", memoryview(cues)[:len(cues) - len(cues) % 2])
        if any(value[0] == 65535 and byte not in (10, 13)
               for byte, value in zip(body, values)):
            raise ValueError("NCN มีอักษรที่ไม่มีเวลา CUR: " + relative)
        if not lyrics.lines or lyrics.warnings:
            raise ValueError("NCN LYR/CUR ไม่สมบูรณ์: " + relative)
        headers = ncn_text_bytes(raw).splitlines()[:4]
        title = headers[0].decode("cp874").strip()
        artist = headers[1].decode("cp874").strip()
        native = {"midi": dict(media), "lyr": asset(lyr_rel, raw), "cur": asset(cur_rel, cues)}
    row = {"webSongId": "browser/midi/" + digest, "code": code, "sourceCode": code,
           "title": title or "ไม่ระบุชื่อเพลง", "artist": artist or "ไม่ระบุศิลปิน",
           "metadataComplete": bool(title and artist), "sourceFormat": "NCN" if native else "SMF",
           "originalFilename": file.name, "originalRelativePath": relative,
           "originalFileSize": len(midi), "midiHash": digest, "midiSize": len(midi),
           "lyricsMode": "native-ncn" if native else ("embedded" if lyrics.lines else "instrumental"),
           "firstLyric": " ".join(line.text for line in lyrics.lines[:8])[:512].strip(),
           "rhythm": "", "keySignature": song.key_signature,
           "bpm": format(round(song.initial_bpm, 2), "g"), "midi": media}
    if native:
        row["ncnSource"] = native
    if not media["fileId"] or (native and not all(part["fileId"] for part in native.values())):
        row["pendingDriveLink"] = True
    return row


def _media_sources(file, inspector):
    # Do not guess a distant companion or invent lyric timestamps. A paired
    # LRC would take precedence in native PC playback, so reconcile it first.
    companion = _midi_companion(file, inspector)
    lrc = inspector.sibling(file.with_suffix(".lrc"))
    if lrc.exists() or lrc.is_symlink():
        raise ValueError("ต้องกระทบยอด LRC กับ Lyrics JSON ก่อนสร้างฐานร่วม: " + str(file))
    if companion is None:
        raise ValueError("เพลงเสียง/วิดีโอไม่มี Lyrics JSON คู่ไฟล์: " + str(file))
    return (companion,)


def _media_record(relative, file, old, companion):
    """Index existing media+timed JSON without rewriting either original."""
    import math
    import wave
    from .ingest import Inspector
    from .lyrics import timed_json_lyrics, MAX_TIMED_JSON

    lyric_relative = _safe_source_relative(file, relative, companion)
    if not file.stat().st_size:
        raise ValueError("ไฟล์เสียง/วิดีโอว่าง: " + relative)
    # Reuse the native container inspection rather than accepting extensions
    # alone. Compressed codec playback is separately verified at runtime.
    Inspector().inspect(file)
    if file.suffix.lower() == ".wav":
        with wave.open(str(file), "rb") as wav:
            frames = wav.getnframes()
            block = wav.getnchannels() * wav.getsampwidth()
            while frames:
                count = min(frames, 65536)
                if len(wav.readframes(count)) != count * block:
                    raise ValueError("WAV ข้อมูลเสียงไม่ครบ: " + relative)
                frames -= count
    with companion.open("rb") as stream:
        raw = stream.read(MAX_TIMED_JSON + 1)
    if not raw or len(raw) > MAX_TIMED_JSON:
        raise ValueError("Lyrics JSON ใหญ่เกินขอบเขต: " + relative)
    doc = json.loads(raw.decode("utf-8"))
    if not isinstance(doc, dict) or doc.get("schemaVersion") != 1:
        raise ValueError("Lyrics JSON ต้องใช้ schemaVersion 1 สำหรับ Online")
    timed_json_lyrics(doc)
    for line in doc["lines"]:
        end = line.get("endTime")
        if not line["text"].strip() or ("endTime" in line and (
                isinstance(end, bool) or not isinstance(end, (int, float)) or
                not math.isfinite(end) or end < line["startTime"])):
            raise ValueError("Lyrics JSON มีข้อความหรือ endTime ไม่ถูกต้อง")
    digest = _hash(file)
    code = str(doc.get("songCode") or file.stem).strip()
    if not code or len(code) > 140 or any(ord(ch) < 32 or ch in "/\\\\" for ch in code):
        raise ValueError("Lyrics JSON มีรหัสเพลงไม่ปลอดภัย")
    meta = doc.get("metadata") if isinstance(doc.get("metadata"), dict) else {}
    def clean(value, *, title=False):
        if not isinstance(value, str):
            return ""
        value = unicodedata.normalize("NFC", value).strip()[:200]
        if value.casefold() in ("x-stage karaoke", "x-stage song studio",
                "xstage karaoke", "xstage song studio", "unknown", "ไม่ทราบ",
                "ไม่ระบุ", "ไม่ระบุชื่อเพลง", "ไม่ระบุศิลปิน") or (title and value == code):
            return ""
        return value
    title = clean(doc.get("title"), title=True) or clean(meta.get("title"), title=True)
    artist = clean(doc.get("artist")) or clean(meta.get("artist"))
    def asset(rel, checksum, size):
        media_path = "SONGS/" + rel
        return {"path": media_path, "size": size, "md5Checksum": checksum,
                "fileId": old.get((media_path.casefold(), checksum), "")}
    media = asset(relative, digest, file.stat().st_size)
    lyric = asset(lyric_relative, hashlib.md5(raw).hexdigest(), len(raw))
    row = {"webSongId": "browser/" + digest, "code": code, "sourceCode": code,
           "title": title or "ไม่ระบุชื่อเพลง", "artist": artist or "ไม่ระบุศิลปิน",
           "metadataComplete": bool(title and artist), "sourceFormat": file.suffix[1:].upper(),
           "originalFilename": file.name, "originalRelativePath": relative,
           "originalFileSize": media["size"], "midiSize": None, "lyricsMode": "timed",
           "firstLyric": " ".join(line["text"].strip() for line in doc["lines"][:8])[:512].strip(),
           "rhythm": str(doc.get("rhythm") or "").strip()[:80],
           "keySignature": str(doc.get("keySignature") or doc.get("key_signature") or "").strip()[:40],
           "bpm": str(doc.get("bpm") or "").strip()[:32],
           "audio": media, "lyrics": lyric}
    if file.suffix.lower() in PORTABLE_VIDEO:
        # Online uses the playable video as its primary audio stream too.
        row["video"] = dict(media)
    if not media["fileId"] or not lyric["fileId"]:
        row["pendingDriveLink"] = True
    return row


def _record(relative, file, old, *, fingerprint=True, companions=None):
    ext = file.suffix.lower()
    if ext in PORTABLE_MEDIA:
        if companions is None:
            from .ingest import Inspector
            companions = _media_sources(file, Inspector())
        return _media_record(relative, file, old, companions[0])
    if ext in (".mid", ".midi"):
        if companions is None:
            from .ingest import Inspector
            companions = _midi_sources(file, Inspector())
        if len(companions) == 1:
            return _midi_json_record(relative, file, old, companions[0])
        return _raw_midi_record(relative, file, old, companions)
    if ext == ".kar":
        return _kar_record(relative, file, old)
    if ext == ".xmid":
        midi, doc, packed_hash = read_xmid_with_checksum(file)
    else:
        midi, doc, packed_hash = _read_xsk(file)
    code = str(doc.get("code") or "").strip()
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}", code):
        raise ValueError("รหัสเพลงในแพ็กเกจไม่รองรับ: " + str(file))
    title = str(doc.get("title") or "").strip()
    artist = str(doc.get("artist") or "").strip()
    metadata_complete = bool(title and artist)
    if ext == ".xmid":
        # Missing descriptive metadata is not a corrupt MIDI package.
        title = title or file.stem
        artist = artist or "ไม่ระบุศิลปิน"
    elif not metadata_complete:
        raise ValueError("ไฟล์ไม่มีชื่อเพลงหรือศิลปิน: " + str(file))
    midi_hash = hashlib.md5(midi).hexdigest() if fingerprint else None
    kind = ext[1:]
    ident = "browser/" + kind + "/" + packed_hash
    media_path = "SONGS/" + relative
    file_id = old.get((media_path.casefold(), packed_hash), "")
    media = {"fileId": file_id, "md5Checksum": packed_hash,
             "size": file.stat().st_size, "path": media_path}
    record = {
        "webSongId": ident, "code": code, "sourceCode": code,
        "title": title, "artist": artist, "metadataComplete": metadata_complete,
        "sourceFormat": kind.upper(), "originalFilename": file.name,
        "originalRelativePath": relative, "originalFileSize": file.stat().st_size,
        "midiHash": midi_hash, "midiSize": len(midi),
        "lyricsMode": "timed" if doc.get("lines") else "unavailable",
        **_catalog_metadata(doc, midi),
        kind: media,
    }
    if not file_id:
        record["pendingDriveLink"] = True
    return record


def file_kind(row):
    fmt = str(row["sourceFormat"]).lower()
    if "." + fmt in PORTABLE_MEDIA:
        return "audio"
    return "midi" if fmt in ("kar", "smf", "ncn") else fmt


def _row_digest(row):
    primary = row[file_kind(row)]["md5Checksum"].lower()
    companions = []
    if isinstance(row.get("lyrics"), dict):
        companions.append(row["lyrics"])
    if isinstance(row.get("ncnSource"), dict):
        companions.extend(row["ncnSource"][key] for key in ("lyr", "cur"))
    if not companions:
        return primary
    hashes = [part["md5Checksum"].lower() for part in companions]
    if not all(re.fullmatch(r"[0-9a-f]{32}", value) for value in hashes):
        raise ValueError("Lyrics checksum invalid")
    return hashlib.md5(":".join([primary, *hashes]).encode("ascii")).hexdigest()


def _file_stamp(file):
    stat = file.stat()
    return json.dumps([stat.st_size, stat.st_mtime_ns, stat.st_ctime_ns,
                       stat.st_ino, stat.st_dev], separators=(",", ":"))


def _record_stamp(file, companions=()):
    primary = _file_stamp(file)
    if file.suffix.lower() in ({".mid", ".midi"} | PORTABLE_MEDIA):
        return json.dumps([primary, *[(str(path), _file_stamp(path)) for path in companions]])
    return primary


def _verified_rows(songs, root, references, cache_dir, cancel, full_verify, fingerprint=True, *, rejected=None):
    """Cache verified metadata locally, never in the synchronized catalog."""
    from .ingest import Inspector
    inspector = Inspector()
    def sources(file):
        if file.suffix.lower() in PORTABLE_MEDIA:
            return _media_sources(file, inspector)
        return _midi_sources(file, inspector) if file.suffix.lower() in (".mid", ".midi") else ()
    def record(relative, file, refs, companions):
        if file.suffix.lower() in ({".mid", ".midi"} | PORTABLE_MEDIA):
            return _record(relative, file, refs, companions=companions)
        return _record(relative, file, refs) if fingerprint else _record(relative, file, refs, fingerprint=False)
    def checked_record(relative, file, refs, companions, stamp):
        # Retry only stable malformed XMID packages. I/O failures, changed
        # files and cancellation remain fatal to protect the existing catalog.
        attempts = 3 if rejected is not None and file.suffix.casefold() == ".xmid" else 1
        for attempt in range(attempts):
            _stop(cancel)
            try:
                return record(relative, file, refs, companions)
            except ValueError as error:
                if rejected is None or file.suffix.casefold() != ".xmid":
                    raise ValueError(str(relative) + " · " + str(error)) from error
                if _record_stamp(file, companions) != stamp:
                    raise ValueError("ไฟล์เปลี่ยนระหว่างตรวจ: " + relative) from error
                _stop(cancel)
                if attempt + 1 == attempts:
                    rejected.append({"path": "SONGS/" + relative, "reason": str(error),
                                     "attempts": attempts})
                    return None
                if cancel is not None:
                    cancel.wait(0.05)
                else:
                    time.sleep(0.05)

    if cache_dir is None:
        for relative, file in songs:
            _stop(cancel)
            companions = sources(file)
            stamp = _record_stamp(file, companions)
            row = checked_record(relative, file, references, companions, stamp)
            if _record_stamp(file, companions) != stamp:
                raise ValueError("ไฟล์เปลี่ยนระหว่างตรวจ: " + relative)
            yield relative, row, False
        return
    cache_dir = Path(cache_dir)
    cache_dir.mkdir(parents=True, exist_ok=True)
    key = hashlib.sha256(os.path.normcase(str(root)).encode("utf-8")).hexdigest()
    with ExitStack() as stack:
        cache = stack.enter_context(closing(sqlite3.connect(
            cache_dir / (("shared-index-v2-" if fingerprint else "shared-index-fast-v2-") + key + ".sqlite3"), timeout=15)))
        # A full verification already computes the package AND MIDI checksums.
        # A package-preserving build can reuse that stronger result, but never
        # the reverse for XMID/XSK (the fast cache may omit midiHash).
        # Both caches are scoped to the identical canonical source path.
        stronger_cache = None
        if not fingerprint and not full_verify:
            stronger_path = cache_dir / ("shared-index-v2-" + key + ".sqlite3")
            if stronger_path.is_file() and not stronger_path.is_symlink():
                try:
                    stronger_cache = stack.enter_context(closing(sqlite3.connect(
                        stronger_path.resolve().as_uri() + "?mode=ro", uri=True, timeout=0.2)))
                except sqlite3.Error:
                    pass
        cache.execute("CREATE TABLE IF NOT EXISTS checked (path TEXT PRIMARY KEY, stamp TEXT NOT NULL, payload TEXT NOT NULL)")
        cache.commit()
        pending = 0
        try:
            for relative, file in songs:
                _stop(cancel)
                companions = sources(file)
                # A warm single-package hit needs only one current filesystem
                # stamp. Read the local cache first, then validate its stamp
                # against the source. No source bytes are read on this path.
                single_package = file.suffix.lower() in (".xmid", ".xsk")
                candidate = None
                if single_package and not full_verify:
                    candidate = cache.execute(
                        "SELECT stamp,payload FROM checked WHERE path=?", (relative,)).fetchone()
                stamp = _record_stamp(file, companions)
                warm_package = candidate is not None and candidate[0] == stamp
                if full_verify:
                    saved = None
                elif single_package:
                    saved = (candidate[1],) if warm_package else None
                else:
                    saved = cache.execute(
                        "SELECT payload FROM checked WHERE path=? AND stamp=?", (relative, stamp)).fetchone()
                if saved is None and stronger_cache is not None:
                    try:
                        saved = stronger_cache.execute(
                            "SELECT payload FROM checked WHERE path=? AND stamp=?", (relative, stamp)).fetchone()
                    except sqlite3.Error:
                        # A damaged/busy optional cache is not a catalog error.
                        stronger_cache = None
                    if saved is not None:
                        # Promote verified rows to the fast cache for future
                        # runs, without touching the source file or its MD5.
                        cache.execute("INSERT OR REPLACE INTO checked VALUES (?,?,?)",
                                      (relative, stamp, saved[0]))
                        pending += 1
                        if pending >= 100:
                            cache.commit()
                            pending = 0
                if saved:
                    row = json.loads(saved[0])
                else:
                    row = checked_record(relative, file, {}, companions, stamp)
                    if row is None:
                        yield relative, None, False
                        continue
                    if _record_stamp(file, companions) != stamp:
                        raise ValueError("ไฟล์เปลี่ยนระหว่างตรวจ: " + relative)
                    cache.execute("INSERT OR REPLACE INTO checked VALUES (?,?,?)",
                                  (relative, stamp, json.dumps(row, ensure_ascii=False)))
                    pending += 1
                    if pending >= 100:
                        cache.commit()
                        pending = 0
                # Preserve the before/after check for all source reads,
                # promoted records and multi-file songs. Only a verified
                # warm XMID/XSK hit skips the redundant second Drive stat.
                if not warm_package and _record_stamp(file, companions) != stamp:
                    raise ValueError("ไฟล์เปลี่ยนระหว่างตรวจ: " + relative)
                assets = [row[file_kind(row)]]
                if isinstance(row.get("video"), dict):
                    assets.append(row["video"])
                if isinstance(row.get("lyrics"), dict):
                    assets.append(row["lyrics"])
                if isinstance(row.get("ncnSource"), dict):
                    assets.extend(row["ncnSource"].values())
                for media in assets:
                    media["fileId"] = references.get((media["path"].casefold(), media["md5Checksum"]), "")
                if all(media["fileId"] for media in assets):
                    row.pop("pendingDriveLink", None)
                else:
                    row["pendingDriveLink"] = True
                yield relative, row, bool(saved)
        finally:
            # Safe cancellation preserves all metadata already verified.
            cache.commit()


def _insert_values(ident, ordinal, row):
    return (ident, ordinal, row["webSongId"],
        "SONGS/" + row["originalRelativePath"],
        "VIDEO" if "." + row["sourceFormat"].lower() in PORTABLE_VIDEO else
        "AUDIO" if "." + row["sourceFormat"].lower() in PORTABLE_AUDIO else "MIDI",
        unicodedata.normalize("NFC",
        " ".join(str(row.get(k, "")) for k in ("code","title","artist","firstLyric","rhythm"))).lower(),
        row["sourceFormat"], row["code"], row["title"], row["artist"],
        row["sourceFormat"], row["originalFilename"],
        row["originalRelativePath"], row["originalFileSize"],
        row["sourceCode"], row["midiSize"], row.get("midiHash"),
        json.dumps(row, ensure_ascii=False, separators=(",",":")),
        row["firstLyric"], row["rhythm"], row["keySignature"], row["bpm"])


def _unchanged_generation(path, rows, cancel):
    """Compare canonical snapshot rows; retain generation on an exact no-op."""
    if not path.is_file():
        return None
    try:
        with closing(sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
            meta = dict(db.execute("SELECT key,value FROM catalog_meta"))
            if any(meta.get(k) != v for k, v in {
                "format": "xstage-sqlite3-v1", "schemaVersion": "1",
                "kind": "snapshot", "pcSchema": "shared-v1", "pathBase": "SONGS"
            }.items()) or not meta.get("generation"):
                return None
            if db.execute("SELECT COUNT(*) FROM songs").fetchone()[0] != len(rows):
                return None
            if db.execute("SELECT COUNT(*) FROM removed_songs").fetchone()[0]:
                return None
            columns = INSERT.split("(", 1)[1].split(")", 1)[0]
            for ordinal, ((ident, row), existing) in enumerate(zip(
                    rows, db.execute("SELECT " + columns + " FROM songs ORDER BY ordinal"))):
                _stop(cancel)
                if _insert_values(ident, ordinal, row) != existing:
                    return None
            if db.execute("PRAGMA quick_check(1)").fetchone()[0] != "ok":
                return None
            return meta["generation"]
    except (sqlite3.Error, ValueError, TypeError):
        return None


def _paired_signature(path):
    """A paired publication must not compare or replace a live SQLite file."""
    if path.is_symlink() or path.parent.is_symlink() or getattr(path.parent, "is_junction", lambda: False)():
        raise ValueError("ฐาน SQLite เป็นลิงก์ที่ไม่ปลอดภัย")
    for suffix in ("-wal", "-shm", "-journal"):
        sidecar = path.with_name(path.name + suffix)
        if sidecar.exists() or sidecar.is_symlink():
            raise ValueError("ฐาน SQLite กำลังใช้งาน · ปิดฐานก่อนซิงก์")
    if path.exists() and not path.is_file():
        raise ValueError("ฐาน SQLite ไม่ใช่ไฟล์ปกติ")
    return _hash(path) if path.exists() else None


def pc_song_root(value):
    """Preserve canonical SONGS-relative paths when a Drive subfolder is picked."""
    source = Path(value).expanduser().resolve(strict=True)
    if not source.is_dir():
        raise ValueError("ไม่พบโฟลเดอร์ต้นทางเพลง")
    child = source / "SONGS"
    if child.is_dir():
        return child.resolve(strict=True)
    # An arbitrary PC music folder is supported, but a selection inside
    # the named shared library must use its actual SONGS boundary.
    for candidate in (source, *source.parents):
        if (candidate.name.casefold() == "songs"
                and candidate.parent.name.casefold() == "xstagekaraoke"):
            return candidate
    return source


def build_pc(home, source, *, progress=None, cancel=None, cache_dir=None,
             full_verify=False, publish=True, deduplicate=False, rejected=None, allow_rejected=False):
    """The PC producer always writes the canonical shared-v1 snapshot.

    Stage in App/DB; activate on restart. No legacy local schema, converter,
    Cloud writes or changes to source media.
    """
    source = pc_song_root(source)
    if rejected is None:
        rejected = []
    return build(home, progress=progress, cancel=cancel, publish=publish,
                 cache_dir=cache_dir, full_verify=full_verify,
                 deduplicate=deduplicate, source_songs=source, local_only=True,
                 rejected=rejected, allow_rejected=allow_rejected)


def build(root_value, progress=None, cancel=None, publish=True, *, cache_dir=None, full_verify=False, deduplicate=True, local_database=None, source_songs=None, local_only=False, rejected=None, allow_rejected=False):
    """Create fresh verified snapshot; atomically replace after explicit consent."""
    if (rejected is not None or allow_rejected) and not local_only:
        raise ValueError("Partial catalog builds are restricted to the local PC producer")
    if rejected is not None:
        rejected.clear()
    root = _root(root_value, local_only=local_only)
    if local_only and (source_songs is None or local_database is not None):
        raise ValueError("Local build requires a song source and the standard PC destination")
    if local_only and publish:
        # The installer grants standard users modify access to App/DB, not
        # the Program Files root. Check the actual destination before scanning.
        db_dir = root / "DB"
        db_dir.mkdir(parents=True, exist_ok=True)
        if db_dir.is_symlink() or getattr(db_dir, "is_junction", lambda: False)():
            raise ValueError("โฟลเดอร์ฐาน PC เป็นลิงก์ที่ไม่ปลอดภัย")
        probe = db_dir / (".write-test-" + secrets.token_hex(12))
        with probe.open("xb"):
            pass
        probe.unlink()
    old_file = root / ("DB/.online-pending.sqlite3" if local_only else "DB/songs.sqlite3")
    if old_file.is_symlink() or (old_file.exists() and not old_file.is_file()):
        raise ValueError("DB/songs.sqlite3 ไม่ใช่ไฟล์ SQLite ปกติ หยุดเพื่อไม่เขียนนอกคลัง")
    original_signature = _hash(old_file) if old_file.exists() else None
    local = None
    local_signature = None
    if publish and local_database is not None:
        local = Path(local_database).absolute()
        if local.resolve() == old_file.resolve() or (
                local.exists() and old_file.exists() and local.samefile(old_file)):
            raise ValueError("ฐานหลัก PC ต้องเป็นไฟล์ในเครื่องที่แยกจาก Drive")
        local_signature = _paired_signature(local)
        original_signature = _paired_signature(old_file)
    songs = _files(root, cancel, source_songs, progress=progress)
    if not songs:
        raise ValueError("ไม่มี XMID/XSK/KAR/MIDI/NCN หรือเพลงเสียง/วิดีโอที่พร้อมสร้างฐานใน SONGS")
    references = {} if local_only else _old_refs(old_file)
    old_ids = _old_ids(old_file)
    if local_only:
        old_ids = {**_old_ids(root / "DB/songs.sqlite3"), **old_ids}
    previous = _old_assets(old_file)
    if local_only:
        previous = {**_old_assets(root / "DB/songs.sqlite3"), **previous}
    verified = []
    cached_count = 0
    started = time.monotonic()
    if progress:
        progress(dict(phase="verify", scanned=0, total=len(songs), reused=0, accepted=0, rejected=0),
                 "กำลังตรวจไฟล์เพลงและไฟล์ประกอบ")
    for index, entry in enumerate(_verified_rows(
            songs, Path(source_songs).resolve() if source_songs is not None else root,
            references, cache_dir, cancel, full_verify, deduplicate, rejected=rejected), 1):
        _stop(cancel)
        if entry[1] is not None:
            verified.append(entry)
            cached_count += int(entry[2])
        if progress and (index % 25 == 0 or index == len(songs) or entry[1] is None):
            elapsed = max(0.001, time.monotonic() - started)
            progress(dict(phase="verify", scanned=index, total=len(songs), reused=cached_count,
                          accepted=len(verified), rejected=len(rejected or []),
                          rate=index / elapsed, eta_seconds=(len(songs) - index) * elapsed / index),
                     "ตรวจไฟล์เพลงใหม่และไฟล์ประกอบที่เปลี่ยนแปลง")
    rejected_count = len(rejected or [])
    if publish and rejected_count and not allow_rejected:
        raise ValueError("พบ XMID ที่อ่านไม่ได้ " + str(rejected_count) +
                         " รายการ · ตรวจรายงานก่อนยืนยันสร้างเฉพาะเพลงที่ผ่าน")
    current = {relative.casefold(): _row_digest(row)
               for relative, row, _ in verified}
    if len(current) != len(verified):
        raise ValueError("พบชื่อไฟล์ซ้ำบน Windows")
    moves = _unique_moves(previous, current)
    old_id_owners = {value: key for key, value in old_ids.items()}
    for key, (old_key, ident) in moves.items():
        old_ids[key] = ident
        old_id_owners[ident] = key
    moved_from = {old_key for old_key, _ in moves.values()}
    changes = {
        "added": sum(key not in previous and key not in moves for key in current),
        "changed": sum(key in previous and previous[key][0] != digest for key, digest in current.items()),
        "moved": len(moves),
        "removed": sum(key not in current and key not in moved_from for key in previous),
        "unchanged_files": sum(key in previous and previous[key][0] == digest for key, digest in current.items()),
    }
    seen_web_ids = set()
    rows, midi_hashes, paths, codes, ids = [], set(), set(), set(), set()
    duplicates = reused = 0
    media_pairs = {}
    raw_midi_pairs = {}
    for index, (relative, row, cached) in enumerate(verified, 1):
        reused += int(cached)
        _stop(cancel)
        key = relative.casefold()
        if key in paths:
            raise ValueError("พบชื่อไฟล์ซ้ำบน Windows: " + relative)
        paths.add(key)
        if file_kind(row) == "audio":
            # Match the Web importer identity (primary media MD5). Identical
            # media with different timed lyrics is a conflict, not a duplicate.
            primary = row["audio"]["md5Checksum"]
            pair = _row_digest(row)
            if primary in media_pairs:
                if media_pairs[primary] != pair:
                    raise ValueError("ไฟล์เสียงซ้ำแต่เนื้อร้องต่างกัน: " + relative)
                duplicates += 1
                continue
            media_pairs[primary] = pair
        elif deduplicate or row["sourceFormat"] in ("KAR", "SMF", "NCN"):
            if row["sourceFormat"] in ("KAR", "SMF", "NCN"):
                primary = row["midiHash"]
                pair = _row_digest(row)
                if primary in raw_midi_pairs and raw_midi_pairs[primary] != pair:
                    raise ValueError("MIDI ซ้ำแต่ไฟล์เนื้อร้องประกอบต่างกัน: " + relative)
                raw_midi_pairs[primary] = pair
            # A raw KAR is a MIDI asset, so its canonical MIDI fingerprint
            # must remain unique even in the fast, package-preserving mode.
            if row["midiHash"] in midi_hashes:
                duplicates += 1
                continue
            midi_hashes.add(row["midiHash"])
        else:
            # Online verifies package MD5, not a duplicate MIDI fingerprint.
            # Retain each path, including byte-identical packages in different folders.
            row.pop("midiHash", None)
        # Preserve existing IDs; fresh unique packages match the Web importer.
        # Identical packages at distinct paths remain addressable in PC-only mode.
        row["webSongId"] = old_ids.get(key) or row["webSongId"]
        if (row["webSongId"] in seen_web_ids or
                (row["webSongId"] in old_id_owners and old_id_owners[row["webSongId"]] != key)):
            if deduplicate or key in old_ids:
                raise ValueError("รหัสอ้างอิงเพลงซ้ำ: " + row["webSongId"])
            row["webSongId"] = "browser/" + file_kind(row) + "/" + hashlib.sha256(
                relative.casefold().encode("utf-8")).hexdigest()
        seen_web_ids.add(row["webSongId"])
        base_code = row["code"]
        if base_code.casefold() in codes:
            row["code"] = base_code + "-" + hashlib.sha256(relative.casefold().encode("utf-8")).hexdigest()[:12]
            if row["code"].casefold() in codes:
                raise ValueError("รหัสเพลงในฐานซ้ำ: " + row["code"])
        codes.add(row["code"].casefold())
        number = _pc_id(row["webSongId"])
        if number in ids:
            raise ValueError("รหัสเพลง PC ชนกัน: " + row["webSongId"])
        ids.add(number)
        rows.append((number, row))
        if progress and (index % 25 == 0 or index == len(songs)):
            progress(dict(phase="prepare", scanned=index, total=len(verified), accepted=len(rows),
                          duplicates=duplicates, reused=reused, rejected=rejected_count), "กำลังจัดรายการสำหรับ SQLite")
    _stop(cancel)
    if not rows:
        raise ValueError("ไม่พบเพลงที่อ่านได้และไม่ซ้ำกัน")
    if not publish:
        return {"scanned": len(songs), "accepted": len(rows),
                "duplicates": duplicates, "reused": reused, "rejected": rejected_count, **changes,
                "pending_drive_ids": sum(bool(row.get("pendingDriveLink")) for _, row in rows)}
    generation = _unchanged_generation(old_file, rows, cancel)
    if local is not None:
        # Both snapshots must independently match the proposed rows AND share
        # a generation. A missing/stale local copy is not a synchronized no-op.
        local_generation = _unchanged_generation(local, rows, cancel)
        if local_generation != generation:
            generation = None
        _stop(cancel)
        if (_paired_signature(local) != local_signature or
                _paired_signature(old_file) != original_signature):
            raise ValueError("ฐาน PC หรือ Drive เปลี่ยนระหว่างตรวจ · กรุณาตรวจใหม่")
    if generation is not None:
        _stop(cancel)
        if local is None and _hash(old_file) != original_signature:
            raise ValueError("ฐานเปลี่ยนระหว่างตรวจ · กรุณาตรวจใหม่")
        return {"scanned": len(songs), "accepted": len(rows),
                "duplicates": duplicates, "reused": reused, "rejected": rejected_count, **changes,
                "generation": generation, "database": str(old_file),
                "unchanged": True,
                "pending_drive_ids": sum(bool(row.get("pendingDriveLink")) for _, row in rows)}
    for directory in (("DB",) if local_only else ("DB", "CACHE", "BACKUP")):
        (root / directory).mkdir(parents=True, exist_ok=True)
    # Share the same advisory lock namespace as the browser importer.
    # Drive Desktop propagation is asynchronous, so also re-check the old
    # snapshot immediately before committing the new database.
    # Keep local temporary snapshots and locks on the writable DB volume.
    # Cloud publication retains its separate CACHE/BACKUP protocol.
    cache_root = root / ("DB" if local_only else "CACHE")
    for other in cache_root.glob(".xstage-import-lock-*"):
        if other.is_symlink():
            raise ValueError("พบ symlink ของงานสร้างฐาน ไม่ปลอดภัย")
        if other.is_file() and time.time() - other.stat().st_mtime < 300:
            raise ValueError("มีงานสร้างฐานอื่นกำลังทำงาน กรุณารอให้เสร็จ")
    lock = cache_root / (".xstage-import-lock-pc-" + secrets.token_hex(12) + ".json")
    with lock.open("x", encoding="utf-8") as handle:
        json.dump({"format": "xstage-catalog-import-lock-v1",
                   "createdBy": "Karaoke PC", "pid": os.getpid(),
                   "createdAt": time.time()}, handle)
    cloud_stage = cache_root / (".songs-" + secrets.token_hex(10) + ".sqlite3")
    stage = cloud_stage
    local_stage = None
    if local_database is not None:
        stage = Path(local_database).absolute().parent / (".songs-" + secrets.token_hex(10) + ".sqlite3")

    try:
        if stage.parent.is_symlink() or getattr(stage.parent, "is_junction", lambda: False)():
            raise ValueError("โฟลเดอร์ฐาน PC เป็นลิงก์ที่ไม่ปลอดภัย")
        stage.parent.mkdir(parents=True, exist_ok=True)
        _stop(cancel)
        generation = secrets.token_hex(12)
        with closing(sqlite3.connect(stage)) as db:
            db.executescript(SCHEMA)
            db.executemany("INSERT INTO catalog_meta(key,value) VALUES (?,?)",
                           [(k, str(v)) for k, v in {
                               "format": "xstage-sqlite3-v1", "schemaVersion": 1,
                               "kind": "snapshot", "generation": generation,
                               "pcSchema": "shared-v1", "pathBase": "SONGS"}.items()])
            for ordinal, (ident, row) in enumerate(rows):
                db.execute(INSERT, _insert_values(ident, ordinal, row))
            db.commit()
            if db.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise ValueError("SQLite ที่สร้างไม่ผ่าน integrity_check")
            if db.execute("SELECT COUNT(*) FROM songs").fetchone()[0] != len(rows):
                raise ValueError("จำนวนเพลงในฐานไม่ตรงกับที่ตรวจ")
        if stage.stat().st_size > MAX_SQLITE_BYTES:
            raise ValueError("ฐาน SQLite ใหญ่เกิน 192 MiB ที่ Online รองรับ")
        _stop(cancel)
        if (_hash(old_file) if old_file.exists() else None) != original_signature:
            raise ValueError("ฐานบน Google Drive เปลี่ยนระหว่างทำงาน กรุณาสร้างใหม่")
        if old_file.exists():
            backup = root / ("DB" if local_only else "BACKUP") / (
                "songs-" + time.strftime("%Y%m%d-%H%M%S") + "-" +
                original_signature[:12] + ".sqlite3.bak")
            shutil.copyfile(old_file, backup)
            if _hash(backup) != original_signature:
                raise ValueError("ไฟล์สำรองฐานเดิมไม่ผ่านการตรวจ checksum")
        _stop(cancel)
        if local is not None:
            if _paired_signature(local) != local_signature or _paired_signature(old_file) != original_signature:
                raise ValueError("ฐาน PC หรือ Drive เปลี่ยนระหว่างทำงาน · กรุณาตรวจใหม่")
            local.parent.mkdir(parents=True, exist_ok=True)
            if local.parent.is_symlink() or local.is_symlink() or local.resolve() == old_file.resolve():
                raise ValueError("ฐานหลัก PC ต้องเป็นไฟล์ในเครื่องที่แยกจาก Drive")
            if local.exists():
                with closing(sqlite3.connect(local.as_uri() + "?mode=ro", uri=True)) as previous:
                    meta = dict(previous.execute("SELECT key,value FROM catalog_meta"))
                    if meta.get("pcSchema") != "shared-v1":
                        raise ValueError("พบฐาน PC เดิมคนละโครงสร้าง · ไม่เขียนทับ")
                backup_dir = local.parent.parent / "BACKUP"
                if backup_dir.is_symlink() or getattr(backup_dir, "is_junction", lambda: False)():
                    raise ValueError("โฟลเดอร์สำรองไม่ปลอดภัย")
                backup_dir.mkdir(parents=True, exist_ok=True)
                backup = backup_dir / ("songs-" + secrets.token_hex(8) + ".sqlite3.bak")
                shutil.copyfile(local, backup)
                if _hash(backup) != local_signature:
                    raise ValueError("ไฟล์สำรองฐาน PC ไม่ผ่านการตรวจ checksum")
            local_stage = local.with_name(".songs-" + secrets.token_hex(12) + ".sqlite3")
            with closing(sqlite3.connect(stage)) as src, closing(sqlite3.connect(local_stage)) as dst:
                src.backup(dst)
                if dst.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                    raise ValueError("สำเนาฐาน PC ไม่สมบูรณ์")
            _stop(cancel)
            if _paired_signature(local) != local_signature or _paired_signature(old_file) != original_signature:
                raise ValueError("ฐาน PC หรือ Drive เปลี่ยนระหว่างทำงาน · กรุณาตรวจใหม่")
            os.replace(local_stage, local)
            # Copy the completed local snapshot, never copy a live SQLite WAL.
            _stop(cancel)
            with closing(sqlite3.connect(local.as_uri() + "?mode=ro", uri=True)) as src, closing(sqlite3.connect(cloud_stage)) as dst:
                src.backup(dst)
                if dst.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                    raise ValueError("สำเนาฐาน Drive ไม่สมบูรณ์ · ฐาน PC บันทึกแล้ว")
            _stop(cancel)
            if _paired_signature(old_file) != original_signature:
                raise ValueError("ฐาน Drive เปลี่ยนระหว่างทำงาน · ฐาน PC บันทึกแล้ว")
        os.replace(cloud_stage, old_file)  # same Drive volume, atomic local replacement
        return {"scanned": len(songs), "accepted": len(rows),
                "duplicates": duplicates, "reused": reused, "rejected": rejected_count, **changes, "generation": generation,
                "database": str(old_file),
                "pending_drive_ids": sum(bool(row.get("pendingDriveLink")) for _, row in rows)}
    finally:
        if local_stage is not None:
            local_stage.unlink(missing_ok=True)
        stage.unlink(missing_ok=True)
        cloud_stage.unlink(missing_ok=True)
        lock.unlink(missing_ok=True)
