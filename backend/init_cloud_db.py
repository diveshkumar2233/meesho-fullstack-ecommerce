"""One-command cloud MySQL initializer for Render / Aiven / TiDB / Railway.
Creates all tables (idempotently) and seeds verified products, brands, and coupons.
Usage: python init_cloud_db.py
"""
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote_plus

from dotenv import load_dotenv
from sqlalchemy import create_engine

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / ".env")

from mysql_store import connect, encode  # noqa: E402
from schema import metadata  # noqa: E402


def create_tables():
    user = quote_plus(os.environ["MYSQL_USER"])
    pwd = quote_plus(os.environ["MYSQL_PASSWORD"])
    host = os.environ["MYSQL_HOST"]
    port = os.environ.get("MYSQL_PORT", "3306")
    db = os.environ["MYSQL_DATABASE"]
    connect_args = {"ssl": {"ssl": {}}} if os.getenv("MYSQL_SSL", "").lower() in ("1", "true", "yes") else {}
    engine = create_engine(f"mysql+pymysql://{user}:{pwd}@{host}:{port}/{db}?charset=utf8mb4", connect_args=connect_args)
    metadata.create_all(engine)
    print("Tables verified/created.")


def seed_coupons():
    now = datetime.now(timezone.utc)
    start = (now - timedelta(days=1)).isoformat()
    exp = (now + timedelta(days=365)).isoformat()
    coupons = [
        {"id": "CPN-WELCOME10", "code": "WELCOME10", "description": "10% off on orders above Rs 299 (up to Rs 150)",
         "discount_type": "percentage", "discount_value": 10, "min_purchase_amount": 299, "max_discount_amount": 150,
         "usage_limit": 1000, "used_count": 0, "valid_from": start, "valid_until": exp, "is_active": True, "created_at": start},
        {"id": "CPN-SAVE100", "code": "SAVE100", "description": "Flat Rs 100 off on orders above Rs 499",
         "discount_type": "fixed", "discount_value": 100, "min_purchase_amount": 499, "max_discount_amount": 100,
         "usage_limit": 1000, "used_count": 0, "valid_from": start, "valid_until": exp, "is_active": True, "created_at": start},
        {"id": "CPN-FESTIVE20", "code": "FESTIVE20", "description": "20% off on orders above Rs 699 (up to Rs 300)",
         "discount_type": "percentage", "discount_value": 20, "min_purchase_amount": 699, "max_discount_amount": 300,
         "usage_limit": 1000, "used_count": 0, "valid_from": start, "valid_until": exp, "is_active": True, "created_at": start},
    ]
    with connect() as conn, conn.cursor() as cur:
        for c in coupons:
            cur.execute("INSERT INTO coupons(id,doc) VALUES(%s,%s) ON DUPLICATE KEY UPDATE doc=%s", (c["id"], encode(c), encode(c)))
        conn.commit()
    print("Demo coupons verified/seeded.")


def main():
    create_tables()
    with connect() as conn, conn.cursor() as cur:
        cur.execute("SELECT COUNT(*) FROM products")
        existing = cur.fetchone()[0]
    if existing == 0:
        import seed_real_photos
        import seed_remaining_categories
        import seed_departments_and_brands
        seed_real_photos.seed()
        seed_remaining_categories.main()
        seed_departments_and_brands.main()
    else:
        print(f"Catalog already has {existing} products; skipping re-seed.")
    seed_coupons()
    print("Cloud DB initialization complete!")


if __name__ == "__main__":
    main()
