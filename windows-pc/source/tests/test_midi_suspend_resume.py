"""Suspend/resume regression using deterministic independent clock jumps."""
from types import SimpleNamespace
import unittest

from karaoke.playback import MidiPlayer


class Clock:
    def __init__(self):
        self.now = 0.
    def __call__(self):
        return self.now


class Output:
    def __init__(self):
        self.messages = []
        self.resets = 0
    def send(self, data):
        self.messages.append(data)
    def reset(self):
        self.resets += 1
    def close(self):
        pass


class ResumeTests(unittest.TestCase):
    def setUp(self):
        self.clock, self.wall, self.out = Clock(), Clock(), Output()
        self.player = MidiPlayer(self.out, clock=self.clock, wall_clock=self.wall, resume_gap=5)
        self.player.song = SimpleNamespace(events=[
            SimpleNamespace(at=1., data=b"\x90\x3c\x64"),
            SimpleNamespace(at=2., data=b"\x80\x3c\x00"),
            SimpleNamespace(at=3., data=b"\x90\x40\x64"),
            SimpleNamespace(at=8., data=b"\x80\x40\x00")])
        self.player.duration = 10.
        self.player.times = [e.at for e in self.player.song.events]
        self.player.play()

    def test_suspend_does_not_skip_song_or_burst_midi(self):
        self.clock.now = self.wall.now = 1.5
        self.player.pump()
        self.assertEqual(self.player.cursor, 1)
        self.out.messages.clear()
        self.clock.now = self.wall.now = 3610.
        self.player.pump()
        self.assertAlmostEqual(self.player.position, 1.5)
        self.assertTrue(self.player.playing)
        self.assertFalse(self.player.ended)
        self.assertEqual(self.player.resume_count, 1)
        self.assertFalse(any(data[0] & 0xf0 == 0x90 for data in self.out.messages))
        self.clock.now += 1.6
        self.wall.now += 1.6
        self.player.pump()
        self.assertEqual(self.player.cursor, 3)

    def test_wall_only_gap_and_paused_song(self):
        self.clock.now = 1.
        self.wall.now = 1.
        self.player.pump()
        self.wall.now += 600.
        self.player.pump()
        self.assertEqual(self.player.resume_count, 1)
        self.assertAlmostEqual(self.player.position, 1.)
        self.player.pause()
        self.clock.now += 3600.
        self.wall.now += 3600.
        self.player.pump()
        self.assertFalse(self.player.playing)
        self.assertFalse(self.player.ended)
        self.player.play()
        self.player.pump()
        self.assertEqual(self.player.resume_count, 1)

    def test_manual_seek_reanchors_resume_detector(self):
        self.clock.now = self.wall.now = 3600.
        self.player.seek(4.)
        self.player.pump()
        self.assertEqual(self.player.resume_count, 0)
        self.assertEqual(self.player.position, 4.)
