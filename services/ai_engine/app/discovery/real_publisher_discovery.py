"""Real Publisher Website Discovery & Deduplication for ContentSource.

Discovers genuine external publisher websites from live NewsSource RSS feeds
and collected Article.sourceUrl origins, filtering out Google News XML/RSS links,
spam/PR-mill domains, and duplicate canonical hostnames.
"""

from __future__ import annotations

import asyncio
import html
import os
import re
import uuid
from pathlib import Path
from typing import Optional
from urllib.parse import urlparse

import httpx
import psycopg

_BAD_URL_RE = re.compile(
    r"(news\.google\.com|\.rss\b|\.xml\b|/rss\b|/feed\b|/feeder\b)",
    re.IGNORECASE,
)
_SPAM_DOMAINS = {
    "einpresswire.com",
    "prnewswire.com",
    "globenewswire.com",
    "businesswire.com",
    "openpr.com",
    "issuewire.com",
    "abnewswire.com",
    "newswire.com",
    "24-7pressrelease.com",
    "theonion.com",
    "fakingnews.com",
    "babylonbee.com",
    "clickhole.com",
    "worldnewsdailyreport.com",
    "empirenews.net",
    "beforeitsnews.com",
    "naturalnews.com",
    "infowars.com",
    "youtube.com",
    "youtu.be",
    "facebook.com",
    "instagram.com",
    "twitter.com",
    "x.com",
    "linkedin.com",
    "reddit.com",
    "wikipedia.org",
    "bing.com",
    "google.com",
    "msn.com",
    "yahoo.com",
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "lnkd.in",
    "ow.ly",
    "goo.gl",
    "ampproject.org",
}
_SOURCE_TAG_RE = re.compile(
    r'<source\s+url="([^"]+)"[^>]*>([^<]+)</source>',
    re.IGNORECASE,
)


def resolve_pg_dsn() -> str:
    env_url = os.environ.get("DATABASE_URL")
    if env_url:
        return env_url.split("?")[0]
    env_path = Path(__file__).resolve().parents[4] / ".env"
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            if line.startswith("DATABASE_URL="):
                return line.split("=", 1)[1].strip().strip('"').strip("'").split("?")[0]
    raise RuntimeError("DATABASE_URL not found")


def canonical_host(raw_url: str) -> str:
    if not raw_url:
        return ""
    try:
        u = raw_url.strip()
        if not (u.startswith("http://") or u.startswith("https://")):
            return ""
        host = (urlparse(u).hostname or "").lower().strip(".")
        if host.startswith("www."):
            host = host[4:]
        if (
            not host
            or "." not in host
            or host in ("localhost", "127.0.0.1", "0.0.0.0")
            or host.startswith(("192.168.", "10."))
        ):
            return ""
        return host
    except Exception:
        return ""


_CCTLD_COUNTRY = {
    "in": "India", "uk": "United Kingdom", "gb": "United Kingdom",
    "ae": "United Arab Emirates", "sg": "Singapore", "au": "Australia",
    "ca": "Canada", "de": "Germany", "fr": "France", "jp": "Japan",
    "us": "United States", "br": "Brazil", "za": "South Africa",
    "my": "Malaysia", "id": "Indonesia", "sa": "Saudi Arabia",
    "qa": "Qatar", "nz": "New Zealand", "ie": "Ireland",
    "nl": "Netherlands", "es": "Spain", "it": "Italy",
    "ph": "Philippines", "th": "Thailand", "vn": "Vietnam",
    "kr": "South Korea", "hk": "Hong Kong", "tw": "Taiwan",
    "ch": "Switzerland", "se": "Sweden", "no": "Norway",
    "pl": "Poland", "mx": "Mexico", "at": "Austria",
    "be": "Belgium", "dk": "Denmark", "fi": "Finland",
    "pt": "Portugal", "tr": "Turkey", "eg": "Egypt",
    "ng": "Nigeria", "ke": "Kenya", "pk": "Pakistan",
    "bd": "Bangladesh", "lk": "Sri Lanka", "np": "Nepal",
    "cn": "China", "ru": "Russia", "ar": "Argentina",
    "cl": "Chile", "co": "Colombia", "pe": "Peru",
    "il": "Israel", "om": "Oman", "kw": "Kuwait",
    "bh": "Bahrain", "jo": "Jordan", "ma": "Morocco",
    "gh": "Ghana", "tz": "Tanzania", "ug": "Uganda",
    "cz": "Czechia", "hu": "Hungary", "ro": "Romania",
    "gr": "Greece", "lu": "Luxembourg", "ua": "Ukraine",
}

