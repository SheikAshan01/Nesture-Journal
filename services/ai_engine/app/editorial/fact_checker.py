"""Deterministic HTML/SVG-Stripped Editorial Fact-Checker & Image Rights Classifier."""

import json
import re
from typing import Any, Dict, List, Optional, Set, Tuple
from bs4 import BeautifulSoup


def strip_html_for_fact_check(html_or_text: str) -> str:
    """Remove <svg>, <style>, <script> and HTML attributes, returning visible prose only."""
    if not html_or_text:
        return ""
    soup = BeautifulSoup(html_or_text, "html.parser")
    for tag in soup(["svg", "style", "script", "noscript"]):
        tag.decompose()
    text = soup.get_text(" ", strip=True)
    return re.sub(r"\s+", " ", text).strip()


def extract_prose_numbers(text: str) -> Set[str]:
    """Extract meaningful numeric figures (normalized without commas) from prose."""
    raw = re.findall(r"\b\d+(?:,\d{2,3})*(?:\.\d+)?\b", text or "")
    cleaned: Set[str] = set()
    for n in raw:
        norm = n.replace(",", "")
        # Ignore trivial single-digit ordering indices like 1, 2, 3 unless decimal
        if "." not in norm and len(norm) == 1 and norm in {"0", "1", "2", "3", "4", "5"}:
            continue
        cleaned.add(norm)
    return cleaned


def compare_article_with_source(
    article_title: str,
    article_html: str,
    source_text: str,
    source_content_status: str,
) -> Tuple[str, Dict[str, Any]]:
    """Compare visible prose numbers & claims against source_text without modifying content."""
    prose_art = strip_html_for_fact_check(f"{article_title} {article_html}")
    prose_src = strip_html_for_fact_check(source_text)

    if not prose_src or source_content_status in ("SOURCE_UNAVAILABLE", "EXTRACTION_FAILED"):
        return "NEEDS_HUMAN_REVIEW", {
            "status": "NEEDS_HUMAN_REVIEW",
            "reason": f"Source unavailable or failed ({source_content_status}); manual verification required.",
            "extraNumbersInArticle": [],
        }

    art_nums = extract_prose_numbers(prose_art)
    src_nums = extract_prose_numbers(prose_src)
    extra_nums = sorted(art_nums - src_nums)

    if extra_nums:
        # Distinguish numeric mismatch vs unsupported claim
        return "NUMERIC_MISMATCH", {
            "status": "NUMERIC_MISMATCH",
            "reason": f"Prose contains {len(extra_nums)} numeric figure(s) not found in extracted source text.",
            "extraNumbersInArticle": extra_nums[:10],
            "proposedCorrection": "Verify highlighted figures against original publisher source before approval.",
        }

    if source_content_status == "PARTIAL_SOURCE":
        return "NEEDS_HUMAN_REVIEW", {
            "status": "NEEDS_HUMAN_REVIEW",
            "reason": "Only partial source excerpt extracted; numeric figures match excerpt but full article needs review.",
            "extraNumbersInArticle": [],
        }

    return "VERIFIED", {
        "status": "VERIFIED",
        "reason": "All visible prose numbers align with extracted FULL_SOURCE content.",
        "extraNumbersInArticle": [],
    }


def classify_image_rights_audit(
    image_url: Optional[str],
    stored_rights_status: Optional[str],
) -> Tuple[str, str]:
    """Classify image into RIGHTS_APPROVED | RIGHTS_REVIEW_REQUIRED | RIGHTS_REJECTED | NO_IMAGE."""
    if not image_url or not image_url.strip():
        return "NO_IMAGE", "NONE"
    low = image_url.lower()
    if "images.unsplash.com" in low:
        return "RIGHTS_REVIEW_REQUIRED", "LEGACY_UNSPLASH_STOCK"
    if any(p in low for p in ("amp-og-image", "msid-47529300", "/theme/images/", "favicon")):
        return "RIGHTS_REJECTED", "GENERIC_PUBLISHER_LOGO"
    if stored_rights_status in ("APPROVED_ORIGINAL", "PERMITTED", "RIGHTS_APPROVED"):
        return "RIGHTS_APPROVED", "VERIFIED_PUBLISHER_OR_OPEN"
    return "RIGHTS_REVIEW_REQUIRED", "PUBLISHER_EXTERNAL_URL"
