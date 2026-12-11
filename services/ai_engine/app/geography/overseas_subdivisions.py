"""Deterministic Overseas Country -> State/Region -> District/City Registry & Extractor.

Mirrors the India State -> District hierarchy so international real estate reporting
is consistently classified, collected, and browsable by Country -> State/Province -> District/City
with zero LLM tokens ($0.00 spend).
"""

import re
from typing import Dict, List, Optional, Tuple

# Country ISO2 -> { name, continent, defaultState, defaultCity, states: { stateName: [cities/districts] } }
OVERSEAS_GEO_HIERARCHY: Dict[str, Dict] = {
    "AE": {
        "name": "United Arab Emirates",
        "continent": "Asia",
        "defaultState": "Dubai",
        "defaultCity": "Dubai",
        "states": {
            "Dubai": ["Dubai", "Dubai Marina", "Downtown Dubai", "Business Bay", "Palm Jumeirah", "Jumeirah Village Circle", "Dubai South", "DIFC"],
            "Abu Dhabi": ["Abu Dhabi", "Yas Island", "Saadiyat Island", "Al Maryah Island", "Al Reem Island"],
            "Sharjah": ["Sharjah", "Aljada"],
            "Ras Al Khaimah": ["Ras Al Khaimah", "Al Marjan Island"],
            "Ajman": ["Ajman"],
        },
    },
    "SA": {
        "name": "Saudi Arabia",
        "continent": "Asia",
        "defaultState": "Riyadh Province",
        "defaultCity": "Riyadh",
        "states": {
            "Riyadh Province": ["Riyadh", "Diriyah"],
            "Makkah Province": ["Jeddah", "Makkah", "Mecca"],
            "Tabuk Province": ["NEOM", "Tabuk", "Red Sea"],
            "Eastern Province": ["Dammam", "Khobar", "Dhahran"],
            "Madinah Province": ["Medina", "AlUla"],
        },
    },
    "QA": {
        "name": "Qatar",
        "continent": "Asia",
        "defaultState": "Doha",
        "defaultCity": "Doha",
        "states": {
            "Doha": ["Doha", "West Bay", "The Pearl"],
            "Al Daayen": ["Lusail"],
            "Al Wakrah": ["Al Wakrah"],
        },
    },
    "BH": {
        "name": "Bahrain",
        "continent": "Asia",
        "defaultState": "Capital Governorate",
        "defaultCity": "Manama",
        "states": {
            "Capital Governorate": ["Manama", "Bahrain Bay", "Seef"],
            "Muharraq Governorate": ["Muharraq", "Diyar Al Muharraq"],
        },
    },
    "OM": {
        "name": "Oman",
        "continent": "Asia",
        "defaultState": "Muscat",
        "defaultCity": "Muscat",
        "states": {
            "Muscat": ["Muscat", "Sultan Haitham City"],
            "Dhofar": ["Salalah"],
            "Al Batinah North": ["Sohar"],
        },
    },
    "KW": {
        "name": "Kuwait",
        "continent": "Asia",
        "defaultState": "Al Asimah",
        "defaultCity": "Kuwait City",
        "states": {
            "Al Asimah": ["Kuwait City"],
            "Hawalli": ["Hawalli", "Salmiya"],
        },
    },
    "US": {
        "name": "United States",
        "continent": "North America",
        "defaultState": "New York",
        "defaultCity": "New York City",
        "states": {
            "New York": ["New York City", "Manhattan", "Brooklyn", "Queens", "Long Island", "NYC"],
            "California": ["Los Angeles", "San Francisco", "San Diego", "San Jose", "Silicon Valley", "Sacramento"],
            "Texas": ["Austin", "Dallas", "Houston", "San Antonio", "Fort Worth"],
            "Florida": ["Miami", "Orlando", "Tampa", "Jacksonville", "Palm Beach", "Fort Lauderdale"],
            "Illinois": ["Chicago"],
            "Washington": ["Seattle", "Bellevue"],
            "Massachusetts": ["Boston", "Cambridge"],
            "Georgia": ["Atlanta"],
            "Colorado": ["Denver"],
            "Arizona": ["Phoenix", "Scottsdale"],
            "Nevada": ["Las Vegas"],
            "North Carolina": ["Charlotte", "Raleigh"],
            "New Jersey": ["Jersey City", "Newark"],
            "District of Columbia": ["Washington DC", "Washington D.C."],
        },
    },
    "GB": {
        "name": "United Kingdom",
        "continent": "Europe",
        "defaultState": "England",
        "defaultCity": "London",
        "states": {
            "England": ["London", "Manchester", "Birmingham", "Leeds", "Liverpool", "Bristol", "Oxford", "Cambridge", "Newcastle", "Sheffield", "Canary Wharf"],
            "Scotland": ["Edinburgh", "Glasgow", "Aberdeen"],
            "Wales": ["Cardiff", "Swansea"],
            "Northern Ireland": ["Belfast"],
        },
    },
    "CA": {
        "name": "Canada",
        "continent": "North America",
        "defaultState": "Ontario",
        "defaultCity": "Toronto",
        "states": {
            "Ontario": ["Toronto", "Ottawa", "Mississauga", "Brampton", "Hamilton", "Waterloo"],
            "British Columbia": ["Vancouver", "Victoria", "Surrey", "Burnaby"],
            "Quebec": ["Montreal", "Quebec City"],
            "Alberta": ["Calgary", "Edmonton"],
            "Nova Scotia": ["Halifax"],
        },
    },
    "AU": {
        "name": "Australia",
        "continent": "Oceania",
        "defaultState": "New South Wales",
        "defaultCity": "Sydney",
        "states": {
            "New South Wales": ["Sydney", "Parramatta", "Newcastle", "Wollongong"],
            "Victoria": ["Melbourne", "Geelong"],
            "Queensland": ["Brisbane", "Gold Coast", "Sunshine Coast"],
            "Western Australia": ["Perth"],
            "South Australia": ["Adelaide"],
            "Australian Capital Territory": ["Canberra"],
        },
    },
    "SG": {
        "name": "Singapore",
        "continent": "Asia",
        "defaultState": "Central Region",
        "defaultCity": "Singapore City",
        "states": {
            "Central Region": ["Singapore City", "Marina Bay", "Orchard", "Sentosa", "Bukit Merah"],
            "East Region": ["Tampines", "Changi", "Bedok", "Pasir Ris"],
            "West Region": ["Jurong", "Woodlands", "Clementi"],
            "North-East Region": ["Punggol", "Sengkang"],
        },
    },
    "DE": {
        "name": "Germany",
        "continent": "Europe",
        "defaultState": "Berlin",
        "defaultCity": "Berlin",
        "states": {
            "Berlin": ["Berlin"],
            "Bavaria": ["Munich", "Nuremberg"],
            "Hesse": ["Frankfurt"],
            "Hamburg": ["Hamburg"],
            "North Rhine-Westphalia": ["Dusseldorf", "Cologne"],
            "Baden-Wurttemberg": ["Stuttgart"],
        },
    },
    "FR": {
        "name": "France",
        "continent": "Europe",
        "defaultState": "Ile-de-France",
        "defaultCity": "Paris",
        "states": {
            "Ile-de-France": ["Paris", "La Defense"],
            "Auvergne-Rhone-Alpes": ["Lyon"],
            "Provence-Alpes-Cote d'Azur": ["Marseille", "Nice"],
            "Nouvelle-Aquitaine": ["Bordeaux"],
        },
    },
    "ES": {
        "name": "Spain",
        "continent": "Europe",
        "defaultState": "Community of Madrid",
        "defaultCity": "Madrid",
        "states": {
            "Community of Madrid": ["Madrid"],
            "Catalonia": ["Barcelona"],
            "Andalusia": ["Malaga", "Marbella", "Seville"],
            "Valencian Community": ["Valencia", "Alicante"],
        },
    },
    "PT": {
        "name": "Portugal",
        "continent": "Europe",
        "defaultState": "Lisbon Region",
        "defaultCity": "Lisbon",
        "states": {
            "Lisbon Region": ["Lisbon", "Cascais"],
            "Porto Region": ["Porto"],
            "Algarve": ["Faro", "Albufeira"],
        },
    },
    "IT": {
        "name": "Italy",
        "continent": "Europe",
        "defaultState": "Lombardy",
        "defaultCity": "Milan",
        "states": {
            "Lombardy": ["Milan"],
            "Lazio": ["Rome"],
            "Tuscany": ["Florence"],
            "Piedmont": ["Turin"],
        },
    },
    "NL": {
        "name": "Netherlands",
        "continent": "Europe",
        "defaultState": "North Holland",
        "defaultCity": "Amsterdam",
        "states": {
            "North Holland": ["Amsterdam"],
            "South Holland": ["Rotterdam", "The Hague"],
            "North Brabant": ["Eindhoven"],
        },
    },
    "CH": {
        "name": "Switzerland",
        "continent": "Europe",
        "defaultState": "Zurich",
        "defaultCity": "Zurich",
        "states": {
            "Zurich": ["Zurich"],
            "Geneva": ["Geneva"],
            "Basel-Stadt": ["Basel"],
            "Bern": ["Bern"],
        },
    },
    "AT": {
        "name": "Austria",
        "continent": "Europe",
        "defaultState": "Vienna",
        "defaultCity": "Vienna",
        "states": {
            "Vienna": ["Vienna"],
            "Salzburg": ["Salzburg"],
            "Styria": ["Graz"],
        },
    },
    "IE": {
        "name": "Ireland",
        "continent": "Europe",
        "defaultState": "Leinster",
        "defaultCity": "Dublin",
        "states": {
            "Leinster": ["Dublin"],
            "Munster": ["Cork", "Limerick"],
            "Connacht": ["Galway"],
        },
    },
    "JP": {
        "name": "Japan",
        "continent": "Asia",
        "defaultState": "Tokyo Prefecture",
        "defaultCity": "Tokyo",
        "states": {
            "Tokyo Prefecture": ["Tokyo", "Shibuya", "Shinjuku", "Minato"],
            "Osaka Prefecture": ["Osaka"],
            "Kanagawa Prefecture": ["Yokohama"],
            "Aichi Prefecture": ["Nagoya"],
            "Fukuoka Prefecture": ["Fukuoka"],
        },
    },
    "KR": {
        "name": "South Korea",
        "continent": "Asia",
        "defaultState": "Seoul Capital Area",
        "defaultCity": "Seoul",
        "states": {
            "Seoul Capital Area": ["Seoul", "Gangnam", "Incheon", "Gyeonggi"],
            "Busan": ["Busan"],
        },
    },
    "CN": {
        "name": "China",
        "continent": "Asia",
        "defaultState": "Beijing Municipality",
        "defaultCity": "Beijing",
        "states": {
            "Beijing Municipality": ["Beijing"],
            "Shanghai Municipality": ["Shanghai"],
            "Guangdong": ["Shenzhen", "Guangzhou"],
            "Zhejiang": ["Hangzhou"],
            "Sichuan": ["Chengdu"],
        },
    },
    "HK": {
        "name": "Hong Kong",
        "continent": "Asia",
        "defaultState": "Hong Kong Island",
        "defaultCity": "Central",
        "states": {
            "Hong Kong Island": ["Central", "Wan Chai", "Causeway Bay"],
            "Kowloon": ["Kowloon", "Tsim Sha Tsui"],
            "New Territories": ["Sha Tin", "Tuen Mun"],
        },
    },
    "MY": {
        "name": "Malaysia",
        "continent": "Asia",
        "defaultState": "Kuala Lumpur Federal Territory",
        "defaultCity": "Kuala Lumpur",
        "states": {
            "Kuala Lumpur Federal Territory": ["Kuala Lumpur"],
            "Selangor": ["Petaling Jaya", "Shah Alam", "Subang Jaya"],
            "Johor": ["Johor Bahru", "Iskandar Puteri"],
            "Penang": ["George Town", "Penang"],
        },
    },
    "TH": {
        "name": "Thailand",
        "continent": "Asia",
        "defaultState": "Bangkok Metropolitan",
        "defaultCity": "Bangkok",
        "states": {
            "Bangkok Metropolitan": ["Bangkok"],
            "Phuket Province": ["Phuket"],
            "Chonburi": ["Pattaya"],
            "Chiang Mai": ["Chiang Mai"],
        },
    },
    "VN": {
        "name": "Vietnam",
        "continent": "Asia",
        "defaultState": "Ho Chi Minh Municipality",
        "defaultCity": "Ho Chi Minh City",
        "states": {
            "Ho Chi Minh Municipality": ["Ho Chi Minh City", "Saigon"],
            "Hanoi Municipality": ["Hanoi"],
            "Da Nang Municipality": ["Da Nang"],
        },
    },
    "ID": {
        "name": "Indonesia",
        "continent": "Asia",
        "defaultState": "Jakarta Capital Region",
        "defaultCity": "Jakarta",
        "states": {
            "Jakarta Capital Region": ["Jakarta"],
            "Bali": ["Bali", "Denpasar"],
            "East Java": ["Surabaya"],
            "East Kalimantan": ["Nusantara"],
        },
    },
    "PH": {
        "name": "Philippines",
        "continent": "Asia",
        "defaultState": "Metro Manila",
        "defaultCity": "Manila",
        "states": {
            "Metro Manila": ["Manila", "Makati", "Bonifacio Global City", "BGC", "Quezon City"],
            "Central Visayas": ["Cebu"],
        },
    },
    "NZ": {
        "name": "New Zealand",
        "continent": "Oceania",
        "defaultState": "Auckland Region",
        "defaultCity": "Auckland",
        "states": {
            "Auckland Region": ["Auckland"],
            "Wellington Region": ["Wellington"],
            "Canterbury": ["Christchurch"],
        },
    },
    "KE": {
        "name": "Kenya",
        "continent": "Africa",
        "defaultState": "Nairobi County",
        "defaultCity": "Nairobi",
        "states": {
            "Nairobi County": ["Nairobi", "Kasarani", "Westlands", "Kilimani"],
            "Mombasa County": ["Mombasa"],
            "Kiambu County": ["Kiambu"],
        },
    },
    "ZA": {
        "name": "South Africa",
        "continent": "Africa",
        "defaultState": "Gauteng",
        "defaultCity": "Johannesburg",
        "states": {
            "Gauteng": ["Johannesburg", "Pretoria", "Sandton"],
            "Western Cape": ["Cape Town"],
            "KwaZulu-Natal": ["Durban"],
        },
    },
    "NG": {
        "name": "Nigeria",
        "continent": "Africa",
        "defaultState": "Lagos State",
        "defaultCity": "Lagos",
        "states": {
            "Lagos State": ["Lagos", "Ikoyi", "Victoria Island", "Lekki"],
            "Federal Capital Territory": ["Abuja"],
        },
    },
    "EG": {
        "name": "Egypt",
        "continent": "Africa",
        "defaultState": "Cairo Governorate",
        "defaultCity": "Cairo",
        "states": {
            "Cairo Governorate": ["Cairo", "New Cairo", "New Administrative Capital"],
            "Alexandria Governorate": ["Alexandria"],
        },
    },
    "BR": {
        "name": "Brazil",
        "continent": "South America",
        "defaultState": "Sao Paulo State",
        "defaultCity": "Sao Paulo",
        "states": {
            "Sao Paulo State": ["Sao Paulo", "São Paulo", "Campinas"],
            "Rio de Janeiro State": ["Rio de Janeiro"],
            "Federal District": ["Brasilia"],
        },
    },
    "MX": {
        "name": "Mexico",
        "continent": "North America",
        "defaultState": "Mexico City",
        "defaultCity": "Mexico City",
        "states": {
            "Mexico City": ["Mexico City", "CDMX"],
            "Nuevo Leon": ["Monterrey"],
            "Jalisco": ["Guadalajara"],
            "Quintana Roo": ["Cancun", "Tulum"],
        },
    },
    "TR": {
        "name": "Turkey",
        "continent": "Europe",
        "defaultState": "Istanbul Province",
        "defaultCity": "Istanbul",
        "states": {
            "Istanbul Province": ["Istanbul"],
            "Ankara Province": ["Ankara"],
            "Antalya Province": ["Antalya"],
        },
    },
    "BD": {
        "name": "Bangladesh",
        "continent": "Asia",
        "defaultState": "Dhaka Division",
        "defaultCity": "Dhaka",
        "states": {
            "Dhaka Division": ["Dhaka", "Gulshan", "Banani"],
            "Chattogram Division": ["Chattogram", "Chittagong"],
        },
    },
    "PK": {
        "name": "Pakistan",
        "continent": "Asia",
        "defaultState": "Punjab",
        "defaultCity": "Lahore",
        "states": {
            "Punjab": ["Lahore", "Rawalpindi"],
            "Sindh": ["Karachi"],
            "Islamabad Capital Territory": ["Islamabad"],
        },
    },
    "LK": {
        "name": "Sri Lanka",
        "continent": "Asia",
        "defaultState": "Western Province",
        "defaultCity": "Colombo",
        "states": {
            "Western Province": ["Colombo", "Port City Colombo"],
            "Central Province": ["Kandy"],
        },
    },
    "NP": {
        "name": "Nepal",
        "continent": "Asia",
        "defaultState": "Bagmati Province",
        "defaultCity": "Kathmandu",
        "states": {
            "Bagmati Province": ["Kathmandu", "Lalitpur"],
            "Gandaki Province": ["Pokhara"],
        },
    },
    "AZ": {
        "name": "Azerbaijan",
        "continent": "Asia",
        "defaultState": "Baku",
        "defaultCity": "Baku",
        "states": {
            "Baku": ["Baku"],
        },
    },
}

