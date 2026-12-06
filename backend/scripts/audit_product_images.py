"""Reusable product image audit script.
Audits every product in the configured MySQL/TiDB database for:
- URL availability (HTTP 200), image content-type, valid image header bytes
- Duplicate primary image URLs / SHA-256 content hashes
- Unverified legacy seed sources (seed_unique_products, seed_proper_images, etc.)
- Placeholder /demo-art/ assets
Writes structured report to backend/reports/product_image_audit.json.

Usage:
    python scripts/audit_product_images.py
"""
import hashlib
import json
import sys
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))

from dotenv import load_dotenv  # noqa: E402
from mysql_store import connect  # noqa: E402

load_dotenv(BACKEND / ".env")
REPORTS_DIR = BACKEND / "reports"
REPORTS_DIR.mkdir(exist_ok=True)

# Verified source files whose photos were individually checked for product relevance
VERIFIED_SEED_FILES = {
    "seed_with_matching_images.py",
    "seed_remaining_categories.py",
    "seed_departments_and_brands.py",
}


def load_unverified_urls():
    """Return set of base image URLs originating from unverified legacy seed scripts."""
    p = BACKEND / "real_photo_catalog.json"
    if not p.exists():
        return set()
    rows = json.loads(p.read_text(encoding="utf8"))
    return {
        r["img"].split("?")[0]
        for r in rows
        if r.get("file") not in VERIFIED_SEED_FILES
    }


def check_url(url):
    if not url:
        return {"ok": False, "status": 0, "reason": "missing_url", "sha256": ""}
    if url.startswith("/demo-art/"):
        return {"ok": False, "status": 0, "reason": "placeholder_demo_art", "sha256": ""}
    if url.startswith("/catalog/"):
        local_path = BACKEND.parent / "frontend" / "public" / url.lstrip("/")
        if local_path.exists():
            raw = local_path.read_bytes()
            return {"ok": True, "status": 200, "reason": "local_asset", "bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()[:16]}
        return {"ok": False, "status": 404, "reason": "missing_local_file", "sha256": ""}
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=20) as resp:
            ctype = resp.headers.get("Content-Type", "")
            if resp.status != 200 or not ctype.startswith("image"):
                return {"ok": False, "status": resp.status, "reason": f"bad_content_type:{ctype}", "sha256": ""}
            raw = resp.read()
            is_img = (
                raw.startswith(b"\xff\xd8\xff")
                or raw.startswith(b"\x89PNG")
                or (raw[:4] == b"RIFF" and raw[8:12] == b"WEBP")
            )
            if not is_img or len(raw) < 2500:
                return {"ok": False, "status": resp.status, "reason": "invalid_or_tiny_image", "sha256": ""}
            return {
                "ok": True,
                "status": resp.status,
                "content_type": ctype,
                "bytes": len(raw),
                "sha256": hashlib.sha256(raw).hexdigest()[:16],
                "reason": "ok",
            }
    except Exception as exc:
        return {"ok": False, "status": 0, "reason": str(exc)[:120], "sha256": ""}


def run_audit():
    unverified_urls = load_unverified_urls()
    with connect() as conn, conn.cursor() as cur:
        cur.execute("SELECT id, doc FROM products WHERE COALESCE(doc->>'$.approval_status','approved')='approved' ORDER BY seq")
        rows = [(r[0], json.loads(r[1])) for r in cur.fetchall()]

    with ThreadPoolExecutor(16) as ex:
        results = list(ex.map(lambda r: check_url((r[1].get("images") or [""])[0]), rows))

    url_counts = Counter((d.get("images") or [""])[0] for _, d in rows)
    hash_counts = Counter(res["sha256"] for res in results if res.get("sha256"))

    entries = []
    flagged = 0
    broken = 0
    unverified_legacy = 0
    duplicates = 0

    for (pid, doc), res in zip(rows, results):
        img = (doc.get("images") or [""])[0]
        base = img.split("?")[0]
        issues = []
        if not res["ok"]:
            issues.append(res["reason"])
            broken += 1
        if base in unverified_urls:
            issues.append("unverified_legacy_seed_source")
            unverified_legacy += 1
        if url_counts[img] > 1 or (res.get("sha256") and hash_counts[res["sha256"]] > 1):
            issues.append("duplicate_image")
            duplicates += 1
        if issues:
            flagged += 1
        entries.append(
            {
                "product_id": pid,
                "name": doc.get("name"),
                "category": doc.get("category"),
                "brand": doc.get("brand"),
                "image_url": img,
                "http_status": res.get("status"),
                "sha256": res.get("sha256"),
                "issues": issues,
                "status": "PASS" if not issues else "FLAGGED",
            }
        )

    report = {
        "audited_at": datetime.now(timezone.utc).isoformat(),
        "total_products": len(rows),
        "passed": len(rows) - flagged,
        "flagged": flagged,
        "broken_urls": broken,
        "unverified_legacy_seed": unverified_legacy,
        "duplicate_images": duplicates,
        "categories": dict(Counter(d.get("category") for _, d in rows)),
        "products": entries,
    }
    out = REPORTS_DIR / "product_image_audit.json"
    out.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf8")
    print(
        f"Audit complete: total={report['total_products']} passed={report['passed']} "
        f"flagged={report['flagged']} broken={broken} unverified_legacy={unverified_legacy} dups={duplicates}"
    )
    print(f"Report written to: {out}")
    return report


if __name__ == "__main__":
    run_audit()
