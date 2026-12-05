"""Exercise live dynamics across block boundaries and mock ASIO producer."""
from array import array
import math
import struct
import time
import unittest

from karaoke.live_dynamics import LiveDynamics
from karaoke.loudness_reference import estimated_true_peak
from karaoke.asio_midi_output import AsioMidiOutput
from test_asio_midi_output import FakeSynth, FakeOutput


def signal(frames, amplitude=.9, start=0):
    return array("f", (v for n in range(start,start+frames) for v in
        (amplitude*math.sin(n*math.pi/2+math.pi/4),
         -amplitude*math.sin(n*math.pi/2+math.pi/4)))).tobytes()


class LiveDynamicsTests(unittest.TestCase):
    def test_reconstruction_bound_across_blocks(self):
        guard=LiveDynamics()
        source=signal(1200)
        chunks=[source[i:i+8*137] for i in range(0,len(source),8*137)]
        result=b"".join(guard.process(block) for block in chunks)
        self.assertEqual(len(result),len(source))
        self.assertLessEqual(estimated_true_peak(result),guard.ceiling)
        self.assertEqual(result,LiveDynamics().process(source))

    def test_loudness_measurement_is_bounded_and_silence_stays_silent(self):
        guard=LiveDynamics()
        block=signal(4800,.1)
        start=time.perf_counter()
        for _ in range(40):
            guard.process(block)
        elapsed=time.perf_counter()-start
        print("LIVE_DYNAMICS synthetic_seconds=4 elapsed_seconds=%.3f" % elapsed)
        self.assertEqual(len(guard.energies),30)
        self.assertIsNotNone(guard.short_term_lufs)
        self.assertEqual(guard.process(bytes(4800*8)),bytes(4800*8))

    def test_nonfinite_pcm_is_sanitized(self):
        guard=LiveDynamics()
        result=guard.process(struct.pack("<4f",math.nan,math.inf,1.,-1.))
        values=struct.unpack("<4f",result)
        self.assertEqual(values[:2],(0.,0.))
        self.assertAlmostEqual(values[2],-values[3])
        with self.assertRaises(ValueError):
            guard.process(b"bad")

    def test_opt_in_asio_producer_uses_guard(self):
        class LoudSynth(FakeSynth):
            def render(self,frames):
                return signal(frames)
        class Sink(FakeOutput):
            def __init__(self,*args,**kwargs):
                super().__init__(*args,**kwargs)
                self.pcm=[]
            def push(self,pcm):
                self.pcm.append(pcm)
                return super().push(pcm)
        engine=AsioMidiOutput("unused",device=0,synth_factory=LoudSynth,
                             output_factory=Sink,chunk_frames=240,target_frames=480,
                             settings={"asio_output":{"live_dynamics":True}})
        try:
            for _ in range(200):
                if engine.output.bridge.frames>=480:
                    break
                time.sleep(.005)
            self.assertEqual(engine.output.bridge.frames,480)
            self.assertTrue(engine.diagnostics()["live_dynamics_experimental"])
            self.assertLessEqual(estimated_true_peak(b"".join(engine.output.pcm)),engine._limiter.ceiling)
        finally:
            engine.close()
