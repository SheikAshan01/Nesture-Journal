"""Centralized Multi-Process Atomic AI Budget Manager (PostgreSQL SELECT FOR UPDATE), Cache & Ledger."""

import asyncio
import hashlib
import json
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional, Tuple

from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.models import (
    AIBudgetConfig,
    AIBudgetPeriod,
    AIBudgetReservation,
    AICacheEntry,
    AIUsageLedger,
)

# Versioned official provider pricing table (USD per 1M tokens)
PRICING_VERSION = "2026-11"
MODEL_PRICING_USD_PER_1M: Dict[str, Tuple[float, float]] = {
    "gpt-4o-mini": (0.15, 0.60),
    "gpt-4o": (2.50, 10.00),
    "gemini-flash-latest": (0.10, 0.40),
}

_CONCURRENCY_SEMAPHORE: Optional[asyncio.Semaphore] = None


def get_concurrency_semaphore() -> asyncio.Semaphore:
    global _CONCURRENCY_SEMAPHORE
    settings = get_settings()
    if _CONCURRENCY_SEMAPHORE is None:
        _CONCURRENCY_SEMAPHORE = asyncio.Semaphore(max(1, settings.ai_max_concurrent_requests))
    return _CONCURRENCY_SEMAPHORE


def estimate_cost_usd(model: str, prompt_tokens: int, completion_tokens: int) -> Tuple[float, bool]:
    """Estimate cost from versioned pricing table; returns (cost_usd, cost_verified)."""
    rates = MODEL_PRICING_USD_PER_1M.get(model)
    if not rates:
        return 0.0, False
    in_rate, out_rate = rates
    cost = (max(0, prompt_tokens) * in_rate + max(0, completion_tokens) * out_rate) / 1_000_000.0
    return round(cost, 8), True


def get_or_init_budget_config(db: Session) -> AIBudgetConfig:
    settings = get_settings()
    cfg = db.query(AIBudgetConfig).filter(AIBudgetConfig.id == "default").first()
    if not cfg:
        cfg = AIBudgetConfig(
            id="default",
            aiEnabled=settings.openai_enabled,
            dailyBudgetUsd=settings.ai_daily_budget_usd,
            monthlyBudgetUsd=settings.ai_monthly_budget_usd,
            budgetSafetyPercent=settings.ai_budget_safety_percent,
            maxCallsPerArticle=settings.ai_max_calls_per_article,
        )
        db.add(cfg)
        db.flush()
    return cfg


def _is_postgres(db: Session) -> bool:
    try:
        return db.bind is not None and db.bind.dialect.name == "postgresql"
    except Exception:
        return False


def _ensure_period_row(db: Session, period_type: str, period_key: str) -> None:
    if _is_postgres(db):
        from sqlalchemy.dialects.postgresql import insert as pg_insert
        stmt = (
            pg_insert(AIBudgetPeriod)
            .values(
                id=f"bp_{uuid.uuid4().hex[:20]}",
                periodType=period_type,
                periodKey=period_key,
                spentUsd=0.0,
                reservedUsd=0.0,
                updatedAt=datetime.now(timezone.utc),
            )
            .on_conflict_do_nothing(index_elements=["periodType", "periodKey"])
        )
        db.execute(stmt)
        db.flush()
    else:
        existing = (
            db.query(AIBudgetPeriod)
            .filter(AIBudgetPeriod.periodType == period_type, AIBudgetPeriod.periodKey == period_key)
            .first()
        )
        if not existing:
            try:
                db.add(AIBudgetPeriod(periodType=period_type, periodKey=period_key, spentUsd=0.0, reservedUsd=0.0))
                db.flush()
            except IntegrityError:
                db.rollback()


def _lock_period(db: Session, period_type: str, period_key: str) -> AIBudgetPeriod:
    q = db.query(AIBudgetPeriod).filter(
        AIBudgetPeriod.periodType == period_type,
        AIBudgetPeriod.periodKey == period_key,
    )
    if _is_postgres(db):
        q = q.with_for_update()
    row = q.first()
    if not row:
        _ensure_period_row(db, period_type, period_key)
        q = db.query(AIBudgetPeriod).filter(
            AIBudgetPeriod.periodType == period_type,
            AIBudgetPeriod.periodKey == period_key,
        )
        if _is_postgres(db):
            q = q.with_for_update()
        row = q.one()
    return row


