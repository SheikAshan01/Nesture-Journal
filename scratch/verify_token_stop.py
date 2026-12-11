import asyncio, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from app.db.session import SessionLocal
from app.translation.translator import TranslationResult
from app.intelligence.pipeline import IntelligenceResult
from app.images.extractor import ExtractedImageResult
from app.editorial.generator import generate_editorial_draft
from app.core.cost_control import reserve_ai_budget, get_or_init_budget_config
from app.core.config import get_settings
from app.db.models import AIBudgetPeriod

async def verify():
    settings = get_settings()
    db = SessionLocal()
    
    print(f"Config OPENAI_ENABLED: {settings.openai_enabled}")
    cfg = get_or_init_budget_config(db)
    print(f"DB AIBudgetConfig.aiEnabled: {cfg.aiEnabled}")
    
    # 1. Test reserve_ai_budget
    decision = reserve_ai_budget(db, operation_type="EDITORIAL_SEO")
    print(f"reserve_ai_budget decision: allowed={decision.allowed}, status={decision.status_code}, reason={decision.reason}")
    assert not decision.allowed, "AI budget reservation should be blocked!"
    assert decision.status_code == "BLOCKED_DISABLED", f"Expected BLOCKED_DISABLED, got {decision.status_code}"

    # 2. Test generate_editorial_draft fallback
    translation = TranslationResult(
        original_title="Mumbai Metro line expansion boosts Thane real estate values",
        original_content="The new Metro line connecting Thane and Mumbai has spurred a 15% increase in residential inquiries across major micro-markets. Developers report surging interest from homebuyers looking for accessible housing near transit nodes.",
        source_language="en",
        translated_title="Mumbai Metro line expansion boosts Thane real estate values",
        translated_content="The new Metro line connecting Thane and Mumbai has spurred a 15% increase in residential inquiries across major micro-markets. Developers report surging interest from homebuyers looking for accessible housing near transit nodes.",
        status="VERIFIED",
        confidence_score=0.95
    )

    intelligence = IntelligenceResult(
        is_real_estate=True,
        real_estate_category="Infrastructure",
        relevance_score=0.92,
        reason="Metro connectivity and real estate value appreciation",
        verified_country="India",
        verified_state="Maharashtra",
        verified_district="Thane",
        verified_city="Thane",
        real_estate_impact=0.85,
        india_relevance=0.95,
        economic_impact=0.80,
        source_credibility=0.90,
        freshness=0.95,
        overall_importance=0.88,
        embedding=[0.1] * 8,
        cluster_id="cl_thane_001",
        is_duplicate=False,
        ai_provider="heuristic",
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
        image_hash="hash_002",
        attribution="Nesture Desk",
        credit="Photo",
        rights_status="APPROVED_ORIGINAL",
        is_valid=True
    )

    draft = await generate_editorial_draft(
        translation=translation,
        intelligence=intelligence,
        image=image,
        source_name="Financial Express",
        source_url="https://www.financialexpress.com/thane-metro",
        db=db,
        article_id="test_no_token_001",
        source_id="src_fe"
    )

    print(f"\nDraft generated with AI disabled:")
    print(f"  Title: {draft.generated_title}")
    print(f"  Is AI Generated: {draft.is_ai_generated}")
    print(f"  Editorial Readiness: {draft.editorial_readiness}")
    print(f"  Quality Score: {draft.quality_score}")
    print(f"  Quality Issues: {draft.quality_issues}")
    assert not draft.is_ai_generated, "Expected draft to NOT use AI tokens!"

    # 3. Check spent amounts in DB
    p_today = db.query(AIBudgetPeriod).filter(AIBudgetPeriod.periodType == "DAILY", AIBudgetPeriod.periodKey == "2026-11-30").first()
    spent = float(p_today.spentUsd) if p_today else 0.0
    print(f"\nTotal spent today in DB: ${spent:.6f}")
    assert spent == 0.000218, f"Spent amount should not change! Got {spent}"

    db.close()
    print("\n[VERIFIED] Token consumption is 100% STOPPED. System is operating in $0.00 deterministic mode!")

if __name__ == "__main__":
    asyncio.run(verify())
