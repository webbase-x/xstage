"""Single-device PCM transition primitive for ASIO medley.

Two decode-only decks render into one interleaved float32 stream, never
open a second ASIO output. Frame progress is independent of UI tick rate.
The scheduler owns both decks and must explicitly promote the incoming
deck. This component does not yet implement the queue/scheduler handoff.
"""
from array import array
import math
import sys


def _samples(pcm, frames):
    if len(pcm) != frames*8:
        raise OSError("decode deck returned an incomplete stereo block")
    values = array("f")
    values.frombytes(pcm)
    if sys.byteorder != "little":
        values.byteswap()
    if any(not math.isfinite(value) for value in values):
        raise OSError("decode deck returned invalid PCM")
    return values


def _bytes(values):
    if sys.byteorder != "little":
        values.byteswap()
    return values.tobytes()


class DualDecodeCrossfade:
    """Render a bounded, linked-stereo transition at the PCM frame clock.

    A raised-cosine convex ramp avoids clipping correlated full-scale
    signals. On incoming failure the old stream continues at full gain.
    Both decoders must be configured for the same sample rate and channels.
    """
    def __init__(self, outgoing, incoming, fade_frames, *, max_block=4800):
        if outgoing is incoming or not callable(getattr(outgoing, "render", None)) or not callable(getattr(incoming, "render", None)):
            raise ValueError("two independent decode decks required")
        if type(fade_frames) is not int or not 2 <= fade_frames <= 48000*30:
            raise ValueError("invalid crossfade duration")
        if type(max_block) is not int or not 1 <= max_block <= 4800:
            raise ValueError("invalid maximum block size")
        self.outgoing, self.incoming = outgoing, incoming
        self.fade_frames = fade_frames
        self.max_block = max_block
        self.rendered = 0
        self.failed = False
        self.error = ""

    @property
    def complete(self):
        return not self.failed and self.rendered >= self.fade_frames

    def render(self, frames):
        if type(frames) is not int or not 1 <= frames <= self.max_block:
            raise ValueError("invalid render request")
        if self.complete:
            pcm = self.incoming.render(frames)
            _samples(pcm, frames)
            return pcm
        old = self.outgoing.render(frames)
        a = _samples(old, frames)
        if self.failed:
            return old
        try:
            b = _samples(self.incoming.render(frames), frames)
        except (OSError, ValueError, RuntimeError) as error:
            self.failed, self.error = True, str(error)
            return old
        mixed = array("f")
        for frame in range(frames):
            ratio = min(1., (self.rendered+frame)/(self.fade_frames-1))
            weight = .5 - .5*math.cos(math.pi*ratio)
            for c in (0,1):
                index = frame*2+c
                value = a[index]*(1-weight) + b[index]*weight
                mixed.append(max(-1.,min(1.,value)))
        self.rendered = min(self.fade_frames, self.rendered+frames)
        return _bytes(mixed)
