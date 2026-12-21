"""10-Minute Discovery & AI Intelligence Pipeline Runner with Distributed Locking,
District Coverage Tracking, Exponential Backoff Retries, and Next.js Draft Integration.
"""

import asyncio
import json
import re
import threading
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional, Tuple
from urllib.parse import urlparse
import httpx
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.security import canonicalize_url
from app.db.models import (
    AIAnalysis,
    DiscoveryQuery,
    EditorialGeneration,
    GeoCountry,
    GeoDistrict,
    GeoImportLog,
    GeoState,
    NewsImageAsset,
    NewsSource,
    RawNewsItem,
    ScrapeRun,
    SourceHealth,
    TranslationRecord,
    WorldwideNewsSource,
)
from app.db.session import SessionLocal
from app.discovery.providers import (
    DEFAULT_INDIA_SOURCES,
    DiscoveredItem,
    GDELTProvider,
    RSSFeedProvider,
    enrich_article_body_and_html,
    robots_cache,
)
from app.editorial.generator import generate_editorial_draft
from app.geography.india_lgd import seed_india_geography
from app.geography.query_builder import build_district_queries
from app.images.extractor import extract_and_validate_image
from app.intelligence.pipeline import analyze_news_item, classify_real_estate, compute_content_hash
from app.translation.translator import detect_language, translate_to_english

_IN_PROCESS_LOCK = threading.Lock()
_FEED_HTTP_CACHE: Dict[str, tuple[Optional[str], Optional[str]]] = {}
CIRCUIT_BREAKER_THRESHOLD = 5

_STRICT_OFFTOPIC_RE = re.compile(
    r"\b(?:"
    r"cricket|ipl|bcci|t20|odi|test match|fifa|world cup|premier league|champions league|"
    r"wimbledon|badminton|tennis|hockey|olympics|medal tally|coach|wicket|century|hat-trick|"
    r"bollywood|tollywood|kollywood|box office|web series|ott release|trailer|music video|"
    r"actress|actor|celebrity|film festival|oscars|grammy|"
    r"murder|homicide|robbery|theft|rape|assault|kidnap|suicide|drug bust|smuggling|cyber fraud|"
    r"horoscope|zodiac|astrology|neet|jee|board exam|exam result|admit card|"
    r"ipl auction|match highlights|scorecard"
    r")\b",
    re.IGNORECASE,
)

_STRICT_REALTY_TITLE_RE = re.compile(
    r"\b(?:"
    r"real estate|realty|property|housing|apartment|flat|flats|villa|condo|residential|"
    r"commercial|office space|coworking|retail|mall|warehousing|logistics park|industrial park|"
    r"reit|rera|maharera|tnrera|krera|hrera|up-rera|gujrera|tgrera|stamp duty|circle rate|"
    r"fsi|far|zoning|land acquisition|township|builder|developer|homebuyer|mortgage|home loan|"
    r"affordable housing|pmay|smart city|metro rail|expressway|airport corridor|highway|flyover|"
    r"civic infrastructure|urban development|data center|data centre|construction|slum redevelopment|"
    r"lease|leasing|rental|tenant|occupancy|carpet area|built-up"
    r")\b",
    re.IGNORECASE,
)


def is_strict_real_estate_relevant(title: str, content: str = "") -> Tuple[bool, str]:
    """Strict Stage-0/Stage-A gate ensuring zero off-topic noise enters DRAFT."""
    t_clean = (title or "").strip()
    c_clean = (content or "").strip()
    if not t_clean:
        return False, "IRRELEVANT: Empty title"

    is_re, _cat, score, reason = classify_real_estate(t_clean, c_clean)
    if not is_re or score < 0.56:
        return False, reason

    # If the headline carries clear off-topic noise without an explicit real-estate/infra term in title, reject
    if _STRICT_OFFTOPIC_RE.search(t_clean) and not _STRICT_REALTY_TITLE_RE.search(t_clean):
        return False, "IRRELEVANT: Off-topic headline noise rejected by strict real-estate gate"

    # Also require either a real-estate/infra term in the title OR strong multi-signal score >= 0.68
    if not _STRICT_REALTY_TITLE_RE.search(t_clean) and score < 0.68:
        return False, "IRRELEVANT: Weak non-real-estate headline signal"

    return True, reason


_SPAM_PRESS_DOMAINS = {
    "einpresswire.com", "prnewswire.com", "globenewswire.com", "businesswire.com",
    "openpr.com", "issuewire.com", "abnewswire.com", "newswire.com", "24-7pressrelease.com",
    "theonion.com", "fakingnews.com", "babylonbee.com", "clickhole.com",
    "worldnewsdailyreport.com", "empirenews.net", "beforeitsnews.com",
    "naturalnews.com", "infowars.com",
}

_FAKE_CLICKBAIT_RE = re.compile(
    r"(?:"
    r"you won't believe|100%\s*guaranteed return|guaranteed returns?|miracle|get rich quick|"
    r"unconfirmed rumor|unconfirmed rumour|shocking viral|sponsored post|paid promotion|"
    r"crypto giveaway|double your money|secret loophole|one weird trick|instant millionaire|"
    r"click here to claim|whatsapp forward|fake news alert"
    r")",
    re.IGNORECASE,
)


def is_verified_real_news_item(
    title: str,
    content: str = "",
    source_url: str = "",
    source_name: str = "",
) -> Tuple[bool, str]:
    """Anti-Fake-News & Verified-Source Gate: reject unverified URLs, spam/satire/PR-mill domains, and clickbait/scam/rumor patterns."""
    sname = (source_name or "").strip()
    if not sname or len(sname) < 2:
        return False, "UNVERIFIED: Missing sourceName"

    surl = (source_url or "").strip()
    if not surl or not (surl.startswith("http://") or surl.startswith("https://")):
        return False, "UNVERIFIED: Missing or non-HTTP(S) external sourceUrl"

    try:
        parsed = urlparse(surl)
        host = (parsed.hostname or "").lower()
    except Exception:
        return False, "UNVERIFIED: Malformed sourceUrl"

    if (
        not host
        or host in ("localhost", "127.0.0.1", "0.0.0.0", "::1")
        or host.startswith("192.168.")
        or host.startswith("10.")
        or host.endswith(".local")
        or "." not in host
    ):
        return False, f"UNVERIFIED: Non-public or local host ({host or 'empty'})"

    if any(host == d or host.endswith(f".{d}") for d in _SPAM_PRESS_DOMAINS):
        return False, f"UNVERIFIED: Blocked spam/satire/PR-mill domain ({host})"

    combined = f"{title or ''} {content or ''}"
    m_fake = _FAKE_CLICKBAIT_RE.search(combined)
    if m_fake:
        return False, f"UNVERIFIED: Clickbait/scam/rumor pattern detected ({m_fake.group(0)})"

    return True, "VERIFIED"


