"""Controlled Phase 9.3 Production Sync & Real News Collection Runner ($0.00 AI Spend)."""

import asyncio
import json
import os
import statistics
import sys
from datetime import datetime, timezone
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from sqlalchemy import text
from app.core.config import get_settings
from app.db.models import (
    DistrictSourceMapping,
    GeoCountry,
    GeoDistrict,
    GeoState,
    NewsSource,
    RawNewsItem,
    SourceHealth,
    WorldwideNewsSource,
)
from app.db.session import SessionLocal
from app.discovery.district_mapping import compute_district_coverage, sync_district_source_mappings
from app.discovery.worldwide_sources import seed_worldwide_sources
from app.geography.india_lgd import seed_india_geography
from app.geography.worldwide_registry import seed_worldwide_countries
from app.orchestrator.pipeline_runner import (
    audit_and_test_all_india_sources,
    ensure_default_sources,
    run_discovery_cycle,
    run_worldwide_validation_cycle,
)


async def main():
    settings = get_settings()
    settings.openai_enabled = False
    settings.gemini_api_key = ""

    db = SessionLocal()
    try:
        print("=== 1. Re-seeding LGD Geography + Worldwide Registry + Sources ===")
        lgd_res = seed_india_geography(db, include_diff=True)
        print(f"LGD sync: states={lgd_res['states']}, districts={lgd_res['districts']}, renamed={len(lgd_res['renamedDistricts'])}")
        ww_c = seed_worldwide_countries(db)
        print(f"Worldwide countries sync: {ww_c}")
        ensure_default_sources(db)
        ww_s = seed_worldwide_sources(db)
        print(f"Worldwide sources sync: {ww_s}")
        dsm_res = sync_district_source_mappings(db)
        print(f"DistrictSourceMapping sync: {dsm_res}")
    finally:
        db.close()

    print("\n=== 2. Live Audit of New & Existing India Sources ($0 AI) ===")
    in_audit = await audit_and_test_all_india_sources(max_sources=150, only_never_tested=False)
    print(f"India source audit: audited={in_audit['audited']}, counts={in_audit['statusCounts']}")

    db = SessionLocal()
    try:
        dsm_res2 = sync_district_source_mappings(db)
        print(f"Post-audit DistrictSourceMapping refresh: {dsm_res2}")
    finally:
        db.close()

    print("\n=== 3. Controlled Live Worldwide Validation + Real Estate Drafts ($0 AI) ===")
    ww_val = await run_worldwide_validation_cycle(max_sources=80, ingest_drafts=True, max_items_per_source=1)
    print(
        f"Worldwide validation: tested={ww_val['sourcesTested']}, responding={ww_val['sourcesResponding']}, "
        f"failed={ww_val['sourcesFailed']}, relevant={ww_val['relevantItemsFound']}, drafts={ww_val['draftsCreated']}"
    )

    print("\n=== 4. Controlled India National + UT + Priority District Batches ($0 AI) ===")
    r_nat = await run_discovery_cycle(
        run_type="PHASE93_INDIA_NATIONAL",
        district_batch_limit=15,
        use_ai=False,
        include_national_sources=True,
        max_queries_per_district=1,
    )
    print("National + oldest batch:", r_nat)

    for st_name, limit in [
        ("Ladakh", 2),
        ("Lakshadweep", 1),
        ("Dadra and Nagar Haveli and Daman and Diu", 3),
        ("Uttarakhand", 4),
        ("Maharashtra", 4),
        ("Karnataka", 4),
        ("Andhra Pradesh", 4),
        ("Rajasthan", 4),
        ("Madhya Pradesh", 4),
    ]:
        r_st = await run_discovery_cycle(
            run_type=f"PHASE93_STATE_{st_name[:8].upper()}",
            district_batch_limit=limit,
            target_state_name=st_name,
            use_ai=False,
            include_national_sources=False,
            max_queries_per_district=1,
        )
        print(f"State {st_name}: scanned={r_st.get('districtsScanned')}, rel={r_st.get('relevantSelected')}, drafts={r_st.get('draftsGenerated')}")

    print("\n=== 5. Reconciling Exact PostgreSQL Final Counts ===")
    db = SessionLocal()
    try:
        # Backfill discoveryOutcome accurately from existing scanStatus & RawNewsItem
        raw_dist_ids = {
            r[0]
            for r in db.query(RawNewsItem.districtId)
            .filter(RawNewsItem.districtId.isnot(None), RawNewsItem.isRelevant == True)  # noqa: E712
            .distinct()
            .all()
        }
        active_dists = db.query(GeoDistrict).filter(GeoDistrict.isActive == True).all()  # noqa: E712
        for d in active_dists:
            div, conf, status = compute_district_coverage(db, d)
            d.sourceDiversityScore = div
            d.coverageConfidence = conf
            if d.id in raw_dist_ids or d.scanStatus in ("NEWS_FOUND", "COVERED"):
                d.discoveryOutcome = "NEWS_FOUND"
            elif d.lastScannedAt is not None:
                d.discoveryOutcome = "NO_NEWS_FOUND" if d.scanStatus != "FAILED" else "COLLECTION_FAILED"
            elif d.discoveryOutcome not in ("NEWS_FOUND", "NO_NEWS_FOUND", "COLLECTION_FAILED"):
                d.discoveryOutcome = "NOT_SCANNED"
            if d.scanStatus not in ("NEWS_FOUND", "COVERED", "NO_NEWS_FOUND", "FAILED", "RETRY_SCHEDULED"):
                d.scanStatus = status
        db.commit()

        # Reconcile all numbers directly from PostgreSQL
        from sqlalchemy import func
        states_cnt = db.query(func.count(GeoState.id)).filter(GeoState.isActive == True).scalar()  # noqa: E712
        dists_cnt = len(active_dists)
        ver_map = dict(
            db.query(DistrictSourceMapping.districtId, func.count(DistrictSourceMapping.id))
            .filter(DistrictSourceMapping.isVerified == True)  # noqa: E712
            .group_by(DistrictSourceMapping.districtId)
            .all()
        )
        all_map = dict(
            db.query(DistrictSourceMapping.districtId, func.count(DistrictSourceMapping.id))
            .group_by(DistrictSourceMapping.districtId)
            .all()
        )
        vc = [int(ver_map.get(d.id, 0)) for d in active_dists]
        ac = [int(all_map.get(d.id, 0)) for d in active_dists]

        in_health = dict(db.query(SourceHealth.status, func.count(SourceHealth.id)).group_by(SourceHealth.status).all())
        ww_health = dict(db.query(WorldwideNewsSource.healthStatus, func.count(WorldwideNewsSource.id)).group_by(WorldwideNewsSource.healthStatus).all())
        c_status = dict(db.query(GeoCountry.coverageStatus, func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).group_by(GeoCountry.coverageStatus).all())  # noqa: E712
        c_health = dict(db.query(GeoCountry.sourceHealthStatus, func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).group_by(GeoCountry.sourceHealthStatus).all())  # noqa: E712
        c_disc = dict(db.query(GeoCountry.discoveryOutcome, func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).group_by(GeoCountry.discoveryOutcome).all())  # noqa: E712
        d_status = dict(db.query(GeoDistrict.scanStatus, func.count(GeoDistrict.id)).filter(GeoDistrict.isActive == True).group_by(GeoDistrict.scanStatus).all())  # noqa: E712
        d_disc = dict(db.query(GeoDistrict.discoveryOutcome, func.count(GeoDistrict.id)).filter(GeoDistrict.isActive == True).group_by(GeoDistrict.discoveryOutcome).all())  # noqa: E712
        art_status = dict(db.execute(text('SELECT status, count(*) FROM "Article" WHERE "isDeleted" = false GROUP BY status')).fetchall())
        art_countries = dict(db.execute(text('SELECT COALESCE("countryCode", \'UNKNOWN\'), count(*) FROM "Article" WHERE "isDeleted" = false GROUP BY "countryCode"')).fetchall())
        ai_cost = float(db.execute(text('SELECT COALESCE(SUM("estimatedCostUsd"), 0) FROM "AIAnalysis"')).scalar() or 0.0)
        usage_cost = float(db.execute(text('SELECT COALESCE(SUM("estimatedCostUsd"), 0) FROM "AIUsageLog"')).scalar() or 0.0)

        summary = {
            "statesAndUTs": states_cnt,
            "activeDistricts": dists_cnt,
            "totalMappingsAll": sum(ac),
            "totalMappingsVerified": sum(vc),
            "verifiedPerDistrict": {"min": min(vc), "avg": round(sum(vc) / len(vc), 2), "median": round(statistics.median(vc), 2), "max": max(vc)},
            "allPerDistrict": {"min": min(ac), "avg": round(sum(ac) / len(ac), 2), "median": round(statistics.median(ac), 2), "max": max(ac)},
            "indiaSourceTotal": db.query(func.count(NewsSource.id)).scalar(),
            "indiaSourceEnabled": db.query(func.count(NewsSource.id)).filter(NewsSource.isEnabled == True).scalar(),  # noqa: E712
            "indiaSourceHealth": in_health,
            "districtScanStatus": d_status,
            "districtDiscoveryOutcome": d_disc,
            "worldwideCountries": db.query(func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).scalar(),  # noqa: E712
            "worldwideSourcesTotal": db.query(func.count(WorldwideNewsSource.id)).scalar(),
            "worldwideSourcesEnabled": db.query(func.count(WorldwideNewsSource.id)).filter(WorldwideNewsSource.isEnabled == True).scalar(),  # noqa: E712
            "worldwideSourceHealth": ww_health,
            "countryCoverageStatus": c_status,
            "countrySourceHealth": c_health,
            "countryDiscoveryOutcome": c_disc,
            "articleStatuses": art_status,
            "articleTotal": sum(art_status.values()),
            "articleCountries": art_countries,
            "rawItemsTotal": db.query(func.count(RawNewsItem.id)).scalar(),
            "aiAnalysisCostUsd": ai_cost,
            "aiUsageLogCostUsd": usage_cost,
        }
        Path(r"d:\demo2\scratch\phase93_reconciled_stats.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
        print(json.dumps(summary, indent=2))
    finally:
        db.close()


if __name__ == "__main__":
    asyncio.run(main())