_US_STATES_MAP = {
    "alabama": "Alabama", "alaska": "Alaska", "arizona": "Arizona", "arkansas": "Arkansas",
    "california": "California", "colorado": "Colorado", "connecticut": "Connecticut",
    "delaware": "Delaware", "florida": "Florida", "georgia": "Georgia", "hawaii": "Hawaii",
    "idaho": "Idaho", "illinois": "Illinois", "indiana": "Indiana", "iowa": "Iowa",
    "kansas": "Kansas", "kentucky": "Kentucky", "louisiana": "Louisiana", "maine": "Maine",
    "maryland": "Maryland", "massachusetts": "Massachusetts", "michigan": "Michigan",
    "minnesota": "Minnesota", "mississippi": "Mississippi", "missouri": "Missouri",
    "montana": "Montana", "nebraska": "Nebraska", "nevada": "Nevada",
    "new hampshire": "New Hampshire", "new jersey": "New Jersey", "new mexico": "New Mexico",
    "new york": "New York", "north carolina": "North Carolina", "north dakota": "North Dakota",
    "ohio": "Ohio", "oklahoma": "Oklahoma", "oregon": "Oregon", "pennsylvania": "Pennsylvania",
    "rhode island": "Rhode Island", "south carolina": "South Carolina",
    "south dakota": "South Dakota", "tennessee": "Tennessee", "texas": "Texas",
    "utah": "Utah", "vermont": "Vermont", "virginia": "Virginia", "washington": "Washington",
    "west virginia": "West Virginia", "wisconsin": "Wisconsin", "wyoming": "Wyoming",
}

