import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch
from karaoke.library_setup import drive_library, remember_drive_library, remembered_drive_root, prepare_online

class RememberedDriveTests(unittest.TestCase):
    def test_one_selection_reuses_named_library_and_nested_songs(self):
        with tempfile.TemporaryDirectory() as temp:
            mount = Path(temp) / "My Drive"
            root = mount / "Custom" / "XStageKaraoke"
            nested = root / "SONGS" / "MIDI"
            nested.mkdir(parents=True)
            # Windows TEMP can use an 8.3 alias (RUNNER~1); the library
            # returns canonical paths. Keep the original alias as input.
            canonical_mount = mount.resolve(strict=True)
            canonical_root = root.resolve(strict=True)
            app = SimpleNamespace(settings={}, save_settings=Mock())
            with patch("karaoke.library_setup.drive_roots", return_value=[mount]):
                self.assertEqual(remember_drive_library(app, nested)[1], canonical_root)
                self.assertEqual(remembered_drive_root(app.settings), str(canonical_root))
                self.assertEqual(drive_library(root), (canonical_mount, canonical_root))
                self.assertEqual(prepare_online(nested, mount, root.name, target_root=root), canonical_root)
                self.assertTrue((root / "DB").is_dir())
                self.assertFalse((mount / root.name).exists())
                remember_drive_library(app, root)
                app.save_settings.assert_called_once()
            with patch("karaoke.library_setup.drive_roots", return_value=[]):
                with self.assertRaises(ValueError):
                    drive_library(remembered_drive_root(app.settings))
                self.assertEqual(remembered_drive_root(app.settings), str(canonical_root))

    def test_existing_active_and_pending_root_migration(self):
        self.assertEqual(remembered_drive_root({"shared_drive_root":"G:/old"}), "G:/old")
        self.assertEqual(remembered_drive_root({"shared_drive_root":"G:/old",
            "pending_online_master":{"root":"H:/new"}}), "H:/new")
        self.assertEqual(remembered_drive_root({"catalog_drive_root":"G:/chosen",
            "shared_drive_root":"G:/old"}), "G:/chosen")


    def test_detect_stream_and_mirror_without_creating_library(self):
        from karaoke.library_setup import drive_roots
        with tempfile.TemporaryDirectory() as temp:
            home = Path(temp) / "home"
            volume = Path(temp) / "volume"
            stream = volume / "My Drive"
            mirror = home / "Google Drive"
            stream.mkdir(parents=True)
            mirror.mkdir(parents=True)
            with patch("karaoke.library_setup.Path.home", return_value=home), \
                 patch("karaoke.library_setup.os.listdrives", return_value=[str(volume)], create=True):
                self.assertEqual(drive_roots(), [stream, mirror])
            self.assertFalse((stream / "XStageKaraoke").exists())
            self.assertFalse((mirror / "XStageKaraoke").exists())


class SharedProfileIdentityTests(unittest.TestCase):
    def test_only_selected_profile_is_read_without_writes(self):
        import json
        from karaoke.shared_drive_layout import (
            SMART_SHARE_PROFILE, shared_profile_folder_id, sharing_browser_url)
        with tempfile.TemporaryDirectory() as temp:
            chosen = Path(temp) / "chosen"
            other = Path(temp) / "other"
            chosen.mkdir()
            other.mkdir()
            (other / SMART_SHARE_PROFILE).write_text(
                json.dumps({"schema": "xstage-smart-share-v1", "root": "other123"}), encoding="utf-8")
            self.assertEqual(shared_profile_folder_id(chosen), "")
            self.assertEqual(list(chosen.iterdir()), [])
            marker = chosen / SMART_SHARE_PROFILE
            data = {"schema": "xstage-smart-share-v1", "root": "chosen123",
                    "profile": {"token": "never-send", "email": "private@example.test"}}
            marker.write_text(json.dumps(data), encoding="utf-8")
            before = marker.read_bytes()
            self.assertEqual(shared_profile_folder_id(chosen), "chosen123")
            url = sharing_browser_url(shared_profile_folder_id(chosen))
            self.assertEqual(url, "https://webbase-x.github.io/xstage/karaoke.html?sharedLibrary=chosen123")
            self.assertEqual(marker.read_bytes(), before)
            self.assertEqual(shared_profile_folder_id(""), "")

    def test_invalid_and_retired_profiles_fail_closed(self):
        import json
        from karaoke.shared_drive_layout import (
            SMART_SHARE_PROFILE, RETIRED_IDS, shared_profile_folder_id, sharing_browser_url)
        with tempfile.TemporaryDirectory() as temp:
            marker = Path(temp) / SMART_SHARE_PROFILE
            for value in (None, 123, "../bad", "https://drive.google.com/drive/folders/root123",
                          next(iter(RETIRED_IDS))):
                marker.write_text(json.dumps({"schema": "xstage-smart-share-v1", "root": value}), encoding="utf-8")
                self.assertEqual(shared_profile_folder_id(temp), "")
            for raw in (b"not-json", b"[]", b" " * 8193, b"\xff",
                        b'{"schema":"wrong","root":"root123"}'):
                marker.write_bytes(raw)
                self.assertEqual(shared_profile_folder_id(temp), "")
            with self.assertRaises(ValueError):
                sharing_browser_url(next(iter(RETIRED_IDS)))

    def test_symlink_profile_not_read(self):
        from karaoke.shared_drive_layout import SMART_SHARE_PROFILE, shared_profile_folder_id
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / "root"
            root.mkdir()
            external = Path(temp) / "external.json"
            external.write_text('{"schema":"xstage-smart-share-v1","root":"root123"}', encoding="utf-8")
            try:
                (root / SMART_SHARE_PROFILE).symlink_to(external)
            except (OSError, NotImplementedError):
                self.skipTest("symlink permission unavailable")
            self.assertEqual(shared_profile_folder_id(root), "")


