import os, sys
from pathlib import Path

sys.stdout.reconfigure(line_buffering=True)
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import psycopg
from app.core.config import get_settings

def main():
    db_url = get_settings().database_url.split("?")[0]
    conn = psycopg.connect(db_url)
    cur = conn.cursor()

    # 1. Article status summary
    cur.execute('SELECT status, count(*) FROM "Article" WHERE "isDeleted" = false GROUP BY status ORDER BY status')
    print("=== ARTICLE STATUS COUNTS ===")
    for st, cnt in cur.fetchall():
        print(f"  {st}: {cnt}")

    # 2. GeoState vs actual Article counts
    cur.execute('SELECT id, "stateCode", name, "regionType", "isActive" FROM "GeoState" ORDER BY name')
    states = cur.fetchall()
    cur.execute('''
        SELECT LOWER(COALESCE("stateName", '')), count(*)
        FROM "Article"
        WHERE "isDeleted" = false AND "stateName" IS NOT NULL AND "stateName" != ''
        GROUP BY 1
    ''')
    art_by_state = dict(cur.fetchall())

    missing_states = []
    covered_states = []
    for sid, scode, sname, rtype, is_active in states:
        cnt = art_by_state.get(sname.lower(), 0)
        if cnt == 0:
            missing_states.append((sid, scode, sname, rtype))
        else:
            covered_states.append((sname, cnt))

    print(f"\n=== STATES & UTs: {len(covered_states)} / {len(states)} HAVE REAL ARTICLES ===")
    if missing_states:
        print(f"Missing States/UTs ({len(missing_states)}):")
        for sid, scode, sname, rtype in missing_states:
            print(f"  - {sname} ({scode}, {rtype})")

    # 3. GeoDistrict statuses, DistrictSourceMapping, and actual Article counts
    cur.execute('''
        SELECT d.id, d.name, s.name, s."stateCode", d."scanStatus", d."discoveryOutcome"
        FROM "GeoDistrict" d
        JOIN "GeoState" s ON d."stateId" = s.id
        WHERE d."isActive" = true
        ORDER BY s.name, d.name
    ''')
    districts = cur.fetchall()

    cur.execute('SELECT "scanStatus", "discoveryOutcome", count(*) FROM "GeoDistrict" WHERE "isActive" = true GROUP BY 1, 2 ORDER BY 1, 2')
    print("\n=== GEODISTRICT SCAN & OUTCOME STATUS IN DB ===")
    for ss, do, cnt in cur.fetchall():
        print(f"  scanStatus={ss}, discoveryOutcome={do}: {cnt}")

    cur.execute('SELECT "districtId", count(*) FROM "DistrictSourceMapping" GROUP BY "districtId"')
    mappings_by_dist = dict(cur.fetchall())
    unmapped_dists = [d for d in districts if mappings_by_dist.get(d[0], 0) == 0]
    print(f"\n=== DISTRICT-TO-SOURCE MAPPINGS: {len(districts) - len(unmapped_dists)} / {len(districts)} MAPPED ===")
    if unmapped_dists:
        print(f"Unmapped Districts ({len(unmapped_dists)}): {[f'{d[1]} ({d[2]})' for d in unmapped_dists[:20]]}")

    cur.execute('''
        SELECT LOWER(COALESCE("districtName", '')), count(*)
        FROM "Article"
        WHERE "isDeleted" = false AND "districtName" IS NOT NULL AND "districtName" != ''
        GROUP BY 1
    ''')
    art_by_dist = dict(cur.fetchall())

    missing_dists = []
    covered_dists = 0
    for did, dname, sname, scode, ss, do in districts:
        cnt = art_by_dist.get(dname.lower(), 0)
        if cnt > 0:
            covered_dists += 1
        else:
            missing_dists.append((did, dname, sname, scode))

    print(f"\n=== DISTRICTS WITH >=1 ACTUAL ARTICLE: {covered_dists} / {len(districts)} ===")
    print(f"Districts with 0 actual articles: {len(missing_dists)}")
    if missing_dists:
        by_st = {}
        for _, dn, sn, _ in missing_dists:
            by_st.setdefault(sn, []).append(dn)
        for sn, dlist in sorted(by_st.items()):
            print(f"  {sn} ({len(dlist)} missing): {dlist[:8]}{'...' if len(dlist)>8 else ''}")

    # 4. NewsSource & SourceHealth check
    cur.execute('''
        SELECT COALESCE(sh.status, 'NO_HEALTH_ROW'), count(*)
        FROM "NewsSource" ns
        LEFT JOIN "SourceHealth" sh ON sh."sourceId" = ns.id
        WHERE ns."isEnabled" = true
        GROUP BY 1
        ORDER BY 2 DESC
    ''')
    print("\n=== ENABLED NEWSSOURCE HEALTH ===")
    for st, cnt in cur.fetchall():
        print(f"  {st}: {cnt}")

    # 5. GeoCountry vs actual Article counts
    cur.execute('SELECT id, iso2, name, continent FROM "GeoCountry" WHERE "isActive" = true ORDER BY name')
    countries = cur.fetchall()
    cur.execute('''
        SELECT UPPER(COALESCE("countryCode", '')), count(*)
        FROM "Article"
        WHERE "isDeleted" = false AND "countryCode" IS NOT NULL AND "countryCode" != ''
        GROUP BY 1
    ''')
    art_by_cc = dict(cur.fetchall())

    missing_countries = []
    for cid, iso2, cname, cont in countries:
        if art_by_cc.get(iso2.upper(), 0) == 0:
            missing_countries.append((cid, iso2, cname, cont))

    print(f"\n=== COUNTRIES WITH >=1 ACTUAL ARTICLE: {len(countries) - len(missing_countries)} / {len(countries)} ===")
    if missing_countries:
        print(f"Missing Countries ({len(missing_countries)}): {[f'{c[2]} ({c[1]})' for c in missing_countries]}")

    cur.close()
    conn.close()

if __name__ == "__main__":
    main()
