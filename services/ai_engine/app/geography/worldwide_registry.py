"""Worldwide Country Registry for Real Estate News Intelligence.

Seeds GeoCountry records for major global real estate markets across
Asia-Pacific, Middle East, Europe, North America, South America, and Africa.
"""

import json
from datetime import datetime, timezone
from typing import Any, Dict, List
from sqlalchemy.orm import Session

from app.db.models import GeoCountry


WORLDWIDE_COUNTRIES: List[Dict[str, Any]] = [
    # ASIA-PACIFIC & MIDDLE EAST
    {
        "name": "India",
        "iso2": "IN",
        "iso3": "IND",
        "continent": "Asia",
        "region": "South Asia",
        "currencyCode": "INR",
        "timeZone": "Asia/Kolkata",
        "isPrimary": True,
        "aliases": ["Bharat", "Hindustan", "Republic of India"],
        "localNames": {"hi": "भारत"},
        "primaryLanguages": ["en", "hi"],
    },
    {
        "name": "United Arab Emirates",
        "iso2": "AE",
        "iso3": "ARE",
        "continent": "Asia",
        "region": "Middle East",
        "currencyCode": "AED",
        "timeZone": "Asia/Dubai",
        "isPrimary": False,
        "aliases": ["UAE", "Emirates", "Dubai", "Abu Dhabi"],
        "localNames": {"ar": "الإمارات العربية المتحدة"},
        "primaryLanguages": ["ar", "en"],
    },
    {
        "name": "Saudi Arabia",
        "iso2": "SA",
        "iso3": "SAU",
        "continent": "Asia",
        "region": "Middle East",
        "currencyCode": "SAR",
        "timeZone": "Asia/Riyadh",
        "isPrimary": False,
        "aliases": ["KSA", "Kingdom of Saudi Arabia", "Riyadh", "NEOM"],
        "localNames": {"ar": "المملكة العربية السعودية"},
        "primaryLanguages": ["ar", "en"],
    },
    {
        "name": "Singapore",
        "iso2": "SG",
        "iso3": "SGP",
        "continent": "Asia",
        "region": "Southeast Asia",
        "currencyCode": "SGD",
        "timeZone": "Asia/Singapore",
        "isPrimary": False,
        "aliases": ["Republic of Singapore", "SG"],
        "localNames": {"zh": "新加坡", "ms": "Singapura", "ta": "சிங்கப்பூர்"},
        "primaryLanguages": ["en", "zh", "ms", "ta"],
    },
    {
        "name": "Japan",
        "iso2": "JP",
        "iso3": "JPN",
        "continent": "Asia",
        "region": "East Asia",
        "currencyCode": "JPY",
        "timeZone": "Asia/Tokyo",
        "isPrimary": False,
        "aliases": ["Nippon", "Nihon", "Tokyo"],
        "localNames": {"ja": "日本"},
        "primaryLanguages": ["ja", "en"],
    },
    {
        "name": "China",
        "iso2": "CN",
        "iso3": "CHN",
        "continent": "Asia",
        "region": "East Asia",
        "currencyCode": "CNY",
        "timeZone": "Asia/Shanghai",
        "isPrimary": False,
        "aliases": ["PRC", "People's Republic of China", "Mainland China"],
        "localNames": {"zh": "中国"},
        "primaryLanguages": ["zh", "en"],
    },
    {
        "name": "South Korea",
        "iso2": "KR",
        "iso3": "KOR",
        "continent": "Asia",
        "region": "East Asia",
        "currencyCode": "KRW",
        "timeZone": "Asia/Seoul",
        "isPrimary": False,
        "aliases": ["Republic of Korea", "Korea", "ROK", "Seoul"],
        "localNames": {"ko": "대한민국"},
        "primaryLanguages": ["ko", "en"],
    },
    {
        "name": "Thailand",
        "iso2": "TH",
        "iso3": "THA",
        "continent": "Asia",
        "region": "Southeast Asia",
        "currencyCode": "THB",
        "timeZone": "Asia/Bangkok",
        "isPrimary": False,
        "aliases": ["Kingdom of Thailand", "Bangkok"],
        "localNames": {"th": "ประเทศไทย"},
        "primaryLanguages": ["th", "en"],
    },
    {
        "name": "Malaysia",
        "iso2": "MY",
        "iso3": "MYS",
        "continent": "Asia",
        "region": "Southeast Asia",
        "currencyCode": "MYR",
        "timeZone": "Asia/Kuala_Lumpur",
        "isPrimary": False,
        "aliases": ["Kuala Lumpur"],
        "localNames": {"ms": "Malaysia"},
        "primaryLanguages": ["ms", "en"],
    },
    {
        "name": "Indonesia",
        "iso2": "ID",
        "iso3": "IDN",
        "continent": "Asia",
        "region": "Southeast Asia",
        "currencyCode": "IDR",
        "timeZone": "Asia/Jakarta",
        "isPrimary": False,
        "aliases": ["Republic of Indonesia", "Jakarta"],
        "localNames": {"id": "Indonesia"},
        "primaryLanguages": ["id", "en"],
    },
    {
        "name": "Vietnam",
        "iso2": "VN",
        "iso3": "VNM",
        "continent": "Asia",
        "region": "Southeast Asia",
        "currencyCode": "VND",
        "timeZone": "Asia/Ho_Chi_Minh",
        "isPrimary": False,
        "aliases": ["Viet Nam", "Ho Chi Minh City", "Hanoi"],
        "localNames": {"vi": "Việt Nam"},
        "primaryLanguages": ["vi", "en"],
    },
    {
        "name": "Philippines",
        "iso2": "PH",
        "iso3": "PHL",
        "continent": "Asia",
        "region": "Southeast Asia",
        "currencyCode": "PHP",
        "timeZone": "Asia/Manila",
        "isPrimary": False,
        "aliases": ["Republic of the Philippines", "Manila"],
        "localNames": {"tl": "Pilipinas"},
        "primaryLanguages": ["en", "tl"],
    },
    {
        "name": "Hong Kong",
        "iso2": "HK",
        "iso3": "HKG",
        "continent": "Asia",
        "region": "East Asia",
        "currencyCode": "HKD",
        "timeZone": "Asia/Hong_Kong",
        "isPrimary": False,
        "aliases": ["Hong Kong SAR", "HKSAR"],
        "localNames": {"zh": "香港"},
        "primaryLanguages": ["zh", "en"],
    },
    {
        "name": "Australia",
        "iso2": "AU",
        "iso3": "AUS",
        "continent": "Oceania",
        "region": "Oceania",
        "currencyCode": "AUD",
        "timeZone": "Australia/Sydney",
        "isPrimary": False,
        "aliases": ["Commonwealth of Australia", "Sydney", "Melbourne"],
        "localNames": {"en": "Australia"},
        "primaryLanguages": ["en"],
    },
    {
        "name": "New Zealand",
        "iso2": "NZ",
        "iso3": "NZL",
        "continent": "Oceania",
        "region": "Oceania",
        "currencyCode": "NZD",
        "timeZone": "Pacific/Auckland",
        "isPrimary": False,
        "aliases": ["Aotearoa", "Auckland"],
        "localNames": {"mi": "Aotearoa"},
        "primaryLanguages": ["en"],
    },
    {
        "name": "Qatar",
        "iso2": "QA",
        "iso3": "QAT",
        "continent": "Asia",
        "region": "Middle East",
        "currencyCode": "QAR",
        "timeZone": "Asia/Qatar",
        "isPrimary": False,
        "aliases": ["State of Qatar", "Doha"],
        "localNames": {"ar": "قطر"},
        "primaryLanguages": ["ar", "en"],
    },
    {
        "name": "Bahrain",
        "iso2": "BH",
        "iso3": "BHR",
        "continent": "Asia",
        "region": "Middle East",
        "currencyCode": "BHD",
        "timeZone": "Asia/Bahrain",
        "isPrimary": False,
        "aliases": ["Kingdom of Bahrain", "Manama"],
        "localNames": {"ar": "البحرين"},
        "primaryLanguages": ["ar", "en"],
    },
    {
        "name": "Oman",
        "iso2": "OM",
        "iso3": "OMN",
        "continent": "Asia",
        "region": "Middle East",
        "currencyCode": "OMR",
        "timeZone": "Asia/Muscat",
        "isPrimary": False,
        "aliases": ["Sultanate of Oman", "Muscat"],
        "localNames": {"ar": "عمان"},
        "primaryLanguages": ["ar", "en"],
    },
    {
        "name": "Kuwait",
        "iso2": "KW",
        "iso3": "KWT",
        "continent": "Asia",
        "region": "Middle East",
        "currencyCode": "KWD",
        "timeZone": "Asia/Kuwait",
        "isPrimary": False,
        "aliases": ["State of Kuwait", "Kuwait City"],
        "localNames": {"ar": "الكويت"},
        "primaryLanguages": ["ar", "en"],
    },
    {
        "name": "Pakistan",
        "iso2": "PK",
        "iso3": "PAK",
        "continent": "Asia",
        "region": "South Asia",
        "currencyCode": "PKR",
        "timeZone": "Asia/Karachi",
        "isPrimary": False,
        "aliases": ["Islamic Republic of Pakistan", "Karachi", "Lahore", "Islamabad"],
        "localNames": {"ur": "پاکستان"},
        "primaryLanguages": ["ur", "en"],
    },
    {
        "name": "Bangladesh",
        "iso2": "BD",
        "iso3": "BGD",
        "continent": "Asia",
        "region": "South Asia",
        "currencyCode": "BDT",
        "timeZone": "Asia/Dhaka",
        "isPrimary": False,
        "aliases": ["People's Republic of Bangladesh", "Dhaka"],
        "localNames": {"bn": "বাংলাদেশ"},
        "primaryLanguages": ["bn", "en"],
    },
    {
        "name": "Sri Lanka",
        "iso2": "LK",
        "iso3": "LKA",
        "continent": "Asia",
        "region": "South Asia",
        "currencyCode": "LKR",
        "timeZone": "Asia/Colombo",
        "isPrimary": False,
        "aliases": ["Colombo"],
        "localNames": {"si": "ශ්‍රී ලංකාව", "ta": "இலங்கை"},
        "primaryLanguages": ["si", "ta", "en"],
    },
    {
        "name": "Nepal",
        "iso2": "NP",
        "iso3": "NPL",
        "continent": "Asia",
        "region": "South Asia",
        "currencyCode": "NPR",
        "timeZone": "Asia/Kathmandu",
        "isPrimary": False,
        "aliases": ["Kathmandu"],
        "localNames": {"ne": "नेपाल"},
        "primaryLanguages": ["ne", "en"],
    },
    # EUROPE
    {
        "name": "United Kingdom",
        "iso2": "GB",
        "iso3": "GBR",
        "continent": "Europe",
        "region": "Western Europe",
        "currencyCode": "GBP",
        "timeZone": "Europe/London",
        "isPrimary": False,
        "aliases": ["UK", "Great Britain", "Britain", "England", "London"],
        "localNames": {"en": "United Kingdom"},
        "primaryLanguages": ["en"],
    },
    {
        "name": "Germany",
        "iso2": "DE",
        "iso3": "DEU",
        "continent": "Europe",
        "region": "Western Europe",
        "currencyCode": "EUR",
        "timeZone": "Europe/Berlin",
        "isPrimary": False,
        "aliases": ["Deutschland", "Federal Republic of Germany", "Berlin", "Frankfurt"],
        "localNames": {"de": "Deutschland"},
        "primaryLanguages": ["de", "en"],
    },
    {
        "name": "France",
        "iso2": "FR",
        "iso3": "FRA",
        "continent": "Europe",
        "region": "Western Europe",
        "currencyCode": "EUR",
        "timeZone": "Europe/Paris",
        "isPrimary": False,
        "aliases": ["French Republic", "Paris"],
        "localNames": {"fr": "France"},
        "primaryLanguages": ["fr", "en"],
    },
    {
        "name": "Spain",
        "iso2": "ES",
        "iso3": "ESP",
        "continent": "Europe",
        "region": "Southern Europe",
        "currencyCode": "EUR",
        "timeZone": "Europe/Madrid",
        "isPrimary": False,
        "aliases": ["Kingdom of Spain", "Madrid", "Barcelona"],
        "localNames": {"es": "España"},
        "primaryLanguages": ["es", "en"],
    },
    {
        "name": "Italy",
        "iso2": "IT",
        "iso3": "ITA",
        "continent": "Europe",
        "region": "Southern Europe",
        "currencyCode": "EUR",
        "timeZone": "Europe/Rome",
        "isPrimary": False,
        "aliases": ["Italian Republic", "Milan", "Rome"],
        "localNames": {"it": "Italia"},
        "primaryLanguages": ["it", "en"],
    },
    {
        "name": "Netherlands",
        "iso2": "NL",
        "iso3": "NLD",
        "continent": "Europe",
        "region": "Western Europe",
        "currencyCode": "EUR",
        "timeZone": "Europe/Amsterdam",
        "isPrimary": False,
        "aliases": ["Holland", "The Netherlands", "Amsterdam"],
        "localNames": {"nl": "Nederland"},
        "primaryLanguages": ["nl", "en"],
    },
    {
        "name": "Switzerland",
        "iso2": "CH",
        "iso3": "CHE",
        "continent": "Europe",
        "region": "Western Europe",
        "currencyCode": "CHF",
        "timeZone": "Europe/Zurich",
        "isPrimary": False,
        "aliases": ["Swiss Confederation", "Zurich", "Geneva"],
        "localNames": {"de": "Schweiz", "fr": "Suisse", "it": "Svizzera"},
        "primaryLanguages": ["de", "fr", "it", "en"],
    },
    {
        "name": "Ireland",
        "iso2": "IE",
        "iso3": "IRL",
        "continent": "Europe",
        "region": "Western Europe",
        "currencyCode": "EUR",
        "timeZone": "Europe/Dublin",
        "isPrimary": False,
        "aliases": ["Republic of Ireland", "Dublin"],
        "localNames": {"ga": "Éire"},
        "primaryLanguages": ["en", "ga"],
    },
    {
        "name": "Portugal",
        "iso2": "PT",
        "iso3": "PRT",
        "continent": "Europe",
        "region": "Southern Europe",
        "currencyCode": "EUR",
        "timeZone": "Europe/Lisbon",
        "isPrimary": False,
        "aliases": ["Portuguese Republic", "Lisbon", "Porto"],
        "localNames": {"pt": "Portugal"},
        "primaryLanguages": ["pt", "en"],
    },
    {
        "name": "Turkey",
        "iso2": "TR",
        "iso3": "TUR",
        "continent": "Europe",
        "region": "Southern Europe",
        "currencyCode": "TRY",
        "timeZone": "Europe/Istanbul",
        "isPrimary": False,
        "aliases": ["Turkiye", "Türkiye", "Istanbul", "Ankara"],
        "localNames": {"tr": "Türkiye"},
        "primaryLanguages": ["tr", "en"],
    },
    {
        "name": "Sweden",
        "iso2": "SE",
        "iso3": "SWE",
        "continent": "Europe",
        "region": "Northern Europe",
        "currencyCode": "SEK",
        "timeZone": "Europe/Stockholm",
        "isPrimary": False,
        "aliases": ["Kingdom of Sweden", "Stockholm"],
        "localNames": {"sv": "Sverige"},
        "primaryLanguages": ["sv", "en"],
    },
    {
        "name": "Poland",
        "iso2": "PL",
        "iso3": "POL",
        "continent": "Europe",
        "region": "Central Europe",
        "currencyCode": "PLN",
        "timeZone": "Europe/Warsaw",
        "isPrimary": False,
        "aliases": ["Republic of Poland", "Warsaw"],
        "localNames": {"pl": "Polska"},
        "primaryLanguages": ["pl", "en"],
    },
    {
        "name": "Greece",
        "iso2": "GR",
        "iso3": "GRC",
        "continent": "Europe",
        "region": "Southern Europe",
        "currencyCode": "EUR",
        "timeZone": "Europe/Athens",
        "isPrimary": False,
        "aliases": ["Hellenic Republic", "Athens"],
        "localNames": {"el": "Ελλάδα"},
        "primaryLanguages": ["el", "en"],
    },
    # NORTH AMERICA
    {
        "name": "United States",
        "iso2": "US",
        "iso3": "USA",
        "continent": "North America",
        "region": "North America",
        "currencyCode": "USD",
        "timeZone": "America/New_York",
        "isPrimary": False,
        "aliases": ["USA", "U.S.", "U.S.A.", "United States of America", "America"],
        "localNames": {"en": "United States"},
        "primaryLanguages": ["en", "es"],
    },
    {
        "name": "Canada",
        "iso2": "CA",
        "iso3": "CAN",
        "continent": "North America",
        "region": "North America",
        "currencyCode": "CAD",
        "timeZone": "America/Toronto",
        "isPrimary": False,
        "aliases": ["Toronto", "Vancouver", "Montreal"],
        "localNames": {"en": "Canada", "fr": "Canada"},
        "primaryLanguages": ["en", "fr"],
    },
    {
        "name": "Mexico",
        "iso2": "MX",
        "iso3": "MEX",
        "continent": "North America",
        "region": "Central America",
        "currencyCode": "MXN",
        "timeZone": "America/Mexico_City",
        "isPrimary": False,
        "aliases": ["United Mexican States", "Mexico City"],
        "localNames": {"es": "México"},
        "primaryLanguages": ["es", "en"],
    },
    # SOUTH AMERICA
    {
        "name": "Brazil",
        "iso2": "BR",
        "iso3": "BRA",
        "continent": "South America",
        "region": "South America",
        "currencyCode": "BRL",
        "timeZone": "America/Sao_Paulo",
        "isPrimary": False,
        "aliases": ["Brasil", "Sao Paulo", "Rio de Janeiro"],
        "localNames": {"pt": "Brasil"},
        "primaryLanguages": ["pt", "en"],
    },
    {
        "name": "Argentina",
        "iso2": "AR",
        "iso3": "ARG",
        "continent": "South America",
        "region": "South America",
        "currencyCode": "ARS",
        "timeZone": "America/Argentina/Buenos_Aires",
        "isPrimary": False,
        "aliases": ["Argentine Republic", "Buenos Aires"],
        "localNames": {"es": "Argentina"},
        "primaryLanguages": ["es", "en"],
    },
    {
        "name": "Colombia",
        "iso2": "CO",
        "iso3": "COL",
        "continent": "South America",
        "region": "South America",
        "currencyCode": "COP",
        "timeZone": "America/Bogota",
        "isPrimary": False,
        "aliases": ["Republic of Colombia", "Bogota", "Medellin"],
        "localNames": {"es": "Colombia"},
        "primaryLanguages": ["es", "en"],
    },
    {
        "name": "Chile",
        "iso2": "CL",
        "iso3": "CHL",
        "continent": "South America",
        "region": "South America",
        "currencyCode": "CLP",
        "timeZone": "America/Santiago",
        "isPrimary": False,
        "aliases": ["Republic of Chile", "Santiago"],
        "localNames": {"es": "Chile"},
        "primaryLanguages": ["es", "en"],
    },
    # AFRICA
    {
        "name": "South Africa",
        "iso2": "ZA",
        "iso3": "ZAF",
        "continent": "Africa",
        "region": "Southern Africa",
        "currencyCode": "ZAR",
        "timeZone": "Africa/Johannesburg",
        "isPrimary": False,
        "aliases": ["RSA", "Republic of South Africa", "Johannesburg", "Cape Town"],
        "localNames": {"en": "South Africa", "af": "Suid-Afrika"},
        "primaryLanguages": ["en", "af", "zu"],
    },
    {
        "name": "Nigeria",
        "iso2": "NG",
        "iso3": "NGA",
        "continent": "Africa",
        "region": "West Africa",
        "currencyCode": "NGN",
        "timeZone": "Africa/Lagos",
        "isPrimary": False,
        "aliases": ["Federal Republic of Nigeria", "Lagos", "Abuja"],
        "localNames": {"en": "Nigeria"},
        "primaryLanguages": ["en"],
    },
    {
        "name": "Kenya",
        "iso2": "KE",
        "iso3": "KEN",
        "continent": "Africa",
        "region": "East Africa",
        "currencyCode": "KES",
        "timeZone": "Africa/Nairobi",
        "isPrimary": False,
        "aliases": ["Republic of Kenya", "Nairobi"],
        "localNames": {"sw": "Kenya"},
        "primaryLanguages": ["en", "sw"],
    },
    {
        "name": "Egypt",
        "iso2": "EG",
        "iso3": "EGY",
        "continent": "Africa",
        "region": "North Africa",
        "currencyCode": "EGP",
        "timeZone": "Africa/Cairo",
        "isPrimary": False,
        "aliases": ["Arab Republic of Egypt", "Cairo"],
        "localNames": {"ar": "مصر"},
        "primaryLanguages": ["ar", "en"],
    },
    {
        "name": "Morocco",
        "iso2": "MA",
        "iso3": "MAR",
        "continent": "Africa",
        "region": "North Africa",
        "currencyCode": "MAD",
        "timeZone": "Africa/Casablanca",
        "isPrimary": False,
        "aliases": ["Kingdom of Morocco", "Casablanca", "Marrakech"],
        "localNames": {"ar": "المغرب", "fr": "Maroc"},
        "primaryLanguages": ["ar", "fr", "en"],
    },
]


