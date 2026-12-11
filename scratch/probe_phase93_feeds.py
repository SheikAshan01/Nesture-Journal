import asyncio, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
import feedparser, httpx
from app.discovery.providers import robots_cache
from app.core.config import get_settings

CANDS = [
    # India special focus (Ladakh, DNHDD, Lakshadweep, Uttarakhand, PropNewsTime alternatives)
    ("IN-LA", "Reach Ladakh", "https://www.reachladakh.com/feed"),
    ("IN-LA", "Ladakh Times", "https://ladakhtimes.com/feed/"),
    ("IN-LA", "Daily Excelsior (JK/LA)", "https://www.dailyexcelsior.com/feed/"),
    ("IN-LA", "State Times (JK/LA)", "https://statetimes.in/feed/"),
    ("IN-LA", "Google News Ladakh RE", "https://news.google.com/rss/search?q=Ladakh+infrastructure+OR+housing+OR+real+estate&hl=en-IN&gl=IN&ceid=IN:en"),
    ("IN-LD", "Google News Lakshadweep", "https://news.google.com/rss/search?q=Lakshadweep+infrastructure+OR+housing+OR+development&hl=en-IN&gl=IN&ceid=IN:en"),
    ("IN-38", "Google News DNHDD", "https://news.google.com/rss/search?q=Dadra+Nagar+Haveli+OR+Daman+Diu+OR+Silvassa+infrastructure+housing&hl=en-IN&gl=IN&ceid=IN:en"),
    ("IN-UK", "Amar Ujala Uttarakhand", "https://www.amarujala.com/rss/uttarakhand.xml"),
    ("IN-UK", "Pioneer Dehradun", "https://www.dailypioneer.com/rss/dehradun.xml"),
    ("IN-PAN", "Moneycontrol Business", "https://www.moneycontrol.com/rss/business.xml"),
    ("IN-PAN", "Housing.com News", "https://housing.com/news/feed/"),
    ("IN-PAN", "Magicbricks News", "https://www.magicbricks.com/blog/feed"),
    ("IN-PAN", "99acres Articles", "https://www.99acres.com/articles/feed"),
    ("IN-PAN", "PropTiger News", "https://www.proptiger.com/guide/feed"),
    ("IN-PAN", "PIB Press Releases", "https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3"),
    # Worldwide priority targets
    ("OM", "Times of Oman", "https://timesofoman.com/feed"),
    ("OM", "Oman Observer", "https://omanobserver.om/rssFeed/home"),
    ("KW", "Times Kuwait", "https://timeskuwait.com/feed"),
    ("SA", "Argaam Saudi", "https://www.argaam.com/en/rss/news"),
    ("SA", "Zawya MENA Real Estate", "https://www.zawya.com/rss/en/real-estate"),
    ("QA", "Qatar Tribune", "https://www.qatar-tribune.com/rss"),
    ("BH", "News of Bahrain", "https://www.newsofbahrain.com/rss.xml"),
    ("ID", "Jakarta Globe", "https://jakartaglobe.id/rss/news"),
    ("KR", "Yonhap News English", "https://en.yna.co.kr/RSS/news.xml"),
    ("KR", "Korea Bizwire", "http://koreabizwire.com/feed"),
    ("NO", "The Local Norway", "https://www.thelocal.no/feed/"),
    ("DK", "The Local Denmark", "https://www.thelocal.dk/feed/"),
    ("FI", "Helsinki Times", "https://www.helsinkitimes.fi/?format=feed&type=rss"),
    ("CZ", "Prague Morning", "https://praguemorning.cz/feed/"),
    ("HU", "Hungary Today", "https://hungarytoday.hu/feed/"),
    ("RO", "Romania Insider", "https://www.romania-insider.com/feed"),
    ("MA", "Morocco World News", "https://www.moroccoworldnews.com/feed"),
    ("PT", "The Portugal News", "https://www.theportugalnews.com/rss"),
    ("IE", "RTE Business", "https://www.rte.ie/news/business/rss.xml"),
    ("CL", "MercoPress Chile", "https://en.mercopress.com/rss/chile"),
]

async def probe(sem, client, settings, region, name, url):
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
            return f"[{'PASS' if ok else 'FAIL'}|{region}] {name}: status={r.status_code}, robots={rob}, entries={ent}, title={tit!r}, url={url}"
        except Exception as e:
            return f"[FAIL|{region}] {name}: ERR={type(e).__name__}: {str(e)[:40]}, robots={rob}, url={url}"

async def main():
    settings = get_settings()
    sem = asyncio.Semaphore(12)
    async with httpx.AsyncClient(timeout=9.0, follow_redirects=True) as client:
        res = await asyncio.gather(*(probe(sem, client, settings, *c) for c in CANDS))
        for line in res:
            print(line, flush=True)

asyncio.run(main())
