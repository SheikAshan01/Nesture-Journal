"""Nesture Journal - Continuous 5-Minute All-India & Worldwide Real Estate News Poller Daemon
Runs every 5 minutes (300s) to poll:
  1. All active Indian RSS feeds across South, West, North, East, Central, Northeast & National
  2. Rotating 60-district batch across all Indian LGD districts (Bing + Google News RSS fallback)
  3. Rotating 35-source batch across Worldwide News Sources (scanning [:15] items)
  4. Rotating 30-country batch & 40 overseas state/city targets (Bing + Google News RSS fallback)
Zero tokens used ($0.00 spend guardrail). Saves ALL new discoveries strictly as DRAFT (Unpublished Queue) — NEVER auto-publishes.
"""

import asyncio, os, sys, time, re, uuid, html as html_lib
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional
from urllib.parse import quote_plus, urlparse, parse_qs

# Force unbuffered output
sys.stdout.reconfigure(line_buffering=True)
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

import httpx
import feedparser
import psycopg
from sqlalchemy import text
from app.db.session import SessionLocal
from app.db.models import NewsSource, GeoState, GeoDistrict, ScrapeRun, WorldwideNewsSource, GeoCountry
from app.discovery.providers import (
    RSSFeedProvider,
    build_google_news_rss_url,
    parse_google_news_entry,
    robots_cache,
)
from app.discovery.real_publisher_discovery import discover_and_sync_real_publishers
from app.orchestrator.pipeline_runner import process_discovered_item
from app.intelligence.pipeline import classify_real_estate, verify_india_location_with_evidence
from app.core.config import get_settings
from app.core.security import sanitize_untrusted_html, canonicalize_url
from app.images.extractor import extract_image_candidates_from_html, is_generic_publisher_image
from app.editorial.rewriter import extract_clean_source_paragraphs, rewrite_and_optimize_article
from app.geography.overseas_subdivisions import (
    extract_overseas_subdivision,
    get_overseas_polling_targets,
    has_conflicting_country_signal,
)

POLL_INTERVAL_SECONDS = 300  # 5 minutes

ZONES = {
    "SOUTH": ["IN-TN", "IN-KA", "IN-TG", "IN-AP", "IN-KL", "IN-PY"],
    "WEST": ["IN-MH", "IN-GJ", "IN-GA", "IN-RJ"],
    "NORTH": ["IN-DL", "IN-UP", "IN-HR", "IN-PB", "IN-CH", "IN-UK", "IN-JK", "IN-LA"],
    "EAST": ["IN-WB", "IN-BR", "IN-JH", "IN-OD"],
    "CENTRAL": ["IN-MP", "IN-CT"],
    "NORTHEAST": ["IN-NE", "IN-AS", "IN-ML", "IN-NL", "IN-TR", "IN-MN", "IN-MZ", "IN-AR", "IN-SK"],
    "NATIONAL": [None],
}

CATEGORIES = {
    "residential": "cmwungbd1000odeivrdzc5l2e",
    "commercial": "cmwungbda000xdeivkvuwddhi",
    "finance": "cmwungbdi001fdeivxcwqmn3m",
    "legal": "cmwungbdn001odeivnraz17xj",
    "development": "cmwungbdx0026deivhhbscyy9",
    "international": "cmwungbdd0016deivjbv38lpa",
}

IMAGES = {
    "residential": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
    "commercial": "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
    "finance": "https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?auto=format&fit=crop&w=1200&q=80",
    "legal": "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1200&q=80",
    "development": "https://images.unsplash.com/photo-1541888946425-d0fbb18086f6?auto=format&fit=crop&w=1200&q=80",
    "international": "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1200&q=80",
}

AUTHOR_ID = "cmwungbcx000kdeivbg8z44k7"

def slugify(text_val: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text_val.lower()).strip("-")
    return f"{s[:75]}-{uuid.uuid4().hex[:6]}"


def extract_bing_rss_images(xml_text: str) -> dict[str, str]:
    """Map Bing RSS item links/real URLs to unescaped <News:Image> URLs."""
    images_by_url: dict[str, str] = {}
    for item_xml in re.findall(r"<item>(.*?)</item>", xml_text or "", re.S):
        img_m = re.search(r"<News:Image[^>]*>(.*?)</News:Image>", item_xml, re.S)
        link_m = re.search(r"<link[^>]*>(.*?)</link>", item_xml, re.S)
        if not img_m or not link_m:
            continue
        img_url = html_lib.unescape(img_m.group(1).strip())
        if img_url.startswith("//"):
            img_url = f"https:{img_url}"
        if not img_url.startswith("http"):
            continue
        raw_link = html_lib.unescape(link_m.group(1).strip())
        real_url = parse_qs(urlparse(raw_link).query).get("url", [raw_link])[0]
        images_by_url[raw_link] = img_url
        images_by_url[real_url] = img_url
    return images_by_url

