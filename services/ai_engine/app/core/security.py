"""Security utilities: SSRF protection, domain allowlisting, URL canonicalization, HTML sanitization, prompt-injection defense."""

import hmac
import ipaddress
import re
import socket
from urllib.parse import urlparse, urlunparse, parse_qsl, urlencode
from bs4 import BeautifulSoup
from fastapi import Header, HTTPException, status
from app.core.config import get_settings

TRACKING_PARAMS = {
    "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
    "fbclid", "gclid", "mc_cid", "mc_eid", "ref", "source",
}

PROMPT_INJECTION_PATTERNS = [
    r"(?i)ignore\s+(all\s+)?previous\s+instructions",
    r"(?i)system\s*prompt\s*:",
    r"(?i)you\s+are\s+now\s+",
    r"(?i)disregard\s+earlier\s+rules",
    r"(?i)execute\s+(shell|code|command)",
]


async def verify_api_key(x_api_key: str = Header(default="")) -> str:
    settings = get_settings()
    expected = (settings.ai_engine_api_key or "").strip()
    provided = (x_api_key or "").strip()
    if not expected or not provided or not hmac.compare_digest(provided, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing AI Engine API key",
        )
    return x_api_key


def _is_disallowed_ip(ip_obj: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    if isinstance(ip_obj, ipaddress.IPv6Address) and ip_obj.ipv4_mapped is not None:
        return _is_disallowed_ip(ip_obj.ipv4_mapped)
    return (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_reserved
        or ip_obj.is_multicast
        or ip_obj.is_unspecified
    )


def is_private_or_loopback(hostname: str) -> bool:
    """Prevent SSRF by blocking private, loopback, link-local, or reserved IPs."""
    if not hostname:
        return True
    lower = hostname.strip().lower().strip("[]")
    if (
        lower in {"localhost", "localhost.localdomain", "127.0.0.1", "::1", "0.0.0.0", "metadata.google.internal"}
        or lower.endswith(".localhost")
        or lower.endswith(".local")
        or lower.endswith(".internal")
    ):
        return True
    try:
        # Handle literal IP directly first
        try:
            ip_literal = ipaddress.ip_address(lower)
            return _is_disallowed_ip(ip_literal)
        except ValueError:
            pass

        infos = socket.getaddrinfo(lower, None)
        if not infos:
            return True
        for info in infos:
            ip_str = info[4][0].split("%")[0]
            ip_obj = ipaddress.ip_address(ip_str)
            if _is_disallowed_ip(ip_obj):
                return True
    except Exception:
        return True
    return False


def validate_external_url(url: str, extra_allowed_domains: list[str] | None = None) -> bool:
    """Validate scheme, non-private host, no embedded credentials, and optional domain allowlist."""
    try:
        if not url or len(url) > 2048:
            return False
        parsed = urlparse(url.strip())
        if parsed.scheme.lower() not in {"http", "https"}:
            return False
        if parsed.username or parsed.password:
            return False
        host = (parsed.hostname or "").lower()
        if not host:
            return False
        if is_private_or_loopback(host):
            return False
        if extra_allowed_domains:
            allowed = {d.lower() for d in extra_allowed_domains}
            if not any(host == d or host.endswith("." + d) for d in allowed):
                return False
        return True
    except Exception:
        return False


def canonicalize_url(url: str) -> str:
    """Normalize URL by stripping fragments and tracking query params."""
    try:
        parsed = urlparse(url.strip())
        query_pairs = [
            (k, v) for k, v in parse_qsl(parsed.query, keep_blank_values=False)
            if k.lower() not in TRACKING_PARAMS
        ]
        clean_query = urlencode(sorted(query_pairs))
        clean_path = parsed.path.rstrip("/") or "/"
        return urlunparse((
            parsed.scheme.lower(),
            parsed.netloc.lower(),
            clean_path,
            "",
            clean_query,
            "",
        ))
    except Exception:
        return url.strip()


def sanitize_untrusted_html(raw_html: str) -> str:
    """Strip scripts, styles, iframes, SVG, event handlers, and dangerous tags from scraped HTML."""
    if not raw_html:
        return ""
    soup = BeautifulSoup(raw_html, "html.parser")
    for tag in soup(["script", "style", "iframe", "object", "embed", "form", "input", "noscript", "svg", "math", "template", "base", "meta", "link"]):
        tag.decompose()
    for el in soup.find_all(True):
        attrs = dict(el.attrs)
        for attr, val in attrs.items():
            attr_low = attr.lower()
            if attr_low.startswith("on") or attr_low in {"srcdoc", "formaction", "xlink:href"}:
                del el.attrs[attr]
            elif attr_low in {"href", "src"} and isinstance(val, str):
                cleaned_val = re.sub(r"[\x00-\x20\x7f]+", "", val).lower()
                if cleaned_val.startswith(("javascript:", "vbscript:", "data:")):
                    del el.attrs[attr]
    text = soup.get_text(separator="\n")
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    return neutralize_prompt_injection(text)


def neutralize_prompt_injection(text: str) -> str:
    """Treat scraped content strictly as untrusted data and strip prompt-injection phrases."""
    cleaned = text
    for pattern in PROMPT_INJECTION_PATTERNS:
        cleaned = re.sub(pattern, "[redacted-untrusted-directive]", cleaned)
    return cleaned
