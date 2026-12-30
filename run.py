"""One-command local launch, no global package installation."""

import os, sys, subprocess, hashlib
import threading, time, webbrowser, urllib.request


def open_site():
    url = "http://127.0.0.1:8001"
    for attempt in range(90):
        try:
            with urllib.request.urlopen(url + "/api/access", timeout=2) as response:
                if b"signedIn" in response.read():
                    break
        except OSError:
            pass
        time.sleep(0.5)
    else:
        return
    if os.name == "nt":
        for folder in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"):
            path = (
                Path(os.environ.get(folder, ""))
                / "Google/Chrome/Application/chrome.exe"
            )
            if path.is_file():
                subprocess.Popen([str(path), url])
                return
    webbrowser.open(url)


from pathlib import Path

os.chdir(Path(__file__).resolve().parent)
if __name__ == "__main__":
    if not os.getenv("DATABASE_URL"):
        sys.exit("Set DATABASE_URL for native PostgreSQL or use Start-FinTwin.cmd for automatic local setup.")
    if sys.version_info < (3, 11):
        sys.exit("Install Python 3.12 and run this script again.")
    env = Path(".venv")
    py = env / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if not py.exists():
        subprocess.check_call([sys.executable, "-m", "venv", str(env)])
    marker = env / "dependencies.txt"
    checksum = hashlib.sha256(Path("requirements.txt").read_bytes()).hexdigest()
    if not marker.exists() or marker.read_text() != checksum:
        subprocess.check_call(
            [str(py), "-m", "pip", "install", "-r", "requirements.txt"]
        )
        marker.write_text(checksum)
    if "--chrome" in sys.argv:
        threading.Thread(target=open_site, daemon=True).start()
    print("Open http://127.0.0.1:8001", flush=True)
    try:
        sys.exit(
            subprocess.call(
                [
                    str(py),
                    "-m",
                    "uvicorn",
                    "api:app",
                    "--host",
                    "127.0.0.1",
                    "--port",
                    "8001",
                ]
            )
        )
    except KeyboardInterrupt:
        pass
