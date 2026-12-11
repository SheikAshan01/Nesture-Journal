"""Multi-Stage AI News Intelligence Pipeline:
Stage A: Real Estate Relevance Classification
Stage B: India Geographic Context Verification (State / UT / District / City)
Stage C: Configurable Weighted Importance Scoring (30% RE, 25% India, 20% Econ, 15% Source, 10% Freshness)
Stage D: Canonical URL, Fingerprint, Title Similarity & Semantic Embedding Duplicate Detection
Stage E: Source Verification & Provenance
"""

import hashlib
import json
import math
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone
from difflib import SequenceMatcher
from typing import Dict, List, Optional, Tuple
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.models import GeoCountry, GeoDistrict, GeoState, NewsStoryCluster, RawNewsItem
from app.geography.india_lgd import REAL_ESTATE_CATEGORIES

REAL_ESTATE_CATEGORY_NAMES = {c["name"] for c in REAL_ESTATE_CATEGORIES}

STRONG_REAL_ESTATE_KEYWORDS = {
    "real estate", "realty", "rera", "maharera", "up-rera", "tnrera", "krera",
    "tgrera", "hrera", "gujrera", "rera authority", "real estate regulatory",
    "homebuyer", "homebuyers", "home buyer", "home buyers", "housing project",
    "residential project", "commercial real estate", "office space", "grade-a",
    "grade a", "reit", "reits", "proptech", "affordable housing", "pmay",
    "slum redevelopment", "stamp duty", "circle rate", "guideline value",
    "carpet area", "built-up area", "floor space index", "floor area ratio",
    "land parcel", "land auction", "land acquisition", "land bank",
    "land allotment", "land deal", "land registry", "township",
    "integrated township", "plotted development", "plotted township",
    "gated community", "apartment", "apartments", "villa", "penthouse",
    "flat", "flats", "home loan", "home loans", "housing loan",
    "housing finance", "mortgage", "mortgages", "mortgage rate",
    "square feet", "sq ft", "sqft", "rera-registered", "property tax",
    "property registration", "real estate developer", "property developer",
    "real estate firm", "realty firm", "realty developer", "builders",
    "housing board", "urban housing", "rental housing", "senior living",
    "student housing", "coliving", "co-living", "build-to-rent", "mixed-use",
    "mixed use", "high-rise", "high rise", "occupancy certificate",
    "completion certificate", "commencement certificate", "ready-to-move",
    "under-construction", "luxury homes", "luxury housing", "mid-segment housing",
    "ews housing", "lig housing", "industrial park", "logistics park",
    "warehousing park", "data centre", "data center", "it park", "tech park",
    "business park", "sez", "special economic zone", "commercial tower",
    "office tower", "office leasing", "commercial office", "commercial property",
    "retail space", "mall development", "flex space", "managed office",
    "housing market", "housing sales", "housing demand", "housing supply",
    "property market", "property sales", "property prices", "real estate market",
    "redevelopment", "urban redevelopment", "transit-oriented", "building plan",
    "housing plots", "residential plots", "land conversion",
    "cmda", "dda", "mhada", "cidco", "hmda", "bmrda", "yeida", "gmda", "pmrda",
    "noida authority", "credai", "naredco", "anarock", "jll", "cbre",
    "knight frank", "colliers", "metro phase", "metro corridor",
    "metro extension", "metro rail project", "expressway project", "ring road",
    "bypass road", "elevated corridor", "greenfield airport", "industrial corridor",
}

CONTEXTUAL_REAL_ESTATE_KEYWORDS = {
    "property", "properties", "housing", "residential", "commercial",
    "builder", "developer", "developers", "construction", "acre", "acres",
    "hectare", "hectares", "plot", "plots", "lease", "leasing", "rental",
    "rent", "tenant", "urban development", "smart city", "expressway",
    "highway", "flyover", "metro", "metro rail", "infrastructure", "township",
    "urban", "municipal", "zoning", "master plan", "fsi", "far", "tdr",
    "auction", "allotment", "land", "coworking", "co-working", "warehouse",
    "warehousing", "retail", "shopping mall", "hospitality", "cement", "steel",
}

REAL_ESTATE_KEYWORDS = STRONG_REAL_ESTATE_KEYWORDS | CONTEXTUAL_REAL_ESTATE_KEYWORDS

EXCLUSION_KEYWORDS = {
    "farmer", "farmers", "agriculture", "agricultural", "auto-rickshaw", "auto-rickshaws",
    "rickshaw", "drought-hit", "crop", "ayush", "healthcare centre", "healthcare centres",
    "hospital", "clinic", "medical college", "blood sugar", "eye screening",
    "mosquito", "dengue", "malaria", "cricket", "ipl", "bollywood", "tollywood",
    "kollywood", "box office", "celebrity", "horoscope", "astrology", "recipe",
    "fashion week", "football", "soccer", "tennis", "champions league",
    "premier league", "la liga", "aston villa", "barca", "man city",
    "election rally", "lok sabha", "assembly election", "murder", "shot dead",
    "robbery", "rape", "kidnapping", "suicide", "drowned", "road accident",
    "obituary", "steam locomotive", "opening trade", "sensex", "nifty",
    "gold price", "silver price", "crude oil", "weather forecast", "heavy rain",
    "heatwave", "cold wave", "marijuana", "narcotics", "cocaine", "ganja",
}

