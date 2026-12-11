"""Upgrade existing DRAFT articles through the pure-code Custom Rewriter & SEO Engine.

- Uses ZERO external AI models or API keys ($0.00 cost).
- Never publishes or modifies PUBLISHED/ARCHIVED articles (strictly updates DRAFT rows).
- Preserves existing slugs so bookmarks/previews never break; upgrades headline, multi-section
  editorial HTML, seoTitle, seoDescription, shortDescription, imageAlt, readingTime, and SEO tags.
"""

import asyncio
import os
import re
import sys
import time
import uuid
from pathlib import Path

sys.stdout.reconfigure(line_buffering=True)
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import httpx
import psycopg
from app.core.config import get_settings
from app.editorial.rewriter import (
    extract_clean_source_paragraphs,
    fetch_source_article_text,
    rewrite_and_optimize_article,
)


def _upsert_tags(cur, article_id: str, tags: list[str]):
    for raw_tag in tags[:8]:
        tag_name = (raw_tag or "").strip()[:55]
        if not tag_name:
            continue
        t_slug = re.sub(r"[^a-z0-9]+", "-", tag_name.lower()).strip("-")[:60]
        if not t_slug:
            continue
        cur.execute('SELECT id FROM "Tag" WHERE slug = %s OR name = %s LIMIT 1', (t_slug, tag_name))
        row = cur.fetchone()
        if row:
            tag_id = row[0]
        else:
            tag_id = f"tag_{uuid.uuid4().hex[:18]}"
            cur.execute(
                'INSERT INTO "Tag" (id, name, slug, "createdAt") VALUES (%s, %s, %s, NOW()) ON CONFLICT DO NOTHING',
                (tag_id, tag_name, t_slug),
            )
            cur.execute('SELECT id FROM "Tag" WHERE slug = %s LIMIT 1', (t_slug,))
            r2 = cur.fetchone()
            tag_id = r2[0] if r2 else tag_id
        cur.execute(
            'INSERT INTO "ArticleTag" ("articleId", "tagId") VALUES (%s, %s) ON CONFLICT DO NOTHING',
            (article_id, tag_id),
        )


async def process_draft(client: httpx.AsyncClient, sem: asyncio.Semaphore, row, country_names: dict[str, str]):
    (
        aid, title, short_desc, content, src_name, src_url,
        orig_title, orig_content, state_name, dist_name, cc, re_cat
    ) = row
    seed_text = orig_content or ""
    if not seed_text and content:
        # Remove previously generated editorial boilerplate sections if seeding from existing HTML
        seed_text = re.split(r"<h2>Key Takeaways</h2>|<h2>Key Real Estate Context", content, flags=re.IGNORECASE)[0]
    paras, used_full = extract_clean_source_paragraphs(seed_text, short_desc or "")

    needs_live_fetch = (not used_full) or ("..." in seed_text) or ("Posted by" in seed_text)
    if needs_live_fetch and src_url and src_url.startswith("http"):
        async with sem:
            fetched_paras, fetched_full = await fetch_source_article_text(client, src_url, short_desc or "")
            if fetched_paras and sum(len(p) for p in fetched_paras) > sum(len(p) for p in paras):
                paras = fetched_paras
                used_full = fetched_full

    cc_up = (cc or "IN").upper()
    c_name = "India" if cc_up == "IN" else ("Global" if cc_up == "GL" else country_names.get(cc_up, cc_up))
    rw = rewrite_and_optimize_article(
        raw_title=orig_title or title,
        raw_summary=short_desc or "",
        raw_paragraphs=paras,
        source_name=src_name or "Regional Wire",
        source_url=src_url or "",
        category_name=re_cat or "Property Market Trends",
        state_name=state_name,
        district_name=dist_name,
        country_name=c_name,
        country_code=cc_up,
    )
    return aid, orig_title or title, rw, used_full


async def main():
    t0 = time.time()
    db_url = get_settings().database_url.split("?")[0]
    conn = psycopg.connect(db_url)
    cur = conn.cursor()

    cur.execute('SELECT UPPER(iso2), name FROM "GeoCountry"')
    country_names = {r[0]: r[1].split(",")[0].strip() for r in cur.fetchall() if r[0]}

    cur.execute('''
        SELECT id, title, "shortDescription", content, "sourceName", "sourceUrl",
               "originalSourceTitle", "originalSourceContent", "stateName", "districtName",
               "countryCode", "realEstateCategory"
        FROM "Article"
        WHERE "isDeleted" = false
          AND status = 'DRAFT'
        ORDER BY "updatedDate" DESC
    ''')
    rows = cur.fetchall()
    print(f"Found {len(rows)} DRAFT articles to upgrade with custom Rewriter + SEO Engine...", flush=True)

    sem = asyncio.Semaphore(16)
    upgraded = 0
    full_sources = 0

    async with httpx.AsyncClient(follow_redirects=True) as client:
        for i in range(0, len(rows), 50):
            batch = rows[i:i+50]
            results = await asyncio.gather(*(process_draft(client, sem, r, country_names) for r in batch))
            for aid, otitle, rw, used_full in results:
                if used_full:
                    full_sources += 1
                cur.execute('''
                    UPDATE "Article"
                    SET title = %s,
                        "shortDescription" = %s,
                        content = %s,
                        "seoTitle" = %s,
                        "seoDescription" = %s,
                        "imageAlt" = %s,
                        "readingTime" = %s,
                        "originalSourceTitle" = COALESCE("originalSourceTitle", %s),
                        "originalSourceContent" = CASE
                            WHEN "originalSourceContent" IS NULL OR LENGTH("originalSourceContent") < 120 THEN %s
                            ELSE "originalSourceContent"
                        END,
                        "sourceContentStatus" = %s,
                        "isAiGenerated" = false,
                        "updatedDate" = NOW()
                    WHERE id = %s AND status = 'DRAFT'
                ''', (
                    rw.title[:240],
                    rw.short_description[:300],
                    rw.content_html,
                    rw.seo_title,
                    rw.seo_description,
                    rw.image_alt,
                    rw.reading_time,
                    otitle[:380],
                    rw.extracted_source_text,
                    "FULL_SOURCE" if used_full else "PARTIAL_SOURCE",
                    aid,
                ))
                _upsert_tags(cur, aid, rw.tags)
                upgraded += 1
            conn.commit()
            print(f"  Upgraded {min(i+50, len(rows))}/{len(rows)} drafts (full_source={full_sources}) | {time.time()-t0:.1f}s", flush=True)

    cur.execute('SELECT status, count(*) FROM "Article" WHERE "isDeleted" = false GROUP BY status ORDER BY status')
    print(f"\nDONE in {time.time()-t0:.1f}s | Status Counts: {cur.fetchall()}", flush=True)
    cur.close()
    conn.close()


if __name__ == "__main__":
    asyncio.run(main())