EXCLUDED_ISO2 = {"AQ", "BV", "HM", "GS", "TF", "UM"}

_REGION_ISO_GROUPS: List[tuple[str, str, set[str]]] = [
    ("Asia", "Middle East", {"AE", "BH", "CY", "IL", "IQ", "IR", "JO", "KW", "LB", "OM", "PS", "QA", "SA", "SY", "TR", "YE"}),
    ("Asia", "South Asia", {"AF", "BD", "BT", "IN", "IO", "LK", "MV", "NP", "PK"}),
    ("Asia", "East Asia", {"CN", "HK", "JP", "KP", "KR", "MN", "MO", "TW"}),
    ("Asia", "Southeast Asia", {"BN", "ID", "KH", "LA", "MM", "MY", "PH", "SG", "TH", "TL", "VN"}),
    ("Asia", "Central Asia", {"AM", "AZ", "GE", "KG", "KZ", "TJ", "TM", "UZ"}),
    ("Europe", "Western Europe", {"AT", "BE", "CH", "DE", "FR", "LI", "LU", "MC", "NL"}),
    ("Europe", "Northern Europe", {"AX", "DK", "EE", "FI", "FO", "GB", "GG", "IE", "IM", "IS", "JE", "LT", "LV", "NO", "SE", "SJ"}),
    ("Europe", "Southern Europe", {"AD", "AL", "BA", "ES", "GI", "GR", "HR", "IT", "ME", "MK", "MT", "PT", "RS", "SI", "SM", "VA", "XK"}),
    ("Europe", "Eastern Europe", {"BG", "BY", "CZ", "HU", "MD", "PL", "RO", "RU", "SK", "UA"}),
    ("North America", "North America", {"BM", "CA", "GL", "MX", "PM", "US"}),
    ("North America", "Central America", {"BZ", "CR", "GT", "HN", "NI", "PA", "SV"}),
    ("North America", "Caribbean", {"AG", "AI", "AW", "BB", "BL", "BQ", "BS", "CU", "CW", "DM", "DO", "GD", "GP", "HT", "JM", "KN", "KY", "LC", "MF", "MQ", "MS", "PR", "SX", "TC", "TT", "VC", "VG", "VI"}),
    ("South America", "South America", {"AR", "BO", "BR", "CL", "CO", "EC", "FK", "GF", "GY", "PE", "PY", "SR", "UY", "VE"}),
    ("Africa", "North Africa", {"DZ", "EG", "EH", "LY", "MA", "SD", "SS", "TN"}),
    ("Africa", "West Africa", {"BF", "BJ", "CI", "CV", "GH", "GM", "GN", "GW", "LR", "ML", "MR", "NE", "NG", "SH", "SL", "SN", "TG"}),
    ("Africa", "East Africa", {"BI", "DJ", "ER", "ET", "KE", "KM", "MG", "MU", "MW", "MZ", "RE", "RW", "SC", "SO", "TZ", "UG", "YT", "ZM", "ZW"}),
    ("Africa", "Central Africa", {"AO", "CD", "CF", "CG", "CM", "GA", "GQ", "ST", "TD"}),
    ("Africa", "Southern Africa", {"BW", "LS", "NA", "SZ", "ZA"}),
    ("Oceania", "Oceania", {"AS", "AU", "CC", "CK", "CX", "FJ", "FM", "GU", "KI", "MH", "MP", "NC", "NF", "NR", "NU", "NZ", "PF", "PG", "PN", "PW", "SB", "TK", "TO", "TV", "VU", "WF", "WS"}),
]

