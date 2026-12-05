"""Private PC search index. Never publish it as the verified shared catalog."""
from __future__ import annotations
import hashlib
import json
import os
import secrets
import sqlite3
import time
from contextlib import closing
from pathlib import Path
from . import shared_catalog_builder as shared
from .xmid_reader import read_xmid_index

FORMAT = "xstage-fast-local-v1"
NAME = "songs-fast.sqlite3"
PENDING = ".fast-pending.sqlite3"


def _cached_rows(path, source):
    if not path.is_file():
        return {}
    with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as db:
        meta = dict(db.execute("SELECT key,value FROM catalog_meta"))
        if meta.get("format") != FORMAT:
            raise ValueError("ไฟล์ดัชนีเร็วเดิมไม่ใช่ฐาน PC ที่รองรับ")
        if meta.get("sourceRoot") != str(source):
            return {}
        return {rel: json.loads(payload) for rel, payload in
                db.execute("SELECT original_relative_path,payload FROM songs")}


def build_fast(home, source, *, progress=None, cancel=None):
    """Atomically stage a local index, leaving verified songs.sqlite3 untouched."""
    home = shared._root(home, local_only=True)
    source = shared.pc_song_root(source)
    directory = home / "DB"
    directory.mkdir(exist_ok=True)
    active = directory / NAME
    target = directory / PENDING
    from .local_master import _safe, _prepare_replacement
    _safe(directory)
    _safe(active)
    _safe(target)
    if target.exists() and not target.is_file():
        raise ValueError("ดัชนีเร็วไม่ใช่ไฟล์ฐานข้อมูล")
    _prepare_replacement(target)
    previous = _cached_rows(active, source)
    previous.update(_cached_rows(target, source))
    # Private identities are scoped to this selected source; canonical IDs
    # remain in songs.sqlite3 and are never reused across unrelated roots.
    files = shared._files(home, cancel, source, progress=progress)
    if not files:
        raise ValueError("ไม่พบไฟล์เพลงที่รองรับ")
    stage = directory / (".fast-" + secrets.token_hex(12) + ".sqlite3")
    generation = secrets.token_hex(12)
    used = set()
    paths = set()
    rejected = []
    reused = accepted = 0
    started = time.monotonic()
    from .ingest import Inspector
    inspector = Inspector()
    try:
        with closing(sqlite3.connect(stage)) as db:
            db.executescript(shared.SCHEMA)
            db.executemany("INSERT INTO catalog_meta VALUES (?,?)",
                           [("format", FORMAT), ("schemaVersion", "1"),
                            ("kind", "snapshot"), ("generation", generation),
                            ("pcSchema", "shared-v1"), ("pathBase", "SONGS"),
                            ("sourceRoot", str(source))])
            for index, (rel, file) in enumerate(files, 1):
                shared._stop(cancel)
                folded = rel.casefold()
                if folded in paths:
                    raise ValueError("พบพาธเพลงซ้ำ: " + rel)
                paths.add(folded)
                ext = file.suffix.lower()
                try:
                    companions = (shared._media_sources(file, inspector) if ext in shared.PORTABLE_MEDIA else
                                  shared._midi_sources(file, inspector) if ext in (".mid", ".midi") else ())
                    stamp = shared._record_stamp(file, companions)
                    cached = previous.get(rel)
                    if cached is not None and cached.get("localStamp") == stamp:
                        row = dict(cached)
                        reused += 1
                    elif ext == ".xmid":
                        size, mtime, *_ = json.loads(stamp)
                        doc = read_xmid_index(file, file_size=size)
                        code = doc["code"].strip() or file.stem
                        row = {"code": code, "sourceCode": code,
                               "title": doc["title"].strip() or file.stem,
                               "artist": doc["artist"].strip() or "ไม่ระบุศิลปิน",
                               "sourceFormat": "XMID", "originalFilename": file.name,
                               "originalRelativePath": rel, "originalFileSize": size,
                               "modifiedTimeNs": mtime, "midiSize": doc["midiSize"],
                               "firstLyric": doc["firstLyric"], "rhythm": "",
                               "keySignature": "", "bpm": "",
                               "xmid": {"path": "SONGS/" + rel, "size": size},
                               "localIndexOnly": True}
                        if shared._record_stamp(file, companions) != stamp:
                            raise OSError("ไฟล์เปลี่ยนระหว่างสร้างดัชนี: " + rel)
                    else:
                        # Other formats retain their established validators
                        # until their metadata-only readers are implemented.
                        row = shared._record(rel, file, {}, fingerprint=False, companions=companions)
                        if shared._record_stamp(file, companions) != stamp:
                            raise OSError("ไฟล์เปลี่ยนระหว่างสร้างดัชนี: " + rel)
                    row["localStamp"] = stamp
                    row["localIndexOnly"] = True
                    identity = "local-index/" + hashlib.blake2s((os.path.normcase(str(source)) + "\\0" + folded).encode("utf-8")).hexdigest()
                    ident = shared._pc_id(identity)
                    if ident in used:
                        raise RuntimeError("รหัสเพลงในดัชนีชนกัน: " + rel)
                    used.add(ident)
                    row["webSongId"] = identity
                    # This is a private index; never deduplicate source files
                    # by their MIDI bytes or exclude another valid path.
                    row.pop("midiHash", None)
                    db.execute(shared.INSERT, shared._insert_values(ident, accepted, row))
                    accepted += 1
                except ValueError as error:
                    # Only malformed file metadata is a local index rejection.
                    # I/O errors abort; no incomplete snapshot is activated.
                    rejected.append({"path": rel, "reason": str(error)})
                if progress and (index % 25 == 0 or index == len(files)):
                    elapsed = max(.001, time.monotonic() - started)
                    progress(dict(phase="verify", scanned=index, total=len(files),
                                  accepted=accepted, reused=reused, rejected=len(rejected),
                                  rate=index/elapsed, eta_seconds=(len(files)-index)*elapsed/index),
                             "สร้างดัชนี PC แบบรวดเร็ว")
            shared._stop(cancel)
            if not accepted:
                raise ValueError("ไม่มีเพลงที่อ่านข้อมูลดัชนีได้")
            db.commit()
            if db.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise ValueError("ดัชนี SQLite ไม่สมบูรณ์")
            if db.execute("SELECT count(*) FROM songs").fetchone()[0] != accepted:
                raise ValueError("จำนวนเพลงในดัชนีไม่ตรง")
        shared._stop(cancel)
        _prepare_replacement(target)
        _safe(target)
        os.replace(stage, target)
        return {"database": str(target), "source": str(source), "generation": generation,
                "accepted": accepted, "reused": reused, "rejected": rejected}
    finally:
        stage.unlink(missing_ok=True)
