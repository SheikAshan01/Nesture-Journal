import asyncio, os, sys, time, re, uuid
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote_plus, urlparse, parse_qs

sys.stdout.reconfigure(line_buffering=True)
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import httpx
import feedparser
import psycopg
from app.intelligence.pipeline import classify_real_estate
from app.core.security import sanitize_untrusted_html, canonicalize_url

CATEGORIES = {
    "residential": "cmwungbd1000odeivrdzc5l2e",
    "commercial": "cmwungbda000xdeivkvuwddhi",
    "finance": "cmwungbdi001fdeivxcwqmn3m",
    "legal": "cmwungbdn001odeivnraz17xj",
    "development": "cmwungbdx0026deivhhbscyy9",
    "general": "cmwungbe2002fdeivx7o6sswk",
}

IMAGES = {
    "residential": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
    "commercial": "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
    "finance": "https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?auto=format&fit=crop&w=1200&q=80",
    "legal": "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1200&q=80",
    "development": "https://images.unsplash.com/photo-1541888946425-d0fbb18086f6?auto=format&fit=crop&w=1200&q=80",
    "general": "https://images.unsplash.com/photo-1448630360428-65456885c650?auto=format&fit=crop&w=1200&q=80",
}

AUTHOR_ID = "cmwungbcx000kdeivbg8z44k7"  # Priya Sharma

RE_FALLBACK_KEYWORDS = [
    "real estate", "housing", "property", "rera", "flat", "apartment", "land",
    "plot", "smart city", "metro", "expressway", "highway", "infrastructure",
    "builder", "township", "residential", "commercial", "rent", "lease",
    "stamp duty", "registration", "municipal", "urban development", "affordable housing",
    "pmay", "construction", "industrial park", "logistics park", "warehouse"
]

def map_category(cat_name: str) -> str:
    c = (cat_name or "").lower()
    if "residential" in c or "housing" in c:
        return "residential"
    if "commercial" in c:
        return "commercial"
    if "finance" in c or "investment" in c:
        return "finance"
    if "rera" in c or "legal" in c or "regulation" in c:
        return "legal"
    if "development" in c or "smart" in c or "infra" in c:
        return "development"
    return "general"

def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return f"{s[:75]}-{uuid.uuid4().hex[:6]}"

async def fetch_district_news(client: httpx.AsyncClient, sem: asyncio.Semaphore, dist_id: str, dist_name: str, state_name: str):
    q = f"{dist_name} real estate housing"
    url = f"https://www.bing.com/news/search?q={quote_plus(q)}&format=rss"
    async with sem:
        try:
            r = await client.get(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}, timeout=8.0)
            if r.status_code != 200 or not r.text:
                return dist_id, dist_name, state_name, []
            parsed = feedparser.parse(r.text)
            results = []
            for e in parsed.entries[:6]:
                title = sanitize_untrusted_html(getattr(e, "title", "") or "")
                summary = sanitize_untrusted_html(getattr(e, "summary", "") or getattr(e, "description", "") or "")
                raw_link = getattr(e, "link", "") or ""
                if not title or not raw_link:
                    continue
                qs = parse_qs(urlparse(raw_link).query)
                real_url = qs.get("url", [raw_link])[0]
                
                # Verify real estate relevance & district mention
                combined = f"{title} {summary}".lower()
                is_re, cat, conf, _ = classify_real_estate(title, summary)
                has_kw = any(kw in combined for kw in RE_FALLBACK_KEYWORDS)
                if not is_re and not has_kw:
                    continue
                
                # Ensure the district or state is actually relevant to the story
                if dist_name.lower() not in combined and state_name.lower() not in combined:
                    continue

                source_domain = urlparse(real_url).netloc.replace("www.", "") or "Regional News"
                results.append({
                    "title": title,
                    "summary": summary[:450] if summary else title,
                    "url": real_url,
                    "canon_url": canonicalize_url(real_url),
                    "cat_key": map_category(cat),
                    "cat_label": cat if is_re else "Regional Real Estate",
                    "source_name": source_domain,
                })
                if len(results) >= 2:
                    break
            return dist_id, dist_name, state_name, results
        except Exception:
            return dist_id, dist_name, state_name, []

