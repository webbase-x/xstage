"""One portable search catalog: exact SONGS paths and sizes, no media hashes.

The path-size identity is deliberately not content verification. Playback
performs format-specific validation. Existing hash-verified catalogs remain
readable; destructive sync must not interpret a size match as equal bytes.
"""
from __future__ import annotations
import hashlib
import json
import os
import re
import secrets
import sqlite3
import time
import zipfile
from contextlib import closing
from pathlib import Path
from . import shared_catalog_builder as shared
from .xmid_reader import read_xmid_index

MODE = "path-size-v1"


def _json(file):
    with file.open("rb") as stream:
        raw = stream.read(8 * 1048576 + 1)
    if len(raw) > 8 * 1048576:
        raise ValueError("Lyrics JSON ใหญ่เกินขอบเขต")
    doc = json.loads(raw.decode("utf-8"))
    if not isinstance(doc, dict) or doc.get("schemaVersion") != 1:
        raise ValueError("Lyrics JSON ไม่ตรง schemaVersion 1")
    return doc


def _xsk(file):
    # ZipFile supports a prepended XSK2 signature. Read directory and JSON
    # only; no MIDI inflation or payload checksum during indexing.
    with file.open("rb") as stream:
        if stream.read(4) != b"XSK2":
            raise ValueError("รองรับเฉพาะ XSK2")
        with zipfile.ZipFile(stream) as archive:
            entries = archive.infolist()
            docs = [item for item in entries if item.filename.lower().endswith(".json")]
            if len(entries) != 2 or len(docs) != 1 or docs[0].file_size > 8 * 1048576:
                raise ValueError("XSK2 ไม่มี metadata ที่รองรับ")
            if any(item.flag_bits & 1 or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,149}", item.filename)
                   for item in entries):
                raise ValueError("XSK2 มีชื่อไฟล์ไม่ปลอดภัย")
            doc = json.loads(archive.read(docs[0]).decode("utf-8"))
            if not isinstance(doc, dict) or doc.get("format") != "XSK" or doc.get("formatVersion") != 2 or doc.get("schemaVersion") != 2:
                raise ValueError("XSK2 metadata ไม่ตรงรูปแบบ")
            audio = doc.get("audio") or {}
            midi = [item for item in entries if item.filename == audio.get("file") and
                    re.search(r"\.(mid|midi|kar)$", item.filename, re.I)]
            if len(midi) != 1 or midi[0].file_size != audio.get("size"):
                raise ValueError("XSK2 ไม่มี MIDI ที่ระบุ")
            return doc, midi[0].file_size


def _first(doc):
    lines = doc.get("lines")
    if isinstance(lines, list) and lines and isinstance(lines[0], dict):
        return str(lines[0].get("text") or "").strip()[:512]
    return ""


def _stamp(file, companions):
    # Hash only filesystem metadata for the cache, never song bytes. Avoid
    # publishing absolute local paths or device/inode metadata.
    return hashlib.blake2s(shared._record_stamp(file, companions).encode()).hexdigest()


