"""AI Editorial Content Generation & Quality Control Engine.
Never fabricates facts, quotes, statistics, or dates.
Routes uncertain or snippet-only items to NEEDS_VERIFICATION.
"""

import json
import re
from dataclasses import dataclass, field
from typing import List, Optional
from app.core.config import get_settings
from app.editorial.rewriter import rewrite_and_optimize_article
from app.geography.india_lgd import REAL_ESTATE_CATEGORIES
from app.images.extractor import ExtractedImageResult
from app.intelligence.pipeline import IntelligenceResult
from app.translation.translator import TranslationResult

CATEGORY_NAME_TO_SLUG = {c["name"]: c["slug"] for c in REAL_ESTATE_CATEGORIES}


@dataclass
class EditorialDraft:
    generated_title: str
    generated_slug: str
    short_description: str
    generated_content: str
    seo_title: str
    seo_description: str
    category_name: str
    category_slug: str
    tags: List[str]
    reading_time: int
    quality_score: float
    quality_issues: List[str] = field(default_factory=list)
    verification_status: str = "READY_FOR_DRAFT"  # READY_FOR_DRAFT | NEEDS_VERIFICATION | REJECTED
    editorial_readiness: str = "NEEDS_EDITORIAL_REVIEW"  # PARTIAL_SOURCE | NEEDS_EDITORIAL_REVIEW | READY_FOR_REVIEW | REJECTED
    is_ai_generated: bool = False


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", (text or "").lower()).strip("-")
    return s[:80] or "india-real-estate-update"


def validate_editorial_quality(
    title: str,
    content: str,
    seo_title: str,
    seo_desc: str,
    translation: TranslationResult,
    intelligence: IntelligenceResult,
    image: ExtractedImageResult,
    source_is_snippet_only: bool,
) -> tuple[float, List[str], str]:
    """Validate all quality gates before saving to Draft Queue."""
    issues: List[str] = []
    score = 1.0

    if not intelligence.is_real_estate:
        issues.append("Not Real Estate relevant")
        return 0.0, issues, "REJECTED"

    if intelligence.is_duplicate:
        issues.append("Duplicate story cluster")
        return 0.0, issues, "REJECTED"

    if translation.status != "VERIFIED":
        issues.append("Translation confidence below threshold")
        score -= 0.30

    is_india = (getattr(intelligence, "verified_country_code", "IN") or "IN").upper() == "IN"
    if is_india and not intelligence.verified_state and not intelligence.verified_district:
        issues.append("Geographic location (State/District) unverified")
        score -= 0.15

    if source_is_snippet_only:
        issues.append("Source provided only headline/RSS snippet; full article verification needed")
        score -= 0.20

    if len(seo_title) < 15 or len(seo_desc) < 40:
        issues.append("SEO metadata too short")
        score -= 0.10

    if image.is_valid and image.rights_status == "RIGHTS_REVIEW_REQUIRED":
        issues.append("Image reuse rights require editorial review")
        score -= 0.05

    settings = get_settings()
    score = max(0.0, round(score, 2))
    if score < settings.min_editorial_quality_score or issues:
        # Only mark NEEDS_VERIFICATION if core issues exist (not merely image rights notice)
        blocking = [i for i in issues if "Image reuse rights" not in i]
        if blocking or score < settings.min_editorial_quality_score:
            return score, issues, "NEEDS_VERIFICATION"
    return score, issues, "READY_FOR_DRAFT"


