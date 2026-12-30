#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v brew >/dev/null; then
  echo 'Install Homebrew from https://brew.sh first, then run bash Start-Mac.sh again.'
  exit 1
fi
for pkg in python@3.12 postgresql@18; do
  if ! brew list --versions "$pkg" >/dev/null 2>&1; then
    echo "Installing $pkg with Homebrew..."
    brew install "$pkg"
  fi
done
PY="$(brew --prefix python@3.12)/bin/python3.12"
PG="$(brew --prefix postgresql@18)/bin"
export PATH="$PG:$PATH"
if [ ! -x .venv/bin/python ]; then "$PY" -m venv .venv; fi
if [ ! -e .venv/.fintwin-ready ] || [ requirements.txt -nt .venv/.fintwin-ready ]; then
  .venv/bin/python -m pip install -r requirements.txt
  .venv/bin/python -m pip check
  touch .venv/.fintwin-ready
fi
.venv/bin/python - <<'PY'
import socket
try:
    with socket.socket() as s:
        s.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1)
        s.bind(('127.0.0.1',8001))
except OSError:raise SystemExit('Port 8001 is busy. Check whether FinTwin is already running at http://127.0.0.1:8001 or stop the other app.')
PY
store="$HOME/Library/Application Support/FinTwin2PG"
export DATA_DIR="$store/local-data"
mkdir -p "$store"
cluster="$store/postgres"
unset PGHOSTADDR PGSERVICE PGOPTIONS PGSSLMODE PGPASSWORD
export PGHOST=127.0.0.1 PGPORT=55435 PGUSER=fintwin_owner PGDATABASE=postgres
if [ ! -f "$cluster/PG_VERSION" ]; then
  [ -s "$store/admin.key" ] || openssl rand -hex 32 > "$store/admin.key"
  [ -s "$store/app.key" ] || openssl rand -hex 32 > "$store/app.key"
  initdb -D "$cluster" --username=fintwin_owner --encoding=UTF8 --locale=C --auth=scram-sha-256 --pwfile="$store/admin.key"
fi
if [ ! -s "$store/admin.key" ] || [ ! -s "$store/app.key" ]; then echo "Missing database keys. Restore them from your backup of $store.";exit 1;fi
if ! pg_ctl -D "$cluster" status >/dev/null 2>&1; then
  pg_ctl -D "$cluster" -o "-c unix_socket_directories='' -h 127.0.0.1 -p 55435" -l "$store/postgres.log" -w start
fi
stop_db(){ pg_ctl -D "$cluster" -m fast -w stop || true; }
trap stop_db EXIT
export PGPASSWORD="$(cat "$store/admin.key")"
export FINTWIN_APP_PASSWORD="$(cat "$store/app.key")"
psql -X -v ON_ERROR_STOP=1 <<'SQL'
\getenv pw FINTWIN_APP_PASSWORD
SELECT format('CREATE ROLE fintwin_app LOGIN PASSWORD %L', :'pw') WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='fintwin_app') \gexec
SELECT 'CREATE DATABASE fintwin OWNER fintwin_app' WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname='fintwin') \gexec
SQL
export DATABASE_URL="postgresql://fintwin_app:${FINTWIN_APP_PASSWORD}@127.0.0.1:55435/fintwin"
unset PGPASSWORD FINTWIN_APP_PASSWORD PGUSER PGDATABASE
echo 'FinTwin will open at http://127.0.0.1:8001 . Keep this window open. Press Control+C to stop.'
.venv/bin/python run.py --chrome