class DistributedRunLock:
    """Acquire Redis distributed lock when available, falling back to process lock locally."""

    def __init__(self, key: str = "nesture:ai_engine:global_scrape_lock", ttl: int = 1200) -> None:
        self.key = key
        self.ttl = ttl
        self._redis_client = None
        self._acquired_local = False

    def acquire(self) -> bool:
        settings = get_settings()
        try:
            import redis
            client = redis.from_url(settings.redis_url, socket_connect_timeout=1.5)
            lock = client.lock(self.key, timeout=self.ttl, blocking=False, thread_local=False)
            if lock.acquire():
                self._redis_client = lock
                return True
            return False
        except Exception:
            # Redis unavailable locally -> use in-process non-blocking lock
            self._acquired_local = _IN_PROCESS_LOCK.acquire(blocking=False)
            return self._acquired_local

    def release(self) -> None:
        if self._redis_client is not None:
            try:
                self._redis_client.release()
            except Exception:
                pass
            self._redis_client = None
        if self._acquired_local:
            try:
                _IN_PROCESS_LOCK.release()
            except RuntimeError:
                pass
            self._acquired_local = False


def ensure_default_sources(db: Session) -> List[NewsSource]:
    legacy_disabled = {"PropNewsTime India", "Garhwal Post"}
    for src in DEFAULT_INDIA_SOURCES:
        existing = db.query(NewsSource).filter(NewsSource.name == src["name"]).first()
        desired_enabled = bool(src.get("isEnabled", True)) and (src["name"] not in legacy_disabled)
        if not existing:
            obj = NewsSource(
                name=src["name"],
                baseUrl=src["baseUrl"],
                feedUrl=src["feedUrl"],
                sourceType=src["sourceType"],
                language=src["language"],
                stateCode=src.get("stateCode"),
                credibilityScore=src["credibilityScore"],
                pollIntervalMinutes=src["pollIntervalMinutes"],
                isEnabled=desired_enabled,
            )
            db.add(obj)
            db.flush()
            db.add(SourceHealth(sourceId=obj.id, status="NEVER_TESTED"))
        else:
            if not existing.health:
                db.add(SourceHealth(sourceId=existing.id, status="NEVER_TESTED"))
            if src.get("stateCode") and existing.stateCode != src.get("stateCode"):
                existing.stateCode = src.get("stateCode")
            if src["name"] in legacy_disabled or src.get("isEnabled") is False:
                existing.isEnabled = False
    for lname in legacy_disabled:
        old_src = db.query(NewsSource).filter(NewsSource.name == lname).first()
        if old_src and old_src.isEnabled:
            old_src.isEnabled = False
    db.commit()
    # Only direct RSS sources participate here. District queries run in their own stage.
    return (db.query(NewsSource).options(joinedload(NewsSource.health))
            .filter(NewsSource.isEnabled.is_(True), NewsSource.sourceType == "RSS", NewsSource.feedUrl.isnot(None))
            .order_by(NewsSource.lastPolledAt.asc().nullsfirst(), NewsSource.id).all())


async def submit_draft_to_nextjs(payload: Dict) -> Optional[str]:
    """Send validated draft to Next.js internal endpoint POST /api/internal/ai-news/publish-draft."""
    settings = get_settings()
    url = f"{settings.nextjs_base_url.rstrip('/')}/api/internal/ai-news/publish-draft"
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                url,
                headers={
                    "Content-Type": "application/json",
                    "x-internal-secret": settings.internal_api_secret,
                },
                json=payload,
            )
            if resp.status_code < 300:
                data = resp.json()
                return data.get("articleId") or data.get("article", {}).get("id")
    except Exception:
        return None
    return None


