import os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
from app.db.session import SessionLocal
from app.db.models import WorldwideNewsSource

db = SessionLocal()
sources = db.query(WorldwideNewsSource).all()
print(f"Total WorldwideNewsSource count: {len(sources)}")
for s in sorted(sources, key=lambda x: x.name):
    print(f"- {s.name} | URL: {s.feedUrl} | Health: {s.healthStatus} | Robots: {s.robotsAllowed} | Enabled: {s.isEnabled}")
db.close()