_GLOBAL_CITY_GEO: dict[str, tuple[str, Optional[str], Optional[str]]] = {
    "new york": ("United States", "New York", "New York City"),
    "manhattan": ("United States", "New York", "New York City"),
    "los angeles": ("United States", "California", "Los Angeles"),
    "san francisco": ("United States", "California", "San Francisco"),
    "san diego": ("United States", "California", "San Diego"),
    "san jose": ("United States", "California", "San Jose"),
    "chicago": ("United States", "Illinois", "Chicago"),
    "houston": ("United States", "Texas", "Houston"),
    "dallas": ("United States", "Texas", "Dallas"),
    "austin": ("United States", "Texas", "Austin"),
    "miami": ("United States", "Florida", "Miami"),
    "orlando": ("United States", "Florida", "Orlando"),
    "tampa": ("United States", "Florida", "Tampa"),
    "atlanta": ("United States", "Georgia", "Atlanta"),
    "seattle": ("United States", "Washington", "Seattle"),
    "boston": ("United States", "Massachusetts", "Boston"),
    "denver": ("United States", "Colorado", "Denver"),
    "phoenix": ("United States", "Arizona", "Phoenix"),
    "philadelphia": ("United States", "Pennsylvania", "Philadelphia"),
    "detroit": ("United States", "Michigan", "Detroit"),
    "las vegas": ("United States", "Nevada", "Las Vegas"),
    "nashville": ("United States", "Tennessee", "Nashville"),
    "charlotte": ("United States", "North Carolina", "Charlotte"),
    "raleigh": ("United States", "North Carolina", "Raleigh"),
    "london": ("United Kingdom", "England", "London"),
    "manchester": ("United Kingdom", "England", "Manchester"),
    "birmingham": ("United Kingdom", "England", "Birmingham"),
    "edinburgh": ("United Kingdom", "Scotland", "Edinburgh"),
    "glasgow": ("United Kingdom", "Scotland", "Glasgow"),
    "dubai": ("United Arab Emirates", "Dubai", "Dubai"),
    "abu dhabi": ("United Arab Emirates", "Abu Dhabi", "Abu Dhabi"),
    "sharjah": ("United Arab Emirates", "Sharjah", "Sharjah"),
    "riyadh": ("Saudi Arabia", "Riyadh", "Riyadh"),
    "jeddah": ("Saudi Arabia", "Makkah", "Jeddah"),
    "doha": ("Qatar", "Doha", "Doha"),
    "singapore": ("Singapore", "Singapore", "Singapore"),
    "tokyo": ("Japan", "Tokyo", "Tokyo"),
    "osaka": ("Japan", "Osaka", "Osaka"),
    "seoul": ("South Korea", "Seoul", "Seoul"),
    "hong kong": ("Hong Kong", "Hong Kong", "Hong Kong"),
    "taipei": ("Taiwan", "Taipei", "Taipei"),
    "sydney": ("Australia", "New South Wales", "Sydney"),
    "melbourne": ("Australia", "Victoria", "Melbourne"),
    "brisbane": ("Australia", "Queensland", "Brisbane"),
    "perth": ("Australia", "Western Australia", "Perth"),
    "toronto": ("Canada", "Ontario", "Toronto"),
    "vancouver": ("Canada", "British Columbia", "Vancouver"),
    "montreal": ("Canada", "Quebec", "Montreal"),
    "calgary": ("Canada", "Alberta", "Calgary"),
    "berlin": ("Germany", "Berlin", "Berlin"),
    "munich": ("Germany", "Bavaria", "Munich"),
    "frankfurt": ("Germany", "Hesse", "Frankfurt"),
    "hamburg": ("Germany", "Hamburg", "Hamburg"),
    "paris": ("France", "Ile-de-France", "Paris"),
    "lyon": ("France", "Auvergne-Rhone-Alpes", "Lyon"),
    "amsterdam": ("Netherlands", "North Holland", "Amsterdam"),
    "zurich": ("Switzerland", "Zurich", "Zurich"),
    "madrid": ("Spain", "Madrid", "Madrid"),
    "barcelona": ("Spain", "Catalonia", "Barcelona"),
    "milan": ("Italy", "Lombardy", "Milan"),
    "rome": ("Italy", "Lazio", "Rome"),
    "dublin": ("Ireland", "Leinster", "Dublin"),
    "warsaw": ("Poland", "Masovia", "Warsaw"),
    "stockholm": ("Sweden", "Stockholm", "Stockholm"),
    "oslo": ("Norway", "Oslo", "Oslo"),
    "copenhagen": ("Denmark", "Capital Region", "Copenhagen"),
    "helsinki": ("Finland", "Uusimaa", "Helsinki"),
    "istanbul": ("Turkey", "Istanbul", "Istanbul"),
    "cairo": ("Egypt", "Cairo", "Cairo"),
    "johannesburg": ("South Africa", "Gauteng", "Johannesburg"),
    "cape town": ("South Africa", "Western Cape", "Cape Town"),
    "nairobi": ("Kenya", "Nairobi", "Nairobi"),
    "lagos": ("Nigeria", "Lagos", "Lagos"),
    "sao paulo": ("Brazil", "Sao Paulo", "Sao Paulo"),
    "mexico city": ("Mexico", "Mexico City", "Mexico City"),
    "kuala lumpur": ("Malaysia", "Kuala Lumpur", "Kuala Lumpur"),
    "bangkok": ("Thailand", "Bangkok", "Bangkok"),
    "jakarta": ("Indonesia", "Jakarta", "Jakarta"),
    "manila": ("Philippines", "Metro Manila", "Manila"),
    "ho chi minh": ("Vietnam", "Ho Chi Minh City", "Ho Chi Minh City"),
    "hanoi": ("Vietnam", "Hanoi", "Hanoi"),
}

