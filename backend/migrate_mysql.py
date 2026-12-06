"""Copy missing records into MySQL, preserving IDs and existing MySQL edits."""
from pathlib import Path
import os
from dotenv import load_dotenv
from pymongo import MongoClient
from alembic import command
from alembic.config import Config
from mysql_store import TABLES, connect, encode

load_dotenv(Path(__file__).with_name(".env"))
command.upgrade(Config(str(Path(__file__).with_name("alembic.ini"))), "head")
with MongoClient(os.environ["MONGO_URL"]) as mongo, connect() as conn, conn.cursor() as cur:
    source = mongo[os.environ["DB_NAME"]]
    for name in TABLES:
        for row in source[name].find({}, {"_id": 0}):
            cur.execute(f"INSERT INTO {name}(id,doc) VALUES (%s,%s) ON DUPLICATE KEY UPDATE id=id",
                        (row["id"], encode(row)))
    conn.commit()