async def fetch_source_page_once(client: httpx.AsyncClient, article_url: str) -> str:
    """Fetch source article HTML once so both image extraction and rewriter share it."""
    if not article_url or not article_url.startswith("http"):
        return ""
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Referer": "https://www.google.com/",
    }
    try:
        r = await client.get(article_url, headers=headers, timeout=6.0)
        if r.status_code == 200 and r.text:
            return r.text
    except Exception:
        pass
    return ""


def _normalize_news_image_url(url: Optional[str]) -> Optional[str]:
    if not url:
        return None
    clean = html_lib.unescape(url.strip())
    if clean.startswith("//"):
        clean = f"https:{clean}"
    elif clean.startswith("http://"):
        clean = "https://" + clean[len("http://"):]
    if not clean.startswith("http") or "unsplash.com" in clean.lower():
        return None
    if "pid=News" in clean and "&w=" not in clean:
        clean += "&w=960&h=540&c=7"
    if is_generic_publisher_image(clean):
        return None
    return clean


async def extract_og_image_fast(
    client: httpx.AsyncClient,
    article_url: str,
    fallback_img: str,
    rss_media: list = None,
    bing_xml_img: str = None,
    page_html: Optional[str] = None,
    raw_title: Optional[str] = None,
) -> str:
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"}
    # 1. MSN Content Detail API
    if article_url and "msn.com/" in article_url:
        m = re.search(r"/([a-z]{2}-[a-z]{2})/.*?(?:ar|vi|ss)-([A-Za-z0-9]+)", article_url)
        if m:
            try:
                r = await client.get(f"https://assets.msn.com/content/view/v2/Detail/{m.group(1)}/{m.group(2)}", headers=headers, timeout=6.0)
                if r.status_code == 200:
                    data = r.json()
                    for img_obj in data.get("imageResources", []):
                        u = _normalize_news_image_url(img_obj.get("url", ""))
                        if u and "logo" not in (img_obj.get("title") or "").lower():
                            return u
            except Exception:
                pass
    # 2. Direct page og:image / twitter:image / schema.org
    html_src = page_html if page_html is not None else await fetch_source_page_once(client, article_url)
    if html_src:
        try:
            cands = extract_image_candidates_from_html(html_src, article_url, rss_media)
            for cand_url, _, _ in cands:
                norm_u = _normalize_news_image_url(cand_url)
                if norm_u:
                    return norm_u
        except Exception:
            pass
    # 3. Bing XML <News:Image> or RSS media
    norm_bing = _normalize_news_image_url(bing_xml_img)
    if norm_bing:
        return norm_bing
    if rss_media:
        for m in rss_media:
            norm_m = _normalize_news_image_url(m)
            if norm_m:
                return norm_m
    # 4. Bing News RSS <News:Image> lookup by headline before ever using Unsplash fallback
    if raw_title:
        try:
            q_url = f"https://www.bing.com/news/search?q={quote_plus(raw_title[:90])}&format=rss"
            br = await client.get(q_url, headers={"User-Agent": headers["User-Agent"]}, timeout=5.0)
            if br.status_code == 200 and br.text:
                for raw_im in re.findall(r"<News:Image[^>]*>([^<]+)</News:Image>", br.text)[:3]:
                    norm_im = _normalize_news_image_url(raw_im)
                    if norm_im:
                        return norm_im
        except Exception:
            pass
    return fallback_img


def _upsert_article_tags(cur, article_id: str, tags: list[str]):
    """Persist SEO tags into Tag and ArticleTag tables cleanly."""
    for raw_tag in tags[:8]:
        tag_name = (raw_tag or "").strip()[:55]
        if not tag_name:
            continue
        t_slug = re.sub(r"[^a-z0-9]+", "-", tag_name.lower()).strip("-")[:60]
        if not t_slug:
            continue
        cur.execute('SELECT id FROM "Tag" WHERE slug = %s OR name = %s LIMIT 1', (t_slug, tag_name))
        row = cur.fetchone()
        if row:
            tag_id = row[0]
        else:
            tag_id = f"tag_{uuid.uuid4().hex[:18]}"
            cur.execute(
                'INSERT INTO "Tag" (id, name, slug, "createdAt") VALUES (%s, %s, %s, NOW()) ON CONFLICT DO NOTHING',
                (tag_id, tag_name, t_slug),
            )
            cur.execute('SELECT id FROM "Tag" WHERE slug = %s LIMIT 1', (t_slug,))
            r2 = cur.fetchone()
            tag_id = r2[0] if r2 else tag_id
        cur.execute(
            'INSERT INTO "ArticleTag" ("articleId", "tagId") VALUES (%s, %s) ON CONFLICT DO NOTHING',
            (article_id, tag_id),
        )


