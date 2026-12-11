"""Batch re-rewrite all DRAFT articles with high publisher wording overlap
using the upgraded pure-code Nesture rewriter ($0.00 cost).
Strictly preserves status = 'DRAFT' and leaves PUBLISHED / ARCHIVED untouched.
"""

import os
import re
import sys
import time
from pathlib import Path

sys.stdout.reconfigure(line_buffering=True)
sys.path.insert(0, r"d:\demo2\services\ai_engine")
os.chdir(r"d:\demo2\services\ai_engine")

import psycopg
from app.db.models import GeoCountry
from app.db.session import SessionLocal
from app.editorial.rewriter import _token_bigram_overlap, rewrite_and_optimize_article


def get_db_url() -> str:
    for line in Path(r"d:\demo2\.env").read_text(encoding="utf-8").splitlines():
        if line.startswith("DATABASE_URL="):
            return line.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
    raise RuntimeError("DATABASE_URL not found")


def strip_synthetic_prefix(text_val: str, dist: str | None) -> str:
    val = (text_val or "").strip()
    if dist and val:
        val = re.sub(
            rf"^{re.escape(dist)}(?:\s+(?:Property Market Trends|Residential Real Estate|Commercial Real Estate|Housing Projects|Infrastructure & Property|Regional Real Estate|RERA and Legal Updates|Government Housing Policies|Real Estate Investment|Smart Cities and Urban Development|Development|Real Estate))?:\s*",
            "",
            val,
            flags=re.IGNORECASE,
        ).strip()
    return val


def main():
    t0 = time.time()
    sa_db = SessionLocal()
    country_map = {
        c.iso2.upper(): c.name.split(",")[0].strip()
        for c in sa_db.query(GeoCountry).all()
    }
    sa_db.close()

    conn = psycopg.connect(get_db_url())
    cur = conn.cursor()
    cur.execute('''
        SELECT id, title, "originalSourceTitle", "originalSourceContent", content,
               "sourceName", "sourceUrl", "realEstateCategory",
               "stateName", "districtName", "countryCode"
        FROM "Article"
        WHERE "isDeleted" = false AND status = 'DRAFT'
    ''')
    rows = cur.fetchall()
    print(f"Loaded {len(rows)} active DRAFT articles for uniqueness check...", flush=True)

    before_high_title = 0
    before_high_body = 0
    after_high_title = 0
    after_high_body = 0
    upgraded = 0

    for idx, row in enumerate(rows, 1):
        (
            aid, cur_title, orig_title, orig_content, cur_content,
            source_name, source_url, re_cat, state_name, district_name, country_code,
        ) = row
        cc = (country_code or "IN").upper()
        cname = "India" if cc == "IN" else country_map.get(cc, "Global")

        raw_t = strip_synthetic_prefix(orig_title or cur_title or "", district_name)
        cur_body_txt = re.sub(r"<[^>]+>", " ", cur_content or "")
        orig_body_txt = (orig_content or "").strip()

        t_ov = _token_bigram_overlap(raw_t, cur_title or "") if raw_t else 0.0
        b_ov = _token_bigram_overlap(orig_body_txt[:800], cur_body_txt[:1200]) if len(orig_body_txt) > 60 else 0.0
        has_shapes = "shapes" in (cur_title or "").lower()

        if t_ov >= 0.45:
            before_high_title += 1
        if b_ov >= 0.45:
            before_high_body += 1

        # Re-process all DRAFTs with latest rewriter
        if False:
            continue

        rw = rewrite_and_optimize_article(
            raw_title=raw_t or (cur_title or ""),
            raw_summary=orig_body_txt[:500] or raw_t or "",
            raw_html_or_text=orig_body_txt or cur_body_txt or raw_t or "",
            source_name=source_name or "Regional Wire",
            source_url=source_url or "",
            category_name=re_cat or "Property Market Trends",
            state_name=state_name,
            district_name=district_name,
            country_name=cname,
            country_code=cc,
        )
        new_t_ov = _token_bigram_overlap(raw_t, rw.title) if raw_t else 0.0
        new_body_txt = re.sub(r"<[^>]+>", " ", rw.content_html or "")
        new_b_ov = _token_bigram_overlap(orig_body_txt[:800], new_body_txt[:1200]) if len(orig_body_txt) > 60 else 0.0

        if new_t_ov >= 0.45:
            after_high_title += 1
        if new_b_ov >= 0.45:
            after_high_body += 1

        cur.execute(
            '''UPDATE "Article"
               SET title = %s,
                   "shortDescription" = %s,
                   content = %s,
                   "seoTitle" = %s,
                   "seoDescription" = %s,
                   "readingTime" = %s,
                   "updatedDate" = NOW()
               WHERE id = %s AND status = 'DRAFT' ''',
            (
                rw.title[:240],
                rw.short_description[:300],
                rw.content_html,
                rw.seo_title[:70],
                rw.seo_description[:160],
                rw.reading_time,
                aid,
            ),
        )
        upgraded += 1
        if upgraded % 400 == 0:
            conn.commit()
            print(f"  Upgraded {upgraded}/{idx} DRAFTs in {time.time() - t0:.1f}s...", flush=True)

    conn.commit()
    cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted"=false AND status=\'DRAFT\' AND title LIKE \'%Shapes%\'')
    shapes_rem = cur.fetchone()[0]
    cur.close()
    conn.close()

    print(
        f"\nDONE in {time.time() - t0:.1f}s | Total DRAFTs: {len(rows)} | Upgraded: {upgraded}\n"
        f"High title overlap (>=0.45): {before_high_title} -> {after_high_title}\n"
        f"High body overlap (>=0.45): {before_high_body} -> {after_high_body}\n"
        f"Residual DRAFT 'Shapes' titles: {shapes_rem}",
        flush=True,
    )


if __name__ == "__main__":
    main()
