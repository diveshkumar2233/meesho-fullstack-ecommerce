import json
import re
from fastapi import APIRouter, Query
from mysql_store import connect

router = APIRouter(tags=["catalog"])
SORT = {
    "relevance": "seq DESC",
    "low": "price_value ASC, seq",
    "high": "price_value DESC, seq",
    "latest": "doc->>'$.created_at' DESC, seq",
    "popular": "CAST(doc->>'$.reviews' AS UNSIGNED) DESC, seq",
    "rating": "CAST(doc->>'$.rating' AS DECIMAL(5,2)) DESC, seq",
    "discount": "CAST(doc->>'$.discount' AS DECIMAL(5,2)) DESC, seq",
}
FACETS = ("category", "subcategory", "brand", "gender", "fabric", "colors", "sizes")


def _build_where(
    search: str = "",
    category: str = "",
    subcategory: str = "",
    brand: str = "",
    gender: str = "",
    fabric: str = "",
    color: str = "",
    size: str = "",
    min_price: float = 0,
    max_price: float = None,
    rating: float = 0,
    discount: float = 0,
    available: bool = False,
):
    terms = ["price_value >= %s", "COALESCE(doc->>'$.approval_status','approved')='approved'"]
    args = [min_price]
    if category and category.strip():
        terms.append("LOWER(category_key)=LOWER(%s)")
        args.append(category.strip())
    if search and search.strip():
        terms.append(
            "LOCATE(LOWER(%s),LOWER(CONCAT_WS(' ',doc->>'$.name',category_key,doc->>'$.sku',doc->>'$.subcategory',doc->>'$.brand')))>0"
        )
        args.append(search.strip())
    for key, value in [("subcategory", subcategory), ("brand", brand), ("gender", gender), ("fabric", fabric)]:
        if value and value.strip():
            terms.append(f"LOWER(doc->>'$.{key}')=LOWER(%s)")
            args.append(value.strip())
    for key, value in [("colors", color), ("sizes", size)]:
        if value and value.strip():
            parts = [v.strip() for v in value.split(",") if v.strip()]
            if len(parts) == 1:
                terms.append(f"JSON_CONTAINS(doc,JSON_QUOTE(%s),'$.{key}')")
                args.append(parts[0])
            elif parts:
                sub = " OR ".join(f"JSON_CONTAINS(doc,JSON_QUOTE(%s),'$.{key}')" for _ in parts)
                terms.append(f"({sub})")
                args.extend(parts)
    if max_price is not None:
        terms.append("price_value <= %s")
        args.append(max_price)
    for key, value in [("rating", rating), ("discount", discount), ("stock", int(available))]:
        if value:
            terms.append(f"CAST(doc->>'$.{key}' AS DECIMAL(12,2)) >= %s")
            args.append(value)
    return " AND ".join(terms), args


@router.get("/catalog/facets")
def facets(
    search: str = "",
    category: str = "",
    subcategory: str = "",
    brand: str = "",
    gender: str = "",
    fabric: str = "",
    color: str = "",
    size: str = "",
    min_price: float = Query(0, ge=0),
    max_price: float = Query(None, ge=0),
    rating: float = Query(0, ge=0, le=5),
    discount: float = Query(0, ge=0, le=100),
    available: bool = False,
):
    # Base scope for category list (always shows all approved categories with counts)
    base_where, base_args = _build_where(search=search)
    # Filtered scope for dependent facets (category-aware & filter-aware)
    scope_where, scope_args = _build_where(
        search=search,
        category=category,
        min_price=min_price,
        max_price=max_price,
        rating=rating,
        discount=discount,
        available=available,
    )
    with connect() as conn, conn.cursor() as cur:
        values = {}
        counts = {}
        # Category list & counts
        cur.execute(
            f"SELECT category_key, COUNT(*) FROM products WHERE {base_where} AND category_key IS NOT NULL GROUP BY category_key ORDER BY category_key",
            base_args,
        )
        cat_rows = [(r[0], int(r[1])) for r in cur.fetchall() if r[0]]
        values["category"] = [r[0] for r in cat_rows]
        counts["category"] = dict(cat_rows)

        # Dependent facets scoped by category/search/price/rating/discount
        for key in ("subcategory", "brand", "gender", "fabric"):
            cur.execute(
                f"SELECT doc->>'$.{key}' AS val, COUNT(*) FROM products WHERE {scope_where} AND doc->>'$.{key}' IS NOT NULL GROUP BY val ORDER BY val",
                scope_args,
            )
            rows = [(r[0], int(r[1])) for r in cur.fetchall() if r[0]]
            values[key] = [r[0] for r in rows]
            if key == "subcategory":
                counts["subcategory"] = dict(rows)

        # Collect colors & sizes in Python (compatible with both MySQL 8 and TiDB Cloud)
        cur.execute(
            f"SELECT doc->>'$.colors', doc->>'$.sizes' FROM products WHERE {scope_where}",
            scope_args,
        )
        color_set, size_set = set(), set()
        for c_raw, s_raw in cur.fetchall():
            for raw, target in ((c_raw, color_set), (s_raw, size_set)):
                if not raw:
                    continue
                try:
                    arr = json.loads(raw) if isinstance(raw, str) else raw
                    if isinstance(arr, list):
                        for item in arr:
                            if item:
                                target.add(str(item))
                except Exception:
                    pass
        values["colors"] = sorted(color_set)
        values["sizes"] = sorted(size_set)

        cur.execute(
            f"SELECT COUNT(*), COALESCE(MIN(price_value), 0), COALESCE(MAX(price_value), 0) FROM products WHERE {scope_where}",
            scope_args,
        )
        tot, pmin, pmax = cur.fetchone()
        values["counts"] = counts
        values["total"] = int(tot or 0)
        values["price_range"] = {"min": float(pmin or 0), "max": float(pmax or 0)}
        return values


