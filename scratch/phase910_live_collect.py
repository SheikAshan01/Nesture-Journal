import asyncio, json, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from sqlalchemy import func, text
from app.core.config import get_settings
from app.db.session import SessionLocal
from app.db.models import GeoCountry, GeoDistrict, GeoState, NewsSource, ScrapeRun, SourceHealth, WorldwideNewsSource
from app.discovery.providers import RSSFeedProvider
from app.discovery.worldwide_sources import seed_worldwide_sources
from app.orchestrator.pipeline_runner import (
    _FEED_HTTP_CACHE,
    process_discovered_item,
    run_discovery_cycle,
)

async def main():
    settings = get_settings()
    orig_ai = settings.openai_enabled
    settings.openai_enabled = False  # Strict $0.00 AI spend during validation

    db = SessionLocal()
    try:
        # 1. Apply Reuters Business ROBOTS_BLOCKED healthStatus
        seed_worldwide_sources(db)
        print("Worldwide health statuses after seed:", dict(db.query(WorldwideNewsSource.healthStatus, func.count(WorldwideNewsSource.id)).group_by(WorldwideNewsSource.healthStatus).all()), flush=True)
    finally:
        db.close()

    # 2. Controlled India live batch (4 new/unscanned districts, no national polling loop, $0 AI)
    print("\nRunning controlled India batch (4 districts, $0 AI)...", flush=True)
    ind_res = await run_discovery_cycle(
        run_type="PHASE92_INDIA_LIVE_VALIDATION",
        district_batch_limit=4,
        use_ai=False,
        include_national_sources=False,
        max_queries_per_district=1,
    )
    print("India batch result:", json.dumps(ind_res, indent=2), flush=True)

    # 3. Controlled Worldwide live DRAFT ingestion from 4 healthy RE sources (1 item each, $0 AI)
    db2 = SessionLocal()
    try:
        target_names = ["Redfin News", "EdgeProp Singapore", "European Property News", "RNZ Business New Zealand"]
        ww_sources = db2.query(WorldwideNewsSource).filter(WorldwideNewsSource.name.in_(target_names)).all()
        run = ScrapeRun(
            runType="PHASE92_WORLDWIDE_LIVE_VALIDATION",
            status="RUNNING",
            totalStates=0,
            totalDistricts=0,
            aiProvider="heuristic",
        )
        db2.add(run)
        db2.commit()
        db2.refresh(run)

        rss = RSSFeedProvider()
        from app.intelligence.pipeline import classify_real_estate
        drafts_here = []
        for ws in ww_sources:
            c_obj = db2.query(GeoCountry).filter(GeoCountry.id == ws.countryId).first() if ws.countryId else None
            meta = await rss.discover_with_meta(feed_url=ws.feedUrl, source_name=ws.name, language_hint=ws.language)
            for item in meta.get("items", []):
                if classify_real_estate(item.title, item.raw_content)[0]:
                    out = await process_discovered_item(db2, run, item, None, None, None, hint_country=c_obj)
                    if out == "DRAFT_CREATED":
                        drafts_here.append({"source": ws.name, "country": c_obj.iso2 if c_obj else "GL", "title": item.title[:70]})
                        if c_obj:
                            c_obj.coverageStatus = "NEWS_FOUND"
                        break
        run.status = "COMPLETED"
        from datetime import datetime, timezone
        run.completedAt = datetime.now(timezone.utc)
        db2.commit()
        print("Worldwide live drafted items ($0 AI):", json.dumps(drafts_here, indent=2), flush=True)

        # Final comprehensive PostgreSQL snapshot
        final_db = {
            "articles_total": db2.execute(text('SELECT count(*) FROM "Article"')).scalar(),
            "articles_by_status": dict(db2.execute(text('SELECT status, count(*) FROM "Article" GROUP BY status')).fetchall()),
            "articles_by_country": dict(db2.execute(text('SELECT COALESCE("countryCode",\'NULL\'), continent, count(*) FROM "Article" GROUP BY "countryCode", continent ORDER BY count(*) DESC')).fetchall()),
            "intl_articles_with_indian_district": db2.execute(text('SELECT count(*) FROM "Article" WHERE "countryCode" != \'IN\' AND ("districtName" IS NOT NULL OR "stateName" IS NOT NULL)')).scalar(),
            "india_states": db2.query(GeoState).filter(GeoState.isActive == True).count(),
            "india_districts_active": db2.query(GeoDistrict).filter(GeoDistrict.isActive == True).count(),
            "india_districts_inactive": db2.query(GeoDistrict).filter(GeoDistrict.isActive == False).count(),
            "india_districts_status": dict(db2.query(GeoDistrict.scanStatus, func.count(GeoDistrict.id)).filter(GeoDistrict.isActive == True).group_by(GeoDistrict.scanStatus).all()),
            "india_sources_health": dict(db2.query(SourceHealth.status, func.count(SourceHealth.id)).group_by(SourceHealth.status).all()),
            "ww_countries": db2.query(GeoCountry).filter(GeoCountry.isActive == True).count(),
            "ww_countries_continents": dict(db2.query(GeoCountry.continent, func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).group_by(GeoCountry.continent).all()),
            "ww_countries_status": dict(db2.query(GeoCountry.coverageStatus, func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).group_by(GeoCountry.coverageStatus).all()),
            "ww_sources_health": dict(db2.query(WorldwideNewsSource.healthStatus, func.count(WorldwideNewsSource.id)).group_by(WorldwideNewsSource.healthStatus).all()),
            "ai_cost_usd": float(db2.execute(text('SELECT coalesce(sum("estimatedCostUsd"),0) FROM "AIUsageLedger"')).scalar()),
        }
        print("\n=== FINAL RECONCILED POSTGRESQL SNAPSHOT ===", flush=True)
        print(json.dumps({k: str(v) if isinstance(v, list) else v for k, v in final_db.items()}, indent=2, default=str), flush=True)
    finally:
        db2.close()
        settings.openai_enabled = orig_ai

asyncio.run(main())
