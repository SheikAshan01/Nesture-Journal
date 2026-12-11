import psycopg
from pathlib import Path

db_url = [
    l.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
    for l in Path(r"d:\demo2\.env").read_text(encoding="utf-8").splitlines()
    if l.startswith("DATABASE_URL=")
][0]

conn = psycopg.connect(db_url)
cur = conn.cursor()

suspects = (
    "Puri", "Anand", "Mandi", "Gaya", "Sagar", "Dhar",
    "Farrukhabad", "Etawah", "Ambala", "Rudraprayag", "Anantnag",
    "West", "Murshidabad", "Udham Singh Nagar", "Dindigul", "Salem",
    "Kolar", "Deoghar", "Poonch", "Banswara", "Baran", "South", "North",
)
cur.execute('''
    SELECT "districtName", "stateName", count(*)
    FROM "Article"
    WHERE "isDeleted"=false AND "districtName" = ANY(%s)
    GROUP BY "districtName", "stateName"
    ORDER BY count(*) DESC
''', (list(suspects),))
print("Suspect district counts:")
for r in cur.fetchall():
    print(" ", r)

cur.execute('''
    SELECT "districtName", "stateName", id, title, "originalSourceTitle"
    FROM "Article"
    WHERE "isDeleted"=false AND "districtName" IN ('Puri', 'Anand', 'Mandi', 'Gaya', 'Sagar', 'Farrukhabad', 'Etawah', 'Ambala', 'Rudraprayag', 'Anantnag', 'West', 'Murshidabad', 'Udham Singh Nagar', 'Salem')
    ORDER BY "districtName", "updatedDate" DESC
''')
print("\nSample suspect articles:")
for r in cur.fetchall():
    print(" ", r[0], "|", r[1], "|", r[2], "|", (r[4] or r[3] or "")[:85])

# Also check overseas articles for countryCode / stateName / districtName mismatches
cur.execute('''
    SELECT id, "countryCode", continent, "stateName", "districtName", title, "originalSourceTitle"
    FROM "Article"
    WHERE "isDeleted"=false AND "countryCode" != 'IN'
    ORDER BY "updatedDate" DESC
    LIMIT 100
''')
print("\nSample 100 overseas articles:")
for r in cur.fetchall():
    print(" ", r[0], "|", r[1], "|", r[2], "|", r[3], "->", r[4], "|", (r[6] or r[5] or "")[:75])

cur.close()
conn.close()
