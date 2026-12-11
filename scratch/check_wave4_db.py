import os, sys
from pathlib import Path
sys.path.insert(0, r"d:\demo2\services\ai_engine")
import psycopg

db_url = [
    l.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
    for l in Path(r"d:\demo2\.env").read_text(encoding="utf-8").splitlines()
    if l.startswith("DATABASE_URL=")
][0]

conn = psycopg.connect(db_url)
cur = conn.cursor()

cur.execute('SELECT status, count(*) FROM "Article" WHERE "isDeleted"=false GROUP BY status ORDER BY status')
print("Article counts:", cur.fetchall())

cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted"=false AND "countryCode"=\'IN\'')
in_cnt = cur.fetchone()[0]
cur.execute('SELECT count(*), count(DISTINCT "countryCode") FROM "Article" WHERE "isDeleted"=false AND "countryCode"!=\'IN\'')
ww_cnt, ww_countries = cur.fetchone()
print(f"Geo coverage: IN={in_cnt}, Overseas={ww_cnt} across {ww_countries} countries")

cur.execute('SELECT COALESCE(SUM("estimatedCostUsd"), 0) FROM "AIAnalysis"')
print("Total AIAnalysis estimatedCostUsd:", cur.fetchone()[0])

cur.execute('SELECT "discoveryOutcome", count(*) FROM "GeoDistrict" WHERE "isActive"=true GROUP BY "discoveryOutcome"')
print("GeoDistrict discoveryOutcome:", cur.fetchall())

cur.close()
conn.close()
