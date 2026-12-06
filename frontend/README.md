# Meesho-Inspired Full-Stack E-Commerce — Frontend

React + TailwindCSS + CRACO storefront connected to the FastAPI + MySQL backend.

## Quick Start (Working Local Commands)

### 1. Start Frontend (Port 3000)

```powershell
cd meesho\frontend
yarn start
# Or directly with Node:
# node node_modules/@craco/craco/dist/bin/craco.js start
```

Open: **http://127.0.0.1:3000**

### 2. Start Backend (Port 8000 — separate terminal)

```powershell
cd meesho\backend
..\..\.local\python-official\python.exe -m uvicorn server:app --env-file .env --host 127.0.0.1 --port 8000
```

Backend API Docs: **http://127.0.0.1:8000/docs**  
Health Check: **http://127.0.0.1:8000/api/health**

> **Port 8000 Busy (`WinError 10013` / `10048`)?**  
> Run `netstat -ano | findstr :8000` then `taskkill /PID <PID> /F` and start again.

### 3. One-Command Start (MySQL + Backend + Frontend)

```powershell
cd "c:\Users\DIVESH KUMAR\OneDrive\Desktop\Ecomerce"
.\meesho\start-local.ps1
```

## Production Build

```powershell
cd meesho\frontend
yarn build
# Or: node node_modules/@craco/craco/dist/bin/craco.js build
```

## Environment Variables

Copy `.env.example` to `.env.local`:

```env
REACT_APP_BACKEND_URL=http://127.0.0.1:8000
```

## Deploy to Vercel

- **Root Directory:** `meesho/frontend`
- **Build Command:** `yarn build`
- **Output Directory:** `build`
- **Environment Variable:** `REACT_APP_BACKEND_URL=https://<your-render-backend>.onrender.com`
- SPA routing is already configured in `vercel.json`.
