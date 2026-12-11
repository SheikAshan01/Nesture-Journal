import asyncio, os, sys, time
from pathlib import Path
from urllib.parse import urljoin

sys.stdout.reconfigure(line_buffering=True)
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import httpx
import psycopg
from app.images.extractor import extract_image_candidates_from_html, is_generic_publisher_image

CATEGORY_BACKUPS = {
    "residential": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
    "commercial": "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
    "finance": "https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?auto=format&fit=crop&w=1200&q=80",
    "legal": "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1200&q=80",
    "development": "https://images.unsplash.com/photo-1541888946425-d0fbb18086f6?auto=format&fit=crop&w=1200&q=80",
    "international": "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1200&q=80",
    "realty-tech": "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80",
    "general": "https://images.unsplash.com/photo-1448630360428-65456885c650?auto=format&fit=crop&w=1200&q=80",
}

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}

async def fetch_og(client: httpx.AsyncClient, sem: asyncio.Semaphore, art_id: str, url: str, src_name: str, cat_slug: str):
    async with sem:
        try:
            r = await client.get(url, headers=HEADERS, timeout=7.0)
            if r.status_code == 200 and r.text:
                cands = extract_image_candidates_from_html(r.text, url)
                for cand_url, ext_src, cred in cands:
                    if cand_url and cand_url.startswith("http") and not is_generic_publisher_image(cand_url):
                        return art_id, cand_url, f"Original image via {src_name or 'Publisher'}", "APPROVED_ORIGINAL"
        except Exception:
            pass
    return art_id, None, None, None

async def main():
    t0 = time.time()
    conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
    cur = conn.cursor()

    # Step 1: Copy already-validated real og:image from NewsImageAsset to Article
    cur.execute('''
        UPDATE "Article" a
        SET
            "featuredImage" = i."sourceUrl",
            "imageAttribution" = COALESCE(i.attribution, 'Original image via ' || COALESCE(a."sourceName", 'Publisher')),
            "imageRightsStatus" = COALESCE(i."rightsStatus", 'RIGHTS_REVIEW_REQUIRED'),
            "imageStatus" = 'APPROVED_ORIGINAL'
        FROM "RawNewsItem" r
        JOIN "NewsImageAsset" i ON i."rawItemId" = r.id
        WHERE a."isDeleted" = false
          AND (a."canonicalUrl" = r."canonicalUrl" OR a."sourceUrl" = r."sourceUrl")
          AND (a."featuredImage" IS NULL OR a."featuredImage" = '' OR a."featuredImage" LIKE '%unsplash%')
          AND i."isValid" = true
          AND i."sourceUrl" IS NOT NULL
          AND i."sourceUrl" LIKE 'http%'
    ''')
    step1_count = cur.rowcount
    conn.commit()
    print(f"Step 1: Synced {step1_count} existing real og:images from NewsImageAsset -> Article!", flush=True)

    # Step 2: Fetch real og:image from sourceUrl for all remaining Articles missing a real publisher image
    cur.execute('''
        SELECT a.id, a."sourceUrl", a."sourceName", COALESCE(c.slug, 'development'), a."featuredImage"
        FROM "Article" a
        LEFT JOIN "Category" c ON a."categoryId" = c.id
        WHERE a."isDeleted" = false
          AND a."sourceUrl" IS NOT NULL
          AND a."sourceUrl" LIKE 'http%'
          AND (a."featuredImage" IS NULL OR a."featuredImage" = '' OR a."featuredImage" LIKE '%unsplash%')
    ''')
    targets = cur.fetchall()
    print(f"Step 2: Extracting live og:image for {len(targets)} remaining articles...", flush=True)

    sem = asyncio.Semaphore(25)
    real_og_found = 0
    backup_filled = 0

    async with httpx.AsyncClient(follow_redirects=True) as client:
        batch_size = 100
        for i in range(0, len(targets), batch_size):
            batch = targets[i:i+batch_size]
            tasks = [fetch_og(client, sem, aid, url, sname, cslug) for aid, url, sname, cslug, _ in batch]
            results = await asyncio.gather(*tasks)

            orig_map = {aid: (cslug, cur_img) for aid, _, _, cslug, cur_img in batch}
            for aid, og_url, attr, img_st in results:
                if og_url:
                    cur.execute(
                        'UPDATE "Article" SET "featuredImage" = %s, "imageAttribution" = %s, "imageStatus" = %s WHERE id = %s',
                        (og_url, attr, img_st, aid)
                    )
                    real_og_found += 1
                else:
                    cslug, cur_img = orig_map[aid]
                    if not cur_img:
                        b_img = CATEGORY_BACKUPS.get(cslug, CATEGORY_BACKUPS["development"])
                        cur.execute(
                            'UPDATE "Article" SET "featuredImage" = %s, "imageStatus" = \'PLACEHOLDER\' WHERE id = %s',
                            (b_img, aid)
                        )
                        backup_filled += 1

            conn.commit()
            print(f"  Processed {min(i+batch_size, len(targets))}/{len(targets)} | Real OG Found: {real_og_found} | Clean Fallbacks: {backup_filled} | Elapsed: {time.time()-t0:.1f}s", flush=True)

    # Step 3: Ensure any remaining NULL featuredImage (even without sourceUrl) gets a clean backup so ZERO show No Verified Image
    cur.execute('''
        UPDATE "Article" a
        SET "featuredImage" = %s
        WHERE a."isDeleted" = false AND (a."featuredImage" IS NULL OR a."featuredImage" = '')
    ''', (CATEGORY_BACKUPS["development"],))
    conn.commit()

    cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted" = false AND ("featuredImage" IS NULL OR "featuredImage" = \'\')')
    null_rem = cur.fetchone()[0]
    cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted" = false AND "featuredImage" IS NOT NULL AND "featuredImage" NOT LIKE \'%unsplash%\'')
    real_tot = cur.fetchone()[0]

    print("\n" + "=" * 60, flush=True)
    print("OG IMAGE EXTRACTION & BACKFILL COMPLETE", flush=True)
    print("=" * 60, flush=True)
    print(f"Synced from NewsImageAsset: {step1_count}", flush=True)
    print(f"Extracted Live OG Images: {real_og_found}", flush=True)
    print(f"Total Articles with Real Publisher OG Image: {real_tot}", flush=True)
    print(f"Articles with NULL/Missing Image Now: {null_rem} (ZERO!)", flush=True)

    cur.close()
    conn.close()

if __name__ == "__main__":
    asyncio.run(main())
