import sys, os
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
from app.db.session import SessionLocal
from app.db.models import AIBudgetConfig, AIBudgetPeriod, AIUsageLedger, AICacheEntry
from sqlalchemy import func

db = SessionLocal()

cfg = db.query(AIBudgetConfig).filter(AIBudgetConfig.id == 'default').first()
print("=== AI BUDGET CONFIG ===")
if cfg:
    print(f"AI Enabled: {cfg.aiEnabled}")
    print(f"Daily Budget: ${float(cfg.dailyBudgetUsd):.2f}")
    print(f"Monthly Budget: ${float(cfg.monthlyBudgetUsd):.2f}")
    print(f"Safety Threshold: {cfg.budgetSafetyPercent}%")
    print(f"Max Calls Per Article: {cfg.maxCallsPerArticle}")
else:
    print("No default budget config found")

print("\n=== AI BUDGET PERIODS (SPENT AMOUNTS) ===")
periods = db.query(AIBudgetPeriod).order_by(AIBudgetPeriod.periodType, AIBudgetPeriod.periodKey).all()
for p in periods:
    print(f"Period: {p.periodType:8} | Key: {p.periodKey:10} | Spent: ${float(p.spentUsd):.6f} | Reserved: ${float(p.reservedUsd):.6f}")

print("\n=== AI USAGE LEDGER SUMMARY ===")
total_entries = db.query(func.count(AIUsageLedger.id)).scalar()
print(f"Total Ledger Records: {total_entries}")

by_status = db.query(AIUsageLedger.status, func.count(AIUsageLedger.id), func.sum(AIUsageLedger.totalTokens), func.sum(AIUsageLedger.estimatedCostUsd)).group_by(AIUsageLedger.status).all()
print("\nBy Call Status:")
for status, cnt, tokens, cost in by_status:
    t = tokens or 0
    c = float(cost or 0.0)
    print(f"  {status:20}: {cnt:4} calls | {t:7} tokens | ${c:.6f}")

by_op = db.query(AIUsageLedger.operationType, func.count(AIUsageLedger.id), func.sum(AIUsageLedger.totalTokens), func.sum(AIUsageLedger.estimatedCostUsd)).group_by(AIUsageLedger.operationType).all()
print("\nBy Operation Type:")
for op, cnt, tokens, cost in by_op:
    t = tokens or 0
    c = float(cost or 0.0)
    print(f"  {str(op):25}: {cnt:4} calls | {t:7} tokens | ${c:.6f}")

by_model = db.query(AIUsageLedger.model, func.count(AIUsageLedger.id), func.sum(AIUsageLedger.totalTokens), func.sum(AIUsageLedger.estimatedCostUsd)).group_by(AIUsageLedger.model).all()
print("\nBy Model:")
for m, cnt, tokens, cost in by_model:
    t = tokens or 0
    c = float(cost or 0.0)
    model_name = m or "None (Blocked/Cached)"
    print(f"  {model_name:25}: {cnt:4} calls | {t:7} tokens | ${c:.6f}")

# Successful calls in the database
success_calls = db.query(AIUsageLedger).filter(AIUsageLedger.status == 'SUCCESS').order_by(AIUsageLedger.createdAt.asc()).all()
print(f"\n=== ALL LIVE SUCCESSFUL API CALLS ===")
print(f"Count: {len(success_calls)}")
for call in success_calls:
    print(f"  - Time: {call.createdAt} | Op: {call.operationType:20} | Prompt: {call.promptTokens:4} | Comp: {call.completionTokens:4} | Total: {call.totalTokens:4} | Cost: ${float(call.estimatedCostUsd):.6f} | Latency: {call.latencyMs}ms")

caches = db.query(AICacheEntry).all()
print(f"\n=== AI CACHE STATUS ===")
print(f"Cached entries in DB: {len(caches)}")
total_hits = sum(c.hitCount for c in caches)
print(f"Total Cache Hits: {total_hits}")

db.close()
