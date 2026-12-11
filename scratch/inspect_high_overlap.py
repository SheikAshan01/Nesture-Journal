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
    WHERE "isDeleted"=false AND status='DRAFT' AND "originalSourceTitle" IS NOT NULL
    ORDER BY "updatedDate" DESC
    LIMIT 30
''')
for aid, title, orig_t, orig_c, content in cur.fetchall()[:12]:
    t_ov = _token_bigram_overlap(orig_t, title)
    body_txt = re.sub(r"<[^>]+>", " ", content or "")
    b_ov = _token_bigram_overlap((orig_c or "")[:800], body_txt[:1200]) if orig_c else 0.0
    print(f"{aid} | t_ov={t_ov:.2f} b_ov={b_ov:.2f}")
    print("  ORIG_T:", orig_t[:100])
    print("  NEW_T :", title[:100])
    if orig_c:
        print("  ORIG_C:", orig_c[:160].replace("\n", " "))
        print("  NEW_B :", body_txt[:220].replace("\n", " "))
cur.close()
conn.close()
