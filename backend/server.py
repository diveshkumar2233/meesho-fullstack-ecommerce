from fastapi import FastAPI, APIRouter
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from mysql_store import Database
import os
import logging
from pathlib import Path
from fastapi.staticfiles import StaticFiles

# Import routes


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')
from routes import account, basket, catalog, auth, products, categories, orders, payments, reviews, addresses, coupons, sellers, admin, upload

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

db = Database()

from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("🚀 Meesho API Starting...")
    logger.info(f"📦 Database: {os.getenv('MYSQL_DATABASE') or os.getenv('DB_NAME', 'meesho_local')}")
    logger.info("✅ API Ready!")
    
    yield
    
    # Shutdown

    logger.info("👋 Shutting down...")

# Create the main app without a prefix
app = FastAPI(lifespan=lifespan)

from collections import deque
from time import monotonic
from starlette.responses import JSONResponse
auth_attempts = {}

@app.middleware("http")
async def limit_auth_attempts(request,call_next):
    if request.method=="POST" and request.url.path in ("/api/auth/login","/api/auth/register","/api/auth/challenge/reset","/api/auth/challenge/verify"):
        now=monotonic()
        for key in list(auth_attempts):
            if not auth_attempts[key] or auth_attempts[key][-1]<now-60: del auth_attempts[key]
        key=(request.client.host,request.url.path)
        attempts=auth_attempts.setdefault(key,deque())
        while attempts and attempts[0]<now-60: attempts.popleft()
        if len(attempts)>=12:return JSONResponse({"detail":"Too many attempts. Try again in one minute."},429,headers={"Retry-After":"60"})
        attempts.append(now)
    return await call_next(request)
# ADD CORS MIDDLEWARE FIRST (before routes)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "http://127.0.0.1:3000,http://localhost:3000").split(","),
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",  # any local dev port (e.g. 3001)
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"]
)

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Add basic health check
@api_router.get("/")
async def root():
    return {"message": "Meesho API is running", "version": "1.0.0"}

@api_router.get("/health")
async def health_check():
    try:
        # Check MongoDB connection
        await db.ping()
        return {"status": "healthy", "database": "connected", "engine": "mysql"}
    except Exception as e:
        return {"status": "unhealthy", "database": "disconnected", "error": str(e)}

# Include all routers
api_router.include_router(account.router)
api_router.include_router(basket.router)
api_router.include_router(catalog.router)
api_router.include_router(auth.router)
api_router.include_router(products.router)
api_router.include_router(categories.router)
api_router.include_router(orders.router)
api_router.include_router(payments.router)
api_router.include_router(reviews.router)
api_router.include_router(addresses.router)
api_router.include_router(coupons.router)
api_router.include_router(sellers.router)
api_router.include_router(admin.router)
api_router.include_router(upload.router)

# Include the router in the main app
app.include_router(api_router)

# Serve uploaded files
uploads_dir = ROOT_DIR / "uploads"
uploads_dir.mkdir(exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")





