"""Native host smoke: load an actual SDK-built test-only instrument and send MIDI."""
import argparse
from pathlib import Path
import struct
from karaoke.isolated_plugin_bridge import IsolatedPluginBridge

parser=argparse.ArgumentParser()
parser.add_argument("host",type=Path)
parser.add_argument("plugin",type=Path)
args=parser.parse_args()
host=IsolatedPluginBridge([str(args.host.resolve())],timeout=1.)
try:
    host.open(args.plugin,sample_rate=48000,block_frames=240)
    dry=bytes(240*8)
    assert host.process_pcm(dry)==dry and not host.failure,host.failure
    wet=host.process_pcm(dry,[b"\x90\x3c\x64"])
    assert not host.failure,host.failure
    assert struct.unpack("<480f",wet)==(.125,-.125)*240,"note-on did not generate fixture audio"
    assert host.process_pcm(dry,[b"\x80\x3c\x00"])==dry and not host.failure,host.failure
    print("PASS: native VST3 module load, MIDI note-on/off, stereo float32, isolated host")
finally:
    host.close()
