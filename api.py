import os, secrets, time, threading, logging, jwt, httpx, re
from datetime import date
from contextlib import asynccontextmanager
from typing import Literal, Annotated
from fastapi import FastAPI, Request, Response, HTTPException, Depends
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, model_validator, StringConstraints
import accounts
import store as s
from engine import sample, twin, today, run
from statements import parse, parse_csv

VERSION = "adaptive-twin-2.0"
secure = os.getenv("HTTPS_ONLY") == "1"


@asynccontextmanager
async def life(app):
    s.init()
    threading.Thread(target=s.schedule, daemon=True).start()
    yield


app = FastAPI(title="FinTwin", lifespan=life)


@app.middleware("http")
async def monitor(req, call):
    start = time.monotonic()
    if req.method == "POST" and req.headers.get("sec-fetch-site") in {
        "cross-site",
        "same-site",
    }:
        return Response(status_code=403)
    if req.method == "POST" and int(req.headers.get("content-length", "0")) > 10485760:
        from fastapi.responses import JSONResponse

        return JSONResponse({"detail": "Request exceeds 10 MB"}, status_code=413)
    res = await call(req)
    if req.url.path not in ("/docs", "/redoc", "/docs/oauth2-redirect"):
        res.headers["Content-Security-Policy"] = (
            "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'"
        )
    res.headers["Referrer-Policy"] = "no-referrer"
    res.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    if secure:
        res.headers["Strict-Transport-Security"] = "max-age=31536000"
    res.headers["Cache-Control"] = (
        "public, max-age=31536000, immutable"
        if req.url.path.startswith("/assets/") and res.status_code == 200
        else "no-store"
    )
    res.headers["X-Frame-Options"] = "DENY"
    res.headers["X-Content-Type-Options"] = "nosniff"
    res.headers["Server-Timing"] = f"app;dur={(time.monotonic()-start)*1000:.1f}"
    return res


def check(ok, msg, status=400):
    if not ok:
        raise HTTPException(status, msg)


Amount = Annotated[float, Field(ge=0, le=1e12, allow_inf_nan=False)]
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)
]


class Profile(BaseModel):
    name: Name
    age: int = Field(ge=13, le=110)
    stage: Name
    sources: Name
    risk: Literal["Low", "Medium", "High"]
    cash: Amount
    debt: Amount
    invest: Amount
    emi: Amount
    reserve: Amount


class Entry(BaseModel):
    date: str
    amount: Amount
    kind: Literal[
        "Income", "Expense", "Investment", "Withdrawal", "Savings", "Loan", "Repayment"
    ]
    category: Name
    note: str = Field(max_length=100)

    @model_validator(mode="after")
    def valid(self):
        d = date.fromisoformat(self.date)
        if not (
            "1900-01-01" <= self.date <= today()
            and d.isoformat() == self.date
            and self.amount >= 0.01
            and round(self.amount, 2) == self.amount
        ):
            raise ValueError("Check transaction date and amount")
        return self


class Goal(BaseModel):
    name: Name
    target: Amount
    saved: Amount
    date: str
    priority: int = Field(ge=1, le=99)

    @model_validator(mode="after")
    def valid(self):
        if (
            date.fromisoformat(self.date).isoformat() != self.date
            or self.saved > self.target
            or not self.target
        ):
            raise ValueError("Check target and saved amount")
        return self


class Option(BaseModel):
    name: Name
    loan: Amount
    cost: Amount
    term: int = Field(ge=1, le=480)
    apr: float = Field(ge=0, le=100)
    raiseBy: float = Field(ge=-1e10, le=1e10)
    change: float = Field(ge=-1e10, le=1e10)


class Args(BaseModel):
    months: int = Field(ge=1, le=120)
    options: list[Option] = Field(max_length=4)


class Auth(BaseModel):
    email: str = Field(default="", max_length=254)
    password: str = Field(default="", max_length=256)
    name: str = ""
    consent: bool = False


def token(req):
    try:
        return jwt.decode(
            req.cookies.get("session", ""),
            s.secret,
            algorithms=["HS256"],
            options={"require": ["exp", "sub", "jti"]},
        )
    except jwt.InvalidTokenError:
        return {}


