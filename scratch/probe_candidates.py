import asyncio
import os
import sys
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import feedparser
import httpx
from app.discovery.providers import robots_cache
from app.core.config import get_settings

CANDIDATES = [
    # Worldwide
    ("WW:US", "HousingWire", "en", None, "https://www.housingwire.com/feed/"),
    ("WW:US", "Bisnow CRE", "en", None, "https://www.bisnow.com/rss"),
    ("WW:GB", "PropertyWire", "en", None, "https://www.propertywire.com/feed/"),
    ("WW:GB", "BBC Business", "en", None, "https://feeds.bbci.co.uk/news/business/rss.xml"),
    ("WW:AU", "Property Update Australia", "en", None, "https://propertyupdate.com.au/feed/"),
    ("WW:EU", "European Property News", "en", None, "https://www.europeanproperty.com/news/feed/"),
    ("WW:SG", "CNA Business", "en", None, "https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml&category=6936"),
    ("WW:AE", "The National Business", "en", None, "https://www.thenationalnews.com/arc/outboundfeeds/rss/category/business/?outputType=xml"),
    ("WW:JP", "Japan Times Business", "en", None, "https://www.japantimes.co.jp/news_category/business/feed/"),
    ("WW:DE", "DW Business", "en", None, "https://rss.dw.com/xml/rss-en-bus"),
    ("WW:CA", "Globe and Mail Real Estate", "en", None, "https://www.theglobeandmail.com/arc/outboundfeeds/rss/category/real-estate/"),
    ("WW:ZA", "Daily Maverick", "en", None, "https://www.dailymaverick.co.za/dmrss/"),
    # India Multilingual
    ("IN:ta", "BBC Tamil", "ta", "IN-TN", "https://feeds.bbci.co.uk/tamil/rss.xml"),
    ("IN:hi", "BBC Hindi", "hi", None, "https://feeds.bbci.co.uk/hindi/rss.xml"),
    ("IN:te", "BBC Telugu", "te", "IN-TG", "https://feeds.bbci.co.uk/telugu/rss.xml"),
    ("IN:mr", "BBC Marathi", "mr", "IN-MH", "https://feeds.bbci.co.uk/marathi/rss.xml"),
    ("IN:gu", "BBC Gujarati", "gu", "IN-GJ", "https://feeds.bbci.co.uk/gujarati/rss.xml"),
    ("IN:bn", "BBC Bengali", "bn", "IN-WB", "https://feeds.bbci.co.uk/bengali/rss.xml"),
    ("IN:pa", "BBC Punjabi", "pa", "IN-PB", "https://feeds.bbci.co.uk/punjabi/rss.xml"),
    ("IN:ta", "Oneindia Tamil", "ta", "IN-TN", "https://tamil.oneindia.com/rss/feeds/oneindia-tamil-fb.xml"),
    ("IN:hi", "Amar Ujala Breaking", "hi", None, "https://www.amarujala.com/rss/breaking-news.xml"),
    ("IN:hi", "Amar Ujala Himachal", "hi", "IN-HP", "https://www.amarujala.com/rss/himachal-pradesh.xml"),
    ("IN:hi", "Amar Ujala Chhattisgarh", "hi", "IN-CT", "https://www.amarujala.com/rss/chhattisgarh.xml"),
    ("IN:ta", "Dinamalar Tamil", "ta", "IN-TN", "https://rss.dinamalar.com/?cat=ara1"),
    # Underserved states
    ("IN:MZ", "The neVibes Mizoram", "en", "IN-MZ", "https://www.thenevibes.com/rss/category/mizoram"),
    ("IN:TR", "The neVibes Tripura", "en", "IN-TR", "https://www.thenevibes.com/rss/category/tripura"),
    ("IN:SK", "The neVibes Sikkim", "en", "IN-SK", "https://www.thenevibes.com/rss/category/sikkim"),
    ("IN:MN", "The neVibes Manipur", "en", "IN-MN", "https://www.thenevibes.com/rss/category/manipur"),
    ("IN:MN", "Sangai Express Manipur", "en", "IN-MN", "https://www.thesangaiexpress.com/feed"),
    ("IN:HP", "Himachal Headline", "en", "IN-HP", "https://himachalheadline.com/feed/"),
]

async def probe(sem, client, settings, tag, name, lang, sc, url):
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
            return f"[{tag}] {name}: status={r.status_code}, robots={rob}, entries={ent}, title={tit!r}, url={url}"
        except Exception as e:
            return f"[{tag}] {name}: ERR={type(e).__name__}: {str(e)[:40]}, robots={rob}, url={url}"

async def main():
    settings = get_settings()
    sem = asyncio.Semaphore(12)
    async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
        res = await asyncio.gather(*(probe(sem, client, settings, t, n, l, sc, u) for t, n, l, sc, u in CANDIDATES))
        for line in res:
            print(line, flush=True)

asyncio.run(main())
