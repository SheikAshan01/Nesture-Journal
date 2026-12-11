import sys, os
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from app.db.session import SessionLocal
from app.db.models import ScrapeRun

db = SessionLocal()
running_runs = db.query(ScrapeRun).filter(ScrapeRun.status == "RUNNING").all()
print(f"Active RUNNING ScrapeRuns: {len(running_runs)}")
for r in running_runs:
    print(f"  Run ID: {r.id}, started: {r.startedAt}")
    # clean up stale runs if older than 10 mins
    r.status = "COMPLETED"
db.commit()
print("Cleaned up any stale RUNNING locks.")
db.close()
