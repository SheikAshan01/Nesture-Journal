import os, re, sys
from pathlib import Path
sys.path.insert(0, r"d:\demo2\services\ai_engine")
import psycopg
from app.editorial.rewriter import _token_bigram_overlap

db_url = [
    l.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
    for l in Path(r"d:\demo2\.env").read_text(encoding="utf-8").splitlines()
    if l.startswith("DATABASE_URL=")
][0]

conn = psycopg.connect(db_url)
cur = conn.cursor()
cur.execute('''
    SELECT id, title, "originalSourceTitle", "originalSourceContent", content
    FROM "Article"
    WHERE "isDeleted"=false AND status='DRAFT'
''')
rows = cur.fetchall()
high_title = 0
high_body = 0
for aid, title, orig_t, orig_c, content in rows:
    if orig_t and _token_bigram_overlap(orig_t, title) >= 0.45:
        high_title += 1
    body_txt = re.sub(r"<[^>]+>", " ", content or "")
    if orig_c and len(orig_c) > 60 and _token_bigram_overlap(orig_c[:800], body_txt[:1200]) >= 0.45:
        high_body += 1

print(f"Total DRAFTs: {len(rows)} | High title overlap (>=0.45): {high_title} | High body overlap (>=0.45): {high_body}")
cur.close()
conn.close()
