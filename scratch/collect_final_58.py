import asyncio, os, sys, time, re, uuid
from pathlib import Path
from urllib.parse import quote_plus, urlparse, parse_qs

sys.stdout.reconfigure(line_buffering=True)
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import httpx, feedparser, psycopg
from app.intelligence.pipeline import classify_real_estate
from app.core.security import sanitize_untrusted_html, canonicalize_url

CATEGORIES = {
    "residential": "cmwungbd1000odeivrdzc5l2e",
    "commercial": "cmwungbda000xdeivkvuwddhi",
    "finance": "cmwungbdi001fdeivxcwqmn3m",
    "legal": "cmwungbdn001odeivnraz17xj",
    "development": "cmwungbdx0026deivhhbscyy9",
}
IMAGES = {
    "residential": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
    "commercial": "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
    "finance": "https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?auto=format&fit=crop&w=1200&q=80",
    "legal": "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1200&q=80",
    "development": "https://images.unsplash.com/photo-1541888946425-d0fbb18086f6?auto=format&fit=crop&w=1200&q=80",
}
AUTHOR_ID = "cmwungbcx000kdeivbg8z44k7"

RE_KEYWORDS = [
    "real estate", "housing", "property", "rera", "flat", "apartment", "land",
    "plot", "smart city", "metro", "expressway", "highway", "infrastructure",
    "builder", "township", "residential", "commercial", "rent", "lease",
    "stamp duty", "registration", "municipal", "urban", "affordable housing",
    "pmay", "construction", "industrial", "warehouse", "road", "bridge",
    "railway", "airport", "corridor", "development", "project", "civic",
    "building", "planning", "water", "power", "bridge", "hospital", "school",
    "campus", "college", "facility", "stadium", "park", "zone", "scheme"
]

EXACT_58_ALIASES = {
    "East Kameng": ["East Kameng", "Seppa"],
    "East Siang": ["East Siang", "Pasighat"],
    "Longding": ["Longding"],
    "West Siang": ["West Siang", "Aalo", "Along"],
    "Marigaon": ["Morigaon", "Marigaon"],
    "South Salmara Mancachar": ["South Salmara", "Mankachar"],
    "Buxar": ["Buxar"],
    "Jehanabad": ["Jehanabad"],
    "Madhepura": ["Madhepura"],
    "Sheikhpura": ["Sheikhpura"],
    "Kabeerdham": ["Kabirdham", "Kawardha", "Kabeerdham"],
    "Mohla-Manpur-Ambagarh Chouki": ["Mohla Manpur", "Ambagarh Chowki", "Mohla-Manpur"],
    "Mungeli": ["Mungeli"],
    "Dangs": ["Dang", "Ahwa", "Dangs"],
    "Panch Mahals": ["Godhra", "Panchmahal"],
    "Patan": ["Patan Gujarat"],
    "Surendranagar": ["Surendranagar"],
    "Tapi": ["Tapi district", "Vyara"],
    "Latehar": ["Latehar"],
    "Pakur": ["Pakur"],
    "Saraikela Kharsawan": ["Seraikela", "Saraikela", "Adityapur"],
    "Simdega": ["Simdega"],
    "Vijayapura": ["Bijapur", "Vijayapura"],
    "Agar-Malwa": ["Agar Malwa"],
    "Anuppur": ["Anuppur"],
    "Ashoknagar": ["Ashoknagar", "Ashok Nagar"],
    "Bhind": ["Bhind"],
    "Khandwa (East Nimar)": ["Khandwa"],
    "Khargone (West Nimar)": ["Khargone"],
    "Mandla": ["Mandla"],
    "Narsimhapur": ["Narsinghpur", "Narsimhapur"],
    "Pandhurna": ["Pandhurna"],
    "Satna": ["Satna"],
    "Tikamgarh": ["Tikamgarh"],
    "Thoubal": ["Thoubal"],
    "Ukhrul": ["Ukhrul"],
    "West Garo Hills": ["Tura", "West Garo Hills"],
    "Saitual": ["Saitual"],
    "Tuensang": ["Tuensang"],
    "Baragada": ["Bargarh"],
    "Boudh": ["Boudh"],
    "Debagada": ["Deogarh Odisha", "Debagarh"],
    "Jagatsinghapur": ["Jagatsinghpur"],
    "Kandhamala": ["Kandhamal", "Phulbani"],
    "Nayagada": ["Nayagarh"],
    "Shahid Bhagat Singh Nagar": ["Nawanshahr", "SBS Nagar"],
    "Didwana-Kuchaman": ["Didwana", "Kuchaman"],
    "Karauli": ["Karauli"],
    "Salumbar": ["Salumbar"],
    "Namakkal": ["Namakkal"],
    "Jangoan": ["Jangaon"],
    "Jayashankar Bhupalapally": ["Bhupalpally", "Jayashankar Bhupalpally"],
    "Kumuram Bheem Asifabad": ["Asifabad", "Komaram Bheem"],
    "West Tripura": ["Agartala", "West Tripura"],
    "Kheri": ["Lakhimpur Kheri"],
    "Dakshin Dinajpur": ["Balurghat", "Dakshin Dinajpur"],
    "Purba Bardhaman": ["Bardhaman", "Burdwan"],
    "Uttar Dinajpur": ["Raiganj", "Uttar Dinajpur"],
}