async def save_rewritten_draft(
    cur,
    client: httpx.AsyncClient,
    *,
    raw_title: str,
    raw_summary: str,
    source_name: str,
    source_url: str,
    category_id: str,
    real_estate_cat: str,
    country_code: str,
    country_name: str,
    continent: str = "Asia",
    state_name: str = None,
    district_name: str = None,
    fallback_img: str = None,
    rss_media: list = None,
    bing_xml_img: str = None,
    priority_level: int = 1,
    slug_prefix: str = "in",
) -> str:
    """Collect -> Custom Code Rewrite + SEO -> Implement directly into Article DRAFT queue."""
    page_html = await fetch_source_page_once(client, source_url)
    og_img = await extract_og_image_fast(
        client,
        source_url,
        fallback_img or IMAGES["residential"],
        rss_media=rss_media,
        bing_xml_img=bing_xml_img,
        page_html=page_html,
        raw_title=raw_title,
    )
    paras, used_full = extract_clean_source_paragraphs(page_html, raw_summary)
    rw = rewrite_and_optimize_article(
        raw_title=raw_title,
        raw_summary=raw_summary,
        raw_paragraphs=paras,
        source_name=source_name,
        source_url=source_url,
        category_name=real_estate_cat,
        state_name=state_name,
        district_name=district_name,
        country_name=country_name,
        country_code=country_code,
        slug_suffix=uuid.uuid4().hex[:6],
    )
    art_id = f"py_{uuid.uuid4().hex[:22]}"
    slug = f"{slug_prefix}-{rw.slug}"[:90]
    img_status = "APPROVED_ORIGINAL" if og_img and "unsplash.com" not in og_img else "FALLBACK_USED"
    cur.execute('''
        INSERT INTO "Article" (
            id, title, slug, "shortDescription", content, "featuredImage", "imageAlt",
            "seoTitle", "seoDescription", "originalSourceTitle", "originalSourceContent",
            "sourceContentStatus", "imageStatus",
            "categoryId", "authorId", status, "publicationDate", "updatedDate", "readingTime",
            "sourceName", "sourceUrl", "sourceAttribution", "stateName", "districtName",
            "countryCode", continent, "editorialReadiness", "relevanceStatus", "realEstateCategory",
            "isDeleted", "isFeatured", "isBreaking", "isTrending", "isAiGenerated",
            "viewCount", "priorityLevel"
        ) VALUES (
            %s, %s, %s, %s, %s, %s, %s,
            %s, %s, %s, %s,
            %s, %s,
            %s, %s, 'DRAFT', NULL, NOW(), %s,
            %s, %s, %s, %s, %s,
            %s, %s, %s, 'RELEVANT', %s,
            false, false, false, false, false,
            0, %s
        )
    ''', (
        art_id, rw.title[:240], slug, rw.short_description[:300], rw.content_html, og_img, rw.image_alt,
        rw.seo_title, rw.seo_description, raw_title[:380], rw.extracted_source_text,
        "FULL_SOURCE" if used_full else "PARTIAL_SOURCE", img_status,
        category_id, AUTHOR_ID, rw.reading_time,
        source_name, source_url, f"Rewritten from reporting by {source_name}.", state_name, district_name,
        country_code, continent, "NEEDS_EDITORIAL_REVIEW", real_estate_cat,
        priority_level,
    ))
    _upsert_article_tags(cur, art_id, rw.tags)
    return rw.title

def _entry_is_fresh(entry, days: int = 30) -> bool:
    """Return True if feed entry has no timestamp or was published within `days` days."""
    parsed_time = getattr(entry, "published_parsed", None) or getattr(entry, "updated_parsed", None)
    if not parsed_time:
        return True
    try:
        pub_dt = datetime(
            parsed_time.tm_year, parsed_time.tm_mon, parsed_time.tm_mday,
            parsed_time.tm_hour, parsed_time.tm_min, parsed_time.tm_sec,
            tzinfo=timezone.utc,
        )
        return pub_dt >= (datetime.now(timezone.utc) - timedelta(days=days))
    except Exception:
        return True


