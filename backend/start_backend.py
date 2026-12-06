"""Start the local API in this terminal, or report the healthy running instance."""
import json
import socket
import subprocess
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen

backend = Path(__file__).resolve().parent
url = "http://127.0.0.1:8000"
try:
    with urlopen(url + "/api/health", timeout=4) as response:
        health = json.load(response)
except (URLError, OSError, ValueError):
    health = {}

if health.get("engine") == "mysql" and health.get("status") == "healthy":
    print(f"Backend already running. MySQL connected. Open {url}/docs")
else:
    with socket.socket() as probe:
        if probe.connect_ex(("127.0.0.1", 8000)) == 0:
            raise SystemExit(f"Port 8000 is occupied. Check {url}/api/health.")
    runtime = backend.parents[1] / ".local/python-official/python.exe"
    raise SystemExit(subprocess.call([str(runtime), "-m", "uvicorn", "server:app",
                                      "--env-file", ".env", "--host", "127.0.0.1",
                                      "--port", "8000"], cwd=backend))
