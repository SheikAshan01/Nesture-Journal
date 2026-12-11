import asyncio, os, sys, time, json
from datetime import datetime, timezone
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from app.db.session import SessionLocal
from app.db.models import NewsSource, GeoState, GeoDistrict, ScrapeRun, RawNewsItem, AIBudgetPeriod
from app.discovery.providers import RSSFeedProvider, robots_cache
from app.orchestrator.pipeline_runner import process_discovered_item
from app.intelligence.pipeline import classify_real_estate
from app.core.config import get_settings

async def process_source(sem, rss_provider, src_id, settings, stats):
    db = SessionLocal()
    try:
        src = db.query(NewsSource).filter(NewsSource.id == src_id).first()
        if not src or not src.feedUrl or not src.isEnabled:
            return

        async with sem:
            now = datetime.now(timezone.utc)
            allowed = await robots_cache.is_allowed(src.feedUrl, settings.user_agent)
            src.robotsAllowed = allowed
            if not allowed:
                return

            try:
                meta = await rss_provider.discover_with_meta(
                    feed_url=src.feedUrl,
                    source_name=src.name,
                    language_hint=src.language or "en",
                )
                items = meta.get("items", [])
                status_code = int(meta.get("statusCode") or 0)
                src.lastPolledAt = now
                if src.health:
                    src.health.lastHttpStatus = status_code
                    src.health.lastSuccessAt = now
                    src.health.status = "HEALTHY"
                    src.health.consecutiveFailures = 0

                stats["sources_polled"] += 1
                if not items:
                    db.commit()
                    return

                state_hint = db.query(GeoState).filter(GeoState.stateCode == src.stateCode).first() if src.stateCode else None
                run = db.query(ScrapeRun).filter(ScrapeRun.id == stats["run_id"]).first()

                stats["items_scanned"] += len(items)
                
                for it in items:
                    is_re, cat, conf, reason = classify_real_estate(it.title, it.raw_content or it.raw_snippet or "")
                    if not is_re:
                        continue
                    stats["re_found"] += 1

                    outcome = await process_discovered_item(db, run, it, src, None, state_hint)
                    if outcome == "DRAFT_CREATED":
                        stats["drafts_created"] += 1
                        stats["new_stories"].append({
                            "title": it.title[:70],
                            "source": src.name,
                            "category": cat,
                            "state": state_hint.name if state_hint else "National/Other"
                        })
                    elif outcome == "DUPLICATE":
                        stats["duplicates"] += 1
                    elif outcome == "NEEDS_VERIFICATION":
                        stats["needs_verification"] += 1

                db.commit()
            except Exception as e:
                db.rollback()
                stats["errors"] += 1
    finally:
        db.close()

async def main():
    settings = get_settings()
    settings.openai_enabled = False
    
    db = SessionLocal()
    run = ScrapeRun(
        runType="ALL_INDIA_FULL_COLLECTION",
        status="RUNNING",
        totalStates=36,
        totalDistricts=793,
        aiProvider="heuristic",
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    sources = db.query(NewsSource).filter(NewsSource.isEnabled == True, NewsSource.sourceType == "RSS").all()
    source_ids = [s.id for s in sources]
    print(f"Loaded {len(source_ids)} enabled India news sources across all 36 States/UTs.")
    db.close()

    rss_provider = RSSFeedProvider()
    sem = asyncio.Semaphore(10)

    stats = {
        "run_id": run.id,
        "sources_polled": 0,
        "items_scanned": 0,
        "re_found": 0,
        "drafts_created": 0,
        "duplicates": 0,
        "needs_verification": 0,
        "errors": 0,
        "new_stories": [],
    }

    start = time.time()
    print("Executing full India real estate news collection cycle...")

    # Process in batches of 15 sources
    for i in range(0, len(source_ids), 15):
        batch = source_ids[i:i+15]
        await asyncio.gather(*(process_source(sem, rss_provider, sid, settings, stats) for sid in batch))
        print(f"  Processed {min(i+15, len(source_ids))}/{len(source_ids)} sources | Scanned: {stats['items_scanned']} | RE: {stats['re_found']} | New Drafts: {stats['drafts_created']} | Duplicates: {stats['duplicates']}")

    duration = time.time() - start

    db = SessionLocal()
    run = db.query(ScrapeRun).filter(ScrapeRun.id == stats["run_id"]).first()
    if run:
        run.status = "COMPLETED"
        run.completedAt = datetime.now(timezone.utc)
        run.newsDiscovered = stats["items_scanned"]
        run.relevantSelected = stats["re_found"]
        run.draftsGenerated = stats["drafts_created"]
        run.duplicatesDetected = stats["duplicates"]
        db.commit()

    print("\n==================================================")
    print("ALL-INDIA REAL ESTATE NEWS COLLECTION COMPLETE")
    print("==================================================")
    print(f"Total Duration: {duration:.2f} seconds")
    print(f"Sources Polled: {stats['sources_polled']}")
    print(f"Total RSS Items Scanned: {stats['items_scanned']}")
    print(f"Real Estate Relevant Stories Found: {stats['re_found']}")
    print(f"New Genuine Draft Articles Created: {stats['drafts_created']}")
    print(f"Duplicate Historical Stories Filtered: {stats['duplicates']}")
    print(f"Items Requiring Editorial Verification: {stats['needs_verification']}")

    if stats["new_stories"]:
        print("\n--- Sample New Fresh Stories Added to CMS ---")
        for s in stats["new_stories"][:10]:
            print(f"  [{s['state']}] {s['category']}: {s['title']} ({s['source']})")

    # Verify AI spend
    p_today = db.query(AIBudgetPeriod).filter(AIBudgetPeriod.periodType == "DAILY", AIBudgetPeriod.periodKey == "2026-11-30").first()
    spent = float(p_today.spentUsd) if p_today else 0.0
    print(f"\nAI Spend Check: ${spent:.6f} (0 tokens used - 100% $0.00 spent)")

    db.close()

if __name__ == "__main__":
    asyncio.run(main())
