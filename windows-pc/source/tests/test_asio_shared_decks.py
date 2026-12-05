"""Single ASIO sink and shared decoder lifetime regression (mock hardware)."""
import struct
import time
import unittest
from types import SimpleNamespace
from karaoke.asio_shared_decks import SharedAsioCore, prepare_output, switch
from karaoke.asio_failover import FailoverMidiOutput
from test_asio_midi_output import FakeSynth, FakeOutput


class SharedDeckTests(unittest.TestCase):
    def setUp(self):
        self.decoders=[]
        self.sinks=[]
        self.bass=[]
        owner=self
        class Synth(FakeSynth):
            def __init__(self,*args,**kwargs):
                super().__init__(*args,**kwargs)
                self.amplitude=.2 if not owner.decoders else .6
                self.closed_count=0
                owner.decoders.append(self)
            def render(self,frames):
                return struct.pack("<%df"%(frames*2),*(self.amplitude,-self.amplitude)*frames)
            def close(self):
                self.closed_count+=1
                super().close()
        class Sink(FakeOutput):
            def __init__(self,*args,**kwargs):
                super().__init__(*args,**kwargs)
                owner.sinks.append(self)
        self.core=SharedAsioCore("unused",device=0,synth_factory=Synth,
                                 output_factory=Sink,chunk_frames=24,target_frames=48)
        self.addCleanup(self.core.shutdown)
        self.wrapper=FailoverMidiOutput(self.core.initial,self.fallback)
        for _ in range(200):
            if self.sinks[0].bridge.frames>=48:
                break
            time.sleep(.005)
        self.assertEqual(self.sinks[0].bridge.frames,48)

    def fallback(self):
        self.assertTrue(self.sinks[0].closed,"ASIO must close before BASS opens")
        output=FakeSynth("unused",decode=True)
        self.bass.append(output)
        return output

    def test_shared_transition_uses_one_sink_and_retires_only_old_decoder(self):
        nxt=prepare_output(self.wrapper)
        old,new=SimpleNamespace(output=self.wrapper),SimpleNamespace(output=nxt)
        self.assertEqual(len(self.sinks),1)
        self.assertEqual(len(self.decoders),2)
        self.assertEqual(struct.unpack("<2f",self.core._render_pcm(1))[0],struct.unpack("<f",struct.pack("<f",.2))[0])
        self.assertTrue(switch(old,new,4/48000))
        samples=struct.unpack("<8f",self.core._render_pcm(4))
        self.assertAlmostEqual(samples[0],.2)
        self.assertAlmostEqual(samples[-2],.6)
        self.assertTrue(self.core.complete(nxt.active))
        self.wrapper.close()
        self.assertTrue(self.decoders[0].closed)
        self.assertFalse(self.decoders[1].closed)
        self.assertFalse(self.sinks[0].closed)
        nxt.close()
        self.assertTrue(self.sinks[0].closed)
        self.assertEqual([d.closed_count for d in self.decoders],[1,1])

    def test_discard_preload_keeps_current_and_allows_retry(self):
        nxt=prepare_output(self.wrapper)
        nxt.close()
        self.assertFalse(self.sinks[0].closed)
        self.assertTrue(self.core.can_prepare(self.wrapper.active))
        self.assertTrue(self.decoders[1].closed)
        self.wrapper.close()
        self.assertTrue(self.sinks[0].closed)

    def test_sequential_switch_and_selected_only_failover(self):
        nxt=prepare_output(self.wrapper)
        self.assertTrue(switch(SimpleNamespace(output=self.wrapper),SimpleNamespace(output=nxt),0))
        self.assertTrue(self.core.complete(nxt.active))
        with self.assertRaises(OSError):
            self.wrapper.active.shutdown_for_failover()
        self.assertFalse(self.sinks[0].closed)
        nxt.active.shutdown_for_failover()
        self.assertTrue(self.sinks[0].closed)
        self.assertEqual([d.closed_count for d in self.decoders],[1,1])
        self.assertFalse(self.bass)
