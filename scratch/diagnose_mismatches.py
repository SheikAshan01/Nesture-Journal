"""Diagnose why specific articles in PostgreSQL were mis-mapped."""

from pathlib import Path
import psycopg

env_path = Path(r"d:\demo2\.env")
db_url = ""
for line in env_path.read_text(encoding="utf-8").splitlines():
    if line.startswith("DATABASE_URL="):
        db_url = line.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
        break

conn = psycopg.connect(db_url)
cur = conn.cursor()

ids = [
    "py_1c0e6ae3c2f742a195c357",
    "cmxfijhss008lugtsiwvgx1q5",
    "py_b2b885695a534740981468",
    "cmxe90wpv006drnknp3pqk74m",
    "cmxe8zug4004brnknk1mu4qc2",
    "py_708ceadd290444049a8a7f",
    "py_c476b4d2ae3b4d08a2ac64",
]
cur.execute('''
    SELECT id, title, "originalSourceTitle", "stateName", "districtName", "countryCode", continent, "sourceName", "sourceUrl", LEFT("originalSourceContent", 400)
    FROM "Article"
    WHERE id = ANY(%s)
''', (ids,))
for r in cur.fetchall():
    print("="*60)
    print("ID:", r[0], "| State:", r[3], "| Dist:", r[4], "| CC:", r[5], "| Cont:", r[6])
    print("Title:", r[1])
    print("OrigTitle:", r[2])
    print("URL:", r[8])
    print("OrigContent:", r[9])

cur.execute('''
    SELECT d.name, d."lgdCode", d.aliases, d."majorCities", d.transliterations, d."localNames", s.name
    FROM "GeoDistrict" d JOIN "GeoState" s ON d."stateId" = s.id
    WHERE d.name IN ('Farrukhabad', 'Mandi', 'Anand', 'Dindigul', 'Palwal', 'Sangareddy', 'Tumakuru', 'Bareilly')
''')
print("\nGeoDistrict details for suspect districts:")
for r in cur.fetchall():
    print(" ", r)

# Check what continent=NULL articles exist
cur.execute('SELECT count(*), "countryCode" FROM "Article" WHERE "isDeleted"=false AND continent IS NULL GROUP BY "countryCode"')
print("\nNULL continent by countryCode:", cur.fetchall())

# Check Tamil Nadu distribution again
cur.execute('''
    SELECT "districtName", count(*) FROM "Article"
    WHERE "isDeleted"=false AND "stateName"='Tamil Nadu'
    GROUP BY "districtName" ORDER BY count(*) DESC
''')
print("\nTN districts:", cur.fetchall())

cur.close()
conn.close()
