import asyncio, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
import feedparser, httpx
from app.discovery.providers import robots_cache
from app.core.config import get_settings

CANDS = [
    ("SA", "Saudi Gazette", "https://saudigazette.com.sa/rssFeed/12"),
    ("KE", "Capital FM Kenya Business", "https://www.capitalfm.co.ke/business/feed/"),
    ("CH", "The Local Switzerland", "https://www.thelocal.ch/feed/"),
    ("SE", "The Local Sweden", "https://www.thelocal.se/feed/"),
    ("KR", "Korea Herald Business", "https://www.koreaherald.com/common/rss_xml.php?ct=103"),
    ("IL", "Globes Israel", "https://en.globes.co.il/WebService/Rss/RssFeeder.asmx/FeederNode?iID=1725"),
]

async def main():
    settings = get_settings()
    async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
        for iso2, name, url in CANDS:
            rob = await robots_cache.is_allowed(url, settings.user_agent)
            try:
                r = await client.get(url, headers={"User-Agent": settings.user_agent, "Accept": "*/*"})
                ent = len(feedparser.parse(r.text).entries) if r.status_code == 200 else 0
                ok = r.status_code == 200 and rob and ent > 0
                print(f"[{'PASS' if ok else 'FAIL'}|{iso2}] {name}: status={r.status_code}, robots={rob}, entries={ent}, url={url}", flush=True)
            except Exception as e:
                print(f"[FAIL|{iso2}] {name}: ERR={type(e).__name__}", flush=True)

asyncio.run(main())
