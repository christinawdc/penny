"""Encrypted account documents and append-only versioned event records."""

import psycopg, os, json, hashlib, secrets, time, threading, logging
from contextlib import contextmanager
from pathlib import Path
from cryptography.fernet import Fernet
from datetime import datetime, timezone

root = Path(os.getenv("DATA_DIR", "local-data"))
root.mkdir(exist_ok=True, parents=True)
url = os.getenv("DATABASE_URL")
keyfile = root / "master.key"
if not keyfile.exists() and not os.getenv("MASTER_KEY"):
    with keyfile.open("xb") as f:
        f.write(Fernet.generate_key())
    keyfile.chmod(0o600)
key = os.getenv("MASTER_KEY") or keyfile.read_text().strip()
cipher = Fernet(key)
secret = hashlib.sha256(("jwt:" + key).encode()).digest()


def encrypt(x):
    import zlib

    raw = json.dumps(x, allow_nan=False, separators=(",", ":")).encode()
    return cipher.encrypt(
        b"Z" + zlib.compress(raw, 3) if len(raw) > 1024 else raw
    ).decode()


def decrypt(x):
    import zlib

    raw = cipher.decrypt(x)
    return json.loads(zlib.decompress(raw[1:]) if raw.startswith(b"Z") else raw)


def index(email):
    import hmac

    return hmac.new(secret, email.strip().lower().encode(), "sha256").hexdigest()


def password(p, salt):
    return hashlib.pbkdf2_hmac("sha256", p.encode(), bytes.fromhex(salt), 600000).hex()


@contextmanager
def db(read=False):
    if not url:
        raise RuntimeError("Set DATABASE_URL for PostgreSQL. Tests require TEST_DATABASE_URL.")
    with psycopg.connect(url, connect_timeout=8) as con:
        yield lambda q, *a: con.execute(q.replace("?", "%s"), a)


def init():
    with db() as q:
        q(
            "CREATE TABLE IF NOT EXISTS accounts (uid TEXT PRIMARY KEY, salt TEXT, digest TEXT, doc TEXT)"
        )
        q(
            "CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, uid TEXT REFERENCES accounts(uid), kind TEXT, stamp TEXT, body TEXT)"
        )
        q("CREATE INDEX IF NOT EXISTS event_owner ON events(uid,stamp)")

        q(
            "CREATE TABLE IF NOT EXISTS sessions (sid TEXT PRIMARY KEY, uid TEXT REFERENCES accounts(uid), expires BIGINT)"
        )
        q("CREATE INDEX IF NOT EXISTS by_session_owner ON sessions(uid)")


def log(q, uid, kind, body=None):
    eid = secrets.token_hex(12)
    q(
        "INSERT INTO events VALUES (?,?,?,?,?)",
        eid,
        uid,
        kind,
        datetime.now(timezone.utc).isoformat(),
        encrypt(body),
    )
    return eid


def backup():
    """Consistent logical export, independent of database dialect."""
    out = root / ("backup-" + datetime.now(timezone.utc).date().isoformat() + ".json")
    if out.exists():
        return
    with db() as q:
        q("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ")
        records = {
            table: q("SELECT * FROM " + table).fetchall()
            for table in ["accounts", "events"]
        }
    tmp = out.with_suffix(".tmp")
    tmp.write_text(json.dumps(records))
    tmp.replace(out)


def schedule():
    while True:
        try:
            backup()
        except Exception:
            logging.exception("Backup failed")
        time.sleep(3600)


if __name__ == "__main__":
    import sys

    init()
    if len(sys.argv) == 2:
        records = json.loads(Path(sys.argv[1]).read_text())
        with db() as q:
            if q("SELECT count(*) FROM accounts").fetchone()[0]:
                raise SystemExit("Restore requires empty database")
            for row in records["accounts"]:
                decrypt(row[-1])
                q("INSERT INTO accounts VALUES (?,?,?,?)", *row)
            for row in records["events"]:
                decrypt(row[-1])
                q("INSERT INTO events VALUES (?,?,?,?,?)", *row)
    else:
        backup()
