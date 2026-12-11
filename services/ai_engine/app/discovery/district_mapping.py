"""District-to-Source Mapping, Diversity Scoring, and Truthful Coverage Status Engine."""

import json
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple
from sqlalchemy.orm import Session

from app.db.models import DistrictSourceMapping, GeoDistrict, GeoState, NewsSource, SourceHealth

VALID_COVERAGE_STATUSES = {
    "NOT_MAPPED",
    "MAPPED",
    "SOURCE_CONFIGURED",
    "SOURCE_TESTED",
    "SOURCE_RESPONDING",
    "PENDING",
    "QUEUED",
    "SCANNING",
    "NEWS_FOUND",
    "NO_NEWS_FOUND",
    "SOURCE_BLOCKED",
    "SOURCE_FAILED",
    "SOURCE_FAILURE",
    "NEEDS_SOURCE",
    "PARTIALLY_COVERED",
    "COVERAGE_VERIFIED",
    "COVERED",
}

# City/district-focused RSS feeds mapped to their primary district/metro names
CITY_SOURCE_KEYWORDS: Dict[str, List[str]] = {
    "The Hindu Chennai": ["chennai", "thiruvallur", "kancheepuram", "chengalpattu"],
    "TOI Chennai": ["chennai", "thiruvallur", "kancheepuram", "chengalpattu"],
    "IE Chennai": ["chennai", "thiruvallur", "kancheepuram", "chengalpattu"],
    "The Hindu Coimbatore": ["coimbatore", "tiruppur", "erode", "nilgiris"],
    "TOI Coimbatore": ["coimbatore", "pollachi", "mettupalayam", "tiruppur"],
    "The Hindu Madurai": ["madurai", "theni", "dindigul", "sivaganga", "virudhunagar"],
    "The Hindu Bengaluru": ["bengaluru urban", "bengaluru rural", "ramanagara"],
    "TOI Bengaluru": ["bengaluru urban", "bengaluru rural", "ramanagara"],
    "IE Bangalore": ["bengaluru urban", "bengaluru rural", "ramanagara"],
    "HT Bengaluru": ["bengaluru urban", "bengaluru rural", "ramanagara"],
    "The Hindu Mangaluru": ["dakshina kannada", "udupi", "mangaluru"],
    "The Hindu Kochi": ["ernakulam", "thrissur", "kochi"],
    "TOI Kochi": ["ernakulam", "thrissur", "kochi"],
    "The Hindu Thiruvananthapuram": ["thiruvananthapuram", "kollam"],
    "The Hindu Mumbai": ["mumbai", "mumbai suburban", "thane", "palghar", "raigad"],
    "TOI Mumbai": ["mumbai", "mumbai suburban", "thane", "palghar", "raigad"],
    "IE Mumbai": ["mumbai", "mumbai suburban", "thane", "palghar", "raigad"],
    "HT Mumbai": ["mumbai", "mumbai suburban", "thane", "palghar", "raigad"],
    "TOI Pune": ["pune", "pimpri"],
    "IE Pune": ["pune", "pimpri"],
    "The Hindu Delhi": ["new delhi", "central delhi", "south delhi", "north delhi", "east delhi", "west delhi", "north west delhi", "south west delhi", "south east delhi", "north east delhi", "shahdara", "outer north", "old delhi", "central north"],
    "TOI Delhi": ["new delhi", "central delhi", "south delhi", "north delhi", "east delhi", "west delhi", "north west delhi", "south west delhi", "south east delhi", "north east delhi", "shahdara", "outer north", "old delhi", "central north"],
    "IE Delhi": ["new delhi", "central delhi", "south delhi", "north delhi", "east delhi", "west delhi", "north west delhi", "south west delhi", "south east delhi", "north east delhi", "shahdara", "outer north", "old delhi", "central north"],
    "HT Delhi": ["new delhi", "central delhi", "south delhi", "north delhi", "east delhi", "west delhi", "north west delhi", "south west delhi", "south east delhi", "north east delhi", "shahdara", "outer north", "old delhi", "central north"],
    "TOI Lucknow": ["lucknow", "barabanki", "unnao"],
    "IE Lucknow": ["lucknow", "barabanki", "unnao"],
    "HT Lucknow": ["lucknow", "barabanki", "unnao"],
    "The Hindu Kolkata": ["kolkata", "howrah", "north 24 parganas", "south 24 parganas", "hooghly"],
    "TOI Kolkata": ["kolkata", "howrah", "north 24 parganas", "south 24 parganas", "hooghly"],
    "IE Kolkata": ["kolkata", "howrah", "north 24 parganas", "south 24 parganas", "hooghly"],
    "TOI Guwahati": ["kamrup metropolitan", "kamrup", "guwahati"],
    "TOI Ahmedabad": ["ahmedabad", "gandhinagar"],
    "IE Ahmedabad": ["ahmedabad", "gandhinagar"],
    "TOI Surat": ["surat", "navsari"],
    "TOI Vadodara": ["vadodara", "baroda"],
    "TOI Rajkot": ["rajkot"],
    "TOI Jaipur": ["jaipur"],
    "IE Jaipur": ["jaipur"],
    "TOI Bhopal": ["bhopal"],
    "HT Bhopal": ["bhopal"],
    "TOI Patna": ["patna"],
    "TOI Chandigarh": ["chandigarh", "sahibzada ajit singh nagar", "panchkula"],
    "IE Chandigarh": ["chandigarh", "sahibzada ajit singh nagar", "panchkula"],
    "HT Chandigarh": ["chandigarh", "sahibzada ajit singh nagar", "panchkula"],
    "TOI Gurgaon": ["gurugram", "gurgaon", "faridabad"],
    "HT Gurugram": ["gurugram", "gurgaon", "faridabad"],
    "TOI Noida": ["gautam buddha nagar", "noida", "ghaziabad"],
    "HT Noida": ["gautam buddha nagar", "noida", "ghaziabad"],
    "TOI Bhubaneswar": ["khordha", "bhubaneswar", "cuttack"],
    "TOI Ranchi": ["ranchi"],
    "TOI Goa": ["north goa", "south goa", "panaji", "kushavati"],
    "TOI Hyderabad": ["hyderabad", "rangareddy", "medchal malkajgiri"],
    "The Hindu Hyderabad": ["hyderabad", "rangareddy", "medchal malkajgiri"],
    "The Hindu Vijayawada": ["ntr", "krishna", "vijayawada", "guntur", "markapuram"],
    "The Hindu Visakhapatnam": ["visakhapatnam", "vizag", "anakapalli", "polavaram"],
    "HT Pune": ["pune", "pimpri"],
    "The Hindu Puducherry": ["puducherry", "karaikal", "mahe", "yanam"],
    "IE Ludhiana": ["ludhiana"],
    "IE Amritsar": ["amritsar"],
    "IE Jalandhar": ["jalandhar"],
    "Greater Kashmir": ["srinagar", "baramulla", "anantnag", "budgam"],
    "Rising Kashmir": ["srinagar", "pulwama", "ganderbal"],
    "Ladakh Times": ["leh", "kargil", "ladakh"],
    "State Times JK & Ladakh": ["leh", "kargil", "jammu", "srinagar"],
    "Amar Ujala Uttarakhand": ["dehradun", "haridwar", "nainital", "udham singh nagar", "haldwani"],
    "DeshGujarat": ["ahmedabad", "surat", "vadodara", "rajkot", "daman", "silvassa", "dadra"],
    "Garhwal Post": ["dehradun", "pauri garhwal", "tehri garhwal"],
    "HT Dehradun": ["dehradun", "haridwar"],
    "Shillong Times": ["east khasi hills", "shillong"],
    "Morung Express": ["dimapur", "kohima"],
    "Andaman Sheekha": ["south andaman", "port blair"],
}

