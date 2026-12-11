import os, re, sys
from pathlib import Path
sys.path.insert(0, r"d:\demo2\services\ai_engine")
import psycopg
from app.editorial.rewriter import rewrite_and_optimize_article, _token_bigram_overlap

db_url = [
    l.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
    for l in Path(r"d:\demo2\.env").read_text(encoding="utf-8").splitlines()
    if l.startswith("DATABASE_URL=")
][0]

conn = psycopg.connect(db_url)
cur = conn.cursor()
cur.execute('''
    SELECT id, title, "originalSourceTitle", "originalSourceContent", "districtName", "stateName", "countryCode", "realEstateCategory", "sourceName", "sourceUrl"
    FROM "Article"
    WHERE "isDeleted"=false AND status='DRAFT' AND "originalSourceTitle" IS NOT NULL
    ORDER BY "updatedDate" DESC
    LIMIT 40
''')
rows = cur.fetchall()
for aid, cur_t, orig_t, orig_c, dist, state, cc, re_cat, sname, surl in rows[:20]:
    old_ov = _token_bigram_overlap(orig_t, cur_t)
    rw = rewrite_and_optimize_article(
        raw_title=orig_t,
        raw_summary=orig_t,
        raw_html_or_text=orig_c or orig_t,
        source_name=sname or "Regional Wire",
        source_url=surl or "",
        category_name=re_cat or "Real Estate",
        state_name=state,
        district_name=dist,
        country_name="India" if (cc or "IN").upper() == "IN" else "Global",
        country_code=cc or "IN",
    )
    new_ov = _token_bigram_overlap(orig_t, rw.title)
    print(f"{aid}: ov {old_ov:.2f} -> {new_ov:.2f} | ORIG: {orig_t[:60]} | NEW: {rw.title[:70]}")
cur.close()
conn.close()
