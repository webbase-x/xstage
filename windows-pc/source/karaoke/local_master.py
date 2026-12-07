"""Local master catalog activation and non-destructive migration."""
from contextlib import closing
from pathlib import Path
import os
import hashlib
import logging
import secrets
import sqlite3
import tempfile
from .restore import copy_database, validate_sqlite_sidecars

def _safe(path):
    if path.is_symlink() or getattr(path, "is_junction", lambda: False)():
        raise ValueError("พาธฐานเพลงเป็นลิงก์ที่ไม่ปลอดภัย: " + str(path))

def master_path(home, data, *, installed=False):
    home, data = Path(home), Path(data)
    # --data-dir remains an isolated runtime/test/portable profile.
    return home / "DB" / "songs.sqlite3" if installed and data.resolve() == (home / "data").resolve() else data / "songs.sqlite3"

def kind(path):
    path = Path(path)
    _safe(path)
    if not path.exists():
        return None
    if not path.is_file():
        raise ValueError("พาธฐานเพลงไม่ใช่ไฟล์")
    validate_sqlite_sidecars(path.parent, (path.name,))
    with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as db:
        tables = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        if "catalog_meta" in tables:
            meta = dict(db.execute("SELECT key,value FROM catalog_meta"))
            if meta.get("pcSchema") == "shared-v1":
                return "online"
            raise ValueError("ไม่รู้จักโครงสร้างฐานเพลงร่วม")
        if "songs" in tables:
            return "pc"
        raise ValueError("ไม่รู้จักโครงสร้างฐานเพลง PC")

def _prepare_replacement(target):
    """Let SQLite checkpoint its own WAL; never unlink a user's journal."""
    target = Path(target)
    _safe(target.parent)
    _safe(target)
    validate_sqlite_sidecars(target.parent, (target.name,))
    sidecars = [target.with_name(target.name + suffix)
                for suffix in ("-wal", "-shm", "-journal")]
    if any(p.exists() for p in sidecars):
        if not target.is_file() or sidecars[2].exists():
            raise ValueError("ฐานปลายทางมี journal ค้าง · ไม่เขียนทับ")
        try:
            with closing(sqlite3.connect(target.resolve().as_uri() + "?mode=rw",
                                         uri=True, timeout=0.2)) as db:
                # A busy reader or writer must prevent replacement. A clean
                # read-only WAL session on Windows can leave valid sidecars
                # even after all handles have closed.
                busy, frames, copied = db.execute("PRAGMA wal_checkpoint(TRUNCATE)").fetchone()
                if busy or (frames >= 0 and copied != frames):
                    raise ValueError("ฐานปลายทางยังเปิดอยู่ · ไม่เขียนทับ")
                if db.execute("PRAGMA journal_mode=DELETE").fetchone()[0].lower() != "delete":
                    raise ValueError("ไม่สามารถปิด WAL อย่างปลอดภัย")
        except sqlite3.Error as error:
            raise ValueError("ฐานปลายทางยังเปิดอยู่หรือ WAL ไม่พร้อม · ไม่เขียนทับ") from error
    validate_sqlite_sidecars(target.parent, (target.name,))
    if any(p.exists() for p in sidecars):
        raise ValueError("ฐานปลายทางยังเปิดอยู่หรือมี journal ค้าง · ไม่เขียนทับ")


def snapshot(source, target):
    source, target = Path(source), Path(target)
    _safe(target.parent)
    _safe(target)
    target.parent.mkdir(parents=True, exist_ok=True)
    stage = target.with_name(".catalog-" + secrets.token_hex(16) + ".sqlite3")
    try:
        copy_database(source, stage)
        with closing(sqlite3.connect(stage)) as db:
            if db.execute("PRAGMA quick_check(1)").fetchone()[0] != "ok":
                raise ValueError("สำเนาฐานเพลงไม่สมบูรณ์")
            db.execute("PRAGMA journal_mode=DELETE")
        _prepare_replacement(target)
        _safe(target)
        os.replace(stage, target)
    finally:
        stage.unlink(missing_ok=True)

