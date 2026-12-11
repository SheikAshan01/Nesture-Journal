import os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
from app.db.session import SessionLocal
from app.db.models import GeoCountry

db = SessionLocal()
codes = ['CA', 'DE', 'FR', 'IT', 'ES', 'SE', 'CH', 'NL', 'BE', 'IE', 'JP', 'HK', 'MY', 'TH', 'VN', 'PH', 'MX', 'BR', 'NZ', 'NP', 'QA']
res = db.query(GeoCountry).filter(GeoCountry.iso2.in_(codes)).order_by(GeoCountry.name).all()
for c in res:
    print(f"{c.iso2}: {c.name} - status: {c.coverageStatus}")
db.close()
