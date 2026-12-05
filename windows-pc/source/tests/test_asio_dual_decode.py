"""Frame-clock medley simulations, no ASIO device or native decoder needed."""
import struct
import unittest

from karaoke.asio_dual_decode import DualDecodeCrossfade


class Deck:
    def __init__(self, left, right):
        self.pair = left, right
        self.calls = []
        self.fail = False
    def render(self, frames):
        self.calls.append(frames)
        if self.fail:
            raise OSError("simulated decoder loss")
        return struct.pack("<%df" % (frames*2), *(self.pair*frames))


class DualDeckTests(unittest.TestCase):
    def test_sample_clock_crossfade_and_promotion(self):
        old, new = Deck(.5,-.5), Deck(-.5,.5)
        mixer = DualDecodeCrossfade(old,new,9)
        a = mixer.render(3)
        b = mixer.render(6)
        samples = struct.unpack("<18f",a+b)
        self.assertAlmostEqual(samples[0],.5)
        self.assertAlmostEqual(samples[-2],-.5)
        self.assertTrue(all(samples[i]>=samples[i+2] for i in range(0,16,2)))
        self.assertTrue(mixer.complete)
        self.assertEqual(mixer.render(4),new.render(4))
        self.assertEqual(old.calls,[3,6])

    def test_correlated_full_scale_no_overload(self):
        mixer=DualDecodeCrossfade(Deck(1.,-1.),Deck(1.,-1.),12)
        self.assertEqual(struct.unpack("<24f",mixer.render(12)),(1.,-1.)*12)

    def test_incoming_failure_preserves_outgoing_and_latches(self):
        old,new=Deck(.2,-.2),Deck(.3,-.3)
        mixer=DualDecodeCrossfade(old,new,10)
        mixer.render(3)
        new.fail=True
        self.assertEqual(mixer.render(3),old.render(3))
        self.assertTrue(mixer.failed)
        self.assertFalse(mixer.complete)
        self.assertEqual(mixer.render(3),old.render(3))
        self.assertEqual(new.calls,[3,3])

    def test_invalid_frames_and_outgoing_failure(self):
        old,new=Deck(.2,-.2),Deck(.3,-.3)
        with self.assertRaises(ValueError):
            DualDecodeCrossfade(old,old,10)
        mixer=DualDecodeCrossfade(old,new,10,max_block=8)
        with self.assertRaises(ValueError):
            mixer.render(9)
        old.fail=True
        with self.assertRaises(OSError):
            mixer.render(4)
