import os, sys
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import psycopg
from app.db.session import SessionLocal
from app.intelligence.pipeline import verify_india_location_with_evidence

db = SessionLocal()
conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
cur = conn.cursor()

# Re-evaluate all published Indian articles
cur.execute('''
    SELECT id, title, "shortDescription", content, "stateName", "districtName", "countryCode"
    FROM "Article"
    WHERE status = 'PUBLISHED' AND "isDeleted" = false
      AND ("countryCode" = 'IN' OR "countryCode" IS NULL)
''')
rows = cur.fetchall()
print(f"Evaluating {len(rows)} published Indian articles...")

updated = 0
for art_id, title, short_desc, content, cur_state, cur_dist, cc in rows:
    text_body = f"{short_desc or ''} {content or ''}"
    state, district, city, score, lgd, ev = verify_india_location_with_evidence(title or "", text_body, db=db)
    if state or district:
        new_state = state or cur_state
        new_dist = district or city or cur_dist
        if new_state != cur_state or new_dist != cur_dist:
            cur.execute(
                'UPDATE "Article" SET "stateName" = %s, "districtName" = %s, "countryCode" = \'IN\' WHERE id = %s',
                (new_state, new_dist, art_id)
            )
            updated += 1

conn.commit()
print(f"Total articles properly geo-corrected/enriched: {updated}")

cur.execute('SELECT count(DISTINCT "stateName") FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false AND "stateName" IS NOT NULL')
print("Distinct States in PUBLISHED Articles:", cur.fetchone()[0])

cur.execute('SELECT count(DISTINCT "districtName") FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false AND "districtName" IS NOT NULL')
print("Distinct Districts in PUBLISHED Articles:", cur.fetchone()[0])

cur.execute('SELECT "stateName", count(*) FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false AND "stateName" IS NOT NULL GROUP BY "stateName" ORDER BY count(*) DESC')
print("\nPublished Articles by State:")
for r in cur.fetchall():
    print(f"  {r[0]}: {r[1]}")

cur.close()
conn.close()
db.close()
