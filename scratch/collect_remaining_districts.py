import asyncio, os, sys, time, re, uuid, json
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

AUTHOR_ID = "cmwungbcx000kdeivbg8z44k7"

RE_KEYWORDS = [
    "real estate", "housing", "property", "rera", "flat", "apartment", "land",
    "plot", "smart city", "metro", "expressway", "highway", "infrastructure",
    "builder", "township", "residential", "commercial", "rent", "lease",
    "stamp duty", "registration", "municipal", "urban development", "affordable housing",
    "pmay", "construction", "industrial park", "logistics park", "warehouse",
    "road", "bridge", "railway", "airport", "corridor", "development", "project",
    "civic", "building", "town planning", "master plan", "industrial", "sez"
]

SPECIAL_DISTRICT_ALIASES = {
    "Sri Potti Sriramulu Nellore": ["Nellore"],
    "Y.S.R. Kadapa": ["Kadapa"],
    "Dr. B.R. Ambedkar Konaseema": ["Konaseema", "Amalapuram"],
    "Ananthapuramu": ["Anantapur"],
    "Alluri Sitharama Raju": ["Paderu", "Araku"],
    "Kamrup Metropolitan": ["Guwahati"],
    "East Singhbhum": ["Jamshedpur"],
    "West Singhbhum": ["Chaibasa"],
    "Saraikela Kharsawan": ["Seraikela", "Adityapur"],
    "Sahibzada Ajit Singh Nagar": ["Mohali"],
    "Shaheed Bhagat Singh Nagar": ["Nawanshahr"],
    "Sri Muktsar Sahib": ["Muktsar"],
    "Gautam Buddha Nagar": ["Noida", "Greater Noida"],
    "Sant Ravidas Nagar": ["Bhadohi"],
    "Siddharthnagar": ["Siddharth Nagar"],
    "Kanpur Dehat": ["Kanpur"],
    "Dakshin Bastar Dantewada": ["Dantewada"],
    "Uttar Bastar Kanker": ["Kanker"],
    "Manendragarh Chirimiri Bharatpur": ["Chirimiri", "Manendragarh"],
    "Khordha": ["Bhubaneswar"],
    "Sundargarh": ["Rourkela", "Sundargarh"],
    "Ganjam": ["Berhampur", "Brahmapur"],
    "Cuttack": ["Cuttack"],
    "Purbi Champaran": ["Motihari", "East Champaran"],
    "Pashchim Champaran": ["Bettiah", "West Champaran"],
    "North 24 Parganas": ["Barasat", "Salt Lake", "New Town"],
    "South 24 Parganas": ["Baruipur", "Diamond Harbour"],
    "Purba Bardhaman": ["Bardhaman", "Burdwan"],
    "Paschim Bardhaman": ["Asansol", "Durgapur"],
    "Purba Medinipur": ["Haldia", "Digha", "Tamluk"],
    "Paschim Medinipur": ["Kharagpur", "Midnapore"],
    "Kanniyakumari": ["Kanyakumari", "Nagercoil"],
    "Thoothukkudi": ["Tuticorin", "Thoothukudi"],
    "Viluppuram": ["Villupuram"],
    "Tiruchirappalli": ["Trichy", "Tiruchirappalli"],
    "Chengalpattu": ["Chengalpattu", "Mahabalipuram"],
    "Kachchh": ["Kutch", "Bhuj", "Gandhidham"],
    "Banas Kantha": ["Banaskantha", "Palanpur"],
    "Sabar Kantha": ["Sabarkantha", "Himatnagar"],
    "Panch Mahals": ["Panchmahal", "Godhra"],
    "Chhatrapati Sambhajinagar": ["Aurangabad", "Sambhajinagar"],
    "Dharashiv": ["Osmanabad", "Dharashiv"],
    "Ahilyanagar": ["Ahmednagar", "Ahilyanagar"],
    "Raigad": ["Raigad", "Panvel", "Alibag"],
    "Thane": ["Thane", "Kalyan", "Bhiwandi"],
    "Palghar": ["Palghar", "Vasai", "Virar"],
    "Bengaluru Rural": ["Bengaluru Rural", "Devanahalli", "Hoskote"],
    "Vijayapura": ["Bijapur", "Vijayapura"],
    "Kalaburagi": ["Gulbarga", "Kalaburagi"],
    "Shivamogga": ["Shimoga", "Shivamogga"],
    "Mysuru": ["Mysore", "Mysuru"],
    "Belagavi": ["Belgaum", "Belagavi"],
    "Hubballi": ["Hubli", "Dharwad"],
    "Dharwad": ["Hubli", "Dharwad"],
    "Rangareddy": ["Ranga Reddy", "Shamshabad", "Gachibowli"],
    "Medchal Malkajgiri": ["Medchal", "Malkajgiri", "Kompally"],
    "Sangareddy": ["Sangareddy", "Patancheru"],
    "Hanumakonda": ["Warangal", "Hanamkonda"],
    "Didwana Kuchaman": ["Didwana", "Kuchaman"],
    "Kotputli Behror": ["Kotputli", "Behror"],
    "Khairthal Tijara": ["Bhiwadi", "Tijara"],
    "Deeg": ["Deeg", "Bharatpur"],
    "Phalodi": ["Phalodi"],
    "Udhamsingh Nagar": ["Rudrapur", "Kashipur"],
    "Nainital": ["Nainital", "Haldwani"],
    "Solan": ["Solan", "Baddi"],
    "Sirmaur": ["Sirmaur", "Nahan", "Paonta Sahib"],
    "Kangra": ["Kangra", "Dharamshala"],
    "Kullu": ["Kullu", "Manali"],
}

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
    if "development" in c or "smart" in c or "infra" in c or "urban" in c:
        return "development"
    return "development"

