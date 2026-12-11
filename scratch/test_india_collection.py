import asyncio, os, sys, time
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from app.orchestrator.pipeline_runner import run_discovery_cycle
from app.db.session import SessionLocal
from app.db.models import AIBudgetPeriod

async def main():
    print("Starting India News Collection Cycle (use_ai=False, 0 tokens)...")
    start = time.time()
    
    # Run discovery cycle with national + state sources + district batch
    result = await run_discovery_cycle(
        run_type="MANUAL_ALL_INDIA",
        district_batch_limit=15,
        include_national_sources=True,
        use_ai=False,
    )
    
    duration = time.time() - start
    print(f"Discovery Cycle Completed in {duration:.2f}s:")
    print(f"  Status: {result.get('status')}")
    print(f"  Run ID: {result.get('runId')}")
    print(f"  News Discovered: {result.get('newsDiscovered')}")
    print(f"  Relevant Selected: {result.get('relevantSelected')}")
    print(f"  Drafts Generated: {result.get('draftsGenerated')}")
    print(f"  Districts Scanned: {result.get('districtsScanned')}")
    print(f"  Duplicates Detected: {result.get('duplicatesDetected')}")
    
    # Check budget spend
    db = SessionLocal()
    p_today = db.query(AIBudgetPeriod).filter(AIBudgetPeriod.periodType == "DAILY", AIBudgetPeriod.periodKey == "2026-11-30").first()
    spent = float(p_today.spentUsd) if p_today else 0.0
    print(f"  Total AI Spend in DB: ${spent:.6f} (Must remain exactly $0.000218)")
    db.close()

if __name__ == "__main__":
    asyncio.run(main())
