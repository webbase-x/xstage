"""Copy catalogued packages at their exact portable paths, never reorganize.

Drive for desktop publication is local only. The caller must wait for Cloud
sync separately before exporting the catalog. Existing files are never replaced.
"""
from contextlib import closing
from pathlib import Path
import hashlib
import json
import os
import secrets
import sqlite3

from .shared_song_library import validate_shared, SharedSongLibrary
from .shared_drive_layout import inspect as inspect_layout
from .shared_drive_sync import _publish_exclusive, _safe_path

CHUNK = 1024 * 1024


def _stop(cancel):
    if cancel is not None and cancel.is_set():
        raise InterruptedError("ยกเลิก · เก็บไฟล์ที่ส่งสำเร็จไว้")


def _digest(file, cancel):
    before = file.stat()
    h = hashlib.md5(usedforsecurity=False)
    with file.open("rb") as stream:
        while True:
            _stop(cancel)
            block = stream.read(CHUNK)
            if not block:
                break
            h.update(block)
    after = file.stat()
    if (before.st_size, before.st_mtime_ns) != (after.st_size, after.st_mtime_ns):
        raise ValueError("ไฟล์เปลี่ยนระหว่างตรวจ: " + str(file))
    return after.st_size, h.hexdigest()


def _file(root, parts):
    path = root.joinpath(*parts)
    _safe_path(root, path)
    if path.exists() and (not path.is_file() or root not in path.resolve().parents):
        raise ValueError("ไฟล์ไม่ปลอดภัย: " + str(path))
    return path


def _asset_refs(row):
    """Enumerate portable playback and lossless NCN source assets."""
    for key in ("xmid", "xsk", "midi", "audio", "video", "lyrics", "originalVideo", "cursor"):
        media = row.get(key)
        if media is not None:
            yield media
    native = row.get("ncnSource")
    if native is not None:
        if not isinstance(native, dict) or any(
                not isinstance(native.get(key), dict) for key in ("midi", "lyr", "cur")):
            raise ValueError("ไฟล์ต้นฉบับ NCN ไม่ครบ MID/LYR/CUR")
        for key in ("midi", "lyr", "cur"):
            yield native[key]


