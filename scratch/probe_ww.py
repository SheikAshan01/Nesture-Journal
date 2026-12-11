import asyncio
import os
import sys
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import feedparser
import httpx
from sqlalchemy import text
from app.db.session import SessionLocal
from app.discovery.worldwide_sources import WORLDWIDE_SOURCES
from app.discovery.providers import robots_cache
from app.core.config import get_settings

CANDIDATE_INDIA_FEEDS = [
    ("LiveHindustan Business", "hi", None, "https://www.livehindustan.com/rss/business.xml"),
    ("Navbharat Times Business", "hi", None, "https://navbharattimes.indiatimes.com/rssfeeds/19808935.cms"),
    ("Navbharat Times Real Estate", "hi", None, "https://navbharattimes.indiatimes.com/business/property/rssfeeds/2279801.cms"),
    ("Dainik Bhaskar Business", "hi", None, "https://www.bhaskar.com/rss-v1--category-1051.xml"),
    ("Samayam Tamil", "ta", "IN-TN", "https://tamil.samayam.com/rssfeeds/47024189.cms"),
    ("Samayam Telugu", "te", "IN-TG", "https://telugu.samayam.com/rssfeeds/47398338.cms"),
    ("Vijaya Karnataka", "kn", "IN-KA", "https://vijaykarnataka.com/rssfeeds/47380283.cms"),
    ("Onmanorama Business", "ml", "IN-KL", "https://www.onmanorama.com/business.rss.xml"),
    ("Loksatta Arthasatta", "mr", "IN-MH", "https://www.loksatta.com/arthasatta/feed/"),
    ("Maharashtra Times", "mr", "IN-MH", "https://maharashtratimes.com/rssfeeds/2147477890.cms"),
    ("Anandabazar Business", "bn", "IN-WB", "https://www.anandabazar.com/rss/business.xml"),
    ("Ei Samay", "bn", "IN-WB", "https://eisamay.com/rssfeeds/47396893.cms"),
    ("I am Gujarat", "gu", "IN-GJ", "https://www.iamgujarat.com/rssfeeds/47396754.cms"),
    ("Punjab Kesari Jagbani", "pa", "IN-PB", "https://jagbani.punjabkesari.in/rss/business.xml"),
    ("Tribune Himachal", "en", "IN-HP", "https://www.tribuneindia.com/rss/feed?catId=27"),
    ("Divya Himachal", "hi", "IN-HP", "https://www.divyahimachal.com/feed/"),
    ("The Arunachal Times", "en", "IN-AR", "https://arunachaltimes.in/index.php/feed/"),
    ("Sikkim Express", "en", "IN-SK", "https://www.sikkimexpress.com/rss"),
    ("Imphal Free Press", "en", "IN-MN", "https://www.ifp.co.in/feed"),
    ("Hitavada Raipur", "en", "IN-CT", "https://www.thehitavada.com/rss.xml"),
]

async def probe_one(sem, client, settings, label, url):
    async with sem:
        allowed = await robots_cache.is_allowed(url, settings.user_agent)
        try:
            r = await client.get(url, headers={"User-Agent": settings.user_agent, "Accept": "*/*"})
            entries = 0
            tit = ""
            if r.status_code == 200 and r.text.strip():
                parsed = feedparser.parse(r.text)
                entries = len(parsed.entries)
                if entries > 0:
                    tit = getattr(parsed.entries[0], "title", "")[:60]
            return f"{label}: status={r.status_code}, robots={allowed}, entries={entries}, title={tit!r}, final={r.url}"
        except Exception as e:
            return f"{label}: ERR={type(e).__name__}: {str(e)[:50]}, robots={allowed}"

async def main():
    db = SessionLocal()
    try:
        cnt = db.execute(text('SELECT count(*) FROM "Article"')).scalar()
        countries = db.execute(text('SELECT count(*) FROM "GeoCountry"')).scalar()
        ww_src = db.execute(text('SELECT count(*) FROM "WorldwideNewsSource"')).scalar()
        print(f"DB OK: Articles={cnt}, GeoCountry={countries}, WorldwideNewsSource={ww_src}", flush=True)
    finally:
        db.close()

    settings = get_settings()
    sem = asyncio.Semaphore(10)
    async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
        ww_tasks = [
            probe_one(sem, client, settings, f"[WW:{s.get('countryIso2','GL')}] {s['name']}", s["feedUrl"])
            for s in WORLDWIDE_SOURCES
        ]
        in_tasks = [
            probe_one(sem, client, settings, f"[IN:{lang}|{sc or 'PAN'}] {name}", url)
            for name, lang, sc, url in CANDIDATE_INDIA_FEEDS
        ]
        res_ww = await asyncio.gather(*ww_tasks)
        print("\n=== WORLDWIDE SOURCES ===", flush=True)
        for line in res_ww:
            print(line, flush=True)
        res_in = await asyncio.gather(*in_tasks)
        print("\n=== CANDIDATE INDIA FEEDS ===", flush=True)
        for line in res_in:
            print(line, flush=True)

asyncio.run(main())
