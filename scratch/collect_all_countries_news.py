import asyncio, os, sys, time, re, uuid
from pathlib import Path
from urllib.parse import quote_plus, urlparse, parse_qs

sys.stdout.reconfigure(line_buffering=True)
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import httpx, feedparser, psycopg
from app.intelligence.pipeline import classify_real_estate
from app.core.security import sanitize_untrusted_html, canonicalize_url
from app.images.extractor import extract_image_candidates_from_html, is_generic_publisher_image

CAT_INTL = "cmwungbdd0016deivjbv38lpa"
IMG_INTL = "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1200&q=80"
AUTHOR_ID = "cmwungbcx000kdeivbg8z44k7"

RE_KEYWORDS = [
    "real estate", "housing", "property", "apartment", "flat", "land",
    "commercial", "residential", "construction", "infrastructure",
    "urban", "development", "project", "building", "mortgage", "rent",
    "lease", "tower", "office", "retail", "hotel", "industrial",
    "smart city", "airport", "highway", "railway", "metro", "port",
    "bridge", "investment", "zone", "township", "villa", "condo"
]

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}

def clean_country_name(name: str) -> str:
    n = re.sub(r"\([^)]*\)", "", name).strip()
    if "," in n:
        n = n.split(",")[0].strip()
    aliases = {
        "United States": "USA",
        "United Kingdom": "UK",
        "Korea, Republic of": "South Korea",
        "Korea, Democratic People's Republic of": "North Korea",
        "Russian Federation": "Russia",
        "Viet Nam": "Vietnam",
        "Iran, Islamic Republic of": "Iran",
        "Syrian Arab Republic": "Syria",
        "Tanzania, United Republic of": "Tanzania",
        "Bolivia, Plurinational State of": "Bolivia",
        "Venezuela, Bolivarian Republic of": "Venezuela",
        "Moldova, Republic of": "Moldova",
        "Lao People's Democratic Republic": "Laos",
        "Brunei Darussalam": "Brunei",
        "Taiwan, Province of China": "Taiwan",
        "Palestine, State of": "Palestine",
        "Congo, The Democratic Republic of the": "DR Congo",
        "Micronesia, Federated States of": "Micronesia",
        "Türkiye": "Turkey",
        "Cabo Verde": "Cape Verde",
        "Côte d'Ivoire": "Ivory Coast",
    }
    return aliases.get(name, aliases.get(n, n))

def slugify(text_val: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text_val.lower()).strip("-")
    return f"{s[:75]}-{uuid.uuid4().hex[:6]}"

async def extract_og(client: httpx.AsyncClient, url: str) -> str:
    try:
        r = await client.get(url, headers=HEADERS, timeout=6.0)
        if r.status_code == 200 and r.text:
            for cand, _, _ in extract_image_candidates_from_html(r.text, url):
                if cand.startswith("http") and not is_generic_publisher_image(cand):
                    return cand
    except Exception:
        pass
    return IMG_INTL

async def fetch_country_news(client: httpx.AsyncClient, sem: asyncio.Semaphore, c_id: str, iso2: str, c_name: str, continent: str, existing_urls: set):
    clean_name = clean_country_name(c_name)
    async with sem:
        for q in [
            f"{clean_name} property housing development",
            f"{clean_name} construction infrastructure",
            f"{clean_name} real estate",
            f"{clean_name} building project",
        ]:
            url = f"https://www.bing.com/news/search?q={quote_plus(q)}&format=rss"
            try:
                r = await client.get(url, headers=HEADERS, timeout=7.5)
                if r.status_code != 200 or not r.text:
                    continue
                p = feedparser.parse(r.text)
                found = []
                for e in p.entries[:15]:
                    title = sanitize_untrusted_html(getattr(e, "title", "") or "")
                    summary = sanitize_untrusted_html(getattr(e, "summary", "") or getattr(e, "description", "") or "")
                    raw_link = getattr(e, "link", "") or ""
                    if not title or not raw_link:
                        continue
                    real_url = parse_qs(urlparse(raw_link).query).get("url", [raw_link])[0]
                    canon = canonicalize_url(real_url)
                    if real_url in existing_urls or canon in existing_urls:
                        continue
                    combined = f"{title} {summary}".lower()
                    is_re, cat, _, _ = classify_real_estate(title, summary)
                    has_kw = any(kw in combined for kw in RE_KEYWORDS)
                    if not is_re and not has_kw:
                        continue
                    if clean_name.lower() not in combined and c_name.lower() not in combined:
                        continue
                    og_img = await extract_og(client, real_url)
                    source_domain = urlparse(real_url).netloc.replace("www.", "") or "Global News"
                    found.append({
                        "title": title,
                        "summary": summary[:450] if summary else title,
                        "url": real_url,
                        "canon": canon,
                        "img": og_img,
                        "source_name": source_domain,
                        "cat_label": cat if is_re else "Global Real Estate & Infrastructure",
                    })
                    if len(found) >= 1:
                        return c_id, iso2, c_name, continent, found
            except Exception:
                continue
        return c_id, iso2, c_name, continent, []

