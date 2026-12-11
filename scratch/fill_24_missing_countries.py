import asyncio, html, os, re, sys, time, unicodedata, uuid
from pathlib import Path
from urllib.parse import parse_qs, quote_plus, urlparse

sys.stdout.reconfigure(line_buffering=True)
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import feedparser
import httpx
import psycopg
from app.core.config import get_settings
from app.core.security import canonicalize_url, sanitize_untrusted_html
from app.images.extractor import extract_image_candidates_from_html
from app.intelligence.pipeline import classify_real_estate

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
}

AUTHOR_ID = "cmwungbcx000kdeivbg8z44k7"
INTL_CATEGORY_ID = "cmwungbdd0016deivjbv38lpa"

ALIASES = {
    "IO": ["Diego Garcia", "Chagos Islands", "British Indian Ocean Territory"],
    "CC": ["Cocos Islands", "Cocos Keeling Islands"],
    "KM": ["Comoros"],
    "CD": ["DR Congo", "Democratic Republic of Congo", "Kinshasa"],
    "CK": ["Cook Islands"],
    "FO": ["Faroe Islands"],
    "PF": ["French Polynesia", "Tahiti"],
    "GP": ["Guadeloupe"],
    "KI": ["Kiribati"],
    "FM": ["Micronesia"],
    "NC": ["New Caledonia", "Noumea"],
    "NF": ["Norfolk Island"],
    "RE": ["Reunion Island", "La Reunion"],
    "BL": ["Saint Barthelemy", "St Barts"],
    "SH": ["Saint Helena", "Ascension Island", "Tristan da Cunha"],
    "MF": ["Saint Martin island", "St Martin"],
    "PM": ["Saint Pierre and Miquelon"],
    "WS": ["Samoa", "Apia Samoa"],
    "ST": ["Sao Tome and Principe"],
    "SX": ["Sint Maarten"],
    "SJ": ["Svalbard", "Longyearbyen"],
    "TK": ["Tokelau"],
    "WF": ["Wallis and Futuna"],
    "AX": ["Aland Islands", "Mariehamn"],
}

def strip_accents(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c))

