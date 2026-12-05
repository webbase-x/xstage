"""Experimental one-channel VST3 instrument routing with full BASS dry fallback.

A second decode-only BASS stream renders all *unmapped* channels. The full
BASS stream remains current even while the plugin works, so a failed plugin
does not leave the mapped instrument silent. No plugin code runs in-process.
Only explicitly configured native host and VST3 module paths are used.
"""
from array import array
import math
from pathlib import Path
import sys
import threading

from .bass import BassSynth
from .isolated_plugin_bridge import IsolatedPluginBridge

MAX_EVENTS = 1024


def configuration(settings):
    raw = (settings or {}).get("vst3_instrument")
    if not isinstance(raw, dict) or raw.get("enabled") is not True:
        return None
    channel = raw.get("channel")
    if type(channel) is not int or not 0 <= channel <= 15:
        raise ValueError("VST3 MIDI channel must be 1–16")
    plugin = Path(str(raw.get("plugin", "")))
    if not plugin.is_absolute() or plugin.suffix.lower() != ".vst3" or not plugin.exists():
        raise ValueError("select an existing VST3 instrument explicitly")
    return channel, plugin.resolve(strict=True)


class VstInstrumentSynth:
    def __init__(self, native, *, settings=None, decode=False,
                 bass_factory=BassSynth, bridge_factory=IsolatedPluginBridge):
        if decode is not True:
            raise ValueError("VST3 instrument requires decode-only PCM")
        config = configuration(settings)
        if config is None:
            raise ValueError("VST3 instrument is not enabled")
        self.channel, plugin = config
        self.lock = threading.RLock()
        self.full = self.filtered = self.bridge = None
        self.pending = []
        self.gain = 100/127
        self.failure = ""
        try:
            self.full = bass_factory(native, settings=settings, decode=True)
            host = Path(native).resolve() / "xstage_vst3_host.exe"
            self.bridge = bridge_factory([str(host)], timeout=.03)
            reply = self.bridge.open(plugin, sample_rate=48000, block_frames=4800)
            if not isinstance(reply, dict) or reply.get("audio_inputs") != 0 or reply.get("event_inputs") != 1:
                raise ValueError("VST3 module is not a supported instrument")
            self.filtered = bass_factory(native, settings=settings, decode=True)
        except Exception as exc:
            # Preserve normal BASS playback when a host or plugin is absent.
            self.failure = str(exc)
            if self.full is None:
                raise
            if self.bridge is not None:
                try:
                    self.bridge.close()
                except Exception:
                    pass
                self.bridge = None

    def _queue(self, data):
        if len(self.pending) >= MAX_EVENTS:
            self.failure = "VST3 MIDI event queue overflow"
            self.pending.clear()
            return
        self.pending.append(bytes(data))

    def send(self, data):
        with self.lock:
            result = self.full.send(data)
            if self.failure or self.filtered is None:
                return result
            if not data or not 0x80 <= data[0] <= 0xef or (data[0]&15) != self.channel:
                self.filtered.send(data)
                return result
            kind = data[0]&0xf0
            # Selected channel is entirely replaced by the plugin when healthy.
            # Retain its controllers in the full BASS decoder for fallback.
            if kind == 0xb0 and len(data)==3 and data[1]==7:
                self.gain = data[2]/127
            elif kind in (0x80,0x90,0xb0,0xd0,0xe0):
                self._queue(data)
            return result

    def reset(self):
        with self.lock:
            self.full.reset()
            if self.filtered is not None and not self.failure:
                self.filtered.reset()
                self.pending.clear()
                for cc in (64,120,123,121):
                    self._queue(bytes([0xb0|self.channel,cc,0]))

    def render(self, frames):
        with self.lock:
            dry = self.full.render(frames)
            if self.failure or self.filtered is None or self.bridge is None:
                return dry
            try:
                other = self.filtered.render(frames)
                if len(dry)!=frames*8 or len(other)!=len(dry):
                    raise OSError("invalid decode length")
                events,self.pending=self.pending,[]
                wet=self.bridge.process_pcm(bytes(len(dry)),events)
                if self.bridge.failure:
                    raise OSError(self.bridge.failure)
                if len(wet)!=len(other):
                    raise OSError("invalid VST3 output length")
                a,b=array("f"),array("f")
                a.frombytes(other);b.frombytes(wet)
                if sys.byteorder!="little":
                    a.byteswap();b.byteswap()
                for i,(x,y) in enumerate(zip(a,b)):
                    if not math.isfinite(x) or not math.isfinite(y):
                        raise OSError("invalid instrument PCM")
                    a[i]=max(-1.,min(1.,x+y*self.gain))
                if sys.byteorder!="little":
                    a.byteswap()
                return a.tobytes()
            except Exception as exc:
                self.failure=str(exc)
                self.pending.clear()
                try:
                    self.bridge.close()
                except Exception:
                    pass
                return dry

    def _effect(self, method, *args, **kwargs):
        with self.lock:
            result=getattr(self.full,method)(*args,**kwargs)
            if self.filtered is not None and not self.failure:
                getattr(self.filtered,method)(*args,**kwargs)
            return result

    def set_channel_tone(self,*args,**kwargs):
        return self._effect("set_channel_tone",*args,**kwargs)
    def set_drum_tone(self,*args,**kwargs):
        return self._effect("set_drum_tone",*args,**kwargs)
    def set_channel_eq(self,*args,**kwargs):
        return self._effect("set_channel_eq",*args,**kwargs)

    def close(self):
        with self.lock:
            first=None
            for name in ("bridge","filtered","full"):
                obj=getattr(self,name)
                setattr(self,name,None)
                if obj is not None:
                    try:
                        obj.close()
                    except Exception as exc:
                        if first is None:
                            first=exc
            self.pending.clear()
            if first is not None:
                raise first
