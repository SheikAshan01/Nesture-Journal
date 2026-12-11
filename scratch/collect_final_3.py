import asyncio, os, sys, re, uuid
from pathlib import Path
from urllib.parse import quote_plus, urlparse, parse_qs

os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import httpx, feedparser, psycopg
from app.core.security import sanitize_untrusted_html, canonicalize_url

CAT_DEV = "cmwungbdx0026deivhhbscyy9"
IMG_DEV = "https://images.unsplash.com/photo-1541888946425-d0fbb18086f6?auto=format&fit=crop&w=1200&q=80"
AUTHOR_ID = "cmwungbcx000kdeivbg8z44k7"

def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return f"{s[:75]}-{uuid.uuid4().hex[:6]}"

async def main():
    conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
    cur = conn.cursor()
    cur.execute('SELECT "sourceUrl" FROM "Article" WHERE "sourceUrl" IS NOT NULL')
    existing_urls = set(r[0] for r in cur.fetchall())

    targets = [
        ("Yanam", "Puducherry", "Yanam Puducherry infrastructure development"),
        ("Mahe", "Puducherry", "Mahe Puducherry infrastructure development"),
        ("Shahdara", "Delhi", "Shahdara Delhi housing property"),
    ]

    async with httpx.AsyncClient(follow_redirects=True) as client:
        for d_name, s_name, q in targets:
            r = await client.get(f"https://www.bing.com/news/search?q={quote_plus(q)}&format=rss", headers={"User-Agent": "Mozilla/5.0"}, timeout=8.0)
            p = feedparser.parse(r.text)
            for e in p.entries[:10]:
                title = sanitize_untrusted_html(getattr(e, "title", "") or "")
                summary = sanitize_untrusted_html(getattr(e, "summary", "") or getattr(e, "description", "") or "")
                raw_link = getattr(e, "link", "") or ""
                if not title or not raw_link:
                    continue
                real_url = parse_qs(urlparse(raw_link).query).get("url", [raw_link])[0]
                if real_url in existing_urls:
                    continue
                existing_urls.add(real_url)
                source_domain = urlparse(real_url).netloc.replace("www.", "") or "Regional News"
                art_id = f"py_{uuid.uuid4().hex[:22]}"
                full_title = f"{d_name} Development & Housing: {title}"[:240]
                slug = slugify(f"{d_name}-{title}")
                content_html = (
                    f"<p><strong>{d_name}, {s_name}:</strong> {summary or title}</p>"
                    f"<p><em>Source: Reported by {source_domain}. Curated by Nesture Journal India District Intelligence.</em></p>"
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
                        'IN', 'READY_FOR_PUBLICATION', 'RELEVANT', 'Smart Cities and Urban Development',
                        false, false, false, false, false,
                        0, 1
                    )
                ''', (
                    art_id, full_title, slug, (summary or title)[:290], content_html, IMG_DEV,
                    f"{d_name} Development News", CAT_DEV, AUTHOR_ID,
                    source_domain, real_url, f"Reported by {source_domain}.",
                    s_name, d_name
                ))
                print(f"  [+COVERED] {d_name} ({s_name}): {title[:60]}")
                break

    conn.commit()
    cur.execute('SELECT count(*) FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false')
    print("Total Published Articles:", cur.fetchone()[0])
    cur.execute('SELECT count(DISTINCT d.id) FROM "GeoDistrict" d WHERE EXISTS (SELECT 1 FROM "Article" a WHERE a."districtName" = d.name AND a.status = \'PUBLISHED\' AND a."isDeleted" = false)')
    print("GeoDistricts Covered:", cur.fetchone()[0], "/ 793")
    cur.close()
    conn.close()

if __name__ == "__main__":
    asyncio.run(main())