def uid(req: Request):
    claims = token(req)
    check(claims, "Please sign in.", 401)
    with s.db(read=True) as q:
        row = q(
            "SELECT uid FROM sessions WHERE sid=? AND expires>?",
            claims["jti"],
            int(time.time()),
        ).fetchone()
    check(row and row[0] == claims["sub"], "Please sign in.", 401)
    return row[0]


Owner = Annotated[str, Depends(uid)]


def load(q, u):
    row = q(
        "SELECT doc FROM accounts WHERE uid=? FOR UPDATE", u
    ).fetchone()
    check(row, "Account missing", 401)
    return s.decrypt(row[0])


def write(q, u, d):
    d["rev"] += 1
    q("UPDATE accounts SET doc=? WHERE uid=?", s.encrypt(d), u)


def view(d):
    try:
        return twin(d)
    except ValueError as e:
        raise HTTPException(400, str(e))


def snapshot(q, u, d):
    t = view(d)
    s.log(
        q,
        u,
        "Snapshot",
        dict(
            profile=d["profile"],
            goals=t["goals"],
            balances=t["history"][-1],
            version=VERSION,
        ),
    )


@app.post("/api/auth/{action}")
def auth(action: str, a: Auth, res: Response, req: Request):
    current = token(req)
    if action == "logout":
        if current:
            with s.db() as q:
                if q("DELETE FROM sessions WHERE sid=?", current["jti"]).rowcount:
                    s.log(q, current["sub"], "Signed out")
                    if (
                        q(
                            "SELECT digest FROM accounts WHERE uid=?", current["sub"]
                        ).fetchone()[0]
                        == "-"
                    ):
                        q("DELETE FROM events WHERE uid=?", current["sub"])
                        q("DELETE FROM accounts WHERE uid=?", current["sub"])
        res.delete_cookie("session")
        return {}
    check(
        not accounts.limited(req.client.host if req.client else "local"),
        "Please wait a minute before trying again.",
        429,
    )
    demo = action == "demo"
    check(not demo or os.getenv("DISABLE_DEMO") != "1", "Demo unavailable", 403)
    check(
        action != "register" or os.getenv("DISABLE_REGISTRATION") != "1",
        "Registration is closed",
        403,
    )
    sid = secrets.token_hex(24)
    expires = int(time.time()) + 43200
    check(action in ["demo", "register", "login"], "Unknown action")
    u = secrets.token_hex(32) if demo else s.index(a.email)
    if not demo:
        check(
            re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", a.email.strip()),
            "Enter a valid email",
        )
    with s.db() as q:
        row = q("SELECT salt,digest FROM accounts WHERE uid=?", u).fetchone()
        if action == "login":
            check(
                accounts.verify(a.password, row),
                "Incorrect email or password",
                401,
            )
            if not row[1].startswith("argon2id-v1:"):
                accounts.update(q, u, a.password)
        else:
            check(not row, "Email already registered")
            check(
                demo
                or (
                    a.consent
                    and 0 < len(a.name.strip()) <= 80
                    and len(a.password) >= 10
                ),
                "Provide your name, consent and a password of 10+ characters",
            )
            salt = secrets.token_hex(16)
            profile = dict(
                name="Febin Jo" if demo else a.name.strip(),
                age=22,
                stage="Student",
                sources="Salary & freelance" if demo else "Unspecified",
                risk="Medium",
                cash=100000 if demo else 0,
                invest=175000 if demo else 0,
                debt=240000 if demo else 0,
                emi=6500 if demo else 0,
                reserve=5000 if demo else 0,
            )
            d = dict(
                profile=profile,
                demo=demo,
                rev=0,
                tx=[],
                goals=[],
                permissions=dict(planning=True, pdf=False, chat=False, external=False),
                votes={},
            )
            if demo:
                d.update(sample())
            q(
                "INSERT INTO accounts VALUES (?,?,?,?) ON CONFLICT(uid) DO NOTHING",
                u,
                salt,
                accounts.digest(a.password, salt) if not demo else "-",
                s.encrypt(d),
            )
            check(
                q("SELECT salt FROM accounts WHERE uid=?", u).fetchone()[0] == salt,
                "Email already registered",
                409,
            )
            snapshot(q, u, d)
        q("DELETE FROM sessions WHERE expires<=?", int(time.time()))
        if current:
            q("DELETE FROM sessions WHERE sid=?", current["jti"])
        q("INSERT INTO sessions VALUES(?,?,?)", sid, u, expires)
        s.log(q, u, action)
    res.set_cookie(
        "session",
        jwt.encode(dict(sub=u, jti=sid, exp=expires), s.secret, algorithm="HS256"),
        max_age=43200,
        httponly=True,
        samesite="strict",
        secure=secure,
    )
    return {}


