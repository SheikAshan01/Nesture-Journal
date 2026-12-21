"""Phase 9.3 Comprehensive Geo Matching, Separation of Health vs Discovery, Mapping Reconciliation & Celery Tests."""

import asyncio
import json
import os
import sys
from pathlib import Path
from datetime import datetime, timezone

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ.setdefault("USE_CELERY_EAGER", "true")

from app.core.config import get_settings
from app.db.session import Base
from app.db.models import GeoCountry, GeoDistrict, GeoState, NewsSource, SourceHealth
from app.geography.india_lgd import seed_india_geography
from app.geography.worldwide_registry import seed_worldwide_countries
from app.discovery.district_mapping import sync_district_source_mappings
from app.discovery.providers import DEFAULT_INDIA_SOURCES
from app.discovery.worldwide_sources import WORLDWIDE_SOURCES, seed_worldwide_sources
from app.intelligence.pipeline import analyze_news_item, verify_india_location, verify_india_location_with_evidence
from app.celery_app import celery_app


@pytest.fixture()
def db_session():
    settings = get_settings()
    orig_openai = settings.openai_enabled
    orig_gemini = settings.gemini_api_key
    settings.openai_enabled = False
    settings.gemini_api_key = ""

    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(bind=engine)
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
        settings.openai_enabled = orig_openai
        settings.gemini_api_key = orig_gemini


def test_india_geo_matching_renamed_same_name_multi_and_isolation(db_session):
    seed_india_geography(db_session)
    seed_worldwide_countries(db_session)

    # 1. Renamed district: Aurangabad with Maharashtra -> Chhatrapati Sambhajinagar
    st, dist, city, score, lgd, ev = verify_india_location_with_evidence(
        "Aurangabad MIDC industrial plot housing demand grows in Maharashtra",
        "CIDCO and Waluj industrial corridors see new residential townships.",
        db_session,
    )
    assert st == "Maharashtra"
    assert dist == "Chhatrapati Sambhajinagar"
    assert lgd == "469"
    assert ev and "lgdCode" in json.loads(ev)

    # 2. Same-name district disambiguation: Aurangabad with Bihar
    st_br, dist_br, _, _, lgd_br, _ = verify_india_location_with_evidence(
        "Bihar RERA inspects housing project in Aurangabad",
        "Residential towers reviewed near Aurangabad Bihar.",
        db_session,
    )
    assert st_br == "Bihar"
    assert dist_br == "Aurangabad"
    assert lgd_br == "189"

    # 3. Same-name district ambiguous WITHOUT state: must NOT misassign to Chhattisgarh/HP
    st_amb, dist_amb, _, _ = verify_india_location(
        "New commercial complex proposed in Bilaspur",
        "Retail lease rates announced.",
        db_session,
    )
    assert dist_amb is None

    # 4. City-to-district mapping: Silvassa -> Dadra And Nagar Haveli, Kavaratti -> Lakshadweep District, Leh (3-char!) -> Leh Ladakh
    st_dn, dist_dn, _, _, lgd_dn, _ = verify_india_location_with_evidence(
        "Affordable housing flats approved in Silvassa",
        "New residential complex near Dadra.",
        db_session,
    )
    assert dist_dn == "Dadra And Nagar Haveli" and lgd_dn == "465"

    st_la, dist_la, _, _, lgd_la, _ = verify_india_location_with_evidence(
        "Solar housing colony constructed in Leh for winter resilience",
        "Ladakh urban infrastructure upgrades announced.",
        db_session,
    )
    assert st_la == "Ladakh" and dist_la == "Leh Ladakh" and lgd_la == "9"

    # 5. State-only mention: must NOT guess a random district
    st_only, dist_only, _, score_only, lgd_only, ev_only = verify_india_location_with_evidence(
        "Maharashtra RERA tightens escrow compliance for builders",
        "State regulator orders quarterly project audits across Maharashtra.",
        db_session,
    )
    assert st_only == "Maharashtra"
    assert dist_only is None
    assert score_only >= 0.80

    # 6. Multi-location article: Pune in title + Whitefield (Bengaluru Urban) in body -> primary Pune, secondary tracked
    st_ml, dist_ml, _, _, _, ev_ml = verify_india_location_with_evidence(
        "Pune commercial leasing jumps 25% in Q3",
        "Developers also expand office parks in Bengaluru Urban and Hyderabad.",
        db_session,
    )
    assert st_ml == "Maharashtra" and dist_ml == "Pune"
    parsed_ev = json.loads(ev_ml)
    assert any(sec["district"] == "Bengaluru Urban" for sec in parsed_ev.get("secondaryLocations", []))

    # 7. International isolation: Oman real estate -> never matches India districts
    res_om = asyncio.run(
        analyze_news_item(
            db=db_session,
            title="Muscat luxury waterfront housing sales surge in Oman",
            content="Real estate developments in Oman attract global property investors.",
            canonical_url="https://timesofoman.com/muscat-re-1",
            source_credibility=0.84,
            published_at=datetime.now(timezone.utc),
        )
    )
    assert res_om.verified_country_code == "OM"
    assert res_om.verified_district_lgd_code is None
    assert res_om.verified_district == "Muscat"

    # 8. No-location article: must remain geographically unverified ("ZZ" / Unknown)
    res_nogeo = asyncio.run(
        analyze_news_item(
            db=db_session,
            title="Global commercial REIT yields stabilize amid construction cost trends",
            content="Institutional real estate trusts report steady office occupancy and warehouse demand.",
            canonical_url="https://example.com/global-reit-q3",
            source_credibility=0.80,
            published_at=datetime.now(timezone.utc),
        )
    )
    assert res_nogeo.verified_country_code == "ZZ"
    assert res_nogeo.verified_district is None


