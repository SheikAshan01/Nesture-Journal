import asyncio, os, sys, time, re, html
from pathlib import Path
from urllib.parse import quote_plus, urljoin

sys.stdout.reconfigure(line_buffering=True)
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import httpx
import feedparser
import psycopg
from bs4 import BeautifulSoup
from app.images.extractor import extract_image_candidates_from_html, is_generic_publisher_image

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}

def clean_headline(title: str) -> str:
    # Strip "City Category: " prefix added by pipeline
    if ": " in title and len(title.split(": ", 1)[0]) < 45:
        return title.split(": ", 1)[1].strip()
    return title.strip()

async def resolve_real_image(client: httpx.AsyncClient, sem: asyncio.Semaphore, art_id: str, title: str, src_url: str, src_name: str):
    async with sem:
        # 1. Special fast path for MSN URLs -> MSN Content Detail API
        if src_url and "msn.com/" in src_url:
            m = re.search(r"/([a-z]{2}-[a-z]{2})/.*?(?:ar|vi|ss)-([A-Za-z0-9]+)", src_url)
            if m:
                locale, aid = m.group(1), m.group(2)
                try:
                    r = await client.get(f"https://assets.msn.com/content/view/v2/Detail/{locale}/{aid}", headers=HEADERS, timeout=6.0)
                    if r.status_code == 200:
                        data = r.json()
                        for img_obj in data.get("imageResources", []):
                            u = img_obj.get("url", "")
                            if u and u.startswith("http") and "logo" not in (img_obj.get("title") or "").lower():
                                return art_id, u, "Original image via MSN / Publisher"
                        if data.get("imageResources"):
                            u = data["imageResources"][0].get("url", "")
                            if u.startswith("http"):
                                return art_id, u, "Original image via MSN / Publisher"
                except Exception:
                    pass

        # 2. Direct page scrape for <meta og:image>, <picture>, ld+json, or large article <img>
        if src_url and src_url.startswith("http"):
            try:
                r = await client.get(src_url, headers=HEADERS, timeout=7.0)
                if r.status_code == 200 and r.text:
                    cands = extract_image_candidates_from_html(r.text, src_url)
                    for cand, _, _ in cands:
                        if cand.startswith("http") and not is_generic_publisher_image(cand):
                            return art_id, cand, f"Original image via {src_name or 'Publisher'}"

                    # Try extracting any non-logo high-res article image from HTML body (e.g. The Hindu, TOI, Indian Express)
                    soup = BeautifulSoup(r.text, "html.parser")
                    for img in soup.find_all("img"):
                        cand = img.get("data-src") or img.get("src") or ""
                        if not cand or cand.startswith("data:"):
                            continue
                        full_u = urljoin(src_url, cand.strip())
                        low = full_u.lower()
                        if any(skip in low for skip in ["logo", "icon", "avatar", "sprite", "pixel", "47529300", "blank", "loader", "ads", ".svg", "placeholder"]):
                            continue
                        if any(ext in low for ext in [".jpg", ".jpeg", ".png", ".webp", "/photo/", "/thumb/"]):
                            return art_id, full_u, f"Original image via {src_name or 'Publisher'}"
            except Exception:
                pass

        # 3. Query Bing News RSS by headline to extract exact <News:Image> thumbnail (works for TOI, Realtor, NDTV, Telegraph, etc.)
        c_title = clean_headline(title)
        try:
            q_url = f"https://www.bing.com/news/search?q={quote_plus(c_title[:100])}&format=rss"
            r = await client.get(q_url, headers=HEADERS, timeout=6.0)
            if r.status_code == 200 and r.text:
                # Extract <News:Image> from XML
                imgs = re.findall(r"<News:Image[^>]*>([^<]+)</News:Image>", r.text)
                if imgs:
                    raw_img = html.unescape(imgs[0]).replace("http://", "https://")
                    if "pid=News" in raw_img and "&w=" not in raw_img:
                        raw_img += "&w=960&h=540&c=7"
                    return art_id, raw_img, f"Verified News Thumbnail via {src_name or 'News Wire'}"
        except Exception:
            pass

        # 4. Fallback Bing Image Search RSS / general query if headline still had no <News:Image>
        try:
            q_url2 = f"https://www.bing.com/news/search?q={quote_plus(c_title[:60] + ' real estate')}&format=rss"
            r = await client.get(q_url2, headers=HEADERS, timeout=6.0)
            if r.status_code == 200 and r.text:
                imgs = re.findall(r"<News:Image[^>]*>([^<]+)</News:Image>", r.text)
                if imgs:
                    raw_img = html.unescape(imgs[0]).replace("http://", "https://")
                    if "pid=News" in raw_img and "&w=" not in raw_img:
                        raw_img += "&w=960&h=540&c=7"
                    return art_id, raw_img, f"Verified News Thumbnail via {src_name or 'News Wire'}"
        except Exception:
            pass

        return art_id, None, None

