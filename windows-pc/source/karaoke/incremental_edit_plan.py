"""Plan two-way file edits against the last common checkpoint.

Never overwrite or delete files here. A changed file can be propagated only
after a verified old revision and a separate explicit replacement operation.
A missing path alone is not a deletion. Tombstones affect catalogs only.
"""
import json
import os
import secrets

from .catalog_reconciliation import _fingerprint, _load, _schema_columns, _choose, ABSENT, REMOVED, reconcile
from .reconciliation_checkpoint import _scope, _checkpoint, _dbs, _meta
from .portable_catalog_sync import _rows, _file, _digest, _stop, _copy_asset
from .shared_drive_sync import _safe_path
from .shared_song_library import SharedSongLibrary


def _assets(path):
    return {name.casefold(): (name, tuple(parts), expected)
            for name, parts, expected in _rows(path)}


def inspect_incremental(home, source, drive, *, cancel=None, allow_removals=False):
    """Dry-run classification, including actual bytes and catalog conflicts.

    'replacement' entries need explicit consent and preserved original bytes
    before any write. 'removed' entries never request a physical deletion.
    """
    home, source, root, scope = _scope(home, source, drive)
    pc, cloud = _dbs(home, root)
    baseline = _checkpoint(home, scope)
    for base, path in ((home, pc), (root, cloud), (home, baseline)):
        _safe_path(base, path)
    if not baseline.is_file() or _meta(baseline, "reconcileScope") != scope:
        raise ValueError("ยังไม่มีฐานอ้างอิงร่วมของคลังนี้ · ซิงก์ฐานให้ตรงกันก่อน")
    paths = (pc, cloud, baseline)
    before = tuple(_fingerprint(p, cancel) for p in paths)
    columns = _schema_columns()
    records = [_load(base, path, columns, cancel) for base, path in
               ((home, pc), (root, cloud), (home, baseline))]
    catalog = reconcile(home, source, root, baseline=baseline, stage=False,
                        allow_removals=allow_removals, cancel=cancel)
    a, b, prior = map(_assets, paths)
    desired_assets = {}
    # Determine desired media from the actual chosen rows. A sidecar shared
    # by two selected rows must have the same checksum and exact path.
    from .portable_catalog_sync import _asset_refs
    for ident in sorted(set().union(*(entry.keys() for entry in records))):
        _stop(cancel)
        left, right, old = (entry.get(ident, ABSENT) for entry in records)
        chosen = _choose(left, right, old, allow_removals=allow_removals)
        if chosen is None or chosen is ABSENT or chosen == REMOVED:
            continue
        for ref in _asset_refs(json.loads(chosen[2]["payload"])):
            key = ref["path"].casefold()
            item = (ref["path"], tuple(SharedSongLibrary._safe_parts(ref["path"])[1:]),
                    (int(ref["size"]), ref["md5Checksum"].lower()))
            if key in desired_assets and desired_assets[key] != item:
                catalog["conflict_count"] += 1
            desired_assets[key] = item
    items = []
    stats = dict(unchanged=0, push=0, pull=0, replacement=0,
                 removed=0, conflict=0)
    for key in sorted(a.keys() | b.keys() | prior.keys() | desired_assets.keys()):
        _stop(cancel)
        left, right, old = (entries.get(key) for entries in (a,b,prior))
        desired = desired_assets.get(key)
        name, parts, _ = desired or left or right or old
        reason = ""
        replacement = False
        if desired is None:
            # Retired references are catalog-only. Never remove physical files,
            # including old paths from moves or explicit tombstones.
            action = "conflict" if catalog["conflict_count"] else "removed"
            reason = "catalog reference only; preserve all media"
            actual = (None, None)
        else:
            pc_file = _file(source, parts)
            drive_file = _file(root / "SONGS", parts)
            actual = tuple(_digest(path, cancel) if path.is_file() else None
                           for path in (pc_file, drive_file))
            expected = desired[2]
            if actual == (expected, expected):
                action = "unchanged"
            elif actual[0] == expected:
                action = "push"
            elif actual[1] == expected:
                action = "pull"
            else:
                action, reason = "conflict", "neither source matches selected revision"
            if action in ("push", "pull"):
                origin = left if action == "push" else right
                destination = actual[1] if action == "push" else actual[0]
                if origin != desired:
                    action, reason = "conflict", "source catalog does not authorize revision"
                elif destination is not None:
                    if old is not None and old[:2] == desired[:2] and destination == old[2]:
                        replacement = True
                        stats["replacement"] += 1
                        reason = "explicit replacement and backup required"
                    else:
                        action, reason = "conflict", "destination not at common revision"
        stats[action] += 1
        if action != "unchanged":
            items.append(dict(path=name, action=action, reason=reason,
                              replacement=replacement, actual=actual,
                              expected=desired[2] if desired else None))
    if tuple(_fingerprint(p, cancel) for p in paths) != before:
        raise ValueError("ฐานเปลี่ยนระหว่างตรวจ · กรุณาตรวจใหม่")
    return dict(stats, items=items, catalog_conflicts=catalog["conflict_count"],
                catalog_removals=catalog["removed"], cloud_verified=False,
                scope=scope, revisions=[list(item) for item in before])


