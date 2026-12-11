import asyncio
import json
import os
import sys
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from sqlalchemy import func, text
from app.db.session import SessionLocal
from app.db.models import GeoCountry, GeoDistrict, GeoImportLog, GeoState, NewsSource, WorldwideNewsSource
from app.discovery.district_mapping import sync_district_source_mappings
from app.discovery.worldwide_sources import seed_worldwide_sources
from app.geography.worldwide_registry import seed_worldwide_countries
from app.orchestrator.pipeline_runner import ensure_default_sources, run_worldwide_validation_cycle

async def main():
    db = SessionLocal()
    try:
        # 1. Sync India multilingual & regional sources + district mappings
        india_sources = ensure_default_sources(db)
        mapping_res = sync_district_source_mappings(db)
        print(f"India active sources: {len(india_sources)}, mapping sync: {mapping_res}", flush=True)

        # Check states without regional sources
        states = db.query(GeoState).filter(GeoState.isActive == True).all()  # noqa: E712
        gap_states = []
        for st in states:
            has_reg = db.query(NewsSource.id).filter(NewsSource.stateCode == st.stateCode, NewsSource.isEnabled == True).first()  # noqa: E712
            if not has_reg:
                gap_states.append(st.name)
        print(f"India gap states (no state-specific source): {len(gap_states)} -> {gap_states}", flush=True)

        # Language counts in NewsSource
        langs = dict(db.query(NewsSource.language, func.count(NewsSource.id)).filter(NewsSource.isEnabled == True).group_by(NewsSource.language).all())  # noqa: E712
        print(f"India NewsSource languages: {langs}", flush=True)

        # 2. Seed updated worldwide registry + sources
        c_res = seed_worldwide_countries(db)
        s_res = seed_worldwide_sources(db)
        print(f"Worldwide countries: {c_res}, sources: {s_res}", flush=True)

        # 3. Safe metadata-only backfill for existing India articles (countryCode IS NULL)
        null_cc = db.execute(text('SELECT count(*) FROM "Article" WHERE "countryCode" IS NULL')).scalar()
        res_upd = db.execute(
            text('UPDATE "Article" SET "countryCode" = \'IN\', "continent" = \'Asia\', "priorityLevel" = CASE WHEN "districtName" IS NOT NULL THEN 3 WHEN "stateName" IS NOT NULL THEN 2 ELSE 4 END WHERE "countryCode" IS NULL')
        )
        db.commit()
        print(f"Backfilled existing articles with IN/Asia metadata: {res_upd.rowcount} (was {null_cc} NULL)", flush=True)

        db.add(
            GeoImportLog(
                importType="SOURCE_DISCOVERY",
                status="COMPLETED",
                details=json.dumps({"indiaSources": len(india_sources), "mappingSync": mapping_res, "languages": langs}),
                sourcesAdded=s_res.get("added", 0),
                sourcesUpdated=s_res.get("updated", 0),
            )
        )
        db.commit()
    finally:
        db.close()

    # 4. Controlled worldwide live validation ($0 AI spend, ingest_drafts=False first)
    print("Running controlled worldwide validation cycle ($0 AI spend)...", flush=True)
    val_res = await run_worldwide_validation_cycle(max_sources=30, ingest_drafts=False)
    print(json.dumps({k: v for k, v in val_res.items() if k != "reports"}, indent=2), flush=True)
    for rep in val_res.get("reports", []):
        print("  REPORT:", rep, flush=True)

    # 5. Summary of GeoCountry statuses
    db2 = SessionLocal()
    try:
        statuses = dict(db2.query(GeoCountry.coverageStatus, func.count(GeoCountry.id)).group_by(GeoCountry.coverageStatus).all())
        print(f"GeoCountry coverageStatus breakdown: {statuses}", flush=True)
    finally:
        db2.close()

asyncio.run(main())
