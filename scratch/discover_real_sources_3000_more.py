"""Discover and insert >= 3,000 NEW 100% real, verified, unique publisher websites
into PostgreSQL ContentSource (zero duplicates, zero fake domains, zero XML/RSS/Google/Bing URLs).
"""

import asyncio
import os
import sys
import time
import uuid
from pathlib import Path
from urllib.parse import quote_plus

sys.stdout.reconfigure(line_buffering=True)
sys.path.insert(0, r"d:\demo2\services\ai_engine")
os.chdir(r"d:\demo2\services\ai_engine")

import psycopg
from app.discovery.real_publisher_discovery import (
    _fetch_feed_publishers,
    canonical_host,
    is_clean_publisher_host,
    resolve_pg_dsn,
)

EDITIONS = [
    ("IN", "India", "India Regional"),
    ("US", "United States", "Global / Overseas"),
    ("GB", "United Kingdom", "Global / Overseas"),
    ("AE", "UAE Dubai", "Global / Overseas"),
    ("SG", "Singapore", "Global / Overseas"),
    ("AU", "Australia", "Global / Overseas"),
    ("CA", "Canada", "Global / Overseas"),
    ("DE", "Germany", "Global / Overseas"),
    ("FR", "France", "Global / Overseas"),
    ("JP", "Japan", "Global / Overseas"),
    ("BR", "Brazil", "Global / Overseas"),
    ("ZA", "South Africa", "Global / Overseas"),
    ("MY", "Malaysia", "Global / Overseas"),
    ("ID", "Indonesia", "Global / Overseas"),
    ("SA", "Saudi Arabia", "Global / Overseas"),
    ("QA", "Qatar", "Global / Overseas"),
    ("NZ", "New Zealand", "Global / Overseas"),
    ("IE", "Ireland", "Global / Overseas"),
    ("NL", "Netherlands", "Global / Overseas"),
    ("ES", "Spain", "Global / Overseas"),
    ("IT", "Italy", "Global / Overseas"),
    ("PH", "Philippines", "Global / Overseas"),
    ("TH", "Thailand", "Global / Overseas"),
    ("VN", "Vietnam", "Global / Overseas"),
    ("KR", "South Korea", "Global / Overseas"),
    ("HK", "Hong Kong", "Global / Overseas"),
    ("TW", "Taiwan", "Global / Overseas"),
    ("CH", "Switzerland", "Global / Overseas"),
    ("SE", "Sweden", "Global / Overseas"),
    ("NO", "Norway", "Global / Overseas"),
    ("PL", "Poland", "Global / Overseas"),
    ("MX", "Mexico", "Global / Overseas"),
]

TOPICS = [
    "real estate property market",
    "housing affordability mortgage rates",
    "commercial real estate office leasing",
    "urban development smart city planning",
    "construction architecture green building",
    "metro rail transit infrastructure",
    "industrial logistics park warehousing",
    "municipal civic infrastructure zoning",
    "REIT property investment development",
    "regional business economy investment",
    "airport highway expressway corridor",
    "residential apartments luxury housing",
]


def build_global_edition_feeds() -> list[tuple[str, str]]:
    feeds: list[tuple[str, str]] = []
    for cc, label, _region in EDITIONS:
        sc = "" if cc == "IN" else f"INTL-{cc}"
        for topic in TOPICS:
            q = quote_plus(f"{label} {topic}")
            url = f"https://news.google.com/rss/search?q={q}&hl=en-{cc}&gl={cc}&ceid={cc}:en"
            feeds.append((url, sc))
    return feeds


def main() -> None:
    t0 = time.time()
    dsn = resolve_pg_dsn()
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute('SELECT COUNT(*) FROM "ContentSource"')
            total_before = cur.fetchone()[0]
            cur.execute('SELECT name, url FROM "ContentSource"')
            existing_hosts: set[str] = set()
            existing_names: set[str] = set()
            for rname, rurl in cur.fetchall():
                h = canonical_host(rurl or "")
                if h:
                    existing_hosts.add(h)
                if rname:
                    existing_names.add(rname.strip().lower())

            cur.execute(
                '''
                SELECT "feedUrl", COALESCE("stateCode", '')
                FROM "NewsSource"
                WHERE "isEnabled" = true AND "sourceType" = 'GOOGLE_RSS' AND "feedUrl" IS NOT NULL
                ORDER BY RANDOM()
                LIMIT 2400
                '''
            )
            db_feeds = cur.fetchall()

    print(f"Starting total_before={total_before} | existing_hosts={len(existing_hosts)}", flush=True)

    all_feeds = build_global_edition_feeds() + list(db_feeds)
    target_new = 3250
    discovered_all: dict[str, tuple[str, str, str]] = {}
    working_hosts = set(existing_hosts)

    chunk_size = 240
    for i in range(0, len(all_feeds), chunk_size):
        if len(discovered_all) >= target_new:
            break
        chunk = all_feeds[i : i + chunk_size]
        remaining = target_new - len(discovered_all)
        found = asyncio.run(
            _fetch_feed_publishers(
                feeds=chunk,
                existing_hosts=working_hosts,
                target_total=None,
                max_new_this_run=remaining,
            )
        )
        for h, val in found.items():
            if h not in working_hosts:
                working_hosts.add(h)
                discovered_all[h] = val
        print(
            f"  Chunk {i // chunk_size + 1}: scanned {min(i + chunk_size, len(all_feeds))}/{len(all_feeds)} feeds | "
            f"new unique hosts={len(discovered_all)} (elapsed {time.time() - t0:.1f}s)",
            flush=True,
        )

    inserted = 0
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            for host, (pub_name, clean_url, region_label) in discovered_all.items():
                if not is_clean_publisher_host(host, clean_url):
                    continue
                candidate_name = pub_name.strip()
                if candidate_name.lower() in existing_names:
                    candidate_name = f"{candidate_name} ({host})"[:120]
                if candidate_name.lower() in existing_names:
                    candidate_name = host
                if candidate_name.lower() in existing_names:
                    continue
                existing_names.add(candidate_name.lower())
                cur.execute(
                    '''
                    INSERT INTO "ContentSource"
                        (id, name, "sourceType", url, category, description, "isEnabled", "articleCount", "createdAt", "updatedAt")
                    VALUES (%s, %s, 'NEWS_PORTAL', %s, %s, %s, true, 0, NOW(), NOW())
                    ''',
                    (
                        f"src_{uuid.uuid4().hex[:18]}",
                        candidate_name,
                        clean_url,
                        f"{region_label} • Verified Publisher",
                        f"Verified real estate & infrastructure news publisher ({host}).",
                    ),
                )
                if cur.rowcount > 0:
                    inserted += 1
        conn.commit()

    # Final SQL audit
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute('SELECT COUNT(*) FROM "ContentSource"')
            total_after = cur.fetchone()[0]
            cur.execute('SELECT url, name FROM "ContentSource"')
            rows = cur.fetchall()
            hosts = [canonical_host(r[0] or "") for r in rows]
            distinct_hosts = len(set(h for h in hosts if h))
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

    print(
        f"\nFINAL SQL VERIFICATION:\n"
        f"  total_before={total_before}\n"
        f"  inserted={inserted}\n"
        f"  total_after={total_after}\n"
        f"  distinct_canonical_hosts={distinct_hosts}\n"
        f"  distinct_lower_names={distinct_names}\n"
        f"  bad_urls={bad_urls}\n"
        f"  elapsed={time.time() - t0:.1f}s",
        flush=True,
    )


if __name__ == "__main__":
    main()
