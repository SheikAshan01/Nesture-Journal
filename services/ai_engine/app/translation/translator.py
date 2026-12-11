"""Multilingual detection, faithful English translation, Indian Real Estate glossary & fidelity verification."""

import json
import re
from dataclasses import dataclass, field
from typing import Dict, List, Optional
from langdetect import detect, DetectorFactory
from app.core.config import get_settings

DetectorFactory.seed = 0

INDIAN_REAL_ESTATE_GLOSSARY: Dict[str, str] = {
    "patta": "Patta (Land Ownership Record)",
    "chitta": "Chitta (Land Revenue Extract)",
    "rera": "RERA (Real Estate Regulatory Authority)",
    "fsi": "FSI (Floor Space Index)",
    "far": "FAR (Floor Area Ratio)",
    "cent": "cent (1/100th of an acre, ~435.6 sq ft)",
    "ground": "ground (2,400 sq ft)",
    "bigha": "bigha (traditional Indian land unit)",
    "gunta": "gunta (1,089 sq ft)",
    "marla": "marla (272.25 sq ft)",
    "kanal": "kanal (5,445 sq ft)",
    "crore": "crore (10 million)",
    "lakh": "lakh (100 thousand)",
    "circle rate": "circle rate (government minimum valuation)",
    "guideline value": "guideline value (state stamp duty benchmark)",
    "carpet area": "carpet area (net usable floor area)",
}

SCRIPT_RANGES = [
    ("ta", 0x0B80, 0x0BFF),  # Tamil
    ("hi", 0x0900, 0x097F),  # Devanagari (Hindi/Marathi)
    ("te", 0x0C00, 0x0C7F),  # Telugu
    ("kn", 0x0C80, 0x0CFF),  # Kannada
    ("ml", 0x0D00, 0x0D7F),  # Malayalam
    ("bn", 0x0980, 0x09FF),  # Bengali/Assamese
    ("gu", 0x0A80, 0x0AFF),  # Gujarati
    ("pa", 0x0A00, 0x0A7F),  # Gurmukhi (Punjabi)
    ("or", 0x0B00, 0x0B7F),  # Odia
    ("ur", 0x0600, 0x06FF),  # Urdu/Arabic script
]


def detect_language(text: str) -> str:
    """Detect Indian regional or English language accurately."""
    if not text or len(text.strip()) < 3:
        return "en"
    for ch in text:
        cp = ord(ch)
        for lang, start, end in SCRIPT_RANGES:
            if start <= cp <= end:
                return lang
    try:
        lang = detect(text)
        code = lang[:2] if lang else "en"
        # Short ASCII English real estate headlines can be misclassified by langdetect (e.g. 'ro')
        if text.isascii() and code != "en" and len(text) < 100:
            return "en"
        return code
    except Exception:
        return "en"


def extract_numbers(text: str) -> List[str]:
    """Extract numeric tokens (prices, percentages, dates, land units) for fidelity checking."""
    return re.findall(r"\d+(?:[.,]\d+)?", text or "")


def verify_translation_fidelity(
    orig_title: str,
    orig_content: str,
    trans_title: str,
    trans_content: str,
    base_confidence: float,
) -> tuple[float, List[str], str]:
    """Verify numbers, currency, and dates were not dropped or altered during translation."""
    issues: List[str] = []
    orig_nums = set(extract_numbers(f"{orig_title} {orig_content}"))
    trans_nums = set(extract_numbers(f"{trans_title} {trans_content}"))

    missing_nums = [n for n in orig_nums if n not in trans_nums]
    if missing_nums and len(orig_nums) > 0:
        ratio_missing = len(missing_nums) / len(orig_nums)
        if ratio_missing > 0.25:
            issues.append(f"Numeric values missing or altered in translation: {missing_nums[:5]}")
            base_confidence = min(base_confidence, 0.60)

    if not trans_title.strip():
        issues.append("Empty translated title")
        base_confidence = 0.0

    settings = get_settings()
    status = "VERIFIED" if base_confidence >= settings.min_translation_confidence and not issues else "NEEDS_VERIFICATION"
    return round(base_confidence, 3), issues, status


