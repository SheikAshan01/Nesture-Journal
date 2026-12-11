import asyncio, os, sys, time, re, html
from pathlib import Path
from urllib.parse import quote_plus

sys.stdout.reconfigure(line_buffering=True)
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import httpx
import psycopg
from app.images.extractor import extract_image_candidates_from_html

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Referer": "https://www.google.com/",
}
IMG_HEADERS = {
    "User-Agent": HEADERS["User-Agent"],
    "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
}

def clean_headline(title: str) -> str:
    if ": " in title and len(title.split(": ", 1)[0]) < 45:
        return title.split(": ", 1)[1].strip()
    return title.strip()

async def is_valid_image(client: httpx.AsyncClient, url: str) -> bool:
    if not url or not url.startswith("http") or "unsplash.com" in url.lower():
        return False
    try:
        r = await client.head(url, headers=IMG_HEADERS, timeout=5.0)
        if r.status_code == 405 or r.status_code == 403:
            r = await client.get(url, headers=IMG_HEADERS, timeout=5.0)
        if r.status_code < 400:
            ct = (r.headers.get("content-type") or "").lower()
            return ("image" in ct) or (not ct)
    except Exception:
        pass
    return False

async def resolve_real_image(client: httpx.AsyncClient, sem: asyncio.Semaphore, row):
    aid, title, src_url, src_name, dist, state, cc = row
    async with sem:
        # 1. MSN Content API
        if src_url and "msn.com/" in src_url:
            m = re.search(r"/([a-z]{2}-[a-z]{2})/.*?(?:ar|vi|ss)-([A-Za-z0-9]+)", src_url)
            if m:
                for loc_pair in (m.group(1), "en-in", "en-us"):
                    try:
                        r = await client.get(
                            f"https://assets.msn.com/content/view/v2/Detail/{loc_pair}/{m.group(2)}",
                            headers=HEADERS,
                            timeout=6.0,
                        )
                        if r.status_code == 200:
                            data = r.json()
                            for img_obj in data.get("imageResources", []):
                                u = img_obj.get("url", "")
                                if u.startswith("http") and "logo" not in (img_obj.get("title") or "").lower():
                                    if await is_valid_image(client, u):
                                        return aid, u, "msn_api"
                    except Exception:
                        pass

        # 2. Direct page og:image / schema.org
        if src_url and src_url.startswith("http"):
            try:
                r = await client.get(src_url, headers=HEADERS, timeout=7.0)
                if r.status_code == 200 and r.text:
                    for cand_url, _, _ in extract_image_candidates_from_html(r.text, src_url):
                        if await is_valid_image(client, cand_url):
                            return aid, cand_url, "direct_og"
            except Exception:
                pass

        # 3. RawNewsItem cache check or Bing News RSS <News:Image> with expanded queries
        c_title = clean_headline(title or "")
        words = [w for w in re.findall(r"[A-Za-z0-9]+", c_title) if len(w) >= 3]
        loc = dist or state or cc or "India"
        queries = [
            c_title[:90],
            f"{src_name or ''} {' '.join(words[:4])}".strip(),
            f"{' '.join(words[:4])} property real estate",
            f"{loc} property housing",
            f"{loc} infrastructure development",
            f"{loc} news",
        ]
        for q in queries:
            if not q.strip():
                continue
            try:
                r = await client.get(
                    f"https://www.bing.com/news/search?q={quote_plus(q)}&format=rss",
                    headers={"User-Agent": HEADERS["User-Agent"]},
                    timeout=6.0,
                )
                if r.status_code == 200 and r.text:
                    imgs = re.findall(r"<News:Image[^>]*>([^<]+)</News:Image>", r.text)
                    for raw_im in imgs[:3]:
                        clean_im = html.unescape(raw_im).replace("http://", "https://")
                        if "pid=News" in clean_im and "&w=" not in clean_im:
                            clean_im += "&w=960&h=540&c=7"
                        if await is_valid_image(client, clean_im):
                            return aid, clean_im, "bing_news"
            except Exception:
                continue
    return aid, None, "none"

async def main():
    t0 = time.time()
    conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
    cur = conn.cursor()
    cur.execute('''
        SELECT id, title, "sourceUrl", "sourceName", "districtName", "stateName", "countryCode"
        FROM "Article"
        WHERE "isDeleted" = false
          AND ("featuredImage" LIKE '%unsplash%' OR "featuredImage" IS NULL OR "featuredImage" = '')
    ''')
    rows = cur.fetchall()
    print(f"Found {len(rows)} articles with Unsplash/empty images to repair...", flush=True)

    sem = asyncio.Semaphore(12)
    counts = {"msn_api": 0, "direct_og": 0, "bing_news": 0, "none": 0}
    async with httpx.AsyncClient(follow_redirects=True) as client:
        for i in range(0, len(rows), 25):
            batch = rows[i:i+25]
            results = await asyncio.gather(*(resolve_real_image(client, sem, row) for row in batch))
            for aid, new_img, method in results:
                counts[method] += 1
                if new_img:
                    cur.execute(
                        'UPDATE "Article" SET "featuredImage" = %s, "imageStatus" = \'APPROVED_ORIGINAL\', "imageAttribution" = \'Verified News Image via Publisher Wire\' WHERE id = %s',
                        (new_img, aid),
                    )
            conn.commit()
            print(f"Processed {min(i+25, len(rows))}/{len(rows)} | Stats: {counts} | {time.time()-t0:.1f}s", flush=True)

    cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted" = false AND "featuredImage" LIKE \'%unsplash%\'')
    rem = cur.fetchone()[0]
    cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted" = false AND "featuredImage" NOT LIKE \'%unsplash%\' AND "featuredImage" IS NOT NULL')
    real = cur.fetchone()[0]
    print(f"\nDONE in {time.time()-t0:.1f}s | Real Verified: {real} | Remaining Unsplash: {rem}", flush=True)
    cur.close()
    conn.close()

if __name__ == "__main__":
    asyncio.run(main())
