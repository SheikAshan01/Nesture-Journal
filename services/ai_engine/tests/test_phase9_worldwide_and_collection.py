"""Phase 9 unit & integration test suite: worldwide geo isolation, India-first priority,
ETag/304 conditional fetch, HTML extraction completeness, robots/SSRF defense,
circuit breaker, and coverage endpoints.
"""

import asyncio
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import is_private_or_loopback, validate_external_url
from app.db.models import Base, GeoCountry, GeoDistrict, GeoImportLog, GeoState, NewsSource, SourceHealth, WorldwideNewsSource
from app.db.session import get_db
from app.discovery.providers import DiscoveredItem, RSSFeedProvider, enrich_article_body_and_html
from app.discovery.worldwide_sources import WORLDWIDE_SOURCES, seed_worldwide_sources
from app.editorial.generator import generate_editorial_draft
from app.geography.india_lgd import seed_india_geography
from app.geography.worldwide_registry import (
    EXCLUDED_ISO2,
    WORLDWIDE_COUNTRIES,
    build_iso3166_country_registry,
    seed_worldwide_countries,
)
from app.images.extractor import ExtractedImageResult
from app.intelligence.pipeline import (
    analyze_news_item,
    calculate_india_first_priority,
    classify_real_estate,
    verify_worldwide_location,
)
from app.main import app
from app.orchestrator.pipeline_runner import CIRCUIT_BREAKER_THRESHOLD
from app.translation.translator import TranslationResult


@pytest.fixture()
def db_session():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    # Create minimal Article table for collection-analytics endpoint SQL query in SQLite
    with engine.connect() as conn:
        conn.execute(text(
            'CREATE TABLE IF NOT EXISTS "Article" ("id" TEXT PRIMARY KEY, "status" TEXT, "isDeleted" BOOLEAN DEFAULT 0)'
        ))
        conn.commit()
    SessionTesting = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = SessionTesting()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


def test_worldwide_registry_and_sources_seeding(db_session):
    c_res = seed_worldwide_countries(db_session)
    registry = build_iso3166_country_registry()
    assert c_res["total"] == len(registry)
    assert c_res["total"] >= 240
    for ex in EXCLUDED_ISO2:
        assert db_session.query(GeoCountry).filter(GeoCountry.iso2 == ex).first() is None

    # Middle East must be a region inside Asia, never a continent
    assert db_session.query(GeoCountry).filter(GeoCountry.continent == "Middle East").count() == 0
    uae = db_session.query(GeoCountry).filter(GeoCountry.iso2 == "AE").first()
    assert uae is not None
    assert uae.continent == "Asia"
    assert uae.region == "Middle East"

    s_res = seed_worldwide_sources(db_session)
    assert s_res["total"] == len(WORLDWIDE_SOURCES)
    assert db_session.query(WorldwideNewsSource).count() == len(WORLDWIDE_SOURCES)

    india = db_session.query(GeoCountry).filter(GeoCountry.iso2 == "IN").first()
    assert india is not None and india.isPrimary is True

    db_session.refresh(uae)
    assert uae.coverageStatus == "SOURCE_CONFIGURED"


def test_worldwide_article_never_maps_to_indian_district(db_session):
    seed_india_geography(db_session)
    seed_worldwide_countries(db_session)

    uk = db_session.query(GeoCountry).filter(GeoCountry.iso2 == "GB").first()
    assert uk is not None

    # Even if content mentions a word resembling a region, hint_country=GB isolates from India districts
    res = asyncio.run(
        analyze_news_item(
            db=db_session,
            title="London commercial property office leasing surges 18% in 2026",
            content="UK real estate investors expand commercial apartment and REIT portfolios in Central London.",
            canonical_url="https://www.propertywire.com/london-office-2026",
            source_credibility=0.87,
            published_at=datetime.now(timezone.utc),
            hint_country=uk,
        )
    )
    assert res.is_real_estate is True
    assert res.verified_country == "United Kingdom"
    assert res.verified_country_code == "GB"
    assert res.verified_continent == "Europe"
    assert res.verified_state == "England"
    assert res.verified_district == "London"
    assert res.verified_district_lgd_code is None
    assert res.priority_level >= 5


