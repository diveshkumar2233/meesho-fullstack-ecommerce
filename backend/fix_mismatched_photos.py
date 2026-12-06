"""Remove mismatched legacy Pexels photos (flowers on Sarees/Kurtis, woman photo on Men)
from both TiDB Cloud and local MySQL, and mark them ok=False in real_photo_catalog.json.
"""
import json
import os
from pathlib import Path
from dotenv import load_dotenv
from mysql_store import connect

ROOT = Path(__file__).resolve().parent
BAD_SUBSTRINGS = [
    "pexels-photo-1021693",   # woman photo miscategorized in Men
    "pexels-photo-10309477",  # flower/plant photo miscategorized in Sarees
    "pexels-photo-10309478",  # flower/plant photo miscategorized in Sarees
    "pexels-photo-10309479",  # flower/plant photo miscategorized in Kurtis
    "pexels-photo-10309480",  # flower/plant photo miscategorized in Kurtis
]


def clean_json():
    p = ROOT / "real_photo_catalog.json"
    data = json.loads(p.read_text(encoding="utf8"))
    changed = 0
    for row in data:
        img = row.get("img", "")
        if any(bad in img for bad in BAD_SUBSTRINGS) and row.get("ok"):
            row["ok"] = False
            changed += 1
    p.write_text(json.dumps(data, indent=1), encoding="utf8")
    print(f"Marked {changed} bad entries ok=False in real_photo_catalog.json")


def clean_db(label):
    with connect() as conn, conn.cursor() as cur:
        removed = 0
        for sub in BAD_SUBSTRINGS:
            cur.execute("DELETE FROM products WHERE doc->>'$.images[0]' LIKE %s", (f"%{sub}%",))
            removed += cur.rowcount
        # Update categories table thumbnails for Men, Sarees, Kurtis to verified Unsplash photos in DB
        preferred = {
            "Men": "RP-0195",
            "Sarees": "RP-0165",
            "Kurtis and suits": "RP-0181",
        }
        for cat, pid in preferred.items():
            cur.execute("SELECT doc->>'$.images[0]' FROM products WHERE id=%s", (pid,))
            row = cur.fetchone()
            if row and row[0]:
                cur.execute(
                    "UPDATE categories SET doc=JSON_SET(doc,'$.image',%s) WHERE doc->>'$.name'=%s",
                    (row[0], cat),
                )
        conn.commit()
        cur.execute("SELECT COUNT(*) FROM products")
        total = cur.fetchone()[0]
    print(f"[{label}] Removed {removed} mismatched products. Remaining total: {total}")


if __name__ == "__main__":
    clean_json()
    # 1. Clean TiDB Cloud if env vars are passed, else local .env
    if os.getenv("TIDB_ONLY"):
        clean_db("TiDB Cloud")
    else:
        load_dotenv(ROOT / ".env")
        clean_db("Local MySQL")
