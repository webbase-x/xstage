"""Convert a local XMID index to shared-v1 without rebuilding song metadata.

Only the explicitly selected SONGS directory is used. Existing DB and song
files are read-only; a new output file is created, never replaced. Package
fingerprints can be supplied by a trusted Drive metadata inventory; otherwise
only the known files in the DB are hashed, with no directory traversal or
MIDI/lyrics parsing. Unknown formats fail rather than silently dropping rows.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import secrets
import sqlite3
from contextlib import closing
from pathlib import Path, PureWindowsPath

from .shared_catalog_builder import SCHEMA, INSERT, _pc_id, _insert_values, MAX_SQLITE_BYTES


def _relative(raw):
    parts = PureWindowsPath(str(raw)).parts
    matches = [i for i in range(len(parts)-1)
               if parts[i].casefold() == "xstagekaraoke" and parts[i+1].casefold() == "songs"]
    if len(matches) != 1:
        raise ValueError("Expected a path under XStageKaraoke/SONGS: " + str(raw))
    relative = parts[matches[0]+2:]
    if not relative or any(p in ("", ".", "..") or ":" in p or chr(0) in p
                           or "/" in p or chr(92) in p for p in relative):
        raise ValueError("Unsafe song path: " + str(raw))
    return relative


def _fingerprint(root, parts, cancel, names):
    # The PC index lowercases absolute paths. Recover exact Drive filename
    # spelling from directory metadata, once per directory, not song contents.
    file = root
    for part in parts:
        if file not in names:
            entries = {}
            with os.scandir(file) as children:
                for child in children:
                    key = child.name.casefold()
                    entries[key] = child.name if key not in entries else None
            names[file] = entries
        actual = names[file].get(part.casefold())
        if actual is None:
            raise ValueError('Missing or ambiguous song path: ' + str(file / part))
        file = file / actual
        if file.is_symlink() or getattr(file, 'is_junction', lambda: False)():
            raise ValueError('Unsafe linked song: ' + str(file))
    cursor = file
    while cursor != root:
        if cursor.is_symlink() or getattr(cursor, "is_junction", lambda: False)():
            raise ValueError("Unsafe linked song: " + str(file))
        cursor = cursor.parent
    file = file.resolve(strict=True)
    if not file.is_relative_to(root) or not file.is_file():
        raise ValueError("Song outside selected SONGS: " + str(file))
    before = file.stat()
    digest = hashlib.md5()
    with file.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024*1024), b""):
            if cancel is not None and cancel.is_set():
                raise InterruptedError("Migration cancelled")
            digest.update(chunk)
    after = file.stat()
    if (before.st_size, before.st_mtime_ns, before.st_ino) != (after.st_size, after.st_mtime_ns, after.st_ino):
        raise ValueError("Song changed during migration: " + str(file))
    return file.relative_to(root).as_posix(), before.st_size, digest.hexdigest()


def migrate(source, songs_root, destination, *, inventory=None, progress=None, cancel=None):
    source = Path(source).resolve(strict=True)
    destination = Path(destination).absolute()
    if destination.exists() or destination.is_symlink() or destination.resolve() == source:
        raise FileExistsError("Choose a new output SQLite file; source is never replaced")
    if not destination.parent.is_dir():
        raise ValueError("Output directory must already exist")
    root = None if inventory is not None else Path(songs_root).resolve(strict=True)
    if root is not None and (not root.is_dir() or root.name.casefold() != "songs"):
        raise ValueError("Select the SONGS directory of the authorized library")
    stage = destination.with_name(".migration-" + secrets.token_hex(12) + ".sqlite3")
    generation = secrets.token_hex(12)
    seen_ids, seen_paths, names = set(), set(), {}
    try:
        with closing(sqlite3.connect(source.as_uri()+"?mode=ro", uri=True)) as src, closing(sqlite3.connect(stage)) as out:
            src.row_factory = sqlite3.Row
            src.execute("BEGIN")
            if src.execute("PRAGMA quick_check(1)").fetchone()[0] != "ok":
                raise ValueError("Source SQLite integrity check failed")
            total = src.execute("SELECT count(*) FROM songs").fetchone()[0]
            if total < 1:
                raise ValueError("Empty source catalog")
            out.executescript(SCHEMA)
            out.executemany("INSERT INTO catalog_meta VALUES (?,?)", {
                "format":"xstage-sqlite3-v1", "schemaVersion":"1", "kind":"snapshot",
                "generation":generation, "pcSchema":"shared-v1", "pathBase":"SONGS"
            }.items())
            for ordinal, old in enumerate(src.execute("SELECT * FROM songs ORDER BY id")):
                if cancel is not None and cancel.is_set():
                    raise InterruptedError("Migration cancelled")
                if (old["format"].upper() != "XMID" or old["kind"].upper() != "MIDI"
                        or old["playable"] != 1 or old["duplicate_of"] or old["duplicate_state"]):
                    raise ValueError("Unsupported or inactive source row: " + str(old["code"]))
                parts = _relative(old["path"])
                if not parts[-1].lower().endswith(".xmid"):
                    raise ValueError("XMID extension mismatch")
                if inventory is None:
                    relative, size, digest = _fingerprint(root, parts, cancel, names)
                else:
                    entry = inventory.get("/".join(parts).casefold())
                    if not isinstance(entry, dict):
                        raise ValueError("No verified inventory entry: " + "/".join(parts))
                    path = entry["path"]
                    if not path.startswith("SONGS/") or path[6:].casefold() != "/".join(parts).casefold():
                        raise ValueError("Inventory path mismatch")
                    relative, size, digest = path[6:], entry["size"], entry["md5Checksum"]
                if type(size) is not int or size < 1 or not re.fullmatch("[0-9a-f]{32}", digest):
                    raise ValueError("Invalid package fingerprint: " + relative)
                key = relative.casefold()
                if key in seen_paths:
                    raise ValueError("Duplicate portable path: " + relative)
                seen_paths.add(key)
                ident = "browser/xmid/" + digest
                if ident in seen_ids:
                    ident = "browser/xmid/" + hashlib.sha256(key.encode("utf-8")).hexdigest()
                if ident in seen_ids:
                    raise ValueError("Duplicate song identity: " + relative)
                seen_ids.add(ident)
                row = {
                    "webSongId":ident, "code":old["code"], "sourceCode":old["code"],
                    "title":old["title"], "artist":old["artist"], "sourceFormat":"XMID",
                    "metadataComplete":bool(old["title"] and old["artist"]),
                    "originalFilename":relative.rsplit("/",1)[-1],
                    "originalRelativePath":relative, "originalFileSize":size,
                    "midiSize":None, "firstLyric":old["first_lyric"], "rhythm":old["rhythm"],
                    "keySignature":old["key_signature"], "bpm":old["bpm"],
                    "pendingDriveLink":True,
                    "xmid":{"fileId":"","path":"SONGS/"+relative,"size":size,"md5Checksum":digest}
                }
                number = _pc_id(ident)
                out.execute(INSERT, _insert_values(number, ordinal, row))
                out.execute("UPDATE songs SET search=?,favorite=?,source_catalog=?,user_edited=? WHERE id=?",
                            (old["search"], old["favorite"], old["source_catalog"], old["user_edited"], number))
                if progress and ((ordinal+1)%100 == 0 or ordinal+1 == total):
                    progress({"scanned":ordinal+1,"total":total,"accepted":ordinal+1}, "Converting existing index")
            out.commit()
            if out.execute("PRAGMA integrity_check").fetchone()[0] != "ok" or out.execute("SELECT count(*) FROM songs").fetchone()[0] != total:
                raise ValueError("Converted SQLite failed validation")
        if stage.stat().st_size > MAX_SQLITE_BYTES:
            raise ValueError("Converted catalog exceeds current Online limit")
        if cancel is not None and cancel.is_set():
            raise InterruptedError("Migration cancelled")
        # Atomic no-overwrite publication on the output volume.
        os.link(stage, destination)
        return {"database":str(destination), "accepted":total, "generation":generation}
    finally:
        stage.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source")
    parser.add_argument("songs_root")
    parser.add_argument("destination")
    parser.add_argument("--inventory", help="JSON map: casefolded relative path to verified Drive metadata")
    args = parser.parse_args()
    manifest = None
    if args.inventory:
        with open(args.inventory, encoding="utf-8") as stream:
            manifest = json.load(stream)
    print(migrate(args.source, args.songs_root, args.destination, inventory=manifest))
