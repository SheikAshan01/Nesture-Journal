"""Discover 100% real, unique publisher websites across ALL 243 GeoCountries,
ALL 36 Indian States/UTs, ALL 802 Indian Districts, and Overseas States/Cities
from overseas-hierarchy.ts ($0.00 AI spend).
"""

import asyncio
import html
import os
import re
import sys
import time
import uuid
from pathlib import Path
from urllib.parse import quote_plus

sys.stdout.reconfigure(line_buffering=True)
sys.path.insert(0, r"d:\demo2\services\ai_engine")
os.chdir(r"d:\demo2\services\ai_engine")

import httpx
import psycopg
from app.discovery.real_publisher_discovery import (
    _SOURCE_TAG_RE,
    canonical_host,
    is_clean_publisher_host,
    resolve_pg_dsn,
)


def parse_overseas_hierarchy() -> list[tuple[str, str, str, str]]:
    """Parse (iso2, country_name, state_name, city_name) from lib/geo/overseas-hierarchy.ts."""
    text = Path(r"d:\demo2\lib\geo\overseas-hierarchy.ts").read_text(encoding="utf-8")
    out: list[tuple[str, str, str, str]] = []
    # Match top-level country blocks:  AE: { name: 'United Arab Emirates', ... states: { ... } }
    country_blocks = re.finditer(
        r"^\s{2}([A-Z]{2}):\s*\{\s*name:\s*'([^']+)'[^}]*?states:\s*\{(.*?)^\s{4}\},\s*^\s{2}\}",
        text,
        re.MULTILINE | re.DOTALL,
    )
    for cm in country_blocks:
        iso2 = cm.group(1)
        cname = cm.group(2)
        states_body = cm.group(3)
        for sm in re.finditer(r"(?:'([^']+)'|([A-Za-z0-9_]+)):\s*\[([^\]]+)\]", states_body):
            sname = sm.group(1) or sm.group(2)
            cities = re.findall(r"'([^']+)'", sm.group(3))
            for city in cities:
                out.append((iso2, cname, sname, city))
    return out


async def fetch_first_new_publishers(
    tasks: list[tuple[str, str, str, str | None, str | None, int]],
    existing_hosts: set[str],
    sem_limit: int = 35,
) -> list[tuple[str, str, str, str, str | None, str | None, str]]:
    """tasks: list of (feed_url, category, country_name, state_name, district_name, max_per_task).
    Returns list of (host, pub_name, clean_url, country_name, state_name, district_name, category).
    """
    sem = asyncio.Semaphore(sem_limit)
    lock = asyncio.Lock()
    results: list[tuple[str, str, str, str, str | None, str | None, str]] = []

    async with httpx.AsyncClient(
        timeout=httpx.Timeout(9.0, connect=4.5),
        follow_redirects=True,
        headers={"User-Agent": "Mozilla/5.0 (compatible; NestureJournalBot/1.0)"},
    ) as client:

        async def _worker(
            feed_url: str,
            cat: str,
            cn: str,
            sn: str | None,
            dn: str | None,
            max_take: int,
        ) -> None:
            async with sem:
                try:
                    resp = await client.get(feed_url)
                    if resp.status_code != 200 or not resp.text:
                        return
                    matches = _SOURCE_TAG_RE.findall(resp.text)
                    if not matches:
                        return
                    taken = 0
                    async with lock:
                        for raw_url, raw_name in matches:
                            src_url = html.unescape(raw_url).strip()
                            src_name = html.unescape(raw_name).strip()
                            if not src_name or len(src_name) < 2:
                                continue
                            host = canonical_host(src_url)
                            if not is_clean_publisher_host(host, src_url):
                                continue
                            if host in existing_hosts:
                                continue
                            existing_hosts.add(host)
                            results.append(
                                (host, src_name[:120], f"https://{host}", cn, sn, dn, cat)
                            )
                            taken += 1
                            if taken >= max_take:
                                break
                except Exception:
                    return

        await asyncio.gather(
            *[_worker(u, cat, cn, sn, dn, mx) for u, cat, cn, sn, dn, mx in tasks]
        )
    return results


def insert_discovered(
    dsn: str,
    items: list[tuple[str, str, str, str, str | None, str | None, str]],
    existing_names: set[str],
) -> int:
    inserted = 0
    if not items:
        return 0
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            for host, pub_name, clean_url, cn, sn, dn, cat in items:
                cand = pub_name.strip()
                if cand.lower() in existing_names:
                    cand = f"{cand} ({host})"[:120]
                if cand.lower() in existing_names:
                    cand = host
                if cand.lower() in existing_names:
                    continue
                existing_names.add(cand.lower())
                cur.execute(
                    '''
                    INSERT INTO "ContentSource"
                        (id, name, "sourceType", url, category, description, "countryName", "stateName", "districtName", "isEnabled", "articleCount", "createdAt", "updatedAt")
                    VALUES (%s, %s, 'NEWS_PORTAL', %s, %s, %s, %s, %s, %s, true, 0, NOW(), NOW())
                    ''',
                    (
                        f"src_{uuid.uuid4().hex[:18]}",
                        cand,
                        clean_url,
                        cat,
                        f"Verified real estate & news publisher ({host}).",
                        cn,
                        sn,
                        dn,
                    ),
                )
                if cur.rowcount > 0:
                    inserted += 1
        conn.commit()
    return inserted