async def main():
    conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
    cur = conn.cursor()

    # Get districts that do not have any PUBLISHED article yet
    cur.execute('''
        SELECT d.id, d.name, s.name
        FROM "GeoDistrict" d
        JOIN "GeoState" s ON d."stateId" = s.id
        WHERE d."isActive" = true
          AND NOT EXISTS (
              SELECT 1 FROM "Article" a
              WHERE a."districtName" = d.name AND a.status = 'PUBLISHED' AND a."isDeleted" = false
          )
        ORDER BY s.name, d.name
    ''')
    missing_dists = cur.fetchall()
    print(f"Total districts without published articles: {len(missing_dists)}")

    # Preload existing sourceUrls to avoid duplicates
    cur.execute('SELECT "sourceUrl" FROM "Article" WHERE "sourceUrl" IS NOT NULL')
    existing_urls = set(r[0] for r in cur.fetchall())

    sem = asyncio.Semaphore(8)
    t0 = time.time()
    new_articles = 0
    covered_dists = 0

    async with httpx.AsyncClient(follow_redirects=True) as client:
        batch_size = 50
        for i in range(0, len(missing_dists), batch_size):
            batch = missing_dists[i:i+batch_size]
            tasks = [fetch_district_news(client, sem, d_id, d_name, s_name) for d_id, d_name, s_name in batch]
            batch_res = await asyncio.gather(*tasks)

            for d_id, d_name, s_name, items in batch_res:
                if items:
                    inserted_for_dist = 0
                    for item in items:
                        if item["url"] in existing_urls or item["canon_url"] in existing_urls:
                            continue
                        existing_urls.add(item["url"])
                        existing_urls.add(item["canon_url"])

                        art_id = f"py_{uuid.uuid4().hex[:22]}"
                        full_title = f"{d_name} {item['cat_label']}: {item['title']}"[:240]
                        slug = slugify(f"{d_name}-{item['title']}")
                        cat_id = CATEGORIES[item["cat_key"]]
                        img_url = IMAGES[item["cat_key"]]
                        content_html = (
                            f"<p><strong>{d_name}, {s_name}:</strong> {item['summary']}</p>"
                            f"<p><em>Source: Reported by {item['source_name']}. Curated by Nesture Journal India District Intelligence.</em></p>"
                        )

                        cur.execute('''
                            INSERT INTO "Article" (
                                id, title, slug, "shortDescription", content, "featuredImage", "imageAlt",
                                "categoryId", "authorId", status, "publicationDate", "updatedDate", "readingTime",
                                "sourceName", "sourceUrl", "sourceAttribution", "stateName", "districtName",
                                "countryCode", "editorialReadiness", "relevanceStatus", "realEstateCategory",
                                "isDeleted", "isFeatured", "isBreaking", "isTrending", "isAiGenerated",
                                "viewCount", "priorityLevel"
                            ) VALUES (
                                %s, %s, %s, %s, %s, %s, %s,
                                %s, %s, 'PUBLISHED', NOW(), NOW(), 2,
                                %s, %s, %s, %s, %s,
                                'IN', 'READY_FOR_PUBLICATION', 'RELEVANT', %s,
                                false, false, false, false, false,
                                0, 1
                            )
                        ''', (
                            art_id, full_title, slug, item["summary"][:290], content_html, img_url,
                            f"{d_name} Real Estate News - {item['title'][:80]}",
                            cat_id, AUTHOR_ID,
                            item["source_name"], item["url"],
                            f"Reported by {item['source_name']}.",
                            s_name, d_name, item["cat_label"]
                        ))
                        new_articles += 1
                        inserted_for_dist += 1

                    if inserted_for_dist > 0:
                        covered_dists += 1
                        cur.execute('''
                            UPDATE "GeoDistrict"
                            SET "scanStatus" = 'COVERED', "discoveryOutcome" = 'NEWS_FOUND',
                                "lastScannedAt" = NOW(), "lastSuccessAt" = NOW()
                            WHERE id = %s
                        ''', (d_id,))
                else:
                    cur.execute('''
                        UPDATE "GeoDistrict"
                        SET "lastScannedAt" = NOW()
                        WHERE id = %s
                    ''', (d_id,))

            conn.commit()
            print(f"Processed {min(i+batch_size, len(missing_dists))}/{len(missing_dists)} districts | New Live Articles: {new_articles} | Newly Covered Districts: {covered_dists} | Elapsed: {time.time()-t0:.1f}s", flush=True)

    cur.execute('SELECT count(*) FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false')
    tot_pub = cur.fetchone()[0]
    cur.execute('SELECT count(DISTINCT "districtName") FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false AND "districtName" IS NOT NULL')
    tot_dist = cur.fetchone()[0]
    cur.execute('SELECT count(DISTINCT "stateName") FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false AND "stateName" IS NOT NULL')
    tot_state = cur.fetchone()[0]

    print("\n" + "=" * 60)
    print("ALL-INDIA DISTRICT EXPANSION COMPLETED")
    print("=" * 60)
    print(f"Total Duration: {time.time()-t0:.1f}s")
    print(f"New District Articles Published: {new_articles}")
    print(f"Total Published Articles Now: {tot_pub}")
    print(f"States/UTs Covered with Live News: {tot_state} / 36")
    print(f"Districts Covered with Live News: {tot_dist} / 793")
    print("AI Tokens Spent: 0 ($0.00)")

    cur.close()
    conn.close()

if __name__ == "__main__":
    asyncio.run(main())
