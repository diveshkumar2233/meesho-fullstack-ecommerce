"""Account sessions and email challenges for an explicitly configured local SMTP sandbox."""
import hashlib
import hmac
import json
import os
import secrets
import smtplib
import time
from datetime import timedelta
from email.message import EmailMessage

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from pydantic import BaseModel, EmailStr, Field
from middleware.auth import get_current_user
from mysql_store import connect, encode
from utils.auth import create_access_token, get_password_hash

router=APIRouter(prefix="/auth",tags=["account"])
COOKIE="portfolio_refresh"

def digest(value):
    return hmac.new(os.environ["JWT_SECRET"].encode(),value.encode(),hashlib.sha256).hexdigest()

def read_user(cur,field,value):
    sql="id=%s" if field=="id" else "LOWER(doc->>'$.email')=LOWER(%s)"
    cur.execute("SELECT doc FROM users WHERE "+sql+" FOR UPDATE",(value,))
    row=cur.fetchone()
    return json.loads(row[0]) if row else None

def save(cur,user):
    cur.execute("UPDATE users SET doc=%s WHERE id=%s",(encode(user),user["id"]))

def rotate(cur,user,response):
    secret=secrets.token_urlsafe(40)
    user["refresh_digest"]=digest(secret)
    user["refresh_until"]=int(time.time())+86400*14
    save(cur,user)
    response.set_cookie(COOKIE,user["id"]+"."+secret,httponly=True,samesite="strict",max_age=86400*14,path="/api/auth",
                        secure=os.getenv("COOKIE_SECURE")=="1")
    return create_access_token({"user_id":user["id"],"email":user["email"],"role":user["role"],"v":user.get("auth_version",0)},timedelta(minutes=20))

def issue_session(user_id,response):
    with connect() as conn,conn.cursor() as cur:
        token=rotate(cur,read_user(cur,"id",user_id),response)
        conn.commit()
        return token

def session_user(cur,cookie):
    user_id,_,secret=(cookie or "").partition(".")
    user=read_user(cur,"id",user_id)
    if not user or time.time()>user.get("refresh_until",0) or not hmac.compare_digest(user.get("refresh_digest",""),digest(secret)):
        raise HTTPException(401,"Session expired")
    return user

@router.post("/refresh")
def refresh(response:Response, portfolio_refresh:str=Cookie("")):
    with connect() as conn,conn.cursor() as cur:
        token=rotate(cur,session_user(cur,portfolio_refresh),response)
        conn.commit()
        return {"token":token}

@router.post("/logout")
def logout(response:Response,current=Depends(get_current_user)):
    with connect() as conn,conn.cursor() as cur:
        user=read_user(cur,"id",current["user_id"])
        user.update(refresh_until=0,auth_version=user.get("auth_version",0)+1)
        save(cur,user)
        conn.commit()
    response.delete_cookie(COOKIE,path="/api/auth")
    return {"logged_out":True}

class Challenge(BaseModel):
    email:EmailStr

class Proof(Challenge):
    code:str=Field(pattern=r"^\d{6}$")
    password:str=Field("",max_length=64)

def sandbox_send(email,code,purpose):
    if os.getenv("OTP_PROVIDER")!="local_smtp":
        raise HTTPException(503,"Email sandbox is not configured")
    message=EmailMessage()
    message["From"]="portfolio@demo.invalid"
    message["To"]=email
    message["Subject"]="Portfolio store "+purpose+" code"
    message.set_content(f"Your code is {code}. It expires in 10 minutes.")
    try:
        with smtplib.SMTP("127.0.0.1",int(os.getenv("OTP_SMTP_PORT","1025")),timeout=5) as mailbox:
            mailbox.send_message(message)
    except OSError:
        raise HTTPException(503,"Local email sandbox is unavailable")

@router.post("/challenge/{purpose}")
def challenge(purpose:str,data:Challenge):
    if purpose not in ("reset","verify"):raise HTTPException(404,"Unknown challenge")
    if os.getenv("OTP_PROVIDER")!="local_smtp":raise HTTPException(503,"Email sandbox is not configured")
    with connect() as conn,conn.cursor() as cur:
        user=read_user(cur,"email",str(data.email))
        if user:
            key="otp_"+purpose
            if time.time()>=user.get(key,{}).get("resend",0):
                code=f"{secrets.randbelow(1000000):06}"
                sandbox_send(str(data.email),code,purpose)
                user[key]={"digest":digest(code),"until":time.time()+600,"resend":time.time()+60,"tries":5}
                save(cur,user)
                conn.commit()
    return {"message":"If this account exists, check the development mailbox."}

@router.post("/challenge/{purpose}/confirm")
def confirm(purpose:str,data:Proof):
    if purpose not in ("reset","verify"):raise HTTPException(404,"Unknown challenge")
    if purpose=="reset" and (len(data.password)<10 or len(data.password.encode())>72):
        raise HTTPException(422,"Use a password of at least 10 characters, up to 72 bytes")
    with connect() as conn,conn.cursor() as cur:
        user=read_user(cur,"email",str(data.email))
        key="otp_"+purpose
        entry=(user or {}).get(key,{})
        if time.time()>entry.get("until",0) or entry.get("tries",0)<=0: raise HTTPException(400,"Invalid or expired code")
        if not hmac.compare_digest(entry["digest"],digest(data.code)):
            entry["tries"]-=1
            save(cur,user)
            conn.commit()
            raise HTTPException(400,"Invalid or expired code")
        user.pop(key)
        if purpose=="reset":
            user.update(password=get_password_hash(data.password),refresh_until=0,auth_version=user.get("auth_version",0)+1)
        else: user["email_verified"]=True
        save(cur,user)
        conn.commit()
    return {"verified":True}

class ProfileEdit(BaseModel):
    name:str=Field(min_length=1,max_length=100)
    phone:str=Field(pattern=r"^\+?[0-9]{7,15}$")

@router.put("/profile")
def edit_profile(data:ProfileEdit,current=Depends(get_current_user)):
    from models.user import UserResponse
    with connect() as conn,conn.cursor() as cur:
        user=read_user(cur,"id",current["user_id"])
        user.update(data.model_dump())
        save(cur,user)
        conn.commit()
        return {"user":UserResponse(**user).model_dump()}