def _same_activated_snapshot(staged, local):
    """Avoid replacing an already activated, logically identical snapshot.

    SQLite backup can change header counters even when every SQL row agrees.
    Compare the full SQL projection, not just generation or raw file bytes.
    Refuse the shortcut if either database has active/recovery sidecars.
    """
    from itertools import zip_longest

    def has_sidecars(path):
        return any(p.exists() or p.is_symlink() for p in (
            path.with_name(path.name + suffix) for suffix in ("-wal", "-shm", "-journal")))

    if has_sidecars(staged) or has_sidecars(local):
        return False
    before = (_catalog_fingerprint(staged), _catalog_fingerprint(local))
    if None in before:
        return False
    try:
        with closing(sqlite3.connect(staged.resolve().as_uri() + "?mode=ro&immutable=1", uri=True)) as src, \
                closing(sqlite3.connect(local.resolve().as_uri() + "?mode=ro&immutable=1", uri=True)) as dst:
            generation_sql = "SELECT value FROM catalog_meta WHERE key='generation'"
            generation = src.execute(generation_sql).fetchone()
            if not generation or generation != dst.execute(generation_sql).fetchone():
                return False
            if dst.execute("PRAGMA quick_check(1)").fetchone()[0] != "ok":
                return False
            equal = all(left == right for left, right in zip_longest(
                src.iterdump(), dst.iterdump(), fillvalue=None))
    except sqlite3.Error:
        return False
    if (has_sidecars(staged) or has_sidecars(local) or
            before != (_catalog_fingerprint(staged), _catalog_fingerprint(local))):
        raise ValueError("ฐานรอเปิดหรือฐาน PC เปลี่ยนระหว่างตรวจ · กรุณาตรวจใหม่")
    return equal


def activate(home, data, settings, *, installed=False):
    """Call before opening any song reader. Legacy database and archives survive."""
    home, data = Path(home), Path(data)
    pending = settings.get("pending_online_master")
    pc_only = settings.get("pending_pc_only") is True
    local = home / "DB" / "songs.sqlite3"
    if settings.get("fast_local_index") and not pending and not pc_only:
        from .fast_local_catalog import NAME, PENDING
        from .shared_song_library import validate_shared
        fast = settings["fast_local_index"]
        if not isinstance(fast, dict) or not isinstance(fast.get("source"), str) or not fast["source"]:
            raise ValueError("ดัชนีเร็วไม่มีต้นทางที่อนุญาต")
        target = home / "DB" / NAME
        if fast.get("pendingGeneration"):
            staged = home / "DB" / PENDING
            validate_shared(home, staged, fast_source=fast["source"])
            with closing(sqlite3.connect(staged.resolve().as_uri() + "?mode=ro", uri=True)) as db:
                generation = db.execute("SELECT value FROM catalog_meta WHERE key='generation'").fetchone()
            if not generation or generation[0] != fast["pendingGeneration"]:
                raise ValueError("ดัชนีเร็วรอเปิดไม่ตรงรุ่น")
            snapshot(staged, target)
            settings["fast_local_index"] = {"source": fast["source"]}
        return target
    if pending or pc_only or settings.get("shared_local_master") or settings.get("catalog_local_master"):
        target = local
    else:
        target = master_path(home, data, installed=installed)
    _safe(target.parent)
    if pending:
        from .shared_song_library import validate_shared
        if not isinstance(pending, dict) or not isinstance(pending.get("root"), str):
            raise ValueError("ข้อมูลรอเปิดฐานร่วมไม่ถูกต้อง")
        staged = local.with_name(".online-pending.sqlite3")
        validate_shared(pending["root"], staged)
        with closing(sqlite3.connect(staged.resolve().as_uri() + "?mode=ro", uri=True)) as db:
            generation = db.execute("SELECT value FROM catalog_meta WHERE key='generation'").fetchone()
        if not generation or generation[0] != pending.get("generation"):
            raise ValueError("ฐานรอเปิดไม่ตรงรุ่นที่สร้าง")
        if pending.get("reconcile_ticket"):
            from .reconciliation_checkpoint import verify_activation
            verify_activation(home, settings, pending)
        current = kind(local)
        unchanged = (pending.get("local_only") and current == "online" and
                     _same_activated_snapshot(staged, local))
        if not unchanged:
            if current:
                backup = local.with_name(current + "-" + secrets.token_hex(8) + ".sqlite3.bak")
                snapshot(local, backup)
                if current == "pc":
                    settings["pc_only_backup"] = backup.name
            snapshot(staged, local)
        if not pending.get("local_only"):
            if settings.get("shared_drive_root") != pending["root"]:
                settings.pop("shared_drive_folder_id", None)
            settings["shared_drive_root"] = pending["root"]
        settings.update(library_mode="google-drive", shared_local_master=True)
        settings["shared_source_songs"] = pending.get("source_songs") or str(Path(pending["root"]) / "SONGS")
        if pending.get("reconcile_ticket"):
            settings["reconcile_export_guard"] = pending["reconcile_ticket"]
        else:
            settings.pop("reconcile_export_guard", None)
        settings.pop("pending_online_master", None)
        settings.pop("pending_pc_only", None)
        settings.pop("fast_local_index", None)
    elif pc_only:
        legacy = data / "songs.sqlite3"
        name = settings.get("pc_only_backup", "")
        prior = local.parent / name if isinstance(name, str) and name and Path(name).name == name else legacy
        if kind(prior) != "pc":
            prior = legacy
        current = kind(local)
        if current == "online":
            snapshot(local, local.with_name("online-" + secrets.token_hex(8) + ".sqlite3.bak"))
        if current != "pc":
            if kind(prior) == "pc":
                snapshot(prior, local)
            else:
                from .library import SongLibrary
                stage = local.with_name(".pc-empty-" + secrets.token_hex(8) + ".sqlite3")
                try:
                    SongLibrary(stage)
                    snapshot(stage, local)
                finally:
                    stage.unlink(missing_ok=True)
        settings["library_mode"] = "pc"
        settings["catalog_local_master"] = True
        settings.pop("shared_local_master", None)
        settings.pop("pending_pc_only", None)
        settings.pop("fast_local_index", None)
    elif target != data / "songs.sqlite3" and (
            settings.get("library_mode") != "google-drive" or
            (target == local and not settings.get("shared_local_master")
             and not settings.get("shared_drive_root"))):
        # Also recover an incomplete Online-mode setting if no remote root
        # was explicitly selected. Never override a configured remote root.
        if kind(target) == "online":
            # A portable snapshot copied into the installed PC master is
            # already the correct database. Open it with the read-only
            # shared reader, never run the legacy SongLibrary migrations.
            # Do not switch a separate portable/test profile to home/DB.
            if target != local:
                raise ValueError("ฐานหลักเป็นชนิด Online · กรุณาเลือกสลับโหมดอย่างปลอดภัย")
            from .shared_song_library import validate_shared
            validate_shared(home, target)
            source = settings.get("shared_source_songs") or settings.get("catalog_source")
            if isinstance(source, str) and source.strip():
                source = Path(source).expanduser()
                if (source / "SONGS").is_dir():
                    source = source / "SONGS"
            else:
                source = home / "SONGS"
            settings.update(library_mode="google-drive", shared_local_master=True,
                            shared_source_songs=str(source))
            return target
        if (settings.get("library_mode") != "google-drive" and not target.exists()
                and kind(data / "songs.sqlite3") == "pc"):
            snapshot(data / "songs.sqlite3", target)
    return target

