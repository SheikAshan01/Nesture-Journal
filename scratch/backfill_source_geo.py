"""Backfill countryName, stateName, districtName across all ContentSource rows
using matched Article geo first, then classify_source_geo (India 802 districts/36 states,
ccTLDs, US states, and global city/country rules).
"""

import os
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

sys.stdout.reconfigure(line_buffering=True)
sys.path.insert(0, r"d:\demo2\services\ai_engine")
os.chdir(r"d:\demo2\services\ai_engine")

import psycopg
from app.discovery.real_publisher_discovery import (
    canonical_host,
    classify_source_geo,
    resolve_pg_dsn,
)


def main() -> None:
    t0 = time.time()
    dsn = resolve_pg_dsn()

    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            # 1. Load GeoCountry iso2 -> clean country name
            cur.execute('SELECT UPPER(iso2), name FROM "GeoCountry"')
            iso_to_country: dict[str, str] = {}
            for iso2, cname in cur.fetchall():
                if iso2 and cname:
                    iso_to_country[iso2] = cname.split(",")[0].strip()
            iso_to_country["IN"] = "India"
            iso_to_country["US"] = "United States"
            iso_to_country["GB"] = "United Kingdom"
            iso_to_country["UK"] = "United Kingdom"
            iso_to_country["AE"] = "United Arab Emirates"

            # 2. Load 802 Indian districts + states
            cur.execute(
                '''
                SELECT d.name, s.name
                FROM "GeoDistrict" d
                JOIN "GeoState" s ON d."stateId" = s.id
                WHERE d."isActive" = true AND s."isActive" = true
                '''
            )
            india_districts = [(r[0], r[1]) for r in cur.fetchall()]

            # 3. Aggregate real Article geo by canonical host and by lower(sourceName)
            cur.execute(
                '''
                SELECT "sourceName", "sourceUrl", "countryCode", "stateName", "districtName"
                FROM "Article"
                WHERE "isDeleted" = false AND "countryCode" IS NOT NULL
                '''
            )
            host_geo_counts: dict[str, Counter] = defaultdict(Counter)
            name_geo_counts: dict[str, Counter] = defaultdict(Counter)
            for sname, surl, cc, st, dist in cur.fetchall():
                cn = iso_to_country.get((cc or "").upper())
                if not cn:
                    continue
                key_geo = (cn, st or None, dist or None)
                h = canonical_host(surl or "")
                if h:
                    host_geo_counts[h][key_geo] += 1
                if sname:
                    name_geo_counts[sname.strip().lower()][key_geo] += 1

            # 4. Load all ContentSource rows and classify
            cur.execute('SELECT id, name, url, COALESCE(category, \'\') FROM "ContentSource"')
            sources = cur.fetchall()

            updates: list[tuple[str, str | None, str | None, str]] = []
            for cid, cname, curl, cat in sources:
                h = canonical_host(curl or "")
                nl = (cname or "").strip().lower()

                art_geo = None
                if h and h in host_geo_counts:
                    art_geo = host_geo_counts[h].most_common(1)[0][0]
                elif nl and nl in name_geo_counts:
                    art_geo = name_geo_counts[nl].most_common(1)[0][0]

                rule_cn, rule_sn, rule_dn = classify_source_geo(
                    cname or "", curl or "", cat or "", india_districts=india_districts
                )

                if art_geo:
                    cn, sn, dn = art_geo
                    if not sn and rule_cn == cn:
                        sn = rule_sn
                    if not dn and rule_cn == cn:
                        dn = rule_dn
                else:
                    cn, sn, dn = rule_cn, rule_sn, rule_dn

                if not cn:
                    cn = "Global / International"
                updates.append((cn, sn, dn, cid))

            cur.executemany(
                '''
                UPDATE "ContentSource"
                SET "countryName" = %s,
                    "stateName" = %s,
                    "districtName" = %s
                WHERE id = %s
                ''',
                updates,
            )
            conn.commit()

            # 5. Final SQL verification
            cur.execute('SELECT COUNT(*) FROM "ContentSource"')
            total_rows = cur.fetchone()[0]
            cur.execute('SELECT COUNT(*) FROM "ContentSource" WHERE "countryName" IS NOT NULL AND TRIM("countryName") <> \'\'')
            with_country = cur.fetchone()[0]
            cur.execute('SELECT COUNT(*) FROM "ContentSource" WHERE "stateName" IS NOT NULL AND TRIM("stateName") <> \'\'')
            with_state = cur.fetchone()[0]
            cur.execute('SELECT COUNT(*) FROM "ContentSource" WHERE "districtName" IS NOT NULL AND TRIM("districtName") <> \'\'')
            with_district = cur.fetchone()[0]
            cur.execute(
                '''
                SELECT "countryName", COUNT(*)
                FROM "ContentSource"
                GROUP BY "countryName"
                ORDER BY COUNT(*) DESC
                LIMIT 15
                '''
            )
            top_countries = cur.fetchall()
            cur.execute(
                '''
                SELECT name, url, "countryName", "stateName", "districtName"
                FROM "ContentSource"
                WHERE "districtName" IS NOT NULL
                ORDER BY "articleCount" DESC, name ASC
                LIMIT 10
                '''
            )
            samples = cur.fetchall()

    print(
        f"Backfill complete in {time.time() - t0:.1f}s:\n"
        f"  total_rows={total_rows}\n"
        f"  with_country={with_country}\n"
        f"  with_state={with_state}\n"
        f"  with_district={with_district}\n"
        f"  top_countries={top_countries}\n"
        f"  sample_rows={samples}",
        flush=True,
    )


if __name__ == "__main__":
    main()