class NewPassword(BaseModel):
    old: str = Field(max_length=256)
    new: str = Field(min_length=10, max_length=256)


@app.post("/api/password")
def password(a: NewPassword, u: Owner, req: Request, res: Response):
    check(not accounts.limited(req.client.host), "Please wait a minute.", 429)
    with s.db() as q:
        load(q, u)
        row = q("SELECT salt,digest FROM accounts WHERE uid=?", u).fetchone()
        check(accounts.verify(a.old, row), "Current password is incorrect", 403)
        check(a.old != a.new, "Use a new password")
        accounts.update(q, u, a.new)
        q("DELETE FROM sessions WHERE uid=?", u)
        s.log(q, u, "Password changed")
    res.delete_cookie("session")
    return {}


@app.get("/api/access")
def access(req: Request):
    return {
        "signedIn": bool(token(req)),
        "demo": os.getenv("DISABLE_DEMO") != "1",
        "register": os.getenv("DISABLE_REGISTRATION") != "1",
    }


@app.get("/api/state")
def state(u: Owner):
    with s.db() as q:
        d = load(q, u)
        s.log(q, u, "Workspace viewed")
        return dict(
            **d,
            twin=view(d) if d["permissions"]["planning"] else None,
            today=today(),
            llm=bool(os.getenv("OPENAI_API_KEY")),
        )


class Change(BaseModel):
    rev: int
    index: int | None = None
    profile: Profile | None = None
    entries: list[Entry] | None = None
    goal: Goal | None = None
    permissions: dict[str, bool] | None = None
    confirm: bool = False


@app.post("/api/change/{kind}")
def change(kind: str, a: Change, u: Owner):
    with s.db() as q:
        d = load(q, u)
        check(a.rev == d["rev"], "Workspace changed. Refresh and try again.", 409)
        if kind == "permissions" and a.permissions is not None:
            check(
                a.permissions.keys() == d["permissions"].keys(), "Invalid permissions"
            )
            d[kind] = a.permissions
            s.log(q, u, "Permissions", a.permissions)
        else:
            check(d["permissions"]["planning"], "Enable planning first", 403)
            if kind == "profile" and a.profile:
                d[kind] = a.profile.model_dump()
            elif kind in ["tx", "goals"]:
                items = d[kind]
                if a.index is not None:
                    check(0 <= a.index < len(items), "Record not found")
                    items.pop(a.index)
                if kind == "goals" and a.goal:
                    check(
                        all(
                            g["name"].casefold() != a.goal.name.casefold()
                            for g in items
                        ),
                        "Choose a unique goal name",
                    )
                    items.append(a.goal.model_dump())
                if kind == "tx" and a.entries:
                    seen = {(e["date"], e["amount"], e["kind"]) for e in items}
                    for e in a.entries:
                        key = (e.date, e.amount, e.kind)
                        check(
                            a.confirm or key not in seen,
                            "Possible duplicate. Save anyway?",
                            409,
                        )
                        seen.add(key)
                        items.append(e.model_dump())
            else:
                raise HTTPException(400, "Invalid change")
            snapshot(q, u, d)
            s.log(q, u, "Updated " + kind)
        write(q, u, d)
    return {}


class FinnyImport(BaseModel):
    rev: int
    source: dict


