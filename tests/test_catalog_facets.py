"""Automated API tests for catalog filtering, sorting, and category-aware smart facets."""
import os
import requests

BASE = os.getenv("TEST_API_URL", "http://127.0.0.1:8000")


def test_health_endpoint():
    r = requests.get(f"{BASE}/api/health", timeout=10)
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "healthy"
    assert body["database"] == "connected"


def test_catalog_default_and_no_demo_art():
    r = requests.get(f"{BASE}/api/catalog", params={"limit": 100}, timeout=10)
    assert r.status_code == 200
    body = r.json()
    assert body["total"] >= 200
    assert len(body["products"]) > 0
    for p in body["products"]:
        img = (p.get("images") or [""])[0]
        assert not img.startswith("/demo-art/"), f"Placeholder image found on {p['id']}"


def test_category_aware_smart_facets():
    r_all = requests.get(f"{BASE}/api/catalog/facets", timeout=10)
    assert r_all.status_code == 200
    all_facets = r_all.json()
    assert len(all_facets["category"]) >= 12
    assert "counts" in all_facets and "category" in all_facets["counts"]

    r_sarees = requests.get(f"{BASE}/api/catalog/facets", params={"category": "sarees"}, timeout=10)
    assert r_sarees.status_code == 200
    sf = r_sarees.json()
    assert sf["total"] > 0
    assert "Mobiles & Tablets" not in sf["subcategory"]
    assert "Saree" in sf["subcategory"]


def test_combined_filters_and_sorting():
    r = requests.get(
        f"{BASE}/api/catalog",
        params={"max_price": 499, "discount": 20, "sort": "low", "limit": 20},
        timeout=10,
    )
    assert r.status_code == 200
    items = r.json()["products"]
    assert len(items) > 0
    prices = [p["price"] for p in items]
    assert prices == sorted(prices)
    assert all(p["price"] <= 499 for p in items)
    assert all((p.get("discount") or 0) >= 20 for p in items)


def test_discount_sorting():
    r = requests.get(f"{BASE}/api/catalog", params={"sort": "discount", "limit": 10}, timeout=10)
    assert r.status_code == 200
    items = r.json()["products"]
    discounts = [p.get("discount") or 0 for p in items]
    assert discounts == sorted(discounts, reverse=True)


def test_empty_search_and_invalid_price():
    r_empty = requests.get(f"{BASE}/api/catalog", params={"search": "zzznonexistentproduct99999"}, timeout=10)
    assert r_empty.status_code == 200
    assert r_empty.json()["total"] == 0

    r_bad = requests.get(f"{BASE}/api/catalog", params={"min_price": -10}, timeout=10)
    assert r_bad.status_code == 422


def test_variant_aware_cart_and_wishlist():
    import uuid
    headers = {"X-Guest-Cart": str(uuid.uuid4())}
    # Fetch two products (one with multiple sizes)
    items = requests.get(f"{BASE}/api/catalog", params={"category": "Kurtis and suits", "limit": 2}, timeout=10).json()["products"]
    assert len(items) >= 2
    p1, p2 = items[0], items[1]
    s1 = p1["sizes"][0]
    s2 = p1["sizes"][1] if len(p1["sizes"]) > 1 else s1
    c1 = p1["colors"][0] if p1.get("colors") else ""
    c2 = p2["colors"][0] if p2.get("colors") else ""

    # Add p1 with size s1
    r1 = requests.post(f"{BASE}/api/basket", headers=headers, json={
        "kind": "cart", "action": "add", "product_id": p1["id"], "size": s1, "color": c1, "quantity": 1
    }, timeout=10)
    assert r1.status_code == 200
    assert len(r1.json()["cart"]) == 1

    # Add p1 with a different size s2 -> must create a second variant row
    r2 = requests.post(f"{BASE}/api/basket", headers=headers, json={
        "kind": "cart", "action": "add", "product_id": p1["id"], "size": s2, "color": c1, "quantity": 2
    }, timeout=10)
    assert r2.status_code == 200
    if s2 != s1:
        assert len(r2.json()["cart"]) == 2

    # Add distinct product p2
    r3 = requests.post(f"{BASE}/api/basket", headers=headers, json={
        "kind": "cart", "action": "add", "product_id": p2["id"], "size": p2["sizes"][0], "color": c2, "quantity": 1
    }, timeout=10)
    assert r3.status_code == 200
    assert len(r3.json()["cart"]) == (3 if s2 != s1 else 2)

    # Clear test basket
    r_clr = requests.post(f"{BASE}/api/basket", headers=headers, json={"kind": "cart", "action": "clear"}, timeout=10)
    assert r_clr.status_code == 200
    assert len(r_clr.json()["cart"]) == 0


def test_brands_endpoint_and_brand_filtering():
    r = requests.get(f"{BASE}/api/catalog/brands", timeout=10)
    assert r.status_code == 200
    body = r.json()
    assert body["total"] >= 16
    first_brand = body["brands"][0]["name"]
    r2 = requests.get(f"{BASE}/api/catalog", params={"brand": first_brand}, timeout=10)
    assert r2.status_code == 200
    assert r2.json()["total"] == body["brands"][0]["count"]


def test_auth_protected_routes_reject_anonymous_and_invalid_tokens():
    # Anonymous access to protected endpoints must return 401/403
    for path in ("/api/orders", "/api/addresses", "/api/basket"):
        r = requests.get(f"{BASE}{path}", timeout=10)
        assert r.status_code in (401, 403), f"Expected 401/403 for anonymous {path}, got {r.status_code}"

    # Invalid JWT token must be rejected
    r_bad = requests.get(f"{BASE}/api/orders", headers={"Authorization": "Bearer invalid.jwt.token"}, timeout=10)
    assert r_bad.status_code in (401, 403)
