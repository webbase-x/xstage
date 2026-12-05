"""Plan two-way file edits against the last common checkpoint.

Never overwrite or delete files here. A changed file can be propagated only
after a verified old revision and a separate explicit replacement operation.
A missing path alone is not a deletion. Tombstones affect catalogs only.
"""
from pathlib import Path

from .catalog_reconciliation import _fingerprint, _load, _schema_columns, reconcile
from .reconciliation_checkpoint import _scope, _checkpoint, _dbs, _meta
from .portable_catalog_sync import _rows, _file, _digest, _stop
from .shared_drive_sync import _safe_path


def _assets(path):
    return {name.casefold(): (name, tuple(parts), expected)
            for name, parts, expected in _rows(path)}


def _decide(left, right, old):
    """Return desired asset or conflict, without inferring a deletion."""
    if left == right:
        if left is None and old is not None:
            return "removed", None
        return "same", left
    if old is None:
        if left is None:
            return "pull", right
        if right is None:
            return "push", left
        return "conflict", None
    if left is None or right is None:
        return "conflict", None
    if left == old:
        return "pull", right
    if right == old:
        return "push", left
    return "conflict", None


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
    for base, path in ((home, pc), (root, cloud), (home, baseline)):
        _load(base, path, columns, cancel)
    catalog = reconcile(home, source, root, baseline=baseline, stage=False,
                        allow_removals=allow_removals, cancel=cancel)
    a, b, prior = map(_assets, paths)
    items = []
    stats = dict(unchanged=0, push=0, pull=0, replacement=0,
                 removed=0, conflict=0)
    for key in sorted(a.keys() | b.keys() | prior.keys()):
        _stop(cancel)
        left, right, old = (entries.get(key) for entries in (a,b,prior))
        action, desired = _decide(left, right, old)
        name, parts, _ = desired or left or right or old
        pc_file = _file(source, parts)
        drive_file = _file(root / "SONGS", parts)
        actual = tuple(_digest(path, cancel) if path.is_file() else None
                       for path in (pc_file, drive_file))
        reason = ""
        if action == "removed":
            # Only explicit, conflict-free catalog tombstones can advance.
            if not allow_removals or catalog["conflict_count"]:
                action, reason = "conflict", "unconfirmed catalog removal"
        elif action == "conflict":
            reason = "divergent asset revisions or incomplete inventory"
        else:
            expected = desired[2]
            if actual == (expected, expected):
                action = "unchanged"
            elif action == "same":
                if actual == (expected, None):
                    action = "push"
                elif actual == (None, expected):
                    action = "pull"
                else:
                    action, reason = "conflict", "missing or unexpected bytes"
            else:
                origin, destination = actual if action == "push" else actual[::-1]
                if origin != expected:
                    action, reason = "conflict", "source bytes differ from catalog"
                elif destination is not None:
                    if old is not None and destination == old[2]:
                        stats["replacement"] += 1
                        reason = "explicit replacement and backup required"
                    else:
                        action, reason = "conflict", "destination not at common revision"
        stats[action] += 1
        if action != "unchanged":
            items.append(dict(path=name, action=action, reason=reason,
                              old=old[2] if old else None,
                              expected=desired[2] if desired else None))
    if tuple(_fingerprint(p, cancel) for p in paths) != before:
        raise ValueError("ฐานเปลี่ยนระหว่างตรวจ · กรุณาตรวจใหม่")
    return dict(stats, items=items, catalog_conflicts=catalog["conflict_count"],
                catalog_removals=catalog["removed"], cloud_verified=False,
                scope=scope, revisions=[list(item) for item in before])
