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
    SELECT id, title, "originalSourceTitle", "sourceName", "sourceUrl", "countryCode", "stateName", "districtName", LEFT("originalSourceContent", 600)
    FROM "Article"
    WHERE id = %s
''', ("cmxfi4fgq004dugtsc8kungto",))
print("Piramal Realty:", cur.fetchone())

cur.execute('''
    SELECT id, "countryCode", "stateName", "districtName", "sourceName", title, "originalSourceTitle"
    FROM "Article"
    WHERE "isDeleted"=false AND "countryCode" != 'IN'
      AND (title ILIKE '%India%' OR title ILIKE '%Mumbai%' OR title ILIKE '%Delhi%' OR title ILIKE '%crore%' OR title ILIKE '%RERA%' OR "originalSourceTitle" ILIKE '%India%' OR "originalSourceTitle" ILIKE '%crore%')
''')
print("\nOverseas articles mentioning India/crore/RERA:")
for r in cur.fetchall():
    print(" ", r)

cur.close()
conn.close()
