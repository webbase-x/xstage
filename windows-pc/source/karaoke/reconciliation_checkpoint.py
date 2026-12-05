"""Local, library-scoped reconciliation checkpoints and explicit activation.

Drive for desktop is asynchronous: a matching local mounted snapshot is not
proof of remote Cloud publication. Never auto-export or remove media.
"""
from pathlib import Path
from contextlib import closing
import hashlib
import json
import os
import secrets
import sqlite3

from .catalog_reconciliation import _fingerprint, _load, _same, _schema_columns, reconcile
from .local_master import snapshot, _prepare_replacement
from .portable_catalog_sync import _rows, _file, _digest, _stop
from .shared_drive_sync import _safe_path, _publish_exclusive
from .shared_song_library import validate_shared
from .shared_drive_layout import inspect as inspect_layout


def _scope(home, source, drive):
    home = Path(home).resolve(strict=True)
    source = Path(source).resolve(strict=True)
    root = Path(inspect_layout(drive)["root"]).resolve(strict=True)
    dbdir = home / "DB"
    for base, path in ((home, dbdir), (root, root / "DB")):
        _safe_path(base, path)
        if getattr(path, "is_junction", lambda: False)():
            raise ValueError("โฟลเดอร์ฐานเป็นลิงก์")
    if not source.is_dir() or not dbdir.is_dir():
        raise ValueError("ไม่พบคลังหรือฐาน PC")
    # Include filesystem identities so a different mounted library at the
    # same path cannot silently inherit the previous checkpoint.
    material = []
    for path in (home, source, root):
        stat = path.stat()
        material.append((os.path.normcase(str(path)), stat.st_dev, stat.st_ino))
    key = hashlib.sha256(json.dumps(material).encode("utf8")).hexdigest()
    return home, source, root, key


def _checkpoint(home, key):
    return home / "DB" / (".reconcile-baseline-" + key + ".sqlite3")


def _dbs(home, root):
    return home / "DB/songs.sqlite3", root / "DB/songs.sqlite3"


def _meta(path, key):
    with closing(sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)) as db:
        db.execute("PRAGMA trusted_schema=OFF")
        row = db.execute("SELECT value FROM catalog_meta WHERE key=?", (key,)).fetchone()
        return row[0] if row else None


def _verify_media(path, roots, cancel):
    for name, parts, expected in _rows(path):
        _stop(cancel)
        for root in dict.fromkeys(roots):
            media = _file(root, parts)
            if not media.is_file() or _digest(media, cancel) != expected:
                raise ValueError("ไฟล์เพลงยังไม่ตรงฐาน: " + name)


def remember_if_equal(home, source, drive, *, cancel=None):
    """Advance the baseline only when both validated snapshots agree.

    Returns None on divergence. A canceled or failed run leaves the old
    checkpoint intact. No live catalog or Drive file is modified.
    """
    home, source, root, key = _scope(home, source, drive)
    pc, cloud = _dbs(home, root)
    for base, path in ((home, pc), (root, cloud)):
        _safe_path(base, path)
    before = tuple(_fingerprint(p, cancel) for p in (pc, cloud))
    columns = _schema_columns()
    left, right = _load(home, pc, columns, cancel), _load(root, cloud, columns, cancel)
    if left.keys() != right.keys() or any(not _same(left[k], right[k]) for k in left):
        return None
    if not left:
        return None
    target = _checkpoint(home, key)
    _safe_path(home, target)
    existing = _fingerprint(target, cancel) if target.exists() else None
    if existing is not None:
        if _meta(target, "reconcileScope") != key:
            raise ValueError("ฐานอ้างอิงไม่ตรงคลัง")
        prior = _load(home, target, columns, cancel)
        # Avoid rolling back a known tombstone even if both catalogs were
        # independently rebuilt without removed_songs.
        for ident, entry in prior.items():
            if entry == ("removed",) and left.get(ident) != entry:
                raise ValueError("ฐานปัจจุบันสูญเสียสถานะลบเดิม · ตรวจสอบก่อนซิงก์")
        if prior.keys() == left.keys() and all(_same(prior[k], left[k]) for k in left):
            if tuple(_fingerprint(p, cancel) for p in (pc, cloud)) != before:
                raise ValueError("ฐานเปลี่ยนระหว่างตรวจ")
            return target
    _verify_media(pc, (source, root / "SONGS"), cancel)
    temp = target.with_name(".reconcile-checkpoint-" + secrets.token_hex(16) + ".part")
    try:
        with temp.open("xb"):
            pass
        snapshot(pc, temp)
        with closing(sqlite3.connect(temp)) as db:
            db.execute("INSERT OR REPLACE INTO catalog_meta VALUES ('reconcileScope',?)", (key,))
            db.commit()
        validate_shared(home, temp)
        if tuple(_fingerprint(p, cancel) for p in (pc, cloud)) != before:
            raise ValueError("ฐานเปลี่ยนระหว่างบันทึกฐานอ้างอิง")
        _stop(cancel)
        if existing is None:
            _publish_exclusive(temp, target)
        else:
            if _fingerprint(target, cancel) != existing:
                raise ValueError("ฐานอ้างอิงเปลี่ยนระหว่างตรวจ")
            _prepare_replacement(target)
            os.replace(temp, target)
        return target
    finally:
        temp.unlink(missing_ok=True)


