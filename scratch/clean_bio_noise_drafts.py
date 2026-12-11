import asyncio, os, sys
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import httpx
import psycopg
from app.core.config import get_settings
from app.editorial.rewriter import extract_clean_source_paragraphs, fetch_source_article_text, rewrite_and_optimize_article

async def main():
    conn = psycopg.connect(get_settings().database_url.split("?")[0])
    cur = conn.cursor()
    cur.execute('SELECT UPPER(iso2), name FROM "GeoCountry"')
    cnames = {r[0]: r[1].split(",")[0].strip() for r in cur.fetchall() if r[0]}
    cur.execute('''
        SELECT id, title, "shortDescription", content, "sourceName", "sourceUrl",
               "originalSourceTitle", "originalSourceContent", "stateName", "districtName",
               "countryCode", "realEstateCategory"
        FROM "Article"
        WHERE "isDeleted" = false AND status = 'DRAFT'
          AND (
            "shortDescription" ~* 'Before joining|Outside the newsroom|years? of experience in journalism|pic\\.twitter\\.com'
            OR "seoDescription" ~* 'Before joining|Outside the newsroom|pic\\.twitter\\.com|^(and|or|but) '
            OR LEFT("seoDescription", 1) ~ '[a-z]'
          )
    ''')
    rows = cur.fetchall()
    print(f"Targeted cleanup rows: {len(rows)}", flush=True)
    async with httpx.AsyncClient(follow_redirects=True) as client:
        for r in rows:
            aid, title, sd, cont, sname, surl, otitle, ocont, st, dist, cc, cat = r
            paras, used_full = extract_clean_source_paragraphs(ocont or cont or "", sd or "")
            if not paras and surl:
                paras, used_full = await fetch_source_article_text(client, surl, sd or "")
            cc_up = (cc or "IN").upper()
            cname = "India" if cc_up == "IN" else ("Global" if cc_up == "GL" else cnames.get(cc_up, cc_up))
            rw = rewrite_and_optimize_article(
                raw_title=otitle or title, raw_summary=sd or "", raw_paragraphs=paras,
                source_name=sname or "Regional Wire", source_url=surl or "",
                category_name=cat or "Property Market Trends", state_name=st, district_name=dist,
                country_name=cname, country_code=cc_up,
            )
            cur.execute('''
                UPDATE "Article"
                SET "shortDescription"=%s, content=%s, "seoTitle"=%s, "seoDescription"=%s, "updatedDate"=NOW()
                WHERE id=%s AND status='DRAFT'
            ''', (rw.short_description[:300], rw.content_html, rw.seo_title, rw.seo_description, aid))
    conn.commit()
    cur.close()
    conn.close()
    print("Targeted cleanup done.", flush=True)

asyncio.run(main())