NE_STATE_CODES = {"IN-AR", "IN-AS", "IN-MN", "IN-ML", "IN-MZ", "IN-NL", "IN-SK", "IN-TR"}

# Verified regional coverage where an adjacent UT relies cleanly on regional/state feeds
REGIONAL_CROSS_STATE_MAP: Dict[str, set] = {
    "DeshGujarat": {"IN-GJ", "IN-DN", "IN-38"},
    "TOI Surat": {"IN-GJ", "IN-DN", "IN-38"},
    "The Hindu Kerala": {"IN-KL", "IN-LD"},
    "Greater Kashmir": {"IN-JK", "IN-LA"},
}


def _district_matches_city_source(dist: GeoDistrict, source_name: str) -> bool:
    kws = CITY_SOURCE_KEYWORDS.get(source_name)
    if not kws:
        return False
    haystack = dist.name.lower()
    try:
        aliases = json.loads(dist.aliases or "[]")
        cities = json.loads(dist.majorCities or "[]")
        haystack += " " + " ".join(str(x).lower() for x in (aliases + cities))
    except Exception:
        pass
    return any(kw in haystack for kw in kws)


def compute_district_coverage(db: Session, dist: GeoDistrict) -> Tuple[int, float, str]:
    """Compute sourceDiversityScore, coverageConfidence, and truthful scanStatus for a district."""
    mappings = (
        db.query(DistrictSourceMapping)
        .join(NewsSource, DistrictSourceMapping.sourceId == NewsSource.id)
        .filter(
            DistrictSourceMapping.districtId == dist.id,
            DistrictSourceMapping.isVerified == True,  # noqa: E712
            NewsSource.isEnabled == True,  # noqa: E712
        )
        .all()
    )
    if not mappings:
        return 0, 0.0, "NEEDS_SOURCE"

    scopes = {m.scope for m in mappings}
    has_state_or_local = bool(scopes & {"STATE", "REGIONAL", "DISTRICT"})
    matched_mappings = [m for m in mappings if m.matchCount > 0]
    fetched_mappings = [m for m in mappings if m.lastFetchedAt is not None]

    # Diversity score counts distinct verified sources weighted by scope
    diversity = len(mappings)
    confidence = min(1.0, round(0.25 * len(scopes) + 0.08 * min(len(mappings), 5) + (0.25 if matched_mappings else 0.0), 2))

    # Preserve active NEWS_FOUND / COVERED / NO_NEWS_FOUND / SOURCE_FAILURE when earned
    if dist.scanStatus == "SOURCE_FAILURE" and dist.consecutiveFailures > 0 and fetched_mappings:
        return diversity, confidence, "SOURCE_FAILURE"

    from datetime import timedelta
    fresh_cutoff = datetime.now(timezone.utc) - timedelta(days=7)
    has_fresh_fetch = any(
        (m.lastFetchedAt.replace(tzinfo=timezone.utc) if m.lastFetchedAt.tzinfo is None else m.lastFetchedAt) >= fresh_cutoff
        for m in fetched_mappings
    )

    if matched_mappings or dist.scanStatus in ("NEWS_FOUND", "COVERED"):
        if diversity >= 2 and has_state_or_local and has_fresh_fetch and (matched_mappings or dist.lastSuccessAt):
            return diversity, max(confidence, 0.85), "COVERED"
        return diversity, max(confidence, 0.65), "NEWS_FOUND"

    if dist.scanStatus == "NO_NEWS_FOUND" and fetched_mappings:
        return diversity, confidence, "NO_NEWS_FOUND"

    if has_state_or_local:
        return diversity, confidence, "PARTIALLY_COVERED"

    # National-only mapping without verified state/local source or district match yet
    return diversity, min(confidence, 0.40), "PARTIALLY_COVERED"


