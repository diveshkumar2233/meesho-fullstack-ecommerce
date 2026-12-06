"""Replace illustrated demo inventory with real product photography.

Photos are free-licence stock images from Unsplash / Pexels (see real_photo_catalog.json).
Usage:  python seed_real_photos.py
"""
import json
import random
import re
from pathlib import Path

from dotenv import load_dotenv
from models.product import Product
from mysql_store import connect, encode

ROOT = Path(__file__).resolve().parent

# keyword -> (category, subcategory, gender, fabric, sizes, base price)
RULES = [
    (r"kids|boys|girls", ("Kids", "Kidswear", "Kids", "Cotton", ["2-3Y", "4-5Y", "6-7Y", "8-9Y"], 299)),
    (r"saree", ("Sarees", "Saree", "Women", "Silk Blend", ["Free Size"], 649)),
    (r"lehenga", ("Kurtis and suits", "Lehenga", "Women", "Georgette", ["S", "M", "L", "XL"], 1499)),
    (r"anarkali|gown", ("Kurtis and suits", "Anarkali & Gowns", "Women", "Georgette", ["S", "M", "L", "XL", "XXL"], 749)),
    (r"palazzo (suit|set|combo|with)|suit", ("Kurtis and suits", "Kurta Sets", "Women", "Rayon", ["S", "M", "L", "XL", "XXL"], 549)),
    (r"kurti", ("Kurtis and suits", "Kurtis", "Women", "Rayon", ["S", "M", "L", "XL", "XXL"], 349)),
    (r"dress|crop top|blazer|coat|palazzo pants|boyfriend|ripped|wide leg denim", ("Women Western", "Western Wear", "Women", "Polyester", ["S", "M", "L", "XL"], 449)),
    (r"shirt|t-shirt|track|jogger|jeans|men casual", ("Men", "Menswear", "Men", "Cotton", ["S", "M", "L", "XL", "XXL"], 399)),
    (r"shoe|sneaker|sandal", ("Shoes and footwear", "Footwear", "Unisex", "Synthetic", ["6", "7", "8", "9", "10"], 499)),
    (r"bag|backpack|wallet", ("Bags and accessories", "Bags", "Unisex", "PU Leather", ["Free Size"], 399)),
    (r"makeup|lipstick|skincare|hair|cream|brush", ("Beauty and personal care", "Beauty", "Unisex", "Cosmetic", ["Free Size"], 249)),
    (r"cook|\bpan\b|utensil|dinner|bed sheet", ("Home and kitchen", "Home & Kitchen", "Unisex", "Stainless Steel", ["Free Size"], 499)),
    (r"phone|redmi|samsung|ipad|smartphone", ("Electronics", "Mobiles & Tablets", "Unisex", "Glass & Metal", ["Free Size"], 7999)),
    (r"bud|airdopes|airpods|earbud|neckband|speaker|sony|bose|jbl|watch|band|power|anker|charger|cable|mouse|keyboard|case|headphone",
     ("Electronics", "Accessories", "Unisex", "ABS Plastic", ["Free Size"], 599)),
]
CATEGORY_WORDS = {"women ethnic", "women western", "men", "kids", "home & kitchen", "beauty & health",
                  "electronics", "bags & footwear", "mobiles & tablets"}
COLORS = ["Maroon", "Navy Blue", "Pink", "Green", "Black", "Mustard", "White", "Peach", "Red", "Grey"]
SELLERS = ["Trendy Fashion Hub", "Shree Creations", "Aarav Enterprises", "StyleKart Store", "Meera Textiles",
           "Urban Bazaar", "Krishna Collections", "Fab Deals India"]


def classify(name, hint):
    text = name.lower()
    if hint == "Men" and "jeans" in text:
        text = "men " + text
    for pattern, rule in RULES:
        if re.search(pattern, text):
            return rule
    return None


def photo_url(src, size=600):
    if "unsplash" in src:
        return f"{src}?w={size}&h={size}&fit=crop&crop=entropy&auto=format&q=75"
    return f"{src}?auto=compress&cs=tinysrgb&w={size}&h={size}&fit=crop"


def seed():
    load_dotenv(ROOT / ".env")
    rows = json.loads((ROOT / "real_photo_catalog.json").read_text(encoding="utf8"))
    rng = random.Random(42)
    products, categories_with_photos = [], set()
    for i, row in enumerate(rows):
        if not row.get("ok") or row["name"].lower() in CATEGORY_WORDS:
            continue
        rule = classify(row["name"], row.get("category"))
        if not rule:
            continue
        category, sub, gender, fabric, sizes, base = rule
        price = row["price"] or base
        price = max(99, int(round(price * rng.uniform(0.55, 0.85) / 10) * 10 - 1)) if price < 5000 else price
        discount = rng.choice([18, 25, 32, 40, 45, 52, 60, 68])
        mrp = int(round(price / (1 - discount / 100) / 10) * 10 - 1)
        seller = rng.choice(SELLERS)
        color = rng.choice(COLORS)
        pid = f"RP-{i:04d}"
        doc = Product(
            id=pid, name=row["name"], category=category, price=price, original_price=mrp,
            discount=round(100 * (mrp - price) / mrp),
            description=f"{row['name']} in {color}. {fabric} finish, comfortable everyday quality. "
                        f"Easy 7-day returns and Cash on Delivery available.",
            images=[photo_url(row["img"]), photo_url(row["img"], 1000)],
            sizes=sizes, colors=[color], rating=round(rng.uniform(3.6, 4.6), 1),
            reviews=rng.choice([rng.randint(40, 900), rng.randint(900, 18000)]),
            free_delivery=rng.random() < 0.9, seller_name=seller, stock=rng.randint(8, 150),
        ).model_dump()
        doc.update(sku=pid, brand=seller, subcategory=sub, gender=gender, fabric=fabric,
                   specifications={"Fabric": fabric, "Colour": color, "Pattern": "Solid"},
                   shipping="Delivery in 4-7 days", photo_credit=row["img"])
        products.append(doc)
        categories_with_photos.add(category)

    rng.shuffle(products)  # mix categories so the home feed looks like a marketplace
    with connect() as conn, conn.cursor() as cur:
        # remove illustrated placeholder products in categories that now have real photos
        cur.execute("SELECT id, doc->>'$.category' FROM products WHERE doc->>'$.images[0]' LIKE '/demo-art/%%'")
        stale = [pid for pid, cat in cur.fetchall() if cat in categories_with_photos]
        for pid in stale:
            cur.execute("DELETE FROM products WHERE id=%s", (pid,))
            cur.execute("DELETE FROM reviews WHERE id=%s", (pid + "-R",))
        cur.execute("DELETE FROM products WHERE id LIKE 'RP-%%'")
        for doc in products:
            cur.execute("INSERT INTO products(id,doc) VALUES(%s,%s)", (doc["id"], encode(doc)))
        # point category tiles at a real photo
        for cat in categories_with_photos:
            img = next(p["images"][0] for p in products if p["category"] == cat)
            cur.execute("UPDATE categories SET doc=JSON_SET(doc,'$.image',%s) WHERE doc->>'$.name'=%s", (img, cat))
        conn.commit()
        cur.execute("SELECT COUNT(*) FROM products")
        total = cur.fetchone()[0]
    print(f"Removed {len(stale)} illustrated items, added {len(products)} photo products; catalog now {total}.")


if __name__ == "__main__":
    seed()
