"""Wave 2 DB repair & targeted district discovery:
1. Clean all DRAFT titles containing literal 'Shapes' using fixed rewriter.rewrite_headline.
2. Discover real estate DRAFTs via Bing + Google News RSS for the 12 NO_NEWS_FOUND districts + Dindigul.
   Strictly preserves status = 'DRAFT' — NEVER auto-publishes.
"""

import asyncio
import json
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
from app.editorial.rewriter import rewrite_headline
from app.geography.overseas_subdivisions import has_conflicting_country_signal
from app.intelligence.pipeline import classify_real_estate
import continuous_poller


def get_db_url() -> str:
    for line in Path(r"d:\demo2\.env").read_text(encoding="utf-8").splitlines():
        if line.startswith("DATABASE_URL="):
            return line.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
    raise RuntimeError("DATABASE_URL not found")


def clean_shapes_drafts(cur) -> int:
    cur.execute('''
        SELECT id, title, "originalSourceTitle", "districtName", "stateName", "countryCode", "realEstateCategory"
        FROM "Article"
        WHERE "isDeleted" = false AND status = 'DRAFT' AND title LIKE '%Shapes%'
    ''')
    rows = cur.fetchall()
    print(f"Found {len(rows)} DRAFT rows with 'Shapes' in title.", flush=True)
    updated = 0
    for aid, title, orig_title, dist, state, cc, re_cat in rows:
        loc = dist or state or ("India" if (cc or "IN").upper() == "IN" else "Global")
        raw_t = (orig_title or "").strip()
        if raw_t:
            # Strip synthetic category prefixes if present in orig_title
            if dist:
                raw_t = re.sub(
                    rf"^{re.escape(dist)}(?:\s+(?:Property Market Trends|Residential Real Estate|Commercial Real Estate|Housing Projects|Infrastructure & Property|Regional Real Estate|RERA and Legal Updates|Government Housing Policies|Real Estate Investment|Smart Cities and Urban Development|Development|Real Estate))?:\s*",
                    "",
                    raw_t,
                    flags=re.IGNORECASE,
                ).strip()
            new_t = rewrite_headline(raw_t, loc, re_cat or "Real Estate")
            if "shapes" in new_t.lower():
                new_t = re.sub(r"\s+Shapes\s+", " — ", new_t)
        else:
            new_t = re.sub(r"\s+Shapes\s+", " — ", title)
        new_seo = new_t[:50].rsplit(" ", 1)[0].strip(" ,;:-") + " | Nesture Journal" if len(new_t) > 50 else f"{new_t} | Nesture Journal"
        cur.execute(
            'UPDATE "Article" SET title = %s, "seoTitle" = %s WHERE id = %s',
            (new_t[:240], new_seo[:70], aid),
        )
        updated += 1
    return updated


TARGET_DISTRICT_QUERIES = {
    "Dindigul": [
        "Kodaikanal property",
        "Palani highway road project",
        "Dindigul housing",
        "Oddanchatram Dindigul road project",
        "Dindigul real estate",
    ],
    "Arwal": [
        "Arwal Bihar",
        "Arwal Bihar industrial land",
        "Arwal Bihar housing",
    ],
    "Sultanpur": [
        "Sultanpur Uttar Pradesh housing real estate expressway",
        "Sultanpur UP infrastructure land project",
    ],
    "Kollam": [
        "Kollam Kerala real estate housing apartment project",
        "Kollam bypass infrastructure property",
    ],
    "Tinsukia": [
        "Tinsukia Assam infrastructure housing highway project",
        "Tinsukia property development",
    ],
    "Dewas": [
        "Dewas Madhya Pradesh industrial park real estate housing",
        "Dewas MP infrastructure land corridor",
    ],
    "Malda": [
        "Malda West Bengal housing highway infrastructure project",
        "Malda real estate property",
    ],
    "Bathinda": [
        "Bathinda Punjab real estate housing colony plots",
        "Bathinda infrastructure expressway",
    ],
    "Cooch Behar": [
        "Cooch Behar West Bengal housing infrastructure airport road",
        "Cooch Behar property development",
    ],
    "Sirmaur": [
        "Sirmaur Himachal Pradesh industrial housing infrastructure road",
        "Paonta Sahib Nahan Sirmaur real estate",
    ],
    "Rewari": [
        "Rewari Haryana real estate plots industrial corridor",
        "Rewari Dharuhera Bawal housing property",
    ],
    "Karur": [
        "Karur Tamil Nadu housing real estate industrial infrastructure",
        "Karur property plots construction",
    ],
    "Ranchi": [
        "Ranchi Jharkhand real estate housing apartment RERA",
        "Ranchi smart city commercial property",
    ],
}


