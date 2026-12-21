import asyncio
import os
import re
import sys
import uuid
import xml.etree.ElementTree as ET
from urllib.parse import quote_plus

import httpx
import psycopg

sys.path.insert(0, "d:/demo2/services/ai_engine")
from app.discovery.real_publisher_discovery import (
    canonical_host,
    classify_source_geo,
    is_clean_publisher_host,
)

LOCAL_URL = "postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal"
CLOUD_URL = os.environ["CLOUD_DATABASE_URL"]
TARGET_CLOUD_TOTAL = 12300

EXTRA_TOPICS = [
    "housing scheme municipal",
    "RERA property builder",
    "metro rail corridor station",
    "airport city township",
    "industrial park SEZ logistics",
    "green building solar real estate",
    "coworking commercial leasing",
    "luxury residential villa apartment",
    "mortgage home loan interest rate",
    "construction materials cement steel",
    "port maritime infrastructure",
    "highway bridge expressway tender",
    "urban transit bus metro",
    "water supply smart grid city",
    "data center real estate",
    "hospitality hotel resort development",
    "student housing senior living",
    "warehousing cold storage logistics",
]

EDITIONS = [
    ("India", "en-IN", "IN", "IN:en"),
    ("India", "hi", "IN", "IN:hi"),
    ("India", "ta", "IN", "IN:ta"),
    ("India", "te", "IN", "IN:te"),
    ("India", "mr", "IN", "IN:mr"),
    ("India", "bn", "IN", "IN:bn"),
    ("United States", "en-US", "US", "US:en"),
    ("United Kingdom", "en-GB", "GB", "GB:en"),
    ("United Arab Emirates", "en-AE", "AE", "AE:en"),
    ("Singapore", "en-SG", "SG", "SG:en"),
    ("Australia", "en-AU", "AU", "AU:en"),
    ("Canada", "en-CA", "CA", "CA:en"),
    ("Germany", "de", "DE", "DE:de"),
    ("France", "fr", "FR", "FR:fr"),
    ("Spain", "es", "ES", "ES:es"),
    ("Italy", "it", "IT", "IT:it"),
    ("Brazil", "pt-BR", "BR", "BR:pt-419"),
    ("Japan", "ja", "JP", "JP:ja"),
    ("South Korea", "ko", "KR", "KR:ko"),
    ("Indonesia", "id", "ID", "ID:id"),
    ("Malaysia", "en-MY", "MY", "MY:en"),
    ("Philippines", "en-PH", "PH", "PH:en"),
    ("Thailand", "th", "TH", "TH:th"),
    ("Vietnam", "vi", "VN", "VN:vi"),
    ("Turkey", "tr", "TR", "TR:tr"),
    ("Poland", "pl", "PL", "PL:pl"),
    ("Mexico", "es-419", "MX", "MX:es-419"),
    ("South Africa", "en-ZA", "ZA", "ZA:en"),
    ("Nigeria", "en-NG", "NG", "NG:en"),
    ("Kenya", "en-KE", "KE", "KE:en"),
    ("Egypt", "ar", "EG", "EG:ar"),
    ("Saudi Arabia", "ar", "SA", "SA:ar"),
    ("Sri Lanka", "en-LK", "LK", "LK:en"),
    ("Bangladesh", "bn", "BD", "BD:bn"),
    ("Pakistan", "en-PK", "PK", "PK:en"),
]


async def fetch_rss_publishers(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    rss_url: str,
    hc: str | None,
    hs: str | None,
    hd: str | None,
) -> list[tuple[str, str, str | None, str | None, str | None]]:
    async with sem:
        try:
            resp = await client.get(rss_url, timeout=9.0)
            if resp.status_code != 200 or not resp.text:
                return []
            root = ET.fromstring(resp.text)
            found = []
            for item in root.findall(".//item"):
                src = item.find("source")
                if src is None:
                    continue
                src_url = (src.attrib.get("url") or "").strip()
                src_name = (src.text or "").strip()
                if not src_url or not src_name:
                    continue
                host = canonical_host(src_url)
                if not is_clean_publisher_host(host):
                    continue
                found.append((host, src_name, hc, hs, hd))
            return found
        except Exception:
            return []