def _catalog_fingerprint(path, cancel=None):
    """Read the completed snapshot in bounded chunks, not a whole-file buffer."""
    path = Path(path)
    _safe(path)
    if not path.is_file():
        return None
    before = path.stat()
    digest = hashlib.md5(usedforsecurity=False)
    with path.open("rb") as stream:
        while True:
            if cancel is not None and cancel.is_set():
                raise InterruptedError("ยกเลิกการตรวจฐานข้อมูล")
            chunk = stream.read(1024 * 1024)
            if not chunk:
                break
            digest.update(chunk)
    after = path.stat()
    if (before.st_size, before.st_mtime_ns, before.st_ino) != (after.st_size, after.st_mtime_ns, after.st_ino):
        raise ValueError("ฐานข้อมูลเปลี่ยนระหว่างตรวจสอบ · ลองซิงก์ใหม่")
    return before.st_size, digest.hexdigest()


def _reject_cloud_only_songs(stage, target, cancel=None, *, allow_catalog_removals=False):
    """Never erase Cloud-only IDs with a stale PC snapshot.

    An explicit overwrite permits replacement of a compatible snapshot, not
    deletion of songs that were added on another platform. Legacy non-portable
    catalogs retain the existing backed-up migration behavior.
    """
    if not target.is_file():
        return
    if cancel is not None and cancel.is_set():
        raise InterruptedError("ยกเลิกการตรวจฐานข้อมูล")
    with closing(sqlite3.connect(target.resolve().as_uri() + "?mode=ro",
                                 uri=True)) as db:
        if not db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='catalog_meta'").fetchone():
            return
        meta = dict(db.execute("SELECT key,value FROM catalog_meta"))
        if meta.get("format") != "xstage-sqlite3-v1" or meta.get("kind") != "snapshot":
            return
        db.execute("ATTACH DATABASE ? AS proposed", (stage.resolve().as_uri() + "?mode=ro",))
        if cancel is not None:
            db.set_progress_handler(lambda: int(cancel.is_set()), 1000)
        try:
            missing = db.execute(
                "SELECT count(*) FROM main.songs AS cloud "
                "WHERE NOT EXISTS (SELECT 1 FROM proposed.songs AS pc "
                "WHERE pc.web_song_id=cloud.web_song_id)" +
                (" AND NOT EXISTS (SELECT 1 FROM proposed.removed_songs AS removed "
                 "WHERE removed.web_song_id=cloud.web_song_id)" if allow_catalog_removals else "")
            ).fetchone()[0]
        except sqlite3.OperationalError:
            if cancel is not None and cancel.is_set():
                raise InterruptedError("ยกเลิกการตรวจฐานข้อมูล")
            raise
        finally:
            db.set_progress_handler(None, 0)
        if cancel is not None and cancel.is_set():
            raise InterruptedError("ยกเลิกการตรวจฐานข้อมูล")
        if missing:
            raise ValueError(
                f"พบเพลงบน Cloud ที่ไม่มีในฐาน PC {missing} รายการ · "
                "นำเข้าหรือกระทบยอดฐานก่อนส่งใหม่ · ไม่เขียนทับ"
            )