def _rows(dbfile, *, allow_path_size=False):
    """Yield each verified physical asset once, including Online media pairs.

    The primary reference must match the indexed path. Every additional
    reference is validated before any copy; never infer sidecar filenames.
    """
    seen = {}
    with closing(sqlite3.connect(dbfile.as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
        for path, payload in db.execute("SELECT path,payload FROM songs ORDER BY ordinal"):
            row = json.loads(payload)
            path_only = row.get('identityMode') == 'path-size-v1'
            if path_only and not allow_path_size:
                raise ValueError('ฐานแบบพาธและขนาดไม่รองรับการซิงก์แก้ไข/ลบที่ต้องยืนยันเนื้อหา')
            primary = next((row.get(key) for key in ("xmid", "xsk", "midi", "audio", "video")
                            if isinstance(row.get(key), dict) and row[key].get("path")), None)
            if primary is None or primary.get("path") != path:
                raise ValueError("พาธเพลงหลักไม่ตรงฐาน: " + str(path))
            for media in _asset_refs(row):
                if not isinstance(media, dict):
                    raise ValueError("ข้อมูลไฟล์ไม่ถูกต้อง: " + str(path))
                asset = media.get("path")
                parts = SharedSongLibrary._safe_parts(asset)
                if not isinstance(asset, str) or parts is None:
                    raise ValueError("พาธไม่ปลอดภัย: " + str(asset))
                size = media.get("size")
                if isinstance(size, str) and size.isascii() and size.isdecimal():
                    size = int(size)
                digest = str(media.get("md5Checksum", "")).lower()
                if type(size) is not int or size < 1 or (not path_only and (len(digest) != 32 or any(c not in "0123456789abcdef" for c in digest))):
                    raise ValueError("ข้อมูลตรวจสอบไฟล์ไม่ครบ: " + asset)
                expected = (size, None if path_only else digest)
                folded = asset.casefold()
                previous = seen.get(folded)
                if previous is not None:
                    if previous != (asset, expected):
                        raise ValueError("พาธหรือข้อมูลไฟล์ขัดแย้ง: " + asset)
                    continue
                seen[folded] = (asset, expected)
                yield asset, parts[1:], expected


def sync_catalog(home, source_songs, drive_root, *, copy=False, cancel=None, progress=None):
    """Preflight all catalog rows; copy only missing verified packages.

    A conflict blocks all copies; explicit overwrite is intentionally absent.
    An identical file at a DIFFERENT path is not a substitute for the row.
    """
    home = Path(home).resolve(strict=True)
    source = Path(source_songs).resolve(strict=True)
    dbfile = home / "DB" / "songs.sqlite3"
    validate_shared(home, dbfile)
    root = Path(inspect_layout(drive_root)["root"]).resolve(strict=True)
    dest = (root / "SONGS").resolve(strict=True)
    return _sync_assets(dbfile, source, dest, copy=copy, cancel=cancel, progress=progress)


def _sync_assets(dbfile, source, dest, *, copy=False, cancel=None, progress=None):
    """Transfer missing assets in either direction, never replace existing files.

    Each completed file is published atomically and serves as a checkpoint:
    rerunning after cancellation or I/O failure skips already verified files.
    """
    if not source.is_dir() or not dest.is_dir():
        raise ValueError("ต้องเลือก SONGS ต้นทางและปลายทางที่มีอยู่")
    if source != dest and (source in dest.parents or dest in source.parents):
        raise ValueError("คลังเพลงซ้อนกัน · ไม่คัดลอก")
    plan = []
    stats = dict(total=0, identical=0, missing=0, conflict=0, copied=0,
                 cloud_verified=False)
    for path, parts, expected in _rows(dbfile):
        _stop(cancel)
        src, dst = _file(source, parts), _file(dest, parts)
        stats["total"] += 1
        if not src.is_file() or _digest(src, cancel) != expected:
            raise ValueError("เพลงต้นทางไม่ตรงกับฐาน (ขนาด/MD5): " + path)
        if dst.is_file():
            status = "identical" if _digest(dst, cancel) == expected else "conflict"
        else:
            status = "missing"
            plan.append((src, dst, expected))
        stats[status] += 1
        if progress and stats["total"] % 20 == 0:
            progress(dict(stats))
    if not copy or stats["conflict"]:
        return stats
    for src, dst, expected in plan:
        _copy_asset(src, dst, dest, expected, cancel)
        stats["copied"] += 1
        if progress:
            progress(dict(stats))
    return stats


def _copy_asset(src, dst, dest, expected, cancel):
    _stop(cancel)
    _safe_path(dest, dst)
    dst.parent.mkdir(parents=True, exist_ok=True)
    _safe_path(dest, dst)
    tmp = dst.with_name(".xstage-portable-" + secrets.token_hex(12) + ".part")
    try:
        h = hashlib.md5(usedforsecurity=False)
        with src.open("rb") as incoming, tmp.open("xb") as outgoing:
            while True:
                _stop(cancel)
                block = incoming.read(CHUNK)
                if not block:
                    break
                outgoing.write(block)
                h.update(block)
            outgoing.flush()
            os.fsync(outgoing.fileno())
        if (tmp.stat().st_size, h.hexdigest()) != expected:
            raise ValueError("ต้นทางเปลี่ยนระหว่างคัดลอก: " + str(src))
        _stop(cancel)
        _publish_exclusive(tmp, dst)
    finally:
        tmp.unlink(missing_ok=True)


def sync_bidirectional(home, source_songs, drive_root, *, copy=False, cancel=None, progress=None):
    """Reconcile missing assets from both portable catalogs, never overwrite.

    Catalogs are not replaced or merged here. Divergent references, explicit
    tombstones, missing source data and different bytes at the same path
    block all transfers. A retry skips already verified completed copies.
    """
    from .local_master import _catalog_fingerprint
    home = Path(home).resolve(strict=True)
    source = Path(source_songs).resolve(strict=True)
    root = Path(inspect_layout(drive_root)["root"]).resolve(strict=True)
    dest = (root / "SONGS").resolve(strict=True)
    local_db = home / "DB" / "songs.sqlite3"
    cloud_db = root / "DB" / "songs.sqlite3"
    if not source.is_dir() or not dest.is_dir():
        raise ValueError("ไม่พบคลังเพลงที่เลือก")
    if source != dest and (source in dest.parents or dest in source.parents):
        raise ValueError("คลังเพลงซ้อนกัน · ไม่คัดลอก")

    def fingerprints():
        for dbfile in (local_db, cloud_db):
            _safe_path(dbfile.parent.parent, dbfile)
            for suffix in ("-wal", "-shm", "-journal"):
                sidecar = dbfile.with_name(dbfile.name + suffix)
                if sidecar.exists() or sidecar.is_symlink():
                    raise ValueError("ฐานมี journal ค้าง · ไม่ซิงก์")
        return tuple(_catalog_fingerprint(dbfile, cancel) for dbfile in (local_db, cloud_db))

    baseline = fingerprints()
    if None in baseline:
        raise ValueError("ต้องมีฐานร่วม PC และ Online ก่อนซิงก์สองทิศทาง")
    validate_shared(home, local_db)
    validate_shared(root, cloud_db)
    stats = dict(total=0, identical=0, missing=0, conflict=0, copied=0,
                 pushed=0, pulled=0, cloud_verified=False, conflicts=[])
    assets = {}
    plan = []

    def conflict(reason):
        stats["conflict"] += 1
        if len(stats["conflicts"]) < 50:
            stats["conflicts"].append(reason)

    # A deletion recorded by either catalog must not be resurrected by copying
    # a still-present asset from the other catalog.
    def ids(dbfile):
        with closing(sqlite3.connect(dbfile.as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
            live = {row[0] for row in db.execute("SELECT web_song_id FROM songs")}
            removed = ({row[0] for row in db.execute("SELECT web_song_id FROM removed_songs")}
                       if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='removed_songs'").fetchone()
                       else set())
            return live, removed

    pc_live, pc_removed = ids(local_db)
    cloud_live, cloud_removed = ids(cloud_db)
    for ident in sorted((pc_live & cloud_removed) | (cloud_live & pc_removed)):
        conflict("พบสถานะลบขัดแย้ง: " + ident)
    for dbfile in (local_db, cloud_db):
        for path, parts, expected in _rows(dbfile):
            _stop(cancel)
            key = path.casefold()
            prior = assets.get(key)
            if prior is not None and prior != (path, parts, expected):
                conflict("ข้อมูลไฟล์สองฐานขัดแย้ง: " + path)
            else:
                assets[key] = (path, parts, expected)

    for path, parts, expected in assets.values():
        _stop(cancel)
        src, dst = _file(source, parts), _file(dest, parts)
        stats["total"] += 1
        a = _digest(src, cancel) if src.is_file() else None
        b = _digest(dst, cancel) if dst.is_file() else None
        if (a is not None and a != expected) or (b is not None and b != expected) or (a is None and b is None):
            conflict("ไฟล์ขาดหรือเปลี่ยนจากฐาน: " + path)
        elif a is not None and b is not None:
            stats["identical"] += 1
        else:
            stats["missing"] += 1
            plan.append((src, dst, dest, expected, "pushed") if a is not None
                        else (dst, src, source, expected, "pulled"))
        if progress and stats["total"] % 20 == 0:
            progress(dict(stats))
    if fingerprints() != baseline:
        raise ValueError("ฐาน PC หรือ Online เปลี่ยนระหว่างตรวจ · ไม่ซิงก์")
    if not copy or stats["conflict"]:
        return stats
    for src, dst, target_root, expected, direction in plan:
        _copy_asset(src, dst, target_root, expected, cancel)
        stats["copied"] += 1
        stats[direction] += 1
        if progress:
            progress(dict(stats))
    if fingerprints() != baseline:
        raise ValueError("ฐานเปลี่ยนระหว่างซิงก์ · เก็บไฟล์ที่ตรวจแล้วไว้ ตรวจใหม่ก่อนส่งฐาน")
    return stats


def stage_import(home, source_songs, drive_root, *, cancel=None, pull_missing=False, progress=None):
    """Validate a Drive snapshot against independent PC media before activation.

    Never replace the active PC DB. The caller records pending settings only
    after success; local_master.activate handles backup and restart activation.
    """
    from .local_master import snapshot, _catalog_fingerprint, _prepare_replacement
    home = Path(home).resolve(strict=True)
    source = Path(source_songs).resolve(strict=True)
    root = Path(inspect_layout(drive_root)["root"]).resolve(strict=True)
    if not source.is_dir():
        raise ValueError("ไม่พบคลังเพลง PC")
    incoming = root / "DB" / "songs.sqlite3"
    validate_shared(root, incoming)
    dbdir = home / "DB"
    dbdir.mkdir(exist_ok=True)
    _safe_path(home, dbdir)
    pending = dbdir / ".online-pending.sqlite3"
    _safe_path(home, pending)
    previous = _catalog_fingerprint(pending, cancel)
    if previous is not None:
        # The builder retains its previous stage after activation. It is safe
        # to replace only a stage whose generation is already active.
        active = dbdir / "songs.sqlite3"
        if not active.is_file():
            raise ValueError("มีฐานรอเปิดอยู่แล้ว · เปิดโปรแกรมใหม่ก่อน")
        def generation_of(file):
            with closing(sqlite3.connect(file.as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
                result = db.execute("SELECT value FROM catalog_meta WHERE key='generation'").fetchone()
                return result[0] if result else None
        if not generation_of(pending) or generation_of(pending) != generation_of(active):
            raise ValueError("มีฐานรอเปิดอยู่แล้ว · เปิดโปรแกรมใหม่ก่อน")
    temporary = dbdir / (".portable-import-" + secrets.token_hex(16) + ".sqlite3")
    try:
        _stop(cancel)
        snapshot(incoming, temporary)
        validate_shared(home, temporary)
        if pull_missing:
            result = _sync_assets(temporary, (root / "SONGS").resolve(strict=True),
                                  source, copy=True, cancel=cancel, progress=progress)
            if result["conflict"]:
                raise ValueError("ไฟล์เพลง PC ขัดแย้งกับ Online · ไม่เขียนทับ ไม่เปิดฐาน")
        count = 0
        for path, parts, expected in _rows(temporary):
            _stop(cancel)
            media = _file(source, parts)
            if not media.is_file() or _digest(media, cancel) != expected:
                raise ValueError("เพลง PC ไม่ตรงกับฐาน Online: " + path)
            count += 1
        if not count:
            raise ValueError("ฐานเพลงว่าง · ไม่เปิดแทนฐาน PC")
        with closing(sqlite3.connect(temporary.as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
            generation = db.execute("SELECT value FROM catalog_meta WHERE key='generation'").fetchone()
        if not generation or not generation[0]:
            raise ValueError("ฐาน Online ไม่มี generation")
        _stop(cancel)
        if previous is None:
            _publish_exclusive(temporary, pending)
        else:
            if _catalog_fingerprint(pending, cancel) != previous:
                raise ValueError("ฐานรอเปิดเปลี่ยนระหว่างนำเข้า")
            _prepare_replacement(pending)
            _stop(cancel)
            os.replace(temporary, pending)
        return dict(root=str(home), generation=generation[0],
                    source_songs=str(source), local_only=True)
    finally:
        temporary.unlink(missing_ok=True)