def _recover_expired_reservations(
    db: Session,
    daily_period: AIBudgetPeriod,
    monthly_period: AIBudgetPeriod,
    now: datetime,
) -> int:
    """Release expired RESERVED rows inside the locked transaction."""
    q = db.query(AIBudgetReservation).filter(
        AIBudgetReservation.status == "RESERVED",
        AIBudgetReservation.expiresAt < now,
        AIBudgetReservation.dailyPeriodKey == daily_period.periodKey,
    )
    if _is_postgres(db):
        q = q.with_for_update(skip_locked=True)
    expired_rows = q.all()
    released = 0
    for res in expired_rows:
        res.status = "RELEASED"
        res.reconciledAt = now
        daily_period.reservedUsd = round(max(0.0, daily_period.reservedUsd - res.reservedUsd), 8)
        monthly_period.reservedUsd = round(max(0.0, monthly_period.reservedUsd - res.reservedUsd), 8)
        released += 1
    return released


def build_cache_key(
    operation_type: str,
    content_hash: str,
    source_language: str,
    target_language: str,
    model: str,
    prompt_version: str = "v1",
    schema_version: str = "v1",
) -> str:
    raw = f"{operation_type}|{content_hash}|{source_language}|{target_language}|{model}|{prompt_version}|{schema_version}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def get_cached_ai_response(
    db: Optional[Session],
    cache_key: str,
    *,
    article_id: Optional[str] = None,
    source_id: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    settings = get_settings()
    if db is None or not settings.ai_cache_enabled:
        return None
    entry = db.query(AICacheEntry).filter(AICacheEntry.cacheKey == cache_key).first()
    if not entry:
        return None
    try:
        data = json.loads(entry.responseJson)
    except Exception:
        return None
    entry.hitCount += 1
    entry.lastHitAt = datetime.now(timezone.utc)
    db.add(
        AIUsageLedger(
            provider="cache",
            model=entry.model,
            operationType=entry.operationType,
            articleId=article_id,
            sourceId=source_id,
            promptTokens=0,
            completionTokens=0,
            totalTokens=0,
            estimatedCostUsd=0.0,
            costVerified=True,
            status="CACHED",
            latencyMs=0,
        )
    )
    db.flush()
    return data


def save_cached_ai_response(
    db: Optional[Session],
    *,
    cache_key: str,
    operation_type: str,
    content_hash: str,
    source_language: str,
    target_language: str,
    model: str,
    response_data: Dict[str, Any],
    tokens_saved: int = 0,
    prompt_version: str = "v1",
    schema_version: str = "v1",
) -> None:
    settings = get_settings()
    if db is None or not settings.ai_cache_enabled:
        return
    existing = db.query(AICacheEntry).filter(AICacheEntry.cacheKey == cache_key).first()
    if existing:
        return
    db.add(
        AICacheEntry(
            cacheKey=cache_key,
            operationType=operation_type,
            contentHash=content_hash,
            sourceLanguage=source_language,
            targetLanguage=target_language,
            model=model,
            promptVersion=prompt_version,
            schemaVersion=schema_version,
            responseJson=json.dumps(response_data, ensure_ascii=False),
            tokensSaved=max(0, tokens_saved),
            hitCount=0,
        )
    )
    db.flush()


@dataclass
class BudgetDecision:
    allowed: bool
    status_code: str  # ALLOWED | DISABLED_PENDING_BUDGET | BLOCKED_DISABLED | BLOCKED_BUDGET | BLOCKED_CALL_LIMIT | DUPLICATE_IDEMPOTENCY
    reason: str
    reserved_usd: float = 0.0
    reservation_id: Optional[str] = None
    idempotency_key: Optional[str] = None