async def process_discovered_item(
    db: Session,
    run: ScrapeRun,
    item: DiscoveredItem,
    source_obj: Optional[NewsSource],
    district_obj: Optional[GeoDistrict],
    state_obj: Optional[GeoState],
    hint_country: Optional[GeoCountry] = None,
) -> str:
    """Process one discovered news item through Translation, Image, Intelligence, Editorial & Draft API."""
    canon_url = canonicalize_url(item.source_url)
    existing = (
        db.query(RawNewsItem)
        .filter((RawNewsItem.sourceUrl == item.source_url) | (RawNewsItem.canonicalUrl == canon_url))
        .first()
    )
    if existing:
        run.duplicatesDetected += 1
        return "DUPLICATE"

    enriched = await enrich_article_body_and_html(item)
    detected_lang = detect_language(f"{enriched.title} {enriched.raw_content}")
    c_hash = compute_content_hash(enriched.title, enriched.raw_content)

    dup_hash = db.query(RawNewsItem).filter(RawNewsItem.contentHash == c_hash).first()
    if dup_hash:
        run.duplicatesDetected += 1
        return "DUPLICATE"

    raw_row = RawNewsItem(
        scrapeRunId=run.id,
        sourceId=source_obj.id if source_obj else None,
        districtId=None,  # Set only after the source confirms the district.
        sourceUrl=enriched.source_url,
        canonicalUrl=enriched.canonical_url or canon_url,
        title=enriched.title[:480],
        rawContent=enriched.raw_content,
        rawSnippet=enriched.raw_snippet,
        detectedLanguage=detected_lang,
        publishedAt=enriched.published_at,
        contentHash=c_hash,
        status="DISCOVERED",
    )
    db.add(raw_row)
    db.flush()
    run.newsDiscovered += 1

    # 1. Conditional Translation (skips English, reuses persistent DB cache)
    translation = await translate_to_english(
        enriched.title,
        enriched.raw_content,
        detected_lang,
        db=db,
        content_hash=c_hash,
        article_id=raw_row.id,
        source_id=source_obj.id if source_obj else None,
    )
    db.add(
        TranslationRecord(
            rawItemId=raw_row.id,
            sourceLanguage=translation.source_language,
            targetLanguage="en",
            originalTitle=translation.original_title[:480],
            originalContent=translation.original_content,
            translatedTitle=translation.translated_title[:480],
            translatedContent=translation.translated_content,
            confidenceScore=translation.confidence_score,
            glossaryTermsUsed=json.dumps(translation.glossary_terms_used),
            verificationIssues=json.dumps(translation.verification_issues),
            status=translation.status,
        )
    )
    if translation.source_language != "en":
        run.translationsDone += 1

    # 2. Image Extraction & Rights Validation
    img_res = await extract_and_validate_image(
        enriched.source_url,
        enriched.raw_html,
        enriched.source_name,
        enriched.media_urls,
    )
    db.add(
        NewsImageAsset(
            rawItemId=raw_row.id,
            sourceUrl=img_res.source_url,
            storedUrl=img_res.source_url if img_res.rights_status == "PERMITTED" else None,
            extractionSource=img_res.extraction_source,
            mimeType=img_res.mime_type,
            width=img_res.width,
            height=img_res.height,
            fileSize=img_res.file_size,
            imageHash=img_res.image_hash,
            attribution=img_res.attribution,
            credit=img_res.credit,
            rightsStatus=img_res.rights_status,
            isValid=img_res.is_valid,
        )
    )
    if img_res.is_valid:
        run.imagesExtracted += 1
        if img_res.rights_status == "RIGHTS_REVIEW_REQUIRED":
            run.imagesRightsReview += 1

    # 3. Anti-Fake-News & Strict Real-Estate Relevance Gate + AI Intelligence Pipeline (Stages A-E)
    ver_ok, ver_reason = is_verified_real_news_item(
        translation.translated_title,
        translation.translated_content,
        enriched.source_url,
        enriched.source_name,
    )
    if not ver_ok:
        raw_row.isRelevant = False
        raw_row.relevanceReason = ver_reason
        raw_row.status = "EXCLUDED"
        return "EXCLUDED"

    strict_ok, strict_reason = is_strict_real_estate_relevant(
        translation.translated_title,
        translation.translated_content,
    )
    if not strict_ok:
        raw_row.isRelevant = False
        raw_row.relevanceReason = strict_reason
        raw_row.status = "EXCLUDED"
        return "EXCLUDED"

    credibility = source_obj.credibilityScore if source_obj else 0.75
    intel = await analyze_news_item(
        db=db,
        title=translation.translated_title,
        content=translation.translated_content,
        canonical_url=raw_row.canonicalUrl or raw_row.sourceUrl,
        source_credibility=credibility,
        published_at=enriched.published_at,
        hint_district=district_obj,
        hint_state=state_obj,
        exclude_raw_id=raw_row.id,
        source_id=source_obj.id if source_obj else None,
        hint_country=hint_country,
    )

    db.add(
        AIAnalysis(
            rawItemId=raw_row.id,
            isRealEstate=intel.is_real_estate,
            realEstateCategory=intel.real_estate_category,
            relevanceScore=intel.relevance_score,
            verifiedCountry=intel.verified_country,
            verifiedState=intel.verified_state,
            verifiedDistrict=intel.verified_district,
            verifiedCity=intel.verified_city,
            realEstateImpactScore=intel.real_estate_impact,
            indiaRelevanceScore=intel.india_relevance,
            economicImpactScore=intel.economic_impact,
            sourceCredibilityScore=intel.source_credibility,
            freshnessScore=intel.freshness,
            overallImportanceScore=intel.overall_importance,
            embeddingVector=json.dumps(intel.embedding),
            aiProvider=intel.ai_provider,
            tokensUsed=intel.tokens_used,
            estimatedCostUsd=intel.estimated_cost_usd,
        )
    )

    raw_row.clusterId = intel.cluster_id
    raw_row.isDuplicate = intel.is_duplicate
    raw_row.isRelevant = intel.is_real_estate
    raw_row.relevanceReason = intel.reason
    raw_row.importanceScore = intel.overall_importance

    if not intel.is_real_estate:
        raw_row.status = "EXCLUDED"
        return "EXCLUDED"

    if intel.is_duplicate:
        raw_row.status = "EXCLUDED"
        run.duplicatesDetected += 1
        return "DUPLICATE"

    run.relevantSelected += 1

    # Bind verified geo-match back to GeoDistrict & DistrictSourceMapping ONLY for India articles
    matched_dist = None
    if intel.verified_country_code == "IN" and intel.verified_district and intel.verified_state:
        q_dist = db.query(GeoDistrict).filter(GeoDistrict.name == intel.verified_district)
        if intel.verified_state:
            q_dist = q_dist.join(GeoState, GeoDistrict.stateId == GeoState.id).filter(
                GeoState.name == intel.verified_state
            )
        matched_dist = q_dist.one_or_none()
    if matched_dist and intel.verified_country_code == "IN":
        raw_row.districtId = matched_dist.id
        now_m = datetime.now(timezone.utc)
        matched_dist.lastScannedAt = now_m
        matched_dist.lastSuccessAt = now_m
        matched_dist.discoveryOutcome = "NEWS_FOUND"
        if enriched.published_at:
            matched_dist.lastNewsPublishedAt = enriched.published_at
        elif not matched_dist.lastNewsPublishedAt:
            matched_dist.lastNewsPublishedAt = now_m
        if intel.geo_match_evidence:
            matched_dist.geoMatchEvidence = intel.geo_match_evidence
        if source_obj:
            from app.db.models import DistrictSourceMapping
            from app.discovery.district_mapping import compute_district_coverage
            dsm = (
                db.query(DistrictSourceMapping)
                .filter(
                    DistrictSourceMapping.districtId == matched_dist.id,
                    DistrictSourceMapping.sourceId == source_obj.id,
                )
                .first()
            )
            if dsm:
                dsm.lastMatchedAt = now_m
                dsm.lastFetchedAt = now_m
                dsm.matchCount += 1
            div, conf, new_status = compute_district_coverage(db, matched_dist)
            matched_dist.sourceDiversityScore = div
            matched_dist.coverageConfidence = conf
            matched_dist.scanStatus = "COVERED" if new_status == "COVERED" else "NEWS_FOUND"

    # 4. Editorial Generation & Quality Control
    draft = await generate_editorial_draft(
        translation=translation,
        intelligence=intel,
        image=img_res,
        source_name=enriched.source_name,
        source_url=enriched.source_url,
        db=db,
        content_hash=c_hash,
        article_id=raw_row.id,
        source_id=source_obj.id if source_obj else None,
    )

    if draft.verification_status == "NEEDS_VERIFICATION":
        raw_row.status = "NEEDS_VERIFICATION"
        run.verificationRequired += 1
    elif draft.verification_status == "REJECTED":
        raw_row.status = "EXCLUDED"
        return "EXCLUDED"

    # Pass validated original publisher image URL with attribution & rights metadata
    featured_img = img_res.source_url if img_res.is_valid else None
    img_status = (
        "APPROVED_ORIGINAL"
        if (img_res.is_valid and img_res.rights_status == "PERMITTED")
        else ("RIGHTS_REVIEW_REQUIRED" if img_res.is_valid else "PLACEHOLDER")
    )

    draft_payload = {
        "title": draft.generated_title,
        "slug": draft.generated_slug,
        "shortDescription": draft.short_description,
        "content": draft.generated_content,
        "seoTitle": draft.seo_title,
        "seoDescription": draft.seo_description,
        "categorySlug": draft.category_slug,
        "categoryName": draft.category_name,
        "tags": draft.tags,
        "featuredImage": featured_img,
        "imageAlt": f"{draft.generated_title} - {img_res.attribution}" if img_res.attribution else draft.generated_title,
        "imageSourceUrl": img_res.source_url,
        "imageStatus": img_status,
        "imageRightsStatus": img_res.rights_status,
        "imageAttribution": img_res.attribution,
        "sourceName": enriched.source_name,
        "sourceUrl": enriched.source_url,
        "sourceAttribution": f"Reported by {enriched.source_name}. Verified by Nesture India AI Desk.",
        "originalSourceTitle": enriched.title,
        "originalSourceContent": enriched.raw_content,
        "sourceContentStatus": enriched.source_content_status,
        "sourceExtractedAt": enriched.source_extracted_at.isoformat() if enriched.source_extracted_at else None,
        "originalLanguage": translation.source_language,
        "state": intel.verified_state,
        "district": intel.verified_district,
        "countryCode": intel.verified_country_code,
        "continent": intel.verified_continent,
        "realEstateCategory": intel.real_estate_category,
        "priorityLevel": intel.priority_level,
        "relevanceStatus": "RELEVANT",
        "editorialReadiness": draft.editorial_readiness,
        "isAiGenerated": draft.is_ai_generated,
        "importanceScore": intel.overall_importance,
        "verificationStatus": draft.verification_status,
        "readingTime": draft.reading_time,
    }

    article_id = await submit_draft_to_nextjs(draft_payload)
    db.add(
        EditorialGeneration(
            rawItemId=raw_row.id,
            articleId=article_id,
            generatedTitle=draft.generated_title,
            generatedSlug=draft.generated_slug,
            shortDescription=draft.short_description,
            generatedContent=draft.generated_content,
            seoTitle=draft.seo_title,
            seoDescription=draft.seo_description,
            categoryName=draft.category_name,
            tags=json.dumps(draft.tags),
            qualityScore=draft.quality_score,
            qualityIssues=json.dumps(draft.quality_issues),
            verificationStatus=draft.verification_status,
            status="SAVED_AS_DRAFT" if article_id else "FAILED",
        )
    )

    if article_id:
        if raw_row.status != "NEEDS_VERIFICATION":
            raw_row.status = "DRAFT_CREATED"
        run.draftsGenerated += 1
        return "DRAFT_CREATED"
    return "FAILED_SUBMIT"