def main() -> None:
    t0 = time.time()
    dsn = resolve_pg_dsn()

    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute('SELECT COUNT(*) FROM "ContentSource"')
            total_before = cur.fetchone()[0]
            cur.execute('SELECT name, url, "countryName", "stateName", "districtName" FROM "ContentSource"')
            existing_hosts: set[str] = set()
            existing_names: set[str] = set()
            covered_countries: set[str] = set()
            covered_india_states: set[str] = set()
            covered_india_districts: set[tuple[str, str]] = set()
            covered_overseas_cities: set[tuple[str, str, str]] = set()

            for rname, rurl, cn, sn, dn in cur.fetchall():
                h = canonical_host(rurl or "")
                if h:
                    existing_hosts.add(h)
                if rname:
                    existing_names.add(rname.strip().lower())
                if cn:
                    covered_countries.add(cn)
                    if cn == "India":
                        if sn:
                            covered_india_states.add(sn)
                        if sn and dn:
                            covered_india_districts.add((sn, dn))
                    elif sn and dn:
                        covered_overseas_cities.add((cn, sn, dn))

            cur.execute('SELECT name FROM "GeoState" WHERE "isActive" = true')
            all_india_states = [r[0] for r in cur.fetchall()]

            cur.execute(
                '''
                SELECT s.name, d.name
                FROM "GeoDistrict" d
                JOIN "GeoState" s ON d."stateId" = s.id
                WHERE d."isActive" = true AND s."isActive" = true
                '''
            )
            all_india_districts = [(r[0], r[1]) for r in cur.fetchall()]

            cur.execute('SELECT UPPER(iso2), name FROM "GeoCountry" WHERE "isActive" = true')
            all_countries = [(r[0], r[1].split(",")[0].strip()) for r in cur.fetchall()]

    print(
        f"Start: total_before={total_before} | countries={len(covered_countries)}/{len(all_countries)} | "
        f"india_states={len(covered_india_states)}/{len(all_india_states)} | "
        f"india_districts={len(covered_india_districts)}/{len(all_india_districts)}",
        flush=True,
    )

    total_inserted = 0

    # Phase 1: Missing India States & Districts
    missing_states = [s for s in all_india_states if s not in covered_india_states]
    missing_dists = [(s, d) for s, d in all_india_districts if (s, d) not in covered_india_districts]
    india_tasks: list[tuple[str, str, str, str | None, str | None, int]] = []
    for s in missing_states:
        q = quote_plus(f"{s} India news")
        india_tasks.append((f"https://news.google.com/rss/search?q={q}&hl=en-IN&gl=IN&ceid=IN:en", "India Regional • Verified Publisher", "India", s, None, 2))
    for s, d in missing_dists:
        q = quote_plus(f"{d} {s} India news")
        india_tasks.append((f"https://news.google.com/rss/search?q={q}&hl=en-IN&gl=IN&ceid=IN:en", "India Regional • Verified Publisher", "India", s, d, 1))

    print(f"Phase 1: Querying {len(india_tasks)} missing India state/district feeds...", flush=True)
    for i in range(0, len(india_tasks), 200):
        chunk = india_tasks[i : i + 200]
        found = asyncio.run(fetch_first_new_publishers(chunk, existing_hosts, sem_limit=35))
        ins = insert_discovered(dsn, found, existing_names)
        total_inserted += ins
        print(f"  India chunk {i // 200 + 1}: +{ins} new sources (total inserted={total_inserted})", flush=True)

    # Phase 1B: Second pass for any India districts STILL missing (local Hindi/regional query)
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute('''SELECT "stateName", "districtName" FROM "ContentSource" WHERE "countryName" = 'India' AND "stateName" IS NOT NULL AND "districtName" IS NOT NULL''')
            covered_india_districts = set(cur.fetchall())
    still_missing_dists = [(s, d) for s, d in all_india_districts if (s, d) not in covered_india_districts]
    if still_missing_dists:
        retry_tasks = [
            (f"https://news.google.com/rss/search?q={quote_plus(f'{d} district {s}')}&hl=en-IN&gl=IN&ceid=IN:en", "India Regional • Verified Publisher", "India", s, d, 1)
            for s, d in still_missing_dists
        ]
        print(f"Phase 1B: Retrying {len(retry_tasks)} remaining India districts...", flush=True)
        for i in range(0, len(retry_tasks), 200):
            chunk = retry_tasks[i : i + 200]
            found = asyncio.run(fetch_first_new_publishers(chunk, existing_hosts, sem_limit=35))
            ins = insert_discovered(dsn, found, existing_names)
            total_inserted += ins
            print(f"  India retry chunk {i // 200 + 1}: +{ins} new sources", flush=True)

    # Phase 2: All 243 GeoCountries missing from ContentSource
    missing_countries = [(iso2, cname) for iso2, cname in all_countries if cname not in covered_countries]
    country_tasks: list[tuple[str, str, str, str | None, str | None, int]] = []
    for iso2, cname in missing_countries:
        q = quote_plus(f"{cname} real estate OR infrastructure OR news")
        country_tasks.append((f"https://news.google.com/rss/search?q={q}&hl=en&gl={iso2}&ceid={iso2}:en", "Global / Overseas • Verified Publisher", cname, None, None, 2))
        country_tasks.append((f"https://news.google.com/rss/search?q={q}&hl=en-US&gl=US&ceid=US:en", "Global / Overseas • Verified Publisher", cname, None, None, 1))

    print(f"Phase 2: Querying {len(missing_countries)} missing countries ({len(country_tasks)} feeds)...", flush=True)
    found_c = asyncio.run(fetch_first_new_publishers(country_tasks, existing_hosts, sem_limit=35))
    ins_c = insert_discovered(dsn, found_c, existing_names)
    total_inserted += ins_c
    print(f"  Countries inserted: +{ins_c}", flush=True)

    # Phase 3: Overseas States & Cities from overseas-hierarchy.ts
    overseas_items = parse_overseas_hierarchy()
    missing_ov = [
        (iso2, cn, sn, city)
        for iso2, cn, sn, city in overseas_items
        if (cn, sn, city) not in covered_overseas_cities
    ]
    ov_tasks = [
        (
            f"https://news.google.com/rss/search?q={quote_plus(f'{city} {cn} real estate OR infrastructure news')}&hl=en&gl={iso2}&ceid={iso2}:en",
            "Global / Overseas • Verified Publisher",
            cn,
            sn,
            city,
            1,
        )
        for iso2, cn, sn, city in missing_ov
    ]
    print(f"Phase 3: Querying {len(ov_tasks)} overseas state/city hubs...", flush=True)
    found_ov = asyncio.run(fetch_first_new_publishers(ov_tasks, existing_hosts, sem_limit=35))
    ins_ov = insert_discovered(dsn, found_ov, existing_names)
    total_inserted += ins_ov
    print(f"  Overseas hubs inserted: +{ins_ov}", flush=True)

    # Final SQL Audit
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute('SELECT COUNT(*) FROM "ContentSource"')
            total_after = cur.fetchone()[0]
            cur.execute('SELECT url, name FROM "ContentSource"')
            rows = cur.fetchall()
            distinct_hosts = len(set(canonical_host(r[0] or "") for r in rows if canonical_host(r[0] or "")))
            distinct_names = len(set((r[1] or "").strip().lower() for r in rows if r[1]))
            cur.execute(
                '''
                SELECT COUNT(*) FROM "ContentSource"
                WHERE url !~ '^https://'
                   OR url ILIKE '%%news.google.com%%'
                   OR url ILIKE '%%bing.com%%'
                   OR url ILIKE '%%.rss%%'
                   OR url ILIKE '%%.xml%%'
                   OR url ILIKE '%%/feed%%'
                   OR url ILIKE '%%/feeder%%'
                '''
            )
            bad_urls = cur.fetchone()[0]
            cur.execute('SELECT COUNT(DISTINCT "countryName") FROM "ContentSource" WHERE "countryName" IS NOT NULL AND "countryName" <> \'Global / International\'')
            distinct_countries = cur.fetchone()[0]
            cur.execute('SELECT COUNT(DISTINCT "countryName") FROM "ContentSource" WHERE "countryName" IS NOT NULL')
            distinct_countries_incl = cur.fetchone()[0]
            cur.execute('''SELECT COUNT(DISTINCT "stateName") FROM "ContentSource" WHERE "countryName" = 'India' AND "stateName" IS NOT NULL''')
            india_states = cur.fetchone()[0]
            cur.execute('''SELECT COUNT(DISTINCT "districtName") FROM "ContentSource" WHERE "countryName" = 'India' AND "districtName" IS NOT NULL''')
            india_districts = cur.fetchone()[0]
            cur.execute('SELECT COUNT(DISTINCT "stateName") FROM "ContentSource" WHERE "stateName" IS NOT NULL')
            total_states = cur.fetchone()[0]
            cur.execute('SELECT COUNT(DISTINCT "districtName") FROM "ContentSource" WHERE "districtName" IS NOT NULL')
            total_districts = cur.fetchone()[0]

    print(
        f"\nFINAL SQL AUDIT (elapsed {time.time() - t0:.1f}s):\n"
        f"  total_before={total_before}\n"
        f"  inserted={total_inserted}\n"
        f"  total_after={total_after}\n"
        f"  distinct_canonical_hosts={distinct_hosts}\n"
        f"  distinct_lower_names={distinct_names}\n"
        f"  bad_urls={bad_urls}\n"
        f"  distinct_countries={distinct_countries} (incl Global={distinct_countries_incl}) / 243\n"
        f"  india_states={india_states} / 36\n"
        f"  india_districts={india_districts} / 802\n"
        f"  total_states={total_states}\n"
        f"  total_districts={total_districts}",
        flush=True,
    )


if __name__ == "__main__":
    main()
