import os, re, sys
from pathlib import Path
sys.path.insert(0, r"d:\demo2\services\ai_engine")
os.chdir(r"d:\demo2\services\ai_engine")

import psycopg
from app.editorial.rewriter import rewrite_headline

db_url = [
    l.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
    for l in Path(r"d:\demo2\.env").read_text(encoding="utf-8").splitlines()
    if l.startswith("DATABASE_URL=")
][0]

conn = psycopg.connect(db_url)
cur = conn.cursor()
cur.execute('''
    SELECT id, title, "originalSourceTitle", "districtName", "stateName", "countryCode", "realEstateCategory"
    FROM "Article"
    WHERE "isDeleted"=false AND status='DRAFT' AND title LIKE '%Shapes%'
''')
rows = cur.fetchall()
for aid, title, orig_title, dist, state, cc, re_cat in rows:
    loc = dist or state or ("India" if (cc or "IN").upper() == "IN" else "Global")
    raw_t = (orig_title or "").strip()
    if raw_t:
        if dist:
            raw_t = re.sub(
                rf"^{re.escape(dist)}(?:\s+(?:Property Market Trends|Residential Real Estate|Commercial Real Estate|Housing Projects|Infrastructure & Property|Regional Real Estate|RERA and Legal Updates|Government Housing Policies|Real Estate Investment|Smart Cities and Urban Development|Development|Real Estate))?:\s*",
                "",
                raw_t,
                flags=re.IGNORECASE,
            ).strip()
        nt = rewrite_headline(raw_t, loc, re_cat or "Real Estate")
        if "shapes" in nt.lower():
            nt = re.sub(r"\s+Shapes\s+", " — ", nt)
    else:
        nt = re.sub(r"\s+Shapes\s+", " — ", title)
    new_seo = nt[:50].rsplit(" ", 1)[0].strip(" ,;:-") + " | Nesture Journal" if len(nt) > 50 else f"{nt} | Nesture Journal"
    cur.execute('UPDATE "Article" SET title=%s, "seoTitle"=%s WHERE id=%s', (nt[:240], new_seo[:70], aid))
    print("Cleaned:", aid, "->", nt)
conn.commit()
cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted"=false AND status=\'DRAFT\' AND title LIKE \'%Shapes%\'')
print("Final DRAFT Shapes count:", cur.fetchone()[0])
cur.close()
conn.close()
