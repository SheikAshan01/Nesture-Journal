import json, psycopg
from pathlib import Path

for l in Path(r"d:\demo2\.env").read_text(encoding="utf-8").splitlines():
    if l.startswith("DATABASE_URL="):
        u = l.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
        break

conn = psycopg.connect(u)
cur = conn.cursor()
cur.execute('SELECT d."lgdCode", d.name, s.name FROM "GeoDistrict" d JOIN "GeoState" s ON d."stateId"=s.id WHERE d."isActive"=false ORDER BY s.name, d.name')
inactive = cur.fetchall()
print(f"Inactive GeoDistricts in DB ({len(inactive)}):")
for r in inactive:
    print(" ", r)

# Also check which Article districtNames don't match any active GeoDistrict
cur.execute('''
    SELECT DISTINCT a."stateName", a."districtName", count(*)
    FROM "Article" a
    WHERE a."isDeleted"=false AND a."countryCode"='IN' AND a."districtName" IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM "GeoDistrict" d JOIN "GeoState" s ON d."stateId"=s.id
        WHERE d."isActive"=true AND d.name=a."districtName" AND s.name=a."stateName"
      )
    GROUP BY a."stateName", a."districtName"
    ORDER BY count(*) DESC
''')
unmatched = cur.fetchall()
print(f"\nArticle (stateName, districtName) not in active GeoDistrict ({len(unmatched)}):")
for r in unmatched:
    print(" ", r)

cur.close()
conn.close()
