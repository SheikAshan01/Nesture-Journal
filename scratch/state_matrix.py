import json, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
from sqlalchemy import func
from app.db.session import SessionLocal
from app.db.models import GeoDistrict, GeoState, NewsSource, DistrictSourceMapping, SourceHealth, GeoCountry, WorldwideNewsSource

db = SessionLocal()
try:
    states = db.query(GeoState).filter(GeoState.isActive == True).order_by(GeoState.name.asc()).all()
    rows = []
    for st in states:
        dists = db.query(GeoDistrict).filter(GeoDistrict.stateId == st.id, GeoDistrict.isActive == True).all()
        src_cnt = db.query(NewsSource).filter(NewsSource.stateCode == st.stateCode, NewsSource.isEnabled == True).count()
        status_map = {}
        for d in dists:
            status_map[d.scanStatus] = status_map.get(d.scanStatus, 0) + 1
        rows.append({
            "name": st.name,
            "stateCode": st.stateCode,
            "regionType": st.regionType,
            "districts": len(dists),
            "regionalSources": src_cnt,
            "statuses": status_map,
        })
    print(json.dumps(rows, indent=2))
finally:
    db.close()
