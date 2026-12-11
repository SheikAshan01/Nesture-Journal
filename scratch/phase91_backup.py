import json, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
from sqlalchemy import text
from app.db.session import SessionLocal

TABLES = [
    "Article", "GeoState", "GeoDistrict", "NewsSource", "SourceHealth",
    "DistrictSourceMapping", "GeoCountry", "WorldwideNewsSource",
    "RawNewsItem", "EditorialGeneration", "ScrapeRun"
]

db = SessionLocal()
try:
    backup = {}
    for tbl in TABLES:
        rows = db.execute(text(f'SELECT * FROM "{tbl}"')).mappings().all()
        backup[tbl] = [dict(r) for r in rows]
        print(f"Backed up {tbl}: {len(rows)} rows", flush=True)
    out_path = Path(__file__).resolve().parent / "backup_phase91_full.json"
    out_path.write_text(json.dumps(backup, indent=2, default=str), encoding="utf-8")
    print(f"Saved full backup to {out_path} ({out_path.stat().st_size} bytes)", flush=True)
finally:
    db.close()
