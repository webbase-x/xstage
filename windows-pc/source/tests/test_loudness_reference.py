"""Synthetic PCM tests; independent of SoundFont or audio hardware."""
from array import array
import math
import struct
import unittest

from karaoke.loudness_reference import integrated_lufs, estimated_true_peak, normalize_offline


def tone(amplitude, hz=1000, seconds=.5, phase=0.):
    return array("f", (v for n in range(round(48000*seconds))
                      for v in (amplitude*math.sin(2*math.pi*hz*n/48000+phase),)*2)).tobytes()


class LoudnessReferenceTests(unittest.TestCase):
    def test_gated_k_weighting_silence_and_level_difference(self):
        self.assertIsNone(integrated_lufs(bytes(48000*8)))
        self.assertIsNone(integrated_lufs(tone(.1, seconds=.1)))
        loud = integrated_lufs(tone(.1))
        quiet = integrated_lufs(tone(.05))
        self.assertAlmostEqual(loud-quiet, 20*math.log10(2), places=5)
        self.assertTrue(-22 < loud < -18)

    def test_intersample_overshoot(self):
        pcm = tone(.95, hz=12000, seconds=.02, phase=math.pi/4)
        samples = struct.unpack("<%df" % (len(pcm)//4), pcm)
        self.assertLess(max(map(abs,samples)), .7)
        self.assertGreater(estimated_true_peak(pcm), .9)

    def test_linked_gain_respects_estimated_peak_and_preserves_length(self):
        pcm = tone(.95, hz=12000, seconds=.02, phase=math.pi/4)
        out, info = normalize_offline(pcm, ceiling_dbtp=-3.)
        self.assertEqual(len(out), len(pcm))
        self.assertLessEqual(estimated_true_peak(out), 10**(-3/20)+1e-6)
        self.assertLess(info["gain_db"], 0.)
        self.assertTrue(info["reference_only"])

    def test_bad_pcm_and_configuration(self):
        for pcm in (b"bad", struct.pack("<2f", math.inf, 0.)):
            with self.assertRaises(ValueError):
                integrated_lufs(pcm)
        with self.assertRaises(ValueError):
            estimated_true_peak(b"", sample_rate=44100)
        with self.assertRaises(ValueError):
            normalize_offline(b"", ceiling_dbtp=1.)
