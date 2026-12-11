"""Regression tests for real estate classification broadening, LGD code fixes,
headline-first geo verification, Tamil Nadu & pan-India city mappings,
overseas cross-country isolation, and Bing->Google News RSS fallback.
"""

import asyncio
import sys
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock

import httpx
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "scripts"))

from app.db.models import Base, GeoCountry
from app.geography.india_lgd import seed_india_geography
from app.geography.overseas_subdivisions import (
    extract_overseas_subdivision,
    has_conflicting_country_signal,
)
from app.geography.worldwide_registry import seed_worldwide_countries
from app.intelligence.pipeline import (
    analyze_news_item,
    classify_real_estate,
    verify_india_location_with_evidence,
)


@pytest.fixture()
def db_session():
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    SessionTesting = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = SessionTesting()
    seed_india_geography(db)
    seed_worldwide_countries(db)
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


def test_tamil_nadu_city_to_district_mappings(db_session):
    st, dist, _, _, lgd, _ = verify_india_location_with_evidence(
        "Pollachi residential plots and housing demand surge",
        "Coimbatore district suburban growth drives Pollachi realty.",
        db_session,
    )
    assert st == "Tamil Nadu"
    assert dist == "Coimbatore"
    assert lgd == "569"

    # Pollachi-focused highway/realty headline mentioning Dindigul-Pollachi road -> Coimbatore
    st2, dist2, _, _, _, _ = verify_india_location_with_evidence(
        "The Dindigul-Pollachi Four-Lane Road: Transforming Pollachi's Real Estate Landscape",
        "New highway connectivity boosts residential demand in Pollachi.",
        db_session,
    )
    assert st2 == "Tamil Nadu"
    assert dist2 == "Coimbatore"

    for town in ("Oddanchatram", "Palani", "Kodaikanal"):
        st_d, dist_d, _, _, lgd_d, _ = verify_india_location_with_evidence(
            f"{town} housing project and road expansion approved",
            "Tamil Nadu urban infrastructure update.",
            db_session,
        )
        assert st_d == "Tamil Nadu"
        assert dist_d == "Dindigul"
        assert lgd_d == "572"

    st_h, dist_h, _, _, lgd_h, _ = verify_india_location_with_evidence(
        "Hosur industrial park and residential township demand grows",
        "Tamil Nadu real estate buyers look at Hosur.",
        db_session,
    )
    assert st_h == "Tamil Nadu"
    assert dist_h == "Krishnagiri"
    assert lgd_h == "577"

    st_s, dist_s, _, _, lgd_s, _ = verify_india_location_with_evidence(
        "Sriperumbudur logistics park and housing project launched",
        "Tamil Nadu industrial corridor expansion.",
        db_session,
    )
    assert st_s == "Tamil Nadu"
    assert dist_s == "Kancheepuram"
    assert lgd_s == "574"


def test_fixed_lgd_codes_prevent_cross_district_drift(db_session):
    cases = [
        ("Yeida allots 50 acres to packaging firm in Greater Noida Sector 8D", "Noida industrial land allotment.", "Uttar Pradesh", "Gautam Buddha Nagar", "144"),
        ("HRERA Gurugram fines builder over Dwarka Expressway project delay", "Sohna and Gurgaon buyers get relief.", "Haryana", "Gurugram", "62"),
        ("Collector rates revised for residential property in Chandigarh", "Manimajra and Chandigarh housing update.", "Chandigarh", "Chandigarh", "44"),
        ("Ayodhya township and Faizabad road project approved", "Uttar Pradesh housing development.", "Uttar Pradesh", "Ayodhya", "140"),
        ("New Delhi Lutyens bungalow property transaction sets record", "Connaught Place office market.", "Delhi", "New Delhi", "79"),
        ("Commercial office property in Rajarhat New Town Kolkata expands", "West Bengal IT park leasing.", "West Bengal", "North 24 Parganas", "303"),
        ("Tirupati affordable housing and Srikalahasti industrial corridor", "Andhra Pradesh realty.", "Andhra Pradesh", "Tirupati", "752"),
        ("Nuh Mewat industrial corridor land acquisition", "Haryana expressway project.", "Haryana", "Nuh", "604"),
    ]
    for title, body, exp_st, exp_dist, exp_lgd in cases:
        st, dist, _, _, lgd, _ = verify_india_location_with_evidence(title, body, db_session)
        assert st == exp_st, f"Failed state for {title}: got {st}"
        assert dist == exp_dist, f"Failed district for {title}: got {dist}"
        assert lgd == exp_lgd, f"Failed LGD for {title}: got {lgd}"