def reserve_ai_budget(
    db: Optional[Session],
    *,
    operation_type: str,
    article_id: Optional[str] = None,
    estimated_reserve_usd: float = 0.002,
    idempotency_key: Optional[str] = None,
    ttl_seconds: int = 120,
    daily_period_key: Optional[str] = None,
    monthly_period_key: Optional[str] = None,
    commit_reservation: bool = False,
) -> BudgetDecision:
    """Atomically reserve AI budget using PostgreSQL transaction + SELECT FOR UPDATE."""
    settings = get_settings()

    if not settings.ai_cost_control_enabled:
        return BudgetDecision(True, "ALLOWED", "Cost control disabled")

    if not settings.openai_enabled and not settings.gemini_api_key:
        return BudgetDecision(False, "BLOCKED_DISABLED", "AI providers disabled via configuration")

    if db is None:
        if settings.ai_daily_budget_usd is None or settings.ai_monthly_budget_usd is None:
            return BudgetDecision(False, "DISABLED_PENDING_BUDGET", "Daily/Monthly budget not configured")
        return BudgetDecision(True, "ALLOWED", "OK", reserved_usd=estimated_reserve_usd)

    now = datetime.now(timezone.utc)
    d_key = daily_period_key or now.strftime("%Y-%m-%d")
    m_key = monthly_period_key or now.strftime("%Y-%m")
    idem = idempotency_key or f"{operation_type}:{article_id or 'anon'}:{uuid.uuid4().hex}"

    # Ensure period rows exist before row-locking
    _ensure_period_row(db, "DAILY", d_key)
    _ensure_period_row(db, "MONTHLY", m_key)

    # Lock in deterministic order: DAILY then MONTHLY
    daily_period = _lock_period(db, "DAILY", d_key)
    monthly_period = _lock_period(db, "MONTHLY", m_key)

    # Recover any expired reservations before evaluating headroom
    _recover_expired_reservations(db, daily_period, monthly_period, now)

    # Idempotency guard
    existing_res = db.query(AIBudgetReservation).filter(AIBudgetReservation.idempotencyKey == idem).first()
    if existing_res:
        if existing_res.status == "COMPLETED":
            return BudgetDecision(
                False,
                "DUPLICATE_IDEMPOTENCY",
                "Request already completed for idempotencyKey.",
                reservation_id=existing_res.id,
                idempotency_key=idem,
            )
        if existing_res.status == "RESERVED":
            return BudgetDecision(
                True,
                "ALLOWED",
                "Existing active reservation reused.",
                reserved_usd=existing_res.reservedUsd,
                reservation_id=existing_res.id,
                idempotency_key=idem,
            )

    cfg = get_or_init_budget_config(db)
    if not cfg.aiEnabled or not settings.openai_enabled:
        return BudgetDecision(False, "BLOCKED_DISABLED", "Emergency AI kill switch is active")

    daily_limit = cfg.dailyBudgetUsd if cfg.dailyBudgetUsd is not None else settings.ai_daily_budget_usd
    monthly_limit = cfg.monthlyBudgetUsd if cfg.monthlyBudgetUsd is not None else settings.ai_monthly_budget_usd
    if daily_limit is None or monthly_limit is None or daily_limit <= 0 or monthly_limit <= 0:
        return BudgetDecision(
            False,
            "DISABLED_PENDING_BUDGET",
            "Client-approved daily and monthly budgets must be configured before enabling AI.",
        )

    if article_id:
        calls_for_article = (
            db.query(func.count(AIUsageLedger.id))
            .filter(AIUsageLedger.articleId == article_id, AIUsageLedger.status == "SUCCESS")
            .scalar()
            or 0
        )
        max_calls = min(cfg.maxCallsPerArticle, settings.ai_max_calls_per_article)
        if calls_for_article >= max_calls:
            return BudgetDecision(
                False,
                "BLOCKED_CALL_LIMIT",
                f"Per-article AI call cap reached ({calls_for_article}/{max_calls}).",
            )

    # Also factor any historical AIUsageLedger spend for the period if period row was newly seeded
    day_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    ledger_daily = float(
        db.query(func.coalesce(func.sum(AIUsageLedger.estimatedCostUsd), 0.0))
        .filter(AIUsageLedger.createdAt >= day_start, AIUsageLedger.status == "SUCCESS")
        .scalar()
        or 0.0
    )
    ledger_monthly = float(
        db.query(func.coalesce(func.sum(AIUsageLedger.estimatedCostUsd), 0.0))
        .filter(AIUsageLedger.createdAt >= month_start, AIUsageLedger.status == "SUCCESS")
        .scalar()
        or 0.0
    )

    effective_daily_spent = max(daily_period.spentUsd, ledger_daily) if not daily_period_key else daily_period.spentUsd
    effective_monthly_spent = max(monthly_period.spentUsd, ledger_monthly) if not monthly_period_key else monthly_period.spentUsd

    if (effective_daily_spent + daily_period.reservedUsd + estimated_reserve_usd) > daily_limit:
        return BudgetDecision(
            False,
            "BLOCKED_BUDGET",
            f"Daily AI budget exhausted (${effective_daily_spent + daily_period.reservedUsd:.4f} / ${daily_limit:.2f}).",
        )
    if (effective_monthly_spent + monthly_period.reservedUsd + estimated_reserve_usd) > monthly_limit:
        return BudgetDecision(
            False,
            "BLOCKED_BUDGET",
            f"Monthly AI budget exhausted (${effective_monthly_spent + monthly_period.reservedUsd:.4f} / ${monthly_limit:.2f}).",
        )

    daily_period.reservedUsd = round(daily_period.reservedUsd + estimated_reserve_usd, 8)
    monthly_period.reservedUsd = round(monthly_period.reservedUsd + estimated_reserve_usd, 8)

    res_row = AIBudgetReservation(
        idempotencyKey=idem,
        dailyPeriodKey=d_key,
        monthlyPeriodKey=m_key,
        operationType=operation_type,
        articleId=article_id,
        reservedUsd=estimated_reserve_usd,
        actualUsd=0.0,
        status="RESERVED",
        expiresAt=now + timedelta(seconds=ttl_seconds),
    )
    db.add(res_row)
    db.flush()
    if commit_reservation:
        db.commit()

    return BudgetDecision(
        True,
        "ALLOWED",
        "Budget reserved atomically",
        reserved_usd=estimated_reserve_usd,
        reservation_id=res_row.id,
        idempotency_key=idem,
    )


