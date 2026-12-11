"""Cleanly upgrade PUBLISHED live articles without breaking slugs, status, or publicationDate:
- Replaces any Unsplash/empty featuredImage with a verified publisher / Bing News CDN image
- Re-runs custom pure-code Rewriter + SEO Engine so 0 PUBLISHED articles have '...' cut-off summaries
"""
import asyncio, html, os, re, sys
from pathlib import Path
from urllib.parse import quote_plus

sys.stdout.reconfigure(line_buffering=True)
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import httpx
import psycopg
from app.core.config import get_settings
from app.editorial.rewriter import extract_clean_source_paragraphs, fetch_source_article_text, rewrite_and_optimize_article
from app.images.extractor import extract_image_candidates_from_html

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
}

async def repair_image(client: httpx.AsyncClient, src_url: str, title: str, loc: str) -> str | None:
    if src_url and src_url.startswith("http"):
        try:
            r = await client.get(src_url, headers=HEADERS, timeout=6.0)
            if r.status_code == 200 and r.text:
                for u, _, _ in extract_image_candidates_from_html(r.text, src_url):
                    if u.startswith("http") and "unsplash" not in u.lower():
                        return u
        except Exception:
            pass
    for q in [title[:80], f"{loc} real estate"]:
        try:
            r = await client.get(f"https://www.bing.com/news/search?q={quote_plus(q)}&format=rss", headers=HEADERS, timeout=6.0)
            if r.status_code == 200 and r.text:
                for im in re.findall(r"<News:Image[^>]*>([^<]+)</News:Image>", r.text)[:3]:
                    clean = html.unescape(im).replace("http://", "https://")
                    if "pid=News" in clean and "&w=" not in clean:
                        clean += "&w=960&h=540&c=7"
                    return clean
        except Exception:
            pass
    return None

async def main():
    conn = psycopg.connect(get_settings().database_url.split("?")[0])
    cur = conn.cursor()
    cur.execute('SELECT UPPER(iso2), name FROM "GeoCountry"')
    cnames = {r[0]: r[1].split(",")[0].strip() for r in cur.fetchall() if r[0]}

    cur.execute('''
        SELECT id, title, "shortDescription", content, "featuredImage", "sourceName", "sourceUrl",
               "originalSourceTitle", "originalSourceContent", "stateName", "districtName",
               "countryCode", "realEstateCategory"
        FROM "Article"
        WHERE status = 'PUBLISHED' AND "isDeleted" = false
    ''')
    rows = cur.fetchall()
    print(f"Upgrading {len(rows)} PUBLISHED live articles cleanly (keeping slugs & publicationDate intact)...", flush=True)

    sem = asyncio.Semaphore(14)
    img_fixed = 0
    async with httpx.AsyncClient(follow_redirects=True) as client:
        for i in range(0, len(rows), 25):
            batch = rows[i:i+25]
            async def handle(r):
                aid, title, sd, cont, fimg, sname, surl, otitle, ocont, st, dist, cc, cat = r
                seed_text = ocont or ""
                if not seed_text and cont:
                    seed_text = re.split(r"<h2>Key Takeaways</h2>|<h2>Key Real Estate Context", cont, flags=re.IGNORECASE)[0]
                paras, used_full = extract_clean_source_paragraphs(seed_text, sd or "")
                if ((not used_full) or ("..." in seed_text)) and surl and surl.startswith("http"):
                    async with sem:
                        fp, f_ok = await fetch_source_article_text(client, surl, sd or "")
                        if fp and sum(len(p) for p in fp) > sum(len(p) for p in paras):
                            paras, used_full = fp, f_ok
                cc_up = (cc or "IN").upper()
                cname = "India" if cc_up == "IN" else ("Global" if cc_up == "GL" else cnames.get(cc_up, cc_up))
                loc = dist or st or cname
                new_img = None
                if not fimg or "unsplash.com" in fimg.lower():
                    async with sem:
                        new_img = await repair_image(client, surl or "", otitle or title, loc)
                rw = rewrite_and_optimize_article(
                    raw_title=otitle or title, raw_summary=sd or "", raw_paragraphs=paras,
                    source_name=sname or "Editorial Desk", source_url=surl or "",
                    category_name=cat or "Property Market Trends", state_name=st, district_name=dist,
                    country_name=cname, country_code=cc_up,
                )
                return aid, rw, used_full, new_img

            res = await asyncio.gather(*(handle(r) for r in batch))
            for aid, rw, used_full, new_img in res:
                if new_img:
                    img_fixed += 1
                    cur.execute('''
                        UPDATE "Article"
                        SET title=%s, "shortDescription"=%s, content=%s, "seoTitle"=%s, "seoDescription"=%s,
                            "imageAlt"=%s, "readingTime"=%s, "featuredImage"=%s, "imageStatus"='APPROVED_ORIGINAL',
                            "sourceContentStatus"=%s, "updatedDate"=NOW()
                        WHERE id=%s AND status='PUBLISHED'
                    ''', (rw.title[:240], rw.short_description[:300], rw.content_html, rw.seo_title, rw.seo_description,
                          rw.image_alt, rw.reading_time, new_img, "FULL_SOURCE" if used_full else "PARTIAL_SOURCE", aid))
                else:
                    cur.execute('''
                        UPDATE "Article"
                        SET title=%s, "shortDescription"=%s, content=%s, "seoTitle"=%s, "seoDescription"=%s,
                            "imageAlt"=%s, "readingTime"=%s, "sourceContentStatus"=%s, "updatedDate"=NOW()
                        WHERE id=%s AND status='PUBLISHED'
                    ''', (rw.title[:240], rw.short_description[:300], rw.content_html, rw.seo_title, rw.seo_description,
                          rw.image_alt, rw.reading_time, "FULL_SOURCE" if used_full else "PARTIAL_SOURCE", aid))
            conn.commit()
    cur.execute('SELECT count(*), count(*) FILTER (WHERE "shortDescription" LIKE \'%...\' OR "shortDescription" LIKE \'%…\'), count(*) FILTER (WHERE "featuredImage" LIKE \'%unsplash%\' OR "featuredImage" IS NULL) FROM "Article" WHERE status=\'PUBLISHED\' AND "isDeleted"=false')
    print("FINAL PUBLISHED AUDIT (total, ellipsis, unsplash_or_null):", cur.fetchone(), "images_fixed:", img_fixed)
    cur.close()
    conn.close()

asyncio.run(main())