from pathlib import Path

_PAUSE_FLAG_PATH = Path(__file__).resolve().parents[2] / ".collection_paused"


def is_collection_paused() -> bool:
    return _PAUSE_FLAG_PATH.exists()


def set_collection_paused(paused: bool) -> bool:
    if paused:
        _PAUSE_FLAG_PATH.write_text("paused", encoding="utf-8")
    elif _PAUSE_FLAG_PATH.exists():
        _PAUSE_FLAG_PATH.unlink()
    return is_collection_paused()


async def run_discovery_cycle(
    run_type: str = "SCHEDULED_10M",
    district_batch_limit: int = 12,
    target_district_id: Optional[str] = None,
    target_state_name: Optional[str] = None,
    use_ai: bool = True,
    include_national_sources: bool = True,
    max_queries_per_district: int = 2,
) -> Dict:
    """Execute one full AI discovery & editorial cycle under distributed lock."""
    if run_type.startswith("SCHEDULED") and is_collection_paused():
        return {"status": "PAUSED", "message": "Automated collection is paused by administrator."}

    lock = DistributedRunLock()
    if not lock.acquire():
        return {"status": "LOCKED_SKIPPED", "message": "Another discovery cycle is already running."}

    settings = get_settings()
    orig_cost_ai_flag = settings.openai_enabled
    scheduled = run_type.startswith("SCHEDULED")
    if not use_ai or scheduled:
        settings.openai_enabled = False

    db = SessionLocal()
    try:
        # Ensure Geography Master and Sources are populated
        if db.query(GeoState).count() == 0:
            seed_india_geography(db)
        sources = ensure_default_sources(db)

        total_states = db.query(GeoState).filter(GeoState.isActive == True).count()  # noqa: E712
        total_districts = db.query(GeoDistrict).filter(GeoDistrict.isActive == True).count()  # noqa: E712

        run = ScrapeRun(
            runType=run_type,
            status="RUNNING",
            totalStates=total_states,
            totalDistricts=total_districts,
            aiProvider=get_settings().ai_provider,
        )
        db.add(run)
        db.commit()
        db.refresh(run)

        rss_provider = RSSFeedProvider()
        gdelt_provider = GDELTProvider()
        now = datetime.now(timezone.utc)

        # A) Adaptive polling of enabled India publishers with ETag/Last-Modified & circuit breaker
        if include_national_sources and not target_district_id and not target_state_name:
            from app.intelligence.pipeline import classify_real_estate
            attempts = 0
            for src in sources:
                if scheduled and attempts >= 6:
                    break
                if src.health and src.health.cooldownUntil:
                    cd = src.health.cooldownUntil if src.health.cooldownUntil.tzinfo else src.health.cooldownUntil.replace(tzinfo=timezone.utc)
                    if now < cd:
                        continue
                if src.health and src.health.status == "UNAVAILABLE" and src.health.lastFailureAt:
                    last_f = src.health.lastFailureAt if src.health.lastFailureAt.tzinfo else src.health.lastFailureAt.replace(tzinfo=timezone.utc)
                    if (now - last_f).total_seconds() < 3600:
                        continue
                if src.lastPolledAt:
                    last_p = src.lastPolledAt if src.lastPolledAt.tzinfo else src.lastPolledAt.replace(tzinfo=timezone.utc)
                    if (now - last_p).total_seconds() < src.pollIntervalMinutes * 55:
                        continue
                try:
                    if src.sourceType == "RSS" and src.feedUrl:
                        attempts += 1
                        allowed = await robots_cache.is_allowed(src.feedUrl, settings.user_agent)
                        src.robotsAllowed = allowed
                        if src.health:
                            src.health.robotsAllowed = allowed
                        if not allowed:
                            src.isEnabled = False
                            if src.health:
                                src.health.status = "ROBOTS_BLOCKED"
                                src.health.lastHttpStatus = 403
                                src.health.lastFailureAt = now
                                src.health.lastErrorMessage = "Blocked by robots.txt"
                            db.commit()
                            continue

                        cached_etag = (src.health.etag if src.health and src.health.etag else None) or _FEED_HTTP_CACHE.get(src.feedUrl, (None, None))[0]
                        cached_lm = (src.health.lastModified if src.health and src.health.lastModified else None) or _FEED_HTTP_CACHE.get(src.feedUrl, (None, None))[1]
                        meta = await rss_provider.discover_with_meta(
                            feed_url=src.feedUrl,
                            source_name=src.name,
                            language_hint=src.language,
                            etag=cached_etag,
                            last_modified=cached_lm,
                        )
                        if meta.get("etag") or meta.get("lastModified"):
                            _FEED_HTTP_CACHE[src.feedUrl] = (meta.get("etag"), meta.get("lastModified"))
                            if src.health:
                                src.health.etag = meta.get("etag")
                                src.health.lastModified = meta.get("lastModified")
                        status_code = int(meta.get("statusCode") or 0)
                        feed_cnt = int(meta.get("feedItemCount") or 0)
                        items = meta.get("items", [])
                        src.lastPolledAt = now
                        if src.health:
                            src.health.lastHttpStatus = status_code

                        if status_code == 304:
                            if src.health:
                                src.health.status = "HEALTHY"
                                src.health.lastSuccessAt = now
                                src.health.consecutiveFailures = 0
                        elif status_code >= 400 or status_code == 0:
                            raise RuntimeError(f"HTTP status {status_code} from {src.name}")
                        elif feed_cnt == 0 and len(items) == 0:
                            if src.health:
                                src.health.status = "INVALID_FEED"
                                src.health.feedItemCount = 0
                                src.health.lastFailureAt = now
                                src.health.consecutiveFailures += 1
                                src.health.lastErrorMessage = f"HTTP {status_code} returned 0 parseable RSS/Atom entries"
                        else:
                            rel_items = [
                                it for it in items
                                if is_verified_real_news_item(it.title, it.raw_content, it.source_url, it.source_name)[0]
                                and is_strict_real_estate_relevant(it.title, it.raw_content)[0]
                            ]
                            rel_cnt = len(rel_items)
                            state_hint = (
                                db.query(GeoState).filter(GeoState.stateCode == src.stateCode).first()
                                if src.stateCode
                                else None
                            )
                            for item in rel_items[:2 if scheduled else 8]:
                                await process_discovered_item(db, run, item, src, None, state_hint)
                            if src.health:
                                src.health.status = "HEALTHY"
                                src.health.lastSuccessAt = now
                                src.health.consecutiveFailures = 0
                                src.health.totalFetched += len(items)
                                src.health.feedItemCount = feed_cnt
                                src.health.relevantItemCount += rel_cnt
                                src.health.lastErrorMessage = None
                                src.health.cooldownUntil = None
                    db.commit()
                except Exception as exc:
                    db.rollback()
                    if src.health:
                        src.health.lastFailureAt = now
                        src.health.lastErrorMessage = str(exc)[:300]
                        src.health.consecutiveFailures += 1
                        if src.health.consecutiveFailures >= CIRCUIT_BREAKER_THRESHOLD:
                            src.health.status = "UNAVAILABLE"
                            src.health.cooldownUntil = now + timedelta(minutes=60)
                            db.add(
                                GeoImportLog(
                                    importType="SOURCE_CIRCUIT_BREAKER",
                                    status="COMPLETED",
                                    details=json.dumps({"sourceId": src.id, "sourceName": src.name, "failures": src.health.consecutiveFailures}),
                                    errors=json.dumps([str(exc)[:300]]),
                                )
                            )
                        else:
                            src.health.status = "DEGRADED"
                            src.health.cooldownUntil = now + timedelta(minutes=15)
                        db.commit()

        # B) District-level round-robin coverage (never silently skip any district)
        if target_district_id:
            districts = db.query(GeoDistrict).filter(GeoDistrict.id == target_district_id).all()
        elif target_state_name:
            districts = (
                db.query(GeoDistrict)
                .join(GeoState, GeoDistrict.stateId == GeoState.id)
                .filter(GeoDistrict.isActive == True, GeoState.name.ilike(f"%{target_state_name}%"))  # noqa: E712
                .order_by(GeoDistrict.lastScannedAt.asc().nullsfirst())
                .limit(district_batch_limit)
                .all()
            )
        else:
            # Old failures must not monopolize every batch.
            districts = (
                db.query(GeoDistrict)
                .filter(GeoDistrict.isActive == True)  # noqa: E712
                .order_by(GeoDistrict.lastScannedAt.asc().nullsfirst(), GeoDistrict.id)
                .limit(district_batch_limit)
                .all()
            )

        for dist in districts:
            state_obj = db.query(GeoState).filter(GeoState.id == dist.stateId).first()
            if not state_obj:
                continue
            dist.scanStatus = "SCANNING"
            dist.lastScannedAt = now
            db.commit()

            try:
                queries = build_district_queries(dist, state_obj, max_queries=1 if scheduled else max_queries_per_district)
                found_for_dist = 0
                for q_spec in queries:
                    # Save/update DiscoveryQuery record
                    dq = (
                        db.query(DiscoveryQuery)
                        .filter(
                            DiscoveryQuery.districtId == dist.id,
                            DiscoveryQuery.templateKey == q_spec["templateKey"],
                        )
                        .first()
                    )
                    if not dq:
                        dq = DiscoveryQuery(
                            districtId=dist.id,
                            language=q_spec["language"],
                            templateKey=q_spec["templateKey"],
                            queryText=q_spec["queryText"],
                        )
                        db.add(dq)
                    dq.lastExecutedAt = now

                    items = await rss_provider.discover(
                        query=q_spec["queryText"],
                        source_name=f"India Dispatch ({dist.name})",
                        language_hint=q_spec["language"],
                    )
                    if not items:
                        items = await gdelt_provider.discover(
                            query=q_spec["queryText"],
                            source_name=f"GDELT ({dist.name})",
                            language_hint=q_spec["language"],
                        )
                    dq.hitCount = (dq.hitCount or 0) + len(items)
                    for item in items[:1 if scheduled else 2]:
                        outcome = await process_discovered_item(db, run, item, None, dist, state_obj)
                        if outcome in {"DRAFT_CREATED", "NEEDS_VERIFICATION"}:
                            found_for_dist += 1

                run.districtsScanned += 1
                if found_for_dist > 0:
                    dist.scanStatus = "NEWS_FOUND"
                    dist.discoveryOutcome = "NEWS_FOUND"
                    dist.lastSuccessAt = now
                    dist.consecutiveFailures = 0
                else:
                    dist.scanStatus = "NO_NEWS_FOUND"
                    dist.discoveryOutcome = "NO_NEWS_FOUND"
                    dist.lastSuccessAt = now
                    run.districtsNoNews += 1
                db.commit()
            except Exception as exc:
                db.rollback()
                dist.consecutiveFailures += 1
                backoff_mins = min(120, 5 * (2 ** min(dist.consecutiveFailures, 4)))
                dist.nextRetryAt = now + timedelta(minutes=backoff_mins)
                dist.scanStatus = "RETRY_SCHEDULED" if dist.consecutiveFailures < 3 else "FAILED"
                dist.discoveryOutcome = "COLLECTION_FAILED"
                dist.lastError = str(exc)[:300]
                run.districtsFailed += 1
                db.commit()

        run.status = "COMPLETED"
        run.completedAt = datetime.now(timezone.utc)
        db.commit()

        worldwide = None
        if run_type.startswith("SCHEDULED") and not is_collection_paused():
            try:
                worldwide = await run_worldwide_validation_cycle(max_sources=6, ingest_drafts=True)
            except Exception as exc:
                worldwide = {"status": "FAILED", "error": type(exc).__name__}

        return {
            "worldwide": worldwide,
            "status": run.status,
            "runId": run.id,
            "totalStates": run.totalStates,
            "totalDistricts": run.totalDistricts,
            "districtsScanned": run.districtsScanned,
            "newsDiscovered": run.newsDiscovered,
            "relevantSelected": run.relevantSelected,
            "duplicatesDetected": run.duplicatesDetected,
            "draftsGenerated": run.draftsGenerated,
            "verificationRequired": run.verificationRequired,
        }
    except Exception as exc:
        db.rollback()
        if "run" in locals() and run.id:
            run.status = "FAILED"
            run.completedAt = datetime.now(timezone.utc)
            db.commit()
        return {"status": "FAILED", "error": str(exc)}
    finally:
        settings.openai_enabled = orig_cost_ai_flag
        db.close()
        lock.release()


