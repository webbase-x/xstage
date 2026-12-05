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
from concurrent.futures import ThreadPoolExecutor
from collections import deque
from pathlib import Path
from . import shared_catalog_builder as shared
from .xmid_reader import read_xmid_index

MODE = "path-size-v1"
PACKAGE_STAMP = "package-size-mtime-v2:"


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


def _record(rel, file, companions, *, primary_stat=None):
    ext = file.suffix.lower()
    primary_stat = primary_stat if primary_stat is not None else file.stat()
    def asset(p):
        relative = rel if p == file else shared._safe_source_relative(file, rel, p)
        size = primary_stat.st_size if p == file else p.stat().st_size
        if size <= 0:
            raise ValueError("ไฟล์ว่าง: " + relative)
        return {"path": "SONGS/" + relative, "size": size, "fileId": ""}
    primary = asset(file)
    row = dict(identityMode=MODE, pendingDriveLink=True, code=file.stem,
               title=file.stem, artist="ไม่ระบุศิลปิน", firstLyric="",
               rhythm="", keySignature="", bpm="", midiSize=None,
               sourceFormat=ext[1:].upper(), originalFilename=file.name,
               originalRelativePath=rel, originalFileSize=primary["size"],
               modifiedTimeNs=primary_stat.st_mtime_ns)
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


def _inventory(source, cancel, progress):
    """One scandir pass; keep DirEntry stat information for package files.

    For Windows directory entries the stat data is commonly supplied by the
    directory enumeration. Recheck fresh packages after reading metadata.
    Never follow symbolic links or junctions, or suppress enumeration errors.
    """
    result, formats = [], {}
    directories = 0
    last = time.monotonic()
    def report():
        if progress:
            progress(dict(phase="inventory", scanned=len(result), total=None,
                          formats=dict(formats), directories=directories),
                     "กำลังสำรวจไฟล์เพลง")
    report()
    todo = [source]
    allowed = {".xmid", ".xsk", ".kar", ".mid", ".midi"} | shared.PORTABLE_MEDIA
    while todo:
        shared._stop(cancel)
        folder = todo.pop()
        directories += 1
        with os.scandir(folder) as entries:
            for entry in entries:
                shared._stop(cancel)
                if entry.is_symlink() or getattr(entry, "is_junction", lambda: False)():
                    continue
                if entry.is_dir(follow_symlinks=False):
                    if not entry.name.startswith("."):
                        todo.append(Path(entry.path))
                    continue
                file = Path(entry.path)
                ext = file.suffix.lower()
                if ext not in allowed or not entry.is_file(follow_symlinks=False):
                    continue
                rel = file.relative_to(source).as_posix()
                if any(p in ("", ".", "..") or ":" in p or chr(92) in p or chr(0) in p for p in rel.split("/")):
                    raise ValueError("พาธเพลงไม่ปลอดภัย: " + rel)
                # Windows supplies size and last-write time in directory
                # enumeration. Inode/dev can be zero on virtual drives.
                # The fast search index intentionally uses path/size/mtime,
                # not a claim of verified content identity.
                st = entry.stat(follow_symlinks=False) if ext in (".xmid", ".xsk") else None
                result.append((rel, file, st))
                formats[ext[1:].upper()] = formats.get(ext[1:].upper(), 0) + 1
                if len(result) > shared.MAX_PACKAGES:
                    raise ValueError("มีไฟล์เกิน 300,000 รายการ")
                if progress and time.monotonic() - last >= .25:
                    report()
                    last = time.monotonic()
        if progress and time.monotonic() - last >= .25:
            report()
            last = time.monotonic()
    report()
    return sorted(result, key=lambda row: row[0].casefold())


def _package_stamp(stat):
    return PACKAGE_STAMP + str(stat.st_size) + ":" + str(stat.st_mtime_ns)


def _package_cache_match(row, relative, ext, stat):
    if not isinstance(row, dict) or row.get("identityMode") != MODE:
        return False
    media = row.get(ext[1:])
    metadata = row.get("packageMetadata")
    return (isinstance(media, dict) and isinstance(metadata, dict)
            and row.get("originalRelativePath") == relative
            and row.get("sourceFormat") == ext[1:].upper()
            and media.get("path") == "SONGS/" + relative
            and media.get("size") == stat.st_size
            and row.get("modifiedTimeNs") == stat.st_mtime_ns
            and row.get("originalFileSize") == stat.st_size
            and "md5Checksum" not in media)