async def main():
    with psycopg.connect(CLOUD_URL) as cconn, psycopg.connect(LOCAL_URL) as lconn:
        with cconn.cursor() as ccur, lconn.cursor() as lcur:
            # Remove any non-https / bing / google bad URLs
            for cur, conn in ((ccur, cconn), (lcur, lconn)):
                cur.execute(
                    """
                    DELETE FROM "ContentSource"
                    WHERE url ILIKE '%news.google.com%' OR url ILIKE '%bing.com%'
                       OR url ~* '\\.(xml|rss)(\\?|$)' OR url NOT LIKE 'https://%'
                    """
                )
                conn.commit()

            ccur.execute('SELECT id, name, url, "countryName", "stateName", "districtName" FROM "ContentSource"')
            cloud_rows = ccur.fetchall()
            lcur.execute('SELECT id, name, url FROM "ContentSource"')
            local_rows = lcur.fetchall()

            existing_hosts: set[str] = set()
            existing_names: set[str] = set()
            existing_india_districts: set[str] = set()
            for _, nm, url, cn, sn, dn in cloud_rows:
                h = canonical_host(url)
                if h:
                    existing_hosts.add(h)
                if nm:
                    existing_names.add(nm.strip().lower())
                if cn == "India" and dn:
                    existing_india_districts.add(dn.strip().lower())
            for _, nm, url in local_rows:
                h = canonical_host(url)
                if h:
                    existing_hosts.add(h)
                if nm:
                    existing_names.add(nm.strip().lower())

            cloud_total = len(cloud_rows)
            print(f"PASS2 START CLOUD={cloud_total} INDIA_DISTRICTS={len(existing_india_districts)}", flush=True)

            ccur.execute(
                '''
                SELECT gd.name, gs.name
                FROM "GeoDistrict" gd
                JOIN "GeoState" gs ON gd."stateId" = gs.id
                ORDER BY gs.name, gd.name
                '''
            )
            all_india_districts = ccur.fetchall()
            missing_districts = [
                (d, s) for (d, s) in all_india_districts if d.strip().lower() not in existing_india_districts
            ]

    tasks_meta: list[tuple[str, str | None, str | None, str | None]] = []

    # 1. Missing India districts with Hindi + English broad queries
    for d, s in missing_districts:
        for q, hl, ceid in (
            (f"{d} district news", "en-IN", "IN:en"),
            (f"{d} {s}", "hi", "IN:hi"),
            (f"{d} collector municipal", "en-IN", "IN:en"),
        ):
            rss = f"https://news.google.com/rss/search?q={quote_plus(q)}&hl={hl}&gl=IN&ceid={ceid}"
            tasks_meta.append((rss, "India", s, d))

    # 2. Global + India editions across 18 extra topics
    for cn, hl, gl, ceid in EDITIONS:
        for t in EXTRA_TOPICS:
            q = f"{cn} {t}" if cn != "India" else t
            rss = f"https://news.google.com/rss/search?q={quote_plus(q)}&hl={hl}&gl={gl}&ceid={ceid}"
            tasks_meta.append((rss, cn, None, None))

    sem = asyncio.Semaphore(40)
    headers = {"User-Agent": "NestureJournalBot/1.0 (+https://nesture-journalvercelapp.vercel.app)"}
    new_rows: list[tuple] = []

    async with httpx.AsyncClient(headers=headers, follow_redirects=True) as client:
        chunk_size = 90
        for i in range(0, len(tasks_meta), chunk_size):
            chunk = tasks_meta[i : i + chunk_size]
            results = await asyncio.gather(
                *[fetch_rss_publishers(client, sem, u, hc, hs, hd) for (u, hc, hs, hd) in chunk]
            )
            for res in results:
                for host, raw_name, hc, hs, hd in res:
                    if host in existing_hosts:
                        continue
                    clean_name = re.sub(r"\s+", " ", raw_name).strip()[:120]
                    if not clean_name or clean_name.lower().startswith("http"):
                        clean_name = host
                    candidate_name = clean_name
                    if candidate_name.lower() in existing_names:
                        candidate_name = f"{clean_name} ({host})"[:140]
                    if candidate_name.lower() in existing_names:
                        continue

                    cn, sn, dn = classify_source_geo(candidate_name, f"https://{host}", "", all_india_districts)
                    if hc == "India" and cn in ("Global / International", None):
                        cn = "India"
                    if cn == "India":
                        if not sn and hs:
                            sn = hs
                        if not dn and hd:
                            dn = hd
                    elif hc and cn == "Global / International":
                        cn = hc
                        if not sn and hs:
                            sn = hs
                        if not dn and hd:
                            dn = hd

                    existing_hosts.add(host)
                    existing_names.add(candidate_name.lower())
                    if cn == "India" and dn:
                        existing_india_districts.add(dn.strip().lower())

                    src_id = f"src_{uuid.uuid4().hex[:18]}"
                    cat = "India Regional • Verified Publisher" if cn == "India" else f"{cn} • Verified Publisher"
                    desc = f"Verified real estate & infrastructure news publisher ({host})."
                    new_rows.append((src_id, candidate_name, f"https://{host}", cat, desc, cn, sn, dn))

            print(
                f"Pass2 Batch {i // chunk_size + 1}/{(len(tasks_meta) + chunk_size - 1) // chunk_size}: "
                f"new={len(new_rows)}, est_cloud={cloud_total + len(new_rows)}, india_districts={len(existing_india_districts)}",
                flush=True,
            )
            if cloud_total + len(new_rows) >= TARGET_CLOUD_TOTAL and i > len(missing_districts) * 3:
                break

    print(f"INSERTING {len(new_rows)} new unique real sources into LOCAL + CLOUD...", flush=True)
    if new_rows:
        with psycopg.connect(CLOUD_URL) as cconn, psycopg.connect(LOCAL_URL) as lconn:
            with cconn.cursor() as ccur, lconn.cursor() as lcur:
                sql = '''
                    INSERT INTO "ContentSource"
                        (id, name, url, category, description, "countryName", "stateName", "districtName", "isEnabled", "articleCount", "createdAt", "updatedAt")
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, true, 0, NOW(), NOW())
                    ON CONFLICT (id) DO NOTHING
                '''
                for idx in range(0, len(new_rows), 500):
                    batch = new_rows[idx : idx + 500]
                    ccur.executemany(sql, batch)
                    lcur.executemany(sql, batch)
                cconn.commit()
                lconn.commit()

    with psycopg.connect(CLOUD_URL) as cconn:
        with cconn.cursor() as ccur:
            ccur.execute('SELECT count(*) FROM "ContentSource"')
            total = ccur.fetchone()[0]
            ccur.execute(
                """
                SELECT count(DISTINCT lower(regexp_replace(regexp_replace(url, '^https?://(www\\.)?', ''), '/.*$', '')))
                FROM "ContentSource"
                """
            )
            distinct_hosts = ccur.fetchone()[0]
            ccur.execute('SELECT count(DISTINCT lower(name)) FROM "ContentSource"')
            distinct_names = ccur.fetchone()[0]
            ccur.execute(
                """
                SELECT count(*) FROM "ContentSource"
                WHERE url ILIKE '%news.google.com%' OR url ILIKE '%bing.com%'
                   OR url ~* '\\.(xml|rss)(\\?|$)' OR url NOT LIKE 'https://%'
                """
            )
            bad_urls = ccur.fetchone()[0]
            ccur.execute('SELECT count(DISTINCT "countryName"), count(DISTINCT "stateName"), count(DISTINCT "districtName") FROM "ContentSource"')
            countries, states, districts = ccur.fetchone()
            ccur.execute('SELECT count(DISTINCT "stateName"), count(DISTINCT "districtName") FROM "ContentSource" WHERE "countryName" = \'India\'')
            in_states, in_districts = ccur.fetchone()
            print(
                "FINAL PASS2 CLOUD VERIFICATION:",
                {
                    "total": total,
                    "distinct_hosts": distinct_hosts,
                    "distinct_names": distinct_names,
                    "bad_urls": bad_urls,
                    "countries": countries,
                    "states": states,
                    "districts": districts,
                    "india_states": in_states,
                    "india_districts": in_districts,
                },
            )


if __name__ == "__main__":
    asyncio.run(main())