ECONOMIC_KEYWORDS = {
    "crore", "billion", "million", "rbi", "repo rate", "sebi", "investment", "pe fund",
    "private equity", "ipo", "reit", "fdi", "gdp", "yield", "absorption", "revenue",
}

CATEGORY_MAP_RULES: List[Tuple[str, List[str]]] = [
    ("RERA and Legal Updates", ["rera", "maharera", "up-rera", "tnrera", "krera", "tgrera", "hrera", "gujrera", "tribunal", "high court", "supreme court", "illegal", "compliance", "registration"]),
    ("Government Housing Policies", ["pmay", "ministry of housing", "mohua", "subsidy", "policy", "cabinet approves", "stamp duty", "housing board"]),
    ("Property Regulations", ["fsi", "far", "tdr", "zoning", "master plan", "circle rate", "guideline value", "building bye-law", "occupancy certificate", "building plan"]),
    ("REITs", ["reit", "reits", "embassy office", "mindspace", "brookfield", "nexus select"]),
    ("Real Estate Finance", ["home loan", "home loans", "housing loan", "mortgage", "mortgages", "repo rate", "rbi", "nbfc", "lending", "housing finance"]),
    ("Real Estate Investment", ["private equity", "fdi", "sovereign", "acquisition", "fundraise", "capital", "crore deal"]),
    ("Realty Technology", ["proptech", "ai ", "blockchain", "digital land", "bim", "smart building", "gis"]),
    ("Smart Cities and Urban Development", ["smart city", "urban development", "municipal", "transit-oriented", "urban redevelopment"]),
    ("Infrastructure Development", ["airport", "metro", "expressway", "highway", "corridor", "flyover", "bridge", "ring road", "bypass road", "industrial park", "logistics park", "warehousing park", "data centre", "data center"]),
    ("Commercial Real Estate", ["office", "commercial", "coworking", "co-working", "retail", "mall", "warehousing", "gcc", "it park", "tech park", "business park", "sez"]),
    ("Housing Projects", ["housing project", "launched", "township", "phase-1", "handover", "possession", "plotted development", "gated community"]),
    ("Residential Real Estate", ["residential", "housing", "apartment", "apartments", "flat", "flats", "luxury home", "luxury homes", "villa", "penthouse", "rental housing", "coliving", "co-living"]),
    ("Land and Property", ["land parcel", "acre", "acres", "hectare", "auction", "plot", "plots", "land acquisition", "land bank", "land allotment", "land deal"]),
    ("Construction", ["construction", "cement", "steel", "contractor", "epc", "green building"]),
    ("Property Development", ["developer", "developers", "redevelopment", "joint venture", "jda"]),
    ("Property Market Trends", ["market trend", "price", "demand", "supply", "sales", "inventory"]),
]


@dataclass
class IntelligenceResult:
    is_real_estate: bool
    real_estate_category: str
    relevance_score: float
    verified_country: str
    verified_state: Optional[str]
    verified_district: Optional[str]
    verified_city: Optional[str]
    real_estate_impact: float
    india_relevance: float
    economic_impact: float
    source_credibility: float
    freshness: float
    overall_importance: float
    is_duplicate: bool
    cluster_id: Optional[str]
    embedding: List[float] = field(default_factory=list)
    reason: str = ""
    relevance_status: str = "RELEVANT"
    tokens_used: int = 0
    estimated_cost_usd: float = 0.0
    ai_provider: str = "heuristic"
    verified_country_code: str = "IN"
    verified_continent: str = "Asia"
    priority_level: int = 1
    verified_district_lgd_code: Optional[str] = None
    geo_match_evidence: Optional[str] = None


def _has_word(text: str, kw: str) -> bool:
    return bool(re.search(rf"\b{re.escape(kw)}\b", text))


def compute_content_hash(title: str, content: str) -> str:
    normalized = re.sub(r"\s+", " ", f"{title} {content[:500]}".lower()).strip()
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def compute_lightweight_embedding(text: str, dims: int = 64) -> List[float]:
    """Deterministic hashed n-gram embedding fallback when OpenAI embedding key is absent."""
    vec = [0.0] * dims
    tokens = re.findall(r"[a-z0-9]+", (text or "").lower())
    for tok in tokens:
        idx = int(hashlib.md5(tok.encode("utf-8")).hexdigest(), 16) % dims
        vec[idx] += 1.0
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 5) for v in vec]


def cosine_similarity(a: List[float], b: List[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a)) or 1.0
    nb = math.sqrt(sum(y * y for y in b)) or 1.0
    return dot / (na * nb)


