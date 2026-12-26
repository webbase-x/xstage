"""Platform-independent Bridge logic: one read per insertion, events, pairing, offline queue."""
import json, secrets, threading, time, uuid
from datetime import datetime, timezone

EVENT_TTL = 120


class Unauthorized(Exception):
    pass


class Offline(Exception):
    pass


class Core:
    def __init__(self, probe, read, rpc, store, printer=None, attention=None, clock=time.time):
        # store: load() -> dict, save(dict). It must encrypt at rest.
        self.probe, self.read, self.rpc, self.store = probe, read, rpc, store
        self.printer, self.attention, self.clock = printer, attention, clock
        self.state = store.load()
        self.state.setdefault("queue", [])
        self.state.setdefault("settings", {"auto_read": True, "background": True, "reader": ""})
        self.cond = threading.Condition()
        self.events, self.seq, self.status = [], 0, "connecting"
        self.done, self.failures, self.web_seen = False, 0, 0.0
        self.code, self.tries = self._new_code(), 0

    # pairing ---------------------------------------------------------------
    def _new_code(self):
        return f"{secrets.randbelow(1000000):06d}"

    @property
    def paired(self):
        return bool(self.state.get("token"))

    def pair(self, code, token, device_id):
        if not secrets.compare_digest(str(code), self.code):
            self.tries += 1
            if self.tries >= 5:
                self.code, self.tries = self._new_code(), 0
            raise Unauthorized()
        config = self.rpc(token, "config", {})
        key = secrets.token_urlsafe(32)
        self.state.update(token=token, key=key, device_id=device_id, org_id=config["org_id"], queue=[])
        self.code, self.tries = self._new_code(), 0
        self.store.save(self.state)
        return {"key": key, "org_id": config["org_id"], "device_id": device_id}

    def check_key(self, key):
        return self.paired and secrets.compare_digest(str(key), self.state.get("key", ""))

    def unpair(self):
        for name in ("token", "key", "device_id", "org_id"):
            self.state.pop(name, None)
        self.state["queue"] = []
        with self.cond:
            self.events = []
        self.store.save(self.state)
        self.set_status("unpaired")

    # events ----------------------------------------------------------------
    def set_status(self, status):
        if status == self.status:
            return
        self.status = status
        self.emit({"type": "status"})

    def emit(self, event):
        with self.cond:
            self.seq += 1
            event.update(seq=self.seq, at=self.clock())
            self.events = [e for e in self.events if event["at"] - e["at"] < EVENT_TTL][-20:] + [event]
            self.cond.notify_all()

    def wait(self, after, timeout=25):
        with self.cond:
            self.web_seen = self.clock()
            if after > self.seq:  # the Bridge restarted
                after = 0
            if after >= self.seq:
                self.cond.wait(timeout)
            self.web_seen = self.clock()
            fresh = [e for e in self.events if e["seq"] > after and self.clock() - e["at"] < EVENT_TTL]
            return {"seq": self.seq, "status": self.status, "events": fresh}

    def claim(self, event_id):
        """Only one tab or window may handle a card."""
        with self.cond:
            for e in self.events:
                if e.get("id") == event_id and not e.get("claimed"):
                    e["claimed"] = True
                    return True
        return False

    # card ------------------------------------------------------------------
    def step(self):
        if not self.paired:
            self.done = False
            return self.set_status("unpaired")
        if not self.state["settings"]["auto_read"]:
            return self.set_status("off")
        try:
            slot = self.probe(self.state["settings"]["reader"])
        except Exception:
            slot = "noreader"
        if slot == "noreader":
            self.done, self.failures = False, 0
            return self.set_status("no_reader")
        if slot == "empty":
            self.done, self.failures = False, 0
            return self.set_status("ready")
        if self.done:  # card left in the reader
            return self.set_status("remove")
        self.set_status("reading")
        try:
            card = self.read(self.state["settings"]["reader"])
        except Exception:
            self.failures += 1
            if self.failures >= 3:
                self.done = True
                self.set_status("error")
            return
        self.done = True
        self.handle(card)

    def handle(self, card):
        event = {"type": "card", "id": str(uuid.uuid4()), "name": card.get("full_name", ""), "address": card.get("address", ""),
                 "photo": card.get("photo", ""), "saved": False, "printed": False}
        if self.state["settings"]["background"] and event["name"]:
            item = {"visitor_name": event["name"], "address": event["address"], "request_id": event["id"],
                    "captured_at": datetime.now(timezone.utc).isoformat()}
            self.set_status("saving")
            try:
                result = self.rpc(self.state["token"], "checkin", item)
            except Unauthorized:
                return self.unpair()
            except Offline:
                # Only when the last known settings allow saving without an officer.
                if self.state.get("require_recipient") is False:
                    self.state["queue"] = (self.state["queue"] + [item])[-200:]
                    self.store.save(self.state)
                    event.update(queued=True, claimed=True)
                    self.emit(event)
                    return self.set_status("offline")
                result = None
            except Exception:
                result = None
            if result and result.get("needs_recipient"):
                self.state["require_recipient"] = True
            elif result:
                self.state["require_recipient"] = False
                event.update(saved=True, claimed=False, pass_no=result.get("pass_no", ""),
                             visit_id=result.get("id"), duplicate=bool(result.get("duplicate") or result.get("existing")))
                if result.get("auto_print") and not event["duplicate"] and self.printer:
                    try:
                        event["printed"] = bool(self.printer(result, card))
                    except Exception:
                        event["print_error"] = True
        self.emit(event)
        if not event["saved"] and self.attention and self.clock() - self.web_seen > 40:
            self.attention()
        self.set_status("saved" if event["saved"] else "remove")

    def refresh(self):
        """Refresh settings and send records held while offline."""
        if not self.paired:
            return
        try:
            config = self.rpc(self.state["token"], "config", {})
            self.state["require_recipient"] = config["require_recipient"]
            while self.state["queue"]:
                try:
                    self.rpc(self.state["token"], "checkin", self.state["queue"][0])
                except (Offline, Unauthorized):
                    raise
                except Exception:
                    self.emit({"type": "queue_rejected"})
                self.state["queue"].pop(0)
                self.store.save(self.state)
            if self.status == "offline":
                self.set_status("ready")
        except Unauthorized:
            self.unpair()
        except Offline:
            self.set_status("offline")
        except Exception:
            pass