@router.get("/catalog")
def catalog(
    search: str = "",
    category: str = "",
    subcategory: str = "",
    brand: str = "",
    gender: str = "",
    fabric: str = "",
    color: str = "",
    size: str = "",
    min_price: float = Query(0, ge=0),
    max_price: float = Query(None, ge=0),
    rating: float = Query(0, ge=0, le=5),
    discount: float = Query(0, ge=0, le=100),
    available: bool = False,
    sort: str = "relevance",
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    where, args = _build_where(
        search=search,
        category=category,
        subcategory=subcategory,
        brand=brand,
        gender=gender,
        fabric=fabric,
        color=color,
        size=size,
        min_price=min_price,
        max_price=max_price,
        rating=rating,
        discount=discount,
        available=available,
    )
    with connect() as conn, conn.cursor() as cur:
        cur.execute("SELECT COUNT(*) FROM products WHERE " + where, args)
        total = cur.fetchone()[0]
        cur.execute(
            "SELECT doc FROM products WHERE "
            + where
            + " ORDER BY "
            + SORT.get(sort, SORT["relevance"])
            + " LIMIT %s OFFSET %s",
            [*args, limit, (page - 1) * limit],
        )
        return {"products": [json.loads(r[0]) for r in cur.fetchall()], "total": total, "page": page}


def _brand_slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.strip().lower()).strip("-")


def _fetch_brands(cur):
    approved = "COALESCE(doc->>'$.approval_status','approved')='approved'"
    cur.execute(
        f"SELECT doc->>'$.brand' AS b, COUNT(*) AS cnt, MIN(doc->>'$.images[0]') AS img, MIN(category_key) AS cat "
        f"FROM products WHERE {approved} AND doc->>'$.brand' IS NOT NULL AND doc->>'$.brand' != '' "
        f"GROUP BY b ORDER BY cnt DESC, b ASC"
    )
    out = []
    for name, cnt, img, cat in cur.fetchall():
        if not name:
            continue
        slug = _brand_slug(name)
        out.append(
            {
                "id": f"brand-{slug}",
                "name": name,
                "slug": slug,
                "logo_url": f"/assets/brands/{slug}.svg",
                "category": cat or "Collections",
                "count": int(cnt),
                "image": img,
                "active": True,
            }
        )
    return out


@router.get("/catalog/brands")
def list_brands():
    """Return all active brands with slug, logo_url, category, and live product count."""
    with connect() as conn, conn.cursor() as cur:
        brands = _fetch_brands(cur)
    return {"brands": brands, "total": len(brands)}


@router.get("/catalog/home-summary")
def home_summary():
    """Single-query-connection bundle for Homepage: category tiles, brands, trending, top rated, essentials."""
    approved = "COALESCE(doc->>'$.approval_status','approved')='approved'"
    # Prefer verified hero-grade product IDs for key storefront tiles so banners always look crisp
    preferred_ids = {
        "Sarees": "RP-0165",
        "Kurtis and suits": "RP-0181",
        "Women Western": "RP-0190",
        "Men": "RP-0195",
        "Kids": "RP-0198",
        "Beauty and personal care": "RP-0211",
        "Makeup": "RP-0210",
        "Home and kitchen": "RP-0206",
        "Electronics": "RP-0202",
        "Bags and accessories": "RP-0212",
        "Shoes and footwear": "RP-0216",
    }
    with connect() as conn, conn.cursor() as cur:
        cur.execute(
            f"SELECT category_key, MAX(doc->>'$.images[0]') FROM products WHERE {approved} AND category_key IS NOT NULL GROUP BY category_key"
        )
        tiles = {r[0]: r[1] for r in cur.fetchall() if r[0] and r[1]}

        # Override with verified preferred product photos where present in DB
        placeholders = ",".join(["%s"] * len(preferred_ids))
        cur.execute(
            f"SELECT id, doc->>'$.images[0]' FROM products WHERE id IN ({placeholders})",
            list(preferred_ids.values()),
        )
        by_id = {r[0]: r[1] for r in cur.fetchall() if r[1]}
        for label, pid in preferred_ids.items():
            if pid in by_id:
                tiles[label] = by_id[pid]

        brands = _fetch_brands(cur)

        cur.execute(f"SELECT doc FROM products WHERE {approved} ORDER BY CAST(doc->>'$.reviews' AS UNSIGNED) DESC, seq LIMIT 12")
        trending = [json.loads(r[0]) for r in cur.fetchall()]

        cur.execute(f"SELECT doc FROM products WHERE {approved} ORDER BY CAST(doc->>'$.rating' AS DECIMAL(5,2)) DESC, seq LIMIT 10")
        top_rated = [json.loads(r[0]) for r in cur.fetchall()]

        cur.execute(f"SELECT doc FROM products WHERE {approved} AND LOWER(category_key)=LOWER(%s) ORDER BY seq DESC LIMIT 8", ("Grocery and daily essentials",))
        essentials = [json.loads(r[0]) for r in cur.fetchall()]

    return {
        "tiles": tiles,
        "brands": brands,
        "trending": trending,
        "top_rated": top_rated,
        "essentials": essentials,
    }
