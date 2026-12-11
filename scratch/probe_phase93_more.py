import asyncio, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
import feedparser, httpx
from app.discovery.providers import robots_cache
from app.discovery.worldwide_sources import WORLDWIDE_SOURCES
from app.core.config import get_settings

existing_ww = {s.get("countryCode") or s.get("country_code") for s in WORLDWIDE_SOURCES}
print(f"Existing WW countries ({len(existing_ww)}): {sorted(existing_ww)}")

CANDIDATES = [
    # India UT / RE replacements
    ("IN-LD", "The Hindu Kerala (covers Lakshadweep)", "https://www.thehindu.com/news/national/kerala/feeder/default.rss"),
    ("IN-LD", "Onmanorama News (Kerala/Lakshadweep)", "https://www.onmanorama.com/news/kerala.rss"),
    ("IN-LD", "Mathrubhumi Kerala", "https://english.mathrubhumi.com/rss/kerala"),
    ("IN-38", "DeshGujarat (Gujarat & DNHDD)", "https://www.deshgujarat.com/feed/"),
    ("IN-38", "TOI Surat (DNHDD/South Gujarat)", "https://timesofindia.indiatimes.com/rssfeeds/3947067.cms"),
    ("IN-UK", "Tribune India Uttarakhand", "https://www.tribuneindia.com/rss/feed?catId=95"),
    ("IN-UK", "Hindustan Times Dehradun", "https://www.hindustantimes.com/feeds/rss/cities/dehradun-news/rssfeed.xml"),
    ("IN-PAN", "ET Wealth Real Estate", "https://economictimes.indiatimes.com/wealth/real-estate/rssfeeds/49980778.cms"),
    ("IN-PAN", "ET Industry Property", "https://economictimes.indiatimes.com/industry/services/property-/-cstruction/rssfeeds/13358319.cms"),
    ("IN-PAN", "Construction Week India", "https://www.constructionweekonline.in/feed"),
    ("IN-PAN", "Realty+ India", "https://www.rprealtyplus.com/feed"),
    ("IN-PAN", "LiveMint Companies", "https://www.livemint.com/rss/companies"),
    ("IN-PAN", "Business Standard Real Estate", "https://www.business-standard.com/rss/markets/real-estate-106.rss"),
    # Priority Uncovered Worldwide
    ("SA", "Arab News", "https://www.arabnews.com/rss.xml"),
    ("SA", "Saudi Gazette", "https://saudigazette.com.sa/rssFeed/home"),
    ("QA", "Gulf Times", "https://www.gulf-times.com/rssFeed/9"),
    ("QA", "The Peninsula Qatar", "https://thepeninsulaqatar.com/feed"),
    ("ID", "Antara News English", "https://en.antaranews.com/rss/news.xml"),
    ("ID", "The Jakarta Post", "https://www.thejakartapost.com/feed"),
    ("CZ", "Radio Prague International", "https://english.radio.cz/rss.xml"),
    ("CZ", "Expats.cz News", "https://www.expats.cz/czech-news/rss"),
    ("IE", "TheJournal.ie", "https://www.thejournal.ie/feed/"),
    ("IE", "Irish Examiner", "https://www.irishexaminer.com/rss/topnews.xml"),
    ("MA", "North Africa Post", "https://northafricapost.com/feed"),
    ("AR", "Buenos Aires Herald", "https://buenosairesherald.com/feed"),
    ("AR", "MercoPress Argentina", "https://en.mercopress.com/rss/argentina"),
    ("CO", "Colombia Reports", "https://colombiareports.com/feed/"),
    ("PL", "Notes from Poland", "https://notesfrompoland.com/feed/"),
    ("GR", "Ekathimerini", "https://www.ekathimerini.com/rss"),
    ("BE", "The Brussels Times", "https://www.brusselstimes.com/feed"),
    ("AT", "The Local Austria", "https://www.thelocal.at/feed/"),
    ("CH", "SWI swissinfo.ch", "https://www.swissinfo.ch/eng/rss"),
    ("TW", "Taipei Times", "https://www.taipeitimes.com/xml/index.rss"),
    ("TW", "Focus Taiwan CNA", "https://focustaiwan.tw/rss"),
    ("PK", "Dawn Pakistan", "https://www.dawn.com/feeds/home"),
    ("PK", "Business Recorder PK", "https://www.brecorder.com/feeds/latest-news"),
    ("BD", "The Daily Star BD", "https://www.thedailystar.net/frontpage/rss.xml"),
    ("LK", "Daily FT Sri Lanka", "https://www.ft.lk/rss"),
    ("NP", "The Himalayan Times", "https://thehimalayantimes.com/rssFeed/1"),
    ("KE", "Business Daily Africa", "https://www.businessdailyafrica.com/service/rss"),
    ("NG", "Nairametrics", "https://nairametrics.com/feed/"),
    ("EG", "Egypt Independent", "https://egyptindependent.com/feed/"),
    ("IL", "The Times of Israel", "https://www.timesofisrael.com/feed/"),
    ("TR", "Daily Sabah Business", "https://www.dailysabah.com/rssFeed/business"),
]

async def probe(sem, client, settings, code, name, url):
    if code in existing_ww and not code.startswith("IN"):
        return f"[SKIP|{code}] {name} already mapped"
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
            return f"[{'PASS' if ok else 'FAIL'}|{code}] {name}: status={r.status_code}, robots={rob}, entries={ent}, title={tit!r}, url={url}"
        except Exception as e:
            return f"[FAIL|{code}] {name}: ERR={type(e).__name__}: {str(e)[:40]}, robots={rob}, url={url}"

async def main():
    settings = get_settings()
    sem = asyncio.Semaphore(12)
    async with httpx.AsyncClient(timeout=9.0, follow_redirects=True) as client:
        res = await asyncio.gather(*(probe(sem, client, settings, *c) for c in CANDIDATES))
        for line in res:
            print(line, flush=True)

asyncio.run(main())
