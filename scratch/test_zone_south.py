import asyncio, os, sys, time
from datetime import datetime, timezone
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from app.db.session import SessionLocal
from app.db.models import NewsSource, GeoState, ScrapeRun
from app.discovery.providers import RSSFeedProvider, robots_cache
from app.orchestrator.pipeline_runner import process_discovered_item
from app.intelligence.pipeline import classify_real_estate
from app.core.config import get_settings

async def test_sources():
    db = SessionLocal()
    sources = db.query(NewsSource).filter(
        NewsSource.isEnabled == True,
        NewsSource.sourceType == "RSS",
        NewsSource.stateCode.in_(["IN-TN", "IN-KA", "IN-TG", "IN-AP", "IN-KL", "IN-PY"])
    ).all()
    run = db.query(ScrapeRun).order_by(ScrapeRun.startedAt.desc()).first()
    rss = RSSFeedProvider()
    settings = get_settings()

    print(f"Found {len(sources)} South sources.")
    for src in sources[:5]:
        t0 = time.time()
        print(f"\nFetching {src.name}...", flush=True)
        try:
            res = await rss.discover_with_meta(feed_url=src.feedUrl, source_name=src.name)
            items = res.get("items", [])
            print(f"  Got {len(items)} items in {time.time() - t0:.2f}s", flush=True)
            re_items = []
            for it in items:
                is_re, cat, conf, reason = classify_real_estate(it.title, it.raw_content or it.raw_snippet or "")
                if is_re:
                    re_items.append((it, cat, conf))
            print(f"  RE items: {len(re_items)}", flush=True)
            for it, cat, conf in re_items:
                print(f"    -> [{cat}] {it.title[:60]} (conf={conf})", flush=True)
                outcome = await asyncio.wait_for(
                    process_discovered_item(db, run, it, src, None, None),
                    timeout=10.0
                )
                print(f"    => Outcome: {outcome}", flush=True)
        except Exception as e:
            print(f"  Error: {e}", flush=True)
    db.close()

if __name__ == "__main__":
    asyncio.run(test_sources())
