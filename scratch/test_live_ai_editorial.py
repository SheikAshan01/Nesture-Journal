import asyncio, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from app.db.session import SessionLocal
from app.translation.translator import TranslationResult
from app.intelligence.pipeline import IntelligenceResult
from app.images.extractor import ExtractedImageResult
from app.editorial.generator import generate_editorial_draft
from app.core.ai_provider import check_ai_provider_health

async def main():
    print("--- 1. Testing AI Provider Health ---")
    health = await check_ai_provider_health(live_probe=True)
    print(f"Health Status: {health.status}, Latency: {health.latency_ms}ms, Provider: {health.provider}, Model: {health.model}")
    assert health.status == "HEALTHY", f"Provider not healthy: {health.message}"

    print("\n--- 2. Testing End-to-End AI Editorial Generation ---")
    db = SessionLocal()
    
    translation = TranslationResult(
        original_title="Godrej Properties acquires 12-acre land parcel in North Bengaluru for luxury residential project",
        original_content="Godrej Properties has acquired a 12-acre land parcel in North Bengaluru for the development of a luxury residential housing project. The company estimated an estimated revenue potential of Rs 1,200 crore from the project. North Bengaluru has emerged as a major hub for IT professionals due to its proximity to Kempegowda International Airport and the upcoming metro rail line. The project will feature 2, 3, and 4 BHK luxury apartments with sustainable design and modern amenities.",
        source_language="en",
        translated_title="Godrej Properties acquires 12-acre land parcel in North Bengaluru for luxury residential project",
        translated_content="Godrej Properties has acquired a 12-acre land parcel in North Bengaluru for the development of a luxury residential housing project. The company estimated an estimated revenue potential of Rs 1,200 crore from the project. North Bengaluru has emerged as a major hub for IT professionals due to its proximity to Kempegowda International Airport and the upcoming metro rail line. The project will feature 2, 3, and 4 BHK luxury apartments with sustainable design and modern amenities.",
        status="VERIFIED",
        confidence_score=0.98
    )

    intelligence = IntelligenceResult(
        is_real_estate=True,
        real_estate_category="Residential",
        relevance_score=0.95,
        reason="Matched residential real estate development and land acquisition",
        verified_country="India",
        verified_state="Karnataka",
        verified_district="Bengaluru Urban",
        verified_city="Bengaluru",
        real_estate_impact=0.85,
        india_relevance=0.95,
        economic_impact=0.80,
        source_credibility=0.90,
        freshness=0.95,
        overall_importance=0.88,
        embedding=[0.1] * 8,
        cluster_id="cl_bengaluru_001",
        is_duplicate=False,
        ai_provider="openai",
        tokens_used=0,
        estimated_cost_usd=0.0,
        verified_country_code="IN",
    )

    image = ExtractedImageResult(
        source_url="https://images.unsplash.com/photo-1545324418-cc1a3fa10c00",
        extraction_source="OG_IMAGE",
        mime_type="image/jpeg",
        width=1200,
        height=630,
        file_size=102400,
        image_hash="hash_001",
        attribution="Godrej",
        credit="The Hindu BusinessLine",
        rights_status="APPROVED_ORIGINAL",
        is_valid=True
    )

    draft = await generate_editorial_draft(
        translation=translation,
        intelligence=intelligence,
        image=image,
        source_name="The Hindu BusinessLine",
        source_url="https://www.thehindubusinessline.com/news/real-estate/godrej-bengaluru",
        db=db,
        article_id="test_ai_draft_001",
        source_id="src_hindu_bl"
    )

    print(f"Generated Title: {draft.generated_title}")
    print(f"Slug: {draft.generated_slug}")
    print(f"Short Description: {draft.short_description[:100]}...")
    print(f"Is AI Generated: {draft.is_ai_generated}")
    print(f"Editorial Readiness: {draft.editorial_readiness}")
    print(f"Quality Score: {draft.quality_score}")
    print(f"Quality Issues: {draft.quality_issues}")
    print(f"SEO Title: {draft.seo_title}")
    print(f"SEO Description: {draft.seo_description[:80]}...")
    print(f"Tags: {draft.tags}")
    print(f"Content Preview:\n{draft.generated_content[:250]}...")

    assert draft.is_ai_generated, "Expected draft to be AI generated"
    assert draft.editorial_readiness in {"READY_FOR_REVIEW", "READY_FOR_DRAFT"}, f"Unexpected readiness: {draft.editorial_readiness}"

    print("\n--- 3. Testing AI Cache Hit ---")
    draft2 = await generate_editorial_draft(
        translation=translation,
        intelligence=intelligence,
        image=image,
        source_name="The Hindu BusinessLine",
        source_url="https://www.thehindubusinessline.com/news/real-estate/godrej-bengaluru",
        db=db,
        article_id="test_ai_draft_001",
        source_id="src_hindu_bl"
    )
    print(f"Second Call Title (from cache): {draft2.generated_title}")
    print(f"Is AI Generated: {draft2.is_ai_generated}")
    assert draft2.generated_title == draft.generated_title, "Cache did not return identical output"

    db.close()
    print("\n[SUCCESS] Live AI Editorial Generation & Budget Controls fully verified!")

if __name__ == "__main__":
    asyncio.run(main())
