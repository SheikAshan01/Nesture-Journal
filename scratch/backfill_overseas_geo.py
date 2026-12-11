import os
import re
import sys
from pathlib import Path
from dotenv import load_dotenv
import psycopg

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "services" / "ai_engine"))
from app.geography.overseas_subdivisions import OVERSEAS_GEO_HIERARCHY, extract_overseas_subdivision

load_dotenv("d:/demo2/.env")
dsn = os.environ["DATABASE_URL"].split("?")[0]
conn = psycopg.connect(dsn)
cur = conn.cursor()

# Load GeoCountry map
cur.execute('SELECT iso2, name, continent FROM "GeoCountry" WHERE "isActive" = true')
country_map = {iso2.upper(): (name.split(",")[0].strip(), cont or "Global") for iso2, name, cont in cur.fetchall() if iso2}

# Backfill Overseas articles missing stateName or districtName
cur.execute('''
    SELECT id, COALESCE("countryCode", 'GL'), title, "shortDescription", COALESCE("sourceName", ''), "stateName", "districtName", continent
    FROM "Article"
    WHERE "isDeleted" = false
      AND COALESCE("countryCode", 'IN') != 'IN'
''')
rows = cur.fetchall()

updated_ov = 0
for art_id, cc, title, short_desc, src_name, cur_state, cur_dist, cur_cont in rows:
    cc_u = cc.strip().upper() or "GL"
    cname, cont = country_map.get(cc_u, ("Global", "Global"))
    if cc_u in OVERSEAS_GEO_HIERARCHY:
        cont = OVERSEAS_GEO_HIERARCHY[cc_u]["continent"]
        cname = OVERSEAS_GEO_HIERARCHY[cc_u]["name"]

    st_name, dist_name = extract_overseas_subdivision(
        cc_u, title or "", short_desc or "", source_name=src_name or "", country_name=cname
    )
    new_state = cur_state or st_name
    new_dist = cur_dist or dist_name
    new_cont = cur_cont if (cur_cont and cur_cont != "Global") else cont

    if new_state != cur_state or new_dist != cur_dist or new_cont != cur_cont:
        cur.execute(
            '''
            UPDATE "Article"
            SET "stateName" = %s, "districtName" = %s, continent = %s, "countryCode" = %s
            WHERE id = %s
            ''',
            (new_state, new_dist, new_cont, cc_u, art_id),
        )
        updated_ov += 1

# Also ensure India articles missing countryCode have 'IN', and national macro ones without stateName get National / Pan-India cleanly if null
cur.execute('''
    SELECT d.name, s.name
    FROM "GeoDistrict" d
    JOIN "GeoState" s ON d."stateId" = s.id
    WHERE d."isActive" = true
''')
in_districts = cur.fetchall()
cur.execute('SELECT name FROM "GeoState" WHERE "isActive" = true')
in_states = [r[0] for r in cur.fetchall()]

cur.execute('''
    SELECT id, title, "shortDescription", "stateName", "districtName"
    FROM "Article"
    WHERE "isDeleted" = false
      AND ("countryCode" IS NULL OR "countryCode" = 'IN')
      AND ("stateName" IS NULL OR TRIM("stateName") = '' OR "districtName" IS NULL OR TRIM("districtName") = '')
''')
in_rows = cur.fetchall()
updated_in = 0
for art_id, title, short_desc, cur_state, cur_dist in in_rows:
    txt = f"{title or ''} {short_desc or ''}".lower()
    st_val = cur_state
    dist_val = cur_dist
    if not dist_val:
        for d_name, s_name in in_districts:
            if len(d_name) > 3 and re.search(rf"\b{re.escape(d_name.lower())}\b", txt):
                dist_val = d_name
                if not st_val:
                    st_val = s_name
                break
    if not st_val:
        for s_name in in_states:
            if len(s_name) > 3 and re.search(rf"\b{re.escape(s_name.lower())}\b", txt):
                st_val = s_name
                break
    if not st_val:
        st_val = "All India (National)"
    if not dist_val:
        dist_val = st_val if st_val != "All India (National)" else "National"

    cur.execute(
        '''
        UPDATE "Article"
        SET "countryCode" = 'IN', continent = COALESCE(NULLIF(continent, ''), 'Asia'),
            "stateName" = %s, "districtName" = %s
        WHERE id = %s
        ''',
        (st_val, dist_val, art_id),
    )
    updated_in += 1

conn.commit()

cur.execute('''
    SELECT status, COALESCE("countryCode", 'IN') = 'IN' AS is_india, COUNT(*),
           COUNT(NULLIF(TRIM("stateName"), '')), COUNT(NULLIF(TRIM("districtName"), ''))
    FROM "Article"
    WHERE "isDeleted" = false
    GROUP BY status, is_india
    ORDER BY status, is_india DESC
''')
print(f"Updated overseas={updated_ov}, india={updated_in}")
print("Summary (status, is_india, total, with_state, with_dist):", cur.fetchall())
cur.close()
conn.close()
