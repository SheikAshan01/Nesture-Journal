import json, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
from sqlalchemy import func, text
from app.db.session import SessionLocal
from app.db.models import (
    DistrictSourceMapping, EditorialGeneration, GeoCountry, GeoDistrict, GeoImportLog,
    GeoState, NewsSource, RawNewsItem, ScrapeRun, SourceHealth, WorldwideNewsSource
)

db = SessionLocal()
try:
    snap = {
        "articles_total": db.execute(text('SELECT count(*) FROM "Article"')).scalar(),
        "articles_by_status": dict(db.execute(text('SELECT status, count(*) FROM "Article" GROUP BY status')).fetchall()),
        "articles_by_country": [
            {"countryCode": r[0], "continent": r[1], "count": r[2]}
            for r in db.execute(text('SELECT COALESCE("countryCode",\'NULL\'), continent, count(*) FROM "Article" GROUP BY "countryCode", continent ORDER BY count(*) DESC')).fetchall()
        ],
        "articles_by_priority": [
            {"priorityLevel": r[0], "count": r[1]}
            for r in db.execute(text('SELECT "priorityLevel", count(*) FROM "Article" GROUP BY "priorityLevel" ORDER BY "priorityLevel" ASC')).fetchall()
        ],
        "intl_articles_with_indian_district": db.execute(text('SELECT count(*) FROM "Article" WHERE "countryCode" != \'IN\' AND ("districtName" IS NOT NULL OR "stateName" IS NOT NULL)')).scalar(),
        "india_states": db.query(GeoState).filter(GeoState.isActive == True).count(),
        "india_districts_active": db.query(GeoDistrict).filter(GeoDistrict.isActive == True).count(),
        "india_districts_inactive": db.query(GeoDistrict).filter(GeoDistrict.isActive == False).count(),
        "india_districts_status": dict(db.query(GeoDistrict.scanStatus, func.count(GeoDistrict.id)).filter(GeoDistrict.isActive == True).group_by(GeoDistrict.scanStatus).all()),
        "india_mappings_total": db.query(DistrictSourceMapping).count(),
        "india_mappings_scope": dict(db.query(DistrictSourceMapping.scope, func.count(DistrictSourceMapping.id)).group_by(DistrictSourceMapping.scope).all()),
        "india_sources_total": db.query(NewsSource).count(),
        "india_sources_health": dict(db.query(SourceHealth.status, func.count(SourceHealth.id)).group_by(SourceHealth.status).all()),
        "india_non_healthy": [
            {"name": s.name, "status": s.health.status, "http": s.health.lastHttpStatus, "err": s.health.lastErrorMessage}
            for s in db.query(NewsSource).all() if not s.health or s.health.status != "HEALTHY"
        ],
        "ww_countries_total": db.query(GeoCountry).filter(GeoCountry.isActive == True).count(),
        "ww_countries_continents": dict(db.query(GeoCountry.continent, func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).group_by(GeoCountry.continent).all()),
        "ww_countries_status": dict(db.query(GeoCountry.coverageStatus, func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).group_by(GeoCountry.coverageStatus).all()),
        "ww_sources_total": db.query(WorldwideNewsSource).count(),
        "ww_sources_health": dict(db.query(WorldwideNewsSource.healthStatus, func.count(WorldwideNewsSource.id)).group_by(WorldwideNewsSource.healthStatus).all()),
        "ww_sources_responding_countries": sorted(list({
            c.name for c, ws in db.query(GeoCountry, WorldwideNewsSource).join(WorldwideNewsSource, WorldwideNewsSource.countryId == GeoCountry.id).filter(WorldwideNewsSource.healthStatus == "HEALTHY").all()
        })),
        "ww_sources_failed": [
            {"name": ws.name, "status": ws.healthStatus, "http": ws.lastHttpStatus, "err": ws.lastErrorMessage}
            for ws in db.query(WorldwideNewsSource).filter(WorldwideNewsSource.healthStatus != "HEALTHY").all()
        ],
        "scrape_runs": {
            "total": db.query(ScrapeRun).count(),
            "discovered": db.query(func.coalesce(func.sum(ScrapeRun.newsDiscovered), 0)).scalar(),
            "relevant": db.query(func.coalesce(func.sum(ScrapeRun.relevantSelected), 0)).scalar(),
            "duplicates": db.query(func.coalesce(func.sum(ScrapeRun.duplicatesDetected), 0)).scalar(),
            "drafts": db.query(func.coalesce(func.sum(ScrapeRun.draftsGenerated), 0)).scalar(),
        },
        "raw_items": {
            "total": db.query(RawNewsItem).count(),
            "by_status": dict(db.query(RawNewsItem.status, func.count(RawNewsItem.id)).group_by(RawNewsItem.status).all()),
            "is_dup_true": db.query(RawNewsItem).filter(RawNewsItem.isDuplicate == True).count(),
        },
        "editorial_gen": dict(db.query(EditorialGeneration.status, func.count(EditorialGeneration.id)).group_by(EditorialGeneration.status).all()),
        "ai_cost_usd": float(db.execute(text('SELECT coalesce(sum("estimatedCostUsd"),0) FROM "AIUsageLedger"')).scalar()),
    }
    Path(__file__).resolve().parent.joinpath("final_snapshot.json").write_text(json.dumps(snap, indent=2), encoding="utf-8")
    print(json.dumps(snap, indent=2))
finally:
    db.close()