def test_worldwide_editorial_draft_uses_non_india_country_label(db_session, monkeypatch):
    from app.core.config import get_settings
    settings = get_settings()
    monkeypatch.setattr(settings, "openai_enabled", False)
    monkeypatch.setattr(settings, "gemini_api_key", "")
    seed_india_geography(db_session)
    seed_worldwide_countries(db_session)
    ae = db_session.query(GeoCountry).filter(GeoCountry.iso2 == "AE").first()

    res = asyncio.run(
        analyze_news_item(
            db=db_session,
            title="Dubai luxury residential property sales hit record AED 45 billion",
            content="Real estate developers in Dubai delivered 12,000 apartments and villas in 2026.",
            canonical_url="https://www.thenationalnews.com/dubai-property-2026",
            source_credibility=0.88,
            published_at=datetime.now(timezone.utc),
            hint_country=ae,
        )
    )
    tr = TranslationResult(
        source_language="en",
        original_title="Dubai luxury residential property sales hit record AED 45 billion",
        original_content="Real estate developers in Dubai delivered 12,000 apartments and villas in 2026.",
        translated_title="Dubai luxury residential property sales hit record AED 45 billion",
        translated_content="Real estate developers in Dubai delivered 12,000 apartments and villas in 2026." * 4,
        confidence_score=1.0,
    )
    img = ExtractedImageResult(
        source_url="https://www.thenationalnews.com/dubai-tower.jpg",
        extraction_source="OG_IMAGE",
        mime_type="image/jpeg",
        width=1200,
        height=630,
        file_size=40000,
        image_hash="img1",
        attribution="The National",
        credit="The National",
        rights_status="PERMITTED",
        is_valid=True,
    )
    draft = asyncio.run(
        generate_editorial_draft(
            translation=tr,
            intelligence=res,
            image=img,
            source_name="The National UAE Business",
            source_url="https://www.thenationalnews.com/dubai-property-2026",
        )
    )
    assert "United Arab Emirates" in draft.generated_title or "United Arab Emirates" in draft.generated_content
    assert "India" not in draft.generated_title


def test_india_first_priority_ordering():
    p_in_nat = calculate_india_first_priority("IN", "Asia", None, None, 0.85, 82.0)
    p_in_state = calculate_india_first_priority("IN", "Asia", "Tamil Nadu", None, 0.75, 65.0)
    p_in_dist = calculate_india_first_priority("IN", "Asia", "Tamil Nadu", "Coimbatore", 0.75, 65.0)
    p_in_gen = calculate_india_first_priority("IN", "Asia", None, None, 0.55, 50.0)
    p_ww_prim = calculate_india_first_priority("US", "North America", None, None, 0.85, 80.0)
    p_ww_nat = calculate_india_first_priority("FR", "Europe", None, None, 0.75, 70.0)
    p_ww_sec = calculate_india_first_priority("BR", "South America", None, None, 0.65, 60.0)

    assert (p_in_nat, p_in_state, p_in_dist, p_in_gen, p_ww_prim, p_ww_nat, p_ww_sec) == (1, 2, 3, 4, 5, 6, 7)


def test_ssrf_and_robots_policy_blocking():
    assert is_private_or_loopback("localhost") is True
    assert is_private_or_loopback("127.0.0.1") is True
    assert is_private_or_loopback("169.254.169.254") is True
    assert validate_external_url("http://127.0.0.1:8000/secret") is False
    assert validate_external_url("file:///etc/passwd") is False
    assert validate_external_url("https://www.housingwire.com/feed/", ["housingwire.com"]) is True
    assert validate_external_url("https://evil.com/feed/", ["housingwire.com"]) is False


def test_rss_etag_304_and_html_extraction():
    rss_xml = """<?xml version="1.0" encoding="UTF-8" ?>
    <rss version="2.0"><channel><title>Realty Feed</title>
    <item>
      <title>Mumbai housing sales rise 14% in Q3 2026</title>
      <link>https://www.thehindu.com/real-estate/mumbai-housing-2026.ece</link>
      <description>Residential property demand climbs across MMR.</description>
    </item></channel></rss>"""

    mock_200 = MagicMock()
    mock_200.status_code = 200
    mock_200.url = "https://www.thehindu.com/rss.xml"
    mock_200.headers = {"etag": '"v1-abc"', "last-modified": "Sat, 28 Nov 2026 10:00:00 GMT"}
    mock_200.content = rss_xml.encode("utf-8")

    mock_304 = MagicMock()
    mock_304.status_code = 304
    mock_304.url = "https://www.thehindu.com/rss.xml"
    mock_304.headers = {"etag": '"v1-abc"'}
    mock_304.content = b""

    provider = RSSFeedProvider()
    with patch("app.discovery.providers.robots_cache.is_allowed", new=AsyncMock(return_value=True)), \
         patch("app.discovery.providers.validate_external_url", return_value=True), \
         patch("httpx.AsyncClient.get", new=AsyncMock(side_effect=[mock_200, mock_304])):
        res1 = asyncio.run(provider.discover_with_meta(feed_url="https://www.thehindu.com/rss.xml", source_name="The Hindu"))
        assert res1["statusCode"] == 200
        assert len(res1["items"]) == 1
        assert res1["etag"] == '"v1-abc"'

        res2 = asyncio.run(
            provider.discover_with_meta(
                feed_url="https://www.thehindu.com/rss.xml",
                source_name="The Hindu",
                etag=res1["etag"],
                last_modified=res1["lastModified"],
            )
        )
        assert res2["statusCode"] == 304
        assert res2["items"] == []

    # Test HTML extraction completeness states
    item = DiscoveredItem(
        source_name="The Hindu",
        source_url="https://www.thehindu.com/article-403",
        canonical_url="https://www.thehindu.com/article-403",
        title="Test article",
        raw_snippet="Short",
        raw_content="Short",
    )
    with patch("app.discovery.providers.safe_fetch_text", new=AsyncMock(return_value=(None, 403))):
        enriched = asyncio.run(enrich_article_body_and_html(item))
        assert enriched.source_content_status == "SOURCE_UNAVAILABLE"