async def fetch_rss_search_with_fallback(
    client: httpx.AsyncClient,
    query: str,
    *,
    country_iso2: str = "IN",
    language_hint: str = "en",
    max_entries: int = 15,
    sparse_threshold: int = 3,
) -> tuple[list[dict], dict[str, str]]:
    """Fetch Bing News RSS with 1 retry, and fall back to Google News RSS when Bing returns 0 or sparse results."""
    results: list[dict] = []
    seen_canon: set[str] = set()
    bing_imgs: dict[str, str] = {}

    bing_url = f"https://www.bing.com/news/search?q={quote_plus(query)}&format=rss"
    bing_xml = ""
    for attempt in range(2):
        try:
            r = await client.get(bing_url, headers={"User-Agent": "Mozilla/5.0"}, timeout=7.0)
            if r.status_code == 200 and r.text:
                bing_xml = r.text
                break
        except Exception:
            if attempt == 0:
                await asyncio.sleep(0.25)

    if bing_xml:
        bing_imgs = extract_bing_rss_images(bing_xml)
        parsed_b = feedparser.parse(bing_xml)
        for e in parsed_b.entries[:max_entries]:
            if not _entry_is_fresh(e):
                continue
            title = sanitize_untrusted_html(getattr(e, "title", "") or "")
            summary = sanitize_untrusted_html(getattr(e, "summary", "") or getattr(e, "description", "") or "")
            raw_link = getattr(e, "link", "") or ""
            if not title or not raw_link:
                continue
            real_url = parse_qs(urlparse(raw_link).query).get("url", [raw_link])[0]
            canon = canonicalize_url(real_url)
            if canon in seen_canon:
                continue
            seen_canon.add(canon)
            results.append({
                "title": title,
                "summary": summary,
                "raw_link": raw_link,
                "real_url": real_url,
                "bing_img": bing_imgs.get(real_url) or bing_imgs.get(raw_link) or getattr(e, "news_image", None),
                "provider": "bing",
            })

    # Google News RSS fallback when Bing returned 0 or sparse (< sparse_threshold) entries
    if len(results) < sparse_threshold:
        g_url = build_google_news_rss_url(query, language_hint=language_hint, country_iso2=country_iso2)
        g_xml = ""
        for attempt in range(2):
            try:
                gr = await client.get(g_url, headers={"User-Agent": "Mozilla/5.0"}, timeout=7.0)
                if gr.status_code == 200 and gr.text:
                    g_xml = gr.text
                    break
            except Exception:
                if attempt == 0:
                    await asyncio.sleep(0.25)
        if g_xml:
            parsed_g = feedparser.parse(g_xml)
            for e in parsed_g.entries[:max_entries]:
                if not _entry_is_fresh(e):
                    continue
                title, summary, real_url = parse_google_news_entry(e)
                if not title or not real_url:
                    continue
                canon = canonicalize_url(real_url)
                if canon in seen_canon:
                    continue
                seen_canon.add(canon)
                results.append({
                    "title": title,
                    "summary": summary,
                    "raw_link": real_url,
                    "real_url": real_url,
                    "bing_img": None,
                    "provider": "google_news",
                })

    return results[:max_entries], bing_imgs


async def poll_source_safe(src_id, run_id, rss_provider, settings, stats):
    db = SessionLocal()
    try:
        src = db.query(NewsSource).filter(NewsSource.id == src_id).first()
        if not src or not src.feedUrl or not src.isEnabled:
            return

        now = datetime.now(timezone.utc)
        try:
            allowed = await asyncio.wait_for(robots_cache.is_allowed(src.feedUrl, settings.user_agent), timeout=4.0)
        except Exception:
            allowed = True
        
        src.robotsAllowed = allowed
        if not allowed:
            db.commit()
            return

        meta = None
        for attempt in range(2):
            try:
                meta = await asyncio.wait_for(
                    rss_provider.discover_with_meta(
                        feed_url=src.feedUrl,
                        source_name=src.name,
                        language_hint=src.language or "en",
                    ),
                    timeout=10.0,
                )
                if meta and (meta.get("items") or int(meta.get("statusCode") or 0) in (200, 304)):
                    break
            except Exception:
                if attempt == 0:
                    await asyncio.sleep(0.3)
                    continue
        if meta is None:
            if src.health:
                src.health.consecutiveFailures += 1
            db.commit()
            return

        items = meta.get("items", [])
        status_code = int(meta.get("statusCode") or 0)
        src.lastPolledAt = now
        if src.health:
            src.health.lastHttpStatus = status_code
            src.health.lastSuccessAt = now
            src.health.status = "HEALTHY"
            src.health.consecutiveFailures = 0

        stats["sources_polled"] += 1
        if not items:
            db.commit()
            return

        stats["items_scanned"] += len(items)
        state_hint = db.query(GeoState).filter(GeoState.stateCode == src.stateCode).first() if src.stateCode else None
        run = db.query(ScrapeRun).filter(ScrapeRun.id == run_id).first()

        re_items = []
        for it in items:
            is_re, cat, conf, reason = classify_real_estate(it.title, it.raw_content or it.raw_snippet or "")
            if is_re:
                re_items.append((it, cat, conf))

        for it, cat, conf in re_items:
            stats["re_found"] += 1
            try:
                outcome = await asyncio.wait_for(
                    process_discovered_item(db, run, it, src, None, state_hint),
                    timeout=10.0
                )
                if outcome == "DRAFT_CREATED":
                    stats["drafts_created"] += 1
                    print(f"  [+NEW DRAFT] {it.title[:65]} ({src.name})", flush=True)
                elif outcome == "DUPLICATE":
                    stats["duplicates"] += 1
            except Exception:
                stats["errors"] += 1

        db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()

