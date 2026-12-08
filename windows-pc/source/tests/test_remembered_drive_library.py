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
