import json
import test_app
import unittest, secrets
from fastapi.testclient import TestClient
from api import app, s
from pathlib import Path

class ImportTests(unittest.TestCase):
    def test_profile(self):
        s.init()
        c=TestClient(app)
        source=json.loads(Path("demos/Finny4-demo.json").read_text())
        source["tx"].append(dict(name="Internal",type="Transfer",amount=2000,
            acc=0,to=1,cat="Transfer",date="2026-12-01"))
        def send(rev=0):
            return c.post("/api/import-finny",json=dict(rev=rev,source=source))
        self.assertEqual(send().status_code,401)
        c.post("/api/auth/register",json=dict(name="Test",consent=True,
            email=secrets.token_hex(10)+"@example.org",password="sample-test-123")).raise_for_status()
        source["tx"][-1]["acc"]=9
        self.assertEqual(send().status_code,400)
        source["tx"][-1]["acc"]=0
        self.assertEqual(send().json(), dict(entries=56,goals=2))
        self.assertEqual(send().status_code,409)
        self.assertEqual(send(1).status_code,409)
        d=c.get("/api/state").json()
        self.assertEqual(d["finnySource"]["tx"], source["tx"])
        self.assertEqual(d["profile"]["reserve"],0)
        cash=28700+sum(t["amount"]*(1 if t["type"]=="Income" else -1) for t in source["tx"][:-1])
        self.assertEqual(d["twin"]["history"][-1]["cash"],cash)
        self.assertEqual(d["twin"]["history"][-1]["worth"],cash+48000-72000)
