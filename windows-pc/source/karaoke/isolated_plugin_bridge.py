"""Bounded client for a separately installed native VST3 host process.

The native host must implement protocol 1. This module deliberately never
loads a VST3 DLL in the Karaoke process. No host binary is bundled here.
Call only from a non-real-time producer; on error return the original PCM
and latch bypass until an explicit re-open. Do not retry a crashed plugin
on every audio block.
"""
import base64
import json
from pathlib import Path
import queue
import subprocess
import threading

MAX_MESSAGE = 128 * 1024
MAX_FRAMES = 4800


class IsolatedPluginBridge:
    def __init__(self, host_command, *, timeout=.15):
        if not isinstance(host_command, (tuple, list)) or not host_command:
            raise ValueError("an explicitly configured native host command is required")
        if not .01 <= timeout <= 5:
            raise ValueError("host deadline out of range")
        self.command = tuple(str(value) for value in host_command)
        if not Path(self.command[0]).is_absolute() or not Path(self.command[0]).is_file():
            raise ValueError("select a real host executable explicitly")
        self.timeout = float(timeout)
        self.process = None
        self.failure = ""
        self._id = 0
        self._lock = threading.RLock()
        self._worker = None

    def _exchange(self, request, *, deadline=None):
        process = self.process
        if process is None or process.poll() is not None:
            raise OSError("plugin host unavailable")
        if self._worker is not None and self._worker.is_alive():
            raise OSError("plugin host request still running")
        self._id += 1
        request = dict(request, id=self._id, protocol=1)
        payload = json.dumps(request, allow_nan=False, separators=(",", ":")).encode("utf8") + b"\n"
        if len(payload) > MAX_MESSAGE:
            raise ValueError("plugin request too large")
        done = queue.Queue(maxsize=1)
        def work():
            try:
                view = memoryview(payload)
                while view:
                    written = process.stdin.write(view)
                    if not written:
                        raise OSError("plugin pipe closed")
                    view = view[written:]
                process.stdin.flush()
                raw = process.stdout.readline(MAX_MESSAGE+1)
                if not raw.endswith(b"\n") or len(raw) > MAX_MESSAGE:
                    raise OSError("truncated or oversized plugin response")
                reply = json.loads(raw)
                if not isinstance(reply, dict) or reply.get("id") != request["id"] or reply.get("protocol") != 1:
                    raise OSError("plugin host protocol mismatch")
                if reply.get("ok") is not True:
                    detail = reply.get("error")
                    raise OSError("plugin host rejected request" + (": " + detail[:400] if isinstance(detail, str) else ""))
                done.put((True, reply))
            except Exception as error:
                done.put((False, error))
        worker = threading.Thread(target=work, name="vst3-ipc", daemon=True)
        self._worker = worker
        worker.start()
        try:
            ok, reply = done.get(timeout=self.timeout if deadline is None else deadline)
        except queue.Empty as error:
            raise TimeoutError("plugin host deadline exceeded") from error
        worker.join(timeout=self.timeout)
        if not ok:
            raise reply
        return reply

    def open(self, plugin, *, sample_rate=48000, block_frames=240):
        with self._lock:
            self.close()
            plugin = Path(plugin).resolve(strict=True)
            if plugin.suffix.lower() != ".vst3" or not 8000 <= sample_rate <= 192000 or not 1 <= block_frames <= MAX_FRAMES:
                raise ValueError("invalid plugin or PCM configuration")
            self.failure = ""
            self._id = 0
            try:
                self.process = subprocess.Popen(
                    self.command, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                    stderr=subprocess.DEVNULL, shell=False, bufsize=0,
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
                reply = self._exchange(dict(op="open", plugin=str(plugin), sample_rate=sample_rate,
                                            block_frames=block_frames, channels=2), deadline=5)
                if reply.get("channels") != 2 or reply.get("sample_rate") != sample_rate:
                    raise OSError("plugin host PCM format mismatch")
                return reply
            except Exception as error:
                self.failure = str(error)
                self.close()
                raise

    def process_pcm(self, pcm, midi=()):
        """Stereo float32 effect processing with exact-length dry fallback."""
        if len(pcm) % 8 or len(pcm) > MAX_FRAMES*8:
            raise ValueError("invalid stereo float32 block")
        if not pcm:
            return pcm
        with self._lock:
            if self.failure or self.process is None:
                return pcm
            try:
                if len(midi) > 1024 or any(not isinstance(event, bytes) or not 1 <= len(event) <= 3 for event in midi):
                    raise ValueError("invalid MIDI event block")
                reply = self._exchange(dict(op="process", frames=len(pcm)//8,
                    pcm=base64.b64encode(pcm).decode("ascii"),
                    midi=[event.hex() for event in midi]))
                wet = base64.b64decode(reply["pcm"], validate=True)
                if len(wet) != len(pcm):
                    raise OSError("plugin returned incorrect PCM length")
                import struct
                import math
                if any(not math.isfinite(value[0]) or abs(value[0]) > 16
                       for value in struct.iter_unpack("<f", wet)):
                    raise OSError("plugin returned invalid PCM")
                return wet
            except Exception as error:
                self.failure = str(error)
                try:
                    self.close()
                except OSError as cleanup_error:
                    self.failure += '; cleanup: ' + str(cleanup_error)
                return pcm

    def close(self):
        with self._lock:
            process, self.process = self.process, None
            worker, self._worker = self._worker, None
            if process is not None:
                if process.poll() is None:
                    process.kill()
                process.wait(timeout=2)
                if worker is not None:
                    worker.join(timeout=2)
                for stream in (process.stdin, process.stdout):
                    if stream is not None:
                        stream.close()
