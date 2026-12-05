"""Non-destructive two-way shared-v1 catalog reconciliation.

Prepare a verified candidate only. Never activate, upload, delete media, or
replace either authoritative snapshot. A common baseline must be supplied
explicitly for resolving edits; absence alone is never evidence of deletion.
"""
from contextlib import closing
from pathlib import Path
import json
import secrets
import sqlite3

from .local_master import _catalog_fingerprint
from .portable_catalog_sync import _asset_refs, _rows, _file, _digest, _stop
from .shared_catalog_builder import SCHEMA, MAX_SQLITE_BYTES, _pc_id
from .shared_song_library import validate_shared, SharedSongLibrary
from .shared_drive_layout import inspect as inspect_layout
from .shared_drive_sync import _safe_path, _publish_exclusive

ABSENT = object()
REMOVED = ("removed",)


def _fingerprint(file, cancel):
    if file.is_symlink() or getattr(file, "is_junction", lambda: False)():
        raise ValueError("ฐานเป็นลิงก์ที่ไม่ปลอดภัย")
    for suffix in ("-wal", "-shm", "-journal"):
        side = file.with_name(file.name + suffix)
        if side.exists() or side.is_symlink():
            raise ValueError("ฐาน SQLite มี journal ค้าง · ไม่รวมฐาน")
    value = _catalog_fingerprint(file, cancel)
    if value is None:
        raise ValueError("ไม่พบฐาน SQLite ที่เลือก")
    return value


def _schema_columns():
    with closing(sqlite3.connect(":memory:")) as db:
        db.executescript(SCHEMA)
        return tuple(row[1] for row in db.execute("PRAGMA table_info(songs)"))


def _normalized(row):
    # Compare full indexed data plus payload, except ordering and Drive binding.
    # A file ID is root-specific and not evidence of a user metadata edit.
    copy = dict(row)
    copy.pop("ordinal")
    doc = json.loads(copy["payload"])
    doc.pop("pendingDriveLink", None)
    for asset in _asset_refs(doc):
        asset.pop("fileId", None)
        if isinstance(asset.get("size"), str) and asset["size"].isascii() and asset["size"].isdecimal():
            asset["size"] = int(asset["size"])
        if isinstance(asset.get("md5Checksum"), str):
            asset["md5Checksum"] = asset["md5Checksum"].lower()
    copy["payload"] = doc
    return copy