def _prepare_file(entry, inspector, cancel):
    """Collect only required file properties, once before any metadata read."""
    shared._stop(cancel)
    rel, file, discovered_stat = entry
    ext = file.suffix.lower()
    companions = (shared._media_sources(file, inspector) if ext in shared.PORTABLE_MEDIA else
                  shared._midi_sources(file, inspector) if ext in (".mid",".midi") else ())
    single = ext in (".xmid", ".xsk")
    primary_stat = (discovered_stat or file.stat()) if single else None
    raw_stamp = (json.dumps([primary_stat.st_size, primary_stat.st_mtime_ns,
        primary_stat.st_ctime_ns, primary_stat.st_ino, primary_stat.st_dev],
        separators=(",", ":")) if single else shared._record_stamp(file, companions))
    stamp = _package_stamp(primary_stat) if single else hashlib.blake2s(raw_stamp.encode()).hexdigest()
    return companions, single, primary_stat, raw_stamp, stamp


def _read_changed(rel, file, companions, primary_stat, stamp, cancel):
    shared._stop(cancel)
    row = _record(rel, file, companions, primary_stat=primary_stat)
    current = (_package_stamp(file.stat()) if stamp.startswith(PACKAGE_STAMP) else _stamp(file, companions))
    if current != stamp:
        raise OSError("ไฟล์เปลี่ยนระหว่างสร้างฐาน: " + rel)
    return row


def _ready(value):
    # Uniform result interface for cache hits; no worker job or file open.
    from concurrent.futures import Future
    future = Future()
    future.set_result(value)
    return future