async def poll_district_batch(cycle_idx: int, stats: dict):
    """Poll a rotating 60-district slice via Bing + Google News RSS fallback across all LGD districts."""
    sa_db = SessionLocal()
    try:
        all_dists_orm = (
            sa_db.query(GeoDistrict, GeoState)
            .join(GeoState, GeoDistrict.stateId == GeoState.id)
            .filter(GeoDistrict.isActive == True)  # noqa: E712
            .order_by(GeoDistrict.id)
            .all()
        )
        if not all_dists_orm:
            return

        batch_size = 60
        start_idx = (cycle_idx * batch_size) % len(all_dists_orm)
        dist_slice = (all_dists_orm[start_idx:] + all_dists_orm[:start_idx])[:batch_size]

        db_url = get_settings().database_url.split("?")[0]
        conn = psycopg.connect(db_url)
        cur = conn.cursor()
        cur.execute('SELECT "sourceUrl" FROM "Article" WHERE "sourceUrl" IS NOT NULL')
        existing_urls = set(r[0] for r in cur.fetchall())

        sem = asyncio.Semaphore(6)

        async def _fetch_dist_entries(client: httpx.AsyncClient, d_obj: GeoDistrict, s_obj: GeoState):
            async with sem:
                q1 = f"{d_obj.name} real estate housing infrastructure"
                entries, _ = await fetch_rss_search_with_fallback(
                    client, q1, country_iso2="IN", language_hint="en", max_entries=15, sparse_threshold=4
                )
                if len(entries) < 3:
                    q2 = f"{d_obj.name} {s_obj.name} property RERA metro project"
                    extra, _ = await fetch_rss_search_with_fallback(
                        client, q2, country_iso2="IN", language_hint="en", max_entries=10, sparse_threshold=2
                    )
                    seen_u = {canonicalize_url(x["real_url"]) for x in entries}
                    for ex in extra:
                        cu = canonicalize_url(ex["real_url"])
                        if cu not in seen_u:
                            seen_u.add(cu)
                            entries.append(ex)
                return d_obj, s_obj, entries[:15]

        async with httpx.AsyncClient(follow_redirects=True) as client:
            fetched_batches = await asyncio.gather(
                *[_fetch_dist_entries(client, d_obj, s_obj) for d_obj, s_obj in dist_slice],
                return_exceptions=True,
            )
            for res in fetched_batches:
                if isinstance(res, Exception):
                    continue
                d_obj, s_obj, entries = res
                added_dist = 0
                for entry in entries:
                    title = entry["title"]
                    summary = entry["summary"]
                    real_url = entry["real_url"]
                    if real_url in existing_urls or canonicalize_url(real_url) in existing_urls:
                        continue
                    is_re, cat, _, _ = classify_real_estate(title, summary)
                    if not is_re or has_conflicting_country_signal("IN", title, summary):
                        continue

                    v_state, v_dist, _, geo_score, _, _ = verify_india_location_with_evidence(
                        title, summary, sa_db, hint_district=d_obj, hint_state=s_obj
                    )
                    if not v_state and not v_dist:
                        continue
                    # Reject articles where neither the verified state/district nor the target district actually appears
                    combined_l = f"{title} {summary}".lower()
                    d_pat = re.compile(rf"\b{re.escape(d_obj.name.lower())}\b")
                    if v_dist is None and not d_pat.search(combined_l) and geo_score < 0.80:
                        continue

                    existing_urls.add(real_url)
                    existing_urls.add(canonicalize_url(real_url))
                    source_domain = urlparse(real_url).netloc.replace("www.", "") or "Regional News"
                    try:
                        saved_title = await save_rewritten_draft(
                            cur,
                            client,
                            raw_title=title,
                            raw_summary=summary,
                            source_name=source_domain,
                            source_url=real_url,
                            category_id=CATEGORIES["residential"],
                            real_estate_cat=cat,
                            country_code="IN",
                            country_name="India",
                            continent="Asia",
                            state_name=v_state or s_obj.name,
                            district_name=v_dist,
                            fallback_img=IMAGES["residential"],
                            bing_xml_img=entry.get("bing_img"),
                            priority_level=1,
                            slug_prefix="in",
                        )
                        stats["district_new"] += 1
                        added_dist += 1
                        print(f"  [+DISTRICT REWRITTEN DRAFT] ({v_state} / {v_dist}) {saved_title[:55]}", flush=True)
                        if added_dist >= 3:
                            break
                    except Exception:
                        continue

        conn.commit()
        cur.close()
        conn.close()
    finally:
        sa_db.close()