@app.post("/api/import-finny")
def import_finny(body: FinnyImport, u: Owner):
    from finny_import import convert
    with s.db() as q:
        d = load(q, u)
        check(d["permissions"]["planning"], "Enable planning first", 403)
        check(body.rev == d["rev"], "Refresh the workspace first.", 409)
        check(not (d["demo"] or d["tx"] or d["goals"] or "finnySource" in d
                   or any(d["profile"][key] for key in ("cash","invest","debt","emi"))),
              "Use a new empty personal account to import Finny 4.", 409)
        try:
            profile, rows, goals, source = convert(body.source, today())
            d["profile"] = Profile(**{**d["profile"], **profile}).model_dump()
            d["tx"] = [Entry(**row).model_dump() for row in rows]
            d["goals"] = [Goal(**goal).model_dump() for goal in goals]
        except (ValueError, TypeError, OverflowError):
            raise HTTPException(400, "Invalid Finny 4 export. Check dates, balances and amounts.")
        d["finnySource"] = source
        snapshot(q, u, d)
        s.log(q, u, "Finny 4 import", dict(entries=len(rows), goals=len(goals)))
        write(q, u, d)
        return dict(entries=len(rows), goals=len(goals))


@app.post("/api/pdf")
async def pdf(req: Request, u: Owner):
    with s.db() as q:
        permissions = load(q, u)["permissions"]
        check(
            permissions["planning"] and permissions["pdf"],
            "Enable statement processing in Privacy",
            403,
        )
        s.log(q, u, "Statement review")
    raw = bytearray()
    async for block in req.stream():
        raw.extend(block)
        check(len(raw) <= 10485760, "Statement exceeds 10 MB")
    from starlette.concurrency import run_in_threadpool

    try:
        if req.headers.get("content-type", "").startswith("text/csv"):
            try:
                rows = await run_in_threadpool(parse_csv, bytes(raw))
            except Exception:
                raise HTTPException(
                    400,
                    "Use a UTF-8 CSV with Date, Description, Category, Type and Amount columns.",
                )
        else:
            rows = await run_in_threadpool(parse, bytes(raw))
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(400, "Cannot read PDF. Use an unlocked text statement.")
    check(
        rows, "No supported rows. Use a text PDF with dates at the start of each line."
    )
    check(
        len(rows) <= 1000,
        "Please split the statement into files of up to 1,000 transactions.",
    )
    return rows


def execute(q, u, d, args, now, result=None):
    names = ["Current plan"] + [o["name"] for o in args["options"]]
    check(len(set(names)) == len(names), "Choose different plan names")
    inputs = {k: d[k] for k in ["profile", "goals", "tx", "votes"]}
    out = dict(
        version=VERSION, asof=now, args=args, **(result or run(inputs, args, now))
    )
    return dict(
        **out,
        id=s.log(
            q,
            u,
            "Scenario" if args["options"] else "Forecast",
            dict(**out, inputs=inputs),
        ),
    )


@app.post("/api/scenarios/run")
def simulate(a: Args, u: Owner):
    with s.db(read=True) as q:
        d = s.decrypt(q("SELECT doc FROM accounts WHERE uid=?", u).fetchone()[0])
        check(d["permissions"]["planning"], "Planning disabled", 403)
    now = today()
    result = run(d, a.model_dump(), now)
    with s.db() as q:
        check(load(q, u)["rev"] == d["rev"], "Inputs changed. Run again.", 409)
        return execute(q, u, d, a.model_dump(), now, result)


@app.get("/api/events")
def events(u: Owner):
    with s.db() as q:
        s.log(q, u, "History viewed")
        return [
            dict(id=i, kind=k, stamp=t)
            for i, k, t in q(
                "SELECT id,kind,stamp FROM events WHERE uid=? ORDER BY stamp DESC", u
            )
        ]


def event(q, u, i):
    row = q("SELECT body FROM events WHERE uid=? AND id=?", u, i).fetchone()
    check(row, "Missing history record", 404)
    return s.decrypt(row[0])


