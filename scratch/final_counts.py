import json, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
from sqlalchemy import func, text
from app.db.session import SessionLocal
from app.db.models import GeoState, GeoDistrict, NewsSource, DistrictSourceMapping, GeoCountry, WorldwideNewsSource

db = SessionLocal()
try:
    print(json.dumps({
        "articles_total": db.execute(text('SELECT count(*) FROM "Article"')).scalar(),
        "articles_with_country": db.execute(text('SELECT count(*) FROM "Article" WHERE "countryCode" IS NOT NULL')).scalar(),
        "states": db.query(GeoState).filter(GeoState.isActive == True).count(),
        "districts": db.query(GeoDistrict).filter(GeoDistrict.isActive == True).count(),
        "india_sources_enabled": db.query(NewsSource).filter(NewsSource.isEnabled == True).count(),
        "india_langs": dict(db.query(NewsSource.language, func.count(NewsSource.id)).filter(NewsSource.isEnabled == True).group_by(NewsSource.language).all()),
        "mappings_total": db.query(DistrictSourceMapping).count(),
        "mappings_by_scope": dict(db.query(DistrictSourceMapping.scope, func.count(DistrictSourceMapping.id)).group_by(DistrictSourceMapping.scope).all()),
        "ww_countries": db.query(GeoCountry).count(),
        "ww_statuses": dict(db.query(GeoCountry.coverageStatus, func.count(GeoCountry.id)).group_by(GeoCountry.coverageStatus).all()),
        "ww_sources_total": db.query(WorldwideNewsSource).count(),
        "ww_sources_enabled": db.query(WorldwideNewsSource).filter(WorldwideNewsSource.isEnabled == True).count(),
        "ww_sources_working": db.query(WorldwideNewsSource).filter(WorldwideNewsSource.lastSuccessAt != None).count(),
        "ai_cost_usd": float(db.execute(text('SELECT coalesce(sum("estimatedCostUsd"),0) FROM "AIUsageLedger"')).scalar()),
    }, indent=2))
finally:
    db.close()