async def poll_worldwide_batch(cycle_idx: int, rss_provider: RSSFeedProvider, settings, stats: dict):
    """Poll a rotating 35-source slice of WorldwideNewsSource every 5 minutes (scanning [:15] items)."""
    db = SessionLocal()
    sources = db.query(WorldwideNewsSource).filter(WorldwideNewsSource.isEnabled == True).order_by(WorldwideNewsSource.id).all()
    if not sources:
        db.close()
        return

    batch_size = 35
    start_idx = (cycle_idx * batch_size) % len(sources)
    ww_slice = (sources[start_idx:] + sources[:start_idx])[:batch_size]
    country_map = {
        c.id: (c.iso2, c.name.split(",")[0].strip(), c.continent or "Global")
        for c in db.query(GeoCountry).all()
    }
    ww_info = [
        (w.id, w.name, w.feedUrl, *country_map.get(w.countryId, ("GL", "Global", "Global")), w.language)
        for w in ww_slice if w.feedUrl
    ]
    db.close()

    db_url = get_settings().database_url.split("?")[0]
    conn = psycopg.connect(db_url)
    cur = conn.cursor()
    cur.execute('SELECT "sourceUrl" FROM "Article" WHERE "sourceUrl" IS NOT NULL')
    existing_urls = set(r[0] for r in cur.fetchall())

    async with httpx.AsyncClient(follow_redirects=True) as img_client:
        for w_id, w_name, w_url, w_cc, w_cname, w_cont, w_lang in ww_info:
            try:
                meta = await asyncio.wait_for(
                    rss_provider.discover_with_meta(feed_url=w_url, source_name=w_name, language_hint=w_lang or "en"),
                    timeout=8.0
                )
                for it in meta.get("items", [])[:15]:
                    if it.source_url in existing_urls or it.canonical_url in existing_urls:
                        continue
                    is_re, cat, _, _ = classify_real_estate(it.title, it.raw_content or it.raw_snippet or "")
                    if not is_re:
                        continue
                    existing_urls.add(it.source_url)
                    existing_urls.add(it.canonical_url)
                    ov_state, ov_city = extract_overseas_subdivision(
                        w_cc,
                        it.title,
                        it.raw_snippet or it.raw_content or "",
                        source_name=w_name,
                        country_name=w_cname,
                    )
                    saved_title = await save_rewritten_draft(
                        cur,
                        img_client,
                        raw_title=it.title,
                        raw_summary=it.raw_snippet or it.raw_content or it.title,
                        source_name=w_name,
                        source_url=it.source_url,
                        category_id=CATEGORIES["international"],
                        real_estate_cat=cat,
                        country_code=w_cc,
                        country_name=w_cname,
                        continent=w_cont,
                        state_name=ov_state,
                        district_name=ov_city,
                        fallback_img=IMAGES["international"],
                        rss_media=it.media_urls,
                        priority_level=2,
                        slug_prefix=w_cc.lower(),
                    )
                    stats["ww_new"] += 1
                    print(f"  [+GLOBAL REWRITTEN DRAFT] ({w_cc} / {ov_state} / {ov_city}) {saved_title[:50]} ({w_name})", flush=True)
            except Exception:
                continue

    conn.commit()
    cur.close()
    conn.close()

async def poll_country_batch(cycle_idx: int, stats: dict):
    """Poll a rotating 30-country slice across all GeoCountries via Bing + Google News RSS fallback."""
    db_url = get_settings().database_url.split("?")[0]
    conn = psycopg.connect(db_url)
    cur = conn.cursor()
    cur.execute('SELECT id, iso2, name, continent FROM "GeoCountry" WHERE "isActive" = true ORDER BY iso2')
    all_countries = cur.fetchall()
    if not all_countries:
        cur.close()
        conn.close()
        return

    batch_size = 30
    start_idx = (cycle_idx * batch_size) % len(all_countries)
    c_slice = (all_countries[start_idx:] + all_countries[:start_idx])[:batch_size]

    cur.execute('SELECT "sourceUrl" FROM "Article" WHERE "sourceUrl" IS NOT NULL')
    existing_urls = set(r[0] for r in cur.fetchall())

    sem = asyncio.Semaphore(6)

    async def _fetch_country_entries(client: httpx.AsyncClient, cid, iso2, cname, cont):
        clean_cname = cname.split(",")[0].strip()
        q = f"{clean_cname} real estate property housing"
        async with sem:
            entries, _ = await fetch_rss_search_with_fallback(
                client, q, country_iso2=iso2, language_hint="en", max_entries=15, sparse_threshold=3
            )
        return cid, iso2, clean_cname, cont, entries

    async with httpx.AsyncClient(follow_redirects=True) as client:
        fetched = await asyncio.gather(
            *[_fetch_country_entries(client, cid, iso2, cname, cont) for cid, iso2, cname, cont in c_slice],
            return_exceptions=True,
        )
        for res in fetched:
            if isinstance(res, Exception):
                continue
            cid, iso2, clean_cname, cont, entries = res
            added_c = 0
            c_pat = re.compile(rf"\b{re.escape(clean_cname.lower())}\b")
            for entry in entries[:15]:
                title = entry["title"]
                summary = entry["summary"]
                real_url = entry["real_url"]
                if real_url in existing_urls or canonicalize_url(real_url) in existing_urls:
                    continue
                is_re, cat, _, _ = classify_real_estate(title, summary)
                if not is_re or has_conflicting_country_signal(iso2, title, summary):
                    continue
                combined_l = f"{title} {summary}".lower()
                ov_state, ov_city = extract_overseas_subdivision(
                    iso2,
                    title,
                    summary,
                    source_name="",
                    country_name=clean_cname,
                )
                # Ensure article actually mentions the target country or one of its known cities/states
                has_country_hit = bool(c_pat.search(combined_l))
                has_city_hit = bool(ov_city and re.search(rf"\b{re.escape(ov_city.lower())}\b", combined_l))
                if not (has_country_hit or has_city_hit):
                    continue

                existing_urls.add(real_url)
                existing_urls.add(canonicalize_url(real_url))
                source_domain = urlparse(real_url).netloc.replace("www.", "") or "Global News"
                try:
                    saved_title = await save_rewritten_draft(
                        cur,
                        client,
                        raw_title=title,
                        raw_summary=summary,
                        source_name=source_domain,
                        source_url=real_url,
                        category_id=CATEGORIES["international"],
                        real_estate_cat=cat,
                        country_code=iso2,
                        country_name=clean_cname,
                        continent=cont,
                        state_name=ov_state,
                        district_name=ov_city,
                        fallback_img=IMAGES["international"],
                        bing_xml_img=entry.get("bing_img"),
                        priority_level=2,
                        slug_prefix=iso2.lower(),
                    )
                    stats["ww_new"] += 1
                    added_c += 1
                    print(f"  [+COUNTRY REWRITTEN DRAFT] ({iso2} / {ov_state} / {ov_city}) {saved_title[:50]}", flush=True)
                    if added_c >= 3:
                        break
                except Exception:
                    continue

    conn.commit()
    cur.close()
    conn.close()