# Flattened quick lookup table built lazily on import
_WORD_BOUNDARY_CACHE: Dict[str, List[Tuple[str, str, str]]] = {}


def _get_country_patterns(iso2: str) -> List[Tuple[str, str, str]]:
    code = (iso2 or "").upper()
    if code in _WORD_BOUNDARY_CACHE:
        return _WORD_BOUNDARY_CACHE[code]
    entry = OVERSEAS_GEO_HIERARCHY.get(code)
    if not entry:
        return []
    pairs: List[Tuple[str, str, str]] = []
    # Prioritize specific cities/districts first, then state names
    for state_name, cities in entry.get("states", {}).items():
        for city in cities:
            pairs.append((city.lower(), state_name, city))
    for state_name, cities in entry.get("states", {}).items():
        default_city = cities[0] if cities else state_name
        pairs.append((state_name.lower(), state_name, default_city))
    # Sort longest keywords first to avoid substring collisions
    pairs.sort(key=lambda item: len(item[0]), reverse=True)
    _WORD_BOUNDARY_CACHE[code] = pairs
    return pairs


# Ambiguous short/generic terms that must NOT match globally without explicit country context
_GL_AMBIGUOUS_SUBDIVISIONS = {
    "central", "victoria", "red sea", "cambridge", "newcastle", "hamilton", "oxford", "salem",
}

