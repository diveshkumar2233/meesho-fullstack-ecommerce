# WEBSITE BUG AUDIT — MEESHO-INSPIRED FULL-STACK E-COMMERCE

**Live URL Audited:** https://meesho-fullstack-storefront.onrender.com/  
**Backend API Audited:** https://meesho-fullstack-api.onrender.com/  
**Audit Date:** 2026-12-06

---

## Confirmed Bugs Discovered & Resolved

### BUG-001 — Woman's Photo Displayed on "Men's Fashion" Banner & Card
- **Module:** Catalog Data / Homepage (`Top Styles to Choose From`, `Featured Brand Collections`, `Shop by Category`)
- **Severity:** High
- **Description:** Both the "Men's Fashion" editorial banner and the "Men's Fashion" Featured Brand Collection card displayed a photograph of a woman in a polka-dot shirt instead of menswear.
- **Root Cause:** Legacy seed file `real_photo_catalog.json` contained `pexels-photo-1021693` under `Men`, and `GET /api/catalog/home-summary` selected `MIN(doc->>'$.images[0]')` alphabetically, picking that mismatched URL first.
- **Related Files:** `meesho/backend/routes/catalog.py`, `meesho/backend/real_photo_catalog.json`, `meesho/backend/fix_mismatched_photos.py`
- **API Endpoint:** `GET /api/catalog/home-summary`
- **Database Impact:** Removed 1 mismatched product from both local MySQL and TiDB Cloud; updated `categories` thumbnail for `Men` to verified menswear (`RP-0195`).
- **Fix Implemented:** Deleted mismatched record via `fix_mismatched_photos.py`, marked `ok=False` in `real_photo_catalog.json`, and updated `home_summary()` to prefer verified hero-grade product IDs (`RP-0195` for Men).
- **Retest Result:** **PASS** (verified after Render redeploy).

### BUG-002 — Flower / Plant Photos Displayed on "Women's Ethnic Store" & "Sarees"
- **Module:** Catalog Data / Homepage (`Women's Ethnic Store`, `Sarees`, `Kurtis and suits`)
- **Severity:** High
- **Description:** The "Women's Ethnic Store" banner and `Sarees` category tile showed red flowers/plants (`pexels-photo-10309477..10309480`) instead of sarees or kurtis.
- **Root Cause:** Four legacy Pexels IDs (`10309477`, `10309478`, `10309479`, `10309480`) in `real_photo_catalog.json` were botanical photos miscategorized under Sarees/Kurtis and picked first by alphabetical `MIN()`.
- **Related Files:** `meesho/backend/routes/catalog.py`, `meesho/backend/fix_mismatched_photos.py`, `meesho/backend/real_photo_catalog.json`
- **Database Impact:** Removed 4 mismatched records from both local MySQL and TiDB Cloud; updated category tiles to verified saree/lehenga photos (`RP-0165`, `RP-0181`).
- **Fix Implemented:** Deleted bad records, marked `ok=False`, and mapped curated hero IDs in `home_summary()`.
- **Retest Result:** **PASS** (verified after Render redeploy).

### BUG-003 — Duplicate Photo on "Personal Care" and "Makeup & Skincare" Cards
- **Module:** Frontend (`BrandsSection.js`) & Backend (`catalog.py`)
- **Severity:** Medium
- **Description:** Both "Personal Care" and "Makeup & Skincare" cards in Featured Brand Collections displayed the exact same photograph.
- **Root Cause:** Both cards read `tiles['Beauty and personal care']`.
- **Related Files:** `meesho/frontend/src/components/BrandsSection.js`, `meesho/backend/routes/catalog.py`
- **Fix Implemented:** Added distinct `Makeup` tile key (`RP-0210`) alongside `Beauty and personal care` (`RP-0211`) in `home_summary()` and wired `tileKey` in `BrandsSection.js`.
- **Retest Result:** **PASS**.

### BUG-004 — `/api/catalog/facets` HTTP 500 on TiDB Cloud Serverless
- **Module:** Backend Catalog Facets (`meesho/backend/routes/catalog.py`)
- **Severity:** Critical
- **Description:** On live Render + TiDB Cloud, `GET /api/catalog/facets` failed with 500 / CORS header missing, preventing sidebar filter counts from loading.
- **Root Cause:** `facets()` used MySQL 8's `JOIN JSON_TABLE(...)` syntax, which TiDB Cloud Serverless does not support.
- **Fix Implemented:** Replaced `JSON_TABLE` with TiDB-compatible Python JSON array extraction (commit `f26f408`).
- **Retest Result:** **PASS** (`200 OK`, 19 categories, 46 subcategories, 18 brands, 17 colours, 15 sizes).

### BUG-005 — Homepage Firing ~28 Parallel Requests on Render Free Tier
- **Module:** Frontend Homepage (`Home.js`, `BrandsSection.js`) & Backend (`catalog.py`)
- **Severity:** High
- **Description:** Opening the live homepage triggered ~31 simultaneous requests against Render's single-worker free tier + TiDB Cloud Tokyo, causing slow/blank image tiles.
- **Fix Implemented:** Consolidated category tiles, brands, trending, top rated, and daily essentials into a single `GET /api/catalog/home-summary` endpoint using one MySQL connection (commit `8df9a8f`).
- **Retest Result:** **PASS** (reduced from ~31 requests to 5 fast 200 OK requests).

### BUG-006 — Render Backend Deploy Failure (`No module named 'bson'`)
- **Module:** Backend Routes (`meesho/backend/routes/products.py`)
- **Severity:** Critical
- **Description:** Render deploy exited with status 1 due to unused `import bson` and `from bson import json_util`.
- **Fix Implemented:** Removed both unused imports (commit `5f5fb9a`).
- **Retest Result:** **PASS** (`meesho-fullstack-api` Live).

### BUG-007 — Missing `robots.txt`, `sitemap.xml`, and Generic Meta Description
- **Module:** Frontend SEO / Deployment (`frontend/public/`)
- **Severity:** Low
- **Fix Implemented:** Added `robots.txt`, `sitemap.xml`, updated `<meta name="description">` and `theme-color` (`#9f2089`) in `frontend/public/index.html`.
- **Retest Result:** **PASS** (`craco build` includes all public assets).

---

## Untested / Out-of-Scope Notes
- Live third-party payment gateway settlement (Razorpay live keys not configured; sandbox/COD demo mode active).
- Full Lighthouse CLI score run on Render cold-start instance.