def classify_real_estate(title: str, content: str) -> Tuple[bool, str, float, str]:
    """Stage A: Strict word-boundary Real Estate relevance + 16-category classification."""
    title_l = (title or "").lower()
    combined_raw = f"{title} {content}".lower()
    # Mask non-realty idioms (e.g., Aston Villa football club) before matching strong RE keywords
    combined_re = re.sub(r"\baston\s+villa\b", "aston_fc", combined_raw)
    title_re = re.sub(r"\baston\s+villa\b", "aston_fc", title_l)

    strong_hits = [kw for kw in STRONG_REAL_ESTATE_KEYWORDS if _has_word(combined_re, kw)]
    title_strong_hits = [kw for kw in STRONG_REAL_ESTATE_KEYWORDS if _has_word(title_re, kw)]
    ctx_hits = [kw for kw in CONTEXTUAL_REAL_ESTATE_KEYWORDS if _has_word(combined_re, kw)]
    excl_hits = [kw for kw in EXCLUSION_KEYWORDS if _has_word(combined_raw, kw)]

    title_has_excl = any(_has_word(title_l, ek) for ek in EXCLUSION_KEYWORDS)
    if excl_hits:
        if title_has_excl and len(strong_hits) < 2:
            return False, "Excluded", 0.15, f"IRRELEVANT: Non-real-estate topic detected ({excl_hits[0]})"
        if len(title_strong_hits) == 0 and len(strong_hits) < 2:
            return False, "Excluded", 0.15, f"IRRELEVANT: Non-real-estate topic detected ({excl_hits[0]})"

    if len(strong_hits) == 0 and len(ctx_hits) < 2:
        if len(ctx_hits) == 1:
            return False, "Excluded", 0.35, f"NEEDS_EDITORIAL_REVIEW: Single weak signal ({ctx_hits[0]})"
        return False, "Excluded", 0.10, "IRRELEVANT: No Real Estate domain keywords found"

    score = min(1.0, 0.50 + 0.12 * len(strong_hits) + 0.06 * len(ctx_hits))
    chosen_cat = "Property Market Trends"
    for cat_name, kws in CATEGORY_MAP_RULES:
        if any(_has_word(combined_re, k) for k in kws):
            chosen_cat = cat_name
            break
    return True, chosen_cat, round(score, 3), f"RELEVANT: {len(strong_hits)} strong + {len(ctx_hits)} contextual signals"


_SHORT_GEO_STOPWORDS = {
    "new", "old", "all", "and", "the", "for", "are", "was", "not", "but", "out",
    "may", "mar", "can", "day", "way", "city", "town", "east", "west", "north",
    "south", "central", "upper", "lower", "rural", "urban", "park", "road", "bar",
}

_FOREIGN_GEO_SIGNALS = {
    "dubai", "abu dhabi", "uae", "riyadh", "jeddah", "saudi", "muscat", "oman",
    "kuwait", "doha", "qatar", "manama", "bahrain", "london", "manchester", "birmingham",
    "uk", "britain", "england", "scotland", "wales", "northern ireland",
    "new york", "manhattan", "california", "oregon", "arkansas", "kentucky", "louisville",
    "texas", "florida", "chicago", "los angeles", "boston", "seattle", "miami", "atlanta",
    "arizona", "colorado", "illinois", "massachusetts", "new jersey", "north carolina",
    "usa", "united states", "toronto", "vancouver", "ontario", "quebec", "alberta",
    "british columbia", "nova scotia", "canada", "sydney", "melbourne", "queensland",
    "new south wales", "western australia", "australia", "auckland", "new zealand",
    "singapore", "tokyo", "japan", "seoul", "south korea", "jakarta", "indonesia",
    "taipei", "taiwan", "dhaka", "bangladesh", "istanbul", "ankara", "turkey",
    "oslo", "norway", "copenhagen", "denmark", "helsinki", "finland", "prague",
    "czechia", "budapest", "hungary", "bucharest", "romania", "lisbon", "portugal",
    "madrid", "barcelona", "spain", "milan", "rome", "italy", "amsterdam", "netherlands",
    "zurich", "switzerland", "vienna", "austria", "warsaw", "poland", "dublin", "ireland",
    "rabat", "casablanca", "morocco", "lagos", "abuja", "nigeria", "nairobi", "kenya",
    "johannesburg", "south africa", "cairo", "egypt", "santiago", "chile",
    "buenos aires", "argentina", "bogota", "colombia", "brazil", "mexico",
    "paris", "france", "berlin", "munich", "hamburg", "frankfurt", "germany",
    "baku", "azerbaijan", "limassol", "cyprus", "greece", "china", "beijing", "shanghai",
    "hong kong", "malaysia", "kuala lumpur", "thailand", "bangkok", "vietnam", "philippines",
}

_INDIA_STRONG_CUES = {
    "india", "indian", "rbi", "rera", "maharera", "up-rera", "tnrera", "krera",
    "tgrera", "hrera", "gujrera", "crore", "crores", "lakh", "lakhs", "rupee",
    "rupees", "inr", "pradhan mantri", "pmay", "nhai", "smart cities mission",
    "cpwd", "dda", "mhada", "cidco", "bmrda", "hmda", "cmda", "yeida", "gmda",
}

_INDIA_MAJOR_CITIES = {
    "mumbai", "delhi", "new delhi", "bengaluru", "bangalore", "chennai",
    "hyderabad", "kolkata", "pune", "ahmedabad", "gurugram", "gurgaon",
    "noida", "greater noida", "kochi", "jaipur", "lucknow", "chandigarh",
    "surat", "nagpur", "indore", "coimbatore", "pollachi", "mettupalayam",
    "hosur", "dindigul", "madurai", "trichy", "tiruchirappalli", "visakhapatnam",
    "vizag", "thiruvananthapuram", "bhubaneswar", "patna", "guwahati",
    "vadodara", "thane", "navi mumbai", "faridabad", "ghaziabad", "byculla",
    "worli", "bandra", "whitefield", "gachibowli", "rajarhat", "kancheepuram",
    "chengalpattu", "thiruvallur", "tiruppur", "erode", "vellore",
}

