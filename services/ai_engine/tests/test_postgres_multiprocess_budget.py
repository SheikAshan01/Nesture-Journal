"""Real PostgreSQL Multi-Process Atomic Budget Reservation Integration Tests."""

import multiprocessing
import time
from datetime import datetime, timedelta, timezone

import pytest

from app.core.cost_control import reconcile_ai_reservation, reserve_ai_budget
from app.db.models import AIBudgetConfig, AIBudgetPeriod, AIBudgetReservation
from app.db.session import SessionLocal

TEST_DAILY_KEY = "TEST-2099-01-01"
TEST_MONTHLY_KEY = "TEST-2099-01"


def _worker_reserve(idx: int, idem_key: str, reserve_usd: float, queue: multiprocessing.Queue):
    import os
    os.environ["OPENAI_ENABLED"] = "true"
    os.environ["AI_PROVIDER"] = "auto"
    from app.core.config import get_settings
    get_settings.cache_clear()
    db = SessionLocal()
    try:
        dec = reserve_ai_budget(
            db,
            operation_type="EDITORIAL_SEO",
            article_id=f"mp_art_{idx}",
            estimated_reserve_usd=reserve_usd,
            idempotency_key=idem_key,
            daily_period_key=TEST_DAILY_KEY,
            monthly_period_key=TEST_MONTHLY_KEY,
            commit_reservation=True,
        )
        queue.put((idx, dec.allowed, dec.status_code, dec.reservation_id))
    finally:
        db.close()


def _cleanup_test_rows(db):
    db.query(AIBudgetReservation).filter(AIBudgetReservation.dailyPeriodKey == TEST_DAILY_KEY).delete()
    db.query(AIBudgetPeriod).filter(AIBudgetPeriod.periodKey.in_([TEST_DAILY_KEY, TEST_MONTHLY_KEY])).delete()
    db.commit()


@pytest.fixture()
def pg_clean():
    db = SessionLocal()
    _cleanup_test_rows(db)
    # Ensure AIBudgetConfig exists without altering live $2.00 / $25.00 values
    cfg = db.query(AIBudgetConfig).filter(AIBudgetConfig.id == "default").first()
    if not cfg:
        cfg = AIBudgetConfig(id="default", aiEnabled=True, dailyBudgetUsd=2.0, monthlyBudgetUsd=25.0, maxCallsPerArticle=2)
        db.add(cfg)
    else:
        cfg.aiEnabled = True
    db.commit()
    try:
        yield db
    finally:
        _cleanup_test_rows(db)
        db.close()


def test_multiprocess_postgres_select_for_update_prevents_overspend(pg_clean):
    # 6 independent OS processes each try to reserve $0.50 against $2.00 daily limit
    # Max allowed = 4 ($2.00); 2 must be BLOCKED_BUDGET with zero overspend!
    q: multiprocessing.Queue = multiprocessing.Queue()
    procs = [
        multiprocessing.Process(
            target=_worker_reserve,
            args=(i, f"mp-idem-{i}-{time.time_ns()}", 0.50, q),
        )
        for i in range(6)
    ]
    for p in procs:
        p.start()
    for p in procs:
        p.join(timeout=15)

    results = [q.get(timeout=5) for _ in range(6)]
    allowed = [r for r in results if r[1] is True]
    blocked = [r for r in results if r[1] is False]

    assert len(allowed) == 4
    assert len(blocked) == 2
    assert all(b[2] == "BLOCKED_BUDGET" for b in blocked)

    pg_clean.expire_all()
    dp = pg_clean.query(AIBudgetPeriod).filter(AIBudgetPeriod.periodType == "DAILY", AIBudgetPeriod.periodKey == TEST_DAILY_KEY).one()
    assert dp.reservedUsd == pytest.approx(2.0, abs=1e-6)
    assert dp.spentUsd == 0.0


def test_idempotency_crash_recovery_rollback_and_reconciliation(pg_clean):
    # 1. Expired reservation (simulating worker crash after reservation) is recovered
    expired_idem = f"mp-expired-{time.time_ns()}"
    d_exp = reserve_ai_budget(
        pg_clean,
        operation_type="TRANSLATION",
        article_id="crash_1",
        estimated_reserve_usd=0.80,
        idempotency_key=expired_idem,
        ttl_seconds=-5,  # already expired
        daily_period_key=TEST_DAILY_KEY,
        monthly_period_key=TEST_MONTHLY_KEY,
        commit_reservation=True,
    )
    assert d_exp.allowed is True

    # Next reservation recovers expired $0.80 and succeeds
    ok_idem = f"mp-ok-{time.time_ns()}"
    d_ok = reserve_ai_budget(
        pg_clean,
        operation_type="EDITORIAL_SEO",
        article_id="ok_1",
        estimated_reserve_usd=0.50,
        idempotency_key=ok_idem,
        daily_period_key=TEST_DAILY_KEY,
        monthly_period_key=TEST_MONTHLY_KEY,
        commit_reservation=True,
    )
    assert d_ok.allowed is True

    pg_clean.expire_all()
    exp_row = pg_clean.query(AIBudgetReservation).filter(AIBudgetReservation.id == d_exp.reservation_id).one()
    assert exp_row.status == "RELEASED"

    # 2. Idempotent reconciliation (simulating retry after crash post-API response)
    reconcile_ai_reservation(pg_clean, d_ok.reservation_id, status="COMPLETED", actual_usd=0.12, commit_reconciliation=True)
    reconcile_ai_reservation(pg_clean, d_ok.reservation_id, status="COMPLETED", actual_usd=0.12, commit_reconciliation=True)

    dp = pg_clean.query(AIBudgetPeriod).filter(AIBudgetPeriod.periodType == "DAILY", AIBudgetPeriod.periodKey == TEST_DAILY_KEY).one()
    assert dp.spentUsd == pytest.approx(0.12, abs=1e-6)
    assert dp.reservedUsd == pytest.approx(0.0, abs=1e-6)

    # 3. Duplicate idempotency key after COMPLETED is rejected
    d_dup = reserve_ai_budget(
        pg_clean,
        operation_type="EDITORIAL_SEO",
        article_id="ok_1",
        estimated_reserve_usd=0.50,
        idempotency_key=ok_idem,
        daily_period_key=TEST_DAILY_KEY,
        monthly_period_key=TEST_MONTHLY_KEY,
        commit_reservation=True,
    )
    assert d_dup.allowed is False
    assert d_dup.status_code == "DUPLICATE_IDEMPOTENCY"

    # 4. Transaction rollback leaves reservedUsd unchanged
    d_rb = reserve_ai_budget(
        pg_clean,
        operation_type="TRANSLATION",
        article_id="rb_1",
        estimated_reserve_usd=0.30,
        idempotency_key=f"mp-rb-{time.time_ns()}",
        daily_period_key=TEST_DAILY_KEY,
        monthly_period_key=TEST_MONTHLY_KEY,
        commit_reservation=False,
    )
    assert d_rb.allowed is True
    pg_clean.rollback()

    dp_after_rb = pg_clean.query(AIBudgetPeriod).filter(AIBudgetPeriod.periodType == "DAILY", AIBudgetPeriod.periodKey == TEST_DAILY_KEY).one()
    assert dp_after_rb.reservedUsd == pytest.approx(0.0, abs=1e-6)