def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return f"{s[:75]}-{uuid.uuid4().hex[:6]}"

async def query_bing(client, q, match_terms, state_name):
    url = f"https://www.bing.com/news/search?q={quote_plus(q)}&format=rss"
    try:
        r = await client.get(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}, timeout=8.0)
        if r.status_code != 200 or not r.text:
            return []
        p = feedparser.parse(r.text)
        res = []
        for e in p.entries[:8]:
            title = sanitize_untrusted_html(getattr(e, "title", "") or "")
            summary = sanitize_untrusted_html(getattr(e, "summary", "") or getattr(e, "description", "") or "")
            raw_link = getattr(e, "link", "") or ""
            if not title or not raw_link:
                continue
            qs = parse_qs(urlparse(raw_link).query)
            real_url = qs.get("url", [raw_link])[0]
            combined = f"{title} {summary}".lower()
            is_re, cat, conf, _ = classify_real_estate(title, summary)
            has_kw = any(kw in combined for kw in RE_KEYWORDS)
            if not is_re and not has_kw:
                continue
            if not any(t.lower() in combined for t in match_terms) and state_name.lower() not in combined:
                continue
            source_domain = urlparse(real_url).netloc.replace("www.", "") or "Regional News"
            res.append({
                "title": title,
                "summary": summary[:450] if summary else title,
                "url": real_url,
                "canon_url": canonicalize_url(real_url),
                "cat_key": "residential" if "hous" in combined or "flat" in combined or "real estate" in combined else "development",
                "cat_label": cat if is_re else "Infrastructure & Development",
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
            terms = EXACT_58_ALIASES.get(d_name, [d_name])
            match_terms = list(set(terms + [d_name, d_name.split()[0]]))
            items = []
            for t in terms:
                for q in [f"{t} {s_name} real estate housing property", f"{t} {s_name} infrastructure project road", f"{t} {s_name}"]:
                    items = await query_bing(client, q, match_terms, s_name)
                    if items:
                        break
                if items:
                    break

            if items:
                ins = 0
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
                        f"{d_name} Real Estate News", cat_id, AUTHOR_ID,
                        item["source_name"], item["url"], f"Reported by {item['source_name']}.",
                        s_name, d_name, item["cat_label"]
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
    print("FINAL 58-DISTRICT SWEEP COMPLETE")
    print("=" * 60)
    print(f"New Articles Added: {added_total} | Newly Covered Districts: {covered_total}")
    print(f"Total Published Articles: {tot_pub}")
    print(f"Total States/UTs Covered: {tot_state} / 36")
    print(f"Total Districts Covered: {tot_dist} / 793")
    cur.close()
    conn.close()

if __name__ == "__main__":
    asyncio.run(main())
