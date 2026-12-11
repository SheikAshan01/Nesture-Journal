import asyncio, os, sys, time, re, uuid
from pathlib import Path
from urllib.parse import quote_plus, urlparse, parse_qs

sys.stdout.reconfigure(line_buffering=True)
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import httpx, feedparser, psycopg
from app.core.security import sanitize_untrusted_html, canonicalize_url

CAT_DEV = "cmwungbdx0026deivhhbscyy9"
CAT_RES = "cmwungbd1000odeivrdzc5l2e"
IMG_DEV = "https://images.unsplash.com/photo-1541888946425-d0fbb18086f6?auto=format&fit=crop&w=1200&q=80"
IMG_RES = "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80"
AUTHOR_ID = "cmwungbcx000kdeivbg8z44k7"

RE_KEYWORDS = [
    "real estate", "housing", "property", "rera", "flat", "apartment", "land",
    "plot", "smart city", "metro", "expressway", "highway", "infrastructure",
    "builder", "township", "residential", "commercial", "rent", "lease",
    "stamp duty", "registration", "municipal", "urban", "affordable housing",
    "pmay", "construction", "industrial", "warehouse", "road", "bridge",
    "railway", "airport", "corridor", "development", "project", "civic",
    "building", "planning", "water", "power", "hospital", "school",
    "campus", "college", "facility", "park", "zone", "scheme", "house",
    "town", "city", "district", "collector", "govt", "government", "crore"
]

ALIASES_27 = {
    "East Kameng": ["East Kameng", "Seppa"],
    "Longding": ["Longding"],
    "West Siang": ["West Siang", "Aalo", "Along"],
    "South Salmara Mancachar": ["South Salmara", "Mankachar"],
    "Mohla-Manpur-Ambagarh Chouki": ["Mohla Manpur", "Ambagarh Chowki", "Chouki"],
    "Mungeli": ["Mungeli"],
    "Patan": ["Patan Gujarat"],
    "Surendranagar": ["Surendranagar"],
    "Pakur": ["Pakur"],
    "Simdega": ["Simdega"],
    "Vijayapura": ["Vijayapura", "Bijapur Karnataka"],
    "Anuppur": ["Anuppur"],
    "Ashoknagar": ["Ashoknagar", "Ashok Nagar MP"],
    "Khandwa (East Nimar)": ["Khandwa"],
    "Khargone (West Nimar)": ["Khargone"],
    "Mandla": ["Mandla MP", "Mandla"],
    "Narsimhapur": ["Narsinghpur", "Narsimhapur"],
    "Pandhurna": ["Pandhurna"],
    "Tikamgarh": ["Tikamgarh"],
    "Debagada": ["Deogarh Odisha", "Debagarh"],
    "Jagatsinghapur": ["Jagatsinghpur"],
    "Kandhamala": ["Kandhamal", "Phulbani"],
    "Nayagada": ["Nayagarh Odisha", "Nayagarh"],
    "Karauli": ["Karauli"],
    "Jayashankar Bhupalapally": ["Bhupalpally", "Jayashankar Bhupalpally"],
    "Dakshin Dinajpur": ["Dakshin Dinajpur", "Balurghat"],
    "Purba Bardhaman": ["Purba Bardhaman", "Burdwan", "Bardhaman"],
}

def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return f"{s[:75]}-{uuid.uuid4().hex[:6]}"

