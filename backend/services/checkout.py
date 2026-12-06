import hashlib
import json
from datetime import datetime, timezone
from decimal import Decimal
from uuid import uuid4

from fastapi import HTTPException
from models.order import Order, TrackingEvent
from mysql_store import connect, encode


def discount_for(cur, code, subtotal, categories, buyer):
    if not code:
        return Decimal(0)
    cur.execute("SELECT doc FROM coupons WHERE doc->>'$.code'=%s FOR UPDATE", (code,))
    row = cur.fetchone()
    coupon = json.loads(row[0]) if row else {}
    now = datetime.now(timezone.utc).replace(tzinfo=None).isoformat()
    if (not coupon.get("is_active") or not coupon["valid_from"] <= now <= coupon["valid_until"]
            or subtotal < Decimal(str(coupon.get("min_purchase_amount", 0)))
            or coupon.get("applicable_categories") and not categories.issubset(coupon["applicable_categories"])):
        raise HTTPException(409, "Coupon is unavailable for this order")
    cur.execute("SELECT COUNT(*), COALESCE(SUM(doc->>'$.buyer_key'=%s),0) FROM orders WHERE doc->>'$.coupon_code'=%s", (buyer,code))
    total, personal = cur.fetchone()
    if ((coupon.get("usage_limit") is not None and total >= coupon["usage_limit"])
            or personal >= coupon.get("usage_per_user",1)):
        raise HTTPException(409, "Coupon usage limit reached")
    value = Decimal(str(coupon["discount_value"]))
    savings = subtotal * value / 100 if coupon["discount_type"] == "percentage" else value
    cap = coupon.get("max_discount_amount")
    return min(subtotal, savings, Decimal(str(cap)) if cap is not None else subtotal).quantize(Decimal(".01"))


def place_order(data, user_id, key):
    from routes.payments import configured
    if data.payment_method != "cod" and (not user_id or data.payment_method not in ("card","upi") or not configured()):
        raise HTTPException(503, "Online payment sandbox is unavailable")
    buyer = user_id or "guest:" + str(data.shipping_address.email).casefold()
    fingerprint = hashlib.sha256(data.model_dump_json().encode()).hexdigest()
    request_key = hashlib.sha256((buyer + ":" + str(key or uuid4())).encode()).hexdigest()
    with connect() as conn, conn.cursor() as cur:
        cur.execute("INSERT INTO checkout_requests(request_key,fingerprint) VALUES(%s,%s) ON DUPLICATE KEY UPDATE request_key=request_key", (request_key, fingerprint))
        cur.execute("SELECT fingerprint,order_id FROM checkout_requests WHERE request_key=%s FOR UPDATE",(request_key,))
        saved_hash, order_id = cur.fetchone()
        if saved_hash != fingerprint:
            raise HTTPException(409,"Checkout request changed. Start a new checkout.")
        if order_id:
            cur.execute("SELECT doc FROM orders WHERE id=%s",(order_id,))
            return json.loads(cur.fetchone()[0])
        products = {}
        for product_id in sorted({item.product_id for item in data.items}):
            cur.execute("SELECT doc FROM products WHERE id=%s FOR UPDATE",(product_id,))
            row = cur.fetchone()
            if not row:
                raise HTTPException(409,"Product is no longer available")
            products[product_id] = json.loads(row[0])
        subtotal = Decimal(0)
        items = []
        for item in data.items:
            p = products[item.product_id]
            if p.get("approval_status")=="pending":
                raise HTTPException(409,"Product is pending approval")
            if item.quantity > p.get("stock",0):
                raise HTTPException(409, f"Insufficient stock for {p['name']}")
            for options, choice in [(p.get("sizes"),item.selected_size),(p.get("colors"),item.selected_color)]:
                if options and choice not in options:
                    raise HTTPException(422,"Choose an available product variant")
            p["stock"] -= item.quantity
            price = Decimal(str(p["price"]))
            subtotal += price * item.quantity
            items.append(item.model_copy(update={"price":float(price),"name":p["name"],"image":(p.get("images") or [""])[0]}))
        savings = discount_for(cur,data.coupon_code,subtotal,{p["category"] for p in products.values()},buyer)
        if Decimal(str(data.total_amount)).quantize(Decimal(".01")) != subtotal-savings:
            raise HTTPException(409,"The total changed. Refresh the cart before ordering.")
        order = Order(items=items,shipping_address=data.shipping_address,payment_method=data.payment_method,
                      total_amount=float(subtotal-savings),user_id=user_id or "guest_"+str(uuid4()),
                      tracking_events=[TrackingEvent(status="pending",description="Order received")]).model_dump()
        order.update(buyer_key=buyer,coupon_code=data.coupon_code,discount=float(savings))
        for p in products.values():
            cur.execute("UPDATE products SET doc=JSON_SET(doc,'$.stock',%s) WHERE id=%s",(p["stock"],p["id"]))
        cur.execute("INSERT INTO orders(id,doc) VALUES(%s,%s)",(order["id"],encode(order)))
        cur.execute("UPDATE checkout_requests SET order_id=%s WHERE request_key=%s",(order["id"],request_key))
        conn.commit()
        return order


