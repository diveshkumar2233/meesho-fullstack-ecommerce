from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from utils.auth import verify_token

security = HTTPBearer()

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    payload = verify_token(token)
    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials"
        )
    from mysql_store import Database
    user=await Database().users.find_one({"id":payload.get("user_id","")})
    if not user or payload.get("v",0)!=user.get("auth_version",0):
        raise HTTPException(401,"Session expired")
    payload["role"]=user["role"]
    return payload