def migrate_district_statuses(db: Session) -> Dict[str, int]:
    """Safely migrate legacy SOURCE_FAILURE districts with no verified mappings to NEEDS_SOURCE."""
    migrated = 0
    districts = db.query(GeoDistrict).filter(GeoDistrict.isActive == True).all()  # noqa: E712
    for d in districts:
        if d.scanStatus in ("SOURCE_FAILURE", "SOURCE_UNAVAILABLE", "FAILED"):
            has_map = (
                db.query(DistrictSourceMapping)
                .filter(DistrictSourceMapping.districtId == d.id, DistrictSourceMapping.isVerified == True)  # noqa: E712
                .count()
            )
            if has_map == 0:
                d.scanStatus = "NEEDS_SOURCE"
                migrated += 1
    db.commit()
    return {"migratedToNeedsSource": migrated}


def sync_district_source_mappings(db: Session) -> Dict[str, int]:
    """Populate & refresh DistrictSourceMapping for all active LGD districts from verified sources."""
    now = datetime.now(timezone.utc)
    sources = (
        db.query(NewsSource)
        .outerjoin(SourceHealth, SourceHealth.sourceId == NewsSource.id)
        .filter(NewsSource.isEnabled == True)  # noqa: E712
        .all()
    )
    states_by_id = {s.id: s for s in db.query(GeoState).filter(GeoState.isActive == True).all()}  # noqa: E712
    districts = db.query(GeoDistrict).filter(GeoDistrict.isActive == True).all()  # noqa: E712

    existing_pairs = {
        (m.districtId, m.sourceId): m
        for m in db.query(DistrictSourceMapping).all()
    }

    created = 0
    updated = 0

    for dist in districts:
        st = states_by_id.get(dist.stateId)
        if not st:
            continue
        for src in sources:
            is_healthy = (src.health is None) or (src.health.status in ("HEALTHY", "UNKNOWN"))
            scope: Optional[str] = None
            conf = 0.70

            if src.stateCode and (src.stateCode == st.stateCode or (src.stateCode == "IN-NE" and st.stateCode in NE_STATE_CODES)):
                if src.name in CITY_SOURCE_KEYWORDS:
                    if _district_matches_city_source(dist, src.name):
                        scope = "DISTRICT"
                        conf = 0.90
                    else:
                        scope = "REGIONAL"
                        conf = 0.65
                elif src.stateCode == "IN-NE":
                    scope = "REGIONAL"
                    conf = 0.70
                else:
                    scope = "STATE"
                    conf = 0.80
            elif src.name in REGIONAL_CROSS_STATE_MAP and st.stateCode in REGIONAL_CROSS_STATE_MAP[src.name]:
                scope = "REGIONAL"
                conf = 0.72
            elif not src.stateCode:
                # National RSS or GDELT: mapped as NATIONAL (contributes only via geo-matched articles)
                scope = "NATIONAL"
                conf = 0.55 if src.sourceType == "RSS" else 0.50

            if not scope:
                continue

            pair = (dist.id, src.id)
            if pair in existing_pairs:
                m = existing_pairs[pair]
                m.scope = scope
                m.isVerified = is_healthy
                m.confidence = conf
                if src.lastPolledAt and (not m.lastFetchedAt or src.lastPolledAt > m.lastFetchedAt):
                    m.lastFetchedAt = src.lastPolledAt
                updated += 1
            else:
                m = DistrictSourceMapping(
                    districtId=dist.id,
                    sourceId=src.id,
                    scope=scope,
                    supportedLanguages=json.dumps([src.language]),
                    isVerified=is_healthy,
                    verifiedAt=now,
                    lastFetchedAt=src.lastPolledAt,
                    confidence=conf,
                )
                db.add(m)
                existing_pairs[pair] = m
                created += 1

    db.flush()

    # Recompute diversity & status for all active districts
    status_counts: Dict[str, int] = {}
    for dist in districts:
        div, conf, status = compute_district_coverage(db, dist)
        dist.sourceDiversityScore = div
        dist.coverageConfidence = conf
        dist.scanStatus = status
        status_counts[status] = status_counts.get(status, 0) + 1

    db.commit()
    return {
        "mappingsCreated": created,
        "mappingsUpdated": updated,
        "activeDistricts": len(districts),
        **status_counts,
    }
