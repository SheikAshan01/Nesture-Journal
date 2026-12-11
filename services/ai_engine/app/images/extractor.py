"""Original News Image Extraction, Validation & Rights/Attribution Engine.
Never uses unrelated fallback images; marks unclear reuse as RIGHTS_REVIEW_REQUIRED
or missing images as IMAGE_UNAVAILABLE.
"""

import hashlib
import json
import re
import struct
from dataclasses import dataclass
from typing import List, Optional, Tuple
from urllib.parse import urljoin
import httpx
from bs4 import BeautifulSoup
from app.core.config import get_settings
from app.core.security import validate_external_url

ALLOWED_IMAGE_MIMES = {"image/jpeg", "image/jpg", "image/png", "image/webp", "image/avif"}

GENERIC_PUBLISHER_LOGO_PATTERNS = (
    "amp-og-image",
    "msid-47529300",
    "/47529300.jpg",
    "/theme/images/",
    "default-og",
    "site-logo",
    "brand-logo",
    "favicon",
    "placeholder",
    "no-image",
    "toi_logo",
)


def is_generic_publisher_image(url: str) -> bool:
    low = (url or "").lower()
    return any(pat in low for pat in GENERIC_PUBLISHER_LOGO_PATTERNS)


@dataclass
class ExtractedImageResult:
    source_url: Optional[str]
    extraction_source: Optional[str]
    mime_type: Optional[str]
    width: Optional[int]
    height: Optional[int]
    file_size: Optional[int]
    image_hash: Optional[str]
    attribution: Optional[str]
    credit: Optional[str]
    rights_status: str  # PERMITTED | RIGHTS_REVIEW_REQUIRED | IMAGE_UNAVAILABLE
    is_valid: bool


def upgrade_thumbnail_url(url: str) -> str:
    """Strip common CMS thumbnail dimension suffixes (-150x150, -300x200) for higher resolution."""
    return re.sub(r"-\d{2,4}x\d{2,4}(?=\.(?:jpg|jpeg|png|webp)(?:\?|$))", "", url, flags=re.I)


def extract_image_candidates_from_html(
    html: str,
    base_url: str,
    rss_media_urls: Optional[List[str]] = None,
) -> List[Tuple[str, str, Optional[str]]]:
    """Return ordered list of (url, extraction_source, credit_text)."""
    candidates: List[Tuple[str, str, Optional[str]]] = []
    if html:
        soup = BeautifulSoup(html, "html.parser")

        # 1. Schema.org NewsArticle image
        for script in soup.find_all("script", attrs={"type": "application/ld+json"}):
            try:
                data = json.loads(script.string or "{}")
                nodes = data if isinstance(data, list) else [data]
                for node in nodes:
                    if isinstance(node, dict) and node.get("@type") in {"NewsArticle", "Article", "ReportageNewsArticle"}:
                        img = node.get("image")
                        if isinstance(img, str):
                            candidates.append((urljoin(base_url, img), "schema_org", None))
                        elif isinstance(img, dict) and img.get("url"):
                            candidates.append((urljoin(base_url, img["url"]), "schema_org", img.get("caption")))
                        elif isinstance(img, list) and img:
                            first = img[0]
                            if isinstance(first, str):
                                candidates.append((urljoin(base_url, first), "schema_org", None))
                            elif isinstance(first, dict) and first.get("url"):
                                candidates.append((urljoin(base_url, first["url"]), "schema_org", None))
            except Exception:
                pass

        # 2. Open Graph og:image (property or name or secure_url)
        og = (
            soup.find("meta", attrs={"property": "og:image:secure_url"})
            or soup.find("meta", attrs={"property": "og:image"})
            or soup.find("meta", attrs={"name": "og:image"})
        )
        if og and og.get("content"):
            candidates.append((urljoin(base_url, og["content"].strip()), "og:image", None))

        # 3. Twitter card image & link image_src
        tw = (
            soup.find("meta", attrs={"name": "twitter:image"})
            or soup.find("meta", attrs={"property": "twitter:image"})
            or soup.find("meta", attrs={"name": "twitter:image:src"})
            or soup.find("link", attrs={"rel": "image_src"})
        )
        if tw:
            tw_url = tw.get("content") or tw.get("href")
            if tw_url:
                candidates.append((urljoin(base_url, tw_url.strip()), "twitter:image", None))

    # 4. RSS media:content / enclosure
    for m_url in rss_media_urls or []:
        if m_url:
            candidates.append((urljoin(base_url, m_url.strip()), "media:content", None))

    # Deduplicate preserving priority order
    seen = set()
    unique: List[Tuple[str, str, Optional[str]]] = []
    for raw_u, src, cred in candidates:
        upgraded = upgrade_thumbnail_url(raw_u)
        if is_generic_publisher_image(upgraded):
            continue
        if upgraded not in seen:
            seen.add(upgraded)
            unique.append((upgraded, src, cred))
    return unique


