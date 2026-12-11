import asyncio, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
import feedparser, httpx
from app.discovery.providers import robots_cache
from app.core.config import get_settings

CANDIDATES = [
    # Singapore candidates
    ("SG", "Singapore Business Review", "https://sbr.com.sg/rss/news"),
    ("SG", "CNA Singapore", "https://www.channelnewsasia.com/api/v1/rss-outbound-rss.xml"),
    # South Africa candidates
    ("ZA", "Daily Maverick ZA", "https://www.dailymaverick.co.za/rss"),
    ("ZA", "Mail & Guardian ZA", "https://mg.co.za/feed/"),
    # Ireland candidates
    ("IE", "RTE Business News", "https://www.rte.ie/feeds/rss/?index=/news/business/"),
    ("IE", "Irish Examiner Property", "https://www.irishexaminer.com/property/rss/"),
    # New Zealand candidates
    ("NZ", "RNZ Business", "https://www.rnz.co.nz/rss/business.xml"),
    ("NZ", "NZ Herald Property", "https://www.nzherald.co.nz/arc/outboundfeeds/rss/curated/property/?outputType=xml"),
    # Brazil candidates
    ("BR", "Brazil Journal", "https://braziljournal.com/feed/"),
    ("BR", "Folha de S.Paulo English", "https://feeds.folha.uol.com.br/internacional/en/rss091.xml"),
    # Egypt / Middle East
    ("EG", "Enterprise Egypt", "https://enterprise.press/feed/"),
    ("EG", "Ahram Online Economy", "https://english.ahram.org.eg/rss/Economy.aspx"),
    # Netherlands
    ("NL", "NL Times", "https://nltimes.nl/rssfeed"),
    # Belgium
    ("BE", "Flanders Today", "https://www.vrt.be/vrtnws/en.rss.articles.xml"),
]

async def probe(sem, client, settings, code, name, url):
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
                    tit = getattr(p.entries[0], "title", "")[:50]
            ok = (r.status_code == 200 and rob and ent > 0)
            return f"[{'PASS' if ok else 'FAIL'}|{code}] {name}: status={r.status_code}, robots={rob}, entries={ent}, title={tit!r}, url={url}"
        except Exception as e:
            return f"[FAIL|{code}] {name}: ERR={type(e).__name__}: {str(e)[:40]}, robots={rob}, url={url}"

async def main():
    settings = get_settings()
    sem = asyncio.Semaphore(10)
    async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
        res = await asyncio.gather(*(probe(sem, client, settings, *c) for c in CANDIDATES))
        for line in res:
            print(line, flush=True)

if __name__ == "__main__":
    asyncio.run(main())
