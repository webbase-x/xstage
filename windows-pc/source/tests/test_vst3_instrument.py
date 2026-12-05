"""Mock VST3 instrument mapping and dry fallback regression."""
import struct
import tempfile
from pathlib import Path
import unittest
from karaoke.vst3_instrument import VstInstrumentSynth


class InstrumentRoutingTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.plugin=Path(self.tmp.name)/"test.vst3"
        self.plugin.touch()
        self.bass=[]
        self.hosts=[]
        owner=self
        class Bass:
            def __init__(self,*args,**kwargs):
                self.messages=[]
                self.closed=False
                owner.bass.append(self)
            def send(self,message):
                self.messages.append(message)
            def reset(self):pass
            def render(self,frames):
                sample=.4 if self is owner.bass[0] else .1
                return struct.pack("<%df"%(frames*2),*(sample,-sample)*frames)
            def close(self):self.closed=True
        class Host:
            def __init__(self,*args,**kwargs):
                self.failure=""
                self.messages=[]
                self.closed=False
                owner.hosts.append(self)
            def open(self,*args,**kwargs):
                return {"audio_inputs":0,"event_inputs":1}
            def process_pcm(self,pcm,midi):
                self.messages.extend(midi)
                if self.failure:return pcm
                return struct.pack("<%df"%(len(pcm)//4),*(.2,-.2)*(len(pcm)//8))
            def close(self):self.closed=True
        self.engine=VstInstrumentSynth(Path(self.tmp.name),settings={"vst3_instrument":{
            "enabled":True,"channel":2,"plugin":str(self.plugin)}},decode=True,bass_factory=Bass,bridge_factory=Host)
        self.addCleanup(self.engine.close)

    def test_channel_replacement_and_volume(self):
        selected=bytes([0x92,60,100])
        other=bytes([0x91,62,100])
        volume=bytes([0xb2,7,127])
        for event in (selected,other,volume):self.engine.send(event)
        self.assertEqual(self.bass[0].messages,[selected,other,volume])
        self.assertEqual(self.bass[1].messages,[other])
        result=struct.unpack("<2f",self.engine.render(1))
        self.assertAlmostEqual(result[0],.3)
        self.assertAlmostEqual(result[1],-.3)
        self.assertEqual(self.hosts[0].messages,[selected])

    def test_plugin_failure_restores_full_bass(self):
        self.hosts[0].failure="simulated crash"
        self.assertAlmostEqual(struct.unpack("<2f",self.engine.render(1))[0],.4)
        self.assertTrue(self.hosts[0].closed)
        self.assertAlmostEqual(struct.unpack("<2f",self.engine.render(1))[0],.4)

    def test_reset_releases_plugin_notes(self):
        self.engine.send(bytes([0x92,60,100]))
        self.engine.reset()
        self.engine.render(1)
        self.assertEqual(self.hosts[0].messages,[bytes([0xb2,cc,0]) for cc in (64,120,123,121)])
