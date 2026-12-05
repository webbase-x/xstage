"""UI-thread media recovery after suspend or long scheduling gaps.

Only reuse the current decoder/stream. Never start another queued song or
open a second audio device. Invalid handles fail through normal playback
error handling rather than claiming successful recovery.
"""
import math
import time


class MediaResumeGuard:
    def __init__(self, gap=5., clock=time.monotonic):
        self.gap = gap
        self.clock = clock
        self.clear()
        self.recoveries = 0

    def clear(self):
        self.engine = None
        self.stamp = None
        self.position = None
        self.playing = False

    def observe(self, engine, position):
        if not math.isfinite(position) or position < 0:
            self.clear()
            return
        self.engine = engine
        self.stamp = self.clock()
        self.position = position
        self.playing = bool(engine.playing and not engine.ended)

    def before_pump(self, engine):
        if (self.engine is not engine or self.stamp is None or
                self.clock() - self.stamp < self.gap or
                not self.playing or not engine.playing):
            return False
        position = self.position
        self.clear()  # A failed recovery must not loop forever.
        if not 0 <= position < engine.duration:
            return False
        try:
            engine.pause()
        except OSError:
            # The existing backend may already have stopped while suspended.
            # A seek/play on this same stream may still succeed. Never reopen
            # a device implicitly; if either fails the caller stops safely.
            engine.playing = False
        engine.seek(position)
        engine.play()
        engine.ended = False
        self.recoveries += 1
        self.observe(engine, position)
        return True


def _supported(engine):
    from .playback import MediaPlayer
    from .pcm_player import PcmPlayer
    return isinstance(engine, (MediaPlayer, PcmPlayer))


def invalidate(app):
    guard = app.__dict__.get("_media_resume_guard")
    if guard is not None:
        guard.clear()


def before_pump(app):
    engine = app.engine
    if not _supported(engine):
        invalidate(app)
        return False
    guard = app.__dict__.get("_media_resume_guard")
    return guard.before_pump(engine) if guard is not None else False


def observe(app, position):
    engine = app.engine
    if not _supported(engine):
        invalidate(app)
        return
    guard = app.__dict__.get("_media_resume_guard")
    if guard is None:
        guard = app.__dict__["_media_resume_guard"] = MediaResumeGuard()
    guard.observe(engine, position)
