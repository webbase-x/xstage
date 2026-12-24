import unittest
from core import Core, Offline, Unauthorized


class Store:
    def __init__(self):
        self.data = {}

    def load(self):
        return dict(self.data)

    def save(self, state):
        self.data = dict(state)


class Tests(unittest.TestCase):
    def setUp(self):
        self.slot, self.reads, self.calls, self.mode, self.prints = "empty", 0, [], "ok", 0
        self.require = False

        def read(_):
            self.reads += 1
            return {"full_name": "Test Name", "photo": "x"}

        def rpc(token, action, data):
            if self.mode == "offline":
                raise Offline()
            if self.mode == "revoked":
                raise Unauthorized()
            self.calls.append(action)
            if action == "config":
                return {"org_id": "o", "require_recipient": self.require}
            return {"needs_recipient": True} if self.require else {"id": "v", "pass_no": "A", "auto_print": True}

        def printer(*_):
            self.prints += 1
            return True

        self.core = Core(lambda _: self.slot, read, rpc, Store(), printer)
        self.core.pair(self.core.code, "token", "d")

    def cards(self):
        return [e for e in self.core.events if e["type"] == "card"]

    def test_once_per_insertion(self):
        self.slot = "present"
        for _ in range(5):
            self.core.step()
        self.assertEqual((self.reads, self.calls.count("checkin"), self.prints), (1, 1, 1))
        self.assertEqual(self.core.status, "remove")
        self.slot = "empty"
        self.core.step()
        self.slot = "present"
        self.core.step()
        self.assertEqual(self.reads, 2)

    def test_single_claim(self):
        self.slot = "present"
        self.core.step()
        event = self.cards()[0]
        self.assertTrue(self.core.claim(event["id"]))
        self.assertFalse(self.core.claim(event["id"]))

    def test_recipient_required_is_left_to_the_officer(self):
        self.require, self.slot = True, "present"
        self.core.step()
        self.assertFalse(self.cards()[0]["saved"])
        self.assertEqual(self.prints, 0)

    def test_offline_queue_then_send(self):
        self.core.refresh()
        self.mode, self.slot = "offline", "present"
        self.core.step()
        self.assertEqual(len(self.core.state["queue"]), 1)
        self.mode = "ok"
        self.core.refresh()
        self.assertEqual(self.core.state["queue"], [])

    def test_revoked_or_logged_out_stops_reading(self):
        self.mode, self.slot = "revoked", "present"
        self.core.step()
        self.assertFalse(self.core.paired)
        self.core.step()
        self.assertEqual((self.reads, self.core.events[-1]["type"], self.core.status), (1, "status", "unpaired"))

    def test_reader_lost_and_wrong_code(self):
        self.slot = "noreader"
        self.core.step()
        self.assertEqual(self.core.status, "no_reader")
        self.slot = "empty"
        self.core.step()
        self.assertEqual(self.core.status, "ready")
        code = self.core.code
        for _ in range(5):
            with self.assertRaises(Unauthorized):
                self.core.pair("x", "t", "d")
        self.assertNotEqual(code, self.core.code)


if __name__ == "__main__":
    unittest.main()