async def poll_overseas_subdivision_batch(cycle_idx: int, stats: dict):
    """Poll rotating 40 overseas Country -> State/Region -> City/District slices via Bing + Google News RSS fallback."""
    targets = get_overseas_polling_targets()
    if not targets:
        return

    batch_size = 40
    start_idx = (cycle_idx * batch_size) % len(targets)
    t_slice = (targets[start_idx:] + targets[:start_idx])[:batch_size]

    db_url = get_settings().database_url.split("?")[0]
    conn = psycopg.connect(db_url)
    cur = conn.cursor()
    cur.execute('SELECT "sourceUrl" FROM "Article" WHERE "sourceUrl" IS NOT NULL')
    existing_urls = set(r[0] for r in cur.fetchall())

    sem = asyncio.Semaphore(6)

    async def _fetch_sub_entries(client: httpx.AsyncClient, iso2, cname, cont, state_name, city_name):
        q = f"{city_name} {cname} real estate property housing"
        async with sem:
            entries, _ = await fetch_rss_search_with_fallback(
                client, q, country_iso2=iso2, language_hint="en", max_entries=15, sparse_threshold=3
            )
        return iso2, cname, cont, state_name, city_name, entries

    async with httpx.AsyncClient(follow_redirects=True) as client:
        fetched = await asyncio.gather(
            *[_fetch_sub_entries(client, *t) for t in t_slice],
            return_exceptions=True,
        )
        for res in fetched:
            if isinstance(res, Exception):
                continue
            iso2, cname, cont, state_name, city_name, entries = res
            added_sub = 0
            city_pat = re.compile(rf"\b{re.escape(city_name.lower())}\b")
            state_pat = re.compile(rf"\b{re.escape(state_name.lower())}\b")
            for entry in entries[:15]:
                title = entry["title"]
                summary = entry["summary"]
                real_url = entry["real_url"]
                if real_url in existing_urls or canonicalize_url(real_url) in existing_urls:
                    continue
                combined = f"{title} {summary}".lower()
                is_re, cat, _, _ = classify_real_estate(title, summary)
                if not is_re or has_conflicting_country_signal(iso2, title, summary):
                    continue
                if not (city_pat.search(combined) or state_pat.search(combined)):
                    continue

                # Re-extract subdivision from actual headline/body with headline priority
                ov_state, ov_city = extract_overseas_subdivision(
                    iso2, title, summary, country_name=cname
                )
                existing_urls.add(real_url)
                existing_urls.add(canonicalize_url(real_url))
                source_domain = urlparse(real_url).netloc.replace("www.", "") or "International News"
                try:
                    saved_title = await save_rewritten_draft(
                        cur,
                        client,
                        raw_title=title,
                        raw_summary=summary,
                        source_name=source_domain,
                        source_url=real_url,
                        category_id=CATEGORIES["international"],
                        real_estate_cat=cat,
                        country_code=iso2,
                        country_name=cname,
                        continent=cont,
                        state_name=ov_state or state_name,
                        district_name=ov_city or city_name,
                        fallback_img=IMAGES["international"],
                        bing_xml_img=entry.get("bing_img"),
                        priority_level=2,
                        slug_prefix=iso2.lower(),
                    )
                    stats["ww_new"] += 1
                    added_sub += 1
                    print(f"  [+OVERSEAS CITY DRAFT] ({iso2} / {ov_state or state_name} / {ov_city or city_name}) {saved_title[:50]}", flush=True)
                    if added_sub >= 3:
                        break
                except Exception:
                    continue

    conn.commit()
    cur.close()
    conn.close()