_DIRECTIONAL_DISTRICTS = {
    "south", "north", "east", "west", "central",
    "north east", "north west", "south east", "south west",
    "central north", "outer north",
}

_COMMON_WORD_DISTRICTS = {
    "anand", "puri", "mandi", "gaya", "sagar", "dhar", "baran", "kota",
    "beed", "tonk", "korea",
}

_KIND_PRIORITY = {
    "DISTRICT_NAME": 4,
    "CITY": 3,
    "ALIAS": 2,
    "TRANSLIT": 1,
    "LOCAL_NAME": 1,
}


_RERA_STATE_PREFIXES = {
    "maharera": "Maharashtra",
    "up-rera": "Uttar Pradesh",
    "up rera": "Uttar Pradesh",
    "tnrera": "Tamil Nadu",
    "krera": "Karnataka",
    "tgrera": "Telangana",
    "hrera": "Haryana",
    "gujrera": "Gujarat",
}


def _strip_misleading_geo_phrases(text_l: str) -> str:
    """Mask personal names, non-district idioms, and journalist author-bio boilerplate before district matching."""
    t = text_l or ""
    patterns = (
        r"\bhardeep\s+(?:singh\s+)?puri\b",
        r"\bgetamber\s+anand\b",
        r"\bteji\s+mandi\b",
        r"\bhailey\s+mandi\b",
        r"\bsabzi\s+mandi\b",
        r"\banaj\s+mandi\b",
        r"\betawah\s+ave\b",
        r"\bcovering residential and commercial markets in [^.\n]{0,120}",
        r"\bwrites on environment, infrastructure, real estate and government policies in [^.\n]{0,120}",
    )
    for pat in patterns:
        t = re.sub(pat, " __masked_geo__ ", t)
    return t


def _cand_matches(text_l: str, cand: str) -> bool:
    if not cand or len(cand) < 3 or cand in _SHORT_GEO_STOPWORDS:
        return False
    if cand == "anand":
        return bool(re.search(r"\banand\b(?!\s+vihar\b)", text_l))
    if cand == "sagar":
        return bool(re.search(r"\bsagar\b(?!\s+island\b)", text_l))
    if cand == "korea":
        return bool(re.search(r"(?<!south\s)(?<!north\s)\bkorea\b", text_l))
    return bool(re.search(rf"\b{re.escape(cand)}\b", text_l))


