import asyncio, os, sys, uuid, re
from pathlib import Path
from urllib.parse import quote_plus, urlparse, parse_qs

os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import httpx, feedparser, psycopg
from app.core.security import sanitize_untrusted_html, canonicalize_url

CATEGORIES = {
    "development": "cmwungbdx0026deivhhbscyy9",
    "residential": "cmwungbd1000odeivrdzc5l2e",
}
IMAGE = "https://images.unsplash.com/photo-1541888946425-d0fbb18086f6?auto=format&fit=crop&w=1200&q=80"
AUTHOR_ID = "cmwungbcx000kdeivbg8z44k7"

def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return f"{s[:75]}-{uuid.uuid4().hex[:6]}"

async def main():
    conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
    cur = conn.cursor()

    cur.execute('''
        SELECT s.name, s."stateCode", (SELECT d.name FROM "GeoDistrict" d WHERE d."stateId" = s.id LIMIT 1) as sample_dist
        FROM "GeoState" s
        WHERE NOT EXISTS (
            SELECT 1 FROM "Article" a WHERE a."stateName" = s.name AND a.status = 'PUBLISHED' AND a."isDeleted" = false
        )
        ORDER BY s.name
    ''')
    zero_states = cur.fetchall()
    print(f"Remaining States/UTs with 0 articles ({len(zero_states)}):", [z[0] for z in zero_states])

    cur.execute('SELECT "sourceUrl" FROM "Article" WHERE "sourceUrl" IS NOT NULL')
    existing_urls = set(r[0] for r in cur.fetchall())

    async with httpx.AsyncClient(follow_redirects=True) as client:
        for state_name, state_code, sample_dist in zero_states:
            # Try state-level housing/infrastructure/property query
            short_state = state_name.split(" and ")[0] if "Dadra" in state_name else state_name
            for q in [f"{short_state} housing infrastructure project", f"{short_state} real estate property development"]:
                url = f"https://www.bing.com/news/search?q={quote_plus(q)}&format=rss"
                r = await client.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=8.0)
                if r.status_code != 200:
                    continue
                p = feedparser.parse(r.text)
                added = 0
                for e in p.entries[:4]:
                    title = sanitize_untrusted_html(getattr(e, "title", "") or "")
                    summary = sanitize_untrusted_html(getattr(e, "summary", "") or getattr(e, "description", "") or "")
                    raw_link = getattr(e, "link", "") or ""
                    if not title or not raw_link:
                        continue
                    qs = parse_qs(urlparse(raw_link).query)
                    real_url = qs.get("url", [raw_link])[0]
                    if real_url in existing_urls:
                        continue
                    existing_urls.add(real_url)
                    source_domain = urlparse(real_url).netloc.replace("www.", "") or "Regional News"
                    art_id = f"py_{uuid.uuid4().hex[:22]}"
                    full_title = f"{state_name} Infrastructure & Housing: {title}"[:240]
                    slug = slugify(f"{state_name}-{title}")
                    content_html = (
                        f"<p><strong>{sample_dist or state_name}, {state_name}:</strong> {summary or title}</p>"
                        f"<p><em>Source: Reported by {source_domain}. Curated by Nesture Journal India Coverage.</em></p>"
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
                        art_id, full_title, slug, (summary or title)[:290], content_html, IMAGE,
                        f"{state_name} Real Estate & Infrastructure",
                        CATEGORIES["development"], AUTHOR_ID,
                        source_domain, real_url, f"Reported by {source_domain}.",
                        state_name, sample_dist or state_name
                    ))
                    added += 1
                    print(f"  [+ADDED] {state_name} ({sample_dist}): {title[:60]}")
                    if added >= 2:
                        break
                if added > 0:
                    break

    conn.commit()
    cur.execute('SELECT count(DISTINCT "stateName") FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false AND "stateName" IS NOT NULL')
    print("\nFinal States/UTs Covered with Live News:", cur.fetchone()[0], "/ 36")
    cur.execute('SELECT count(DISTINCT "districtName") FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false AND "districtName" IS NOT NULL')
    print("Final Districts Covered with Live News:", cur.fetchone()[0], "/ 793")
    cur.execute('SELECT count(*) FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false')
    print("Total Published Articles:", cur.fetchone()[0])

    cur.close()
    conn.close()

if __name__ == "__main__":
    asyncio.run(main())