def _record(rel, file, companions):
    ext = file.suffix.lower()
    def asset(p):
        relative = rel if p == file else shared._safe_source_relative(file, rel, p)
        size = p.stat().st_size
        if size <= 0:
            raise ValueError("ไฟล์ว่าง: " + relative)
        return {"path": "SONGS/" + relative, "size": size, "fileId": ""}
    primary = asset(file)
    row = dict(identityMode=MODE, pendingDriveLink=True, code=file.stem,
               title=file.stem, artist="ไม่ระบุศิลปิน", firstLyric="",
               rhythm="", keySignature="", bpm="", midiSize=None,
               sourceFormat=ext[1:].upper(), originalFilename=file.name,
               originalRelativePath=rel, originalFileSize=primary["size"],
               modifiedTimeNs=file.stat().st_mtime_ns)
    doc = {}
    if ext == ".xmid":
        doc = read_xmid_index(file, file_size=primary["size"])
        row.update(xmid=primary, midiSize=doc["midiSize"], lyricsMode="timed",
                   firstLyric=doc["firstLyric"])
    elif ext == ".xsk":
        doc, size = _xsk(file)
        row.update(xsk=primary, midiSize=size, lyricsMode="timed")
    elif ext in shared.PORTABLE_MEDIA:
        doc = _json(companions[0])
        row.update(audio=primary, lyrics=asset(companions[0]), lyricsMode="timed")
        if ext in shared.PORTABLE_VIDEO:
            row["video"] = dict(primary)
    else:
        # Read a short container header, not MIDI events. Native playback
        # determines playable notes and embedded lyrics on demand.
        with file.open("rb") as stream:
            if stream.read(4) not in (b"MThd", b"NCN1"):
                raise ValueError("ส่วนหัว MIDI ไม่ถูกต้อง")
        row.update(midi=primary, midiSize=primary["size"],
                   sourceFormat="KAR" if ext == ".kar" else "SMF",
                   lyricsMode="embedded")
        if len(companions) == 1:
            doc = _json(companions[0])
            row.update(lyrics=asset(companions[0]), lyricsMode="timed")
        elif len(companions) == 2:
            from .lyrics import ncn_text_bytes
            with companions[0].open("rb") as stream:
                data = stream.read(1024 * 1024 + 1)
            if len(data) > 1024 * 1024:
                raise ValueError("LYR ใหญ่เกินขอบเขต")
            lines = ncn_text_bytes(data).splitlines()
            if len(lines) < 4:
                raise ValueError("NCN ไม่มีส่วนหัว LYR")
            doc = {"title": lines[0].decode("cp874"), "artist": lines[1].decode("cp874")}
            row.update(sourceFormat="NCN", lyricsMode="native-ncn",
                       ncnSource={"midi": dict(primary), "lyr": asset(companions[0]),
                                  "cur": asset(companions[1])})
    meta = doc.get("metadata")
    meta = meta if isinstance(meta, dict) else {}
    raw_code = str(doc.get("songCode") or doc.get("code") or file.stem).strip()
    raw_title = str(doc.get("title") or meta.get("title") or "").strip()
    raw_artist = str(doc.get("artist") or meta.get("artist") or "").strip()
    # The package player verifies these exact header values, including
    # missing title/artist. Search display can use a fallback separately.
    row.update(code=raw_code or file.stem, sourceCode=raw_code,
               title=raw_title or file.stem, artist=raw_artist or "ไม่ระบุศิลปิน",
               metadataComplete=bool(raw_title and raw_artist))
    if ext in (".xmid", ".xsk"):
        row["packageMetadata"] = {"code": raw_code, "title": raw_title, "artist": raw_artist}
    row["firstLyric"] = row["firstLyric"] or _first(doc)
    return row