async def run_single_cycle(cycle_idx: int):
    settings = get_settings()
    settings.openai_enabled = False
    
    db = SessionLocal()
    run = ScrapeRun(
        runType="CONTINUOUS_5MIN_POLLER",
        status="RUNNING",
        totalStates=36,
        totalDistricts=793,
        aiProvider="heuristic",
    )
    db.add(run)
    db.commit()
    db.refresh(run)
    run_id = run.id
    db.close()

    rss_provider = RSSFeedProvider()
    stats = {
        "sources_polled": 0,
        "items_scanned": 0,
        "re_found": 0,
        "drafts_created": 0,
        "district_new": 0,
        "ww_new": 0,
        "duplicates": 0,
        "errors": 0,
    }

    start = time.time()
    t_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    print(f"[{t_str}] Starting 5-Minute Automated Ingestion Cycle #{cycle_idx + 1}...", flush=True)

    for zone_name, codes in ZONES.items():
        db = SessionLocal()
        if codes == [None]:
            sources = db.query(NewsSource).filter(NewsSource.isEnabled == True, NewsSource.sourceType == "RSS", NewsSource.stateCode.is_(None)).all()
        else:
            sources = db.query(NewsSource).filter(NewsSource.isEnabled == True, NewsSource.sourceType == "RSS", NewsSource.stateCode.in_(codes)).all()
        src_ids = [s.id for s in sources]
        db.close()

        for sid in src_ids:
            await poll_source_safe(sid, run_id, rss_provider, settings, stats)

    # Also poll rotating 60-district India slice, 35-source worldwide slice, 30-country slice & 40 overseas state/city targets
    await poll_district_batch(cycle_idx, stats)
    await poll_worldwide_batch(cycle_idx, rss_provider, settings, stats)
    await poll_country_batch(cycle_idx, stats)
    await poll_overseas_subdivision_batch(cycle_idx, stats)

    # Every 15 minutes (every 3rd 5-minute cycle), discover & add a few real, non-duplicate publisher websites
    if cycle_idx % 3 == 0:
        try:
            pub_res = await discover_and_sync_real_publishers(
                batch_size=80,
                cycle_num=cycle_idx // 3,
                max_new_this_run=15,
            )
            print(
                f"[15m Source Discovery] Scanned {pub_res['feeds_scanned']} feeds | Added {pub_res['inserted']} real unique sources (Total: {pub_res['total_after']})",
                flush=True,
            )
        except Exception as pub_err:
            print(f"[15m Source Discovery] Notice: {pub_err}", flush=True)

    # Strictly preserve Unpublished Queue policy — NEVER auto-publish!
    db = SessionLocal()
    total_new = stats["drafts_created"] + stats["district_new"] + stats["ww_new"]
    run = db.query(ScrapeRun).filter(ScrapeRun.id == run_id).first()
    if run:
        run.status = "COMPLETED"
        run.completedAt = datetime.now(timezone.utc)
        run.newsDiscovered = stats["items_scanned"]
        run.relevantSelected = stats["re_found"] + stats["district_new"] + stats["ww_new"]
        run.draftsGenerated = total_new
        run.duplicatesDetected = stats["duplicates"]
        db.commit()

    total_drafts = db.execute(text('SELECT count(*) FROM "Article" WHERE status = \'DRAFT\' AND "isDeleted" = false')).scalar()
    total_pub = db.execute(text('SELECT count(*) FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false')).scalar()
    duration = time.time() - start
    print(f"[{datetime.now().strftime('%H:%M:%S')}] Cycle #{cycle_idx + 1} Complete in {duration:.1f}s | Scanned: {stats['items_scanned']} | New Drafts: {total_new} (RSS={stats['drafts_created']}, Dist={stats['district_new']}, Global={stats['ww_new']}) | Unpublished Drafts: {total_drafts} | Published: {total_pub}", flush=True)
    db.close()

async def main():
    print("=" * 72, flush=True)
    print("NESTURE JOURNAL - 24/7 CONTINUOUS 5-MINUTE NEWS POLLER DAEMON ACTIVE", flush=True)
    print(f"Interval: Every {POLL_INTERVAL_SECONDS}s (5 mins) | Zero Tokens ($0.00 Spend Guardrail)", flush=True)
    print("=" * 72, flush=True)

    cycle_idx = 0
    while True:
        try:
            await run_single_cycle(cycle_idx)
        except Exception as e:
            print(f"[ERROR] Cycle encountered error: {e}", flush=True)
        
        cycle_idx += 1
        print(f"Sleeping for {POLL_INTERVAL_SECONDS} seconds (5 minutes) until next cycle...\n", flush=True)
        await asyncio.sleep(POLL_INTERVAL_SECONDS)

if __name__ == "__main__":
    asyncio.run(main())