def build(home, source, *, progress=None, cancel=None, rejected=None, cache_dir=None, workers=8):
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
    inventory_start = time.monotonic()
    files = _inventory(source, cancel, progress)
    inventory_seconds = time.monotonic() - inventory_start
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
    cache_dir = Path(cache_dir) if cache_dir is not None else directory
    cache_dir.mkdir(parents=True, exist_ok=True)
    checkpoint = cache_dir / ("portable-fast-v1-" + source_key + ".sqlite3")
    _safe(checkpoint)
    cache = sqlite3.connect(checkpoint, timeout=15)
    old_caches = []
    try:
        cache.execute("CREATE TABLE IF NOT EXISTS checked (path TEXT PRIMARY KEY, stamp TEXT NOT NULL, payload TEXT NOT NULL)")
        cache.commit()
        old_key = hashlib.sha256(os.path.normcase(str(source)).encode("utf-8")).hexdigest()
        for prefix in ("shared-index-fast-v2-", "shared-index-v2-"):
            old_path = cache_dir / (prefix + old_key + ".sqlite3")
            if old_path.is_file() and not old_path.is_symlink():
                try:
                    old_caches.append(sqlite3.connect(old_path.resolve().as_uri()+"?mode=ro", uri=True, timeout=.2))
                except sqlite3.Error:
                    pass
        with closing(sqlite3.connect(stage)) as db:
            db.executescript(shared.SCHEMA)
            db.executemany("INSERT INTO catalog_meta VALUES (?,?)",
                [("format","xstage-sqlite3-v1"),("schemaVersion","1"),
                 ("kind","snapshot"),("generation",generation),("pcSchema","shared-v1"),
                 ("pathBase","SONGS"),("sourceKey",source_key),("identityMode",MODE)])
            # Only the coordinator touches SQLite and assigns IDs. File I/O
            # workers cannot reorder the catalog or create duplicate IDs.
            # Bound both queues so slow Drive reads never enqueue 50k tasks.
            workers = max(1, min(8, int(workers)))
            batch_size = max(1, workers * 4)
            recent = deque(maxlen=8)
            write_batch = []
            def flush():
                if write_batch:
                    db.executemany(shared.INSERT, write_batch)
                    write_batch.clear()

            def lookup(rel, file, prepared):
                companions, single, primary_stat, raw_stamp, stamp = prepared
                ext = file.suffix.lower()
                prior = cached.get(rel)
                row = None
                if prior and (prior.get("localStamp") == stamp or
                              (single and _package_cache_match(prior, rel, ext, primary_stat))):
                    row = dict(prior)
                else:
                    # Read one local row by primary key. Migrate Build 1101
                    # checkpoint entries using their stored size/mtime and
                    # complete path/format identity; no Drive open on hits.
                    hit = cache.execute("SELECT stamp,payload FROM checked WHERE path=?", (rel,)).fetchone()
                    if hit:
                        candidate = json.loads(hit[1])
                        if hit[0] == stamp or (single and _package_cache_match(candidate, rel, ext, primary_stat)):
                            row = candidate
                if row is None and single:
                    # Reuse scoped legacy metadata only when relative path, size,
                    # last-write time and package metadata agree. This is
                    # an index revision, not proof of identical bytes.
                    for old in old_caches:
                        try:
                            saved = old.execute("SELECT stamp,payload FROM checked WHERE path=?", (rel,)).fetchone()
                            if saved:
                                legacy_stamp = json.loads(saved[0])
                                if (not isinstance(legacy_stamp, list) or len(legacy_stamp) != 5
                                        or legacy_stamp[:2] != [primary_stat.st_size, primary_stat.st_mtime_ns]):
                                    continue
                                candidate = json.loads(saved[1])
                                # The legacy cache replaces missing metadata with
                                # display defaults. Re-read those packages to keep
                                # exact raw playback identity.
                                media = candidate.get(ext[1:])
                                if (candidate.get("metadataComplete") is True and isinstance(media, dict)
                                        and media.get("path") == "SONGS/" + rel
                                        and media.get("size") == primary_stat.st_size
                                        and candidate.get("sourceFormat") == ext[1:].upper()
                                        and candidate.get("title") and candidate.get("artist")
                                        and candidate.get("sourceCode")):
                                    row = dict(candidate)
                                    row["identityMode"] = MODE
                                    row["pendingDriveLink"] = True
                                    row["packageMetadata"] = {"code": candidate["sourceCode"],
                                        "title": candidate["title"], "artist": candidate["artist"]}
                                    row[ext[1:]] = {"path": media["path"], "size": media["size"], "fileId": ""}
                                    row.pop("midiHash", None)
                                    row["modifiedTimeNs"] = primary_stat.st_mtime_ns
                                    break
                        except (sqlite3.Error, ValueError, TypeError, KeyError):
                            continue
                return row, prior

            prepare_seconds = read_seconds = write_seconds = 0.0
            with ThreadPoolExecutor(max_workers=workers, thread_name_prefix="xstage-index") as pool:
                for offset in range(0, len(files), batch_size):
                    shared._stop(cancel)
                    batch = files[offset:offset + batch_size]
                    # A separate Inspector per job prevents concurrent access
                    # to the legacy sibling lookup caches for companion files.
                    prepare_start = time.monotonic()
                    preparations = [pool.submit(_prepare_file, item, Inspector(), cancel) for item in batch]
                    pending = []
                    for (rel, file, _), preparation in zip(batch, preparations):
                        shared._stop(cancel)
                        key = rel.casefold()
                        if key in paths:
                            raise ValueError("พาธเพลงซ้ำ: " + rel)
                        paths.add(key)
                        try:
                            prepared = preparation.result()
                            companions, single, primary_stat, raw_stamp, stamp = prepared
                            row, prior = lookup(rel, file, prepared)
                            hit = row is not None
                            future = (_ready(row) if hit else pool.submit(
                                _read_changed, rel, file, companions, primary_stat, stamp, cancel))
                            pending.append((rel, file, stamp, prior, hit, future))
                        except (ValueError, zipfile.BadZipFile) as error:
                            future = _ready(error)
                            pending.append((rel, file, None, None, False, future))
                    prepare_seconds += time.monotonic() - prepare_start
                    for index, (rel, file, stamp, prior, hit, future) in enumerate(pending, offset + 1):
                        shared._stop(cancel)
                        try:
                            read_start = time.monotonic()
                            row = future.result()
                            read_seconds += time.monotonic() - read_start
                            if isinstance(row, Exception):
                                raise row
                            if hit:
                                reused += 1
                            elif prior:
                                changed += 1
                            else:
                                added += 1
                            # A completed cache hit need not rewrite the cache.
                            # INSERT OR IGNORE also preserves the exact stamp
                            # entry across repeated no-op runs.
                            write_start = time.monotonic()
                            cache.execute("INSERT INTO checked VALUES (?,?,?) ON CONFLICT(path) DO UPDATE SET stamp=excluded.stamp,payload=excluded.payload WHERE checked.stamp<>excluded.stamp",
                                          (rel, stamp, json.dumps(row, ensure_ascii=False)))
                            row["localStamp"] = stamp
                            key = rel.casefold()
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
                            write_batch.append(shared._insert_values(ident, accepted, row))
                            accepted += 1
                            if len(write_batch) >= 1000:
                                flush()
                            write_seconds += time.monotonic() - write_start
                        except (ValueError, zipfile.BadZipFile) as error:
                            rejected.append({"path": rel, "reason": str(error)})
                        if index % 100 == 0:
                            cache.commit()
                        if progress and (index % 25 == 0 or index == len(files)):
                            now = time.monotonic()
                            recent.append((index, now))
                            first_index, first_time = recent[0] if len(recent)>1 else (0, start)
                            rate = (index-first_index)/max(.001,now-first_time)
                            progress(dict(phase="verify",scanned=index,total=len(files),accepted=accepted,
                                reused=reused,rejected=len(rejected),rate=rate,
                                eta_seconds=(len(files)-index)/max(.001,rate),
                                inventory_seconds=inventory_seconds, prepare_seconds=prepare_seconds,
                                read_wait_seconds=read_seconds, write_seconds=write_seconds),
                                "สร้างฐานร่วมแบบรวดเร็ว")
            flush()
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
        try:
            cache.commit()
        finally:
            cache.close()
            for old in old_caches:
                old.close()
            stage.unlink(missing_ok=True)
