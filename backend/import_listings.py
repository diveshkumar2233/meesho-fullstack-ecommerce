"""Load the bundled public listing snapshots, keeping existing product IDs stable."""
from pathlib import Path
import json
from dotenv import load_dotenv
from mysql_store import connect, encode
from models.product import Product

root = Path(__file__).resolve().parent
load_dotenv(root / ".env")
with connect() as conn, conn.cursor() as cursor:
    for row in json.loads((root / "meesho_listings.json").read_text(encoding="utf-8-sig")):
        photo = "/catalog/" + row["id"] + ".webp"
        product = Product(**row, images=[photo], free_delivery=False).model_dump()
        product.update(source_url=row["source_url"], listing_snapshot=True)
        cursor.execute("INSERT INTO products(id,doc) VALUES (%s,%s) ON DUPLICATE KEY UPDATE doc=JSON_SET(doc,"
                       "'$.name',%s,'$.price',%s,'$.source_url',%s)", (row["id"], encode(product),
                       row["name"], row["price"], row["source_url"]))
    conn.commit()
