"""Experimental bounded live stereo loudness leveling at 48 kHz.

Uses the reference K-weighting filters and a rolling three-second energy
window. A conservative reconstruction bound caps all emitted samples so
the reference 4x FIR cannot exceed the ceiling even across block edges.
This is not a certified BS.1770 true-peak meter or mastering limiter.
No lookahead, no callback-side Python, no automatic enablement.
"""
from array import array
from collections import deque
import math
import sys

from .loudness_reference import _Biquad, SHELF_A, SHELF_B, HP_A, HP_B, _PHASES, _lufs

RATE = 48000
HOP = 4800
MAX_FRAMES = 4800
BOUND = max(1., *(sum(map(abs, weights)) for weights in _PHASES))


class LiveDynamics:
    def __init__(self, target_lufs=-18., ceiling_dbtp=-1., max_gain_db=3.):
        if not all(isinstance(v, (int,float)) and math.isfinite(v)
                   for v in (target_lufs, ceiling_dbtp, max_gain_db)):
            raise ValueError("invalid live dynamics configuration")
        if not -30 <= target_lufs <= -12 or not -12 <= ceiling_dbtp <= -.1 or not 0 <= max_gain_db <= 6:
            raise ValueError("live dynamics configuration out of range")
        self.target = float(target_lufs)
        self.max_gain = float(max_gain_db)
        self.ceiling = 10**(ceiling_dbtp/20)
        self.sample_ceiling = self.ceiling/BOUND * (1-1e-6)
        self.filters = tuple((_Biquad(SHELF_B,SHELF_A), _Biquad(HP_B,HP_A)) for _ in range(2))
        self.energies = deque(maxlen=30)
        self.total = 0.
        self.hop_energy = 0.
        self.hop_frames = 0
        self.gain = 1.
        self.desired_gain = 1.
        self.short_term_lufs = None
        self.input_peak = self.output_peak = 0.
        self.reduced_blocks = 0
        # Per-frame attack/release constants; independent of block partition.
        self.attack = 1-math.exp(-1/(RATE*.12))
        self.release = 1-math.exp(-1/(RATE*2.))

    def process(self, pcm):
        if len(pcm)%8 or len(pcm)>MAX_FRAMES*8:
            raise ValueError("invalid live stereo float32 block")
        if not pcm:
            return pcm
        values = array("f")
        values.frombytes(pcm)
        if sys.byteorder != "little":
            values.byteswap()
        self.input_peak = self.output_peak = 0.
        reduced = False
        left_shelf,left_hp = self.filters[0]
        right_shelf,right_hp = self.filters[1]
        for i in range(0,len(values),2):
            l,r = values[i],values[i+1]
            l = max(-16.,min(16.,l)) if math.isfinite(l) else 0.
            r = max(-16.,min(16.,r)) if math.isfinite(r) else 0.
            peak=max(abs(l),abs(r))
            self.input_peak=max(self.input_peak,peak)
            wl=left_hp.step(left_shelf.step(l))
            wr=right_hp.step(right_shelf.step(r))
            self.hop_energy+=wl*wl+wr*wr
            self.hop_frames+=1
            if self.hop_frames==HOP:
                energy=self.hop_energy/HOP
                if len(self.energies)==self.energies.maxlen:
                    self.total-=self.energies[0]
                self.energies.append(energy)
                self.total+=energy
                self.hop_energy=0.
                self.hop_frames=0
                if len(self.energies)>=4:
                    measured=_lufs(max(0.,self.total/len(self.energies)))
                    self.short_term_lufs=measured if measured>=-70 else None
                    # No amplification of silence or near-silent passages.
                    db=(max(-18.,min(self.max_gain,self.target-measured))
                        if measured>=-50 else 0.)
                    self.desired_gain=10**(db/20)
            coeff=self.attack if self.desired_gain<self.gain else self.release
            self.gain+=(self.desired_gain-self.gain)*coeff
            # Linked attenuation preserves stereo balance. The L1 bound is
            # valid for all adjacent output samples, not just this block.
            gain=min(self.gain,self.sample_ceiling/max(peak,1e-30))
            reduced=reduced or gain<.999999
            values[i],values[i+1]=l*gain,r*gain
            self.output_peak=max(self.output_peak,abs(values[i]),abs(values[i+1]))
        if reduced:
            self.reduced_blocks+=1
        if sys.byteorder != "little":
            values.byteswap()
        return values.tobytes()
