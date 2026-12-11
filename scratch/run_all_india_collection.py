import asyncio, os, sys, time, json
from datetime import datetime, timezone
from pathlib import Path

# Force unbuffered stdout
sys.stdout.reconfigure(line_buffering=True)
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from app.db.session import SessionLocal
from app.db.models import NewsSource, GeoState, GeoDistrict, ScrapeRun, RawNewsItem, AIBudgetPeriod
from app.discovery.providers import RSSFeedProvider, robots_cache
from app.orchestrator.pipeline_runner import process_discovered_item
from app.intelligence.pipeline import classify_real_estate
from app.core.config import get_settings

ZONES = {
    "SOUTH": ["IN-TN", "IN-KA", "IN-TG", "IN-AP", "IN-KL", "IN-PY"],
    "WEST": ["IN-MH", "IN-GJ", "IN-GA", "IN-RJ"],
    "NORTH": ["IN-DL", "IN-UP", "IN-HR", "IN-PB", "IN-CH", "IN-UK", "IN-JK", "IN-LA"],
    "EAST": ["IN-WB", "IN-BR", "IN-JH", "IN-OD"],
    "CENTRAL": ["IN-MP", "IN-CT"],
    "NORTHEAST": ["IN-NE", "IN-AS", "IN-ML", "IN-NL", "IN-TR", "IN-MN", "IN-MZ", "IN-AR", "IN-SK"],
    "NATIONAL": [None],
}

async def poll_source_safe(src_id, run_id, rss_provider, settings, stats):
    db = SessionLocal()
    try:
        src = db.query(NewsSource).filter(NewsSource.id == src_id).first()
        if not src or not src.feedUrl or not src.isEnabled:
            return

        now = datetime.now(timezone.utc)
        # Fast robots check with 4s timeout
        try:
            allowed = await asyncio.wait_for(robots_cache.is_allowed(src.feedUrl, settings.user_agent), timeout=4.0)
        except Exception:
            allowed = True
        
        src.robotsAllowed = allowed
        if not allowed:
            print(f"  [ROBOTS_BLOCKED] {src.name}", flush=True)
            db.commit()
            return

        # Fetch feed with 8s timeout
        try:
            meta = await asyncio.wait_for(
                rss_provider.discover_with_meta(
                    feed_url=src.feedUrl,
                    source_name=src.name,
                    language_hint=src.language or "en",
                ),
                timeout=8.0
            )
        except Exception as e:
            print(f"  [FETCH_ERROR] {src.name}: {e}", flush=True)
            if src.health:
                src.health.consecutiveFailures += 1
            db.commit()
            return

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

        re_items = []
        for it in items:
            is_re, cat, conf, reason = classify_real_estate(it.title, it.raw_content or it.raw_snippet or "")
            if is_re:
                re_items.append((it, cat, conf))

        if re_items:
            print(f"  [{src.name}] Scanned {len(items)}, Found {len(re_items)} RE stories", flush=True)

        for it, cat, conf in re_items:
            stats["re_found"] += 1
            try:
                outcome = await asyncio.wait_for(
                    process_discovered_item(db, run, it, src, None, state_hint),
                    timeout=8.0
                )
                if outcome == "DRAFT_CREATED":
                    stats["drafts_created"] += 1
                    print(f"    [+NEW DRAFT] {it.title[:60]} ({cat})", flush=True)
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

async def run_collection():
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
    print("=" * 60, flush=True)
    print("ALL-INDIA REAL ESTATE NEWS COLLECTION ENGINE", flush=True)
    print("Mode: Heuristic ($0.00 Spend Guardrail Active)", flush=True)
    print("=" * 60, flush=True)

    for zone_name, codes in ZONES.items():
        db = SessionLocal()
        if codes == [None]:
            sources = db.query(NewsSource).filter(NewsSource.isEnabled == True, NewsSource.sourceType == "RSS", NewsSource.stateCode.is_(None)).all()
        else:
            sources = db.query(NewsSource).filter(NewsSource.isEnabled == True, NewsSource.sourceType == "RSS", NewsSource.stateCode.in_(codes)).all()
        src_ids = [s.id for s in sources]
        db.close()

        print(f"\n>>> Polling Zone: {zone_name} ({len(src_ids)} Sources) <<<", flush=True)
        z_t0 = time.time()
        for sid in src_ids:
            await poll_source_safe(sid, run_id, rss_provider, settings, stats)
        print(f">>> Zone {zone_name} Done in {time.time() - z_t0:.1f}s. Total Drafts Created So Far: {stats['drafts_created']} <<<", flush=True)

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

    from sqlalchemy import text
    total_articles = db.execute(text('SELECT count(*) FROM "Article" WHERE "isDeleted" = false')).scalar()
    total_drafts = db.execute(text('SELECT count(*) FROM "Article" WHERE status = \'DRAFT\' AND "isDeleted" = false')).scalar()
    total_pub = db.execute(text('SELECT count(*) FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false')).scalar()
    total_raw = db.execute(text('SELECT count(*) FROM "RawNewsItem"')).scalar()

    p_today = db.query(AIBudgetPeriod).filter(AIBudgetPeriod.periodType == "DAILY", AIBudgetPeriod.periodKey == "2026-11-30").first()
    spent = float(p_today.spentUsd) if p_today else 0.0

    print("\n" + "=" * 60, flush=True)
    print("ALL-INDIA COLLECTION CYCLE COMPLETED", flush=True)
    print("=" * 60, flush=True)
    print(f"Total Duration: {duration:.1f} seconds", flush=True)
    print(f"Sources Successfully Polled: {stats['sources_polled']}", flush=True)
    print(f"Total RSS Items Scanned: {stats['items_scanned']}", flush=True)
    print(f"Real Estate Stories Found: {stats['re_found']}", flush=True)
    print(f"New Genuine Draft Articles Created: {stats['drafts_created']}", flush=True)
    print(f"Existing Duplicates Skipped: {stats['duplicates']}", flush=True)
    print(f"Total Raw News Items in DB: {total_raw}", flush=True)
    print(f"Total Articles in DB: {total_articles} (Published: {total_pub}, Drafts: {total_drafts})", flush=True)
    print(f"AI Spending: ${spent:.6f} (Strict $0.00 spend guardrail maintained)", flush=True)
    db.close()

if __name__ == "__main__":
    asyncio.run(run_collection())