def run_discovery_cycle_sync(
    run_type: str = "SCHEDULED_10M",
    district_batch_limit: int = 12,
    target_district_id: Optional[str] = None,
) -> Dict:
    return asyncio.run(
        run_discovery_cycle(
            run_type=run_type,
            district_batch_limit=district_batch_limit,
            target_district_id=target_district_id,
        )
    )


async def run_worldwide_validation_cycle(
    max_sources: int = 30,
    ingest_drafts: bool = False,
    max_items_per_source: int = 2,
) -> Dict:
    """Controlled live validation of WorldwideNewsSource feeds with $0 AI spend & strict non-India isolation."""
    from app.discovery.worldwide_sources import seed_worldwide_sources
    from app.geography.worldwide_registry import seed_worldwide_countries
    from app.intelligence.pipeline import classify_real_estate, verify_worldwide_location, calculate_india_first_priority

    settings = get_settings()
    orig_ai = settings.openai_enabled
    settings.openai_enabled = False  # $0.00 deterministic validation

    db = SessionLocal()
    try:
        if db.query(GeoCountry).count() == 0:
            seed_worldwide_countries(db)
        if db.query(WorldwideNewsSource).first() is None:
            seed_worldwide_sources(db)

        sources = (
            db.query(WorldwideNewsSource)
            .filter(WorldwideNewsSource.isEnabled == True)  # noqa: E712
            .filter((WorldwideNewsSource.cooldownUntil == None) | (WorldwideNewsSource.cooldownUntil <= datetime.now(timezone.utc)))
            .order_by(WorldwideNewsSource.lastPolledAt.asc().nullsfirst(), WorldwideNewsSource.id)
            .limit(max_sources)
            .all()
        )
        rss_provider = RSSFeedProvider()
        now = datetime.now(timezone.utc)

        run: Optional[ScrapeRun] = None
        if ingest_drafts:
            run = ScrapeRun(
                runType="WORLDWIDE_VALIDATION",
                status="RUNNING",
                totalStates=0,
                totalDistricts=0,
                aiProvider="heuristic",
            )
            db.add(run)
            db.commit()
            db.refresh(run)

        tested = 0
        responding = 0
        failed = 0
        relevant_total = 0
        drafts_created = 0
        source_reports: List[Dict] = []
        country_outcomes: Dict[str, Dict] = {}

        for src in sources:
            tested += 1
            country_obj = db.query(GeoCountry).filter(GeoCountry.id == src.countryId).first() if src.countryId else None
            c_key = country_obj.id if country_obj else None
            if c_key and c_key not in country_outcomes:
                country_outcomes[c_key] = {
                    "responding": 0, "failed": 0, "relevant": 0, "items": 0,
                    "robots_blocked": 0, "invalid_feed": 0, "last_pub": None,
                }

            feed_url = src.feedUrl or src.baseUrl
            allowed = await robots_cache.is_allowed(feed_url, settings.user_agent)
            src.robotsCheckedAt = now
            src.lastPolledAt = now

            if not allowed:
                src.robotsAllowed = False
                src.isEnabled = False
                src.termsStatus = "RESTRICTED"
                src.healthStatus = "ROBOTS_BLOCKED"
                src.lastHttpStatus = 403
                src.lastFailureAt = now
                src.lastErrorMessage = "Blocked by robots.txt"
                src.consecutiveFailures += 1
                failed += 1
                if c_key:
                    country_outcomes[c_key]["failed"] += 1
                    country_outcomes[c_key]["robots_blocked"] += 1
                source_reports.append({"name": src.name, "status": "ROBOTS_BLOCKED", "httpStatus": 403, "entries": 0, "relevant": 0})
                db.commit()
                continue

            cached_etag = src.etag or _FEED_HTTP_CACHE.get(feed_url, (None, None))[0]
            cached_lm = src.lastModified or _FEED_HTTP_CACHE.get(feed_url, (None, None))[1]
            meta = await rss_provider.discover_with_meta(
                feed_url=feed_url,
                source_name=src.name,
                language_hint=src.language,
                etag=cached_etag,
                last_modified=cached_lm,
            )
            if meta.get("etag") or meta.get("lastModified"):
                _FEED_HTTP_CACHE[feed_url] = (meta.get("etag"), meta.get("lastModified"))
                src.etag = meta.get("etag")
                src.lastModified = meta.get("lastModified")

            http_st = int(meta.get("statusCode") or 0)
            items: List[DiscoveredItem] = meta.get("items", [])
            feed_count = int(meta.get("feedItemCount") or len(items))
            src.lastHttpStatus = http_st

            if http_st == 304 or (200 <= http_st < 400 and (feed_count > 0 or len(items) > 0)):
                responding += 1
                src.robotsAllowed = True
                src.termsStatus = "PERMITTED"
                src.healthStatus = "HEALTHY"
                src.lastSuccessAt = now
                src.consecutiveFailures = 0
                src.cooldownUntil = None
                src.lastErrorMessage = None
                if http_st != 304:
                    src.feedItemCount = feed_count
                    src.totalFetched += len(items)
                if meta.get("lastPublishedAt"):
                    src.lastPublishedAt = meta["lastPublishedAt"]
                    if c_key:
                        country_outcomes[c_key]["last_pub"] = meta["lastPublishedAt"]
                src.sourceConfidence = min(1.0, round(0.70 + min(0.30, src.feedItemCount * 0.01), 2))
                if c_key:
                    country_outcomes[c_key]["responding"] += 1
                    country_outcomes[c_key]["items"] += len(items)

                rel_here = 0
                for item in items:
                    ver_ok, _ = is_verified_real_news_item(item.title, item.raw_content, item.source_url, item.source_name)
                    if not ver_ok:
                        continue
                    strict_ok, _ = is_strict_real_estate_relevant(item.title, item.raw_content)
                    if not strict_ok:
                        continue
                    rel_here += 1
                    relevant_total += 1
                    if c_key:
                        country_outcomes[c_key]["relevant"] += 1
                    if ingest_drafts and run is not None and rel_here <= max_items_per_source:
                        outcome = await process_discovered_item(
                            db, run, item, None, None, None, hint_country=country_obj
                        )
                        if outcome == "DRAFT_CREATED":
                            drafts_created += 1
                src.relevantItemCount += rel_here

                source_reports.append({
                    "name": src.name,
                    "country": country_obj.iso2 if country_obj else "ZZ",
                    "status": "HEALTHY",
                    "httpStatus": http_st,
                    "entries": src.feedItemCount,
                    "relevant": rel_here,
                })
            elif 200 <= http_st < 400 and feed_count == 0 and len(items) == 0:
                failed += 1
                src.healthStatus = "INVALID_FEED"
                src.feedItemCount = 0
                src.lastFailureAt = now
                src.consecutiveFailures += 1
                src.lastErrorMessage = f"HTTP {http_st} returned HTML or 0 valid RSS/Atom entries"
                src.cooldownUntil = now + timedelta(minutes=30)
                if c_key:
                    country_outcomes[c_key]["failed"] += 1
                    country_outcomes[c_key]["invalid_feed"] += 1
                source_reports.append({
                    "name": src.name,
                    "country": country_obj.iso2 if country_obj else "ZZ",
                    "status": "INVALID_FEED",
                    "httpStatus": http_st,
                    "entries": 0,
                    "relevant": 0,
                })
            else:
                failed += 1
                src.lastFailureAt = now
                src.consecutiveFailures += 1
                src.lastErrorMessage = f"HTTP {http_st} / {feed_count} feed entries"
                if src.consecutiveFailures >= CIRCUIT_BREAKER_THRESHOLD:
                    src.healthStatus = "UNAVAILABLE"
                    src.isEnabled = False
                    src.cooldownUntil = now + timedelta(minutes=60)
                else:
                    src.healthStatus = "DEGRADED"
                    src.cooldownUntil = now + timedelta(minutes=15)
                if c_key:
                    country_outcomes[c_key]["failed"] += 1
                source_reports.append({
                    "name": src.name,
                    "country": country_obj.iso2 if country_obj else "ZZ",
                    "status": src.healthStatus,
                    "httpStatus": http_st,
                    "entries": 0,
                    "relevant": 0,
                })
            db.commit()

        # Update GeoCountry with separated Source Health vs News Discovery outcomes
        for c_id, stats in country_outcomes.items():
            c = db.query(GeoCountry).filter(GeoCountry.id == c_id).first()
            if not c or c.iso2 == "IN":
                continue
            c.lastVerifiedAt = now
            if stats.get("last_pub"):
                c.lastNewsPublishedAt = stats["last_pub"]
            # Dimension 1: Source Health
            if stats["responding"] > 0 and stats["failed"] == 0:
                c.sourceHealthStatus = "HEALTHY"
            elif stats["responding"] > 0:
                c.sourceHealthStatus = "DEGRADED"
            elif stats.get("robots_blocked", 0) > 0:
                c.sourceHealthStatus = "ROBOTS_BLOCKED"
            elif stats.get("invalid_feed", 0) > 0:
                c.sourceHealthStatus = "INVALID_FEED"
            elif stats["failed"] > 0:
                c.sourceHealthStatus = "UNAVAILABLE"
            # Dimension 2: News Discovery Outcome + backwards-compatible coverageStatus
            if stats["relevant"] > 0:
                c.discoveryOutcome = "NEWS_FOUND"
                c.coverageStatus = "NEWS_FOUND"
            elif stats["responding"] > 0 and stats["items"] > 0:
                c.discoveryOutcome = "NO_NEWS_FOUND"
                c.coverageStatus = "NO_NEWS_FOUND"
            elif stats["responding"] > 0:
                c.discoveryOutcome = "NO_NEWS_FOUND"
                c.coverageStatus = "NO_NEWS_FOUND"
            elif stats["failed"] > 0:
                c.discoveryOutcome = "COLLECTION_FAILED"
                c.coverageStatus = "SOURCE_FAILED"
            else:
                c.discoveryOutcome = "NOT_SCANNED"
                c.coverageStatus = "SOURCE_TESTED"
        db.commit()

        if run is not None:
            run.status = "COMPLETED"
            run.completedAt = datetime.now(timezone.utc)
            db.commit()

        db.add(
            GeoImportLog(
                importType="WORLDWIDE_VALIDATION",
                status="COMPLETED",
                details=json.dumps({
                    "tested": tested,
                    "responding": responding,
                    "failed": failed,
                    "relevant": relevant_total,
                    "draftsCreated": drafts_created,
                    "ingestDrafts": ingest_drafts,
                }),
            )
        )
        db.commit()

        return {
            "status": "COMPLETED",
            "aiSpendUsd": 0.0,
            "sourcesTested": tested,
            "sourcesResponding": responding,
            "sourcesFailed": failed,
            "relevantItemsFound": relevant_total,
            "draftsCreated": drafts_created,
            "reports": source_reports,
        }
    finally:
        settings.openai_enabled = orig_ai
        db.close()


