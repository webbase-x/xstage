"""Experimental single-ASIO-device ownership for two MIDI decode decks.

The PCM worker owns rendering; callers own MIDI transport. A prepared deck
is inaudible until promoted. Only the selected deck may initiate BASS
failover, and only after the shared ASIO device has been closed.
"""
import threading
from .asio_midi_output import AsioMidiOutput
from .asio_dual_decode import DualDecodeCrossfade
from .bass import BassSynth
from .asio_output import AsioOutput


class SharedAsioCore(AsioMidiOutput):
    def __init__(self, native, *, device, channel=0, settings=None,
                 synth_factory=BassSynth, output_factory=AsioOutput, **kwargs):
        self._deck_lock = threading.RLock()
        self._shutdown_lock = threading.Lock()
        self._decks = {}
        self._current = self._selected = self._prepared = self._fade = None
        self._failed = False
        self._shutting = False
        self._native, self._settings, self._factory = native, settings, synth_factory
        super().__init__(native, device=device, channel=channel, settings=settings,
                         synth_factory=synth_factory, output_factory=output_factory, **kwargs)
        with self._deck_lock:
            endpoint = SharedAsioDeck(self)
            self._decks[endpoint] = self.synth
            self._current = self._selected = endpoint
            self.synth = None  # Deck table now owns decoder lifetime.
        self.initial = endpoint

    def _render_pcm(self, frames):
        with self._deck_lock:
            if self._current is None:  # Parent constructor is still running.
                return self.synth.render(frames) if self.synth is not None else b""
            if self._fade is None:
                return self._decks[self._current].render(frames)
            pcm = self._fade.render(frames)
            if self._fade.failed:
                self._failed = True
                self._fade = None
            elif self._fade.complete:
                self._current = self._selected
                self._fade = None
            return pcm

    def prepare(self, owner):
        self.check_health()
        with self._deck_lock:
            if self._shutting or self._selected is not owner or self._current is not owner or len(self._decks) != 1:
                raise OSError("ASIO transition already owns another deck")
        synth = self._factory(self._native, settings=self._settings, decode=True)
        try:
            with self._deck_lock:
                if self._shutting or self._selected is not owner or self._current is not owner or len(self._decks) != 1:
                    raise OSError("ASIO deck selection changed")
                endpoint = SharedAsioDeck(self)
                self._decks[endpoint] = synth
                self._prepared = endpoint
                return endpoint
        except BaseException:
            synth.close()
            raise

    def can_prepare(self, owner):
        with self._deck_lock:
            return not self._shutting and self._selected is owner and self._current is owner and len(self._decks)==1

    def transition(self, old, incoming, frames):
        with self._deck_lock:
            if (self._shutting or self._current is not old or self._selected is not old or
                    self._prepared is not incoming or incoming not in self._decks):
                raise OSError("stale ASIO medley deck")
            fade = (DualDecodeCrossfade(self._decks[old], self._decks[incoming], frames)
                    if frames >= 2 else None)
            self._selected = incoming
            self._prepared = None
            self._failed = False
            self._fade = fade
            if fade is None:
                self._current = incoming

    def complete(self, endpoint):
        with self._deck_lock:
            return self._selected is endpoint and self._current is endpoint and self._fade is None

    def deck_health(self, endpoint):
        self.check_health()
        with self._deck_lock:
            if self._shutting or endpoint not in self._decks or (self._failed and self._selected is endpoint):
                raise OSError("ASIO medley deck unavailable")
        return True

    def call(self, endpoint, method, *args, **kwargs):
        self.deck_health(endpoint)
        with self._deck_lock:
            if self._shutting or endpoint not in self._decks:
                raise OSError("ASIO deck closed")
            return getattr(self._decks[endpoint], method)(*args, **kwargs)

    def release(self, endpoint):
        with self._deck_lock:
            if endpoint not in self._decks:
                return
            selected = endpoint is self._selected
            if selected:
                self._shutting = True
            else:
                if endpoint is self._prepared:
                    self._prepared = None
                if endpoint is self._current:
                    self._current = self._selected
                    self._fade = None
                synth = self._decks.pop(endpoint)
        if selected:
            self.shutdown()
        else:
            synth.close()

    def failover(self, endpoint):
        with self._deck_lock:
            if endpoint is not self._selected:
                raise OSError("retired or preloaded ASIO deck cannot open BASS")
            self._shutting = True
        self.shutdown()

    def shutdown(self):
        with self._shutdown_lock:
            with self._deck_lock:
                self._shutting = True
            # Do not hold deck lock while joining producer. If driver teardown
            # fails, retain decoder references and refuse to open BASS.
            super().close()
            with self._deck_lock:
                decoders = tuple(self._decks.values())
                self._decks.clear()
                self._current = self._prepared = self._fade = None
                # Keep selected identity for idempotent failover/close.
            first = None
            for decoder in decoders:
                try:
                    decoder.close()
                except Exception as exc:
                    if first is None:
                        first = exc
            if first is not None:
                raise first


class SharedAsioDeck:
    def __init__(self, core):
        self.core = core
    def check_health(self):
        return self.core.deck_health(self)
    def send(self, data):
        return self.core.call(self, "send", data)
    def reset(self):
        return self.core.call(self, "reset")
    def set_channel_tone(self, *args, **kwargs):
        return self.core.call(self, "set_channel_tone", *args, **kwargs)
    def set_drum_tone(self, *args, **kwargs):
        return self.core.call(self, "set_drum_tone", *args, **kwargs)
    def set_channel_eq(self, *args, **kwargs):
        return self.core.call(self, "set_channel_eq", *args, **kwargs)
    def diagnostics(self):
        return dict(self.core.diagnostics(), shared_medley=True)
    def close(self):
        self.core.release(self)
    def shutdown_for_failover(self):
        self.core.failover(self)


def create_shared_asio(native, **kwargs):
    return SharedAsioCore(native, **kwargs).initial


def owner(engine):
    from .asio_failover import FailoverMidiOutput
    output = getattr(engine, "output", None)
    if isinstance(output, FailoverMidiOutput) and isinstance(output.active, SharedAsioDeck):
        return output
    return None


def prepare_output(wrapper):
    from .asio_failover import FailoverMidiOutput
    endpoint = wrapper.active
    if not isinstance(endpoint, SharedAsioDeck):
        raise OSError("ASIO owner changed")
    incoming = endpoint.core.prepare(endpoint)
    return FailoverMidiOutput(incoming, wrapper.fallback_factory, notify=wrapper.notify)


def switch(old, incoming, fade_seconds):
    previous, following = owner(old), owner(incoming)
    if previous is None or following is None:
        return False
    a,b=previous.active,following.active
    if a.core is not b.core:
        raise OSError("ASIO medley requires the same device")
    a.core.transition(a,b,round(max(0.,min(10.,float(fade_seconds)))*48000))
    return True
