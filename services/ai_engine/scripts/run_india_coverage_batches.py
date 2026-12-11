"""Controlled India-wide 763-district discovery rollout (zero OpenAI spend, truthful status tracking)."""

import asyncio
import json
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import get_settings
from app.core.security import canonicalize_url
from app.db.models import DiscoveryQuery, GeoDistrict, GeoState, RawNewsItem, ScrapeRun
from app.db.session import SessionLocal
from app.discovery.providers import RSSFeedProvider, safe_fetch_text
from app.geography.query_builder import build_district_queries
from app.intelligence.pipeline import analyze_news_item, compute_content_hash
from app.translation.translator import detect_language


async def scan_one_district(sem: asyncio.Semaphore, dist_id: str) -> dict:
    async with sem:
        db = SessionLocal()
        try:
            dist = db.query(GeoDistrict).filter(GeoDistrict.id == dist_id).first()
            if not dist:
                return {"status": "SKIP"}
            state = db.query(GeoState).filter(GeoState.id == dist.stateId).first()
            if not state:
                return {"status": "SKIP"}

            now = datetime.now(timezone.utc)
            queries = build_district_queries(dist, state, max_queries=1)
            q_spec = queries[0]

            dq = (
                db.query(DiscoveryQuery)
                .filter(DiscoveryQuery.districtId == dist.id, DiscoveryQuery.templateKey == q_spec["templateKey"])
                .first()
            )
            if not dq:
                dq = DiscoveryQuery(
                    districtId=dist.id,
                    language=q_spec["language"],
                    templateKey=q_spec["templateKey"],
                    queryText=q_spec["queryText"],
                    hitCount=0,
                )
                db.add(dq)
            dq.lastExecutedAt = now

            # Fast Google News India RSS check with explicit HTTP status check
            from urllib.parse import quote_plus
            rss_url = (
                f"https://news.google.com/rss/search?q={quote_plus(q_spec['queryText'])}"
                f"&hl=en-IN&gl=IN&ceid=IN:en"
            )
            xml_text, status_code = await safe_fetch_text(rss_url, ["news.google.com"])
            if not xml_text or status_code >= 400 or status_code == 0:
                dist.consecutiveFailures += 1
                dist.scanStatus = "SOURCE_FAILURE"
                dist.lastScannedAt = now
                dist.lastError = f"HTTP {status_code}"
                dist.nextRetryAt = now + timedelta(minutes=15)
                db.commit()
                return {"status": "SOURCE_FAILURE", "state": state.name, "discovered": 0, "relevant": 0, "dup": 0}

            import feedparser
            from app.core.security import sanitize_untrusted_html
            parsed = feedparser.parse(xml_text)
            entries = parsed.entries[:2]
            dq.hitCount = (dq.hitCount or 0) + len(entries)

            discovered = 0
            relevant = 0
            dups = 0
            for entry in entries:
                link = getattr(entry, "link", "") or ""
                title = sanitize_untrusted_html(getattr(entry, "title", "") or "")
                if not link or not title:
                    continue
                canon = canonicalize_url(link)
                existing = (
                    db.query(RawNewsItem)
                    .filter((RawNewsItem.sourceUrl == link) | (RawNewsItem.canonicalUrl == canon))
                    .first()
                )
                if existing:
                    dups += 1
                    continue
                summary = sanitize_untrusted_html(getattr(entry, "summary", "") or "")
                c_hash = compute_content_hash(title, summary)
                if db.query(RawNewsItem).filter(RawNewsItem.contentHash == c_hash).first():
                    dups += 1
                    continue

                intel = await analyze_news_item(
                    db=db,
                    title=title,
                    content=summary or title,
                    canonical_url=canon,
                    source_credibility=0.75,
                    published_at=now,
                    hint_district=dist,
                    hint_state=state,
                )
                discovered += 1
                is_rel = bool(intel.is_real_estate and not intel.is_duplicate)
                if is_rel:
                    relevant += 1
                elif intel.is_duplicate:
                    dups += 1

                db.add(
                    RawNewsItem(
                        districtId=dist.id,
                        clusterId=intel.cluster_id,
                        sourceUrl=link,
                        canonicalUrl=canon,
                        title=title[:480],
                        rawContent=summary,
                        rawSnippet=summary[:500],
                        detectedLanguage=detect_language(title),
                        publishedAt=now,
                        contentHash=c_hash,
                        isDuplicate=intel.is_duplicate,
                        isRelevant=is_rel,
                        relevanceReason=intel.relevance_reason,
                        importanceScore=intel.overall_importance,
                        status="RELEVANT" if is_rel else "EXCLUDED",
                    )
                )

            dist.lastScannedAt = now
            dist.lastSuccessAt = now
            dist.consecutiveFailures = 0
            dist.lastError = None
            dist.scanStatus = "NEWS_FOUND" if relevant > 0 else "NO_NEWS_FOUND"
            db.commit()
            return {
                "status": dist.scanStatus,
                "state": state.name,
                "discovered": discovered,
                "relevant": relevant,
                "dup": dups,
            }
        except Exception as exc:
            db.rollback()
            return {"status": "SOURCE_FAILURE", "state": "Unknown", "error": str(exc)[:120], "discovered": 0, "relevant": 0, "dup": 0}
        finally:
            db.close()


async def main():
    settings = get_settings()
    settings.openai_enabled = False  # Guarantee $0.00 OpenAI spend during bulk coverage sweep

    db = SessionLocal()
    pending_ids = [
        d.id
        for d in db.query(GeoDistrict)
        .filter(
            GeoDistrict.isActive == True,  # noqa: E712
            GeoDistrict.scanStatus.in_(["PENDING", "PROCESSING", "SCANNING", "FAILED", "RETRY_SCHEDULED", "SOURCE_FAILURE"]),
        )
        .order_by(GeoDistrict.stateId.asc(), GeoDistrict.name.asc())
        .all()
    ]
    db.close()

    print(f"Total districts queued for controlled nationwide rollout: {len(pending_ids)}")
    batch_size = 80
    sem = asyncio.Semaphore(8)

    for idx in range(0, len(pending_ids), batch_size):
        batch = pending_ids[idx : idx + batch_size]
        t0 = time.time()
        results = await asyncio.gather(*(scan_one_district(sem, did) for did in batch))
        elapsed = round(time.time() - t0, 1)

        states_set = {r.get("state", "?") for r in results}
        news_found = sum(1 for r in results if r["status"] == "NEWS_FOUND")
        no_news = sum(1 for r in results if r["status"] == "NO_NEWS_FOUND")
        failed = sum(1 for r in results if r["status"] == "SOURCE_FAILURE")
        disc = sum(r.get("discovered", 0) for r in results)
        rel = sum(r.get("relevant", 0) for r in results)
        dup = sum(r.get("dup", 0) for r in results)

        print(
            f"Batch {idx // batch_size + 1}: districts={len(batch)} states={len(states_set)} "
            f"NEWS_FOUND={news_found} NO_NEWS_FOUND={no_news} FAILED={failed} "
            f"discovered={disc} relevant={rel} dup={dup} time={elapsed}s",
            flush=True,
        )
        await asyncio.sleep(0.5)


if __name__ == "__main__":
    asyncio.run(main())