ISO2_CONTINENT_REGION: Dict[str, tuple[str, str]] = {
    code: (cont, reg)
    for cont, reg, codes in _REGION_ISO_GROUPS
    for code in codes
}


def build_iso3166_country_registry() -> List[Dict[str, Any]]:
    """Combine curated country profiles with dynamic ISO 3166-1 countries via pycountry."""
    curated_by_iso2 = {c["iso2"].upper(): dict(c) for c in WORLDWIDE_COUNTRIES}
    combined: List[Dict[str, Any]] = list(curated_by_iso2.values())

    try:
        import pycountry

        for c in pycountry.countries:
            iso2 = c.alpha_2.upper()
            if iso2 in EXCLUDED_ISO2 or iso2 in curated_by_iso2:
                continue
            cont, reg = ISO2_CONTINENT_REGION.get(iso2, ("Global", "Other"))
            if cont == "Global":
                continue
            display_name = getattr(c, "common_name", None) or c.name
            aliases = [a for a in {c.name, getattr(c, "official_name", "")} if a and a != display_name]
            combined.append(
                {
                    "name": display_name,
                    "iso2": iso2,
                    "iso3": c.alpha_3.upper(),
                    "continent": cont,
                    "region": reg,
                    "currencyCode": None,
                    "timeZone": None,
                    "isPrimary": False,
                    "aliases": aliases,
                    "localNames": {},
                    "primaryLanguages": ["en"],
                }
            )
    except Exception:
        pass

    return combined