def reconcile_ai_reservation(
    db: Optional[Session],
    reservation_id: Optional[str],
    *,
    status: str,  # COMPLETED | FAILED | RELEASED
    actual_usd: float = 0.0,
    commit_reconciliation: bool = False,
) -> None:
    """Idempotently reconcile a reserved budget entry after API completion or failure."""
    if db is None or not reservation_id:
        return

    q = db.query(AIBudgetReservation).filter(AIBudgetReservation.id == reservation_id)
    if _is_postgres(db):
        q = q.with_for_update()
    res_row = q.first()
    if not res_row or res_row.status != "RESERVED":
        return

    daily_period = _lock_period(db, "DAILY", res_row.dailyPeriodKey)
    monthly_period = _lock_period(db, "MONTHLY", res_row.monthlyPeriodKey)

    daily_period.reservedUsd = round(max(0.0, daily_period.reservedUsd - res_row.reservedUsd), 8)
    monthly_period.reservedUsd = round(max(0.0, monthly_period.reservedUsd - res_row.reservedUsd), 8)

    if status == "COMPLETED":
        safe_actual = max(0.0, float(actual_usd))
        daily_period.spentUsd = round(daily_period.spentUsd + safe_actual, 8)
        monthly_period.spentUsd = round(monthly_period.spentUsd + safe_actual, 8)
        res_row.actualUsd = safe_actual
        res_row.status = "COMPLETED"
    else:
        res_row.actualUsd = 0.0
        res_row.status = status if status in {"FAILED", "RELEASED"} else "RELEASED"

    res_row.reconciledAt = datetime.now(timezone.utc)
    db.flush()
    if commit_reconciliation:
        db.commit()


def release_budget_reservation(
    reserved_usd: float = 0.0,
    *,
    db: Optional[Session] = None,
    reservation_id: Optional[str] = None,
) -> None:
    """Release an unused reservation safely."""
    if db is not None and reservation_id:
        reconcile_ai_reservation(db, reservation_id, status="RELEASED", actual_usd=0.0)