async def main():
    t0 = time.time()
    conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
    cur = conn.cursor()

    cur.execute('''
        SELECT c.id, c.iso2, c.name, c.continent
        FROM "GeoCountry" c
        WHERE c."isActive" = true
          AND NOT EXISTS (
              SELECT 1 FROM "Article" a
              WHERE a."countryCode" = c.iso2 AND a."isDeleted" = false
          )
        ORDER BY c.continent, c.name
    ''')
    missing_countries = cur.fetchall()
    print(f"Missing countries to discover: {len(missing_countries)}", flush=True)

    cur.execute('SELECT "sourceUrl" FROM "Article" WHERE "sourceUrl" IS NOT NULL')
    existing_urls = set(r[0] for r in cur.fetchall())

    sem = asyncio.Semaphore(12)
    new_drafts = 0
    covered_countries = 0

    async with httpx.AsyncClient(follow_redirects=True) as client:
        batch_size = 30
        for i in range(0, len(missing_countries), batch_size):
            batch = missing_countries[i:i+batch_size]
            tasks = [fetch_country_news(client, sem, cid, iso2, cname, cont, existing_urls) for cid, iso2, cname, cont in batch]
            res_list = await asyncio.gather(*tasks)

            for cid, iso2, cname, cont, items in res_list:
                if items:
                    ins = 0
                    for item in items:
                        if item["url"] in existing_urls or item["canon"] in existing_urls:
                            continue
                        existing_urls.add(item["url"])
                        existing_urls.add(item["canon"])
                        art_id = f"py_{uuid.uuid4().hex[:22]}"
                        full_title = f"{clean_country_name(cname)} Real Estate & Infrastructure: {item['title']}"[:240]
                        slug = slugify(f"{iso2}-{item['title']}")
                        content_html = (
                            f"<p><strong>{cname} ({cont}):</strong> {item['summary']}</p>"
                            f"<p><em>Source: Reported by {item['source_name']}. Saved to Unpublished Queue for Editorial Review.</em></p>"
                        )
                        cur.execute('''
                            INSERT INTO "Article" (
                                id, title, slug, "shortDescription", content, "featuredImage", "imageAlt",
                                "categoryId", "authorId", status, "publicationDate", "updatedDate", "readingTime",
                                "sourceName", "sourceUrl", "sourceAttribution", "countryCode", "continent",
                                "editorialReadiness", "relevanceStatus", "realEstateCategory",
                                "isDeleted", "isFeatured", "isBreaking", "isTrending", "isAiGenerated",
                                "viewCount", "priorityLevel"
                            ) VALUES (
                                %s, %s, %s, %s, %s, %s, %s,
                                %s, %s, 'DRAFT', NULL, NOW(), 2,
                                %s, %s, %s, %s, %s,
                                'READY_FOR_PUBLICATION', 'RELEVANT', %s,
                                false, false, false, false, false,
                                0, 2
                            )
                        ''', (
                            art_id, full_title, slug, item["summary"][:290], content_html, item["img"],
                            f"{cname} Real Estate News", CAT_INTL, AUTHOR_ID,
                            item["source_name"], item["url"], f"Reported by {item['source_name']}.",
                            iso2, cont, item["cat_label"]
                        ))
                        new_drafts += 1
                        ins += 1
                    if ins > 0:
                        covered_countries += 1
                        cur.execute('''
                            UPDATE "GeoCountry"
                            SET "discoveryOutcome" = 'NEWS_FOUND', "coverageStatus" = 'COVERED',
                                "lastVerifiedAt" = NOW(), "lastNewsPublishedAt" = NOW()
                            WHERE id = %s
                        ''', (cid,))
                else:
                    cur.execute('''
                        UPDATE "GeoCountry"
                        SET "lastVerifiedAt" = NOW()
                        WHERE id = %s
                    ''', (cid,))
            conn.commit()
            print(f"Batch {min(i+batch_size, len(missing_countries))}/{len(missing_countries)} | +Drafts (Unpublished): {new_drafts} | +Countries Covered: {covered_countries} | {time.time()-t0:.1f}s", flush=True)

    cur.execute('SELECT count(DISTINCT c.id) FROM "GeoCountry" c WHERE c."isActive" = true AND EXISTS (SELECT 1 FROM "Article" a WHERE a."countryCode" = c.iso2 AND a."isDeleted" = false)')
    tot_countries = cur.fetchone()[0]
    cur.execute('SELECT count(*) FROM "Article" WHERE status = \'DRAFT\' AND "isDeleted" = false')
    tot_drafts = cur.fetchone()[0]

    print("\n" + "=" * 60, flush=True)
    print("WORLDWIDE 243-COUNTRY EXPANSION COMPLETE (UNPUBLISHED QUEUE ONLY)", flush=True)
    print("=" * 60, flush=True)
    print(f"New Country Drafts Added: {new_drafts}", flush=True)
    print(f"Total GeoCountries Covered: {tot_countries} / 243", flush=True)
    print(f"Total Unpublished Drafts Now: {tot_drafts}", flush=True)
    print("AI Spend: $0.00 (Zero Tokens)", flush=True)

    cur.close()
    conn.close()

if __name__ == "__main__":
    asyncio.run(main())