def verify_india_location_with_evidence(
    title: str,
    content: str,
    db: Session,
    hint_district: Optional[GeoDistrict] = None,
    hint_state: Optional[GeoState] = None,
) -> Tuple[Optional[str], Optional[str], Optional[str], float, Optional[str], Optional[str]]:
    """Stage B: Precision Indian State/UT/District/City matching with headline priority & evidence JSON."""
    title_raw = title or ""
    content_raw = content or ""
    title_l = title_raw.lower()
    content_l = content_raw.lower()
    combined = f"{title_l} {content_l}".strip()
    clean_title_l = _strip_misleading_geo_phrases(title_l)
    clean_content_l = _strip_misleading_geo_phrases(content_l)
    clean_combined = f"{clean_title_l} {clean_content_l}".strip()

    states = db.query(GeoState).filter(GeoState.isActive == True).all()  # noqa: E712
    all_active_dists = db.query(GeoDistrict).filter(GeoDistrict.isActive == True).all()  # noqa: E712

    state_matched_ids = set()
    state_in_title_ids = set()
    for st in states:
        st_terms = [st.name.lower()]
        try:
            st_terms.extend([str(a).lower() for a in json.loads(st.aliases or "[]") if len(str(a).strip()) >= 3])
            st_terms.extend([str(t).lower() for t in json.loads(st.transliterations or "[]") if len(str(t).strip()) >= 3])
        except Exception:
            pass
        for term in st_terms:
            if not term or term in _SHORT_GEO_STOPWORDS:
                continue
            if len(term) >= 3 and re.search(rf"\b{re.escape(term)}\b", combined):
                state_matched_ids.add(st.id)
                if re.search(rf"\b{re.escape(term)}\b", title_l):
                    state_in_title_ids.add(st.id)
        for rera_kw, rera_st_name in _RERA_STATE_PREFIXES.items():
            if st.name.lower() == rera_st_name.lower() and re.search(rf"\b{re.escape(rera_kw)}\b", combined):
                state_matched_ids.add(st.id)
                if re.search(rf"\b{re.escape(rera_kw)}\b", title_l):
                    state_in_title_ids.add(st.id)

    has_us_postal = bool(re.search(
        r",\s*(?:AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b",
        f"{title_raw} {content_raw[:350]}",
    ))
    has_foreign_usd = bool(re.search(r"\b(?:USD|\$\s?\d+(?:\.\d+)?[MBK]?)\b", f"{title_raw} {content_raw[:350]}"))
    foreign_in_title = (
        any(re.search(rf"\b{re.escape(fc)}\b", title_l) for fc in _FOREIGN_GEO_SIGNALS)
        or has_us_postal
    )
    has_foreign_cue = (
        foreign_in_title
        or has_foreign_usd
        or any(re.search(rf"\b{re.escape(fc)}\b", combined) for fc in _FOREIGN_GEO_SIGNALS)
    )
    india_in_title = (
        bool(state_in_title_ids)
        or any(re.search(rf"\b{re.escape(ic)}\b", title_l) for ic in _INDIA_STRONG_CUES)
        or any(re.search(rf"\b{re.escape(mc)}\b", title_l) for mc in _INDIA_MAJOR_CITIES)
    )
    has_india_cue = (
        bool(state_matched_ids)
        or any(re.search(rf"\b{re.escape(ic)}\b", combined) for ic in _INDIA_STRONG_CUES)
        or any(re.search(rf"\b{re.escape(mc)}\b", combined) for mc in _INDIA_MAJOR_CITIES)
    )

    if foreign_in_title and not india_in_title and not hint_district and not hint_state:
        ev = json.dumps({"isolatedAsNonIndia": True, "reason": "Foreign headline location without India corroboration"})
        return None, None, None, 0.25, None, ev

    if has_foreign_cue and not has_india_cue and not hint_district and not hint_state:
        ev = json.dumps({"isolatedAsNonIndia": True, "reason": "Foreign location signal without India corroboration"})
        return None, None, None, 0.25, None, ev

    token_dist_ids: dict[str, set[str]] = {}
    dist_candidates_map: dict[str, List[Tuple[str, str]]] = {}
    for ad in all_active_dists:
        cands: List[Tuple[str, str]] = [(ad.name.lower(), "DISTRICT_NAME")]
        try:
            cands.extend([(str(c).lower(), "CITY") for c in json.loads(ad.majorCities or "[]")])
            cands.extend([(str(a).lower(), "ALIAS") for a in json.loads(ad.aliases or "[]")])
            cands.extend([(str(t).lower(), "TRANSLIT") for t in json.loads(ad.transliterations or "[]")])
            loc_map = json.loads(ad.localNames or "{}")
            if isinstance(loc_map, dict):
                cands.extend([(str(v).lower(), "LOCAL_NAME") for v in loc_map.values()])
        except Exception:
            pass
        # Sort longest/most specific candidates first while preserving kind priority
        cands.sort(key=lambda item: (_KIND_PRIORITY.get(item[1], 0), len(item[0])), reverse=True)
        dist_candidates_map[ad.id] = cands
        for cand_str, _ in cands:
            if cand_str and len(cand_str) >= 3 and cand_str not in _SHORT_GEO_STOPWORDS:
                token_dist_ids.setdefault(cand_str, set()).add(ad.id)

    ordered_states: List[GeoState] = []
    seen_sids = set()
    for s in states:
        if s.id in state_in_title_ids:
            ordered_states.append(s)
            seen_sids.add(s.id)
    for s in states:
        if s.id in state_matched_ids and s.id not in seen_sids:
            ordered_states.append(s)
            seen_sids.add(s.id)
    if hint_state and hint_state.id not in seen_sids:
        ordered_states.append(hint_state)
        seen_sids.add(hint_state.id)
    for s in states:
        if s.id not in seen_sids:
            ordered_states.append(s)
            seen_sids.add(s.id)

    dists_by_state: dict[str, List[GeoDistrict]] = {}
    for ad in all_active_dists:
        dists_by_state.setdefault(ad.stateId, []).append(ad)

    matched_records: List[dict] = []
    for st in ordered_states:
        state_in_text = st.id in state_matched_ids
        state_in_title = st.id in state_in_title_ids
        is_hinted_state = bool(hint_state and st.id == hint_state.id)
        for dist in dists_by_state.get(st.id, []):
            cands = dist_candidates_map.get(dist.id, [])
            is_hinted_dist = bool(hint_district and dist.id == hint_district.id)

            # Check headline FIRST across all candidates of this district, then fall back to body
            chosen_match: Optional[Tuple[str, str, bool]] = None
            for check_title in (True, False):
                search_text = clean_title_l if check_title else clean_combined
                for cand, match_kind in cands:
                    if match_kind == "DISTRICT_NAME" and cand in _DIRECTIONAL_DISTRICTS:
                        continue
                    if not _cand_matches(search_text, cand):
                        continue
                    is_ambiguous = (
                        len(token_dist_ids.get(cand, set())) > 1
                        or dist.name.lower() in _DIRECTIONAL_DISTRICTS
                    )
                    if is_ambiguous and not state_in_text and not is_hinted_state:
                        continue
                    if cand in _COMMON_WORD_DISTRICTS and not state_in_text and not is_hinted_state:
                        # Require explicit "<name> district" if state is uncorroborated
                        if not re.search(rf"\b{re.escape(cand)}\s+district\b", combined):
                            continue
                    # Prevent cross-state body hijack when another state is explicitly in the headline
                    if not check_title and state_in_title_ids and not state_in_text and not is_hinted_state:
                        continue
                    chosen_match = (cand, match_kind, check_title)
                    break
                if chosen_match:
                    break

            if not chosen_match:
                continue

            cand, match_kind, in_title = chosen_match
            kind_prio = _KIND_PRIORITY.get(match_kind, 1)
            title_hits = len(re.findall(rf"\b{re.escape(cand)}\b", clean_title_l)) if in_title else 0
            body_hits = len(re.findall(rf"\b{re.escape(cand)}\b", clean_combined))
            first_match = re.search(rf"\b{re.escape(cand)}\b", clean_combined)
            first_pos = first_match.start() if first_match else 999999
            score = (
                0.97 if (in_title and state_in_text)
                else (0.95 if in_title
                else (0.93 if (state_in_title and state_in_text)
                else (0.91 if state_in_text else 0.88)))
            )
            matched_records.append({
                "state": st.name,
                "stateId": st.id,
                "stateCode": st.stateCode,
                "district": dist.name,
                "lgdCode": dist.lgdCode,
                "city": cand.title(),
                "matchedTerm": cand,
                "matchKind": match_kind,
                "kindPriority": kind_prio,
                "titleHits": title_hits,
                "bodyHits": body_hits,
                "firstPos": first_pos,
                "inTitle": in_title,
                "stateInTitle": state_in_title,
                "stateCorroborated": state_in_text,
                "isHintedDist": is_hinted_dist,
                "score": score,
            })

    if matched_records:
        # Check if headline names a state with NO district in headline, and 3+ districts in that state appear in body (statewide roundup)
        any_title_dist = any(r["inTitle"] for r in matched_records)
        if not any_title_dist and state_in_title_ids:
            title_st_obj = next((s for s in ordered_states if s.id in state_in_title_ids), None)
            if title_st_obj:
                same_state_dists = {r["district"] for r in matched_records if r["stateId"] == title_st_obj.id}
                if len(same_state_dists) >= 3:
                    ev = json.dumps({
                        "signal": "STATE_WIDE_MULTI_DISTRICT",
                        "state": title_st_obj.name,
                        "stateCode": title_st_obj.stateCode,
                        "districtsMentioned": sorted(same_state_dists)[:6],
                    })
                    return title_st_obj.name, None, None, 0.86, None, ev

        matched_records.sort(
            key=lambda r: (
                r["inTitle"],
                r["stateInTitle"],
                r["stateCorroborated"],
                r["titleHits"],
                r["isHintedDist"],
                r["bodyHits"],
                -r["firstPos"],
                r["kindPriority"],
                r["score"],
            ),
            reverse=True,
        )
        primary = matched_records[0]
        secondary = [
            {"state": r["state"], "district": r["district"], "lgdCode": r["lgdCode"], "city": r["city"]}
            for r in matched_records[1:5]
        ]
        ev = json.dumps({
            "signal": primary["matchKind"],
            "matchedTerm": primary["matchedTerm"],
            "lgdCode": primary["lgdCode"],
            "inTitle": primary["inTitle"],
            "stateCorroborated": primary["stateCorroborated"],
            "secondaryLocations": secondary,
        })
        return primary["state"], primary["district"], primary["city"], primary["score"], primary["lgdCode"], ev

    if state_matched_ids:
        chosen_sid = next((s for s in ordered_states if s.id in state_matched_ids), None)
        if chosen_sid:
            ev = json.dumps({"signal": "STATE_ONLY", "state": chosen_sid.name, "stateCode": chosen_sid.stateCode})
            return chosen_sid.name, None, None, 0.82, None, ev

    if has_india_cue:
        ev = json.dumps({"signal": "INDIA_MACRO_CUE", "hintState": hint_state.name if hint_state else None})
        return hint_state.name if hint_state else None, hint_district.name if hint_district else None, None, 0.72, None, ev

    return None, None, None, 0.35, None, None


