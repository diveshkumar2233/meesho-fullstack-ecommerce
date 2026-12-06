from datetime import datetime, timezone
import json
from fastapi import HTTPException
from mysql_store import connect, encode

TRANSITIONS = {"pending": ["confirmed","cancelled"], "confirmed":["packed","cancelled"],
               "packed":["shipped"],"shipped":["out_for_delivery"],"out_for_delivery":["delivered"],
               "delivered":["return_requested"],"return_requested":["returned"],
               "returned":["refund_initiated"],"refund_initiated":["refunded"]}

def transition(order_id, actor, status, location=None, description=None):
    with connect() as conn, conn.cursor() as cur:
        cur.execute("SELECT doc FROM orders WHERE id=%s FOR UPDATE",(order_id,))
        row = cur.fetchone()
        order = json.loads(row[0]) if row else {}
        admin = actor.get("role") == "admin"
        if not order or not admin and order["user_id"] != actor["user_id"]:
            raise HTTPException(404,"Order not found")
        if not admin and status not in ("cancelled","return_requested"):
            raise HTTPException(403,"Admin access required")
        if status not in TRANSITIONS.get(order["order_status"],[]):
            raise HTTPException(409,"This action is unavailable for the current order status")
        if order["payment_method"] != "cod" and order["payment_status"] != "completed" and (status != "cancelled" or order.get("gateway_order_id")):
            raise HTTPException(409,"Await gateway reconciliation before changing this order")
        if status in ("refunded","refund_initiated") and order["payment_method"] != "cod":
            raise HTTPException(409,"Gateway refund reconciliation required")
        if status == "cancelled":
            for item in sorted(order["items"],key=lambda i:i["product_id"]):
                cur.execute("UPDATE products SET doc=JSON_SET(doc,'$.stock',CAST(doc->>'$.stock' AS SIGNED)+%s) WHERE id=%s",(item["quantity"],item["product_id"]))
        now = datetime.now(timezone.utc).isoformat()
        order["order_status"] = status
        order["updated_at"] = now
        order.setdefault("tracking_events",[]).append(dict(status=status,timestamp=now,location=location,
            description=description or status.replace("_"," ").capitalize(), actor_id=actor["user_id"]))
        cur.execute("UPDATE orders SET doc=%s WHERE id=%s",(encode(order),order_id))
        conn.commit()
        return order

