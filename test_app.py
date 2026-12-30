"""Use only a disposable TEST_DATABASE_URL pointing to PostgreSQL."""

import os, tempfile, time, unittest, secrets
from pathlib import Path

temp = tempfile.TemporaryDirectory()
os.environ["DATA_DIR"] = temp.name
os.environ["DATABASE_URL"] = os.getenv("TEST_DATABASE_URL", "")
os.environ.pop("HTTPS_ONLY", None)
from fastapi.testclient import TestClient
from api import app, s, today
from engine import run, shift
from explain import clipped
from forecast import series


class Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        s.init()

    def setUp(self):
        self.c = TestClient(app)
        self.c.post("/api/auth/demo", json={}).raise_for_status()

    def test_login(self):
        a = TestClient(app)
        self.assertEqual(a.get("/api/state").status_code, 401)
        user = dict(
            name="Student",
            email=secrets.token_hex(8) + "@example.org",
            password="long-pass-123",
            consent=True,
        )
        for action in ("register", "logout", "login"):
            a.post("/api/auth/" + action, json=user).raise_for_status()
        d = a.get("/api/state").json()
        self.assertFalse(d["tx"])
        self.assertFalse(d["permissions"]["external"])
        self.assertEqual(d["twin"]["history"][-1]["score"], 0)

    def test_pdf(self):
        raw = Path("sample.pdf").read_bytes()
        self.assertEqual(self.c.post("/api/pdf", content=raw).status_code, 403)
        p = self.c.get("/api/state").json()["permissions"]
        p["pdf"] = True
        self.c.post(
            "/api/change/permissions", json=dict(rev=0, permissions=p)
        ).raise_for_status()
        rows = self.c.post("/api/pdf", content=raw).json()
        self.assertEqual([x["category"] for x in rows], ["Salary", "Food", "Travel"])
        self.assertEqual(rows[0]["amount"], 45000)
        self.assertEqual(self.c.post("/api/pdf", content=b"bad").status_code, 400)

    def test_transaction(self):
        x = dict(
            kind="Expense", date=today(), amount=12.5, note="food", category="Food"
        )
        post = lambda rev: self.c.post(
            "/api/change/tx", json=dict(entries=[x], rev=rev)
        )
        post(0).raise_for_status()
        self.assertEqual(post(0).status_code, 409)
        self.assertEqual(post(1).status_code, 409)
        self.assertEqual(
            self.c.get("/api/state").json()["twin"]["history"][-1]["expense"], 42362.5
        )
        x["amount"] = -5
        self.assertEqual(post(1).status_code, 422)
        s.backup()
        self.assertTrue(list(s.root.glob("backup-*.json")))

    def test_parallel_and_replay(self):
        args = dict(
            months=120,
            options=[
                dict(
                    name=str(i),
                    loan=100000 * i,
                    cost=5000,
                    term=24,
                    apr=9,
                    raiseBy=0,
                    change=-100 * i,
                )
                for i in range(4)
            ],
        )
        start = time.perf_counter()
        r = self.c.post("/api/scenarios/run", json=args).raise_for_status().json()
        print("120 months, five paths (seconds)", round(time.perf_counter() - start, 3))
        self.assertEqual(len(r["results"]), 5)
        self.assertEqual(len(r["results"][0]["path"]), 120)
        for plan in r["results"]:
            self.assertAlmostEqual(sum(plan["factors"].values()), plan["score"])
            self.assertAlmostEqual(plan["path"][-1]["debt"], 0)
        replay = self.c.post("/api/replay/" + r["id"]).json()
        self.assertEqual(replay["results"], r["results"])
        self.c.post(
            "/api/feedback", json=dict(id=r["id"], vote="Accepted")
        ).raise_for_status()
        other = TestClient(app)
        other.post("/api/auth/demo", json={})
        self.assertEqual(other.get("/api/events/" + r["id"]).status_code, 404)

    def test_constrained_persona(self):
        d = self.c.get("/api/state").json()
        d["profile"]["reserve"] = 90000
        self.c.post(
            "/api/change/profile", json=dict(rev=0, profile=d["profile"])
        ).raise_for_status()
        self.assertTrue(
            all(g["pay"] == 0 for g in self.c.get("/api/state").json()["twin"]["goals"])
        )

    def test_fallback(self):
        self.assertIsNone(series([1, 2], 10)[1])
        self.assertIsNotNone(series(list(range(12)), 10)[1])
        for a, b in [(1, -3), (3, -1), (1, 5)]:
            y, f = clipped(a, b)
            self.assertEqual(y, max(0, a + b))
            self.assertAlmostEqual(sum(f.values()), y)

    def test_assistant_consent(self):
        from unittest.mock import patch

        with patch.dict(os.environ, {"OPENAI_API_KEY": "mock"}), patch(
            "api.httpx.post"
        ) as send:
            question = dict(
                question="My email is demo@example.com. Savings?", online=True
            )
            self.assertEqual(self.c.post("/api/chat", json=question).status_code, 400)
            send.assert_not_called()
            p = self.c.get("/api/state").json()["permissions"]
            p.update(external=True, chat=True)
            self.c.post(
                "/api/change/permissions", json=dict(rev=0, permissions=p)
            ).raise_for_status()
            send.return_value.json.return_value = {
                "choices": [{"message": {"content": "Example"}}]
            }
            self.assertEqual(self.c.post("/api/chat", json=question).json(), "Example")
            payload = str(send.call_args.kwargs["json"])
            self.assertNotIn("demo@example.com", payload)
            self.assertNotIn("Febin", payload)
            self.assertIn("surplus", payload)
            send.side_effect = TimeoutError()
            self.assertEqual(self.c.post("/api/chat", json=question).status_code, 503)

    def test_two_accounts_and_revocation(self):
        alice, bob, second = TestClient(app), TestClient(app), TestClient(app)
        user = dict(
            name="Alice",
            email=secrets.token_hex(12) + "@test.org",
            password="private-pass-001",
            consent=True,
        )
        alice.post("/api/auth/register", json=user).raise_for_status()
        second.post("/api/auth/login", json=user).raise_for_status()
        bob.post(
            "/api/auth/register",
            json=dict(user, name="Bob", email=secrets.token_hex(12) + "@test.org"),
        ).raise_for_status()
        x = dict(
            kind="Income",
            date=today(),
            amount=50000,
            category="Salary",
            note="First job",
        )
        alice.post("/api/change/tx", json=dict(entries=[x], rev=0)).raise_for_status()
        self.assertEqual(bob.get("/api/state").json()["tx"], [])
        self.assertEqual(second.get("/api/state").json()["tx"][0]["amount"], 50000)
        old_cookie = second.cookies.get("session")
        second.post("/api/auth/logout", json={}).raise_for_status()
        second.cookies.set("session", old_cookie)
        self.assertEqual(second.get("/api/state").status_code, 401)
        self.assertEqual(alice.get("/api/state").status_code, 200)
        alice.post(
            "/api/password", json={"old": user["password"], "new": "updated-pass-002"}
        ).raise_for_status()
        self.assertEqual(alice.post("/api/auth/login", json=user).status_code, 401)
        alice.post(
            "/api/auth/login", json=dict(user, password="updated-pass-002")
        ).raise_for_status()
        self.assertEqual(alice.get("/api/state").json()["tx"][0]["note"], "First job")

    def test_legacy_migration(self):
        data = self.c.get("/api/state").json()
        email = secrets.token_hex(12) + "@example.com"
        u = s.index(email)
        salt = secrets.token_hex(16)
        with s.db() as q:
            q(
                "INSERT INTO accounts VALUES(?,?,?,?)",
                u,
                salt,
                s.password("legacy-password", salt),
                s.encrypt(dict(data, demo=False)),
            )
        a = TestClient(app)
        a.post(
            "/api/auth/login", json=dict(email=email, password="legacy-password")
        ).raise_for_status()
        with s.db() as q:
            self.assertTrue(
                q("SELECT digest FROM accounts WHERE uid=?", u)
                .fetchone()[0]
                .startswith("argon2id-v1:")
            )

    def test_csv(self):
        p = self.c.get("/api/state").json()["permissions"]
        self.c.post(
            "/api/change/permissions", json=dict(rev=0, permissions=dict(p, pdf=True))
        ).raise_for_status()
        rows = (
            self.c.post(
                "/api/pdf",
                content=Path("sample.csv").read_bytes(),
                headers={"Content-Type": "text/csv"},
            )
            .raise_for_status()
            .json()
        )
        self.assertEqual(rows[-1]["amount"], 832.5)
        self.assertEqual(len(rows), 3)

    def test_gap_at_purchase(self):
        d = self.c.get("/api/state").json()
        x = dict(
            name="Unfunded",
            loan=0,
            cost=d["twin"]["history"][-1]["cash"] + 1,
            term=12,
            apr=0,
            raiseBy=250000,
            change=0,
        )
        r = run(d, dict(months=12, options=[x]))
        self.assertEqual(r["results"][0]["name"], "Current plan")
        self.assertEqual(r["results"][1]["gap"], 1)
        self.assertEqual(r["results"][1]["minimum"], -1)

    def test_partial_month(self):
        d = self.c.get("/api/state").json()
        now = today()[:7] + "-10"
        r = run(d, dict(months=12, options=[]), now)
        self.assertEqual(r["forecast"]["through"], shift(-1, now))
        self.assertGreater(r["forecast"]["metrics"][0]["folds"], 1)