def test_headline_priority_and_false_positive_guards(db_session):
    # Headline city must beat incidental body mention
    st, dist, _, _, _, _ = verify_india_location_with_evidence(
        "Chennai Metro Phase 2 drives office leasing",
        "Similar transit-oriented corridors are planned in Coimbatore and Madurai.",
        db_session,
    )
    assert st == "Tamil Nadu" and dist == "Chennai"

    # Indian city in headline must NOT be hijacked to Japan even if body mentions Tokyo
    res_mumbai = asyncio.run(
        analyze_news_item(
            db=db_session,
            title="Piramal Realty delivers clubhouse at Piramal Aranya in Byculla",
            content="South Mumbai residential tower draws global design partners from Tokyo.",
            canonical_url="https://realtynmore.com/piramal-byculla-test",
            source_credibility=0.85,
            published_at=None,
        )
    )
    assert res_mumbai.verified_country_code == "IN"
    assert res_mumbai.verified_state == "Maharashtra"
    assert res_mumbai.verified_district == "Mumbai"

    # West Bengal must never match Delhi's "West" district
    st_wb, dist_wb, _, _, _, _ = verify_india_location_with_evidence(
        "West Bengal cabinet decides to scrap Urban Land Ceiling Act",
        "State housing policy reform across West Bengal.",
        db_session,
    )
    assert st_wb == "West Bengal"
    assert dist_wb is None

    # Person / idiom guards: Hardeep Puri, Teji Mandi, Hailey Mandi, Getamber Anand, Anand Vihar, Sagar Island
    _, dist_hp, _, _, _, _ = verify_india_location_with_evidence(
        "Housing Minister Hardeep Puri launches digital real estate portal",
        "Ministry of Housing and Urban Affairs releases national RERA update.",
        db_session,
    )
    assert dist_hp != "Puri"

    _, dist_tm, _, _, _, _ = verify_india_location_with_evidence(
        "Teji Mandi Explains: Housing sector gets boost from RBI policy",
        "Home loan rates and affordable housing outlook in India.",
        db_session,
    )
    assert dist_tm != "Mandi"

    st_hm, dist_hm, _, _, _, _ = verify_india_location_with_evidence(
        "Vantrock acquires 38 acres in Haryana for Rs 300-crore warehousing park",
        "Acquired land parcels in Hailey Mandi and Palwal, Haryana.",
        db_session,
    )
    assert st_hm == "Haryana"
    assert dist_hm == "Palwal"

    st_av, dist_av, _, _, _, _ = verify_india_location_with_evidence(
        "NCRTC invites bids for property development at Anand Vihar station",
        "Delhi NCR transit-oriented commercial hub.",
        db_session,
    )
    assert st_av == "Delhi"
    assert dist_av == "East"

    st_si, dist_si, _, _, _, _ = verify_india_location_with_evidence(
        "New panel to prop up Sagar Island infrastructure in West Bengal",
        "Coastal land development near Sagar Island.",
        db_session,
    )
    assert st_si == "West Bengal"
    assert dist_si == "South 24 Parganas"

    # Foreign city homonyms (Salem, OR / Etawah Ave, Louisville, KY) isolated from India
    st_salem_us, dist_salem_us, _, _, _, _ = verify_india_location_with_evidence(
        "Salem City Council to vote on giving $1.36M to housing project",
        "Oregon municipal council approves affordable apartments.",
        db_session,
    )
    assert st_salem_us is None and dist_salem_us is None

    st_etawah_us, dist_etawah_us, _, _, _, _ = verify_india_location_with_evidence(
        "1325 Etawah Ave, Louisville, KY 40222 single family home listed",
        "Residential property listing in Kentucky.",
        db_session,
    )
    assert st_etawah_us is None and dist_etawah_us is None


def test_real_estate_classification_broadened_and_spam_blocked():
    positives = [
        ("Vantrock acquires 38 acres for industrial and warehousing park", "Grade-A logistics park development."),
        ("Chennai Metro Phase 2 corridor drives residential township demand", "Transit-oriented urban housing growth."),
        ("Office leasing rises 22% across commercial towers and IT parks", "SEZ and flex space absorption."),
        ("Mortgage rates ease as RBI boosts housing finance", "Home loans and affordable housing sales climb."),
    ]
    for title, body in positives:
        ok, cat, score, _ = classify_real_estate(title, body)
        assert ok is True, f"Expected relevant for: {title}"
        assert score >= 0.55

    negatives = [
        ("Bayern stunned by Slavia in Champions League as Barca beat Man City, Villa", "Football match highlights."),
        ("Noida man shot dead by friend after fight over beer", "Police investigate murder case."),
        ("Week-long campaign for mosquito control and dengue prevention", "Municipal health drive."),
    ]
    for title, body in negatives:
        ok, _, _, _ = classify_real_estate(title, body)
        assert ok is False, f"Expected excluded for: {title}"


def test_overseas_headline_priority_and_conflict_guard():
    st, city = extract_overseas_subdivision(
        "GB",
        "Manchester build-to-rent flats surge",
        "Investors also watch London office yields.",
    )
    assert st == "England" and city == "Manchester"

    st_gl, city_gl = extract_overseas_subdivision(
        "GL",
        "Central bank raises mortgage rates globally",
        "Housing market cools across regions.",
    )
    assert st_gl is None and city_gl is None

    assert has_conflicting_country_signal(
        "DE",
        "Lack of affordable housing stalls growth in Hamburg, South Arkansas residents",
        "",
    ) is True
    assert has_conflicting_country_signal(
        "DE",
        "13,000 unused flats in Frankfurt as Hesse plans housing push",
        "",
    ) is False


def test_bing_to_google_news_rss_fallback():
    import continuous_poller

    empty_bing = MagicMock(status_code=200, text="<rss><channel></channel></rss>")
    google_rss = MagicMock(
        status_code=200,
        text="""<?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0"><channel>
          <item>
            <title>Coimbatore metro phase 1 housing corridor approved - The Hindu</title>
            <link>https://www.thehindu.com/news/cities/Coimbatore/metro-housing.ece</link>
            <description>Residential real estate along Avinashi Road grows.</description>
            <source url="https://www.thehindu.com">The Hindu</source>
          </item>
        </channel></rss>""",
    )
    mock_client = MagicMock(spec=httpx.AsyncClient)
    mock_client.get = AsyncMock(side_effect=[empty_bing, google_rss])

    entries, _ = asyncio.run(
        continuous_poller.fetch_rss_search_with_fallback(
            mock_client,
            "Coimbatore real estate housing",
            country_iso2="IN",
            sparse_threshold=3,
        )
    )
    assert len(entries) == 1
    assert entries[0]["provider"] == "google_news"
    assert entries[0]["title"] == "Coimbatore metro phase 1 housing corridor approved"