class SharedDriveDiscoveryTests(unittest.TestCase):
    def make_library(self, root, root_id):
        import json
        import sqlite3
        from contextlib import closing
        from karaoke.shared_drive_layout import SMART_SHARE_PROFILE
        (root / "SONGS").mkdir(parents=True)
        (root / "DB").mkdir()
        with closing(sqlite3.connect(root / "DB" / "songs.sqlite3")) as db:
            db.executescript("""
                CREATE TABLE catalog_meta (key TEXT PRIMARY KEY, value TEXT);
                INSERT INTO catalog_meta VALUES ('format','xstage-sqlite3-v1'),
                    ('schemaVersion','1'), ('kind','snapshot');
                CREATE TABLE songs (web_song_id TEXT PRIMARY KEY, code TEXT,
                    title TEXT, artist TEXT, source_format TEXT,
                    original_relative_path TEXT, payload TEXT);
                INSERT INTO songs VALUES ('id1','00001','เพลงทดสอบ','ศิลปิน',
                    'XMID','MIDI/XMID/0/00001.xmid','{}');
            """)
        (root / SMART_SHARE_PROFILE).write_text(json.dumps(
            {"schema": "xstage-smart-share-v1", "root": root_id}), encoding="utf-8")
        return root.resolve(strict=True)

    def test_discover_only_marked_mounted_libraries_without_creating_files(self):
        from karaoke.library_setup import discover_shared_drive_libraries
        from karaoke.shared_drive_layout import RETIRED_IDS
        with tempfile.TemporaryDirectory() as temp:
            mount = Path(temp) / "My Drive"
            first = self.make_library(mount / "First", "root123")
            second = self.make_library(mount / "Group" / "Second", "root456")
            self.make_library(mount / "Retired", next(iter(RETIRED_IDS)))
            self.make_library(Path(temp) / "Outside", "outside123")
            self.make_library(first / "SONGS" / "NotALibrary", "ignored123")
            self.make_library(mount / "Group" / "Deep" / "Third", "deep123")
            before = sorted(str(p) for p in Path(temp).rglob("*"))
            before_bytes = {str(p): p.read_bytes() for p in (first / "DB" / "songs.sqlite3",
                                                            second / "DB" / "songs.sqlite3")}
            with patch("karaoke.library_setup.drive_roots", return_value=[mount]):
                self.assertEqual(dict(discover_shared_drive_libraries()),
                                 {str(first): "root123", str(second): "root456"})
                with self.assertRaises(ValueError):
                    discover_shared_drive_libraries(max_entries=1)
            self.assertEqual(sorted(str(p) for p in Path(temp).rglob("*")), before)
            self.assertEqual({p: Path(p).read_bytes() for p in before_bytes}, before_bytes)

    def test_no_discovery_when_drive_is_not_mounted(self):
        from karaoke.library_setup import discover_shared_drive_libraries
        with patch("karaoke.library_setup.drive_roots", return_value=[]):
            self.assertEqual(discover_shared_drive_libraries(), ())

    def test_corrupt_marked_library_is_not_presented_as_a_valid_choice(self):
        from karaoke.library_setup import discover_shared_drive_libraries
        with tempfile.TemporaryDirectory() as temp:
            mount = Path(temp) / "My Drive"
            root = self.make_library(mount / "Broken", "root123")
            database = root / "DB" / "songs.sqlite3"
            database.write_bytes(b"not a sqlite database")
            self.make_library(mount / "Valid", "root456")
            with patch("karaoke.library_setup.drive_roots", return_value=[mount]):
                with self.assertRaises(ValueError):
                    discover_shared_drive_libraries()
            self.assertEqual(database.read_bytes(), b"not a sqlite database")
            self.assertFalse(Path(str(database) + "-wal").exists())
            self.assertFalse(Path(str(database) + "-shm").exists())

    def test_known_retired_marker_prevents_explicit_catalog_read(self):
        from karaoke.drive_online_catalog import summary
        from karaoke.shared_drive_layout import RETIRED_IDS
        with tempfile.TemporaryDirectory() as temp:
            root = self.make_library(Path(temp) / "Retired", next(iter(RETIRED_IDS)))
            with patch("karaoke.drive_online_catalog._open_read_only") as reader:
                with self.assertRaises(ValueError):
                    summary(root)
                reader.assert_not_called()

    def test_retired_marker_prevents_selection_and_copy_setup(self):
        from karaoke.shared_drive_layout import RETIRED_IDS, setup
        with tempfile.TemporaryDirectory() as temp:
            mount = Path(temp) / "My Drive"
            root = self.make_library(mount / "Retired", next(iter(RETIRED_IDS)))
            source = Path(temp) / "Local"
            source.mkdir()
            (source / "new.xmid").write_bytes(b"local test package")
            before = {p.relative_to(root): p.read_bytes() for p in root.rglob("*") if p.is_file()}
            folders = {p.relative_to(root) for p in root.rglob("*") if p.is_dir()}
            app = SimpleNamespace(settings={}, save_settings=Mock())
            with patch("karaoke.library_setup.drive_roots", return_value=[mount]):
                with self.assertRaises(ValueError):
                    remember_drive_library(app, root)
                with self.assertRaises(ValueError):
                    setup(root)
                with self.assertRaises(ValueError):
                    prepare_online(source, mount, root.name, target_root=root)
            app.save_settings.assert_not_called()
            self.assertEqual(app.settings, {})
            self.assertEqual({p.relative_to(root): p.read_bytes() for p in root.rglob("*") if p.is_file()}, before)
            self.assertEqual({p.relative_to(root) for p in root.rglob("*") if p.is_dir()}, folders)

    def test_changed_profile_during_validation_is_rejected(self):
        import json
        from karaoke.library_setup import validate_discovered_drive_library
        from karaoke.shared_drive_layout import SMART_SHARE_PROFILE
        from karaoke.drive_online_catalog import validate_snapshot
        with tempfile.TemporaryDirectory() as temp:
            root = self.make_library(Path(temp) / "Shared", "root123")
            def replace_marker(path):
                validated = validate_snapshot(path)
                (root / SMART_SHARE_PROFILE).write_text(json.dumps(
                    {"schema": "xstage-smart-share-v1", "root": "other456"}), encoding="utf-8")
                return validated
            with patch("karaoke.drive_online_catalog.validate_snapshot", side_effect=replace_marker):
                with self.assertRaises(ValueError):
                    validate_discovered_drive_library(root, "root123")

    def test_missing_snapshot_does_not_hide_incomplete_discovery(self):
        from karaoke.library_setup import discover_shared_drive_libraries
        with tempfile.TemporaryDirectory() as temp:
            mount = Path(temp) / "My Drive"
            root = self.make_library(mount / "Pending", "root123")
            (root / "DB" / "songs.sqlite3").unlink()
            self.make_library(mount / "Valid", "root456")
            with patch("karaoke.library_setup.drive_roots", return_value=[mount]):
                with self.assertRaises(ValueError):
                    discover_shared_drive_libraries()
            self.assertFalse((root / "DB" / "songs.sqlite3").exists())

    def test_linked_directory_is_not_read_as_a_library(self):
        from karaoke.library_setup import discover_shared_drive_libraries
        with tempfile.TemporaryDirectory() as temp:
            mount = Path(temp) / "My Drive"
            mount.mkdir()
            external = self.make_library(Path(temp) / "External", "outside123")
            try:
                (mount / "Linked").symlink_to(external, target_is_directory=True)
            except (OSError, NotImplementedError):
                self.skipTest("symlink permission unavailable")
            with patch("karaoke.library_setup.drive_roots", return_value=[mount]), \
                    patch("karaoke.library_setup.shared_profile_folder_id") as marker:
                self.assertEqual(discover_shared_drive_libraries(), ())
                marker.assert_not_called()