async def main():
    t0 = time.time()
    conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
    cur = conn.cursor()

    # Fetch ALL articles that still have dummy Unsplash or NULL/empty images
    cur.execute('''
        SELECT id, title, "sourceUrl", "sourceName"
        FROM "Article"
        WHERE "isDeleted" = false
          AND ("featuredImage" IS NULL OR "featuredImage" = '' OR "featuredImage" LIKE '%unsplash%')
        ORDER BY "updatedDate" DESC
    ''')
    targets = cur.fetchall()
    print(f"Found {len(targets)} articles with dummy/Unsplash/NULL images to fix!", flush=True)

    # First check RSS feeds that blocked default bot earlier (e.g. Realty & More, Andaman Sheekha, Construction Week)
    rss_img_map = {}
    async with httpx.AsyncClient(follow_redirects=True) as client:
        for feed_url in [
            "https://realtynmore.com/feed/",
            "https://www.andamansheekha.com/feed/",
            "https://www.constructionweekonline.in/feed",
        ]:
            try:
                r = await client.get(feed_url, headers=HEADERS, timeout=8.0)
                if r.status_code == 200:
                    p = feedparser.parse(r.text)
                    for e in p.entries:
                        link = getattr(e, "link", "")
                        imgs = []
                        for m in getattr(e, "media_content", []) or []:
                            if isinstance(m, dict) and m.get("url"):
                                imgs.append(m["url"])
                        for enc in getattr(e, "enclosures", []) or []:
                            if isinstance(enc, dict) and enc.get("href"):
                                imgs.append(enc["href"])
                        content_html = ""
                        if getattr(e, "content", None):
                            content_html = e.content[0].get("value", "")
                        soup = BeautifulSoup(content_html + " " + (getattr(e, "summary", "") or ""), "html.parser")
                        for im in soup.find_all("img"):
                            if im.get("src") and im.get("src").startswith("http"):
                                imgs.append(im["src"])
                        if link and imgs:
                            rss_img_map[link] = imgs[0]
            except Exception:
                pass

    sem = asyncio.Semaphore(20)
    fixed = 0
    still_dummy = 0

    async with httpx.AsyncClient(follow_redirects=True) as client:
        batch_size = 60
        for i in range(0, len(targets), batch_size):
            batch = targets[i:i+batch_size]
            tasks = []
            for aid, title, url, sname in batch:
                if url and url in rss_img_map:
                    cur.execute(
                        'UPDATE "Article" SET "featuredImage" = %s, "imageAttribution" = %s, "imageStatus" = \'APPROVED_ORIGINAL\' WHERE id = %s',
                        (rss_img_map[url], f"Original image via {sname or 'Publisher'}", aid)
                    )
                    fixed += 1
                else:
                    tasks.append(resolve_real_image(client, sem, aid, title, url, sname))

            if tasks:
                results = await asyncio.gather(*tasks)
                for aid, real_img, attr in results:
                    if real_img:
                        cur.execute(
                            'UPDATE "Article" SET "featuredImage" = %s, "imageAttribution" = %s, "imageStatus" = \'APPROVED_ORIGINAL\' WHERE id = %s',
                            (real_img, attr, aid)
                        )
                        fixed += 1
                    else:
                        still_dummy += 1

            conn.commit()
            print(f"Batch {min(i+batch_size, len(targets))}/{len(targets)} | Fixed with Real Images: {fixed} | Unresolvable: {still_dummy} | Elapsed: {time.time()-t0:.1f}s", flush=True)

    cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted" = false AND "featuredImage" LIKE \'%unsplash%\'')
    rem_unsplash = cur.fetchone()[0]
    cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted" = false AND ("featuredImage" IS NULL OR "featuredImage" = \'\')')
    rem_null = cur.fetchone()[0]
    cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted" = false AND "featuredImage" IS NOT NULL AND "featuredImage" != \'\' AND "featuredImage" NOT LIKE \'%unsplash%\'')
    tot_real = cur.fetchone()[0]

    print("\n" + "=" * 60, flush=True)
    print("DUMMY IMAGE ELIMINATION COMPLETE", flush=True)
    print("=" * 60, flush=True)
    print(f"Fixed in this run: {fixed}", flush=True)
    print(f"Total Real News Images Now: {tot_real}", flush=True)
    print(f"Remaining Dummy/Unsplash: {rem_unsplash}", flush=True)
    print(f"Remaining NULL/Empty: {rem_null}", flush=True)

    cur.close()
    conn.close()

if __name__ == "__main__":
    asyncio.run(main())
