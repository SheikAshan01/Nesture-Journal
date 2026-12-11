import psycopg
from pathlib import Path

db_url = [
    l.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
    for l in Path(r"d:\demo2\.env").read_text(encoding="utf-8").splitlines()
    if l.startswith("DATABASE_URL=")
][0]

conn = psycopg.connect(db_url)
cur = conn.cursor()

cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted"=false AND status=\'DRAFT\' AND title LIKE \'%Shapes%\'')
print("DRAFT Shapes titles:", cur.fetchone()[0])

cur.execute('SELECT status, count(*) FROM "Article" WHERE "isDeleted"=false AND ("featuredImage" LIKE \'%unsplash%\' OR "featuredImage" IS NULL OR "featuredImage"=\'\') GROUP BY status')
print("Remaining Unsplash/empty by status:", cur.fetchall())

cur.execute('SELECT "discoveryOutcome", count(*) FROM "GeoDistrict" WHERE "isActive"=true GROUP BY "discoveryOutcome"')
print("GeoDistrict discoveryOutcome:", cur.fetchall())

cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted"=false AND "districtName"=\'Dindigul\' AND "stateName"=\'Tamil Nadu\'')
print("Dindigul articles:", cur.fetchone()[0])

cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted"=false AND "districtName"=\'Arwal\' AND "stateName"=\'Bihar\'')
print("Arwal articles:", cur.fetchone()[0])

cur.execute('SELECT status, count(*) FROM "Article" WHERE "isDeleted"=false GROUP BY status ORDER BY status')
print("Article counts by status:", cur.fetchall())

cur.close()
conn.close()
