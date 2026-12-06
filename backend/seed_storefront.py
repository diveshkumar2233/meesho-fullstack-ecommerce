"""Merge the bundled storefront catalog into the configured MongoDB database."""
import json
import os
from pathlib import Path

from dotenv import load_dotenv
from pymongo import MongoClient
from models.product import Product

root = Path(__file__).resolve().parent
load_dotenv(root / ".env")
with MongoClient(os.environ["MONGO_URL"]) as client:
    db = client[os.environ["DB_NAME"]]
    for row in json.loads((root / "storefront_catalog.json").read_text(encoding="utf8")):
        if row.pop("legacy", False):
            db.products.update_one({"name": row["name"], "images": {"$in": [[], None]}},
                                   {"$set": {"images": row["images"]}})
            continue
        product = Product(**row).model_dump()
        db.products.update_one({"id": product["id"]}, {"$setOnInsert": product}, upsert=True)
    for category in db.categories.find():
        product = db.products.find_one({"category": category["name"], "images.0": {"$exists": True}})
        if product:
            db.categories.update_one({"_id": category["_id"]}, {"$set": {"image": product["images"][0]}})
    print(db.products.count_documents({}), "products in catalog")