@dataclass
class TranslationResult:
    source_language: str
    original_title: str
    original_content: str
    translated_title: str
    translated_content: str
    confidence_score: float
    glossary_terms_used: List[str] = field(default_factory=list)
    verification_issues: List[str] = field(default_factory=list)
    status: str = "VERIFIED"


async def translate_to_english(
    title: str,
    content: str,
    source_language: Optional[str] = None,
    *,
    db=None,
    content_hash: Optional[str] = None,
    article_id: Optional[str] = None,
    source_id: Optional[str] = None,
) -> TranslationResult:
    """Convert regional-language Indian news into faithful, verified English."""
    lang = source_language or detect_language(f"{title} {content}")
    if lang == "en":
        terms = [k for k in INDIAN_REAL_ESTATE_GLOSSARY if k in f"{title} {content}".lower()]
        return TranslationResult(
            source_language="en",
            original_title=title,
            original_content=content,
            translated_title=title,
            translated_content=content,
            confidence_score=1.0,
            glossary_terms_used=terms,
            verification_issues=[],
            status="VERIFIED",
        )

    settings = get_settings()
    import hashlib
    c_hash = content_hash or hashlib.sha256(f"{title}\n{content}".encode("utf-8")).hexdigest()
    trimmed_content = (content or "")[: settings.ai_max_translation_input_chars]
    prompt = (
        f"Translate this {lang} Indian Real Estate news to accurate English. "
        "Do NOT invent facts or change numbers, dates, currency (₹, crore, lakh), land units, or RERA terms. "
        "Return JSON: translated_title, translated_content, confidence (0..1).\n\n"
        f"TITLE: {title[:300]}\nCONTENT: {trimmed_content}"
    )

    trans_title = title
    trans_content = content
    confidence = 0.55

    if (settings.openai_api_key and settings.openai_enabled and settings.ai_provider in {"auto", "openai"}) or (
        settings.gemini_api_key and settings.ai_provider in {"auto", "gemini"}
    ):
        try:
            from app.core.ai_provider import generate_json_with_ai
            data = await generate_json_with_ai(
                prompt,
                operation_type="TRANSLATION",
                db=db,
                content_hash=c_hash,
                source_language=lang,
                target_language="en",
                article_id=article_id,
                source_id=source_id,
                max_output_tokens=settings.ai_max_output_tokens_translation,
                temperature=0.1,
                timeout_sec=25.0,
            )
            if not data:
                return TranslationResult(
                    source_language=lang,
                    original_title=title,
                    original_content=content,
                    translated_title=title,
                    translated_content=content,
                    confidence_score=0.45,
                    verification_issues=["AI translation skipped due to budget/disabled guardrail."],
                    status="NEEDS_VERIFICATION",
                )
            trans_title = data.get("translated_title") or title
            trans_content = data.get("translated_content") or content
            confidence = float(data.get("confidence", 0.88))
        except Exception as exc:
            return TranslationResult(
                source_language=lang,
                original_title=title,
                original_content=content,
                translated_title=title,
                translated_content=content,
                confidence_score=0.4,
                verification_issues=[f"AI translation failed: {exc}"],
                status="NEEDS_VERIFICATION",
            )
    else:
        # No AI translation key configured: preserve original and mark NEEDS_VERIFICATION
        return TranslationResult(
            source_language=lang,
            original_title=title,
            original_content=content,
            translated_title=title,
            translated_content=content,
            confidence_score=0.50,
            glossary_terms_used=[],
            verification_issues=["Regional-language item requires AI provider key for verified English translation."],
            status="NEEDS_VERIFICATION",
        )

    final_conf, issues, status = verify_translation_fidelity(
        title, content, trans_title, trans_content, confidence
    )
    used_terms = [k for k in INDIAN_REAL_ESTATE_GLOSSARY if k in f"{trans_title} {trans_content}".lower()]
    return TranslationResult(
        source_language=lang,
        original_title=title,
        original_content=content,
        translated_title=trans_title,
        translated_content=trans_content,
        confidence_score=final_conf,
        glossary_terms_used=used_terms,
        verification_issues=issues,
        status=status,
    )
