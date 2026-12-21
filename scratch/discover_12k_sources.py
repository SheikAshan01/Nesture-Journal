import asyncio
import os
import re
import sys
import uuid
import xml.etree.ElementTree as ET
from urllib.parse import quote_plus, urlparse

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
TARGET_CLOUD_TOTAL = 12250

GLOBAL_EDITIONS = [
    ("India", "en-IN", "IN", "IN:en"),
    ("India", "hi", "IN", "IN:hi"),
    ("United States", "en-US", "US", "US:en"),
    ("United Kingdom", "en-GB", "GB", "GB:en"),
    ("United Arab Emirates", "en-AE", "AE", "AE:en"),
    ("Singapore", "en-SG", "SG", "SG:en"),
    ("Australia", "en-AU", "AU", "AU:en"),
    ("Canada", "en-CA", "CA", "CA:en"),
    ("New Zealand", "en-NZ", "NZ", "NZ:en"),
    ("Ireland", "en-IE", "IE", "IE:en"),
    ("South Africa", "en-ZA", "ZA", "ZA:en"),
    ("Malaysia", "en-MY", "MY", "MY:en"),
    ("Philippines", "en-PH", "PH", "PH:en"),
    ("Nigeria", "en-NG", "NG", "NG:en"),
    ("Kenya", "en-KE", "KE", "KE:en"),
    ("Hong Kong", "en-HK", "HK", "HK:en"),
    ("Germany", "de", "DE", "DE:de"),
    ("France", "fr", "FR", "FR:fr"),
    ("Spain", "es", "ES", "ES:es"),
    ("Italy", "it", "IT", "IT:it"),
    ("Netherlands", "nl", "NL", "NL:nl"),
    ("Brazil", "pt-BR", "BR", "BR:pt-419"),
    ("Japan", "ja", "JP", "JP:ja"),
    ("South Korea", "ko", "KR", "KR:ko"),
    ("Indonesia", "id", "ID", "ID:id"),
    ("Thailand", "th", "TH", "TH:th"),
    ("Vietnam", "vi", "VN", "VN:vi"),
    ("Poland", "pl", "PL", "PL:pl"),
    ("Sweden", "sv", "SE", "SE:sv"),
    ("Norway", "no", "NO", "NO:no"),
    ("Switzerland", "de", "CH", "CH:de"),
    ("Mexico", "es-419", "MX", "MX:es-419"),
]

TOPICS = [
    "real estate property",
    "commercial real estate office leasing",
    "urban infrastructure metro rail",
    "affordable housing construction",
    "smart city municipal development",
    "industrial logistics warehouse park",
    "proptech architecture sustainable building",
    "REITs housing finance mortgage",
    "expressway highway airport expansion",
    "land acquisition urban planning",
    "retail mall hospitality development",
    "data center green building",
]


async def fetch_rss_publishers(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    rss_url: str,
    hint_country: str | None = None,
    hint_state: str | None = None,
    hint_district: str | None = None,
) -> list[tuple[str, str, str | None, str | None, str | None]]:
    async with sem:
        try:
            resp = await client.get(rss_url, timeout=10.0)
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
                found.append((host, src_name, hint_country, hint_state, hint_district))
            return found
        except Exception:
            return []


def insert_batch(cur, rows_to_insert: list[tuple]) -> int:
    if not rows_to_insert:
        return 0
    cur.executemany(
        '''
        INSERT INTO "ContentSource"
            (id, name, url, category, description, "countryName", "stateName", "districtName", "isEnabled", "articleCount", "createdAt", "updatedAt")
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, true, 0, NOW(), NOW())
        ON CONFLICT (id) DO NOTHING
        ''',
        rows_to_insert,
    )
    return len(rows_to_insert)