def verify_india_location(
    title: str,
    content: str,
    db: Session,
    hint_district: Optional[GeoDistrict] = None,
    hint_state: Optional[GeoState] = None,
) -> Tuple[Optional[str], Optional[str], Optional[str], float]:
    """Stage B wrapper preserving backwards-compatible 4-tuple return signature."""
    st, dist, city, score, _, _ = verify_india_location_with_evidence(
        title, content, db, hint_district, hint_state
    )
    return st, dist, city, score


PRIMARY_WW_COUNTRIES = {"US", "GB", "AE", "SG", "CA", "AU", "HK", "DE", "JP"}


def verify_worldwide_location(
    title: str,
    content: str,
    db: Session,
    hint_country: Optional[GeoCountry] = None,
) -> Tuple[str, str, str]:
    """Identify country (name, iso2, continent) cleanly with headline priority and zero India contamination."""
    if hint_country and hint_country.iso2.upper() != "IN":
        return hint_country.name, hint_country.iso2.upper(), hint_country.continent

    title_l = (title or "").lower()
    combined = f"{title_l} {(content or '').lower()}"
    countries = (
        db.query(GeoCountry)
        .filter(GeoCountry.isActive == True, GeoCountry.iso2 != "IN")  # noqa: E712
        .all()
    )
    country_terms: List[Tuple[GeoCountry, List[str]]] = []
    for c in countries:
        candidates = [c.name.lower()]
        try:
            candidates.extend([a.lower() for a in json.loads(c.aliases or "[]")])
            loc_map = json.loads(c.localNames or "{}")
            if isinstance(loc_map, dict):
                candidates.extend([str(v).lower() for v in loc_map.values()])
        except Exception:
            pass
        country_terms.append((c, [cand for cand in candidates if cand and len(cand) > 3]))

    for scope in (title_l, combined):
        for c, candidates in country_terms:
            for cand in candidates:
                if re.search(rf"\b{re.escape(cand)}\b", scope):
                    return c.name, c.iso2.upper(), c.continent

    if hint_country:
        return hint_country.name, hint_country.iso2.upper(), hint_country.continent
    return "Global", "GL", "Global"