def _load(root, path, columns, cancel):
    validate_shared(root, path)
    entries = {}
    with closing(sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA trusted_schema=OFF")
        db.execute("PRAGMA query_only=ON")
        if set(columns) != {row[1] for row in db.execute("PRAGMA table_info(songs)")}:
            raise ValueError("คอลัมน์ฐานร่วมไม่ตรงกัน · ไม่รวมฐาน")
        for record in db.execute("SELECT " + ",".join(columns) + " FROM songs"):
            _stop(cancel)
            row = dict(record)
            ident = row["web_song_id"]
            payload = json.loads(row["payload"])
            if (not isinstance(ident, str) or not ident or row["id"] != _pc_id(ident)
                    or payload.get("webSongId") != ident
                    or SharedSongLibrary._safe_parts(row["path"]) is None):
                raise ValueError("รหัสหรือพาธเพลงไม่ตรงมาตรฐาน")
            entries[ident] = ("live", _normalized(row), row)
        for (ident,) in db.execute("SELECT web_song_id FROM removed_songs"):
            _stop(cancel)
            if not isinstance(ident, str) or not ident or ident in entries:
                raise ValueError("สถานะลบขัดแย้งในฐาน")
            entries[ident] = REMOVED
    # Check all asset paths, sizes and checksums, including NCN companions.
    for _ in _rows(path):
        _stop(cancel)
    return entries


def _same(a, b):
    if a is ABSENT or b is ABSENT:
        return a is b
    return a[:2] == b[:2]


def _choose(a, b, base, *, allow_removals):
    if _same(a, b):
        if a is ABSENT and base == REMOVED:
            return REMOVED  # Retain a known tombstone even after both rebuilds.
        if a is ABSENT and base is not ABSENT:
            return None
        if base == REMOVED and a is not ABSENT and a != REMOVED:
            return None
        if a == REMOVED and base is not ABSENT and base != REMOVED and not allow_removals:
            return None
        return a
    if base is ABSENT:
        # First contact: additive union only. No preference for either author.
        if a is ABSENT:
            return b
        if b is ABSENT:
            return a
        return None
    if a is ABSENT or b is ABSENT:
        # A missing row may mean an incomplete inventory, not a deletion.
        return None
    if _same(a, base):
        chosen = b
    elif _same(b, base):
        chosen = a
    else:
        return None
    if chosen == REMOVED and not allow_removals:
        return None
    if base == REMOVED and chosen != REMOVED:
        return None  # Never silently resurrect an explicitly removed ID.
    return chosen


def reconcile(home, source_songs, drive_root, *, baseline=None, stage=False,
              allow_removals=False, cancel=None):
    """Return a conflict report; stage=True creates a new candidate in App/DB.

    Explicit common-baseline input is for a future verified checkpoint flow.
    Without it only compatible additions and matching rows can be reconciled.
    Both selected media roots must already contain the candidate's assets.
    """
    home = Path(home).resolve(strict=True)
    source = Path(source_songs).resolve(strict=True)
    root = Path(inspect_layout(drive_root)["root"]).resolve(strict=True)
    drive_songs = (root / "SONGS").resolve(strict=True)
    local, cloud = home / "DB/songs.sqlite3", root / "DB/songs.sqlite3"
    if not source.is_dir() or not drive_songs.is_dir() or local.samefile(cloud):
        raise ValueError("ต้องเลือกฐาน PC และ Drive ที่แยกกัน")
    if source != drive_songs and (source in drive_songs.parents or drive_songs in source.parents):
        raise ValueError("คลังเพลงซ้อนกัน · ไม่รวมฐาน")
    for dbroot, path in ((home, local), (root, cloud)):
        _safe_path(dbroot, path)
        if getattr(path.parent, "is_junction", lambda: False)():
            raise ValueError("โฟลเดอร์ฐานเป็นลิงก์")
    paths = [local, cloud]
    if baseline is not None:
        baseline = Path(baseline).absolute()
        if baseline.samefile(local) or baseline.samefile(cloud):
            raise ValueError("ฐานอ้างอิงต้องเป็นสำเนารอบที่ซิงก์สำเร็จ ไม่ใช่ฐานปัจจุบัน")
        paths.append(baseline)
    def stamps():
        return tuple(_fingerprint(path, cancel) for path in paths)
    before = stamps()
    columns = _schema_columns()
    pc = _load(home, local, columns, cancel)
    online = _load(root, cloud, columns, cancel)
    prior = _load(baseline.parent, baseline, columns, cancel) if baseline is not None else {}
    live, removed, conflicts = [], [], []
    stats = dict(pc_only=0, cloud_only=0, matching=0, resolved=0)
    used = {"id": {}, "path": {}, "midi_md5": {}}
    for ident in sorted(pc.keys() | online.keys() | prior.keys()):
        _stop(cancel)
        a, b, old = (data.get(ident, ABSENT) for data in (pc, online, prior))
        chosen = _choose(a, b, old, allow_removals=allow_removals)
        if chosen is None:
            conflicts.append((ident, "different edits, removal, or missing baseline row"))
            continue
        if chosen is ABSENT:
            continue
        if _same(a, b):
            stats["matching"] += 1
        elif a is ABSENT:
            stats["cloud_only"] += 1
        elif b is ABSENT:
            stats["pc_only"] += 1
        else:
            stats["resolved"] += 1
        if chosen == REMOVED:
            removed.append(ident)
            continue
        row = dict(chosen[2])
        for key, known in used.items():
            value = row[key]
            if value is None:
                continue
            if isinstance(value, str):
                value = value.casefold()
            if value in known:
                conflicts.append((ident, "duplicate " + key + ": " + known[value]))
            known[value] = ident
        # Remove all account-specific bindings; Web/APK must verify each
        # portable asset against the currently authorized library.
        payload = json.loads(row["payload"])
        for asset in _asset_refs(payload):
            asset["fileId"] = ""
        payload["pendingDriveLink"] = True
        row["payload"] = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
        row["ordinal"] = len(live)
        live.append(row)
    live_ids = {row["id"] for row in live}
    for row in live:
        if row["duplicate_of"] and row["duplicate_of"] not in live_ids:
            conflicts.append((row["web_song_id"], "duplicate keeper missing"))
    report = dict(stats, songs=len(live), removed=len(removed),
                  conflict_count=len(conflicts), conflicts=conflicts[:50],
                  candidate=None, cloud_verified=False)
    if stamps() != before:
        raise ValueError("ฐานเปลี่ยนระหว่างตรวจ · กรุณาตรวจใหม่")
    if conflicts or not stage:
        return report
    if not live:
        raise ValueError("ฐานผลรวมว่าง · ไม่สร้างฐาน")
    # Do not write an arbitrary user-selected path or replace a prior candidate.
    nonce = secrets.token_hex(16)
    temporary = local.parent / (".reconcile-" + nonce + ".part")
    candidate = local.parent / ("reconciled-" + nonce + ".sqlite3")
    _safe_path(home, temporary)
    _safe_path(home, candidate)
    try:
        with temporary.open("xb"):
            pass
        with closing(sqlite3.connect(temporary)) as db:
            db.executescript(SCHEMA)
            db.executemany("INSERT INTO catalog_meta VALUES (?,?)", {
                "format": "xstage-sqlite3-v1", "schemaVersion": "1",
                "kind": "snapshot", "generation": nonce,
                "pcSchema": "shared-v1", "pathBase": "SONGS",
            }.items())
            query = "INSERT INTO songs(" + ",".join(columns) + ") VALUES (" + ",".join("?" for _ in columns) + ")"
            for row in live:
                _stop(cancel)
                db.execute(query, tuple(row[key] for key in columns))
            db.executemany("INSERT INTO removed_songs VALUES (?)", ((ident,) for ident in removed))
            db.commit()
            if db.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise ValueError("SQLite ผลรวมไม่สมบูรณ์")
        if temporary.stat().st_size > MAX_SQLITE_BYTES:
            raise ValueError("ฐานผลรวมใหญ่เกินขอบเขต Online")
        validate_shared(home, temporary)
        for path, parts, expected in _rows(temporary):
            _stop(cancel)
            for media_root in dict.fromkeys((source, drive_songs)):
                media = _file(media_root, parts)
                if not media.is_file() or _digest(media, cancel) != expected:
                    raise ValueError("ไฟล์เพลงยังไม่ตรงกันทั้งสองคลัง: " + path)
        if stamps() != before:
            raise ValueError("ฐานเปลี่ยนระหว่างสร้างผลรวม · ไม่เผยแพร่")
        _stop(cancel)
        _publish_exclusive(temporary, candidate)
        report["candidate"] = str(candidate)
        return report
    finally:
        temporary.unlink(missing_ok=True)
