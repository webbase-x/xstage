"""Offline stereo 48 kHz loudness and intersample-peak reference DSP.

Uses BS.1770 48 kHz K-weighting coefficients, 400 ms blocks / 100 ms
hop and absolute/relative gating. The windowed-sinc 4x peak estimate is
not an ITU conformance-certified meter. Never execute in an ASIO callback.
Offline normalization applies one linked gain to avoid boundary discontinuities.
"""
from array import array
from collections import deque
import math
import sys

RATE = 48000
BLOCK = 19200
HOP = 4800
MAX_SECONDS = 600
SHELF_B = (1.53512485958697, -2.69169618940638, 1.19839281085285)
SHELF_A = (-1.69065929318241, .73248077421585)
HP_B = (1., -2., 1.)
HP_A = (-1.99004745483398, .99007225036621)


def _values(pcm):
    if len(pcm) % 8:
        raise ValueError("expected interleaved stereo float32")
    if len(pcm) > RATE * MAX_SECONDS * 8:
        raise ValueError("offline analysis exceeds ten-minute bound")
    samples = array("f")
    samples.frombytes(pcm)
    if sys.byteorder != "little":
        samples.byteswap()
    if any(not math.isfinite(v) or abs(v) > 16 for v in samples):
        raise ValueError("non-finite or invalid PCM")
    return samples


def _bytes(samples):
    if sys.byteorder != "little":
        samples.byteswap()
    return samples.tobytes()


class _Biquad:
    def __init__(self, b, a):
        self.b, self.a = b, a
        self.x1 = self.x2 = self.y1 = self.y2 = 0.

    def step(self, x):
        b, a = self.b, self.a
        y = b[0]*x + b[1]*self.x1 + b[2]*self.x2 - a[0]*self.y1 - a[1]*self.y2
        self.x2, self.x1 = self.x1, x
        self.y2, self.y1 = self.y1, y
        return y


def _lufs(energy):
    return -.691 + 10 * math.log10(energy) if energy > 0 else float("-inf")


def integrated_lufs(pcm, *, sample_rate=RATE):
    """Return gated stereo integrated loudness or None for silence/short clips."""
    if sample_rate != RATE:
        raise ValueError("reference meter requires 48 kHz PCM")
    values = _values(pcm)
    filters = [(_Biquad(SHELF_B, SHELF_A), _Biquad(HP_B, HP_A)) for _ in range(2)]
    blocks = []
    recent = deque(maxlen=BLOCK // HOP)
    subtotal = 0.
    for index in range(0, len(values), 2):
        l, r = (hp.step(shelf.step(values[index+c])) for c, (shelf, hp) in enumerate(filters))
        subtotal += l*l + r*r
        if (index//2 + 1) % HOP == 0:
            recent.append(subtotal)
            subtotal = 0.
            if len(recent) == BLOCK // HOP:
                energy = sum(recent)/BLOCK
                if _lufs(energy) >= -70:
                    blocks.append(energy)
    if not blocks:
        return None
    threshold = _lufs(sum(blocks)/len(blocks)) - 10
    gated = [value for value in blocks if _lufs(value) >= threshold]
    return _lufs(sum(gated)/len(gated)) if gated else None


def _phase(phase, radius=12):
    weights = []
    for k in range(-radius+1, radius+1):
        x = phase/4 - k
        sinc = math.sin(math.pi*x)/(math.pi*x) if x else 1.
        window = .5+.5*math.cos(math.pi*x/radius) if abs(x) < radius else 0.
        weights.append(sinc*window)
    total = sum(weights)
    return tuple(value/total for value in weights)


_PHASES = tuple(_phase(p) for p in (1, 2, 3))


def _peak(values):
    frames = len(values)//2
    peak = max(map(abs, values), default=0.)
    # Zero extension includes start/end reconstruction. Every phase is
    # evaluated with both channels; never clip individual channels.
    for frame in range(-12, frames+12):
        for channel in (0, 1):
            taps = [values[2*k+channel] if 0 <= k < frames else 0.
                    for k in range(frame-11, frame+13)]
            for weights in _PHASES:
                peak = max(peak, abs(sum(x*w for x,w in zip(taps,weights))))
    return peak


def estimated_true_peak(pcm, *, sample_rate=RATE):
    if sample_rate != RATE:
        raise ValueError("reference meter requires 48 kHz PCM")
    return _peak(_values(pcm))


def normalize_offline(pcm, *, target_lufs=-16., ceiling_dbtp=-1.,
                      max_gain_db=6., sample_rate=RATE):
    """Linked loudness gain constrained by a 4x estimated peak ceiling.

    This is an offline gain/peak guard, not a real-time lookahead limiter.
    No clipping, no new latency in the live output, and no implicit gain on
    silence or clips too short for integrated measurement.
    """
    if (not all(math.isfinite(x) for x in (target_lufs, ceiling_dbtp, max_gain_db))
            or not -36 <= target_lufs <= -8 or not -12 <= ceiling_dbtp <= -.1
            or not 0 <= max_gain_db <= 12):
        raise ValueError("invalid loudness/peak configuration")
    if sample_rate != RATE:
        raise ValueError("reference meter requires 48 kHz PCM")
    values = _values(pcm)
    measured = integrated_lufs(pcm, sample_rate=sample_rate)
    peak = _peak(values)
    requested_db = min(max_gain_db, target_lufs-measured) if measured is not None else 0.
    ceiling = 10**(ceiling_dbtp/20)
    gain = min(10**(requested_db/20), ceiling/max(peak, 1e-30))
    result = array("f", (value*gain for value in values))
    return _bytes(result), dict(input_lufs=measured, input_estimated_peak=peak,
                                gain_db=20*math.log10(gain),
                                estimated_output_peak=peak*gain,
                                reference_only=True)