def calculate_india_first_priority(
    country_code: str,
    continent: str,
    verified_state: Optional[str],
    verified_district: Optional[str],
    relevance_score: float,
    overall_importance: float,
) -> int:
    """Assign 7-tier India-first editorial priority (1=highest India national/tier-1 RE, 7=intl secondary)."""
    cc = (country_code or "IN").upper()
    if cc == "IN":
        if relevance_score >= 0.70 and overall_importance >= 70.0 and not verified_district:
            return 1  # India National / High-Impact Real Estate
        if verified_state and not verified_district:
            return 2  # India State/Metro Real Estate
        if verified_district:
            return 3  # India District-Specific Real Estate
        return 4      # India Macro / General Real Estate
    if cc in PRIMARY_WW_COUNTRIES:
        return 5      # Worldwide Primary Real Estate Market
    if continent in {"Europe", "Asia", "Middle East", "North America", "Oceania"}:
        return 6      # Worldwide Other National Market
    return 7          # Worldwide Regional / Secondary Market


def calculate_importance_score(
    title: str,
    content: str,
    relevance_score: float,
    india_geo_score: float,
    source_credibility: float,
    published_at: Optional[datetime],
) -> Dict[str, float]:
    """Stage C: Configurable weighted scoring (30/25/20/15/10)."""
    settings = get_settings()
    combined = f"{title} {content}".lower()

    econ_hits = sum(1 for k in ECONOMIC_KEYWORDS if k in combined)
    econ_score = min(1.0, 0.35 + 0.13 * econ_hits)

    freshness_score = 0.75
    if published_at:
        now = datetime.now(timezone.utc)
        pub = published_at if published_at.tzinfo else published_at.replace(tzinfo=timezone.utc)
        age_hours = max(0.0, (now - pub).total_seconds() / 3600.0)
        if age_hours <= 6:
            freshness_score = 1.0
        elif age_hours <= 24:
            freshness_score = 0.85
        elif age_hours <= 72:
            freshness_score = 0.65
        else:
            freshness_score = 0.45

    overall = (
        relevance_score * settings.weight_real_estate_impact
        + india_geo_score * settings.weight_india_relevance
        + econ_score * settings.weight_economic_impact
        + source_credibility * settings.weight_source_credibility
        + freshness_score * settings.weight_freshness
    )

    return {
        "real_estate_impact": round(relevance_score * 100, 1),
        "india_relevance": round(india_geo_score * 100, 1),
        "economic_impact": round(econ_score * 100, 1),
        "source_credibility": round(source_credibility * 100, 1),
        "freshness": round(freshness_score * 100, 1),
        "overall_importance": round(overall * 100, 1),
    }


def detect_duplicate_and_cluster(
    db: Session,
    title: str,
    canonical_url: str,
    content_hash: str,
    embedding: List[float],
    importance_score: float,
    exclude_raw_id: Optional[str] = None,
) -> Tuple[bool, Optional[str]]:
    """Stage D: Check canonical URL, content hash, title similarity & semantic embedding clustering."""
    settings = get_settings()

    # 1. Exact canonical URL or content hash match (excluding current item)
    q = db.query(RawNewsItem).filter(
        (RawNewsItem.canonicalUrl == canonical_url) | (RawNewsItem.contentHash == content_hash)
    )
    if exclude_raw_id:
        q = q.filter(RawNewsItem.id != exclude_raw_id)
    existing = q.first()
    if existing:
        if existing.clusterId:
            cl = db.query(NewsStoryCluster).filter(NewsStoryCluster.id == existing.clusterId).first()
            if cl:
                cl.storyCount += 1
                cl.lastSeenAt = datetime.now(timezone.utc)
                db.flush()
        return True, existing.clusterId

    # 2. Title similarity & semantic embedding similarity against recent clusters
    recent_clusters = (
        db.query(NewsStoryCluster)
        .order_by(NewsStoryCluster.lastSeenAt.desc())
        .limit(100)
        .all()
    )
    title_tokens = {w for w in re.findall(r"[a-z0-9]{4,}", title.lower())}
    for cl in recent_clusters:
        title_sim = SequenceMatcher(None, title.lower(), cl.canonicalTitle.lower()).ratio()
        cl_tokens = {w for w in re.findall(r"[a-z0-9]{4,}", cl.canonicalTitle.lower())}
        jaccard = (
            len(title_tokens & cl_tokens) / max(1, len(title_tokens | cl_tokens))
            if title_tokens and cl_tokens
            else 0.0
        )
        emb_sim = 0.0
        if cl.centroidEmbedding and len(embedding) > 128:
            try:
                emb_sim = cosine_similarity(embedding, json.loads(cl.centroidEmbedding))
            except Exception:
                emb_sim = 0.0
        if title_sim >= 0.82 or jaccard >= 0.65 or emb_sim >= settings.semantic_duplicate_threshold:
            cl.storyCount += 1
            cl.lastSeenAt = datetime.now(timezone.utc)
            cl.importanceScore = max(cl.importanceScore, importance_score)
            db.flush()
            return True, cl.id

    # 3. Create new story cluster
    new_cluster = NewsStoryCluster(
        canonicalTitle=title,
        primaryUrl=canonical_url,
        centroidEmbedding=json.dumps(embedding),
        storyCount=1,
        importanceScore=importance_score,
    )
    db.add(new_cluster)
    db.flush()
    return False, new_cluster.id


