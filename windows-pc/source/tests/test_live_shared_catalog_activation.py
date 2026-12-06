"""PC hot activation and Drive export progress without an application restart."""
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch
from karaoke import portable_fast_catalog as fast
from karaoke.library import SongLibrary, SongQueue
from karaoke.live_catalog_activation import activate_live
from karaoke.local_master import export_portable
from test_shared_catalog_builder import _xmid


class LiveCatalogActivationTests(unittest.TestCase):
    def test_activate_and_copy_without_interrupting_current_song(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            home, data, songs, drive = root/"PC", root/"Data", root/"Music", root/"XStageKaraoke"
            for folder in (home, data, songs):
                folder.mkdir()
            for folder in ("SONGS", "DB", "SOUNDFONT", "FX"):
                (drive/folder).mkdir(parents=True, exist_ok=True)
            midi = b"MThd"+b"\x00\x00\x00\x06"+b"\x00\x00\x00\x01\x00\x60"+b"MTrk"+b"\x00\x00\x00\x04\x00\xff\x2f\x00"
            raw = _xmid("10001", "เพลงใหม่", "ศิลปิน", midi)
            (songs/"10001.xmid").write_bytes(raw)
            (drive/"SONGS"/"10001.xmid").write_bytes(raw)
            old = SongLibrary(data/"songs.sqlite3")
            old_queue = SongQueue(data/"queue.json")
            playing = object()
            engine = Mock()
            callbacks = []
            app = SimpleNamespace(home=home, data_dir=data, settings={}, shared_drive_mode=False,
                fast_local_mode=False, library=old, song_queue=old_queue, engine=engine,
                current_song=playing, current_item=object(), streamed_song_cache=None,
                save_settings=Mock(), refresh_library=Mock(), refresh_queue=Mock(),
                after=lambda delay, fn: callbacks.append(fn), closing=False)
            result = fast.build(home, songs)
            pending = {"root":str(home),"local_only":True,"source_songs":str(songs),
                       "generation":result["generation"]}
            complete = []
            activate_live(app, pending, lambda path,error: complete.append((path,error)))
            while callbacks:
                callbacks.pop(0)()
            self.assertEqual(len(complete),1)
            path,error = complete[0]
            self.assertIsNone(error)
            self.assertEqual(path, home/"DB"/"songs.sqlite3")
            self.assertTrue(app.shared_drive_mode)
            self.assertNotIn("pending_online_master",app.settings)
            self.assertEqual(app.library.search("เพลงใหม่")[0]["title"],"เพลงใหม่")
            self.assertIs(app.current_song,playing)
            self.assertIs(app.engine,engine)
            engine.close.assert_not_called()
            self.assertIsNot(app.song_queue,old_queue)
            self.assertTrue(app.refresh_library.called)
            self.assertTrue(app.refresh_queue.called)
            events=[]
            try:
                with patch.dict("os.environ", {"LOCALAPPDATA": str(data)}), patch("karaoke.portable_catalog_sync._digest",side_effect=AssertionError("song hash")):
                    # A file at the former install CACHE path guarantees that
                    # any attempt to create that directory fails, even as admin.
                    old_cache = home/"CACHE"
                    if old_cache.is_dir():
                        old_cache.rename(home/"old-cache")
                    old_cache.write_text("protected install path")
                    online=export_portable(home,drive,progress=events.append)
                    self.assertEqual(old_cache.read_text(), "protected install path")
                    self.assertFalse(list((data/"X-Stage"/"Karaoke"/"CACHE").glob(".export-*")))
                self.assertEqual(online,drive/"DB"/"songs.sqlite3")
                self.assertIn("assets",[e["phase"] for e in events])
                self.assertIn("copy",[e["phase"] for e in events])
                self.assertEqual(events[-1]["phase"],"done")
                self.assertEqual(events[-1]["done"],events[-1]["total"])
                with closing(sqlite3.connect(online)) as db:
                    self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0],"ok")
            finally:
                app.streamed_song_cache.close()


if __name__ == "__main__":
    unittest.main()
