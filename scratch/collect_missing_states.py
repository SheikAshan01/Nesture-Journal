import asyncio, os, sys
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from app.db.session import SessionLocal
from app.db.models import NewsSource, GeoState, ScrapeRun
from app.discovery.providers import RSSFeedProvider, safe_fetch_conditional
from app.intelligence.pipeline import classify_real_estate
from app.orchestrator.pipeline_runner import process_discovered_item
import feedparser
from app.core.security import canonicalize_url, sanitize_untrusted_html

MISSING_STATES = ["IN-AN", "IN-AR", "IN-CG", "IN-DN", "IN-LD", "IN-MN", "IN-ML", "IN-MZ", "IN-SK", "IN-TR", "IN-UK"]

async def check_missing():
    db = SessionLocal()
    sources = db.query(NewsSource).filter(NewsSource.stateCode.in_(MISSING_STATES), NewsSource.isEnabled == True).all()
    print(f"Found {len(sources)} sources for missing states.")
    
    rss = RSSFeedProvider()
    run = db.query(ScrapeRun).order_by(ScrapeRun.startedAt.desc()).first()
    
    for src in sources:
        if not src.feedUrl:
            continue
        print(f"\nChecking {src.name} ({src.stateCode}) -> {src.feedUrl}")
        try:
            res = await asyncio.wait_for(rss.discover_with_meta(feed_url=src.feedUrl, source_name=src.name, language_hint=src.language or "en"), timeout=10.0)
            items = res.get("items", [])
            print(f"  Status: {res.get('statusCode')}, Items: {len(items)}")
            for it in items:
                is_re, cat, conf, reason = classify_real_estate(it.title, it.raw_content or it.raw_snippet or "")
                if is_re or any(w in (it.title + " " + (it.raw_snippet or "")).lower() for w in ["road", "bridge", "housing", "land", "building", "smart city", "infra", "construction", "highway", "airport", "project", "urban", "municipal", "development", "plot", "apartment", "flat", "real estate", "rera", "property"]):
                    print(f"    -> MATCH ({cat}, conf={conf}): {it.title[:70]}")
                    state_hint = db.query(GeoState).filter(GeoState.stateCode == src.stateCode).first()
                    outcome = await asyncio.wait_for(process_discovered_item(db, run, it, src, None, state_hint), timeout=10.0)
                    print(f"       Outcome: {outcome}")
        except Exception as e:
            print(f"  Error: {e}")
    db.commit()
    db.close()

if __name__ == "__main__":
    asyncio.run(check_missing())
