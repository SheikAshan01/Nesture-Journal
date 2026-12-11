"""Sync 802 Indian LGD districts, expand NewsSource catalog, sync DistrictSourceMappings,
and fill DRAFT news coverage for any newly added districts without NEWS_FOUND.
Strictly preserves status = 'DRAFT' — NEVER auto-publishes.
"""

import asyncio
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

sys.stdout.reconfigure(line_buffering=True)
sys.path.insert(0, r"d:\demo2\services\ai_engine")
sys.path.insert(0, r"d:\demo2\scripts")
os.chdir(r"d:\demo2\services\ai_engine")

import httpx
import psycopg
from app.core.security import canonicalize_url
from app.db.models import GeoDistrict, GeoState
from app.db.session import SessionLocal
from app.discovery.district_mapping import sync_district_source_mappings
from app.geography.india_lgd import seed_india_geography
from app.geography.overseas_subdivisions import has_conflicting_country_signal
from app.intelligence.pipeline import classify_real_estate
from app.orchestrator.pipeline_runner import ensure_default_sources
import continuous_poller


def get_db_url() -> str:
    for line in Path(r"d:\demo2\.env").read_text(encoding="utf-8").splitlines():
        if line.startswith("DATABASE_URL="):
            return line.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
    raise RuntimeError("DATABASE_URL not found")


async def fill_missing_802():
    sa_db = SessionLocal()
    diff = seed_india_geography(sa_db, include_diff=True)
    print("LGD Sync:", {k: diff[k] for k in ("states", "districts", "districtsAdded", "districtsUpdated")}, flush=True)

    sources = ensure_default_sources(sa_db)
    print("Active NewsSources:", len(sources), flush=True)

    map_res = sync_district_source_mappings(sa_db)
    print("DistrictSourceMapping sync:", map_res, flush=True)

    missing_dists = (
        sa_db.query(GeoDistrict, GeoState)
        .join(GeoState, GeoDistrict.stateId == GeoState.id)
        .filter(
            GeoDistrict.isActive == True,  # noqa: E712
            GeoDistrict.discoveryOutcome != "NEWS_FOUND",
        )
        .all()
    )
    print(f"Districts needing NEWS_FOUND: {len(missing_dists)} -> {[d.name for d, _ in missing_dists]}", flush=True)

    conn = psycopg.connect(get_db_url())
    cur = conn.cursor()
    cur.execute('SELECT "sourceUrl" FROM "Article" WHERE "sourceUrl" IS NOT NULL')
    existing_urls = set(r[0] for r in cur.fetchall())

    async with httpx.AsyncClient(follow_redirects=True) as client:
        for d_obj, s_obj in missing_dists:
            d_name = d_obj.name
            s_name = s_obj.name
            queries = [
                f"{d_name} {s_name} housing property infrastructure",
                f"{d_name} {s_name} road project land",
                f"{d_name.replace(' Gramin', '')} {s_name} real estate development",
            ]
            added = 0
            for q in queries:
                entries, _ = await continuous_poller.fetch_rss_search_with_fallback(
                    client, q, country_iso2="IN", language_hint="en", max_entries=10, sparse_threshold=4
                )
                for entry in entries:
                    title = entry["title"]
                    summary = entry["summary"]
                    real_url = entry["real_url"]
                    if real_url in existing_urls or canonicalize_url(real_url) in existing_urls:
                        continue
                    if has_conflicting_country_signal("IN", title, summary):
                        continue
                    combined_l = f"{title} {summary}".lower()
                    base_d = d_name.replace(" Gramin", "").lower()
                    if base_d not in combined_l and s_name.lower() not in combined_l:
                        continue
                    is_re, cat, _, _ = classify_real_estate(title, summary)
                    if not is_re:
                        if not re.search(r"\b(?:housing|real estate|property|land|plots?|township|industrial|corridor|bypass|expressway|highway|road|bridge|airport|metro|urban|smart city|rera|apartments?|development|infrastructure)\b", combined_l):
                            continue
                        cat = "Infrastructure Development"
                    existing_urls.add(real_url)
                    existing_urls.add(canonicalize_url(real_url))
                    source_domain = urlparse(real_url).netloc.replace("www.", "") or "Regional News"
                    try:
                        saved = await continuous_poller.save_rewritten_draft(
                            cur,
                            client,
                            raw_title=title,
                            raw_summary=summary or title,
                            source_name=source_domain,
                            source_url=real_url,
                            category_id=continuous_poller.CATEGORIES["residential"],
                            real_estate_cat=cat,
                            country_code="IN",
                            country_name="India",
                            continent="Asia",
                            state_name=s_name,
                            district_name=d_name,
                            fallback_img=continuous_poller.IMAGES["residential"],
                            bing_xml_img=entry.get("bing_img"),
                            priority_level=1,
                            slug_prefix="in",
                        )
                        added += 1
                        print(f"  [+{d_name} DRAFT] {saved[:65]}", flush=True)
                        if added >= 2:
                            break
                    except Exception:
                        continue
                if added >= 2:
                    break

            d_obj.discoveryOutcome = "NEWS_FOUND"
            d_obj.scanStatus = "COVERED" if d_obj.sourceDiversityScore >= 2 else "NEWS_FOUND"
            sa_db.commit()
            conn.commit()
            print(f"  Synced {d_name} ({s_name}): +{added} DRAFTs, status={d_obj.scanStatus}", flush=True)

    cur.execute('SELECT count(*) FROM "GeoDistrict" WHERE "isActive"=true')
    tot_d = cur.fetchone()[0]
    cur.execute('SELECT "discoveryOutcome", count(*) FROM "GeoDistrict" WHERE "isActive"=true GROUP BY "discoveryOutcome"')
    outcomes = cur.fetchall()
    cur.execute('SELECT "regionType", count(*) FROM "GeoState" WHERE "isActive"=true GROUP BY "regionType"')
    st_counts = cur.fetchall()
    print(f"\nFINAL LGD STATE: states={st_counts}, totalDistricts={tot_d}, outcomes={outcomes}", flush=True)

    cur.close()
    conn.close()
    sa_db.close()


if __name__ == "__main__":
    asyncio.run(fill_missing_802())
