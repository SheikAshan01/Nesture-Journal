"""Read-only audit script to inspect Article geo mappings and schema in PostgreSQL."""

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

cur.execute("""
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'Article' ORDER BY ordinal_position
""")
print("Article columns:", [r[0] for r in cur.fetchall()])

cur.execute('''
    SELECT id, title, "originalSourceTitle", "stateName", "districtName", "countryCode", continent, status
    FROM "Article"
    WHERE "isDeleted"=false AND "countryCode" = 'IN'
    ORDER BY "updatedDate" DESC
    LIMIT 60
''')
print("\nRecent 60 IN articles:")
for r in cur.fetchall():
    print(" ", r[0], "|", r[7], "|", r[5], "|", r[6], "|", r[3], "->", r[4], "|", (r[1] or "")[:75], "| orig:", (r[2] or "")[:65])

cur.execute('''
    SELECT id, title, "originalSourceTitle", "stateName", "districtName", "countryCode", continent, status
    FROM "Article"
    WHERE "isDeleted"=false AND "countryCode" != 'IN'
    ORDER BY "updatedDate" DESC
    LIMIT 60
''')
print("\nRecent 60 non-IN articles:")
for r in cur.fetchall():
    print(" ", r[0], "|", r[7], "|", r[5], "|", r[6], "|", r[3], "->", r[4], "|", (r[1] or "")[:75], "| orig:", (r[2] or "")[:65])

cur.execute('''
    SELECT "stateName", "districtName", count(*)
    FROM "Article"
    WHERE "isDeleted"=false AND "countryCode" = 'IN' AND "stateName" = 'Tamil Nadu'
    GROUP BY "stateName", "districtName"
    ORDER BY count(*) DESC
''')
print("\nTamil Nadu district distribution:")
for r in cur.fetchall():
    print(" ", r)

cur.execute('''
    SELECT count(*) FROM "Article" WHERE "isDeleted"=false AND continent IS NULL
''')
print("\nArticles with NULL continent:", cur.fetchone()[0])

cur.execute('''
    SELECT id, title, "originalSourceTitle", "stateName", "districtName", "countryCode"
    FROM "Article"
    WHERE "isDeleted"=false AND "countryCode" = 'IN' AND "stateName" IS NOT NULL AND "districtName" IS NOT NULL
    ORDER BY "updatedDate" DESC
    LIMIT 200
''')
print("\nChecking 200 recent IN articles for mismatch between title/origTitle and stateName/districtName...")
rows = cur.fetchall()
for aid, title, orig, st, dist, cc in rows:
    t = (orig or title or "").lower()
    if dist and dist.lower() not in t:
        print(f"  [DIST NOT IN TITLE] {aid} | {st} -> {dist} | orig={ (orig or title or '')[:90] }")

cur.close()
conn.close()
