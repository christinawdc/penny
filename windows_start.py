"""Self-contained Windows setup. All runtime state belongs to the current OS user."""
import hashlib
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tarfile
import tempfile
import threading
import urllib.request
from run import open_site

PG_URL = "https://registry.npmjs.org/@embedded-postgres/windows-x64/-/windows-x64-18.7.0-beta.19.tgz"
PG_SHA = "1a7d083431a33e7a46122f518f5cae9888604bbb4c009ace914bb92ca214e0dc"
HOST = "127.0.0.1"
PORT = 55435


def dependencies(root):
    marker = root / "py31317" / "ready.txt"
    fingerprint = hashlib.sha256(Path("windows.lock").read_bytes()).hexdigest()
    if not marker.exists() or marker.read_text() != fingerprint:
        print("Installing FinTwin libraries. The first start may take several minutes.", flush=True)
        pip = [sys.executable, "-E", "-s", "-m", "pip", "--isolated",
               "--disable-pip-version-check"]
        subprocess.check_call(pip + ["install", "--only-binary=:all:", "--require-hashes",
                                     "--no-input", "-r", "windows.lock"])
        subprocess.check_call(pip + ["check"])
        marker.write_text(fingerprint)
    directory = root / "pg187"
    if not directory.exists():
        print("Downloading and checking PostgreSQL 18...", flush=True)
        with tempfile.TemporaryDirectory(dir=root) as tmp:
            archive = Path(tmp) / "postgres.tgz"
            with urllib.request.urlopen(PG_URL, timeout=120) as response, archive.open("wb") as f:
                shutil.copyfileobj(response, f)
            with archive.open("rb") as f:
                if hashlib.file_digest(f, "sha256").hexdigest() != PG_SHA:
                    raise RuntimeError("PostgreSQL download failed verification. Retry.")
            with tarfile.open(archive) as tar:
                tar.extractall(tmp, filter="data")
            native = Path(tmp) / "package" / "native"
            for exe in ("initdb", "pg_ctl", "postgres"):
                if not (native / "bin" / (exe + ".exe")).is_file():
                    raise RuntimeError("Incomplete PostgreSQL runtime.")
            native.rename(directory)
    return directory / "bin"


def check_port(port):
    with socket.socket() as s:
        try:
            s.bind((HOST, port))
        except OSError:
            sys.exit(f"Port {port} is busy. Close any running FinTwin copy and retry.")


def start(root, binaries, serve):
    import psycopg
    from psycopg import sql
    cluster = root / "postgres"
    data = root / "local-data"
    data.mkdir(exist_ok=True)
    log = root / "postgres.log"
    admin, app = root / "admin.key", root / "app.key"
    env = {k:v for k,v in os.environ.items() if not k.upper().startswith("PG")}
    pyhome = Path(sys.executable).parent
    env["PATH"] = os.pathsep.join(map(str, [binaries, pyhome,
        pyhome / "Lib/site-packages/sklearn/.libs", env.get("PATH","")]))
    ctl = [str(binaries / "pg_ctl"), "-D", str(cluster)]
    new = not (cluster / "PG_VERSION").exists()
    if new:
        if cluster.exists() or (data / "master.key").exists():
            sys.exit("Existing FinTwin data detected without its cluster. Restore your backup first.")
        for key in (admin, app):
            if not key.exists():
                key.write_text(secrets.token_hex(32),encoding="ascii")
        print("Creating private PostgreSQL database...", flush=True)
        # Keep incomplete initialization separate so a retry is safe.
        with tempfile.TemporaryDirectory(dir=root) as tmp:
            stage = Path(tmp) / "db"
            subprocess.check_call([str(binaries / "initdb"), "-D", str(stage),
                "--username=fintwin_owner", "--encoding=UTF8", "--locale=C",
                "--auth=scram-sha-256", "--pwfile="+str(admin)], env=env)
            stage.rename(cluster)
    if not all(p.is_file() and p.stat().st_size for p in (admin, app)):
        sys.exit("FinTwin database keys missing. Restore them from backup.")
    if subprocess.run(ctl+["status"], env=env, stdout=subprocess.DEVNULL).returncode:
        check_port(PORT)
        options = f"-h {HOST} -p {PORT}"
        if os.name != "nt":
            options += " -c unix_socket_directories=''"
        subprocess.check_call(ctl+["-o", options,
                                   "-l", str(log), "-w", "start"], env=env)
    try:
        pw = app.read_text().strip()
        with psycopg.connect(host=HOST, port=PORT, user="fintwin_owner", dbname="postgres",
                password=admin.read_text().strip(), autocommit=True, connect_timeout=8) as db:
            if not db.execute("SELECT 1 FROM pg_roles WHERE rolname='fintwin_app'").fetchone():
                db.execute(sql.SQL("CREATE ROLE fintwin_app LOGIN PASSWORD {}").format(sql.Literal(pw)))
            if not db.execute("SELECT 1 FROM pg_database WHERE datname='fintwin'").fetchone():
                db.execute("CREATE DATABASE fintwin OWNER fintwin_app")
        url = f"postgresql://fintwin_app:{pw}@{HOST}:{PORT}/fintwin"
        os.environ.update(DATABASE_URL=url, DATA_DIR=str(data))
        os.environ.pop("MASTER_KEY", None)
        with psycopg.connect(url) as db:
            if db.execute("SELECT to_regclass('public.accounts')").fetchone()[0] and not (data/"master.key").is_file():
                sys.exit("FinTwin encryption key is missing. Restore local-data/master.key first.")
        serve()
    finally:
        subprocess.run(ctl+["-m","fast","-w","stop"],env=env)


def launch():
    import uvicorn
    print("FinTwin: http://127.0.0.1:8001   Keep this window open. Press Ctrl+C to stop.")
    threading.Thread(target=open_site, daemon=True).start()
    uvicorn.run("api:app",host=HOST,port=8001)


if __name__ == "__main__":
    try:
        check_port(8001)
        root = Path(os.environ["LOCALAPPDATA"]) / "FinTwin2PG"
        root.mkdir(parents=True,exist_ok=True)
        start(root, dependencies(root), launch)
    except KeyboardInterrupt:
        pass