def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return f"{s[:75]}-{uuid.uuid4().hex[:6]}"

def build_search_terms(dist_name: str, aliases_json: str, cities_json: str):
    terms = []
    if dist_name in SPECIAL_DISTRICT_ALIASES:
        terms.extend(SPECIAL_DISTRICT_ALIASES[dist_name])
    try:
        for c in json.loads(cities_json or "[]"):
            if c and len(c) >= 4 and c not in terms:
                terms.append(c)
    except Exception:
        pass
    try:
        for a in json.loads(aliases_json or "[]"):
            if a and len(a) >= 4 and a not in terms:
                terms.append(a)
    except Exception:
        pass
    if dist_name not in terms:
        terms.append(dist_name)
    # Also add last word if multi-word like "Dakshin Dinajpur" or "East Khasi Hills"
    parts = dist_name.split()
    if len(parts) >= 2 and len(parts[-1]) >= 5 and parts[-1].lower() not in {"nagar", "district", "valley", "hills", "island", "islands", "pradesh", "parganas", "rural", "urban", "south", "north", "east", "west", "central", "middle"}:
        if parts[-1] not in terms:
            terms.append(parts[-1])
    return terms[:3]

async def query_bing(client: httpx.AsyncClient, q: str, match_terms: list, state_name: str):
    url = f"https://www.bing.com/news/search?q={quote_plus(q)}&format=rss"
    try:
        r = await client.get(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}, timeout=7.5)
        if r.status_code != 200 or not r.text:
            return []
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

            combined = f"{title} {summary}".lower()
            is_re, cat, conf, _ = classify_real_estate(title, summary)
            has_kw = any(kw in combined for kw in RE_KEYWORDS)
            if not is_re and not has_kw:
                continue

            # Must match at least one district term/alias/city or state
            if not any(t.lower() in combined for t in match_terms) and state_name.lower() not in combined:
                continue

            source_domain = urlparse(real_url).netloc.replace("www.", "") or "Regional News"
            results.append({
                "title": title,
                "summary": summary[:450] if summary else title,
                "url": real_url,
                "canon_url": canonicalize_url(real_url),
                "cat_key": map_category(cat) if is_re else "development",
                "cat_label": cat if is_re else "Infrastructure & Property",
                "source_name": source_domain,
            })
            if len(results) >= 2:
                break
        return results
    except Exception:
        return []

