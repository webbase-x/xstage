"""Simulate media device survival and failure across a suspend gap."""
import unittest
from karaoke.media_resume import MediaResumeGuard


class Engine:
    def __init__(self):
        self.playing=True
        self.ended=False
        self.duration=100.
        self.calls=[]
        self.pause_error=False
        self.seek_error=False
    def pause(self):
        self.calls.append("pause")
        if self.pause_error:
            raise OSError("device stopped")
        self.playing=False
    def seek(self,position):
        self.calls.append(("seek",position))
        if self.seek_error:
            raise OSError("invalid stream")
    def play(self):
        self.calls.append("play")
        self.playing=True


class MediaResumeTests(unittest.TestCase):
    def setUp(self):
        self.now=0.
        self.guard=MediaResumeGuard(clock=lambda:self.now)
        self.engine=Engine()
        self.guard.observe(self.engine,12.5)

    def test_resume_existing_decoder_after_gap(self):
        self.now=3600.
        self.assertTrue(self.guard.before_pump(self.engine))
        self.assertEqual(self.engine.calls,["pause",("seek",12.5),"play"])
        self.assertTrue(self.engine.playing)
        self.assertFalse(self.engine.ended)
        self.assertFalse(self.guard.before_pump(self.engine))

    def test_pause_failure_can_recover_same_stream(self):
        self.engine.pause_error=True
        self.now=3600.
        self.assertTrue(self.guard.before_pump(self.engine))
        self.assertTrue(self.engine.playing)

    def test_bad_handle_raises_and_does_not_repeat(self):
        self.now=3600.
        self.engine.seek_error=True
        with self.assertRaises(OSError):
            self.guard.before_pump(self.engine)
        self.assertFalse(self.guard.before_pump(self.engine))
        self.assertNotIn("play",self.engine.calls)

    def test_paused_replaced_and_manually_invalidated(self):
        self.now=3600.
        self.engine.playing=False
        self.assertFalse(self.guard.before_pump(self.engine))
        self.assertFalse(self.guard.before_pump(Engine()))
        self.guard.clear()
        self.engine.playing=True
        self.assertFalse(self.guard.before_pump(self.engine))
        self.assertFalse(self.engine.calls)