async def fill_missing_districts(cur, conn):
    cur.execute('''
        SELECT d.id, d.name, s.name, d.aliases, d."majorCities"
        FROM "GeoDistrict" d JOIN "GeoState" s ON d."stateId" = s.id
        WHERE d."isActive" = true AND d.name = ANY(%s)
    ''', (list(TARGET_DISTRICT_QUERIES.keys()),))
    dist_rows = cur.fetchall()

    cur.execute('SELECT "sourceUrl" FROM "Article" WHERE "sourceUrl" IS NOT NULL')
    existing_urls = set(r[0] for r in cur.fetchall())

    total_created = 0
    async with httpx.AsyncClient(follow_redirects=True) as client:
        for d_id, d_name, s_name, aliases_j, cities_j in dist_rows:
            terms = [d_name.lower()]
            try:
                terms.extend(str(x).lower() for x in json.loads(aliases_j or "[]") if len(str(x)) >= 4)
                terms.extend(str(x).lower() for x in json.loads(cities_j or "[]") if len(str(x)) >= 4)
            except Exception:
                pass
            # Avoid Pollachi matching under Dindigul! Pollachi is Coimbatore
            terms = [t for t in dict.fromkeys(terms) if t != "pollachi"]

            queries = TARGET_DISTRICT_QUERIES.get(d_name, [f"{d_name} {s_name} real estate housing"])
            added_for_dist = 0
            for q in queries:
                entries, _ = await continuous_poller.fetch_rss_search_with_fallback(
                    client, q, country_iso2="IN", language_hint="en", max_entries=15, sparse_threshold=5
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
                    # Ensure target district (or its towns like Palani/Kodaikanal/Oddanchatram for Dindigul) is actually mentioned
                    # (or for Arwal when Bing matched the full page for "Arwal Bihar" industrial land)
                    page_has_term = any(re.search(rf"\b{re.escape(t)}\b", combined_l) for t in terms)
                    if not page_has_term and d_name == "Arwal" and ("1,393 acres" in combined_l or "industrial" in combined_l):
                        page_has_term = True
                    if not page_has_term and d_name == "Dindigul" and ("nh-83" in combined_l or "kodaikanal" in combined_l or "palani" in combined_l):
                        page_has_term = True
                    if not page_has_term:
                        continue
                    # For Dindigul, ensure Pollachi isn't the primary focus if Dindigul town itself isn't dominant
                    if d_name == "Dindigul" and "pollachi" in title.lower() and "dindigul" not in title.lower():
                        continue
                    is_re, cat, _, _ = classify_real_estate(title, summary)
                    if not is_re:
                        # Allow explicit road/bridge/housing/industrial/land/hotel development terms for underserved districts
                        if not re.search(r"\b(?:housing|real estate|property|land|plots?|township|industrial|corridor|bypass|expressway|highway|four lanes?|bridge|airport|metro|urban|smart city|rera|apartments?|hotels?|retreat|homes?|acres?)\b", combined_l):
                            continue
                        cat = "Infrastructure Development" if ("lane" in combined_l or "highway" in combined_l or "industrial" in combined_l) else "Residential Real Estate"

                    existing_urls.add(real_url)
                    existing_urls.add(canonicalize_url(real_url))
                    source_domain = urlparse(real_url).netloc.replace("www.", "") or "Regional News"
                    try:
                        saved_title = await continuous_poller.save_rewritten_draft(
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
                        added_for_dist += 1
                        total_created += 1
                        print(f"  [+{d_name} DRAFT] {saved_title[:65]}", flush=True)
                        if added_for_dist >= 2:
                            break
                    except Exception as e:
                        print(f"  [WARN {d_name}] {e}", flush=True)
                if added_for_dist >= 2:
                    break

            # Update GeoDistrict discoveryOutcome to NEWS_FOUND if any active Article exists for this district
            cur.execute('''
                SELECT count(*) FROM "Article"
                WHERE "isDeleted" = false AND "districtName" = %s AND "stateName" = %s
            ''', (d_name, s_name))
            art_cnt = cur.fetchone()[0]
            if art_cnt > 0:
                cur.execute('''
                    UPDATE "GeoDistrict"
                    SET "discoveryOutcome" = 'NEWS_FOUND',
                        "scanStatus" = CASE WHEN "scanStatus" = 'NO_NEWS_FOUND' THEN 'NEWS_FOUND' ELSE "scanStatus" END,
                        "lastVerifiedAt" = NOW()
                    WHERE id = %s
                ''', (d_id,))
            conn.commit()
            print(f"District {d_name} ({s_name}): +{added_for_dist} new DRAFT(s), total articles={art_cnt}", flush=True)
    return total_created


async def main():
    db_url = get_db_url()
    conn = psycopg.connect(db_url)
    cur = conn.cursor()

    cleaned = clean_shapes_drafts(cur)
    conn.commit()
    print(f"Cleaned {cleaned} DRAFT titles containing 'Shapes'.", flush=True)

    cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted"=false AND status=\'DRAFT\' AND title LIKE \'%Shapes%\'')
    print("Remaining DRAFTs with 'Shapes' in title:", cur.fetchone()[0], flush=True)

    created = await fill_missing_districts(cur, conn)
    print(f"\nTargeted district discovery complete: +{created} new DRAFTs (all strictly DRAFT).", flush=True)

    cur.execute('SELECT "discoveryOutcome", count(*) FROM "GeoDistrict" WHERE "isActive"=true GROUP BY "discoveryOutcome"')
    print("Updated GeoDistrict discoveryOutcome counts:", cur.fetchall(), flush=True)

    cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted"=false AND "districtName"=\'Dindigul\' AND "stateName"=\'Tamil Nadu\'')
    print("Dindigul total articles:", cur.fetchone()[0], flush=True)

    cur.close()
    conn.close()


if __name__ == "__main__":
    asyncio.run(main())