_FOREIGN_SUBDIVISION_TO_ISO2: Dict[str, str] = {
    "arkansas": "US", "oregon": "US", "kentucky": "US", "louisville": "US", "costa mesa": "US",
    "texas": "US", "california": "US", "florida": "US", "illinois": "US",
    "massachusetts": "US", "arizona": "US", "colorado": "US", "georgia": "US",
    "north carolina": "US", "new jersey": "US", "new york": "US", "michigan": "US",
    "ohio": "US", "pennsylvania": "US", "virginia": "US", "tennessee": "US",
    "ontario": "CA", "british columbia": "CA", "alberta": "CA", "quebec": "CA",
    "new south wales": "AU", "queensland": "AU", "western australia": "AU",
    "england": "GB", "scotland": "GB", "wales": "GB", "northern ireland": "GB",
    "dubai": "AE", "abu dhabi": "AE", "sharjah": "AE",
    "mumbai": "IN", "bengaluru": "IN", "chennai": "IN", "hyderabad": "IN",
    "maharashtra": "IN", "tamil nadu": "IN", "karnataka": "IN", "telangana": "IN",
}

_US_POSTAL_DEFAULT_CITY: Dict[str, Tuple[str, str]] = {
    "NJ": ("New Jersey", "Jersey City"),
    "NY": ("New York", "New York City"),
    "CA": ("California", "Los Angeles"),
    "TX": ("Texas", "Austin"),
    "FL": ("Florida", "Miami"),
    "WA": ("Washington", "Seattle"),
    "MA": ("Massachusetts", "Boston"),
    "IL": ("Illinois", "Chicago"),
    "GA": ("Georgia", "Atlanta"),
    "NC": ("North Carolina", "Charlotte"),
    "AZ": ("Arizona", "Phoenix"),
    "CO": ("Colorado", "Denver"),
    "NV": ("Nevada", "Las Vegas"),
}


