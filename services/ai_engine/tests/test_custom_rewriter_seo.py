import asyncio

from app.core.config import get_settings
from app.editorial.fact_checker import extract_prose_numbers
from app.editorial.generator import generate_editorial_draft
from app.editorial.rewriter import (
    clean_headline_text,
    extract_clean_source_paragraphs,
    paraphrase_sentence,
    rewrite_and_optimize_article,
)
from app.images.extractor import ExtractedImageResult
from app.intelligence.pipeline import IntelligenceResult
from app.translation.translator import TranslationResult


def test_paraphrase_preserves_quotes_and_numeric_figures():
    src = (
        'According to Maharashtra officials, developers plan to launch an affordable housing project '
        'worth Rs 6,500 crore across 247 acres in Pune, and the CEO said "pricing starts at 45 lakh in 2026".'
    )
    out = paraphrase_sentence(src)
    assert "based on details from" in out.lower()
    assert "a budget-segment residential project" in out.lower()
    assert "aim to introduce" in out.lower()
    assert '"pricing starts at 45 lakh in 2026"' in out
    assert extract_prose_numbers(out) == extract_prose_numbers(src)


def test_clean_html_extraction_removes_noise_and_boilerplate():
    sample_html = """
    <html>
      <body>
        <nav>Home | Sign Up | Advertisement</nav>
        <article>
          <p>Chennai Metro Rail has announced plans to expand residential transit connectivity across 45 km in Tambaram during 2026.</p>
          <p>Property developers expect higher homebuyer demand around suburban corridors following the Rs 12,400 crore approval.</p>
          <p>Read more at Example News. Follow us on WhatsApp.</p>
        </article>
      </body>
    </html>
    """
    paras, full_ok = extract_clean_source_paragraphs(sample_html)
    joined = " ".join(paras)
    assert "Chennai Metro Rail" in joined
    assert "12,400 crore" in joined
    assert "WhatsApp" not in joined
    assert "Advertisement" not in joined
    assert full_ok is True


def test_rewrite_and_optimize_article_generates_seo_and_structured_sections():
    raw_html = (
        "<article>"
        "<p>Real estate developers in Bengaluru announced plans to launch a Grade-A commercial office space "
        "and residential township spanning 120 acres with Rs 4,200 crore investment.</p>"
        "<p>According to market consultants, homebuyers in Whitefield and North Bengaluru have significantly "
        "increased demand for RERA-compliant housing projects in 2026.</p>"
        "</article>"
    )
    rw = rewrite_and_optimize_article(
        raw_title=clean_headline_text("Bengaluru launches 120-acre township - Economic Times"),
        raw_summary="Developers unveil 120-acre mixed-use township in Bengaluru.",
        raw_html_or_text=raw_html,
        source_name="ET Realty",
        source_url="https://example.com/blr-township",
        category_name="Residential Real Estate",
        state_name="Karnataka",
        district_name="Bengaluru Urban",
        country_name="India",
        country_code="IN",
    )
    assert rw.title != "Bengaluru launches 120-acre township - Economic Times"
    assert "<h2>Market &amp; Project Overview</h2>" in rw.content_html
    assert "<h2>Key Takeaways</h2>" in rw.content_html
    assert "<ul>" in rw.content_html
    assert 20 <= len(rw.seo_title) <= 68
    assert rw.seo_title.endswith("| Nesture Journal")
    assert 70 <= len(rw.seo_description) <= 160
    assert 3 <= len(rw.tags) <= 8
    assert "Bengaluru Urban" in rw.tags
    assert "Karnataka" in rw.tags
    assert rw.word_count >= 120
    assert rw.seo_score >= 85
    # Verify exact numeric figures preserved cleanly without hallucinating numbers
    nums = extract_prose_numbers(rw.content_html)
    assert "120" in nums
    assert "4200" in nums
    assert "2026" in nums


