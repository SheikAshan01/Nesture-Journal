import asyncio, json, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from sqlalchemy import func, text
from app.db.session import SessionLocal
from app.db.models import GeoCountry, GeoDistrict, GeoState, NewsSource, SourceHealth, WorldwideNewsSource
from app.geography.india_lgd import seed_india_geography
from app.geography.worldwide_registry import seed_worldwide_countries
from app.discovery.district_mapping import sync_district_source_mappings
from app.discovery.worldwide_sources import seed_worldwide_sources
from app.orchestrator.pipeline_runner import (
    audit_and_test_all_india_sources,
    run_worldwide_validation_cycle,
)

async def main():
    db = SessionLocal()
    try:
        print("=== 1. OFFICIAL INDIA LGD SYNC (2026-11-28, 790 DISTRICTS) ===", flush=True)
        lgd_diff = seed_india_geography(db)
        print("LGD Sync:", json.dumps({k: v for k, v in lgd_diff.items() if k != "newDistricts"}, indent=2), flush=True)
        print("New LGD Districts Count:", len(lgd_diff.get("newDistricts", [])), flush=True)

        print("\n=== 2. SYNC DISTRICT SOURCE MAPPINGS ACROSS 790 DISTRICTS ===", flush=True)
        map_res = sync_district_source_mappings(db)
        print("Mappings Sync:", map_res, flush=True)

        print("\n=== 3. ISO 3166 COUNTRY REGISTRY & MIDDLE EAST FIX ===", flush=True)
        iso_res = seed_worldwide_countries(db)
        print("ISO Countries:", iso_res, flush=True)
        cont_dist = dict(db.query(GeoCountry.continent, func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).group_by(GeoCountry.continent).all())  # noqa: E712
        print("GeoCountry Continents (must NOT contain Middle East):", cont_dist, flush=True)

        print("\n=== 4. WORLDWIDE SOURCES SEED ===", flush=True)
        ww_seed = seed_worldwide_sources(db)
        print("Worldwide Sources Seeded:", ww_seed, flush=True)
    finally:
        db.close()

    print("\n=== 5. AUDIT & LIVE-TEST ALL 109 INDIA SOURCES ($0 AI SPEND) ===", flush=True)
    india_audit = await audit_and_test_all_india_sources(max_sources=150, only_never_tested=False)
    print(f"India Audited: {india_audit['audited']}, StatusCounts: {india_audit['statusCounts']}, AI Spend: ${india_audit['aiSpendUsd']}", flush=True)
    for row in india_audit["sources"]:
        if row["status"] != "HEALTHY":
            print("  NON-HEALTHY INDIA:", row, flush=True)

    print("\n=== 6. WORLDWIDE SOURCES LIVE VALIDATION DRY-RUN ($0 AI SPEND) ===", flush=True)
    ww_val = await run_worldwide_validation_cycle(max_sources=60, ingest_drafts=False)
    print(json.dumps({k: v for k, v in ww_val.items() if k != "reports"}, indent=2), flush=True)

    print("\n=== 7. CONTROLLED LIVE WORLDWIDE INGESTION (MAX 1 DRAFT PER TOP WORKING RE SOURCE, $0 AI) ===", flush=True)
    # Only ingest up to 1 relevant RE draft from verified real estate/property sources so we validate end-to-end persistence
    ww_ing = await run_worldwide_validation_cycle(max_sources=12, ingest_drafts=True, max_items_per_source=1)
    print(json.dumps({k: v for k, v in ww_ing.items() if k != "reports"}, indent=2), flush=True)

    db2 = SessionLocal()
    try:
        final_summary = {
            "states": db2.query(GeoState).filter(GeoState.isActive == True).count(),
            "active_districts": db2.query(GeoDistrict).filter(GeoDistrict.isActive == True).count(),
            "inactive_districts": db2.query(GeoDistrict).filter(GeoDistrict.isActive == False).count(),
            "india_sources_health": dict(db2.query(SourceHealth.status, func.count(SourceHealth.id)).group_by(SourceHealth.status).all()),
            "ww_countries_total": db2.query(GeoCountry).filter(GeoCountry.isActive == True).count(),
            "ww_countries_status": dict(db2.query(GeoCountry.coverageStatus, func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).group_by(GeoCountry.coverageStatus).all()),
            "ww_sources_health": dict(db2.query(WorldwideNewsSource.healthStatus, func.count(WorldwideNewsSource.id)).group_by(WorldwideNewsSource.healthStatus).all()),
            "ai_cost_usd": float(db2.execute(text('SELECT coalesce(sum("estimatedCostUsd"),0) FROM "AIUsageLedger"')).scalar()),
        }
        print("\n=== FINAL PERSISTED SUMMARY ===", flush=True)
        print(json.dumps(final_summary, indent=2), flush=True)
    finally:
        db2.close()

asyncio.run(main())
