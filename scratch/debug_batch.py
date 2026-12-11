import asyncio, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from app.db.session import SessionLocal
from app.db.models import NewsSource
from app.discovery.providers import RSSFeedProvider

async def test():
    db = SessionLocal()
    sources = db.query(NewsSource).filter(NewsSource.isEnabled == True, NewsSource.sourceType == "RSS").limit(10).all()
    p = RSSFeedProvider()
    for s in sources:
        try:
            meta = await p.discover_with_meta(feed_url=s.feedUrl, source_name=s.name)
            print(f"{s.name}: status={meta.get('statusCode')}, items={len(meta.get('items', []))}")
        except Exception as e:
            print(f"{s.name}: EXCEPTION={e}")
    db.close()

asyncio.run(test())