def build(home, source, *, progress=None, cancel=None, rejected=None):
    home = shared._root(home, local_only=True)
    source = shared.pc_song_root(source)
    directory = home / "DB"
    directory.mkdir(exist_ok=True)
    target = directory / ".online-pending.sqlite3"
    active = directory / "songs.sqlite3"
    from .local_master import _safe, _prepare_replacement
    _safe(directory)
    _safe(target)
    _safe(active)
    _prepare_replacement(target)
    source_key = hashlib.blake2s(os.path.normcase(str(source)).encode()).hexdigest()
    cached = {}
    ids = {}
    prior_snapshot = None
    # A verified old snapshot can retain its IDs on the same paths; only
    # a matching path-size source key can reuse unverified metadata.
    for prior in (active, target):
        if not prior.is_file():
            continue
        try:
            with closing(sqlite3.connect(prior.resolve().as_uri()+"?mode=ro", uri=True)) as db:
                meta = dict(db.execute("SELECT key,value FROM catalog_meta"))
                if meta.get("format") != "xstage-sqlite3-v1":
                    continue
                if meta.get("sourceKey") not in (None, source_key):
                    continue
                if meta.get("identityMode") == MODE and meta.get("sourceKey") == source_key and meta.get("generation"):
                    prior_snapshot = (prior, meta["generation"])
                for rel, ident, payload in db.execute("SELECT original_relative_path,web_song_id,payload FROM songs"):
                    ids[rel.casefold()] = ident
                    if meta.get("sourceKey") == source_key:
                        row = json.loads(payload)
                        if row.get("identityMode") == MODE:
                            cached[rel] = row
        except sqlite3.Error:
            continue
    files = shared._files(home, cancel, source, progress=progress)
    if not files:
        raise ValueError("ไม่พบไฟล์เพลงที่รองรับ")
    generation = secrets.token_hex(12)
    stage = directory / (".portable-fast-" + generation + ".sqlite3")
    rejected = rejected if rejected is not None else []
    rejected.clear()
    used, paths, codes = set(), set(), set()
    accepted = reused = 0
    added = changed = 0
    start = time.monotonic()
    from .ingest import Inspector
    inspector = Inspector()
    try:
        with closing(sqlite3.connect(stage)) as db:
            db.executescript(shared.SCHEMA)
            db.executemany("INSERT INTO catalog_meta VALUES (?,?)",
                [("format","xstage-sqlite3-v1"),("schemaVersion","1"),
                 ("kind","snapshot"),("generation",generation),("pcSchema","shared-v1"),
                 ("pathBase","SONGS"),("sourceKey",source_key),("identityMode",MODE)])
            for i, (rel, file) in enumerate(files, 1):
                shared._stop(cancel)
                key = rel.casefold()
                if key in paths:
                    raise ValueError("พาธเพลงซ้ำ: " + rel)
                paths.add(key)
                try:
                    ext = file.suffix.lower()
                    companions = (shared._media_sources(file, inspector) if ext in shared.PORTABLE_MEDIA else
                                  shared._midi_sources(file, inspector) if ext in (".mid",".midi") else ())
                    stamp = _stamp(file, companions)
                    prior = cached.get(rel)
                    if prior and prior.get("localStamp") == stamp:
                        row = dict(prior)
                        reused += 1
                    else:
                        row = _record(rel, file, companions)
                        if prior:
                            changed += 1
                        else:
                            added += 1
                        if _stamp(file, companions) != stamp:
                            raise OSError("ไฟล์เปลี่ยนระหว่างสร้างฐาน: " + rel)
                    row["localStamp"] = stamp
                    row["webSongId"] = ids.get(key) or "browser/path/" + hashlib.blake2s(key.encode()).hexdigest()
                    ident = shared._pc_id(row["webSongId"])
                    if ident in used:
                        raise RuntimeError("รหัสเพลงชนกัน: " + rel)
                    used.add(ident)
                    code = row["sourceCode"] or file.stem
                    if code.casefold() in codes:
                        code += "-" + hashlib.blake2s(key.encode()).hexdigest()[:12]
                    codes.add(code.casefold())
                    row["code"] = code
                    db.execute(shared.INSERT, shared._insert_values(ident, accepted, row))
                    accepted += 1
                except (ValueError, zipfile.BadZipFile) as error:
                    rejected.append({"path": rel, "reason": str(error)})
                if progress and (i % 25 == 0 or i == len(files)):
                    elapsed = max(.001,time.monotonic()-start)
                    progress(dict(phase="verify",scanned=i,total=len(files),accepted=accepted,
                        reused=reused,rejected=len(rejected),rate=i/elapsed,
                        eta_seconds=(len(files)-i)*elapsed/i),"สร้างฐานร่วมแบบรวดเร็ว")
            shared._stop(cancel)
            if not accepted:
                raise ValueError("ไม่มีเพลงที่อ่านข้อมูลได้")
            db.commit()
            if db.execute("PRAGMA integrity_check").fetchone()[0] != "ok" or db.execute("SELECT count(*) FROM songs").fetchone()[0] != accepted:
                raise ValueError("SQLite ไม่สมบูรณ์")
        if stage.stat().st_size > shared.MAX_SQLITE_BYTES:
            raise ValueError("ฐาน SQLite ใหญ่เกิน 192 MiB")
        shared._stop(cancel)
        unchanged = False
        if prior_snapshot and reused == accepted and not rejected:
            prior_path, prior_generation = prior_snapshot
            with closing(sqlite3.connect(stage, uri=True)) as db:
                db.execute("ATTACH DATABASE ? AS old", (prior_path.resolve().as_uri()+"?mode=ro",))
                different = db.execute(
                    "SELECT EXISTS(SELECT * FROM main.songs EXCEPT SELECT * FROM old.songs) "
                    "OR EXISTS(SELECT * FROM old.songs EXCEPT SELECT * FROM main.songs) "
                    "OR EXISTS(SELECT 1 FROM old.removed_songs)").fetchone()[0]
                if not different:
                    generation = prior_generation
                    db.execute("UPDATE main.catalog_meta SET value=? WHERE key='generation'", (generation,))
                    db.commit()
                    unchanged = True
        shared._stop(cancel)
        _prepare_replacement(target)
        _safe(target)
        os.replace(stage,target)
        return dict(database=str(target),root=str(home),generation=generation,accepted=accepted,
                    reused=reused,duplicates=0,rejected=len(rejected),pending_drive_ids=accepted,
                    added=added,changed=changed,unchanged_files=reused,unchanged=unchanged)
    finally:
        stage.unlink(missing_ok=True)
