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


def _rows(dbfile):
    with closing(sqlite3.connect(dbfile.as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
        for path, payload in db.execute("SELECT path,payload FROM songs ORDER BY ordinal"):
            parts = SharedSongLibrary._safe_parts(path)
            if parts is None:
                raise ValueError("พาธไม่ปลอดภัย: " + str(path))
            row = json.loads(payload)
            media = row.get("xmid") or row.get("xsk")
            if not isinstance(media, dict) or media.get("path") != path:
                raise ValueError("ไม่รองรับการส่งไฟล์ประเภทนี้โดยอัตโนมัติ: " + path)
            size, digest = media.get("size"), str(media.get("md5Checksum", "")).lower()
            if type(size) is not int or size < 1 or len(digest) != 32 or any(c not in "0123456789abcdef" for c in digest):
                raise ValueError("ข้อมูลตรวจสอบไฟล์ไม่ครบ: " + path)
            yield path, parts[1:], (size, digest)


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
            raise ValueError("เพลงต้นทางไม่ตรงกับฐาน PC: " + path)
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
            stats["copied"] += 1
            if progress:
                progress(dict(stats))
        finally:
            tmp.unlink(missing_ok=True)
    return stats
