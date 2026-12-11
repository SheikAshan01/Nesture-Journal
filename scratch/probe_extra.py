import asyncio, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
import feedparser, httpx
from app.discovery.providers import robots_cache
from app.core.config import get_settings

EXTRA = [
    ("IN:ml", "Oneindia Malayalam", "https://malayalam.oneindia.com/rss/feeds/oneindia-malayalam-fb.xml"),
    ("IN:kn", "Oneindia Kannada", "https://kannada.oneindia.com/rss/feeds/oneindia-kannada-fb.xml"),
    ("IN:te", "Oneindia Telugu", "https://telugu.oneindia.com/rss/feeds/oneindia-telugu-fb.xml"),
    ("IN:hi", "Oneindia Hindi", "https://hindi.oneindia.com/rss/feeds/hindi-news-fb.xml"),
    ("WW:AU", "ABC News Australia Business", "https://www.abc.net.au/news/feed/51892/rss.xml"),
    ("WW:JP", "NHK World Business", "https://www3.nhk.or.jp/rss/news/cat5.xml"),
    ("WW:SG", "EdgeProp Singapore", "https://www.edgeprop.sg/rss.xml"),
    ("WW:BR", "MercoPress", "https://en.mercopress.com/rss"),
]

async def main():
    settings = get_settings()
    async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
        for tag, name, url in EXTRA:
            rob = await robots_cache.is_allowed(url, settings.user_agent)
            try:
                r = await client.get(url, headers={"User-Agent": settings.user_agent, "Accept": "*/*"})
                ent = len(feedparser.parse(r.text).entries) if r.status_code == 200 else 0
                print(f"[{tag}] {name}: status={r.status_code}, robots={rob}, entries={ent}, url={url}", flush=True)
            except Exception as e:
                print(f"[{tag}] {name}: ERR={type(e).__name__}", flush=True)

asyncio.run(main())