def parse_image_dimensions(data: bytes, mime: str) -> Tuple[Optional[int], Optional[int]]:
    """Lightweight PNG/JPEG dimension parser without heavy binary dependencies."""
    try:
        if "png" in mime and len(data) >= 24 and data[:8] == b"\x89PNG\r\n\x1a\n":
            w, h = struct.unpack(">II", data[16:24])
            return int(w), int(h)
        if ("jpeg" in mime or "jpg" in mime) and data[:2] == b"\xff\xd8":
            i = 2
            while i < len(data) - 9:
                if data[i] != 0xFF:
                    break
                marker = data[i + 1]
                if marker in (0xC0, 0xC2):
                    h, w = struct.unpack(">HH", data[i + 5 : i + 9])
                    return int(w), int(h)
                seg_len = struct.unpack(">H", data[i + 2 : i + 4])[0]
                i += 2 + seg_len
    except Exception:
        pass
    return None, None


def determine_rights_status(html: str, source_name: str) -> tuple[str, str]:
    """Never assume an image can be republished; require explicit license or mark RIGHTS_REVIEW_REQUIRED."""
    lower = (html or "").lower()
    attribution = f"Original image via {source_name}"
    if "creativecommons.org/licenses/" in lower or "cc-by" in lower or "public domain" in lower:
        return "PERMITTED", f"{attribution} (Permitted Open License)"
    return "RIGHTS_REVIEW_REQUIRED", attribution


async def extract_and_validate_image(
    article_url: str,
    html: str,
    source_name: str,
    rss_media_urls: Optional[List[str]] = None,
) -> ExtractedImageResult:
    """Validate HTTP availability, MIME type, size, dimensions, and rights status."""
    candidates = extract_image_candidates_from_html(html, article_url, rss_media_urls)
    if not candidates:
        return ExtractedImageResult(
            source_url=None,
            extraction_source=None,
            mime_type=None,
            width=None,
            height=None,
            file_size=None,
            image_hash=None,
            attribution=None,
            credit=None,
            rights_status="IMAGE_UNAVAILABLE",
            is_valid=False,
        )

    settings = get_settings()
    rights_status, attribution = determine_rights_status(html, source_name)

    for cand_url, ext_source, credit in candidates:
        if not validate_external_url(cand_url):
            continue
        try:
            async with httpx.AsyncClient(timeout=8.0, follow_redirects=True, max_redirects=4) as client:
                resp = await client.get(cand_url, headers={"User-Agent": settings.user_agent})
                if resp.status_code in (401, 403):
                    resp = await client.get(
                        cand_url,
                        headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"},
                    )
                if resp.status_code >= 400:
                    continue
                mime = (resp.headers.get("content-type") or "").split(";")[0].strip().lower()
                if mime not in ALLOWED_IMAGE_MIMES:
                    continue
                content = resp.content[: settings.max_download_bytes]
                if len(content) < 1024:  # Skip 1x1 tracking pixels / broken tiny icons
                    continue
                w, h = parse_image_dimensions(content, mime)
                img_hash = hashlib.sha256(content).hexdigest()
                return ExtractedImageResult(
                    source_url=cand_url,
                    extraction_source=ext_source,
                    mime_type=mime,
                    width=w,
                    height=h,
                    file_size=len(content),
                    image_hash=img_hash,
                    attribution=attribution,
                    credit=credit or source_name,
                    rights_status=rights_status,
                    is_valid=True,
                )
        except Exception:
            continue

    return ExtractedImageResult(
        source_url=None,
        extraction_source=None,
        mime_type=None,
        width=None,
        height=None,
        file_size=None,
        image_hash=None,
        attribution=None,
        credit=None,
        rights_status="IMAGE_UNAVAILABLE",
        is_valid=False,
    )