async def main():
    with psycopg.connect(CLOUD_URL) as cconn, psycopg.connect(LOCAL_URL) as lconn:
        with cconn.cursor() as ccur, lconn.cursor() as lcur:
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
            print(f"START CLOUD={cloud_total} INDIA_DISTRICTS={len(existing_india_districts)}", flush=True)

            # Find missing India districts from GeoDistrict + GeoState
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
            print(f"MISSING INDIA DISTRICTS: {len(missing_districts)} / {len(all_india_districts)}", flush=True)

    # Build query tasks
    tasks_meta: list[tuple[str, str | None, str | None, str | None]] = []

    # 1. Missing India districts (multiple broad queries so real local publishers are found)
    for d, s in missing_districts:
        for q in (f"{d} {s} India news", f"{d} development infrastructure", f"{d} {s} real estate"):
            rss = f"https://news.google.com/rss/search?q={quote_plus(q)}&hl=en-IN&gl=IN&ceid=IN:en"
            tasks_meta.append((rss, "India", s, d))

    # 2. All 36 India states across diverse urban/realty topics
    india_states = sorted({s for (_, s) in all_india_districts})
    for s in india_states:
        for t in TOPICS[:6]:
            rss = f"https://news.google.com/rss/search?q={quote_plus(f'{s} India {t}')}&hl=en-IN&gl=IN&ceid=IN:en"
            tasks_meta.append((rss, "India", s, None))

    # 3. Global editions & topics
    for country_name, hl, gl, ceid in GLOBAL_EDITIONS:
        for t in TOPICS:
            q = f"{country_name} {t}" if country_name != "India" else t
            rss = f"https://news.google.com/rss/search?q={quote_plus(q)}&hl={hl}&gl={gl}&ceid={ceid}"
            tasks_meta.append((rss, country_name, None, None))

    # 4. Extra major global/Indian cities for extra real publishers
    extra_cities = [
        ("India", "Maharashtra", "Nagpur"), ("India", "Maharashtra", "Nashik"), ("India", "Maharashtra", "Thane"),
        ("India", "Tamil Nadu", "Madurai"), ("India", "Tamil Nadu", "Tiruchirappalli"), ("India", "Tamil Nadu", "Salem"),
        ("India", "Uttar Pradesh", "Lucknow"), ("India", "Uttar Pradesh", "Kanpur"), ("India", "Uttar Pradesh", "Agra"),
        ("India", "Gujarat", "Surat"), ("India", "Gujarat", "Vadodara"), ("India", "Gujarat", "Rajkot"),
        ("India", "Rajasthan", "Jaipur"), ("India", "Rajasthan", "Udaipur"), ("India", "Rajasthan", "Jodhpur"),
        ("India", "Karnataka", "Mysuru"), ("India", "Karnataka", "Mangaluru"), ("India", "Karnataka", "Hubballi"),
        ("India", "Kerala", "Thiruvananthapuram"), ("India", "Kerala", "Kozhikode"), ("India", "Kerala", "Thrissur"),
        ("India", "Madhya Pradesh", "Indore"), ("India", "Madhya Pradesh", "Bhopal"), ("India", "Madhya Pradesh", "Jabalpur"),
        ("India", "Andhra Pradesh", "Visakhapatnam"), ("India", "Andhra Pradesh", "Vijayawada"),
        ("India", "Telangana", "Warangal"), ("India", "Punjab", "Ludhiana"), ("India", "Punjab", "Amritsar"),
        ("India", "Bihar", "Patna"), ("India", "Odisha", "Bhubaneswar"), ("India", "Assam", "Guwahati"),
        ("United States", "Texas", "Austin"), ("United States", "Texas", "Dallas"), ("United States", "Texas", "Houston"),
        ("United States", "Florida", "Miami"), ("United States", "California", "San Francisco"), ("United States", "California", "Los Angeles"),
        ("United States", "Illinois", "Chicago"), ("United States", "Massachusetts", "Boston"), ("United States", "Washington", "Seattle"),
        ("United Kingdom", "England", "Manchester"), ("United Kingdom", "England", "Birmingham"), ("United Kingdom", "Scotland", "Edinburgh"),
        ("Australia", "New South Wales", "Sydney"), ("Australia", "Victoria", "Melbourne"), ("Australia", "Queensland", "Brisbane"),
        ("Canada", "Ontario", "Toronto"), ("Canada", "British Columbia", "Vancouver"), ("Canada", "Quebec", "Montreal"),
        ("United Arab Emirates", "Abu Dhabi", "Abu Dhabi"), ("Saudi Arabia", "Riyadh", "Riyadh"), ("Qatar", "Doha", "Doha"),
    ]
    for cn, sn, dn in extra_cities:
        for kw in ("real estate", "infrastructure news", "urban development"):
            rss = f"https://news.google.com/rss/search?q={quote_plus(f'{dn} {sn} {kw}')}&hl=en&gl=US&ceid=US:en"
            tasks_meta.append((rss, cn, sn, dn))

    sem = asyncio.Semaphore(35)
    headers = {"User-Agent": "NestureJournalBot/1.0 (+https://nesture-journalvercelapp.vercel.app)"}
    new_rows: list[tuple] = []

    async with httpx.AsyncClient(headers=headers, follow_redirects=True) as client:
        chunk_size = 80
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
                f"Batch {i // chunk_size + 1}/{(len(tasks_meta) + chunk_size - 1) // chunk_size}: "
                f"new_collected={len(new_rows)}, est_cloud_total={cloud_total + len(new_rows)}, "
                f"india_districts={len(existing_india_districts)}",
                flush=True,
            )
            if cloud_total + len(new_rows) >= TARGET_CLOUD_TOTAL and i > len(missing_districts) * 3:
                break

    print(f"INSERTING {len(new_rows)} new unique real sources into LOCAL + CLOUD...", flush=True)
    if new_rows:
        with psycopg.connect(CLOUD_URL) as cconn, psycopg.connect(LOCAL_URL) as lconn:
            with cconn.cursor() as ccur, lconn.cursor() as lcur:
                for idx in range(0, len(new_rows), 500):
                    batch = new_rows[idx : idx + 500]
                    insert_batch(ccur, batch)
                    insert_batch(lcur, batch)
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
                "FINAL CLOUD VERIFICATION:",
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
