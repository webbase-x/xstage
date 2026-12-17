"""Read the *existing* Karaoke Online SQLite file from Google Drive for desktop.

The Online schema is deliberately different from Karaoke PC's local runtime
schema. Never pass it to SongLibrary (which runs DDL/WAL migrations).
This adapter opens DB/songs.sqlite3 read-only and never writes SQLite sidecars.
"""
from __future__ import annotations

import json
from contextlib import closing
import sqlite3
from pathlib import Path, PurePosixPath
from .shared_drive_layout import shared_profile_folder_id

ROOT_NAME = "XStageKaraoke"
FORMAT = "xstage-sqlite3-v1"
MAX_ROWS = 200


def _linked(path):
    return path.is_symlink() or getattr(path, "is_junction", lambda: False)()


def shared_root(value):
    root = Path(value).expanduser()
    if root.name == "DB":
        root = root.parent
    if not root.is_dir() or _linked(root) or root.name in ("", ".", ".."):
        raise ValueError("เลือกโฟลเดอร์หลักที่ใช้งานจริงบน Google Drive for desktop")
    root = root.resolve(strict=True)
    # A known retired identity must never be opened, even on manual selection.
    shared_profile_folder_id(root, reject_retired=True)
    required = ("SONGS", "DB")
    if any(not (root / item).is_dir() or _linked(root / item)
           or (root / item).resolve(strict=True).parent != root for item in required):
        raise ValueError("คลังที่เลือกต้องมีโครงสร้าง SONGS และ DB; ตั้งค่าโฟลเดอร์ก่อน")
    db = root / "DB" / "songs.sqlite3"
    if not db.is_file() or _linked(db) or db.resolve(strict=True).parent != root / "DB":
        raise ValueError("ยังไม่มี DB/songs.sqlite3 บน Google Drive PC ห้ามสร้างฐานว่างแทน")
    return root


def _open_read_only(root, database=None):
    db_path = Path(database).resolve() if database is not None else root / "DB" / "songs.sqlite3"
    # Online publishes complete single-file snapshots; immutable read-only mode
    # prevents SQLite from creating -wal/-shm files in the shared Drive folder.
    db = sqlite3.connect(db_path.as_uri() + "?mode=ro&immutable=1", uri=True, timeout=5)
    try:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA query_only=ON")
        db.execute("PRAGMA trusted_schema=OFF")
    except BaseException:
        db.close()
        raise
    return db


def _validate(db):
    metadata = dict(db.execute("SELECT key,value FROM catalog_meta"))
    if metadata.get("format") != FORMAT or metadata.get("kind") != "snapshot" or metadata.get("schemaVersion") != "1":
        raise ValueError("ฐาน SQLite ไม่ตรงรูปแบบ Karaoke Online ที่รองรับ ไม่แก้ไขฐานอัตโนมัติ")
    columns = {row[1] for row in db.execute("PRAGMA table_info(songs)")}
    required = {"web_song_id", "code", "title", "artist", "source_format",
                "original_relative_path", "payload"}
    if not required.issubset(columns):
        raise ValueError("SQLite Online ไม่มีคอลัมน์จำเป็นครบ ไม่เปลี่ยนโครงสร้างฐาน")
    if db.execute("PRAGMA quick_check(1)").fetchone()[0] != "ok":
        raise ValueError("ฐานเพลง SQLite ไม่ผ่านการตรวจความสมบูรณ์")


def validate_snapshot(root_value):
    """Confirm the existing snapshot without creating a DB or SQLite sidecars."""
    root = shared_root(root_value)
    try:
        with closing(_open_read_only(root)) as db:
            _validate(db)
    except sqlite3.Error as exc:
        raise ValueError("ฐาน SQLite ยังไม่พร้อมหรือไม่ถูกต้อง · ตรวจการซิงก์ Google Drive") from exc
    return root


def summary(root_value):
    root = shared_root(root_value)
    with closing(_open_read_only(root)) as db:
        _validate(db)
        amount = db.execute("SELECT COUNT(*) FROM songs").fetchone()[0]
        duplicates = 0
        columns = {row[1] for row in db.execute("PRAGMA table_info(songs)")}
        if "midi_md5" in columns:
            duplicates = db.execute(
                "SELECT COUNT(*) FROM (SELECT midi_md5 FROM songs "
                "WHERE midi_md5 IS NOT NULL GROUP BY midi_md5 HAVING COUNT(*)>1)"
            ).fetchone()[0]
    return {"root": str(root), "database": str(root / "DB" / "songs.sqlite3"),
            "songs": amount, "duplicate_midi_groups": duplicates, "read_only": True}


def _local_media(root, relative, *, source_songs=None):
    """Resolve exact Online relative location, never guess by song title/code."""
    if not isinstance(relative, str) or not relative.strip() or chr(0) in relative:
        return None
    normalized = relative.replace(chr(92), "/")
    path = PurePosixPath(normalized)
    if path.is_absolute() or any(part in (".", "..") for part in path.parts):
        return None
    parts = list(path.parts)
    if parts and parts[0].upper() == "SONGS":
        parts.pop(0)
    if not parts or any(":" in part for part in parts):
        return None
    songs = Path(source_songs) if source_songs is not None else root / "SONGS"
    candidate = songs.joinpath(*parts)
    try:
        resolved = candidate.resolve(strict=True)
        if songs.resolve(strict=True) not in resolved.parents:
            return None
        if resolved.is_file() and not candidate.is_symlink():
            return str(resolved)
    except (OSError, RuntimeError):
        pass
    return None


def search(root_value, term="", limit=100):
    root = shared_root(root_value)
    limit = max(1, min(MAX_ROWS, int(limit)))
    term = str(term or "").strip()[:120]
    with closing(_open_read_only(root)) as db:
        _validate(db)
        if term:
            escaped = term.replace(chr(92), chr(92) * 2).replace("%", chr(92) + "%").replace("_", chr(92) + "_")
            pattern = "%" + escaped + "%"
            rows = db.execute(
                "SELECT web_song_id,code,title,artist,source_format,original_relative_path "
                "FROM songs WHERE code LIKE ? ESCAPE '\\' OR title LIKE ? ESCAPE '\\' "
                "OR artist LIKE ? ESCAPE '\\' ORDER BY title COLLATE NOCASE LIMIT ?",
                (pattern, pattern, pattern, limit)
            ).fetchall()
        else:
            rows = db.execute(
                "SELECT web_song_id,code,title,artist,source_format,original_relative_path "
                "FROM songs ORDER BY title COLLATE NOCASE LIMIT ?", (limit,)
            ).fetchall()
    result = []
    for row in rows:
        item = dict(row)
        item["local_path"] = _local_media(root, item["original_relative_path"])
        result.append(item)
    return result


def duplicate_report(root_value):
    """Read-only duplicate report; no deletion or destructive deduplication."""
    root = shared_root(root_value)
    with closing(_open_read_only(root)) as db:
        _validate(db)
        columns = {row[1] for row in db.execute("PRAGMA table_info(songs)")}
        if "midi_md5" not in columns:
            return []
        return [dict(row) for row in db.execute(
            "SELECT midi_md5,COUNT(*) AS copies FROM songs WHERE midi_md5 IS NOT NULL "
            "GROUP BY midi_md5 HAVING COUNT(*)>1 ORDER BY copies DESC LIMIT 100"
        )]