def slugify(text_val: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", strip_accents(text_val).lower()).strip("-")
    return f"{s[:75]}-{uuid.uuid4().hex[:6]}"

def extract_bing_rss_images(xml_text: str) -> dict[str, str]:
    images_by_url: dict[str, str] = {}
    for item_xml in re.findall(r"<item>(.*?)</item>", xml_text or "", re.S):
        img_m = re.search(r"<News:Image[^>]*>(.*?)</News:Image>", item_xml, re.S)
        link_m = re.search(r"<link[^>]*>(.*?)</link>", item_xml, re.S)
        if not img_m or not link_m:
            continue
        img_url = html.unescape(img_m.group(1).strip())
        if img_url.startswith("//"):
            img_url = f"https:{img_url}"
        if not img_url.startswith("http"):
            continue
        if "pid=News" in img_url and "&w=" not in img_url:
            img_url += "&w=960&h=540&c=7"
        raw_link = html.unescape(link_m.group(1).strip())
        real_url = parse_qs(urlparse(raw_link).query).get("url", [raw_link])[0]
        images_by_url[raw_link] = img_url
        images_by_url[real_url] = img_url
    return images_by_url

async def is_valid_image(client: httpx.AsyncClient, url: str) -> bool:
    if not url or not url.startswith("http") or "unsplash.com" in url.lower():
        return False
    try:
        r = await client.head(url, headers=HEADERS, timeout=5.0)
        if r.status_code in (403, 405):
            r = await client.get(url, headers=HEADERS, timeout=5.0)
        if r.status_code < 400:
            ct = (r.headers.get("content-type") or "").lower()
            return ("image" in ct) or (not ct)
    except Exception:
        pass
    return False

async def resolve_article_image(client: httpx.AsyncClient, article_url: str, bing_img: str | None, fallback_query: str) -> str | None:
    # 1. Direct og:image / MSN API
    if "msn.com/" in article_url:
        m = re.search(r"/([a-z]{2}-[a-z]{2})/.*?(?:ar|vi|ss)-([A-Za-z0-9]+)", article_url)
        if m:
            try:
                r = await client.get(f"https://assets.msn.com/content/view/v2/Detail/{m.group(1)}/{m.group(2)}", headers=HEADERS, timeout=6.0)
                if r.status_code == 200:
                    for obj in r.json().get("imageResources", []):
                        u = obj.get("url", "")
                        if u.startswith("http") and "logo" not in (obj.get("title") or "").lower():
                            return u
            except Exception:
                pass
    try:
        r = await client.get(article_url, headers=HEADERS, timeout=7.0)
        if r.status_code == 200 and r.text:
            for cand_url, _, _ in extract_image_candidates_from_html(r.text, article_url):
                if await is_valid_image(client, cand_url):
                    return cand_url
    except Exception:
        pass
    if bing_img and await is_valid_image(client, bing_img):
        return bing_img
    # 2. Broad Bing News thumbnail fallback for same query
    try:
        r = await client.get(f"https://www.bing.com/news/search?q={quote_plus(fallback_query)}&format=rss", headers=HEADERS, timeout=6.0)
        if r.status_code == 200 and r.text:
            for raw_im in re.findall(r"<News:Image[^>]*>([^<]+)</News:Image>", r.text)[:3]:
                clean_im = html.unescape(raw_im).replace("http://", "https://")
                if "pid=News" in clean_im and "&w=" not in clean_im:
                    clean_im += "&w=960&h=540&c=7"
                if await is_valid_image(client, clean_im):
                    return clean_im
    except Exception:
        pass
    return None

async def collect_country(client: httpx.AsyncClient, iso2: str, cname: str, existing_urls: set[str]):
    names = ALIASES.get(iso2, [strip_accents(cname.split(",")[0].split("(")[0].strip())])
    primary = names[0]
    queries = []
    for nm in names[:2]:
        queries.append(f'"{nm}" real estate OR housing OR property OR construction')
        queries.append(f'"{nm}" infrastructure OR airport OR port OR urban development')
    queries.append(f"{primary} development project building")
    queries.append(f"{primary} news")

    candidates = []
    for q in queries:
        urls_to_try = [
            ("bing", f"https://www.bing.com/news/search?q={quote_plus(q)}&format=rss"),
            ("gnews", f"https://news.google.com/rss/search?q={quote_plus(q)}&hl=en-US&gl=US&ceid=US:en"),
        ]
        for provider, feed_url in urls_to_try:
            try:
                r = await client.get(feed_url, headers=HEADERS, timeout=8.0)
                if r.status_code != 200 or not r.text:
                    continue
                bing_imgs = extract_bing_rss_images(r.text) if provider == "bing" else {}
                p = feedparser.parse(r.text)
                for e in p.entries[:8]:
                    title = sanitize_untrusted_html(getattr(e, "title", "") or "")
                    summary = sanitize_untrusted_html(getattr(e, "summary", "") or getattr(e, "description", "") or "")
                    raw_link = getattr(e, "link", "") or ""
                    if not title or not raw_link:
                        continue
                    real_url = parse_qs(urlparse(raw_link).query).get("url", [raw_link])[0]
                    if real_url in existing_urls or canonicalize_url(real_url) in existing_urls:
                        continue
                    # Score relevance (prefer RE/infrastructure match + mention of territory)
                    is_re, cat, _, _ = classify_real_estate(title, summary)
                    txt_l = strip_accents(f"{title} {summary}").lower()
                    mentions_loc = any(strip_accents(n.lower()) in txt_l for n in names)
                    if is_re and mentions_loc:
                        b_im = bing_imgs.get(real_url) or bing_imgs.get(raw_link)
                        candidates.append((2, cat, title, summary, real_url, b_im, nm if 'nm' in locals() else primary))
                    elif mentions_loc or is_re:
                        b_im = bing_imgs.get(real_url) or bing_imgs.get(raw_link)
                        candidates.append((1 if mentions_loc else 0, cat if is_re else "International", title, summary, real_url, b_im, primary))
                if any(c[0] >= 1 for c in candidates):
                    break
            except Exception:
                continue
        if any(c[0] >= 1 for c in candidates):
            break

    candidates.sort(key=lambda x: x[0], reverse=True)
    if not candidates:
        return None

    # Pick first candidate where we can get a real image (or fallback)
    for score, cat, title, summary, real_url, b_im, qnm in candidates[:3]:
        img = await resolve_article_image(client, real_url, b_im, f"{qnm} infrastructure")
        if img or score == candidates[0][0]:
            return (cat, title, summary, real_url, img or b_im, qnm)
    return None

async def main():
    db_url = get_settings().database_url.split("?")[0]
    conn = psycopg.connect(db_url)
    cur = conn.cursor()

    # Print quick checks on inactive districts & degraded sources
    cur.execute('SELECT count(*) FROM "GeoDistrict" WHERE "isActive" = false')
    print(f"Inactive GeoDistricts: {cur.fetchone()[0]}")
    cur.execute('''
        SELECT ns.name, sh.status, sh."lastErrorMessage"
        FROM "NewsSource" ns
        JOIN "SourceHealth" sh ON sh."sourceId" = ns.id
        WHERE sh.status != 'HEALTHY'
    ''')
    print(f"Non-healthy sources: {cur.fetchall()}")

    cur.execute('SELECT id, iso2, name, continent FROM "GeoCountry" WHERE "isActive" = true ORDER BY name')
    countries = cur.fetchall()
    cur.execute('SELECT UPPER(COALESCE("countryCode", \'\')) FROM "Article" WHERE "isDeleted" = false GROUP BY 1')
    present = set(r[0] for r in cur.fetchall())
    missing = [(cid, iso2, cname, cont) for cid, iso2, cname, cont in countries if iso2.upper() not in present]
    print(f"Missing GeoCountries ({len(missing)}): {[f'{m[2]} ({m[1]})' for m in missing]}", flush=True)

    if not missing:
        cur.close()
        conn.close()
        return

    cur.execute('SELECT "sourceUrl" FROM "Article" WHERE "sourceUrl" IS NOT NULL')
    existing_urls = set(r[0] for r in cur.fetchall())

    added = 0
    still_missing = []
    async with httpx.AsyncClient(follow_redirects=True) as client:
        for cid, iso2, cname, cont in missing:
            res = await collect_country(client, iso2, cname, existing_urls)
            if not res:
                still_missing.append(f"{cname} ({iso2})")
                print(f"  [MISS] {cname} ({iso2})", flush=True)
                continue
            cat, title, summary, real_url, img_url, qnm = res
            if not img_url:
                # One final location Bing News image search
                img_url = await resolve_article_image(client, real_url, None, qnm)
            if not img_url:
                img_url = "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1200&q=80"

            existing_urls.add(real_url)
            existing_urls.add(canonicalize_url(real_url))
            src_dom = urlparse(real_url).netloc.replace("www.", "") or "Global Wire"
            art_id = f"py_{uuid.uuid4().hex[:22]}"
            display_c = ALIASES.get(iso2, [cname.split(",")[0].strip()])[0]
            full_title = f"{display_c} Development: {title}"[:240]
            slug = slugify(f"{iso2}-{title}")
            content_html = (
                f"<p><strong>{display_c} ({cont}):</strong> {summary or title}</p>"
                f"<p><em>Source: Reported by {src_dom}. Curated by Nesture Journal Worldwide Desk.</em></p>"
            )
            cur.execute('''
                INSERT INTO "Article" (
                    id, title, slug, "shortDescription", content, "featuredImage", "imageAlt",
                    "categoryId", "authorId", status, "publicationDate", "updatedDate", "readingTime",
                    "sourceName", "sourceUrl", "sourceAttribution", "countryCode", "editorialReadiness",
                    "relevanceStatus", "realEstateCategory", "imageStatus", "isDeleted", "isFeatured",
                    "isBreaking", "isTrending", "isAiGenerated", "viewCount", "priorityLevel"
                ) VALUES (
                    %s, %s, %s, %s, %s, %s, %s,
                    %s, %s, 'DRAFT', NULL, NOW(), 2,
                    %s, %s, %s, %s, 'READY_FOR_PUBLICATION',
                    'RELEVANT', %s, %s, false, false,
                    false, false, false, 0, 1
                )
            ''', (
                art_id, full_title, slug, (summary or title)[:290], content_html, img_url,
                f"{display_c} Real Estate & Development", INTL_CATEGORY_ID, AUTHOR_ID,
                src_dom, real_url, f"Reported by {src_dom}.", iso2.upper(),
                cat, 'APPROVED_ORIGINAL' if 'unsplash' not in img_url else 'FALLBACK_USED'
            ))
            conn.commit()
            added += 1
            print(f"  [+DRAFT {iso2}] {full_title[:65]} | img={'REAL' if 'unsplash' not in img_url else 'FALLBACK'}", flush=True)

    print(f"\nAdded {added}/{len(missing)} country drafts strictly into DRAFT. Still missing: {still_missing}", flush=True)
    cur.close()
    conn.close()

if __name__ == "__main__":
    asyncio.run(main())