def apply_incremental(home, source, drive, plan, *, allow_removals=False,
                      allow_replacements=False, cancel=None, progress=None):
    """Apply an explicitly approved, rechecked plan; never delete media.

    Every overwritten file is copied and verified in App/DB first. On
    cancellation, completed files and backups remain; the next inspection
    detects matching bytes and avoids copying them again. Drive desktop
    cannot guarantee remote atomicity, so cloud_verified remains false.
    """
    fresh = inspect_incremental(home, source, drive, cancel=cancel,
                                allow_removals=allow_removals)
    if fresh != plan:
        raise ValueError("รายการเปลี่ยนหลังตรวจ · ตรวจใหม่ก่อนซิงก์")
    if fresh["conflict"] or fresh["catalog_conflicts"]:
        raise ValueError("พบ Conflict · ไม่คัดลอกไฟล์")
    if fresh["replacement"] and not allow_replacements:
        raise ValueError("ต้องยืนยันการสำรองและแทนที่ไฟล์ที่แก้ไข")
    home, source, root, scope = _scope(home, source, drive)
    pc, cloud = _dbs(home, root)
    paths = (pc, cloud, _checkpoint(home, scope))
    def file_stamp(path):
        _stop(cancel)
        _safe_path(home if path != cloud else root, path)
        if any(path.with_name(path.name + suffix).exists() or
               path.with_name(path.name + suffix).is_symlink()
               for suffix in ("-wal", "-shm", "-journal")):
            raise ValueError("ฐานมี journal ค้าง · หยุดซิงก์")
        stat = path.stat()
        return stat.st_dev, stat.st_ino, stat.st_size, stat.st_mtime_ns, stat.st_ctime_ns
    stamps = tuple(file_stamp(p) for p in paths)
    def verify_revisions(*, full=False):
        if (tuple(file_stamp(p) for p in paths) != stamps or
                (full and [list(_fingerprint(p, cancel)) for p in paths] != plan["revisions"])):
            raise ValueError("ฐานเปลี่ยนระหว่างซิงก์ · เก็บไฟล์ที่สำรองไว้")
    verify_revisions(full=True)
    stats = dict(pushed=0, pulled=0, replaced=0, backups=[], cloud_verified=False)
    for item in fresh["items"]:
        _stop(cancel)
        direction = item["action"]
        if direction not in ("push", "pull"):
            continue
        parts = SharedSongLibrary._safe_parts(item["path"])[1:]
        from_root, to_root = (source, root / "SONGS") if direction == "push" else (root / "SONGS", source)
        src, dst = _file(from_root, parts), _file(to_root, parts)
        expected = item["expected"]
        old = item["actual"][1 if direction == "push" else 0]
        verify_revisions()
        if not src.is_file() or _digest(src, cancel) != expected:
            raise ValueError("ต้นทางเปลี่ยนระหว่างซิงก์")
        if not item["replacement"]:
            _copy_asset(src, dst, to_root, expected, cancel)
        else:
            if not dst.is_file() or _digest(dst, cancel) != old:
                raise ValueError("ปลายทางเปลี่ยนระหว่างซิงก์")
            nonce = secrets.token_hex(16)
            backup = home / "DB" / ("media-backup-" + nonce + ".bak")
            stage = dst.with_name(".xstage-replace-" + nonce + ".part")
            _safe_path(home, backup)
            _safe_path(to_root, stage)
            try:
                _copy_asset(dst, backup, home, old, cancel)
                with backup.with_suffix(".json").open("x", encoding="utf8") as manifest:
                    json.dump(dict(path=item["path"], destination=str(dst), size=old[0],
                                   md5=old[1], scope=scope), manifest, ensure_ascii=False)
                    manifest.flush()
                    os.fsync(manifest.fileno())
                stats["backups"].append(str(backup))
                _copy_asset(src, stage, to_root, expected, cancel)
                verify_revisions()
                _stop(cancel)
                if _digest(dst, cancel) != old or _digest(src, cancel) != expected:
                    raise ValueError("ไฟล์เปลี่ยนก่อนแทนที่ · เก็บสำรองไว้")
                _safe_path(to_root, dst)
                os.replace(stage, dst)
                stats["replaced"] += 1
            finally:
                stage.unlink(missing_ok=True)
        stats["pushed" if direction == "push" else "pulled"] += 1
        if progress:
            progress(dict(stats))
    verify_revisions(full=True)
    return stats