def test_neoliv_khopoli_headline_and_body_are_genuinely_rewritten():
    from app.editorial.rewriter import _token_bigram_overlap

    src_title = "NeoLiv eyes ₹600 cr revenue from new housing project at Khopoli in Maharashtra"
    src_summary = (
        "Realty firm NeoLiv expects ₹600 crore in revenue from the sale of over 400 residential plots at Khopoli in Maharashtra. "
        "In a statement on Monday, Mumbai-based NeoLiv said the company launched a 43-acre project, 'NeoLiv Grand Forest'."
    )
    rw = rewrite_and_optimize_article(
        raw_title=src_title,
        raw_summary=src_summary,
        raw_html_or_text=src_summary,
        source_name="The Hindu BusinessLine Real Estate",
        source_url="https://example.com/neoliv-khopoli",
        category_name="Residential Real Estate",
        state_name="Maharashtra",
        district_name="Thane",
        country_name="India",
        country_code="IN",
    )
    # Headline must be complete, clear, and distinct from publisher wording (never chopped mid-clause)
    assert rw.title.lower() != src_title.lower()
    assert len(rw.title) <= 130
    assert _token_bigram_overlap(src_title, rw.title) < 0.55
    assert "Khopoli" in rw.title
    assert "600" in rw.title
    # Short description & SEO description must be complete sentences (never end with '...' or cut mid-word)
    assert not rw.short_description.endswith("...")
    assert rw.short_description.endswith((".", "!", "?"))
    assert rw.seo_description.endswith((".", "!", "?"))
    assert len(rw.seo_description) <= 160
    assert "developer neoliv projects" in rw.short_description.lower()
    assert "above 400" in rw.short_description.lower() or "above 400" in rw.content_html.lower()
    assert "housing plots" in rw.short_description.lower() or "housing plots" in rw.content_html.lower()
    # Exact figures preserved
    nums = extract_prose_numbers(rw.content_html)
    assert {"600", "400", "43"} <= nums


def test_long_headline_and_ellipsis_snippet_never_truncate_mid_sentence():
    rw = rewrite_and_optimize_article(
        raw_title="Maharashtra: Ratnagiri Airport Revamp Progresses, 10% Work Completed Under RCS",
        raw_summary="Swati Pandey of MADC shared an update on social media, emphasizing site oversight to ensure timely...",
        raw_html_or_text="",
        source_name="Free Press Journal",
        source_url="https://example.com/ratnagiri",
        category_name="Infrastructure Development",
        state_name="Maharashtra",
        district_name="Ratnagiri",
        country_name="India",
        country_code="IN",
    )
    # Full headline clause after comma must NOT be removed
    assert "10%" in rw.title
    assert "RCS" in rw.title
    # Incomplete ellipsis snippet must never leak as a broken sentence ending in '...'
    assert not rw.short_description.endswith("...")
    assert rw.short_description.endswith(".")
    assert "timely..." not in rw.content_html
    assert rw.seo_description.endswith(".")


def test_semicolon_headline_and_noun_launches_never_produce_rolls_out_bug():
    from app.editorial.rewriter import _token_bigram_overlap

    orig = "Indian buyers in Dubai shift towards smaller homes; ready-to-move-in properties command 28% premium over new launches"
    html_body = (
        "<article>"
        "<p>Vandana Ramnani leads the real estate vertical at Hindustan Times Digital, bringing over two decades of journalism experience.</p>"
        "<p>Indian buyers in Dubai are showing stronger preference for compact homes, with ready-to-move-in properties commanding a 28% premium over new launches.</p>"
        "<p>At the same time, property launches in emerging corridors recorded stronger absorption across 2026.</p>"
        "<p>What really powers the cloud?</p>"
        "</article>"
    )
    rw = rewrite_and_optimize_article(
        raw_title=orig,
        raw_html_or_text=html_body,
        source_name="HT Real Estate",
        source_url="https://example.com/dubai-smaller-homes",
        category_name="International",
        country_name="United Arab Emirates",
        country_code="AE",
    )
    assert "rolls out" not in rw.title.lower()
    assert "rolls out" not in rw.content_html.lower()
    assert "new offerings" in rw.title.lower()
    assert "compact residences" in rw.title.lower()
    assert "28%" in rw.title
    assert _token_bigram_overlap(orig, rw.title) < 0.45
    assert "Vandana Ramnani" not in rw.short_description
    assert "What really powers the cloud" not in rw.content_html


