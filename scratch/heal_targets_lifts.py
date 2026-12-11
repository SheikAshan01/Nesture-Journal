import os, sys
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import psycopg
from app.core.config import get_settings
from app.editorial.rewriter import extract_clean_source_paragraphs, rewrite_and_optimize_article

conn = psycopg.connect(get_settings().database_url.split("?")[0])
cur = conn.cursor()
cur.execute('SELECT UPPER(iso2), name FROM "GeoCountry"')
cnames = {r[0]: r[1].split(",")[0].strip() for r in cur.fetchall() if r[0]}

cur.execute('''
    SELECT id, title, "shortDescription", content, "sourceName", "sourceUrl",
           "originalSourceTitle", "originalSourceContent", "stateName", "districtName",
           "countryCode", "realEstateCategory", status
    FROM "Article"
    WHERE "isDeleted" = false AND status IN ('DRAFT', 'PUBLISHED')
      AND (title ~ '\\d+\\s+Targets\\b' OR title LIKE '%to Lifts%' OR title LIKE '%rolls out%Targets%')
''')
rows = cur.fetchall()
print(f"Healing {len(rows)} titles with numeric 'Targets' or 'to Lifts' pattern...", flush=True)
for r in rows:
    aid, title, sd, cont, sname, surl, otitle, ocont, st, dist, cc, cat, status = r
    paras, _ = extract_clean_source_paragraphs(ocont or cont or "", sd or "")
    cc_up = (cc or "IN").upper()
    cname = "India" if cc_up == "IN" else ("Global" if cc_up == "GL" else cnames.get(cc_up, cc_up))
    rw = rewrite_and_optimize_article(
        raw_title=otitle or title, raw_summary=sd or "", raw_paragraphs=paras,
        source_name=sname or "Regional Wire", source_url=surl or "",
        category_name=cat or "Property Market Trends", state_name=st, district_name=dist,
        country_name=cname, country_code=cc_up,
    )
    if s_slug := (otitle == "The Future of Real Estate, Clearly Told"):
        continue
    cur.execute('''
        UPDATE "Article"
        SET title=%s, "shortDescription"=%s, content=%s, "seoTitle"=%s, "seoDescription"=%s, "updatedDate"=NOW()
        WHERE id=%s
    ''', (rw.title[:240], rw.short_description[:300], rw.content_html, rw.seo_title, rw.seo_description, aid))
conn.commit()
print("Healed cleanly.")
cur.close()
conn.close()
