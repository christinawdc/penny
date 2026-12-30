"""Password migration, session lifecycle and local login throttling."""

import secrets, time, threading
from collections import deque
from cryptography.hazmat.primitives.kdf.argon2 import Argon2id
import store


def digest(p, salt):
    kdf = Argon2id(
        salt=bytes.fromhex(salt), length=32, iterations=3, lanes=1, memory_cost=32768
    )
    return "argon2id-v1:" + kdf.derive(p.encode()).hex()


def verify(p, row):
    if not row or row[1] == "-":
        digest(p, "00" * 16)
        return False
    salt, expected = row
    fn = digest if expected.startswith("argon2id-v1:") else store.password
    return secrets.compare_digest(fn(p, salt), expected)


def update(q, u, password):
    salt = secrets.token_hex(16)
    q(
        "UPDATE accounts SET salt=?,digest=? WHERE uid=?",
        salt,
        digest(password, salt),
        u,
    )


_lock = threading.Lock()
_attempts = {}


def limited(ip):
    with _lock:
        now = time.monotonic()
        for key in list(_attempts):
            if _attempts[key][-1] < now - 60:
                del _attempts[key]
        queue = _attempts.setdefault(ip, deque())
        while queue and queue[0] < now - 60:
            queue.popleft()
        if len(queue) >= 30:
            return True
        queue.append(now)
        return False