_INDIA_CITY_ALIASES: dict[str, tuple[str, str]] = {
    "mumbai": ("Maharashtra", "Mumbai"),
    "bombay": ("Maharashtra", "Mumbai"),
    "pune": ("Maharashtra", "Pune"),
    "nagpur": ("Maharashtra", "Nagpur"),
    "thane": ("Maharashtra", "Thane"),
    "bengaluru": ("Karnataka", "Bengaluru Urban"),
    "bangalore": ("Karnataka", "Bengaluru Urban"),
    "mysuru": ("Karnataka", "Mysuru"),
    "mysore": ("Karnataka", "Mysuru"),
    "mangaluru": ("Karnataka", "Dakshina Kannada"),
    "mangalore": ("Karnataka", "Dakshina Kannada"),
    "chennai": ("Tamil Nadu", "Chennai"),
    "madras": ("Tamil Nadu", "Chennai"),
    "coimbatore": ("Tamil Nadu", "Coimbatore"),
    "madurai": ("Tamil Nadu", "Madurai"),
    "dindigul": ("Tamil Nadu", "Dindigul"),
    "trichy": ("Tamil Nadu", "Tiruchirappalli"),
    "hyderabad": ("Telangana", "Hyderabad"),
    "secunderabad": ("Telangana", "Hyderabad"),
    "visakhapatnam": ("Andhra Pradesh", "Visakhapatnam"),
    "vizag": ("Andhra Pradesh", "Visakhapatnam"),
    "vijayawada": ("Andhra Pradesh", "NTR"),
    "kochi": ("Kerala", "Ernakulam"),
    "cochin": ("Kerala", "Ernakulam"),
    "thiruvananthapuram": ("Kerala", "Thiruvananthapuram"),
    "trivandrum": ("Kerala", "Thiruvananthapuram"),
    "kozhikode": ("Kerala", "Kozhikode"),
    "ahmedabad": ("Gujarat", "Ahmedabad"),
    "surat": ("Gujarat", "Surat"),
    "vadodara": ("Gujarat", "Vadodara"),
    "rajkot": ("Gujarat", "Rajkot"),
    "gujarat": ("Gujarat", "Ahmedabad"),
    "kolkata": ("West Bengal", "Kolkata"),
    "calcutta": ("West Bengal", "Kolkata"),
    "delhi": ("Delhi", "New Delhi"),
    "gurugram": ("Haryana", "Gurugram"),
    "gurgaon": ("Haryana", "Gurugram"),
    "noida": ("Uttar Pradesh", "Gautam Buddha Nagar"),
    "lucknow": ("Uttar Pradesh", "Lucknow"),
    "kanpur": ("Uttar Pradesh", "Kanpur Nagar"),
    "jaipur": ("Rajasthan", "Jaipur"),
    "udaipur": ("Rajasthan", "Udaipur"),
    "chandigarh": ("Chandigarh", "Chandigarh"),
    "bhopal": ("Madhya Pradesh", "Bhopal"),
    "indore": ("Madhya Pradesh", "Indore"),
    "patna": ("Bihar", "Patna"),
    "ranchi": ("Jharkhand", "Ranchi"),
    "bhubaneswar": ("Odisha", "Khordha"),
    "guwahati": ("Assam", "Kamrup Metropolitan"),
    "dehradun": ("Uttarakhand", "Dehradun"),
    "garhwal": ("Uttarakhand", "Dehradun"),
    "kashmir": ("Jammu and Kashmir", "Srinagar"),
    "srinagar": ("Jammu and Kashmir", "Srinagar"),
    "jammu": ("Jammu and Kashmir", "Jammu"),
    "ladakh": ("Ladakh", "Leh"),
    "shillong": ("Meghalaya", "East Khasi Hills"),
    "andaman": ("Andaman and Nicobar Islands", "South Andaman"),
    "goa": ("Goa", "North Goa"),
}

_INDIA_STATES_LIST = [
    "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
    "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
    "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
    "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
    "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
    "Delhi", "Jammu and Kashmir", "Ladakh", "Puducherry", "Chandigarh",
]

_INDIA_DOMAIN_HINTS = (
    "india", "hindustan", "bharat", "hindu", "deccan", "livemint", "moneycontrol",
    "economictimes", "indiatimes", "indianexpress", "business-standard", "financialexpress",
    "magicbricks", "housing.com", "99acres", "proptiger", "propnewstime", "realtynmore",
    "rprealtyplus", "squareyards", "nobroker", "bhaskar", "amarujala", "jagran",
    "oneindia", "onmanorama", "mathrubhumi", "tribuneindia", "telegraphindia",
    "odishatv", "sentinelassam", "greaterkashmir", "eastmojo", "deshgujarat",
)


