# P0 CRITICAL IMAGE MAPPING FIX REPORT

**Live Website:** https://meesho-fullstack-storefront.onrender.com/  
**Live Backend API:** https://meesho-fullstack-api.onrender.com/  
**GitHub Repository:** https://github.com/diveshkumar2233/meesho-fullstack-ecommerce  
**Date:** 2026-12-06

---

## 1. Exact Root Cause Identified

1. **Unverified Legacy Seed Files Pooled Into `real_photo_catalog.json`:**
   - Earlier catalog seeding extracted `218` URLs across all legacy seed files (`seed_unique_products.py`: 61, `seed_proper_images.py`: 40, `seed_realistic.py`: 22, `seed_fixed_images.py`: 9, `seed_data.py`: 8, `seed_mobile_phones.py`: 2, `seed_with_matching_images.py`: 53).
   - **Only `seed_with_matching_images.py`** (along with newly curated `seed_remaining_categories.py` and `seed_departments_and_brands.py`) contained vision-verified product-to-image mappings.
   - The other 6 legacy seed files (`142` entries) contained arbitrary Pexels/Unsplash IDs (sailing boats, cooking utensils, men in T-shirts, stationery, city skylines, nighttime waterfronts, flowers, and a woman's portrait under `Men`).
2. **Alphabetical `MIN(doc->>'$.images[0]')` Selection in `/api/catalog/home-summary`:**
   - `meesho/backend/routes/catalog.py` selected category banner tiles alphabetically, causing `pexels-photo-1021693` (woman) to appear on `Men's Fashion` and `pexels-photo-10309477..10309480` (flowers) to appear on `Women's Ethnic Store` and `Sarees`.
3. **Duplicate Tile Key in `BrandsSection.js`:**
   - Both `Personal Care` and `Makeup & Skincare` read `tiles['Beauty and personal care']`.

---

## 2. Affected Files & Scripts Created / Updated

- **Created:** [meesho/backend/scripts/audit_product_images.py](file:///c:/Users/DIVESH%20KUMAR/OneDrive/Desktop/Ecomerce/meesho/backend/scripts/audit_product_images.py) — reusable HTTP + content-type + magic-byte + SHA-256 duplicate + source auditor writing `backend/reports/product_image_audit.json`.
- **Created:** [meesho/backend/scripts/repair_product_images.py](file:///c:/Users/DIVESH%20KUMAR/OneDrive/Desktop/Ecomerce/meesho/backend/scripts/repair_product_images.py) — idempotent, `--dry-run`-capable repair script with automatic pre-repair JSON backup (`backend/reports/image_backup_*.json`). Safely archives unverified legacy rows (`approval_status='archived_unverified'`) without breaking foreign keys in orders/baskets, seeds all verified matching items from `seed_with_matching_images.py`, and marks all unverified legacy entries in `real_photo_catalog.json` as `ok=False`.
- **Created:** [meesho/backend/reports/product_image_audit.json](file:///c:/Users/DIVESH%20KUMAR/OneDrive/Desktop/Ecomerce/meesho/backend/reports/product_image_audit.json)
- **Updated:** [meesho/backend/routes/catalog.py](file:///c:/Users/DIVESH%20KUMAR/OneDrive/Desktop/Ecomerce/meesho/backend/routes/catalog.py) — curated hero-grade preferred IDs in `/api/catalog/home-summary` (including distinct `Makeup` tile key) and TiDB-compatible `/api/catalog/facets`.
- **Updated:** [meesho/frontend/src/components/BrandsSection.js](file:///c:/Users/DIVESH%20KUMAR/OneDrive/Desktop/Ecomerce/meesho/frontend/src/components/BrandsSection.js) — distinct `tileKey` for `Personal Care` vs `Makeup & Skincare`.
- **Updated:** [meesho/frontend/src/components/ProductCard.js](file:///c:/Users/DIVESH%20KUMAR/OneDrive/Desktop/Ecomerce/meesho/frontend/src/components/ProductCard.js) — neutral `Image unavailable` UI (`ImageOff`) on runtime image error (no misleading fallback).

---

## 3. Quantitative Verification Results

| Metric | Live TiDB Cloud | Local MySQL | Status |
| :--- | :---: | :---: | :---: |
| **Unverified / Mismatched Legacy Rows Safely Archived** | **124** (+ 5 earlier bad rows deleted) | **124** (+ 5 earlier bad rows deleted) | **PASS** |
| **Missing Verified Matching Products Added (`VM-*`)** | **19** | **19** | **PASS** |
| **Active Verified Approved Products** | **118** | **194** (includes 76 local `/catalog/` assets) | **PASS** |
| **Broken Image URLs (`audit_product_images.py`)** | **0** | **0** | **PASS** |
| **Duplicate Image URLs / SHA-256 Hashes** | **0** | **0** | **PASS** |
| **Remaining `/demo-art/*.svg` Placeholders** | **0** | **0** | **PASS** |
| **Live Sarees Verified (`GET /api/catalog?category=Sarees`)** | **9 / 9** vision-verified sarees (`RP-0165..RP-0173`) | **9 / 9** | **PASS** |
| **Frontend Production Build (`craco build`)** | **Compiled successfully** | **Compiled successfully** | **PASS** |
| **GitHub Push (`origin main`)** | **PASS** | **PASS** | **PASS** |
| **Render Redeploy of Latest Frontend/Backend Commit** | **PARTIAL** *(TiDB Cloud DB is ALREADY live & repaired immediately; click Manual Deploy on Render if not yet redeployed for `ProductCard.js` + `home-summary`)* | N/A | **PARTIAL** |

---

## 4. Live Sarees Verification (Post-Repair API Response)

`GET https://meesho-fullstack-api.onrender.com/api/catalog?category=Sarees` now returns **exclusively** the 9 vision-verified sarees (`RP-0165 Banarasi Silk Saree`, `RP-0166 Kanjivaram Silk Saree`, `RP-0168 Cotton Printed Saree`, `RP-0167 Designer Party Saree`, `RP-0173 Wedding Silk Saree`, `RP-0169 Georgette Floral Saree`, `RP-0170 Chiffon Wedding Saree`, `RP-0172 Embroidered Silk Saree`, `RP-0171 Traditional Saree`) — zero boats, zero utensils, zero men in T-shirts, zero stationery, zero cityscapes, zero flowers.
