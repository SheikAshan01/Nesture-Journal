import json, os, sys, statistics
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
from sqlalchemy import func, text
from app.db.session import SessionLocal

TABLES = [
    "Article", "GeoState", "GeoDistrict", "NewsSource", "SourceHealth",
    "DistrictSourceMapping", "GeoCountry", "WorldwideNewsSource",
    "RawNewsItem", "EditorialGeneration", "ScrapeRun", "GeoImportLog"
]

db = SessionLocal()
try:
    backup = {}
    for tbl in TABLES:
        rows = db.execute(text(f'SELECT * FROM "{tbl}"')).mappings().all()
        backup[tbl] = [dict(r) for r in rows]
    Path(__file__).resolve().parent.joinpath("backup_phase93.json").write_text(
        json.dumps(backup, indent=2, default=str), encoding="utf-8"
    )

    # Exact mapping stats across 790 active districts
    per_dist = db.execute(text('''
        SELECT d.id, count(m.id) as cnt
        FROM "GeoDistrict" d
        LEFT JOIN "DistrictSourceMapping" m ON m."districtId" = d.id AND m."isVerified" = true
        WHERE d."isActive" = true
        GROUP BY d.id
    ''')).fetchall()
    counts = [r[1] for r in per_dist]
    all_dists_mappings = db.execute(text('''
        SELECT d.id, count(m.id) as cnt
        FROM "GeoDistrict" d
        LEFT JOIN "DistrictSourceMapping" m ON m."districtId" = d.id
        WHERE d."isActive" = true
        GROUP BY d.id
    ''')).fetchall()
    raw_counts = [r[1] for r in all_dists_mappings]
    print(json.dumps({
        "backup_articles": len(backup["Article"]),
        "active_districts": len(counts),
        "total_mappings": len(backup["DistrictSourceMapping"]),
        "verified_mappings_per_district": {
            "min": min(counts),
            "avg": round(sum(counts) / len(counts), 2),
            "median": statistics.median(counts),
            "max": max(counts),
        },
        "all_mappings_per_district": {
            "min": min(raw_counts),
            "avg": round(sum(raw_counts) / len(raw_counts), 2),
            "median": statistics.median(raw_counts),
            "max": max(raw_counts),
        }
    }, indent=2))
finally:
    db.close()
