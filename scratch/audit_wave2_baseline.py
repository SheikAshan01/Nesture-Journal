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
    SELECT count(*) FROM "Article"
    WHERE "isDeleted"=false AND status='DRAFT' AND title ~ '\\yShapes\\y'
''')
print("DRAFT titles with word 'Shapes':", cur.fetchone()[0])

cur.execute('''
    SELECT count(*) FROM "Article"
    WHERE "isDeleted"=false AND status='DRAFT' AND title LIKE '%Shapes%'
''')
print("DRAFT titles LIKE '%Shapes%':", cur.fetchone()[0])

cur.execute('''
    SELECT id, title, "originalSourceTitle" FROM "Article"
    WHERE "isDeleted"=false AND status='DRAFT' AND title LIKE '%Shapes%'
    LIMIT 10
''')
print("Sample Shapes DRAFTs:")
for r in cur.fetchall():
    print(" ", r)

cur.execute('''
    SELECT count(*) FROM "Article"
    WHERE "isDeleted"=false AND status IN ('DRAFT', 'PUBLISHED')
      AND ("featuredImage" IS NULL OR "featuredImage" = '' OR "featuredImage" ILIKE '%unsplash.com%')
''')
print("\nArticles with NULL/empty/Unsplash featuredImage:", cur.fetchone()[0])

cur.execute('''
    SELECT count(*), status FROM "Article"
    WHERE "isDeleted"=false AND status IN ('DRAFT', 'PUBLISHED')
      AND ("featuredImage" IS NULL OR "featuredImage" = '' OR "featuredImage" ILIKE '%unsplash.com%')
    GROUP BY status
''')
print("Breakdown by status:", cur.fetchall())

targets = [
    'Sultanpur', 'Kollam', 'Tinsukia', 'Dewas', 'Malda', 'Bathinda',
    'Cooch Behar', 'Sirmaur', 'Rewari', 'Karur', 'Arwal', 'Ranchi', 'Dindigul',
]
cur.execute('''
    SELECT d.name, s.name, d."discoveryOutcome", d."scanStatus",
           (SELECT count(*) FROM "Article" a WHERE a."isDeleted"=false AND a."districtName"=d.name AND a."stateName"=s.name) as art_count
    FROM "GeoDistrict" d JOIN "GeoState" s ON d."stateId"=s.id
    WHERE d.name = ANY(%s)
    ORDER BY d.name
''', (targets,))
print("\nTarget 13 districts current status:")
for r in cur.fetchall():
    print(" ", r)

cur.execute('''
    SELECT d."discoveryOutcome", count(*) FROM "GeoDistrict" d WHERE d."isActive"=true GROUP BY d."discoveryOutcome"
''')
print("\nAll active GeoDistrict discoveryOutcome counts:", cur.fetchall())

cur.close()
conn.close()