def has_conflicting_country_signal(expected_iso2: str, title: str, content: str = "") -> bool:
    """Return True when title/lead explicitly anchors the story to a DIFFERENT country than expected_iso2."""
    exp = (expected_iso2 or "").strip().upper()
    title_l = (title or "").lower()
    lead_l = f"{title_l} {(content or '')[:400].lower()}"
    for term, actual_iso2 in _FOREIGN_SUBDIVISION_TO_ISO2.items():
        if actual_iso2 == exp:
            continue
        if re.search(rf"\b{re.escape(term)}\b", title_l):
            # Only flag if expected country itself is NOT also in the headline
            exp_name = (OVERSEAS_GEO_HIERARCHY.get(exp, {}).get("name") or "").lower()
            if not (exp_name and re.search(rf"\b{re.escape(exp_name)}\b", title_l)):
                return True
    # Catch explicit ", ST" US state postal codes like "Louisville, KY" or "Salem, OR"
    if exp != "US" and re.search(r",\s*(?:AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b", f"{title} {(content or '')[:300]}"):
        return True
    if exp != "US" and re.search(r"\b(USD|\$\s?\d+(?:\.\d+)?[MBK]?)\b", title or "") and "singapore" not in lead_l and "australia" not in lead_l and "canada" not in lead_l and "hong kong" not in lead_l and exp not in {"US", "CA", "AU", "SG", "HK", "AE", "SA", "QA", "OM", "KW", "BH"}:
        # Dollar amount in headline of non-dollar European/Asian/Indian market is a strong US cue when no local cue exists
        exp_name = (OVERSEAS_GEO_HIERARCHY.get(exp, {}).get("name") or "").lower()
        if exp_name and not re.search(rf"\b{re.escape(exp_name)}\b", lead_l):
            return True
    return False


