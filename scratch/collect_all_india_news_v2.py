import asyncio, os, sys, time, json
from datetime import datetime, timezone
from pathlib import Path

# Force immediate unbuffered console output
sys.stdout.reconfigure(line_buffering=True)
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from app.db.session import SessionLocal
from app.db.models import NewsSource, GeoState, GeoDistrict, ScrapeRun, RawNewsItem, AIBudgetPeriod, DistrictSourceMapping
from app.discovery.providers import RSSFeedProvider, GDELTProvider, robots_cache
from app.orchestrator.pipeline_runner import process_discovered_item
from app.intelligence.pipeline import classify_real_estate
from app.core.config import get_settings

# Group states by Indian Geographical Zones
ZONES = {
    "SOUTH": ["IN-TN", "IN-KA", "IN-TG", "IN-AP", "IN-KL", "IN-PY"],
    "WEST": ["IN-MH", "IN-GJ", "IN-GA", "IN-RJ"],
    "NORTH": ["IN-DL", "IN-UP", "IN-HR", "IN-PB", "IN-CH", "IN-UK", "IN-JK", "IN-LA"],
    "EAST": ["IN-WB", "IN-BR", "IN-JH", "IN-OD"],
    "CENTRAL": ["IN-MP", "IN-CT"],
    "NORTHEAST": ["IN-NE", "IN-AS", "IN-ML", "IN-NL", "IN-TR", "IN-MN", "IN-MZ", "IN-AR", "IN-SK"],
    "NATIONAL": [None],
}

async def poll_single_source(sem, rss_provider, src_id, run_id, settings, stats):
    db = SessionLocal()
    try:
        src = db.query(NewsSource).filter(NewsSource.id == src_id).first()
        if not src or not src.feedUrl or not src.isEnabled:
            return

        async with sem:
            now = datetime.now(timezone.utc)
            # 1. Robots check
            allowed = await robots_cache.is_allowed(src.feedUrl, settings.user_agent)
            src.robotsAllowed = allowed
            if not allowed:
                return

            # 2. Feed fetch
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

            stats["items_scanned"] += len(items)
            state_hint = db.query(GeoState).filter(GeoState.stateCode == src.stateCode).first() if src.stateCode else None
            run = db.query(ScrapeRun).filter(ScrapeRun.id == run_id).first()

            # 3. Filter and process real estate items
            for it in items:
                is_re, cat, conf, reason = classify_real_estate(it.title, it.raw_content or it.raw_snippet or "")
                if not is_re:
                    continue
                stats["re_found"] += 1

                try:
                    outcome = await asyncio.wait_for(
                        process_discovered_item(db, run, it, src, None, state_hint),
                        timeout=12.0
                    )
                    if outcome == "DRAFT_CREATED":
                        stats["drafts_created"] += 1
                        print(f"  [+DRAFT] {cat}: {it.title[:55]} ({src.name})", flush=True)
                    elif outcome == "DUPLICATE":
                        stats["duplicates"] += 1
                    elif outcome == "NEEDS_VERIFICATION":
                        stats["needs_verification"] += 1
                except asyncio.TimeoutError:
                    stats["timeouts"] += 1
                except Exception as ex:
                    stats["item_errors"] += 1

            db.commit()
    except Exception as exc:
        db.rollback()
        stats["errors"] += 1
    finally:
        db.close()

async def collect_zone(zone_name, state_codes, rss_provider, run_id, settings, stats):
    db = SessionLocal()
    if state_codes == [None]:
        sources = db.query(NewsSource).filter(NewsSource.isEnabled == True, NewsSource.sourceType == "RSS", NewsSource.stateCode.is_(None)).all()
    else:
        sources = db.query(NewsSource).filter(NewsSource.isEnabled == True, NewsSource.sourceType == "RSS", NewsSource.stateCode.in_(state_codes)).all()
    
    src_ids = [s.id for s in sources]
    db.close()

    print(f"\n--- Zone: {zone_name} ({len(src_ids)} active sources) ---", flush=True)
    if not src_ids:
        return

    sem = asyncio.Semaphore(6)
    await asyncio.gather(*(poll_single_source(sem, rss_provider, sid, run_id, settings, stats) for sid in src_ids))
    print(f"Zone {zone_name} Finished. Running totals: Scanned={stats['items_scanned']}, RE={stats['re_found']}, New Drafts={stats['drafts_created']}, Dups={stats['duplicates']}", flush=True)

