import psycopg
from pathlib import Path

db_url = [
    l.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
    for l in Path(r"d:\demo2\.env").read_text(encoding="utf-8").splitlines()
    if l.startswith("DATABASE_URL=")
][0]

conn = psycopg.connect(db_url)
cur = conn.cursor()
cur.execute('''
    SELECT d."lgdCode", d.name, s.name, d.aliases, d."majorCities"
    FROM "GeoDistrict" d
    JOIN "GeoState" s ON d."stateId" = s.id
    WHERE d.aliases != '[]' OR d."majorCities" != '[]'
    ORDER BY s.name, d.name
''')
for r in cur.fetchall():
    print(r)
cur.close()
conn.close()