async def fetch_district_multi_tier(client: httpx.AsyncClient, sem: asyncio.Semaphore, dist_id: str, dist_name: str, state_name: str, aliases_json: str, cities_json: str):
    terms = build_search_terms(dist_name, aliases_json, cities_json)
    primary_term = terms[0]
    match_terms = list(set(terms + [dist_name]))

    async with sem:
        # Tier 1: primary term + real estate property
        res = await query_bing(client, f"{primary_term} real estate property", match_terms, state_name)
        if res:
            return dist_id, dist_name, state_name, res

        # Tier 2: primary term + housing infrastructure development
        res = await query_bing(client, f"{primary_term} housing infrastructure development", match_terms, state_name)
        if res:
            return dist_id, dist_name, state_name, res

        # Tier 3: term + state_name + project road building
        res = await query_bing(client, f"{primary_term} {state_name} project road infrastructure", match_terms, state_name)
        if res:
            return dist_id, dist_name, state_name, res

        # Tier 4: If alias/city differs from dist_name, try dist_name + state_name
        if primary_term != dist_name:
            res = await query_bing(client, f"{dist_name} {state_name} development project", match_terms, state_name)
            if res:
                return dist_id, dist_name, state_name, res

        return dist_id, dist_name, state_name, []

async def main():
    conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
    cur = conn.cursor()

    cur.execute('''
        SELECT d.id, d.name, s.name, d.aliases, d."majorCities"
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
    print(f"Remaining districts to collect: {len(missing_dists)}")

    cur.execute('SELECT "sourceUrl" FROM "Article" WHERE "sourceUrl" IS NOT NULL')
    existing_urls = set(r[0] for r in cur.fetchall())

    sem = asyncio.Semaphore(10)
    t0 = time.time()
    new_articles = 0
    newly_covered = 0

    async with httpx.AsyncClient(follow_redirects=True) as client:
        batch_size = 40
        for i in range(0, len(missing_dists), batch_size):
            batch = missing_dists[i:i+batch_size]
            tasks = [
                fetch_district_multi_tier(client, sem, d_id, d_name, s_name, al, mc)
                for d_id, d_name, s_name, al, mc in batch
            ]
            batch_res = await asyncio.gather(*tasks)

            for d_id, d_name, s_name, items in batch_res:
                if items:
                    inserted = 0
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
                            f"{d_name} Real Estate News",
                            cat_id, AUTHOR_ID,
                            item["source_name"], item["url"],
                            f"Reported by {item['source_name']}.",
                            s_name, d_name, item["cat_label"]
                        ))
                        new_articles += 1
                        inserted += 1

                    if inserted > 0:
                        newly_covered += 1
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
            print(f"Batch {min(i+batch_size, len(missing_dists))}/{len(missing_dists)} | +{new_articles} articles | +{newly_covered} districts | {time.time()-t0:.1f}s", flush=True)

    cur.execute('SELECT count(*) FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false')
    tot_pub = cur.fetchone()[0]
    cur.execute('SELECT count(DISTINCT "districtName") FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false AND "districtName" IS NOT NULL')
    tot_dist = cur.fetchone()[0]
    cur.execute('SELECT count(DISTINCT "stateName") FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false AND "stateName" IS NOT NULL')
    tot_state = cur.fetchone()[0]

    print("\n" + "=" * 60)
    print("MULTI-TIER DISTRICT EXPANSION COMPLETE")
    print("=" * 60)
    print(f"New Articles Published: {new_articles}")
    print(f"Total Published Articles Now: {tot_pub}")
    print(f"States/UTs Covered: {tot_state} / 36")
    print(f"Districts Covered: {tot_dist} / 793")
    print("AI Tokens Spent: 0 ($0.00)")

    cur.close()
    conn.close()

if __name__ == "__main__":
    asyncio.run(main())
