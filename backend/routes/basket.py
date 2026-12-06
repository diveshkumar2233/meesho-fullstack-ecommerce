import hashlib
import json
from typing import Literal, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from mysql_store import connect
from utils.auth import verify_token

router=APIRouter(prefix="/basket",tags=["basket"])

async def owner(authorization: Optional[str]=Header(None), x_guest_cart: Optional[UUID]=Header(None)):
    if authorization:
        scheme, _, token = authorization.partition(" ")
        claims = verify_token(token) if scheme.lower()=="bearer" else None
        if not claims or not claims.get("user_id"):
            raise HTTPException(401,"Sign in again")
        from mysql_store import Database
        user=await Database().users.find_one({"id":claims["user_id"]})
        if not user or claims.get("v",0)!=user.get("auth_version",0):raise HTTPException(401,"Session expired")
        key="user:"+claims["user_id"]
    elif x_guest_cart:
        key="guest:"+str(x_guest_cart)
    else:
        raise HTTPException(401,"A basket session is required")
    return hashlib.sha256(key.encode()).hexdigest()

class Change(BaseModel):
    kind:Literal["cart","wishlist"]
    action:Literal["add","set","remove","clear"]
    product_id:str=""
    size:str=Field("",max_length=64)
    color:str=Field("",max_length=64)
    quantity:int=Field(1,ge=1,le=100)

def contents(cur,who):
    cur.execute("SELECT kind,doc,size,color,quantity FROM basket_items JOIN products ON products.id=product_id WHERE owner_key=%s ORDER BY products.seq",(who,))
    result={"cart":[],"wishlist":[]}
    for kind,doc,size,color,quantity in cur.fetchall():
        product=json.loads(doc)
        product.update(quantity=quantity,selectedSize=size or None,selectedColor=color or None)
        result[kind].append(product)
    return result

@router.get("")
def get_basket(who=Depends(owner)):
    with connect() as conn,conn.cursor() as cur:
        return contents(cur,who)

@router.post("")
def change(change:Change,who=Depends(owner)):
    with connect() as conn,conn.cursor() as cur:
        keys=(who,change.kind,change.product_id,change.size,change.color)
        condition="owner_key=%s AND kind=%s AND product_id=%s AND size=%s AND color=%s"
        if change.action=="clear":
            cur.execute("DELETE FROM basket_items WHERE owner_key=%s AND kind=%s",keys[:2])
        elif change.action=="remove":
            cur.execute("DELETE FROM basket_items WHERE "+condition,keys)
        else:
            cur.execute("SELECT doc FROM products WHERE id=%s FOR UPDATE",(change.product_id,))
            row=cur.fetchone()
            if not row: raise HTTPException(404,"Product unavailable")
            p=json.loads(row[0])
            qty=1
            if change.kind=="cart":
                for options, selected in [(p.get("sizes"),change.size),(p.get("colors"),change.color)]:
                    if options and selected not in options: raise HTTPException(422,"Choose an available variant")
                cur.execute("SELECT quantity FROM basket_items WHERE "+condition+" FOR UPDATE",keys)
                previous=cur.fetchone()
                qty=change.quantity+(previous[0] if previous and change.action=="add" else 0)
                if qty>min(100,p.get("stock",0)): raise HTTPException(409,"Requested quantity is unavailable")
            cur.execute("INSERT INTO basket_items VALUES(%s,%s,%s,%s,%s,%s) ON DUPLICATE KEY UPDATE quantity=%s",(*keys,qty,qty))
        result=contents(cur,who)
        conn.commit()
        return result

