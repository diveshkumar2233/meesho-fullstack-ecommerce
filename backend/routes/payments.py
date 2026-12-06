"""Razorpay Test Mode hosted checkout. Secrets and verification stay server-side."""
import hashlib
import hmac
import json
import os
from decimal import Decimal
from datetime import datetime, timezone

import requests
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, Field
from middleware.auth import get_current_user
from mysql_store import connect, encode

router = APIRouter(prefix="/payments", tags=["payments"])

def configured():
    return os.getenv("RAZORPAY_KEY_ID","").startswith("rzp_test_") and bool(os.getenv("RAZORPAY_KEY_SECRET"))

def gateway(method, path, **params):
    if not configured():
        raise HTTPException(503,"Razorpay test credentials are not configured")
    try:
        response=requests.request(method,"https://api.razorpay.com/v1/"+path,
            auth=(os.environ["RAZORPAY_KEY_ID"],os.environ["RAZORPAY_KEY_SECRET"]),timeout=(4,10),**params)
        response.raise_for_status()
        return response.json()
    except (requests.RequestException,ValueError):
        raise HTTPException(502,"Razorpay test gateway could not confirm this request")

def paise(order):
    return int(Decimal(str(order["total_amount"]))*100)

def lock_order(cur, order_id, owner=None):
    cur.execute("SELECT doc FROM orders WHERE id=%s FOR UPDATE",(order_id,))
    row=cur.fetchone()
    if not row: raise HTTPException(404,"Order unavailable")
    order=json.loads(row[0])
    if owner is not None and order["user_id"]!=owner: raise HTTPException(404,"Order unavailable")
    if order["payment_method"] not in ("card","upi") or order["order_status"]=="cancelled":
        raise HTTPException(409,"Order is unavailable for online payment")
    return order

def save(cur,order):
    cur.execute("UPDATE orders SET doc=%s WHERE id=%s",(encode(order),order["id"]))

@router.get("/methods")
def methods():
    options=[{"id":"cod","name":"Cash on Delivery"}]
    if configured(): options.append({"id":"card","name":"Razorpay Test Mode"})
    return {"methods":options}

@router.post("/razorpay/{order_id}/session")
def initiate(order_id:str,user=Depends(get_current_user)):
    if not configured(): raise HTTPException(503,"Razorpay test credentials are not configured")
    with connect() as conn,conn.cursor() as cur:
        order=lock_order(cur,order_id,user["user_id"])
        if order["payment_status"]=="completed": raise HTTPException(409,"Payment already confirmed")
        remote=order.get("gateway_order_id")
        if not remote:
            result=gateway("POST","orders",json={"amount":paise(order),"currency":"INR","receipt":order_id,"notes":{"portfolio_order":order_id}})
            remote=order["gateway_order_id"]=result["id"]
            save(cur,order)
            conn.commit()
        return {"key":os.environ["RAZORPAY_KEY_ID"],"order_id":remote,"amount":paise(order),"currency":"INR"}

class Confirmation(BaseModel):
    razorpay_order_id:str=Field(pattern=r"^order_[A-Za-z0-9]+$")
    razorpay_payment_id:str=Field(pattern=r"^pay_[A-Za-z0-9]+$")
    razorpay_signature:str=Field(pattern=r"^[a-f0-9]{64}$")

def apply_capture(cur,order,payment):
    if (payment.get("order_id")!=order.get("gateway_order_id") or payment.get("currency")!="INR"
            or payment.get("amount")!=paise(order) or payment.get("status")!="captured"):
        raise HTTPException(409,"Capture is pending or the gateway details do not match")
    if order["payment_status"]=="completed":
        if order.get("gateway_payment_id")!=payment["id"]: raise HTTPException(409,"Payment reference mismatch")
        return
    order.update(payment_status="completed",order_status="confirmed",gateway_payment_id=payment["id"])
    order["tracking_events"].append({"status":"confirmed","timestamp":datetime.now(timezone.utc).isoformat(),"description":"Sandbox capture confirmed"})
    save(cur,order)

@router.post("/razorpay/{order_id}/confirm")
def confirm(order_id:str,data:Confirmation,user=Depends(get_current_user)):
    if not configured(): raise HTTPException(503,"Razorpay test credentials are not configured")
    with connect() as conn,conn.cursor() as cur:
        order=lock_order(cur,order_id,user["user_id"])
        remote=order.get("gateway_order_id")
        if remote!=data.razorpay_order_id: raise HTTPException(400,"Gateway order mismatch")
        digest=hmac.new(os.environ["RAZORPAY_KEY_SECRET"].encode(),f"{remote}|{data.razorpay_payment_id}".encode(),hashlib.sha256).hexdigest()
        if not hmac.compare_digest(digest,data.razorpay_signature): raise HTTPException(400,"Invalid gateway signature")
        payment=gateway("GET","payments/"+data.razorpay_payment_id)
        apply_capture(cur,order,payment)
        conn.commit()
        return {"payment_status":"completed","order_id":order_id}

@router.post("/razorpay/webhook")
async def webhook(request:Request,x_razorpay_signature:str=Header("")):
    secret=os.getenv("RAZORPAY_WEBHOOK_SECRET")
    if not configured() or not secret: raise HTTPException(503,"Sandbox webhook is unavailable")
    raw=await request.body()
    if not hmac.compare_digest(hmac.new(secret.encode(),raw,hashlib.sha256).hexdigest(),x_razorpay_signature):
        raise HTTPException(400,"Invalid webhook signature")
    event=json.loads(raw)
    if event.get("event")!="payment.captured":return {"received":True}
    payment=event["payload"]["payment"]["entity"]
    with connect() as conn,conn.cursor() as cur:
        cur.execute("SELECT id FROM orders WHERE doc->>'$.gateway_order_id'=%s",(payment["order_id"],))
        row=cur.fetchone()
        if not row:raise HTTPException(404,"Unknown sandbox order")
        apply_capture(cur,lock_order(cur,row[0]),payment)
        conn.commit()
    return {"received":True}