def test_coverage_endpoints_with_testclient(db_session):
    seed_india_geography(db_session)
    seed_worldwide_countries(db_session)
    seed_worldwide_sources(db_session)

    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    try:
        client = TestClient(app)
        for ep in (
            "/api/v1/coverage/india",
            "/api/v1/coverage/worldwide",
            "/api/v1/coverage/source-health",
            "/api/v1/coverage/collection-analytics",
            "/api/v1/coverage/gaps",
        ):
            resp = client.get(ep)
            assert resp.status_code == 200, f"{ep} failed: {resp.text}"

        ww = client.get("/api/v1/coverage/worldwide").json()
        assert ww["totalCountries"] >= 240
        assert "Middle East" not in ww["countriesByContinent"]
        assert len(ww["countries"]) == ww["totalCountries"]
        assert len(ww["sources"]) == len(WORLDWIDE_SOURCES)

        ind = client.get("/api/v1/coverage/india").json()
        assert ind["totalDistricts"] == 802
        assert ind["totalStates"] == 36
        assert ind["lgdSnapshot"] is not None
    finally:
        app.dependency_overrides.clear()


def test_circuit_breaker_constant_and_source_health(db_session):
    assert CIRCUIT_BREAKER_THRESHOLD >= 3
    src = NewsSource(name="Broken Feed", baseUrl="https://example.com", feedUrl="https://example.com/rss", isEnabled=True)
    db_session.add(src)
    db_session.flush()
    sh = SourceHealth(sourceId=src.id, consecutiveFailures=CIRCUIT_BREAKER_THRESHOLD)
    db_session.add(sh)
    db_session.commit()
    assert sh.status == "NEVER_TESTED"
    assert sh.consecutiveFailures == CIRCUIT_BREAKER_THRESHOLD


def test_lgd_802_sync_and_diff_logging(db_session):
    diff = seed_india_geography(db_session, include_diff=True)
    assert diff["states"] == 36
    assert diff["districts"] == 802
    assert diff["snapshotObservedOn"] == "2026-11-28"
    assert db_session.query(GeoDistrict).filter(GeoDistrict.isActive == True).count() == 802  # noqa: E712
    log = db_session.query(GeoImportLog).filter(GeoImportLog.importType == "LGD_SYNC").first()
    assert log is not None
    assert log.districtsAdded == 802


def test_atom_feed_parsing_and_empty_http_200_detection():
    atom_xml = """<?xml version="1.0" encoding="utf-8"?>
    <feed xmlns="http://www.w3.org/2005/Atom">
      <title>Realty Atom Feed</title>
      <entry>
        <title>Chennai Metro Phase 2 boosts residential housing demand</title>
        <link href="https://example.com/chennai-metro-housing"/>
        <summary>Residential construction rises near metro corridors.</summary>
      </entry>
    </feed>"""

    mock_atom = MagicMock()
    mock_atom.status_code = 200
    mock_atom.url = "https://example.com/atom.xml"
    mock_atom.headers = {}
    mock_atom.content = atom_xml.encode("utf-8")

    mock_html_200 = MagicMock()
    mock_html_200.status_code = 200
    mock_html_200.url = "https://example.com/not-a-feed"
    mock_html_200.headers = {}
    mock_html_200.content = b"<html><body><h1>Not an RSS feed</h1></body></html>"

    provider = RSSFeedProvider()
    with patch("app.discovery.providers.robots_cache.is_allowed", new=AsyncMock(return_value=True)), \
         patch("app.discovery.providers.validate_external_url", return_value=True), \
         patch("httpx.AsyncClient.get", new=AsyncMock(side_effect=[mock_atom, mock_html_200])):
        res_atom = asyncio.run(provider.discover_with_meta(feed_url="https://example.com/atom.xml", source_name="AtomTest"))
        assert res_atom["statusCode"] == 200
        assert res_atom["feedItemCount"] == 1
        assert "Chennai" in res_atom["items"][0].title

        res_invalid = asyncio.run(provider.discover_with_meta(feed_url="https://example.com/not-a-feed", source_name="Html200"))
        assert res_invalid["statusCode"] == 200
        assert res_invalid["feedItemCount"] == 0
        assert res_invalid["items"] == []