async def analyze_news_item(
    db: Session,
    title: str,
    content: str,
    canonical_url: str,
    source_credibility: float,
    published_at: Optional[datetime],
    hint_district: Optional[GeoDistrict] = None,
    hint_state: Optional[GeoState] = None,
    exclude_raw_id: Optional[str] = None,
    source_id: Optional[str] = None,
    hint_country: Optional[GeoCountry] = None,
) -> IntelligenceResult:
    """Execute full Stages A-E intelligence pipeline (deterministic first; AI only if ambiguous)."""
    is_re, category, rel_score, reason = classify_real_estate(title, content)
    if hint_country and hint_country.iso2.upper() != "IN":
        # Non-India source: verify worldwide country + overseas state/city cleanly without India contamination
        from app.geography.overseas_subdivisions import extract_overseas_subdivision

        country_name, country_code, continent = verify_worldwide_location(title, content, db, hint_country)
        ov_state, ov_city = extract_overseas_subdivision(country_code, title, content, country_name=country_name)
        state_name, dist_name, city_name, india_geo_score = ov_state, ov_city, ov_city, 0.45
        dist_lgd_code, geo_evidence = None, json.dumps({
            "isolatedAsNonIndia": True,
            "countryCode": country_code,
            "stateName": ov_state,
            "districtName": ov_city,
        })
    else:
        state_name, dist_name, city_name, india_geo_score, dist_lgd_code, geo_evidence = (
            verify_india_location_with_evidence(title, content, db, hint_district, hint_state)
        )
        if state_name or dist_name or india_geo_score >= 0.70 or (hint_country and hint_country.iso2.upper() == "IN"):
            country_name, country_code, continent = "India", "IN", "Asia"
        else:
            from app.geography.overseas_subdivisions import extract_overseas_subdivision

            w_name, w_code, w_cont = verify_worldwide_location(title, content, db, hint_country)
            if w_code != "GL":
                country_name, country_code, continent = w_name, w_code, w_cont
                ov_state, ov_city = extract_overseas_subdivision(w_code, title, content, country_name=w_name)
                state_name, dist_name, city_name = ov_state, ov_city, ov_city
            else:
                country_name, country_code, continent = "Unknown", "GL", "Global"
                ov_state, ov_city = extract_overseas_subdivision("GL", title, content, country_name="Global")
                state_name, dist_name, city_name = ov_state, ov_city, ov_city

    scores = calculate_importance_score(
        title, content, rel_score, india_geo_score, source_credibility, published_at
    )
    c_hash = compute_content_hash(title, content)
    emb = compute_lightweight_embedding(f"{title} {content[:500]}")

    is_dup, cluster_id = detect_duplicate_and_cluster(
        db,
        title,
        canonical_url,
        c_hash,
        emb,
        scores["overall_importance"],
        exclude_raw_id=exclude_raw_id,
    )

    # Only call AI classification when NOT duplicate, content is substantial, AND deterministic score is genuinely ambiguous
    settings = get_settings()
    if (
        not is_dup
        and 0.45 <= rel_score <= 0.65
        and len(content.strip()) >= 120
        and ((settings.openai_api_key and settings.openai_enabled) or settings.gemini_api_key)
    ):
        try:
            from app.core.ai_provider import generate_json_with_ai
            ai_prompt = (
                f"Classify this {country_name} news for Real Estate relevance. "
                "Return JSON: is_real_estate (bool), category (string), importance_adjustment (-10..10).\n"
                f"TITLE: {title[:240]}\nCONTENT: {content[:1000]}"
            )
            ai_data = await generate_json_with_ai(
                ai_prompt,
                operation_type="CLASSIFICATION",
                db=db,
                content_hash=c_hash,
                article_id=exclude_raw_id,
                source_id=source_id,
                max_output_tokens=200,
                temperature=0.1,
                timeout_sec=12.0,
            )
            if isinstance(ai_data, dict):
                if isinstance(ai_data.get("is_real_estate"), bool):
                    is_re = ai_data["is_real_estate"]
                if ai_data.get("category") and ai_data["category"] in REAL_ESTATE_CATEGORY_NAMES:
                    category = ai_data["category"]
                adj = float(ai_data.get("importance_adjustment", 0.0) or 0.0)
                scores["overall_importance"] = round(min(100.0, max(0.0, scores["overall_importance"] + max(-10.0, min(10.0, adj)))), 1)
        except Exception:
            pass

    prio = calculate_india_first_priority(
        country_code,
        continent,
        state_name,
        dist_name,
        rel_score,
        scores["overall_importance"],
    )

    return IntelligenceResult(
        is_real_estate=is_re,
        real_estate_category=category,
        relevance_score=rel_score,
        verified_country=country_name,
        verified_state=state_name,
        verified_district=dist_name,
        verified_city=city_name,
        real_estate_impact=scores["real_estate_impact"],
        india_relevance=scores["india_relevance"],
        economic_impact=scores["economic_impact"],
        source_credibility=scores["source_credibility"],
        freshness=scores["freshness"],
        overall_importance=scores["overall_importance"],
        is_duplicate=is_dup,
        cluster_id=cluster_id,
        embedding=emb,
        reason=reason,
        verified_country_code=country_code,
        verified_continent=continent,
        priority_level=prio,
        verified_district_lgd_code=dist_lgd_code,
        geo_match_evidence=geo_evidence,
    )