async def generate_editorial_draft(
    translation: TranslationResult,
    intelligence: IntelligenceResult,
    image: ExtractedImageResult,
    source_name: str,
    source_url: str,
    *,
    db=None,
    content_hash: Optional[str] = None,
    article_id: Optional[str] = None,
    source_id: Optional[str] = None,
) -> EditorialDraft:
    """Generate grounded, original English editorial content + SEO metadata in 1 combined AI call."""
    settings = get_settings()
    base_title = translation.translated_title.strip()
    base_body = (translation.translated_content or "").strip()
    snippet_only = len(base_body) < 180

    gen_title = base_title
    gen_body = ""
    short_desc = base_body[:220] + ("..." if len(base_body) > 220 else "")

    country_label = intelligence.verified_country or "India"
    is_india = (getattr(intelligence, "verified_country_code", "IN") or "IN").upper() == "IN"
    location_label = ", ".join(
        p for p in [intelligence.verified_district, intelligence.verified_state, country_label] if p
    )

    has_ai_key = (settings.openai_api_key and settings.openai_enabled and settings.ai_provider in {"auto", "openai"}) or (
        settings.gemini_api_key and settings.ai_provider in {"auto", "gemini"}
    )
    used_ai = False
    if has_ai_key and not snippet_only:
        try:
            import hashlib
            from app.core.ai_provider import generate_json_with_ai
            c_hash = content_hash or hashlib.sha256(f"{base_title}\n{base_body}".encode("utf-8")).hexdigest()
            prompt = (
                f"Write an original, factual {'Indian' if is_india else country_label} Real Estate news brief grounded ONLY in the source below. "
                "Do NOT invent quotes, numbers, dates, or names. Return JSON: "
                "headline, short_summary, html_paragraphs (array of <p>...</p>), seo_title, seo_description, tags (3-5 strings).\n"
                f"LOC: {location_label} | CAT: {intelligence.real_estate_category} | SRC: {source_name}\n"
                f"TITLE: {base_title[:240]}\nCONTENT: {base_body[:settings.ai_max_editorial_input_chars]}"
            )
            data = await generate_json_with_ai(
                prompt,
                operation_type="EDITORIAL_SEO",
                db=db,
                content_hash=c_hash,
                source_language="en",
                target_language="en",
                article_id=article_id,
                source_id=source_id,
                max_output_tokens=settings.ai_max_output_tokens_editorial,
                temperature=0.2,
                timeout_sec=25.0,
            ) or {}
            gen_title = data.get("headline") or base_title
            short_desc = data.get("short_summary") or short_desc
            paras = data.get("html_paragraphs") or []
            if paras:
                gen_body = "\n".join(p if p.startswith("<p>") else f"<p>{p}</p>" for p in paras)
                used_ai = True
            seo_title = data.get("seo_title") or f"{gen_title} | Nesture Journal"
            seo_desc = data.get("seo_description") or short_desc
            tags = data.get("tags") or [intelligence.real_estate_category, location_label]
        except Exception:
            gen_body = ""
            seo_title = f"{gen_title} | Nesture Journal"
            seo_desc = short_desc
            tags = [intelligence.real_estate_category]
    else:
        seo_title = f"{gen_title} | Nesture Journal"
        seo_desc = short_desc
        tags = [t for t in [intelligence.real_estate_category, intelligence.verified_state, intelligence.verified_district] if t]

    if not gen_body:
        rw = rewrite_and_optimize_article(
            raw_title=base_title,
            raw_summary=base_body,
            raw_html_or_text=base_body,
            source_name=source_name,
            source_url=source_url,
            category_name=intelligence.real_estate_category,
            state_name=intelligence.verified_state,
            district_name=intelligence.verified_district,
            country_name=country_label,
            country_code=(getattr(intelligence, "verified_country_code", "IN") or "IN"),
            snippet_only=snippet_only,
        )
        gen_title = rw.title
        short_desc = rw.short_description
        gen_body = rw.content_html
        seo_title = rw.seo_title
        seo_desc = rw.seo_description
        tags = rw.tags or tags

    word_count = len(re.sub(r"<[^>]+>", " ", gen_body).split())
    reading_time = max(1, round(word_count / 190))

    quality_score, quality_issues, ver_status = validate_editorial_quality(
        gen_title,
        gen_body,
        seo_title,
        seo_desc,
        translation,
        intelligence,
        image,
        snippet_only,
    )
    if not used_ai and ver_status != "REJECTED":
        fallback_note = "Deterministic fallback draft (AI disabled) — human editorial review required"
        if fallback_note not in quality_issues:
            quality_issues.append(fallback_note)
        ver_status = "NEEDS_VERIFICATION"

    if ver_status == "REJECTED":
        readiness = "REJECTED"
    elif snippet_only:
        readiness = "PARTIAL_SOURCE"
    elif not used_ai or ver_status == "NEEDS_VERIFICATION":
        readiness = "NEEDS_EDITORIAL_REVIEW"
    else:
        readiness = "READY_FOR_REVIEW"

    cat_name = intelligence.real_estate_category
    cat_slug = CATEGORY_NAME_TO_SLUG.get(cat_name, "general")

    return EditorialDraft(
        generated_title=gen_title[:220],
        generated_slug=slugify(gen_title),
        short_description=short_desc[:300],
        generated_content=gen_body,
        seo_title=seo_title[:68],
        seo_description=seo_desc[:300],
        category_name=cat_name,
        category_slug=cat_slug,
        tags=tags[:6],
        reading_time=reading_time,
        quality_score=quality_score,
        quality_issues=quality_issues,
        verification_status=ver_status,
        editorial_readiness=readiness,
        is_ai_generated=used_ai,
    )
