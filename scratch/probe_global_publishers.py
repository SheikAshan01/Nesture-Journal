import asyncio, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
import feedparser, httpx
from app.discovery.providers import robots_cache
from app.core.config import get_settings

CANDS = [
    ("NZ", "RNZ Business", "Oceania", "FINANCE", "https://www.rnz.co.nz/rss/business.xml"),
    ("NZ", "Interest NZ Property", "Oceania", "REALTY", "https://www.interest.co.nz/rss/property"),
    ("SA", "Arab News Economy", "Asia", "FINANCE", "https://www.arabnews.com/cat/4/rss.xml"),
    ("QA", "The Peninsula Qatar", "Asia", "GENERAL", "https://thepeninsulaqatar.com/feed/rss"),
    ("TR", "Daily Sabah Business", "Asia", "FINANCE", "https://www.dailysabah.com/rssFeed/business"),
    ("NG", "BusinessDay Nigeria", "Africa", "FINANCE", "https://businessday.ng/feed/"),
    ("NG", "Nairametrics Nigeria", "Africa", "FINANCE", "https://nairametrics.com/feed/"),
    ("EG", "Daily News Egypt", "Africa", "FINANCE", "https://www.dailynewsegypt.com/feed/"),
    ("KE", "Kenya Wallstreet", "Africa", "FINANCE", "https://kenyanwallstreet.com/feed/"),
    ("KR", "Korea Times Business", "Asia", "FINANCE", "https://www.koreatimes.co.kr/www/rss/biz.xml"),
    ("TH", "Bangkok Post Business", "Asia", "FINANCE", "https://www.bangkokpost.com/rss/data/business.xml"),
    ("VN", "VietnamPlus Business", "Asia", "FINANCE", "https://en.vietnamplus.vn/rss/business-12.rss"),
    ("PH", "BusinessWorld PH", "Asia", "FINANCE", "https://www.bworldonline.com/feed/"),
    ("ID", "Antara News Economy", "Asia", "FINANCE", "https://en.antaranews.com/rss/economy.xml"),
    ("MY", "Malay Mail Money", "Asia", "FINANCE", "https://www.malaymail.com/feed/rss/money"),
    ("CH", "Swissinfo Top News", "Europe", "GENERAL", "https://www.swissinfo.ch/eng/rss/top-news"),
    ("NL", "NL Times", "Europe", "GENERAL", "https://nltimes.nl/rssfeed2"),
    ("PL", "Notes from Poland", "Europe", "GENERAL", "https://notesfrompoland.com/feed/"),
    ("ES", "The Local Spain", "Europe", "GENERAL", "https://www.thelocal.es/feed/"),
    ("IT", "ANSA English", "Europe", "GENERAL", "https://www.ansa.it/english/news/english_nr_rss.xml"),
    ("BR", "Rio Times", "South America", "GENERAL", "https://www.riotimesonline.com/feed/"),
    ("AR", "Buenos Aires Herald", "South America", "GENERAL", "https://buenosairesherald.com/feed/"),
    ("CO", "Colombia Reports", "South America", "GENERAL", "https://colombiareports.com/feed/"),
    ("MX", "Mexico News Daily", "North America", "GENERAL", "https://mexiconewsdaily.com/feed/"),
    ("GLOBAL", "Knight Frank Intelligence", "Europe", "RESEARCH", "https://www.knightfrank.com/research/rss"),
    ("US", "Redfin News", "North America", "REALTY", "https://www.redfin.com/news/feed/"),
]

async def probe(sem, client, settings, iso2, name, cont, cat, url):
    async with sem:
        rob = await robots_cache.is_allowed(url, settings.user_agent)
        try:
            r = await client.get(url, headers={"User-Agent": settings.user_agent, "Accept": "*/*"})
            ent = 0
            tit = ""
            if r.status_code == 200 and r.text.strip():
                p = feedparser.parse(r.text)
                ent = len(p.entries)
                if ent > 0:
                    tit = getattr(p.entries[0], "title", "")[:55]
            ok = (r.status_code == 200 and rob and ent > 0)
            return ok, f"[{'PASS' if ok else 'FAIL'}|{iso2}] {name}: status={r.status_code}, robots={rob}, entries={ent}, title={tit!r}, url={url}"
        except Exception as e:
            return False, f"[FAIL|{iso2}] {name}: ERR={type(e).__name__}: {str(e)[:40]}, robots={rob}, url={url}"

async def main():
    settings = get_settings()
    sem = asyncio.Semaphore(12)
    async with httpx.AsyncClient(timeout=9.0, follow_redirects=True) as client:
        res = await asyncio.gather(*(probe(sem, client, settings, *c) for c in CANDS))
        for ok, line in res:
            print(line, flush=True)

asyncio.run(main())
