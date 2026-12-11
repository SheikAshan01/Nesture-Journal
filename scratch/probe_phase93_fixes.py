import asyncio, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
import feedparser, httpx
from app.discovery.providers import robots_cache
from app.core.config import get_settings

CANDIDATES = [
    # India fixes
    ("IN-MP", "Dainik Bhaskar MP", "https://www.bhaskar.com/rss-v1--category-4222.xml"),
    ("IN-MP", "Amar Ujala MP", "https://www.amarujala.com/rss/madhya-pradesh.xml"),
    ("IN-NE", "Assam Tribune", "https://assamtribune.com/feed"),
    ("IN-NE", "Northeast Now Feed", "https://nenow.in/feed"),
    
    # Worldwide Broken Fixes
    ("AU", "The Property Tribune AU", "https://thepropertytribune.com.au/feed/"),
    ("AU", "Property Observer AU", "https://www.propertyobserver.com.au/feed/"),
    ("SG", "Business Times Singapore", "https://www.businesstimes.com.sg/rss/property.xml"),
    ("SG", "EdgeProp Singapore", "https://www.edgeprop.sg/property-news/rss"),
    ("AE", "ME Construction News", "https://meconstructionnews.com/feed/"),
    ("AE", "Construction Week Middle East", "https://www.constructionweekonline.com/feed"),
    ("ZA", "BusinessTech Property ZA", "https://businesstech.co.za/news/property/feed/"),
    ("ZA", "Property24 ZA", "https://www.property24.com/articles/rss"),
    ("UK", "Property Investor Today UK", "https://www.propertyinvestortoday.co.uk/rss"),
    ("UK", "Inside Housing UK", "https://www.insidehousing.co.uk/rss/news"),
    
    # Worldwide New Countries Expansion
    ("CA", "STOREYS Real Estate Canada", "https://storeys.com/feed/"),
    ("DE", "The Local Germany", "https://www.thelocal.de/feed/"),
    ("FR", "The Local France", "https://www.thelocal.fr/feed/"),
    ("IT", "The Local Italy", "https://www.thelocal.it/feed/"),
    ("ES", "The Local Spain", "https://www.thelocal.es/feed/"),
    ("SE", "The Local Sweden", "https://www.thelocal.se/feed/"),
    ("CH", "The Local Switzerland", "https://www.thelocal.ch/feed/"),
    ("NL", "DutchNews.nl", "https://www.dutchnews.nl/feed/"),
    ("JP", "Japan Times Business", "https://www.japantimes.co.jp/feed/"),
    ("JP", "Japan Property Central", "https://japanpropertycentral.com/feed/"),
    ("HK", "Hong Kong Free Press", "https://hongkongfp.com/feed/"),
    ("MY", "Malay Mail Business", "https://www.malaymail.com/feed/rss/money"),
    ("TH", "The Thaiger", "https://thethaiger.com/feed/"),
    ("VN", "VnExpress Business", "https://e.vnexpress.net/rss/business.rss"),
    ("PH", "Inquirer Business Philippines", "https://business.inquirer.net/feed"),
    ("MX", "Mexico News Daily", "https://mexiconewsdaily.com/feed/"),
    ("BR", "The Brazilian Report", "https://brazilian.report/feed/"),
    ("EG", "Daily News Egypt", "https://www.dailynewsegypt.com/feed/"),
    ("GR", "Greek Reporter Business", "https://greekreporter.com/category/economy/feed/"),
    ("BE", "The Brussels Times RSS", "https://www.brusselstimes.com/rss"),
    ("IE", "BreakingNews.ie Business", "https://www.breakingnews.ie/business/rss/"),
    ("NZ", "Interest.co.nz Property", "https://www.interest.co.nz/rss/property"),
    ("PK", "The Express Tribune PK", "https://tribune.com.pk/rss/business"),
    ("LK", "Ada Derana Business", "http://bizenglish.adaderana.lk/feed/"),
    ("NP", "Nepali Times", "https://nepalitimes.com/feed"),
    ("QA", "Doha News", "https://dohanews.co/feed/"),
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