def extract_overseas_subdivision(
    country_code: str,
    title: str,
    content: str = "",
    source_name: str = "",
    country_name: str = "",
) -> Tuple[Optional[str], Optional[str]]:
    """Return (state_or_region, city_or_district) for any non-India country article.

    Checks headline (`title`) FIRST so incidental body/source mentions never override
    the primary city/region named in the headline.
    """
    cc = (country_code or "").strip().upper()
    if not cc or cc == "IN":
        return None, None

    title_l = (title or "").lower()
    title_body_l = f"{title_l} {(content or '').lower()}"
    combined = f"{title_body_l} {(source_name or '').lower()}"

    if cc == "GL":
        for scope in (title_l, combined):
            for iso2 in OVERSEAS_GEO_HIERARCHY:
                for kw, st_name, c_name in _get_country_patterns(iso2):
                    if len(kw) >= 4 and kw not in _GL_AMBIGUOUS_SUBDIVISIONS and re.search(rf"\b{re.escape(kw)}\b", scope):
                        clean_city = "New York City" if c_name == "NYC" else c_name
                        return st_name, clean_city
        return None, None

    entry = OVERSEAS_GEO_HIERARCHY.get(cc)
    if entry:
        patterns = _get_country_patterns(cc)
        for idx, scope in enumerate((title_l, title_body_l, combined)):
            for kw, state_name, city_name in patterns:
                if kw == "central" and cc == "HK" and "hong kong" not in scope and "central district" not in scope:
                    continue
                if re.search(rf"\b{re.escape(kw)}\b", scope):
                    clean_city = "New York City" if city_name == "NYC" else city_name
                    return state_name, clean_city
            if idx == 0 and cc == "US":
                # Check uppercase US state abbreviations in headline (e.g. "Recent NJ commercial real estate")
                for abbr, (st_name, def_city) in _US_POSTAL_DEFAULT_CITY.items():
                    if re.search(rf"\b{abbr}\b", title or ""):
                        return st_name, def_city
        # Fall back cleanly to the country's primary capital/hub region
        return entry["defaultState"], entry["defaultCity"]

    # Country exists in GeoCountry (e.g. smaller island/nation not explicitly enumerated above)
    clean_c = (country_name or cc).split(",")[0].strip()
    return f"{clean_c} National", clean_c


def get_overseas_polling_targets() -> List[Tuple[str, str, str, str, str]]:
    """Return flattened (iso2, country_name, continent, state_name, city_name) targets for rotating ingestion."""
    targets: List[Tuple[str, str, str, str, str]] = []
    for iso2, info in OVERSEAS_GEO_HIERARCHY.items():
        cname = info["name"]
        cont = info["continent"]
        for state_name, cities in info.get("states", {}).items():
            primary_city = cities[0] if cities else state_name
            targets.append((iso2, cname, cont, state_name, primary_city))
    return targets