async def audit_and_test_all_india_sources(
    max_sources: int = 120,
    only_never_tested: bool = False,
) -> Dict:
    """Controlled live audit of India NewsSource feeds ($0 AI spend) with concurrency=6."""
    from app.intelligence.pipeline import classify_real_estate

    settings = get_settings()
    db = SessionLocal()
    try:
        ensure_default_sources(db)
        q = db.query(NewsSource).filter(NewsSource.isEnabled == True)  # noqa: E712
        sources = q.order_by(NewsSource.name.asc()).limit(max_sources).all()
        if only_never_tested:
            sources = [s for s in sources if not s.health or (s.health.totalFetched or 0) == 0]

        rss_provider = RSSFeedProvider()
        gdelt_provider = GDELTProvider()
        sem = asyncio.Semaphore(6)
        now = datetime.now(timezone.utc)

        async def _probe_one(src_id: str, name: str, stype: str, feed_url: Optional[str], lang: str):
            async with sem:
                if stype == "GDELT":
                    items = await gdelt_provider.discover(query="real estate India", source_name=name)
                    return {
                        "id": src_id, "name": name, "robots": True,
                        "statusCode": 200 if items else 0, "feedCount": len(items),
                        "items": items, "etag": None, "lastModified": None,
                    }
                if not feed_url:
                    return {"id": src_id, "name": name, "robots": True, "statusCode": 0, "feedCount": 0, "items": [], "etag": None, "lastModified": None}
                allowed = await robots_cache.is_allowed(feed_url, settings.user_agent)
                if not allowed:
                    return {"id": src_id, "name": name, "robots": False, "statusCode": 403, "feedCount": 0, "items": [], "etag": None, "lastModified": None}
                meta = await rss_provider.discover_with_meta(
                    feed_url=feed_url, source_name=name, language_hint=lang
                )
                return {
                    "id": src_id, "name": name, "robots": True,
                    "statusCode": int(meta.get("statusCode") or 0),
                    "feedCount": int(meta.get("feedItemCount") or 0),
                    "items": meta.get("items", []),
                    "etag": meta.get("etag"),
                    "lastModified": meta.get("lastModified"),
                }

        results = await asyncio.gather(*[
            _probe_one(s.id, s.name, s.sourceType, s.feedUrl, s.language) for s in sources
        ])
        by_id = {r["id"]: r for r in results}

        counts: Dict[str, int] = {}
        rows_out = []
        for src in sources:
            r = by_id[src.id]
            sh = src.health or SourceHealth(sourceId=src.id)
            if not src.health:
                db.add(sh)
            sh.robotsAllowed = r["robots"]
            sh.lastHttpStatus = r["statusCode"]
            # Do not set src.lastPolledAt here so health audits never suppress the next content ingestion poll
            src.robotsAllowed = r["robots"]
            if r.get("etag"):
                sh.etag = r["etag"]
            if r.get("lastModified"):
                sh.lastModified = r["lastModified"]

            if not r["robots"]:
                sh.status = "ROBOTS_BLOCKED"
                sh.lastFailureAt = now
                sh.lastErrorMessage = "Blocked by robots.txt"
                sh.consecutiveFailures += 1
            elif r["statusCode"] >= 400 or r["statusCode"] == 0:
                sh.status = "UNAVAILABLE" if (sh.consecutiveFailures + 1) >= CIRCUIT_BREAKER_THRESHOLD else "DEGRADED"
                sh.lastFailureAt = now
                sh.lastErrorMessage = f"HTTP {r['statusCode']}"
                sh.consecutiveFailures += 1
            elif r["feedCount"] == 0 and len(r["items"]) == 0:
                sh.status = "INVALID_FEED"
                sh.feedItemCount = 0
                sh.lastFailureAt = now
                sh.lastErrorMessage = f"HTTP {r['statusCode']} returned 0 valid RSS/Atom items"
                sh.consecutiveFailures += 1
            else:
                rel_cnt = sum(1 for it in r["items"] if classify_real_estate(it.title, it.raw_content)[0])
                sh.status = "HEALTHY"
                sh.lastSuccessAt = now
                sh.consecutiveFailures = 0
                sh.feedItemCount = r["feedCount"]
                sh.totalFetched = max(sh.totalFetched or 0, len(r["items"]))
                sh.relevantItemCount = rel_cnt
                sh.lastErrorMessage = None
                sh.cooldownUntil = None

            counts[sh.status] = counts.get(sh.status, 0) + 1
            rows_out.append({
                "id": src.id,
                "name": src.name,
                "language": src.language,
                "stateCode": src.stateCode,
                "status": sh.status,
                "httpStatus": sh.lastHttpStatus,
                "robotsAllowed": sh.robotsAllowed,
                "feedItemCount": sh.feedItemCount,
                "relevantItemCount": sh.relevantItemCount,
            })

        db.add(
            GeoImportLog(
                importType="INDIA_SOURCE_AUDIT",
                status="COMPLETED",
                details=json.dumps({"audited": len(sources), "statusCounts": counts}),
            )
        )
        db.commit()
        return {"status": "COMPLETED", "aiSpendUsd": 0.0, "audited": len(sources), "statusCounts": counts, "sources": rows_out}
    finally:
        db.close()