def prepare(home, source, drive, *, cancel=None, allow_removals=False):
    """Use only a checkpoint belonging to the currently selected library."""
    home, source, root, key = _scope(home, source, drive)
    pc, cloud = _dbs(home, root)
    before = tuple(_fingerprint(p, cancel) for p in (pc, cloud))
    checkpoint = remember_if_equal(home, source, root, cancel=cancel)
    if checkpoint is not None:
        return dict(conflict_count=0, conflicts=[], candidate=None, unchanged=True,
                    baseline=str(checkpoint), cloud_verified=False)
    baseline = _checkpoint(home, key)
    _safe_path(home, baseline)
    if baseline.exists():
        _fingerprint(baseline, cancel)
        if _meta(baseline, "reconcileScope") != key:
            raise ValueError("ฐานอ้างอิงไม่ตรงคลัง")
    else:
        baseline = None
    report = reconcile(home, source, root, baseline=baseline, stage=True,
                       allow_removals=allow_removals, cancel=cancel)
    if tuple(_fingerprint(p, cancel) for p in (pc, cloud)) != before:
        raise ValueError("ฐานเปลี่ยนระหว่างเตรียมผลรวม · ตรวจใหม่")
    if report["candidate"]:
        candidate = Path(report["candidate"])
        report["ticket"] = dict(scope=key, drive=str(root), source=str(source),
                                candidate=candidate.name,
                                allow_removals=bool(allow_removals),
                                revisions=[list(item) for item in before],
                                candidate_revision=list(_fingerprint(candidate, cancel)))
    return report


def queue_activation(home, source, drive, ticket, *, cancel=None):
    """Called only after explicit consent; preserve both active DBs."""
    home, source, root, key = _scope(home, source, drive)
    pc, cloud = _dbs(home, root)
    if ticket.get("scope") != key or ticket.get("drive") != str(root) or ticket.get("source") != str(source):
        raise ValueError("คลังที่เลือกเปลี่ยน · ไม่เปิดฐาน")
    name = ticket.get("candidate")
    if not isinstance(name, str) or Path(name).name != name or not name.startswith("reconciled-") or not name.endswith(".sqlite3"):
        raise ValueError("ชื่อฐานผลรวมไม่ถูกต้อง")
    candidate = pc.parent / name
    _safe_path(home, candidate)
    if list(_fingerprint(candidate, cancel)) != ticket.get("candidate_revision"):
        raise ValueError("ฐานผลรวมเปลี่ยน · ไม่เปิดฐาน")
    if [list(_fingerprint(p, cancel)) for p in (pc, cloud)] != ticket.get("revisions"):
        raise ValueError("ฐาน PC หรือ Drive เปลี่ยน · ไม่เปิดฐาน")
    validate_shared(home, candidate)
    _verify_media(candidate, (source, root / "SONGS"), cancel)
    pending = pc.with_name(".online-pending.sqlite3")
    _safe_path(home, pending)
    old = _fingerprint(pending, cancel) if pending.exists() else None
    if old is not None and _meta(pending, "generation") != _meta(pc, "generation"):
        raise ValueError("มีฐานอื่นรอเปิดอยู่แล้ว")
    temporary = pc.parent / (".reconcile-activation-" + secrets.token_hex(16) + ".part")
    try:
        with temporary.open("xb"):
            pass
        snapshot(candidate, temporary)
        validate_shared(home, temporary)
        if [list(_fingerprint(p, cancel)) for p in (pc, cloud)] != ticket["revisions"] or list(_fingerprint(candidate, cancel)) != ticket["candidate_revision"]:
            raise ValueError("ฐานเปลี่ยนระหว่างเตรียมเปิดใช้")
        _stop(cancel)
        if old is None:
            _publish_exclusive(temporary, pending)
        else:
            if _fingerprint(pending, cancel) != old:
                raise ValueError("ฐานรอเปิดเปลี่ยน")
            _prepare_replacement(pending)
            os.replace(temporary, pending)
        return dict(root=str(home), source_songs=str(source), local_only=True,
                    generation=_meta(pending, "generation"), reconcile_ticket=dict(ticket),
                    pending_revision=list(_fingerprint(pending, cancel)))
    finally:
        temporary.unlink(missing_ok=True)


def verify_activation(home, settings, pending):
    """Restart guard: no activation against a changed or revoked selection."""
    ticket = pending["reconcile_ticket"]
    from .library_setup import remembered_drive_root
    selected = remembered_drive_root(settings)
    if not selected:
        raise ValueError("ไม่ได้เลือกคลัง Drive · ไม่เปิดฐานผลรวม")
    home, source, root, key = _scope(home, pending["source_songs"], selected)
    pc, cloud = _dbs(home, root)
    if key != ticket["scope"] or str(root) != ticket["drive"]:
        raise ValueError("คลัง Drive เปลี่ยน · ไม่เปิดฐานผลรวม")
    if [list(_fingerprint(p, None)) for p in (pc, cloud)] != ticket["revisions"]:
        raise ValueError("ฐาน PC หรือ Drive เปลี่ยน · ไม่เปิดฐานผลรวม")
    stage = pc.with_name(".online-pending.sqlite3")
    if list(_fingerprint(stage, None)) != pending["pending_revision"]:
        raise ValueError("ฐานรอเปิดเปลี่ยน · ไม่เปิดฐานผลรวม")
    _verify_media(stage, (source, root / "SONGS"), None)
