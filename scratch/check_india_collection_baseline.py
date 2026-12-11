import sys, os
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from app.db.session import SessionLocal
from app.db.models import GeoState, GeoDistrict, RawNewsItem, ScrapeRun
from sqlalchemy import func

db = SessionLocal()

print("=== INDIA GEOGRAPHY BASELINE ===")
states_cnt = db.query(func.count(GeoState.id)).scalar()
districts_cnt = db.query(func.count(GeoDistrict.id)).scalar()
print(f"Total States/UTs: {states_cnt}")
print(f"Total Districts: {districts_cnt}")

print("\n=== DISTRICT SCAN STATUSES ===")
for st, cnt in db.query(GeoDistrict.scanStatus, func.count(GeoDistrict.id)).group_by(GeoDistrict.scanStatus).all():
    print(f"  {st or 'NONE'}: {cnt}")

print("\n=== DISTRICT DISCOVERY OUTCOMES ===")
for doc, cnt in db.query(GeoDistrict.discoveryOutcome, func.count(GeoDistrict.id)).group_by(GeoDistrict.discoveryOutcome).all():
    print(f"  {doc or 'NONE'}: {cnt}")

raw_cnt = db.query(func.count(RawNewsItem.id)).scalar()
print(f"\nTotal RawNewsItems in DB: {raw_cnt}")

runs_cnt = db.query(func.count(ScrapeRun.id)).scalar()
print(f"Total ScrapeRuns in DB: {runs_cnt}")

db.close()
