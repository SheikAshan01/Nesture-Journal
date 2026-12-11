"""Dynamic multilingual Real Estate query builder for all Indian districts & languages."""

import json
from typing import Dict, List
from app.db.models import GeoDistrict, GeoState

ENGLISH_QUERY_TEMPLATES = [
    ("re_news", "{district} real estate news"),
    ("prop_dev", "{district} property development"),
    ("housing", "{district} housing projects"),
    ("construction", "{district} construction news"),
    ("commercial", "{district} commercial property"),
    ("rera", "{district} RERA updates"),
]

LOCAL_LANGUAGE_KEYWORDS: Dict[str, List[tuple[str, str]]] = {
    "ta": [
        ("ta_re", "{local_district} ரியல் எஸ்டேட் செய்திகள்"),
        ("ta_housing", "{local_district} வீட்டு திட்டங்கள்"),
        ("ta_const", "{local_district} கட்டுமான செய்திகள்"),
    ],
    "hi": [
        ("hi_re", "{local_district} रियल एस्टेट समाचार"),
        ("hi_housing", "{local_district} आवास परियोजनाएं"),
        ("hi_rera", "{local_district} रेरा अपडेट"),
    ],
    "te": [
        ("te_re", "{local_district} రియల్ ఎస్టేట్ వార్తలు"),
        ("te_housing", "{local_district} గృహ నిర్మాణ ప్రాజెక్టులు"),
    ],
    "kn": [
        ("kn_re", "{local_district} ರಿಯಲ್ ಎಸ್ಟೇಟ್ ಸುದ್ದಿ"),
        ("kn_housing", "{local_district} ವಸತಿ ಯೋಜನೆಗಳು"),
    ],
    "ml": [
        ("ml_re", "{local_district} റിയൽ എസ്റ്റേറ്റ് വാർത്തകൾ"),
        ("ml_housing", "{local_district} ഭവന പദ്ധതികൾ"),
    ],
    "mr": [
        ("mr_re", "{local_district} रिअल इस्टेट बातम्या"),
        ("mr_rera", "{local_district} महारेरा अपडेट"),
    ],
    "bn": [
        ("bn_re", "{local_district} রিয়েল এস্টেট খবর"),
        ("bn_housing", "{local_district} আবাসন প্রকল্প"),
    ],
    "gu": [
        ("gu_re", "{local_district} રિયલ એસ્ટેટ સમાચાર"),
    ],
    "pa": [
        ("pa_re", "{local_district} ਰੀਅਲ ਅਸਟੇਟ ਖ਼ਬਰਾਂ"),
    ],
    "or": [
        ("or_re", "{local_district} ରିଅଲ୍ ଇଷ୍ଟେଟ୍ ଖବର"),
    ],
    "ur": [
        ("ur_re", "{local_district} رئیل اسٹیٹ خبریں"),
    ],
    "as": [
        ("as_re", "{local_district} ৰিয়েল ইষ্টেট বাতৰি"),
    ],
}


def build_district_queries(
    district: GeoDistrict,
    state: GeoState,
    max_queries: int = 8,
) -> List[Dict[str, str]]:
    """Generate deduplicated, batched multilingual queries for an Indian district."""
    queries: List[Dict[str, str]] = []
    seen = set()

    # English queries using district name
    for tpl_key, tpl in ENGLISH_QUERY_TEMPLATES:
        q = tpl.format(district=district.name)
        if q.lower() not in seen:
            seen.add(q.lower())
            queries.append({"language": "en", "templateKey": tpl_key, "queryText": q})

    # Also add primary alias / major city query if distinct
    try:
        aliases = json.loads(district.aliases or "[]")
        if aliases and aliases[0] != district.name:
            q = f"{aliases[0]} real estate news"
            if q.lower() not in seen:
                seen.add(q.lower())
                queries.append({"language": "en", "templateKey": "alias_re", "queryText": q})
    except Exception:
        pass

    # Local-language queries
    try:
        local_names: Dict[str, str] = json.loads(district.localNames or "{}")
        primary_langs: List[str] = json.loads(state.primaryLanguages or '["en"]')
    except Exception:
        local_names = {}
        primary_langs = ["en"]

    for lang in primary_langs:
        if lang == "en":
            continue
        local_dist = local_names.get(lang) or district.name
        for tpl_key, tpl in LOCAL_LANGUAGE_KEYWORDS.get(lang, []):
            q = tpl.format(local_district=local_dist)
            if q.lower() not in seen:
                seen.add(q.lower())
                queries.append({"language": lang, "templateKey": tpl_key, "queryText": q})

    return queries[:max_queries]