def seed_worldwide_countries(db: Session) -> dict:
    """Upsert all ISO 3166 worldwide countries into GeoCountry by iso2 code and log import."""
    from app.db.models import GeoImportLog

    registry = build_iso3166_country_registry()
    now = datetime.now(timezone.utc)
    added = 0
    updated = 0

    for entry in registry:
        iso2 = entry["iso2"].upper()
        is_primary = iso2 == "IN"
        aliases_json = json.dumps(entry.get("aliases", []))
        local_names_json = json.dumps(entry.get("localNames", {}), ensure_ascii=False)
        languages_json = json.dumps(entry.get("primaryLanguages", ["en"]))

        country = db.query(GeoCountry).filter(GeoCountry.iso2 == iso2).first()
        if country is None:
            country = GeoCountry(
                name=entry["name"],
                iso2=iso2,
                iso3=entry["iso3"].upper(),
                continent=entry["continent"],
                region=entry.get("region"),
                aliases=aliases_json,
                localNames=local_names_json,
                primaryLanguages=languages_json,
                currencyCode=entry.get("currencyCode"),
                timeZone=entry.get("timeZone"),
                isActive=True,
                isPrimary=is_primary,
                lastVerifiedAt=now,
            )
            db.add(country)
            added += 1
        else:
            country.name = entry["name"]
            country.iso3 = entry["iso3"].upper()
            country.continent = entry["continent"]
            country.region = entry.get("region")
            country.aliases = aliases_json
            country.localNames = local_names_json
            country.primaryLanguages = languages_json
            if entry.get("currencyCode"):
                country.currencyCode = entry.get("currencyCode")
            if entry.get("timeZone"):
                country.timeZone = entry.get("timeZone")
            country.isActive = True
            country.isPrimary = is_primary
            country.lastVerifiedAt = now
            updated += 1

    db.add(
        GeoImportLog(
            importType="COUNTRY_IMPORT",
            status="COMPLETED",
            details=json.dumps({"totalRegistry": len(registry), "excludedIso2": sorted(EXCLUDED_ISO2)}),
            countriesAdded=added,
            countriesUpdated=updated,
        )
    )
    db.commit()
    return {"added": added, "updated": updated, "total": len(registry), "excluded": sorted(EXCLUDED_ISO2)}