def classify_source_geo(
    name: str,
    url: str,
    category: str = "",
    india_districts: Optional[list[tuple[str, str]]] = None,
) -> tuple[str, Optional[str], Optional[str]]:
    """Classify (countryName, stateName, districtName) from publisher name, URL, and category."""
    host = canonical_host(url)
    tokens = re.sub(r"[^a-z0-9]+", " ", f"{name or ''} {host}").strip().lower()
    padded = f" {tokens} "

    tld = host.rsplit(".", 1)[-1] if "." in host else ""
    if host.endswith(".co.uk") or host.endswith(".org.uk") or host.endswith(".gov.uk"):
        tld = "uk"
    elif host.endswith(".co.in") or host.endswith(".org.in") or host.endswith(".gov.in"):
        tld = "in"
    elif host.endswith(".com.au") or host.endswith(".net.au"):
        tld = "au"
    elif host.endswith(".com.sg"):
        tld = "sg"
    elif host.endswith(".co.za"):
        tld = "za"
    elif host.endswith(".com.br"):
        tld = "br"
    elif host.endswith(".com.mx"):
        tld = "mx"
    elif host.endswith(".co.jp"):
        tld = "jp"
    elif host.endswith(".co.kr"):
        tld = "kr"

    tld_country = _CCTLD_COUNTRY.get(tld)

    # 1. Explicit India detection
    is_india_hint = (
        tld == "in"
        or "india" in (category or "").lower()
        or any(h in host or h in tokens for h in _INDIA_DOMAIN_HINTS)
    )

    for city_kw, (st_n, dist_n) in _INDIA_CITY_ALIASES.items():
        if f" {city_kw} " in padded:
            return ("India", st_n, dist_n)

    for st_name in _INDIA_STATES_LIST:
        st_l = st_name.lower()
        if f" {st_l} " in padded:
            return ("India", st_name, None)

    if is_india_hint and india_districts:
        for dist_n, st_n in india_districts:
            dl = dist_n.lower()
            if len(dl) >= 4 and f" {dl} " in padded:
                return ("India", st_n, dist_n)
        return ("India", None, None)

    # 2. Global cities & US states
    for city_kw, (cn, sn, dn) in _GLOBAL_CITY_GEO.items():
        if f" {city_kw} " in padded:
            return (cn, sn, dn)

    for us_kw, us_state in _US_STATES_MAP.items():
        if f" {us_kw} " in padded:
            return ("United States", us_state, None)

    # 3. Country names in publisher name / host
    if tld_country:
        return (tld_country, None, None)

    for kw, cn in [
        ("united states", "United States"), ("usa", "United States"), ("america", "United States"),
        ("united kingdom", "United Kingdom"), ("britain", "United Kingdom"), ("british", "United Kingdom"),
        ("uae", "United Arab Emirates"), ("emirates", "United Arab Emirates"), ("gulf", "United Arab Emirates"),
        ("saudi", "Saudi Arabia"), ("australia", "Australia"), ("canada", "Canada"),
        ("germany", "Germany"), ("german", "Germany"), ("france", "France"), ("french", "France"),
        ("japan", "Japan"), ("brazil", "Brazil"), ("south africa", "South Africa"),
        ("malaysia", "Malaysia"), ("indonesia", "Indonesia"), ("qatar", "Qatar"),
        ("new zealand", "New Zealand"), ("ireland", "Ireland"), ("irish", "Ireland"),
        ("netherlands", "Netherlands"), ("dutch", "Netherlands"), ("spain", "Spain"),
        ("italy", "Italy"), ("philippines", "Philippines"), ("thailand", "Thailand"),
        ("vietnam", "Vietnam"), ("korea", "South Korea"), ("switzerland", "Switzerland"),
        ("swiss", "Switzerland"), ("sweden", "Sweden"), ("norway", "Norway"),
        ("poland", "Poland"), ("mexico", "Mexico"), ("india", "India"),
    ]:
        if f" {kw} " in padded:
            return (cn, None, None)

    return ("Global / International", None, None)


def is_clean_publisher_host(host: str, raw_url: str = "") -> bool:
    if not host:
        return False
    if raw_url and _BAD_URL_RE.search(raw_url):
        return False
    if "news.google." in host:
        return False
    if any(host == d or host.endswith(f".{d}") for d in _SPAM_DOMAINS):
        return False
    return True


