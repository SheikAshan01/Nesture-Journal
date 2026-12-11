"""Final Phase 9.3 Reconciled PostgreSQL Metrics & Live Endpoint Audit."""

import json
import os
import statistics
import sys
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import httpx
from sqlalchemy import func, text
from app.core.config import get_settings
from app.db.models import (
    DistrictSourceMapping,
    GeoCountry,
    GeoDistrict,
    GeoState,
    NewsSource,
    RawNewsItem,
    ScrapeRun,
    SourceHealth,
    WorldwideNewsSource,
)
from app.db.session import SessionLocal
from app.discovery.district_mapping import compute_district_coverage, sync_district_source_mappings


def main():
    db = SessionLocal()
    try:
        # Ensure discoveryOutcome & coverage reflect all persisted RawNewsItem rows (already committed cleanly)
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
        ut_cnt = db.query(func.count(GeoState.id)).filter(GeoState.isActive == True, GeoState.regionType == "UT").scalar()  # noqa: E712
        st_cnt = db.query(func.count(GeoState.id)).filter(GeoState.isActive == True, GeoState.regionType == "STATE").scalar()  # noqa: E712
        dists_cnt = len(active_dists)
        inactive_dists_cnt = db.query(func.count(GeoDistrict.id)).filter(GeoDistrict.isActive == False).scalar()  # noqa: E712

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
        ai_usage_cost = float(db.execute(text('SELECT COALESCE(SUM("estimatedCostUsd"), 0) FROM "AIUsageLog"')).scalar() or 0.0) if db.execute(text("SELECT to_regclass('\"AIUsageLog\"')")).scalar() else 0.0
        ai_call_cost = float(db.execute(text('SELECT COALESCE(SUM("estimatedCostUsd"), 0) FROM "AIRequestLog"')).scalar() or 0.0) if db.execute(text("SELECT to_regclass('\"AIRequestLog\"')")).scalar() else 0.0

        ww_mapped_countries = db.query(func.count(func.distinct(WorldwideNewsSource.countryId))).filter(WorldwideNewsSource.isEnabled == True, WorldwideNewsSource.countryId.isnot(None)).scalar()  # noqa: E712
        ww_all_mapped_countries = db.query(func.count(func.distinct(WorldwideNewsSource.countryId))).filter(WorldwideNewsSource.countryId.isnot(None)).scalar()

        # Special UT coverage verification
        special_uts = {}
        for code in ["IN-LA", "IN-LD", "IN-DN"]:
            st = db.query(GeoState).filter(GeoState.stateCode == code).first()
            if st:
                st_dists = db.query(GeoDistrict).filter(GeoDistrict.stateId == st.id, GeoDistrict.isActive == True).all()  # noqa: E712
                special_uts[code] = {
                    "stateName": st.name,
                    "districts": [
                        {
                            "name": d.name,
                            "lgdCode": d.lgdCode,
                            "scanStatus": d.scanStatus,
                            "discoveryOutcome": d.discoveryOutcome,
                            "verifiedMappings": ver_map.get(d.id, 0),
                            "scopes": sorted(list({m.scope for m in d.source_mappings if m.isVerified})),
                        }
                        for d in st_dists
                    ],
                }

        # State-level geo distribution from AIAnalysis
        state_articles = dict(db.execute(text('SELECT COALESCE("verifiedState", \'UNKNOWN\'), count(*) FROM "AIAnalysis" WHERE "isRealEstate" = true AND "verifiedCountry" = \'India\' GROUP BY "verifiedState" ORDER BY count(*) DESC LIMIT 20')).fetchall())

        # Worldwide countries breakdown
        ww_country_list = [
            {"iso2": c.iso2, "name": c.name, "continent": c.continent, "region": c.region, "health": c.sourceHealthStatus, "discovery": c.discoveryOutcome}
            for c in db.query(GeoCountry).filter(GeoCountry.isActive == True, GeoCountry.sourceHealthStatus != "NEVER_TESTED").order_by(GeoCountry.continent.asc(), GeoCountry.name.asc()).all()  # noqa: E712
        ]

        summary = {
            "statesAndUTs": {"total": states_cnt, "states": st_cnt, "uts": ut_cnt},
            "districts": {
                "active": dists_cnt,
                "inactiveHistorical": inactive_dists_cnt,
                "withVerifiedSources": sum(1 for c in vc if c > 0),
                "scanned": sum(1 for d in active_dists if d.lastScannedAt is not None),
                "notYetScanned": sum(1 for d in active_dists if d.lastScannedAt is None and d.discoveryOutcome == "NOT_SCANNED"),
            },
            "mappings": {
                "totalAll": sum(ac),
                "totalVerified": sum(vc),
                "verifiedPerDistrict": {"min": min(vc), "avg": round(sum(vc) / len(vc), 2), "median": round(statistics.median(vc), 2), "max": max(vc)},
                "allPerDistrict": {"min": min(ac), "avg": round(sum(ac) / len(ac), 2), "median": round(statistics.median(ac), 2), "max": max(ac)},
            },
            "indiaSources": {
                "total": db.query(func.count(NewsSource.id)).scalar(),
                "enabled": db.query(func.count(NewsSource.id)).filter(NewsSource.isEnabled == True).scalar(),  # noqa: E712
                "health": in_health,
            },
            "districtScanStatus": d_status,
            "districtDiscoveryOutcome": d_disc,
            "specialUTs": special_uts,
            "worldwide": {
                "totalCountries": db.query(func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).scalar(),  # noqa: E712
                "countriesWithSourcesEnabled": ww_mapped_countries,
                "countriesWithSourcesAll": ww_all_mapped_countries,
                "sourcesTotal": db.query(func.count(WorldwideNewsSource.id)).scalar(),
                "sourcesEnabled": db.query(func.count(WorldwideNewsSource.id)).filter(WorldwideNewsSource.isEnabled == True).scalar(),  # noqa: E712
                "sourceHealth": ww_health,
                "countryCoverageStatus": c_status,
                "countrySourceHealth": c_health,
                "countryDiscoveryOutcome": c_disc,
                "testedCountriesCount": len(ww_country_list),
            },
            "articles": {
                "total": sum(art_status.values()),
                "statuses": art_status,
                "byCountry": art_countries,
                "topIndiaStates": state_articles,
            },
            "pipeline": {
                "rawItemsTotal": db.query(func.count(RawNewsItem.id)).scalar(),
                "scrapeRunsTotal": db.query(func.count(ScrapeRun.id)).scalar(),
                "aiAnalysisCostUsd": ai_cost,
                "aiUsageCostUsd": ai_usage_cost + ai_call_cost,
            },
        }
        Path(r"d:\demo2\scratch\phase93_reconciled_stats.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
        print(json.dumps(summary, indent=2))
    finally:
        db.close()

    # Probe live FastAPI + Next.js endpoints
    s = get_settings()
    hdr = {"x-api-key": s.ai_engine_api_key}
    for url, h in [
        ("http://127.0.0.1:8000/api/v1/coverage/india", hdr),
        ("http://127.0.0.1:8000/api/v1/coverage/worldwide", hdr),
        ("http://127.0.0.1:8000/api/v1/coverage/source-health", hdr),
        ("http://127.0.0.1:8000/api/v1/monitoring/summary", hdr),
        ("http://127.0.0.1:3000/api/health", {}),
    ]:
        r = httpx.get(url, headers=h, timeout=10.0)
        print(f"ENDPOINT {url} -> {r.status_code}")


if __name__ == "__main__":
    main()