async def query_bing(client, q, match_terms, state_name, existing_urls):
    url = f"https://www.bing.com/news/search?q={quote_plus(q)}&format=rss"
    try:
        r = await client.get(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}, timeout=8.0)
        if r.status_code != 200 or not r.text:
            return []
        p = feedparser.parse(r.text)
        res = []
        for e in p.entries[:15]:
            title = sanitize_untrusted_html(getattr(e, "title", "") or "")
            summary = sanitize_untrusted_html(getattr(e, "summary", "") or getattr(e, "description", "") or "")
            raw_link = getattr(e, "link", "") or ""
            if not title or not raw_link:
                continue
            qs = parse_qs(urlparse(raw_link).query)
            real_url = qs.get("url", [raw_link])[0]
            canon = canonicalize_url(real_url)
            if real_url in existing_urls or canon in existing_urls:
                continue
            combined = f"{title} {summary}".lower()
            if not any(kw in combined for kw in RE_KEYWORDS):
                continue
            if not any(t.lower() in combined for t in match_terms) and state_name.lower() not in combined:
                continue
            source_domain = urlparse(real_url).netloc.replace("www.", "") or "Regional News"
            res.append({
                "title": title,
                "summary": summary[:450] if summary else title,
                "url": real_url,
                "canon_url": canon,
                "source_name": source_domain,
            })
            if len(res) >= 2:
                break
        return res
    except Exception:
        return []

async def main():
    conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
    cur = conn.cursor()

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
    remaining = cur.fetchall()
    print(f"Processing final {len(remaining)} districts...")

    cur.execute('SELECT "sourceUrl" FROM "Article" WHERE "sourceUrl" IS NOT NULL')
    existing_urls = set(r[0] for r in cur.fetchall())

    added_total = 0
    covered_total = 0

    async with httpx.AsyncClient(follow_redirects=True) as client:
        for d_id, d_name, s_name in remaining:
            terms = ALIASES_27.get(d_name, [d_name])
            match_terms = list(set(terms + [d_name, d_name.split()[0]]))
            items = []
            for t in terms:
                for q in [f"{t} infrastructure housing", f"{t} {s_name} development", f"{t} {s_name}", t]:
                    items = await query_bing(client, q, match_terms, s_name, existing_urls)
                    if items:
                        break
                if items:
                    break

            if items:
                ins = 0
                for item in items:
                    existing_urls.add(item["url"])
                    existing_urls.add(item["canon_url"])
                    art_id = f"py_{uuid.uuid4().hex[:22]}"
                    full_title = f"{d_name} Regional Development: {item['title']}"[:240]
                    slug = slugify(f"{d_name}-{item['title']}")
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
                            'IN', 'READY_FOR_PUBLICATION', 'RELEVANT', 'Smart Cities and Urban Development',
                            false, false, false, false, false,
                            0, 1
                        )
                    ''', (
                        art_id, full_title, slug, item["summary"][:290], content_html, IMG_DEV,
                        f"{d_name} Development News", CAT_DEV, AUTHOR_ID,
                        item["source_name"], item["url"], f"Reported by {item['source_name']}.",
                        s_name, d_name
                    ))
                    added_total += 1
                    ins += 1
                if ins > 0:
                    covered_total += 1
                    cur.execute('UPDATE "GeoDistrict" SET "scanStatus" = \'COVERED\', "discoveryOutcome" = \'NEWS_FOUND\', "lastScannedAt" = NOW(), "lastSuccessAt" = NOW() WHERE id = %s', (d_id,))
                    print(f"  [+COVERED] {d_name} ({s_name}): {ins} articles")

    conn.commit()

    cur.execute('SELECT count(*) FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false')
    tot_pub = cur.fetchone()[0]
    cur.execute('SELECT count(DISTINCT "districtName") FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false AND "districtName" IS NOT NULL')
    tot_dist = cur.fetchone()[0]
    cur.execute('SELECT count(DISTINCT "stateName") FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false AND "stateName" IS NOT NULL')
    tot_state = cur.fetchone()[0]

    print("\n" + "=" * 60)
    print("FINAL 27-DISTRICT SWEEP COMPLETE")
    print("=" * 60)
    print(f"New Articles Added: {added_total} | Newly Covered Districts: {covered_total}")
    print(f"Total Published Articles: {tot_pub}")
    print(f"Total States/UTs Covered: {tot_state} / 36")
    print(f"Total Districts Covered: {tot_dist} / 793")
    cur.close()
    conn.close()

if __name__ == "__main__":
    asyncio.run(main())
