"""Fake native host exercises crash, timeout and validation; no VST3 SDK."""
from pathlib import Path
from tempfile import TemporaryDirectory
import struct
import sys
import unittest

from karaoke.isolated_plugin_bridge import IsolatedPluginBridge

HOST = """
import json, sys, time, os
for line in sys.stdin:
    request=json.loads(line)
    reply=dict(protocol=1,id=request['id'],ok=True)
    if request['op']=='open':
        reply.update(channels=2,sample_rate=request['sample_rate'])
        mode=os.path.basename(request['plugin']).split('.')[0]
    else:
        if mode=='crash': sys.exit(7)
        if mode=='hang': time.sleep(10)
        reply['pcm']=request['pcm'] if mode!='malformed' else 'AAAA'
    print(json.dumps(reply),flush=True)
"""


class IsolatedHostTests(unittest.TestCase):
    def setUp(self):
        temp=TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root=Path(temp.name)
        script=self.root/'host.py'
        script.write_text(HOST,encoding='utf8')
        self.host=IsolatedPluginBridge([sys.executable,'-u',str(script)],timeout=.2)
        self.addCleanup(self.host.close)
        self.pcm=struct.pack('<4f',.1,-.1,.2,-.2)

    def open(self, mode):
        plugin=self.root/(mode+'.vst3')
        plugin.touch()
        self.host.open(plugin)

    def test_open_process_close(self):
        self.open('ok')
        self.assertEqual(self.host.process_pcm(self.pcm,[b'\x90\x3c\x64']),self.pcm)
        self.assertFalse(self.host.failure)
        self.host.close()
        self.assertIsNone(self.host.process)

    def test_crash_latches_dry_until_explicit_reopen(self):
        self.open('crash')
        self.assertEqual(self.host.process_pcm(self.pcm),self.pcm)
        self.assertTrue(self.host.failure)
        self.assertIsNone(self.host.process)
        self.assertEqual(self.host.process_pcm(self.pcm),self.pcm)
        self.open('ok')
        self.assertFalse(self.host.failure)
        self.assertEqual(self.host.process_pcm(self.pcm),self.pcm)

    def test_hung_and_malformed_plugin_fall_back(self):
        for mode in ('hang','malformed'):
            with self.subTest(mode=mode):
                self.open(mode)
                self.assertEqual(self.host.process_pcm(self.pcm),self.pcm)
                self.assertTrue(self.host.failure)
                self.assertIsNone(self.host.process)
