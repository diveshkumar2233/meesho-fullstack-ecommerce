from fastapi import APIRouter, HTTPException, Depends
from mysql_store import Database
from middleware.auth import get_current_user

router = APIRouter(prefix="/admin", tags=["admin"])

async def get_db():
    from server import db
    return db

async def verify_admin(current_user = Depends(get_current_user), db = Depends(get_db)):
    # Fetch user from database to check role
    user_data = await db.users.find_one({"id": current_user["user_id"]})
    if not user_data or user_data.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user_data

@router.get("/products")
async def get_all_products(
    db = Depends(get_db),
    admin_user = Depends(verify_admin)
):
    """Get all products (admin only)"""
    products = await db.products.find({}, {"_id": 0}).to_list(None)
    total = await db.products.count_documents({})
    
    return {
        "products": products,
        "total": total
    }

@router.delete("/products/{product_id}")
async def admin_delete_product(
    product_id: str,
    db = Depends(get_db),
    admin_user = Depends(verify_admin)
):
    """Delete any product (admin only)"""
    product = await db.products.find_one({"id": product_id})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    await db.products.delete_one({"id": product_id})
    return {"success": True, "message": "Product deleted by admin"}

@router.get("/orders")
async def orders(db=Depends(get_db), admin=Depends(verify_admin)):
    return {"orders":await db.orders.find({}).sort("created_at",-1).to_list(None)}

@router.get("/overview")
async def overview(db=Depends(get_db), admin=Depends(verify_admin)):
    return {name:await getattr(db,name).count_documents({}) for name in ("users","orders","products","sellers")}

@router.post("/products/{product_id}/approve")
async def approve(product_id:str,db=Depends(get_db), admin=Depends(verify_admin)):
    result=await db.products.update_one({"id":product_id},{"$set":{"approval_status":"approved"}})
    if not result.matched_count:raise HTTPException(404,"Product not found")
    return {"approval_status":"approved"}