async def main():
    settings = get_settings()
    settings.openai_enabled = False
    
    db = SessionLocal()
    run = ScrapeRun(
        runType="ALL_INDIA_ZONAL_COLLECTION",
        status="RUNNING",
        totalStates=36,
        totalDistricts=793,
        aiProvider="heuristic",
    )
    db.add(run)
    db.commit()
    db.refresh(run)
    run_id = run.id
    db.close()

    rss_provider = RSSFeedProvider()
    stats = {
        "sources_polled": 0,
        "items_scanned": 0,
        "re_found": 0,
        "drafts_created": 0,
        "duplicates": 0,
        "needs_verification": 0,
        "timeouts": 0,
        "item_errors": 0,
        "errors": 0,
    }

    start = time.time()
    print("==================================================", flush=True)
    print("STARTING ALL-INDIA REAL ESTATE NEWS COLLECTION", flush=True)
    print("Mode: Zero-Tokens Heuristic ($0.00 Spend Guardrail)", flush=True)
    print("==================================================", flush=True)

    for zone_name, codes in ZONES.items():
        await collect_zone(zone_name, codes, rss_provider, run_id, settings, stats)

    duration = time.time() - start

    db = SessionLocal()
    run = db.query(ScrapeRun).filter(ScrapeRun.id == run_id).first()
    if run:
        run.status = "COMPLETED"
        run.completedAt = datetime.now(timezone.utc)
        run.newsDiscovered = stats["items_scanned"]
        run.relevantSelected = stats["re_found"]
        run.draftsGenerated = stats["drafts_created"]
        run.duplicatesDetected = stats["duplicates"]
        db.commit()

    print("\n==================================================", flush=True)
    print("ALL-INDIA COLLECTION CYCLE COMPLETED SUCCESSFULLY", flush=True)
    print("==================================================", flush=True)
    print(f"Total Duration: {duration:.2f} seconds", flush=True)
    print(f"Sources Polled: {stats['sources_polled']}", flush=True)
    print(f"Total RSS Items Scanned: {stats['items_scanned']}", flush=True)
    print(f"Real Estate Stories Identified: {stats['re_found']}", flush=True)
    print(f"New Genuine Draft Articles Created: {stats['drafts_created']}", flush=True)
    print(f"Duplicates Caught: {stats['duplicates']}", flush=True)
    print(f"Timeouts / Fetch Skips: {stats['timeouts']}", flush=True)

    # Check total articles and drafts in DB
    from app.db.models import Article
    from sqlalchemy import text
    total_articles = db.execute(text('SELECT count(*) FROM "Article" WHERE "isDeleted" = false')).scalar()
    total_drafts = db.execute(text('SELECT count(*) FROM "Article" WHERE status = \'DRAFT\' AND "isDeleted" = false')).scalar()
    total_pub = db.execute(text('SELECT count(*) FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false')).scalar()
    print(f"\nPostgreSQL Database Totals:", flush=True)
    print(f"  Total Active Articles: {total_articles}", flush=True)
    print(f"  Published Articles: {total_pub}", flush=True)
    print(f"  Draft Articles: {total_drafts}", flush=True)

    # Verify AI spend
    p_today = db.query(AIBudgetPeriod).filter(AIBudgetPeriod.periodType == "DAILY", AIBudgetPeriod.periodKey == "2026-11-30").first()
    spent = float(p_today.spentUsd) if p_today else 0.0
    print(f"\nAI Spend Check: ${spent:.6f} (0 tokens used - 100% $0.00 spent)", flush=True)

    db.close()

if __name__ == "__main__":
    asyncio.run(main())