async def _fetch_feed_publishers(
    feeds: list[tuple[str, str]],
    existing_hosts: set[str],
    target_total: Optional[int] = None,
    max_new_this_run: Optional[int] = None,
) -> dict[str, tuple[str, str, str]]:
    discovered: dict[str, tuple[str, str, str]] = {}
    sem = asyncio.Semaphore(32)
    stop_event = asyncio.Event()

    async with httpx.AsyncClient(
        timeout=httpx.Timeout(10.0, connect=5.0),
        follow_redirects=True,
        headers={"User-Agent": "Mozilla/5.0 (compatible; NestureJournalBot/1.0)"},
    ) as client:

        async def _worker(feed_url: str, state_code: str) -> None:
            if stop_event.is_set():
                return
            async with sem:
                if stop_event.is_set():
                    return
                try:
                    resp = await client.get(feed_url)
                    if resp.status_code != 200 or not resp.text:
                        return
                    is_intl = bool(state_code and state_code.startswith("INTL-"))
                    cat = "Global / Overseas" if is_intl else "India Regional"
                    for raw_src_url, raw_src_name in _SOURCE_TAG_RE.findall(resp.text):
                        src_url = html.unescape(raw_src_url).strip()
                        src_name = html.unescape(raw_src_name).strip()
                        if not src_name or len(src_name) < 2:
                            continue
                        host = canonical_host(src_url)
                        if not is_clean_publisher_host(host, src_url):
                            continue
                        if host in existing_hosts or host in discovered:
                            continue
                        discovered[host] = (src_name[:120], f"https://{host}", cat)
                        if target_total and (len(existing_hosts) + len(discovered) >= target_total):
                            stop_event.set()
                            return
                        if max_new_this_run and len(discovered) >= max_new_this_run:
                            stop_event.set()
                            return
                except Exception:
                    return

        await asyncio.gather(*[_worker(u, sc) for u, sc in feeds])
    return discovered


async def discover_and_sync_real_publishers(
    batch_size: int = 80,
    cycle_num: int = 0,
    target_total: Optional[int] = None,
    max_new_this_run: Optional[int] = 15,
) -> dict[str, int]:
    """Discover new real publisher websites from active RSS wires and sync to ContentSource."""
    dsn = resolve_pg_dsn()
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute('SELECT id, name, url, "articleCount" FROM "ContentSource"')
            existing_rows = cur.fetchall()
            existing_hosts: set[str] = set()
            existing_names: set[str] = set()
            for _, rname, rurl, _ in existing_rows:
                h = canonical_host(rurl)
                if h:
                    existing_hosts.add(h)
                if rname:
                    existing_names.add(rname.strip().lower())

            cur.execute('SELECT count(*) FROM "NewsSource" WHERE "isEnabled" = true AND "sourceType" = \'GOOGLE_RSS\'')
            total_wires = cur.fetchone()[0] or 0
            offset = (cycle_num * batch_size) % max(1, total_wires)
            cur.execute(
                '''
                SELECT "feedUrl", COALESCE("stateCode", '')
                FROM "NewsSource"
                WHERE "isEnabled" = true AND "sourceType" = 'GOOGLE_RSS'
                ORDER BY id
                OFFSET %s LIMIT %s
                ''',
                (offset, batch_size),
            )
            feeds = cur.fetchall()

    discovered = await _fetch_feed_publishers(
        feeds=feeds,
        existing_hosts=existing_hosts,
        target_total=target_total,
        max_new_this_run=max_new_this_run,
    )

    inserted = 0
    if discovered:
        with psycopg.connect(dsn) as conn:
            with conn.cursor() as cur:
                for host, (pub_name, clean_url, region_label) in discovered.items():
                    candidate_name = pub_name
                    if candidate_name.lower() in existing_names:
                        candidate_name = f"{pub_name} ({host})"[:120]
                    if candidate_name.lower() in existing_names:
                        candidate_name = host
                    if candidate_name.lower() in existing_names:
                        continue
                    existing_names.add(candidate_name.lower())
                    c_name, s_name, d_name = classify_source_geo(
                        candidate_name,
                        clean_url,
                        region_label,
                    )
                    cur.execute(
                        '''
                        INSERT INTO "ContentSource"
                            (id, name, url, category, description, "countryName", "stateName", "districtName", "isEnabled", "articleCount", "createdAt", "updatedAt")
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, true, 0, NOW(), NOW())
                        ''',
                        (
                            f"src_{uuid.uuid4().hex[:18]}",
                            candidate_name,
                            clean_url,
                            f"{region_label} • Verified Publisher",
                            f"Verified real estate & infrastructure news publisher ({host}).",
                            c_name,
                            s_name,
                            d_name,
                        ),
                    )
                    if cur.rowcount > 0:
                        inserted += 1
            conn.commit()

    return {
        "feeds_scanned": len(feeds),
        "discovered_unique": len(discovered),
        "inserted": inserted,
        "total_after": len(existing_hosts) + inserted,
    }
