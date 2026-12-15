import os
import sys
from pathlib import Path

sys.stdout.reconfigure(line_buffering=True)
sys.path.insert(0, r"d:\demo2\services\ai_engine")
os.chdir(r"d:\demo2\services\ai_engine")

from sqlalchemy import text
from app.db.session import SessionLocal
from app.discovery.district_mapping import ensure_default_sources_and_mappings


def main():
    db = SessionLocal()
    res = ensure_default_sources_and_mappings(db)
    print("ensure_default_sources_and_mappings:", res, flush=True)

    tot_ns = db.execute(text('SELECT count(*) FROM "NewsSource" WHERE "isEnabled" = true')).scalar()
    by_type = db.execute(text('SELECT "sourceType", count(*) FROM "NewsSource" WHERE "isEnabled" = true GROUP BY "sourceType"')).fetchall()
    tot_d = db.execute(text('SELECT count(*) FROM "GeoDistrict" WHERE "isActive" = true')).scalar()
    cov_d = db.execute(text('SELECT count(*) FROM "GeoDistrict" WHERE "isActive" = true AND "scanStatus" IN (\'COVERED\', \'NEWS_FOUND\')')).scalar()
    nf_d = db.execute(text('SELECT count(*) FROM "GeoDistrict" WHERE "isActive" = true AND "discoveryOutcome" = \'NEWS_FOUND\'')).scalar()
    ai_cost = db.execute(text('SELECT COALESCE(SUM("estimatedCostUsd"), 0) FROM "AIAnalysis"')).scalar()
    shapes_cnt = db.execute(text('SELECT count(*) FROM "Article" WHERE "isDeleted" = false AND status = \'DRAFT\' AND title LIKE \'%Shapes%\'')).scalar()
    draft_cnt = db.execute(text('SELECT count(*) FROM "Article" WHERE "isDeleted" = false AND status = \'DRAFT\'')).scalar()
    pub_cnt = db.execute(text('SELECT count(*) FROM "Article" WHERE "isDeleted" = false AND status = \'PUBLISHED\'')).scalar()

    print(f"Active NewsSources: {tot_ns} (byType={by_type})", flush=True)
    print(f"Districts: {cov_d}/{tot_d} COVERED/NEWS_FOUND | discoveryOutcome=NEWS_FOUND: {nf_d}/{tot_d}", flush=True)
    print(f"Articles: DRAFT={draft_cnt}, PUBLISHED={pub_cnt}, Shapes in DRAFT={shapes_cnt}, AI Cost=${ai_cost:.2f}", flush=True)
    db.close()


if __name__ == "__main__":
    main()
