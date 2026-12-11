"""Controlled Phase 9.3 India Poll + Reconciled PostgreSQL Final Snapshot ($0.00 AI Spend)."""

import asyncio
import json
import os
import statistics
import sys
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from sqlalchemy import func, text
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
from app.orchestrator.pipeline_runner import run_discovery_cycle


async def main():
    settings = get_settings()
    settings.openai_enabled = False
    settings.gemini_api_key = ""

    db = SessionLocal()
    try:
        db.execute(text('UPDATE "ScrapeRun" SET status = \'FAILED\' WHERE status = \'RUNNING\''))
        bad = [
            (s.name, s.stateCode, s.health.status if s.health else None, s.health.lastErrorMessage if s.health else None)
            for s in db.query(NewsSource).all()
            if s.isEnabled and (not s.health or s.health.status != "HEALTHY")
        ]
        print("Non-healthy enabled India sources:", bad)
        # Allow immediate poll of newly added & verified India publishers for Phase 9.3 live check
        db.query(NewsSource).filter(NewsSource.isEnabled == True).update({"lastPolledAt": None}, synchronize_session=False)  # noqa: E712
        db.commit()
    finally:
        db.close()

    print("\n=== Controlled Live India Publisher + District Batch ($0 AI) ===")
    r_in = await run_discovery_cycle(
        run_type="PHASE93_INDIA_LIVE",
        district_batch_limit=12,
        use_ai=False,
        include_national_sources=True,
        max_queries_per_district=1,
    )
    print("India live run result:", r_in)

    db = SessionLocal()
    try:
        sync_district_source_mappings(db)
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
        usage_cost = float(db.execute(text('SELECT COALESCE(SUM("estimatedCostUsd"), 0) FROM "AICallLog"')).scalar() or 0.0)
        ww_mapped_countries = db.query(func.count(func.distinct(WorldwideNewsSource.countryId))).filter(WorldwideNewsSource.isEnabled == True, WorldwideNewsSource.countryId.isnot(None)).scalar()  # noqa: E712
        ww_responding_countries = db.query(func.count(GeoCountry.id)).filter(GeoCountry.isActive == True, GeoCountry.sourceHealthStatus == "HEALTHY").scalar()  # noqa: E712

        summary = {
            "statesAndUTs": states_cnt,
            "activeDistricts": dists_cnt,
            "districtsWithVerifiedSources": sum(1 for c in vc if c > 0),
            "districtsScanned": sum(1 for d in active_dists if d.lastScannedAt is not None),
            "districtsNotYetScanned": sum(1 for d in active_dists if d.lastScannedAt is None and d.discoveryOutcome == "NOT_SCANNED"),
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
            "worldwideMappedCountries": ww_mapped_countries,
            "worldwideHealthyCountries": ww_responding_countries,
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
            "aiCallLogCostUsd": usage_cost,
        }
        Path(r"d:\demo2\scratch\phase93_reconciled_stats.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
        print(json.dumps(summary, indent=2))
    finally:
        db.close()


if __name__ == "__main__":
    asyncio.run(main())
