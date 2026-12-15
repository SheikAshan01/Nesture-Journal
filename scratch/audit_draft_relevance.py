"""Audit active DRAFT articles against Anti-Fake-News & strict real-estate relevance gates.
Quarantines unverified/fake/off-topic noise (status = 'ARCHIVED', relevanceStatus = 'IRRELEVANT').
Strictly leaves valid verified real-estate DRAFTs and ALL PUBLISHED articles untouched.
"""

import os
import re
import sys
from pathlib import Path

sys.path.insert(0, r"d:\demo2\services\ai_engine")
os.chdir(r"d:\demo2\services\ai_engine")

import psycopg
from app.orchestrator.pipeline_runner import (
    is_strict_real_estate_relevant,
    is_verified_real_news_item,
)


def get_db_url() -> str:
    for line in Path(r"d:\demo2\.env").read_text(encoding="utf-8").splitlines():
        if line.startswith("DATABASE_URL="):
            return line.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
    raise RuntimeError("DATABASE_URL not found")


def main() -> None:
    conn = psycopg.connect(get_db_url())
    cur = conn.cursor()
    cur.execute(
        '''
        SELECT id, title, "originalSourceTitle", "shortDescription", content, "sourceUrl", "sourceName"
        FROM "Article"
        WHERE "isDeleted" = false AND status = 'DRAFT'
        '''
    )
    rows = cur.fetchall()
    archived_ids: list[tuple[str, str, str]] = []
    for aid, title, orig_title, short_desc, content, source_url, source_name in rows:
        body_txt = re.sub(r"<[^>]+>", " ", content or "")
        check_title = (orig_title or title or "").strip()
        check_body = f"{short_desc or ''} {body_txt[:800]}".strip()

        ver_ok, ver_reason = is_verified_real_news_item(
            check_title, check_body, source_url or "", source_name or ""
        )
        if not ver_ok:
            archived_ids.append((aid, title or "", ver_reason))
            continue

        ok, reason = is_strict_real_estate_relevant(check_title, check_body)
        if not ok:
            ok2, _ = is_strict_real_estate_relevant(title or "", check_body)
            if not ok2:
                archived_ids.append((aid, title or "", reason))

    if archived_ids:
        for aid, _t, _r in archived_ids:
            cur.execute(
                '''
                UPDATE "Article"
                SET status = 'ARCHIVED',
                    "relevanceStatus" = 'IRRELEVANT',
                    "updatedDate" = NOW()
                WHERE id = %s AND status = 'DRAFT'
                ''',
                (aid,),
            )
        conn.commit()

    cur.execute(
        '''
        SELECT COUNT(*) FROM "Article"
        WHERE "isDeleted" = false AND status = 'DRAFT'
          AND ("sourceUrl" IS NULL OR "sourceUrl" !~ '^https?://')
        '''
    )
    bad_url_drafts = cur.fetchone()[0]
    cur.execute('SELECT status, count(*) FROM "Article" WHERE "isDeleted" = false GROUP BY status ORDER BY status')
    status_counts = cur.fetchall()
    cur.close()
    conn.close()

    print(f"Audited active DRAFTs: {len(rows)} | Quarantined: {len(archived_ids)} | Bad-URL DRAFTs remaining: {bad_url_drafts}")
    for aid, title, reason in archived_ids[:15]:
        print(f"  ARCHIVED {aid}: {title[:90]} [{reason}]")
    print(f"Article counts by status: {status_counts}")


if __name__ == "__main__":
    main()
