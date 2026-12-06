from fastapi import APIRouter, HTTPException, Depends
from mysql_store import Database
from models.order import Order, OrderCreate, TrackingEvent
from middleware.auth import get_current_user
import uuid
from datetime import datetime
from pydantic import BaseModel
from typing import Optional, Literal

router = APIRouter(prefix="/orders", tags=["orders"])

async def get_db():
    from server import db
    return db

from fastapi import Header
from uuid import UUID
from services.checkout import place_order

@router.post("")
def create_order(order_data: OrderCreate, current_user=Depends(get_current_user), idempotency_key: Optional[UUID]=Header(None)):
    return {"order": place_order(order_data,current_user["user_id"],idempotency_key)}

@router.post("/guest")
def create_guest_order(order_data: OrderCreate, idempotency_key: Optional[UUID]=Header(None)):
    order = place_order(order_data,None,idempotency_key)
    return {"order": order, "guest_user_id":order["user_id"]}

@router.get("")
async def get_orders(
    current_user: dict = Depends(get_current_user),
    db = Depends(get_db)
):
    orders = await db.orders.find({"user_id": current_user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return {"orders": orders}

class OrderStatusUpdate(BaseModel):
    status: Literal['confirmed','packed','shipped','out_for_delivery','delivered','cancelled','return_requested','returned','refund_initiated','refunded']
    location: Optional[str] = None
    description: Optional[str] = None

@router.get("/{order_id}")
async def get_order(
    order_id: str,
    current_user: dict = Depends(get_current_user),
    db = Depends(get_db)
):
    order = await db.orders.find_one({"id": order_id, "user_id": current_user["user_id"]}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return {"order": order}

from services.fulfillment import transition
from fastapi.responses import PlainTextResponse

@router.post("/{order_id}/track")
def update_order_tracking(order_id: str, tracking_update: OrderStatusUpdate, current_user=Depends(get_current_user)):
    return {"order": transition(order_id,current_user,tracking_update.status,tracking_update.location,tracking_update.description)}

@router.get("/{order_id}/invoice",response_class=PlainTextResponse)
async def invoice(order_id: str, current_user=Depends(get_current_user), db=Depends(get_db)):
    result = await get_order(order_id,current_user,db)
    order = result["order"]
    lines = ["PORTFOLIO STORE - DEMO INVOICE",order["id"],order["created_at"],""]
    lines += [f"{i['quantity']} x {i['name']} @ INR {i['price']:.2f}" for i in order["items"]]
    lines += ["",f"Total INR {order['total_amount']:.2f}",f"Payment method: {order['payment_method']}"]
    return PlainTextResponse("\n".join(lines),headers={"Content-Disposition":'attachment; filename="invoice.txt"'})