def export_portable(home, drive_root, *, overwrite=False, cancel=None, on_unchanged=None, expected_revision=None, allow_catalog_removals=False, progress=None):
    """Publish a completed PC snapshot independently of catalog scanning.

    The destination must be the selected library root. Do not modify songs
    or device settings, and retain an existing destination as a backup.
    """
    from .shared_song_library import validate_shared
    from .shared_drive_layout import inspect
    def report(phase, done=0, total=0):
        if progress:
            progress({"phase": phase, "done": done, "total": total})
    report("prepare")
    home = Path(home).resolve(strict=True)
    source = home / "DB" / "songs.sqlite3"
    root = Path(inspect(drive_root)["root"])
    if not root.is_dir() or not (root / "SONGS").is_dir():
        raise ValueError("กรุณาคัดลอกโฟลเดอร์ SONGS ไปยังคลัง Google Drive ก่อน")
    _safe(source.parent)
    _safe(source)
    validate_sqlite_sidecars(source.parent, (source.name,))
    validate_shared(home, source)
    target = root / "DB" / "songs.sqlite3"
    _safe(target.parent)
    _safe(target)
    if source.resolve() == target.resolve():
        raise ValueError("ต้นทางและปลายทางเป็นไฟล์เดียวกัน")
    def stopped():
        if cancel is not None and cancel.is_set():
            raise InterruptedError("ยกเลิกก่อนเผยแพร่ฐานข้อมูล")
    stopped()
    target.parent.mkdir(parents=True, exist_ok=True)
    # Never compare a live base file as if it were a complete SQLite snapshot.
    if target.exists():
        validate_sqlite_sidecars(target.parent, (target.name,))
        if any(target.with_name(target.name + suffix).exists() for suffix in ("-wal", "-shm", "-journal")):
            raise ValueError("ฐานปลายทางมี journal ค้าง · ไม่ซิงก์จนกว่าจะปิดฐานอย่างปลอดภัย")
    original = _catalog_fingerprint(target, cancel)
    if allow_catalog_removals and (not overwrite or expected_revision is None):
        raise ValueError("การซิงก์สถานะลบต้องยืนยัน Revision ของฐานปลายทาง")
    if expected_revision is not None and list(original or ()) != list(expected_revision):
        raise ValueError("ฐาน Drive เปลี่ยนหลังรวมฐาน · ตรวจและรวมใหม่ก่อนส่ง")
    # Installed Program Files is read-only for ordinary Windows users.
    # Keep the export snapshot separate from the authoritative PC database.
    cache = Path(os.environ.get("LOCALAPPDATA") or tempfile.gettempdir()) / "X-Stage" / "Karaoke" / "CACHE"
    for folder in (cache.parent.parent, cache.parent, cache):
        _safe(folder)
        folder.mkdir(parents=True, exist_ok=True)
    stage = cache / (".export-" + secrets.token_hex(16) + ".sqlite3")
    upload = None
    upload_owned = False
    try:
        snapshot(source, stage)
        validate_shared(root, stage)
        if overwrite:
            _reject_cloud_only_songs(stage, target, cancel,
                                     allow_catalog_removals=allow_catalog_removals)
        import json
        # Validate all physical assets before publishing. Drive IDs are
        # specific to the source library; clear every ID and let Online bind
        # the complete group from the selected cloud root before playback.
        from .portable_catalog_sync import _rows, _file, _digest, _asset_refs
        songs_root = (root / "SONGS").resolve(strict=True)
        # Fast path-size catalogs can validate a whole folder using one
        # enumeration instead of multiple remote stat/resolve calls per song.
        # Legacy content-verified rows keep their existing full check.
        from .shared_drive_sync import _safe_path
        refs = list(_rows(stage, allow_path_size=True))
        folders = {}
        report("assets", 0, len(refs))
        for index, (asset, parts, expected) in enumerate(refs, 1):
            stopped()
            if expected[1] is None:
                key = tuple(parts[:-1])
                if key not in folders:
                    parent = songs_root.joinpath(*key)
                    _safe_path(songs_root, parent)
                    cursor = parent
                    while cursor != songs_root:
                        if getattr(cursor, "is_junction", lambda: False)():
                            raise ValueError("โฟลเดอร์เพลงเป็นลิงก์: " + str(cursor))
                        cursor = cursor.parent
                    if parent.resolve(strict=True) != parent or not parent.is_dir():
                        raise ValueError("โฟลเดอร์เพลงไม่ปลอดภัย: " + str(parent))
                    with os.scandir(parent) as entries:
                        available = {}
                        for entry in entries:
                            stopped()
                            if (not entry.is_symlink() and not getattr(entry, "is_junction", lambda: False)()
                                    and entry.is_file(follow_symlinks=False)):
                                available[entry.name] = entry.stat(follow_symlinks=False).st_size
                        folders[key] = available
                matches = folders[key].get(parts[-1]) == expected[0]
            else:
                media = _file(songs_root, parts)
                matches = media.is_file() and _digest(media, cancel) == expected
            if not matches:
                raise ValueError("ขนาด/MD5 ไฟล์บน Drive ไม่ตรงกับฐาน PC: " + asset)
            if index % 100 == 0 or index == len(refs):
                report("assets", index, len(refs))
        report("prepare_copy")
        with closing(sqlite3.connect(stage)) as db:
            for ident, payload in db.execute("SELECT id,payload FROM songs"):
                stopped()
                row = json.loads(payload)
                row.pop('localStamp', None)
                for asset in _asset_refs(row):
                    asset["fileId"] = ""
                row["pendingDriveLink"] = True
                db.execute("UPDATE songs SET payload=? WHERE id=?",
                           (json.dumps(row, ensure_ascii=False, separators=(",", ":")), ident))
            db.commit()
        validate_shared(root, stage)
        stopped()
        staged_fingerprint = _catalog_fingerprint(stage, cancel)
        if _catalog_fingerprint(target, cancel) != original:
            raise ValueError("ฐาน Cloud เปลี่ยนระหว่างเตรียมส่ง · ไม่เขียนทับ")
        if original is not None and original == staged_fingerprint:
            # Identical bytes: do not alter mtime, create a backup, or upload.
            if on_unchanged is not None:
                on_unchanged()
            return target
        if target.exists():
            if not overwrite:
                raise FileExistsError("มีฐานปลายทางแล้ว · ต้องยืนยันก่อนเขียนทับ")
            _prepare_replacement(target)
            backup = target.with_name("songs-" + secrets.token_hex(8) + ".sqlite3.bak")
            snapshot(target, backup)
        # Copy only the changed, complete snapshot to the destination volume.
        # Keep the final atomic rename on that volume; a local staging file
        # must never be renamed directly across filesystems.
        upload = target.with_name(".export-" + secrets.token_hex(16) + ".sqlite3")
        total_bytes = stage.stat().st_size
        copied = 0
        report("copy", 0, total_bytes)
        with stage.open("rb") as incoming, upload.open("xb") as outgoing:
            upload_owned = True
            while True:
                stopped()
                chunk = incoming.read(1024 * 1024)
                if not chunk:
                    break
                outgoing.write(chunk)
                copied += len(chunk)
                report("copy", copied, total_bytes)
            outgoing.flush()
            os.fsync(outgoing.fileno())
        report("verify")
        if _catalog_fingerprint(upload, cancel) != staged_fingerprint:
            raise ValueError("ไฟล์ฐานปลายทางไม่ตรงกับสำเนาที่ตรวจแล้ว")
        stopped()
        _prepare_replacement(target)
        if not overwrite and target.exists():
            raise FileExistsError("พบฐานปลายทางใหม่ · ไม่เขียนทับ")
        if _catalog_fingerprint(target, cancel) != original:
            raise ValueError("ฐาน Cloud เปลี่ยนก่อนแทนที่ · ไม่เขียนทับ")
        stopped()
        os.replace(upload, target)
        upload_owned = False
        report("done", total_bytes, total_bytes)
        return target
    finally:
        # A disconnected Drive may also fail deletion. Preserve the original
        # write error and never remove a file we did not create.
        for temporary in (stage, upload if upload_owned else None):
            if temporary is not None:
                try:
                    temporary.unlink(missing_ok=True)
                except OSError:
                    logging.getLogger(__name__).warning("Could not remove export temporary file: %s", temporary, exc_info=True)