def record_ai_ledger(
    db: Optional[Session],
    *,
    provider: str,
    model: str,
    operation_type: str,
    status: str,
    article_id: Optional[str] = None,
    source_id: Optional[str] = None,
    prompt_tokens: int = 0,
    completion_tokens: int = 0,
    error_category: Optional[str] = None,
    latency_ms: Optional[int] = None,
) -> float:
    if db is None:
        return 0.0
    cost, verified = estimate_cost_usd(model, prompt_tokens, completion_tokens)
    db.add(
        AIUsageLedger(
            provider=provider,
            model=model,
            operationType=operation_type,
            articleId=article_id,
            sourceId=source_id,
            promptTokens=prompt_tokens,
            completionTokens=completion_tokens,
            totalTokens=prompt_tokens + completion_tokens,
            estimatedCostUsd=cost if status == "SUCCESS" else 0.0,
            costVerified=verified,
            status=status,
            errorCategory=error_category,
            latencyMs=latency_ms,
        )
    )
    db.flush()
    return cost if status == "SUCCESS" else 0.0


def get_cost_summary(db: Session) -> Dict[str, Any]:
    """Aggregate daily/monthly requests, tokens, costs, reservations, cache hits, and budget status."""
    settings = get_settings()
    cfg = get_or_init_budget_config(db)
    now = datetime.now(timezone.utc)
    d_key = now.strftime("%Y-%m-%d")
    m_key = now.strftime("%Y-%m")
    day_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    daily_period = db.query(AIBudgetPeriod).filter(AIBudgetPeriod.periodType == "DAILY", AIBudgetPeriod.periodKey == d_key).first()
    monthly_period = db.query(AIBudgetPeriod).filter(AIBudgetPeriod.periodType == "MONTHLY", AIBudgetPeriod.periodKey == m_key).first()

    daily_requests = (
        db.query(func.count(AIUsageLedger.id))
        .filter(AIUsageLedger.createdAt >= day_start, AIUsageLedger.status == "SUCCESS")
        .scalar()
        or 0
    )
    monthly_requests = (
        db.query(func.count(AIUsageLedger.id))
        .filter(AIUsageLedger.createdAt >= month_start, AIUsageLedger.status == "SUCCESS")
        .scalar()
        or 0
    )
    ledger_daily_cost = float(
        db.query(func.coalesce(func.sum(AIUsageLedger.estimatedCostUsd), 0.0))
        .filter(AIUsageLedger.createdAt >= day_start, AIUsageLedger.status == "SUCCESS")
        .scalar()
        or 0.0
    )
    ledger_monthly_cost = float(
        db.query(func.coalesce(func.sum(AIUsageLedger.estimatedCostUsd), 0.0))
        .filter(AIUsageLedger.createdAt >= month_start, AIUsageLedger.status == "SUCCESS")
        .scalar()
        or 0.0
    )
    daily_cost = max(ledger_daily_cost, daily_period.spentUsd if daily_period else 0.0)
    monthly_cost = max(ledger_monthly_cost, monthly_period.spentUsd if monthly_period else 0.0)
    daily_reserved = daily_period.reservedUsd if daily_period else 0.0
    monthly_reserved = monthly_period.reservedUsd if monthly_period else 0.0

    prompt_tokens = int(
        db.query(func.coalesce(func.sum(AIUsageLedger.promptTokens), 0))
        .filter(AIUsageLedger.createdAt >= month_start, AIUsageLedger.status == "SUCCESS")
        .scalar()
        or 0
    )
    completion_tokens = int(
        db.query(func.coalesce(func.sum(AIUsageLedger.completionTokens), 0))
        .filter(AIUsageLedger.createdAt >= month_start, AIUsageLedger.status == "SUCCESS")
        .scalar()
        or 0
    )
    cached_responses = (
        db.query(func.count(AIUsageLedger.id))
        .filter(AIUsageLedger.createdAt >= month_start, AIUsageLedger.status == "CACHED")
        .scalar()
        or 0
    )
    failed_calls = (
        db.query(func.count(AIUsageLedger.id))
        .filter(AIUsageLedger.createdAt >= month_start, AIUsageLedger.status.like("ERROR_%"))
        .scalar()
        or 0
    )
    quota_errors = (
        db.query(func.count(AIUsageLedger.id))
        .filter(AIUsageLedger.createdAt >= month_start, AIUsageLedger.status == "ERROR_429")
        .scalar()
        or 0
    )
    blocked_calls = (
        db.query(func.count(AIUsageLedger.id))
        .filter(AIUsageLedger.createdAt >= month_start, AIUsageLedger.status.like("BLOCKED_%"))
        .scalar()
        or 0
    )

    op_rows = (
        db.query(
            AIUsageLedger.operationType,
            func.count(AIUsageLedger.id).label("cnt"),
            func.coalesce(func.sum(AIUsageLedger.totalTokens), 0).label("tok"),
            func.coalesce(func.sum(AIUsageLedger.estimatedCostUsd), 0.0).label("usd"),
        )
        .filter(AIUsageLedger.createdAt >= month_start, AIUsageLedger.status == "SUCCESS")
        .group_by(AIUsageLedger.operationType)
        .all()
    )

    daily_limit = cfg.dailyBudgetUsd if cfg.dailyBudgetUsd is not None else settings.ai_daily_budget_usd
    monthly_limit = cfg.monthlyBudgetUsd if cfg.monthlyBudgetUsd is not None else settings.ai_monthly_budget_usd

    ai_state = "ACTIVE"
    if not cfg.aiEnabled or not settings.openai_enabled:
        ai_state = "DISABLED_BY_ADMIN"
    elif daily_limit is None or monthly_limit is None:
        ai_state = "DISABLED_PENDING_BUDGET"
    elif (daily_cost + daily_reserved) >= daily_limit or (monthly_cost + monthly_reserved) >= monthly_limit:
        ai_state = "BUDGET_EXHAUSTED"

    recent_ledger = (
        db.query(AIUsageLedger)
        .order_by(AIUsageLedger.createdAt.desc())
        .limit(25)
        .all()
    )

    total_cache_denom = monthly_requests + cached_responses
    cache_hit_rate = round((cached_responses / total_cache_denom) * 100.0, 1) if total_cache_denom > 0 else 0.0

    effective_provider = (
        "heuristic"
        if (ai_state == "DISABLED_BY_ADMIN" or settings.ai_provider == "heuristic")
        else ("openai" if settings.openai_api_key else ("gemini" if settings.gemini_api_key else "heuristic"))
    )
    effective_model = (
        "deterministic-fallback"
        if effective_provider == "heuristic"
        else (settings.openai_model if effective_provider == "openai" else settings.gemini_model)
    )

    return {
        "aiEnabled": bool(cfg.aiEnabled and settings.openai_enabled),
        "aiState": ai_state,
        "provider": effective_provider,
        "model": effective_model,
        "pricingVersion": PRICING_VERSION,
        "dailyRequests": daily_requests,
        "monthlyRequests": monthly_requests,
        "dailyCostUsd": round(daily_cost, 6),
        "monthlyCostUsd": round(monthly_cost, 6),
        "dailyReservedUsd": round(daily_reserved, 6),
        "monthlyReservedUsd": round(monthly_reserved, 6),
        "dailyBudgetUsd": daily_limit,
        "monthlyBudgetUsd": monthly_limit,
        "remainingDailyUsd": round(max(0.0, (daily_limit or 0.0) - daily_cost - daily_reserved), 6),
        "remainingMonthlyUsd": round(max(0.0, (monthly_limit or 0.0) - monthly_cost - monthly_reserved), 6),
        "budgetSafetyPercent": cfg.budgetSafetyPercent,
        "maxCallsPerArticle": cfg.maxCallsPerArticle,
        "promptTokens": prompt_tokens,
        "completionTokens": completion_tokens,
        "totalTokens": prompt_tokens + completion_tokens,
        "cachedResponses": cached_responses,
        "cacheHitRate": cache_hit_rate,
        "failedCalls": failed_calls,
        "quotaErrors": quota_errors,
        "blockedCalls": blocked_calls,
        "breakdownByOperation": [
            {
                "operationType": r.operationType,
                "requests": int(r.cnt),
                "totalTokens": int(r.tok),
                "estimatedCostUsd": round(float(r.usd), 6),
            }
            for r in op_rows
        ],
        "recentUsage": [
            {
                "id": u.id,
                "provider": u.provider,
                "model": u.model,
                "operationType": u.operationType,
                "articleId": u.articleId,
                "totalTokens": u.totalTokens,
                "estimatedCostUsd": round(u.estimatedCostUsd, 6),
                "status": u.status,
                "errorCategory": u.errorCategory,
                "latencyMs": u.latencyMs,
                "createdAt": u.createdAt.isoformat(),
            }
            for u in recent_ledger
        ],
    }
