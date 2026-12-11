import sys, os
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from app.db.session import SessionLocal
from app.db.models import WorldwideNewsSource
from sqlalchemy import func

db = SessionLocal()
health_counts = db.query(WorldwideNewsSource.healthStatus, func.count(WorldwideNewsSource.id)).group_by(WorldwideNewsSource.healthStatus).all()
print("WorldwideNewsSource health counts:")
for status, cnt in health_counts:
    print(f"  {status}: {cnt}")

total = db.query(func.count(WorldwideNewsSource.id)).scalar()
print(f"Total WorldwideNewsSource: {total}")
db.close()
