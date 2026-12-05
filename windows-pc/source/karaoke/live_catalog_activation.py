"""Activate a completed PC snapshot without restarting playback or the app."""
from pathlib import Path
import sys
import time

from .local_master import activate
from .shared_song_library import SharedSongLibrary
from .library import SongQueue
from .streamed_song_cache import StreamedSongCache


def activate_now(app, pending):
    """Tk-thread operation after the persistent search reader has stopped."""
    # Save the old namespace queue before changing catalog families. Never
    # interpret legacy PC IDs as portable IDs. Current playback stays intact.
    was_shared = bool(app.shared_drive_mode and not getattr(app, "fast_local_mode", False))
    queue = app.song_queue
    if not was_shared:
        queue.save()
        queue = SongQueue(app.data_dir / "drive-queue.json")
    settings = dict(app.settings)
    settings["pending_online_master"] = dict(pending)
    settings.pop("pending_pc_only", None)
    settings["catalog_source"] = pending["source_songs"]
    # Validate and atomically replace through the same proven startup path.
    # Do not alter in-memory mode or clear the pending recovery ticket on error.
    app.settings["pending_online_master"] = dict(pending)
    app.save_settings()
    path = activate(app.home, app.data_dir, settings,
                    installed=bool(getattr(sys, "frozen", False)))
    library = SharedSongLibrary(app.home, settings, app.save_settings, database=path)
    disk_cache = getattr(app, "streamed_song_cache", None)
    if disk_cache is None:
        disk_cache = StreamedSongCache(app.data_dir / "CACHE" / "streamed-songs")
    library.streamed_song_cache = disk_cache
    old_library = app.library
    # Keep settings object identity for other live windows and services.
    app.settings.clear()
    app.settings.update(settings)
    library.settings = app.settings
    app.library = library
    app.song_queue = queue
    app.streamed_song_cache = disk_cache
    app.fast_local_mode = False
    app.shared_drive_mode = True
    app.shared_drive_error = ""
    app._shared_db_last_signature = library.file_signature()
    app.save_settings()
    if hasattr(old_library, "close"):
        old_library.close()
    if not was_shared and hasattr(app, "_watch_shared_drive_catalog"):
        app.after(12000, app._watch_shared_drive_catalog)
    return path


def activate_live(app, pending, done, *, timeout=12):
    """Pause only search; poll its worker via Tk, never join on the UI thread.

    done(path, error) is called on the Tk thread. A busy reader or failed
    replacement leaves the pending snapshot recoverable and resumes search.
    """
    if getattr(app, "_catalog_switching", False):
        done(None, RuntimeError("กำลังเปิดฐานใหม่อยู่"))
        return
    app._catalog_switching = True
    worker = getattr(app, "_search_thread", None)
    deadline = time.monotonic() + timeout
    if hasattr(app, "_search_condition"):
        with app._search_condition:
            app._search_stopping = True
            app._search_request = None
            app._search_condition.notify_all()
        app.search_revision += 1
        app._pending_search_action = None
        reader = getattr(app, "_active_reader", None)
        if reader is not None:
            try:
                reader.interrupt()
            except Exception:
                pass

    def finish(path, error):
        app._catalog_switching = False
        if hasattr(app, "_search_condition"):
            if worker is None or not worker.is_alive():
                app._search_thread = None
                app._search_stopping = False
            else:
                # A timeout must not start a second reader while the old
                # one is still shutting down. Recover once it exits.
                def resume():
                    if getattr(app, "closing", False):
                        return
                    if worker.is_alive():
                        app.after(100, resume)
                    else:
                        app._search_thread = None
                        app._search_stopping = False
                        app.refresh_library()
                app.after(100, resume)
        if not getattr(app, "closing", False):
            try:
                if worker is None or not worker.is_alive():
                    app.refresh_library()
                app.refresh_queue()
            except Exception as refresh_error:
                if error is None:
                    error = refresh_error
            done(path, error)

    def poll():
        if getattr(app, "closing", False):
            app._catalog_switching = False
            return
        if worker is not None and worker.is_alive():
            if time.monotonic() >= deadline:
                finish(None, TimeoutError("ตัวอ่านฐานเดิมยังไม่ปิด · กดเปิดฐานใหม่อีกครั้ง"))
            else:
                app.after(50, poll)
            return
        try:
            path = activate_now(app, pending)
        except Exception as error:
            finish(None, error)
        else:
            finish(path, None)
    app.after(0, poll)
