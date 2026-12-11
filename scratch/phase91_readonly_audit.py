import json
import os
import sys
from pathlib import Path
from urllib.parse import urlparse

os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from sqlalchemy import func, text
from app.db.session import SessionLocal
from app.db.models import (
    DistrictSourceMapping,
    EditorialGeneration,
    GeoCountry,
    GeoDistrict,
    GeoImportLog,
    GeoState,
    NewsSource,
    RawNewsItem,
    ScrapeRun,
    SourceHealth,
    WorldwideNewsSource,
)

def main():
    db = SessionLocal()
    try:
        out = {}

        # A. India Source Health
        india_sources = db.query(NewsSource).outerjoin(SourceHealth, SourceHealth.sourceId == NewsSource.id).all()
        health_dist = {}
        missing_health = []
        never_fetched_india = []
        fetched_india = []
        for s in india_sources:
            st = s.health.status if s.health else "NO_HEALTH_ROW"
            health_dist[st] = health_dist.get(st, 0) + 1
            if not s.health:
                missing_health.append(s.name)
            elif (s.health.totalFetched or 0) == 0 and s.health.lastSuccessAt is None:
                never_fetched_india.append({"name": s.name, "lang": s.language, "stateCode": s.stateCode, "status": st})
            else:
                fetched_india.append({"name": s.name, "totalFetched": s.health.totalFetched, "lastSuccessAt": str(s.health.lastSuccessAt)})

        out["A_india_sources"] = {
            "total": len(india_sources),
            "enabled": sum(1 for s in india_sources if s.isEnabled),
            "health_status_counts": health_dist,
            "missing_health_rows": len(missing_health),
            "never_fetched_count": len(never_fetched_india),
            "fetched_count": len(fetched_india),
            "never_fetched_sample": never_fetched_india[:30],
        }

        # B & C. Worldwide Source Health & Inventory
        ww_sources = db.query(WorldwideNewsSource).order_by(WorldwideNewsSource.createdAt.asc()).all()
        out["BC_worldwide_sources"] = {
            "total": len(ww_sources),
            "enabled": sum(1 for w in ww_sources if w.isEnabled),
            "robots_blocked": sum(1 for w in ww_sources if not w.robotsAllowed),
            "lastSuccessAt_populated": sum(1 for w in ww_sources if w.lastSuccessAt is not None),
            "lastPolledAt_populated": sum(1 for w in ww_sources if w.lastPolledAt is not None),
            "consecutiveFailures_gt_0": sum(1 for w in ww_sources if (w.consecutiveFailures or 0) > 0),
            "rows": [
                {
                    "name": w.name,
                    "continent": w.continent,
                    "isEnabled": w.isEnabled,
                    "robotsAllowed": w.robotsAllowed,
                    "lastHttpStatus": w.lastHttpStatus,
                    "feedItemCount": w.feedItemCount,
                    "lastSuccessAt": str(w.lastSuccessAt) if w.lastSuccessAt else None,
                    "lastFailureAt": str(w.lastFailureAt) if w.lastFailureAt else None,
                    "consecutiveFailures": w.consecutiveFailures,
                    "createdAt": str(w.createdAt),
                }
                for w in ww_sources
            ],
        }

        # D. Collection Reconciliation
        runs = db.query(ScrapeRun).order_by(ScrapeRun.startedAt.asc()).all()
        raw_total = db.query(RawNewsItem).count()
        raw_by_status = dict(db.query(RawNewsItem.status, func.count(RawNewsItem.id)).group_by(RawNewsItem.status).all())
        raw_dup_true = db.query(RawNewsItem).filter(RawNewsItem.isDuplicate == True).count()  # noqa: E712
        raw_rel_true = db.query(RawNewsItem).filter(RawNewsItem.isRelevant == True).count()  # noqa: E712
        ed_total = db.query(EditorialGeneration).count()
        ed_by_status = dict(db.query(EditorialGeneration.status, func.count(EditorialGeneration.id)).group_by(EditorialGeneration.status).all())
        ed_by_ver = dict(db.query(EditorialGeneration.verificationStatus, func.count(EditorialGeneration.id)).group_by(EditorialGeneration.verificationStatus).all())

        # Check duplicate contentHashes / canonicalUrls in RawNewsItem
        dup_canon = db.execute(text('SELECT count(*) FROM (SELECT "canonicalUrl" FROM "RawNewsItem" WHERE "canonicalUrl" IS NOT NULL GROUP BY "canonicalUrl" HAVING count(*) > 1) t')).scalar()
        dup_hash = db.execute(text('SELECT count(*) FROM (SELECT "contentHash" FROM "RawNewsItem" WHERE "contentHash" IS NOT NULL GROUP BY "contentHash" HAVING count(*) > 1) t')).scalar()

        out["D_collection_reconciliation"] = {
            "scrape_runs_count": len(runs),
            "scrape_runs_sums": {
                "newsDiscovered": sum(r.newsDiscovered for r in runs),
                "relevantSelected": sum(r.relevantSelected for r in runs),
                "duplicatesDetected": sum(r.duplicatesDetected for r in runs),
                "draftsGenerated": sum(r.draftsGenerated for r in runs),
                "verificationRequired": sum(r.verificationRequired for r in runs),
                "translationsDone": sum(r.translationsDone for r in runs),
            },
            "raw_news_item": {
                "total": raw_total,
                "isRelevant_true": raw_rel_true,
                "isDuplicate_true": raw_dup_true,
                "by_status": raw_by_status,
                "duplicate_canonical_url_groups": dup_canon,
                "duplicate_content_hash_groups": dup_hash,
            },
            "editorial_generation": {
                "total": ed_total,
                "by_status": ed_by_status,
                "by_verificationStatus": ed_by_ver,
            },
            "runs": [
                {
                    "id": r.id,
                    "runType": r.runType,
                    "status": r.status,
                    "discovered": r.newsDiscovered,
                    "relevant": r.relevantSelected,
                    "duplicates": r.duplicatesDetected,
                    "drafts": r.draftsGenerated,
                    "verReq": r.verificationRequired,
                }
                for r in runs
            ],
        }

        # E. Article Geographic Audit (508 articles)
        art_rows = db.execute(text(
            'SELECT id, title, status, "sourceName", "sourceUrl", "stateName", "districtName", "countryCode", continent, "priorityLevel" FROM "Article" ORDER BY id ASC'
        )).fetchall()
        art_status = {}
        art_cc = {}
        art_cont = {}
        no_state_or_dist = []
        suspicious_intl = []
        known_intl_domains = {
            "housingwire.com": "US",
            "bisnow.com": "US",
            "cnbc.com": "US",
            "propertywire.com": "GB",
            "ft.com": "GB",
            "bbc.co.uk": "GB",
            "bbc.com": "GB",
            "thenationalnews.com": "AE",
            "gulfnews.com": "AE",
            "khaleejtimes.com": "AE",
            "arabianbusiness.com": "AE",
            "scmp.com": "HK",
            "edgeprop.sg": "SG",
            "straitstimes.com": "SG",
            "domain.com.au": "AU",
            "reuters.com": "GL",
            "bloomberg.com": "GL",
            "globalpropertyguide.com": "GL",
            "worldpropertyjournal.com": "GL",
            "mansionglobal.com": "GL",
            "therealdeal.com": "US",
            "inman.com": "US",
            "bisnow": "US",
            "nar.realtor": "US",
            "dw.com": "DE",
        }
        for r in art_rows:
            aid, title, st, sname, surl, state_n, dist_n, cc, cont, prio = r
            art_status[st] = art_status.get(st, 0) + 1
            art_cc[str(cc)] = art_cc.get(str(cc), 0) + 1
            art_cont[str(cont)] = art_cont.get(str(cont), 0) + 1
            host = urlparse(surl or "").netloc.lower()
            matched_dom = next((v for k, v in known_intl_domains.items() if k in host), None)
            if matched_dom or (not state_n and not dist_n and any(w in (title or "").lower() for w in ["dubai", "uae", "london", "uk ", "u.s.", "us housing", "manhattan", "singapore", "hong kong", "australia", "sydney", "toronto", "europe"])):
                suspicious_intl.append({
                    "id": aid,
                    "status": st,
                    "title": (title or "")[:90],
                    "sourceName": sname,
                    "host": host,
                    "stateName": state_n,
                    "districtName": dist_n,
                    "countryCode": cc,
                    "matched_intl_domain": matched_dom,
                })
            elif not state_n and not dist_n:
                no_state_or_dist.append({"id": aid, "status": st, "title": (title or "")[:70], "sourceName": sname, "host": host})

        out["E_articles_audit"] = {
            "total": len(art_rows),
            "by_status": art_status,
            "by_countryCode": art_cc,
            "by_continent": art_cont,
            "no_state_and_no_district_count": len(no_state_or_dist),
            "suspicious_international_count": len(suspicious_intl),
            "suspicious_international": suspicious_intl[:50],
            "no_state_sample": no_state_or_dist[:25],
        }

        # F. Country Hierarchy Audit
        countries = db.query(GeoCountry).all()
        cont_counts = {}
        for c in countries:
            cont_counts[c.continent] = cont_counts.get(c.continent, 0) + 1
        out["F_country_hierarchy"] = {
            "total_countries": len(countries),
            "by_continent": cont_counts,
            "middle_east_as_continent": [c.name for c in countries if c.continent == "Middle East"],
        }

        # Coverage & Districts summary
        dist_statuses = dict(db.query(GeoDistrict.scanStatus, func.count(GeoDistrict.id)).filter(GeoDistrict.isActive == True).group_by(GeoDistrict.scanStatus).all())  # noqa: E712
        out["districts_summary"] = {
            "active_districts": db.query(GeoDistrict).filter(GeoDistrict.isActive == True).count(),  # noqa: E712
            "total_districts": db.query(GeoDistrict).count(),
            "by_scanStatus": dist_statuses,
        }

        print(json.dumps(out, indent=2, default=str))
    finally:
        db.close()

if __name__ == "__main__":
    main()