@app.get("/api/events/{i}")
def read(i: str, u: Owner):
    with s.db() as q:
        r = event(q, u, i)
        s.log(q, u, "Record viewed", i)
        if isinstance(r, dict):
            r.pop("inputs", None)
        return r


@app.post("/api/replay/{i}")
def replay(i: str, u: Owner):
    with s.db() as q:
        check(load(q, u)["permissions"]["planning"], "Planning disabled", 403)
        r = event(q, u, i)
        check(isinstance(r, dict) and "inputs" in r, "Not a simulation")
        return execute(q, u, r["inputs"], r["args"], r["asof"])


class Feedback(BaseModel):
    id: str
    vote: Literal["Accepted", "Rejected", "Ignored"]


@app.post("/api/feedback")
def feedback(a: Feedback, u: Owner):
    with s.db() as q:
        d = load(q, u)
        check(d["permissions"]["planning"], "Planning disabled", 403)
        r = event(q, u, a.id)
        check(
            isinstance(r, dict) and "results" in r and not r.get("vote"),
            "Invalid or already rated",
        )
        k = r["results"][0]["key"]
        d["votes"][k] = (
            d["votes"].get(k, 0) + {"Accepted": 1, "Rejected": -1, "Ignored": 0}[a.vote]
        )
        r["vote"] = a.vote
        q("UPDATE events SET body=? WHERE id=? AND uid=?", s.encrypt(r), a.id, u)
        write(q, u, d)
        s.log(q, u, "Feedback", a.model_dump())
    return {}


class Chat(BaseModel):
    question: str = Field(min_length=1, max_length=500)
    online: bool = False


@app.post("/api/chat")
def chat(a: Chat, u: Owner):
    with s.db() as q:
        d = load(q, u)
        p = d["permissions"]
        t = view(d)["history"][-1] if p["chat"] and p["planning"] else {}
        ctx = {k: t[k] for k in ("rate", "burden", "cover", "surplus") if k in t}
        check(
            not a.online or (p["external"] and os.getenv("OPENAI_API_KEY")),
            "External assistant unavailable",
        )
        s.log(q, u, "External question" if a.online else "Local question", list(ctx))
    if a.online:
        try:
            clean = re.sub(
                r"\S+@\S+|(?:\+?\d[ -]?){8,}|\b[A-Za-z]{5}\d{4}[A-Za-z]\b",
                "[redacted]",
                a.question,
            )
            clean = re.sub(re.escape(d["profile"]["name"]), "[name]", clean, flags=re.I)
            payload = dict(
                model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
                store=False,
                messages=[
                    dict(
                        role="system",
                        content="Give brief educational personal finance explanations in INR. No product recommendations. Optional metrics (rate=savings %, burden=debt payments %, cover=reserve months, surplus=INR): "
                        + str(ctx),
                    ),
                    dict(role="user", content=clean),
                ],
            )
            result = httpx.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": "Bearer " + os.environ["OPENAI_API_KEY"]},
                json=payload,
                timeout=15,
            )
            return result.json()["choices"][0]["message"]["content"]
        except Exception:
            raise HTTPException(503, "Assistant unavailable. Retry or use local mode.")
    q = a.question.lower()
    if re.search("debt|loan|emi", q):
        return (
            "Debt burden is the share of income used for repayments. Compare a new EMI against the current plan in Scenario Studio."
            + (f" Your recorded burden is {ctx['burden']}%." if ctx else "")
        )
    if re.search("emergency|reserve|cover", q):
        return (
            "Divide cash by monthly expenses and repayments to estimate how long your reserve lasts."
            + (f" Yours covers {ctx['cover']} months." if ctx else "")
        )
    if re.search("sav|surplus|goal|budget", q):
        return (
            "Surplus is income left after expenses and repayments. Set a savings floor in Profile, then assign the rest to goals by priority."
            + (
                f" Your surplus is ₹{ctx['surplus']:,.2f} ({ctx['rate']}% of income)."
                if ctx
                else ""
            )
        )
    return "Local mode covers savings, loans and emergency reserves. Try “How much can I save?”"


app.mount("/", StaticFiles(directory="dist", html=True))
