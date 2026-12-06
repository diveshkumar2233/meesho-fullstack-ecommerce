"""Open the project's MySQL client using the backend connection settings."""
import os
import subprocess
import sys
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name(".env"))
command = ["mysql.exe", "--no-defaults", "--protocol=TCP",
           "--host=" + os.environ["MYSQL_HOST"], "--port=" + os.environ["MYSQL_PORT"],
           "--user=" + os.environ["MYSQL_USER"], "--database=" + os.environ["MYSQL_DATABASE"]]
raise SystemExit(subprocess.call(command + sys.argv[1:],
                                env={**os.environ, "MYSQL_PWD": os.environ["MYSQL_PASSWORD"]}))