def test_generator_uses_custom_rewriter_with_zero_models(monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "ai_provider", "heuristic")
    monkeypatch.setattr(settings, "openai_enabled", False)
    monkeypatch.setattr(settings, "gemini_api_key", "")

    tr = TranslationResult(
        source_language="en",
        original_title="Coimbatore affordable housing corridor cleared",
        original_content=(
            "Tamil Nadu housing authorities announced plans to build a 350-crore affordable housing project "
            "near Coimbatore metro corridor. According to official estimates, homebuyers will gain 1,800 units."
        ),
        translated_title="Coimbatore affordable housing corridor cleared",
        translated_content=(
            "Tamil Nadu housing authorities announced plans to build a 350-crore affordable housing project "
            "near Coimbatore metro corridor. According to official estimates, homebuyers will gain 1,800 units."
        ),
        confidence_score=0.98,
        status="VERIFIED",
    )
    intel = IntelligenceResult(
        is_real_estate=True,
        real_estate_category="Housing Projects",
        relevance_score=0.92,
        verified_country="India",
        verified_state="Tamil Nadu",
        verified_district="Coimbatore",
        verified_city="Coimbatore",
        real_estate_impact=0.85,
        india_relevance=0.95,
        economic_impact=0.75,
        source_credibility=0.85,
        freshness=0.9,
        overall_importance=85.0,
        is_duplicate=False,
        cluster_id=None,
    )
    img = ExtractedImageResult(
        source_url="https://example.com/coimbatore.jpg",
        extraction_source="OG_IMAGE",
        mime_type="image/jpeg",
        width=1200,
        height=675,
        file_size=45000,
        image_hash="h123",
        attribution="The Hindu",
        credit="The Hindu",
        rights_status="PERMITTED",
        is_valid=True,
    )
    draft = asyncio.run(
        generate_editorial_draft(
            translation=tr,
            intelligence=intel,
            image=img,
            source_name="The Hindu",
            source_url="https://example.com/coimbatore",
        )
    )
    assert draft.is_ai_generated is False
    assert "<h2>Market &amp; Project Overview</h2>" in draft.generated_content
    assert "<h2>Key Takeaways</h2>" in draft.generated_content
    assert len(draft.seo_title) <= 68
    assert len(draft.seo_description) >= 80
    assert "Coimbatore" in draft.tags
    assert "Tamil Nadu" in draft.tags


def test_rewrite_headline_never_inserts_literal_shapes_connector():
    samples = [
        ("Noida society faces FIR over untreated sewage", "Gautam Buddha Nagar", "RERA and Legal Updates"),
        ("China property stocks jump as Politburo pledges support for housing", "Beijing", "International"),
        ("Money Market Operations as on December 07, 2026", "India", "Real Estate Finance"),
        ("Dubai real estate growth diverges as market evolves", "Dubai", "International"),
    ]
    for raw_t, loc, cat in samples:
        rw = rewrite_and_optimize_article(
            raw_title=raw_t,
            raw_summary=raw_t,
            source_name="Test Wire",
            source_url="https://example.com/no-shapes",
            category_name=cat,
            country_name="India" if loc != "Dubai" and loc != "Beijing" else "Global",
            country_code="IN",
            district_name=loc,
        )
        assert "shapes" not in rw.title.lower(), f"Unexpected 'Shapes' in rewritten title: {rw.title}"


def test_rewriter_uniqueness_and_throughput():
    import time
    from app.editorial.rewriter import _token_bigram_overlap

    cases = [
        (
            "Chennai Master Plan Gets ₹45.5 Crore Allocation",
            "CMDA confirmed that ₹45.5 crore will fund urban planning upgrades across Chennai in 2026.",
            "Chennai", "Tamil Nadu",
        ),
        (
            "German commercial property financing sentiment deteriorates in Q4",
            "In Frankfurt, institutional lenders reported tighter commercial real estate credit conditions.",
            "Frankfurt", "Hesse",
        ),
        (
            "Optimal Blue reports 15% drop in November mortgage rate locks",
            "Based on industry filings, homebuyers saw lower borrowing costs as 30-year mortgage applications fell 0.8%.",
            "New York City", "New York",
        ),
    ]
    t0 = time.perf_counter()
    for _ in range(10):
        for orig_t, orig_b, dist, st in cases:
            rw = rewrite_and_optimize_article(
                raw_title=orig_t,
                raw_summary=orig_b,
                raw_html_or_text=orig_b,
                source_name="Test Wire",
                source_url="https://example.com/unique",
                category_name="Property Market Trends",
                state_name=st,
                district_name=dist,
                country_name="India" if st == "Tamil Nadu" else "Global",
                country_code="IN" if st == "Tamil Nadu" else "US",
            )
            assert _token_bigram_overlap(orig_t, rw.title) < 0.50, f"Too much overlap: {orig_t} -> {rw.title}"
            assert extract_prose_numbers(orig_t) <= extract_prose_numbers(rw.title)
    elapsed = time.perf_counter() - t0
    assert elapsed < 3.0, f"Rewriter too slow: {elapsed:.2f}s for 30 rewrites"