def test_separated_health_vs_discovery_and_ut_mappings(db_session):
    seed_india_geography(db_session)
    seed_worldwide_countries(db_session)
    seed_worldwide_sources(db_session)

    # Verify >45 countries now have configured worldwide sources
    mapped_countries = {
        s["countryIso2"] for s in WORLDWIDE_SOURCES if s.get("countryIso2")
    }
    assert len(mapped_countries) >= 48
    for code in ["OM", "KW", "BH", "SA", "KR", "ID", "CZ", "HU", "RO", "PT", "CL", "MA"]:
        assert code in mapped_countries

    # Seed India sources and confirm Ladakh, DNHDD, Lakshadweep have verified mappings
    for s in DEFAULT_INDIA_SOURCES:
        if s.get("isEnabled", True):
            obj = NewsSource(
                name=s["name"],
                baseUrl=s["baseUrl"],
                feedUrl=s["feedUrl"],
                sourceType=s["sourceType"],
                language=s["language"],
                stateCode=s.get("stateCode"),
                credibilityScore=s["credibilityScore"],
                pollIntervalMinutes=s["pollIntervalMinutes"],
                isEnabled=True,
            )
            db_session.add(obj)
            db_session.flush()
            db_session.add(SourceHealth(sourceId=obj.id, status="HEALTHY"))
    db_session.commit()

    sync_district_source_mappings(db_session)

    # Check Leh Ladakh (9), Daman (463), Lakshadweep District (553) have STATE or REGIONAL verified mappings
    for code in ["9", "463", "553"]:
        dist = db_session.query(GeoDistrict).filter(GeoDistrict.lgdCode == code).first()
        assert dist is not None
        assert dist.discoveryOutcome == "NOT_SCANNED"
        scopes = {m.scope for m in dist.source_mappings}
        assert scopes & {"STATE", "REGIONAL", "DISTRICT"}


def test_celery_production_beat_schedule_and_tasks():
    sched = celery_app.conf.beat_schedule
    job = sched["real-estate-10min-discovery"]
    assert job["task"] == "app.celery_app.scheduled_discovery_task"
    assert job["schedule"].minute == set(range(0, 60, 10))
    assert job["schedule"].hour == set(range(24))
    assert job["options"]["expires"] < 600
    assert "worldwide-real-estate-30min-validation" not in sched
    assert "app.celery_app.scheduled_discovery_task" in celery_app.tasks
    assert "app.celery_app.scheduled_worldwide_validation_task" in celery_app.tasks
