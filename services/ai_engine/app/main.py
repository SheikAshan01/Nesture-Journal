"""FastAPI Control & Monitoring Service for Nesture Journal India AI News Engine."""

import asyncio
import json
from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import BackgroundTasks, Depends, FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import Integer, func, text
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.ai_provider import check_ai_provider_health
from app.core.cost_control import get_cost_summary, get_or_init_budget_config
from app.core.security import verify_api_key
from app.db.models import (
    AIAnalysis,
    DiscoveryQuery,
    DistrictSourceMapping,
    EditorialGeneration,
    GeoDistrict,
    GeoState,
    NewsImageAsset,
    NewsSource,
    RawNewsItem,
    ScrapeRun,
    SourceHealth,
    TranslationRecord,
)
from app.db.session import SessionLocal, get_db
from app.geography.india_lgd import seed_india_geography
from app.orchestrator.pipeline_runner import (
    is_collection_paused,
    run_discovery_cycle,
    set_collection_paused,
)

app = FastAPI(
    title="Nesture Journal – India AI News Intelligence Engine",
    version="1.0.0",
    description="Phase 1 India-only Real Estate discovery, translation, image validation & AI editorial engine.",
)

_boot_settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=_boot_settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health_check():
    settings = get_settings()
    db_status = "ok"
    try:
        db = SessionLocal()
        try:
            db.execute(text("SELECT 1"))
        finally:
            db.close()
    except Exception:
        db_status = "error"

    return {
        "status": "ok" if db_status == "ok" else "degraded",
        "db": db_status,
        "service": "nesture-india-ai-engine",
        "phase": "INDIA_AND_WORLDWIDE",
        "intervalSeconds": 600,
        "provider": settings.ai_provider,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/api/v1/geography/sync", dependencies=[Depends(verify_api_key)])
async def sync_geography(db: Session = Depends(get_db)):
    counts = seed_india_geography(db, include_diff=True)
    return {"success": True, **counts}


def _scheduled_discovery(run_type: str, district_batch_limit: int):
    # Starlette dispatches sync background jobs to a worker thread. Synchronous
    # ORM and parsing work must not block health checks or admin requests.
    return asyncio.run(run_discovery_cycle(
        run_type=run_type, district_batch_limit=district_batch_limit, use_ai=False,
    ))


@app.post("/api/v1/scrape/run", dependencies=[Depends(verify_api_key)])
async def trigger_scrape_run(
    background_tasks: BackgroundTasks,
    run_type: str = Query(default="MANUAL"),
    district_batch_limit: int = Query(default=12, ge=1, le=100),
):
    if run_type.startswith("SCHEDULED"):
        if is_collection_paused():
            return {"status": "PAUSED"}
        background_tasks.add_task(_scheduled_discovery, run_type, district_batch_limit)
        return {"status": "QUEUED"}
    result = await run_discovery_cycle(
        run_type=run_type,
        district_batch_limit=district_batch_limit,
    )
    return result


@app.post("/api/v1/districts/retry-failed", dependencies=[Depends(verify_api_key)])
async def retry_failed_districts(
    district_batch_limit: int = Query(default=15, ge=1, le=50),
    db: Session = Depends(get_db),
):
    failed = (
        db.query(GeoDistrict)
        .filter(GeoDistrict.scanStatus.in_(["FAILED", "RETRY_SCHEDULED", "SOURCE_FAILURE"]))
        .all()
    )
    for d in failed:
        d.scanStatus = "PENDING"
        d.nextRetryAt = None
    db.commit()
    result = await run_discovery_cycle(
        run_type="RETRY_FAILED_DISTRICTS",
        district_batch_limit=district_batch_limit,
        include_national_sources=False,
        max_queries_per_district=1,
    )
    return {"resetDistricts": len(failed), **result}


@app.post("/api/v1/districts/{district_id}/retry", dependencies=[Depends(verify_api_key)])
async def retry_district(district_id: str):
    result = await run_discovery_cycle(
        run_type="RETRY",
        district_batch_limit=1,
        target_district_id=district_id,
    )
    return result


@app.post("/api/v1/states/{state_name}/retry", dependencies=[Depends(verify_api_key)])
async def retry_state(state_name: str, district_batch_limit: int = Query(default=4, ge=1, le=20)):
    result = await run_discovery_cycle(
        run_type="RETRY_STATE",
        district_batch_limit=district_batch_limit,
        target_state_name=state_name,
    )
    return result


@app.post("/api/v1/sources/{source_id}/toggle", dependencies=[Depends(verify_api_key)])
async def toggle_source(source_id: str, payload: dict, db: Session = Depends(get_db)):
    src = db.query(NewsSource).filter(NewsSource.id == source_id).first()
    if not src:
        return {"success": False, "error": "Source not found"}
    src.isEnabled = bool(payload.get("enabled", True))
    db.commit()
    return {"success": True, "id": src.id, "isEnabled": src.isEnabled}


@app.post("/api/v1/sources/{source_id}/retry", dependencies=[Depends(verify_api_key)])
async def retry_single_source(source_id: str, db: Session = Depends(get_db)):
    src = db.query(NewsSource).filter(NewsSource.id == source_id).first()
    if not src:
        return {"success": False, "error": "Source not found"}
    src.lastPolledAt = None
    if src.health:
        src.health.consecutiveFailures = 0
        src.health.status = "HEALTHY"
    db.commit()
    result = await run_discovery_cycle(
        run_type="RETRY_SOURCE",
        district_batch_limit=1,
        use_ai=False,
    )
    return {"success": True, "source": src.name, **result}


@app.post("/api/v1/sources/retry-failed", dependencies=[Depends(verify_api_key)])
async def retry_failed_sources(db: Session = Depends(get_db)):
    failed_sources = db.query(SourceHealth).filter(SourceHealth.status != "HEALTHY").all()
    for sh in failed_sources:
        sh.consecutiveFailures = 0
        sh.status = "HEALTHY"
        src = db.query(NewsSource).filter(NewsSource.id == sh.sourceId).first()
        if src:
            src.lastPolledAt = None
    db.commit()
    result = await run_discovery_cycle(run_type="RETRY_FAILED_SOURCES", district_batch_limit=3)
    return {"resetSources": len(failed_sources), **result}


@app.post("/api/v1/districts/sync-mappings", dependencies=[Depends(verify_api_key)])
async def sync_mappings(db: Session = Depends(get_db)):
    from app.discovery.district_mapping import migrate_district_statuses, sync_district_source_mappings
    from app.orchestrator.pipeline_runner import ensure_default_sources

    ensure_default_sources(db)
    mig = migrate_district_statuses(db)
    res = sync_district_source_mappings(db)
    return {"success": True, **mig, **res}


class MapDistrictSourcePayload(BaseModel):
    sourceId: str
    scope: str = "DISTRICT"


@app.post("/api/v1/districts/{district_id}/map-source", dependencies=[Depends(verify_api_key)])
async def map_district_source(
    district_id: str,
    payload: MapDistrictSourcePayload,
    db: Session = Depends(get_db),
):
    from app.db.models import DistrictSourceMapping
    from app.discovery.district_mapping import compute_district_coverage

    dist = db.query(GeoDistrict).filter(GeoDistrict.id == district_id).first()
    src = db.query(NewsSource).filter(NewsSource.id == payload.sourceId).first()
    if not dist or not src:
        return {"success": False, "error": "District or Source not found"}

    dsm = (
        db.query(DistrictSourceMapping)
        .filter(DistrictSourceMapping.districtId == dist.id, DistrictSourceMapping.sourceId == src.id)
        .first()
    )
    if dsm:
        dsm.scope = payload.scope
        dsm.isVerified = True
        dsm.verifiedAt = datetime.now(timezone.utc)
    else:
        dsm = DistrictSourceMapping(
            districtId=dist.id,
            sourceId=src.id,
            scope=payload.scope,
            supportedLanguages=json.dumps([src.language]),
            isVerified=True,
            confidence=0.85,
        )
        db.add(dsm)
    db.flush()
    div, conf, status = compute_district_coverage(db, dist)
    dist.sourceDiversityScore = div
    dist.coverageConfidence = conf
    dist.scanStatus = status
    db.commit()
    return {"success": True, "districtId": dist.id, "sourceId": src.id, "scanStatus": status, "sourceDiversityScore": div}


class CollectionTogglePayload(BaseModel):
    paused: bool


@app.post("/api/v1/collection/toggle", dependencies=[Depends(verify_api_key)])
async def toggle_collection(payload: CollectionTogglePayload):
    state = set_collection_paused(payload.paused)
    return {"success": True, "collectionPaused": state}


@app.get("/api/v1/ai-provider/health", dependencies=[Depends(verify_api_key)])
async def ai_provider_health(live: bool = Query(default=False)):
    health = await check_ai_provider_health(live_probe=live)
    return {
        "provider": health.provider,
        "model": health.model,
        "configured": health.configured,
        "status": health.status,
        "errorCategory": health.error_category,
        "message": health.message,
        "latencyMs": health.latency_ms,
    }


class BudgetConfigUpdate(BaseModel):
    aiEnabled: Optional[bool] = None
    dailyBudgetUsd: Optional[float] = None
    monthlyBudgetUsd: Optional[float] = None
    maxCallsPerArticle: Optional[int] = None
    updatedBy: Optional[str] = None


@app.post("/api/v1/cost/config", dependencies=[Depends(verify_api_key)])
async def update_cost_config(payload: BudgetConfigUpdate, db: Session = Depends(get_db)):
    cfg = get_or_init_budget_config(db)
    if payload.aiEnabled is not None:
        cfg.aiEnabled = payload.aiEnabled
    if payload.dailyBudgetUsd is not None:
        cfg.dailyBudgetUsd = max(0.0, float(payload.dailyBudgetUsd))
    if payload.monthlyBudgetUsd is not None:
        cfg.monthlyBudgetUsd = max(0.0, float(payload.monthlyBudgetUsd))
    if payload.maxCallsPerArticle is not None:
        cfg.maxCallsPerArticle = max(1, min(5, int(payload.maxCallsPerArticle)))
    if payload.updatedBy:
        cfg.updatedBy = payload.updatedBy
    db.commit()
    return {"success": True, "costControl": get_cost_summary(db)}


@app.get("/api/v1/monitoring/summary", dependencies=[Depends(verify_api_key)])
async def monitoring_summary(
    state: Optional[str] = None,
    district: Optional[str] = None,
    language: Optional[str] = None,
    category: Optional[str] = None,
    min_importance: Optional[float] = None,
    editorial_status: Optional[str] = None,
    probe_ai: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    if db.query(GeoState).count() == 0:
        seed_india_geography(db)

    total_states = db.query(GeoState).filter(GeoState.regionType == "STATE", GeoState.isActive == True).count()  # noqa: E712
    total_uts = db.query(GeoState).filter(GeoState.regionType == "UT", GeoState.isActive == True).count()  # noqa: E712
    total_districts = db.query(GeoDistrict).filter(GeoDistrict.isActive == True).count()  # noqa: E712

    scanned_ok = db.query(GeoDistrict).filter(GeoDistrict.isActive.is_(True), GeoDistrict.scanStatus.in_(["NEWS_FOUND", "COVERED"])).count()
    no_news = db.query(GeoDistrict).filter(GeoDistrict.isActive.is_(True), GeoDistrict.scanStatus == "NO_NEWS_FOUND").count()
    failed_dist = db.query(GeoDistrict).filter(GeoDistrict.isActive.is_(True), GeoDistrict.scanStatus.in_(["FAILED", "RETRY_SCHEDULED", "SOURCE_UNAVAILABLE", "SOURCE_FAILURE"])).count()

    latest_run = db.query(ScrapeRun).order_by(ScrapeRun.startedAt.desc()).first()
    recent_runs = db.query(ScrapeRun).order_by(ScrapeRun.startedAt.desc()).limit(10).all()

    raw_q = db.query(RawNewsItem)
    if language:
        raw_q = raw_q.filter(RawNewsItem.detectedLanguage == language)
    if min_importance is not None:
        raw_q = raw_q.filter(RawNewsItem.importanceScore >= min_importance)

    total_discovered = raw_q.count()
    relevant_count = raw_q.filter(RawNewsItem.isRelevant == True).count()  # noqa: E712
    duplicates_count = raw_q.filter(RawNewsItem.isDuplicate == True).count()  # noqa: E712
    translations_done = db.query(TranslationRecord).filter(TranslationRecord.sourceLanguage != "en").count()
    images_valid = db.query(NewsImageAsset).filter(NewsImageAsset.isValid == True).count()  # noqa: E712
    images_rights = db.query(NewsImageAsset).filter(NewsImageAsset.rightsStatus == "RIGHTS_REVIEW_REQUIRED").count()
    drafts_gen = db.query(EditorialGeneration).filter(EditorialGeneration.status == "SAVED_AS_DRAFT").count()
    needs_ver = db.query(EditorialGeneration).filter(EditorialGeneration.verificationStatus == "NEEDS_VERIFICATION").count()
    total_cost = db.query(func.coalesce(func.sum(AIAnalysis.estimatedCostUsd), 0.0)).scalar() or 0.0

    dist_q = (
        db.query(GeoDistrict, GeoState)
        .join(GeoState, GeoDistrict.stateId == GeoState.id)
        .filter(GeoDistrict.isActive == True, GeoState.isActive == True)  # noqa: E712
    )
    if state:
        dist_q = dist_q.filter(GeoState.name.ilike(f"%{state}%"))
    if district:
        dist_q = dist_q.filter(GeoDistrict.name.ilike(f"%{district}%"))
    # Per-district query/source count and successful discovery count
    dq_stats = (
        db.query(
            DiscoveryQuery.districtId,
            func.count(DiscoveryQuery.id).label("q_count"),
            func.coalesce(func.sum(DiscoveryQuery.hitCount), 0).label("hit_sum"),
        )
        .group_by(DiscoveryQuery.districtId)
        .all()
    )
    dq_map = {row.districtId: (int(row.q_count or 0), int(row.hit_sum or 0)) for row in dq_stats}

    raw_dist_stats = (
        db.query(
            RawNewsItem.districtId,
            func.count(RawNewsItem.id).label("raw_count"),
            func.sum(func.cast(RawNewsItem.isRelevant, Integer)).label("rel_count"),
            func.sum(func.cast(RawNewsItem.isDuplicate, Integer)).label("dup_count"),
        )
        .filter(RawNewsItem.districtId.isnot(None))
        .group_by(RawNewsItem.districtId)
        .all()
    )
    raw_dist_map = {
        row.districtId: (int(row.raw_count or 0), int(row.rel_count or 0), int(row.dup_count or 0))
        for row in raw_dist_stats
    }

    draft_dist_stats = (
        db.query(
            RawNewsItem.districtId,
            func.count(EditorialGeneration.id).label("draft_count"),
        )
        .join(EditorialGeneration, EditorialGeneration.rawItemId == RawNewsItem.id)
        .filter(RawNewsItem.districtId.isnot(None), EditorialGeneration.status == "SAVED_AS_DRAFT")
        .group_by(RawNewsItem.districtId)
        .all()
    )
    draft_dist_map = {row.districtId: int(row.draft_count or 0) for row in draft_dist_stats}

    article_dist_totals: dict = {}
    article_dist_drafts: dict = {}
    try:
        for d_name, st_val, cnt in db.execute(
            text('SELECT "districtName", status, COUNT(*) FROM "Article" WHERE "isDeleted" = false AND "districtName" IS NOT NULL GROUP BY "districtName", status')
        ).fetchall():
            if not d_name:
                continue
            key_n = str(d_name).strip().lower()
            article_dist_totals[key_n] = article_dist_totals.get(key_n, 0) + int(cnt or 0)
            if st_val in {"DRAFT", "PENDING_APPROVAL", "SCHEDULED"}:
                article_dist_drafts[key_n] = article_dist_drafts.get(key_n, 0) + int(cnt or 0)
    except Exception:
        pass

    from app.db.models import DistrictSourceMapping
    dsm_rows = (
        db.query(DistrictSourceMapping.districtId, DistrictSourceMapping.scope, DistrictSourceMapping.isVerified)
        .filter(DistrictSourceMapping.isVerified == True)  # noqa: E712
        .all()
    )
    dsm_map: dict = {}
    for did, sc, _ in dsm_rows:
        entry = dsm_map.setdefault(did, {"count": 0, "scopes": set()})
        entry["count"] += 1
        entry["scopes"].add(sc)

    district_rows = [
        {
            "id": d.id,
            "name": d.name,
            "lgdCode": d.lgdCode,
            "stateName": s.name,
            "stateCode": s.stateCode,
            "scanStatus": d.scanStatus,
            "discoveryOutcome": d.discoveryOutcome,
            "lastScannedAt": d.lastScannedAt.isoformat() if d.lastScannedAt else None,
            "lastSuccessAt": d.lastSuccessAt.isoformat() if d.lastSuccessAt else None,
            "lastNewsPublishedAt": d.lastNewsPublishedAt.isoformat() if d.lastNewsPublishedAt else None,
            "sourceCount": dsm_map.get(d.id, {}).get("count", 0) or dq_map.get(d.id, (0, 0))[0],
            "verifiedSourcesCount": dsm_map.get(d.id, {}).get("count", 0),
            "sourceScopes": sorted(list(dsm_map.get(d.id, {}).get("scopes", set()))),
            "sourceDiversityScore": d.sourceDiversityScore,
            "coverageConfidence": round(float(d.coverageConfidence or 0.0), 2),
            "successfulDiscoveryCount": max(
                dq_map.get(d.id, (0, 0))[1],
                raw_dist_map.get(d.id, (0, 0, 0))[0],
                article_dist_totals.get(d.name.strip().lower(), 0),
            ),
            "relevantCount": max(
                raw_dist_map.get(d.id, (0, 0, 0))[1],
                article_dist_totals.get(d.name.strip().lower(), 0),
            ),
            "duplicateCount": raw_dist_map.get(d.id, (0, 0, 0))[2],
            "draftCount": max(
                draft_dist_map.get(d.id, 0),
                article_dist_drafts.get(d.name.strip().lower(), 0),
            ),
            "weakSource": d.scanStatus in ("PARTIALLY_COVERED", "NEEDS_SOURCE") or (d.sourceDiversityScore or 0) < 2,
            "consecutiveFailures": d.consecutiveFailures,
            "lastError": d.lastError,
        }
        for d, s in dist_q.order_by(GeoState.name.asc(), GeoDistrict.name.asc()).limit(1000).all()
    ]

    # Build State-wise coverage matrix across all active States & UTs
    all_states = db.query(GeoState).filter(GeoState.isActive == True).order_by(GeoState.name.asc()).all()  # noqa: E712
    all_active_dists = db.query(GeoDistrict).filter(GeoDistrict.isActive == True).all()  # noqa: E712
    dists_by_state: dict = {}
    for d in all_active_dists:
        dists_by_state.setdefault(d.stateId, []).append(d)

    state_coverage = []
    for st in all_states:
        s_dists = dists_by_state.get(st.id, [])
        tot_d = len(s_dists)
        news_d = sum(1 for d in s_dists if d.scanStatus in ("NEWS_FOUND", "COVERED"))
        nonews_d = sum(1 for d in s_dists if d.scanStatus == "NO_NEWS_FOUND")
        fail_d = sum(1 for d in s_dists if d.scanStatus in {"FAILED", "RETRY_SCHEDULED", "SOURCE_FAILURE"})
        needs_d = sum(1 for d in s_dists if d.scanStatus == "NEEDS_SOURCE")
        partial_d = sum(1 for d in s_dists if d.scanStatus == "PARTIALLY_COVERED")
        covered_d = sum(1 for d in s_dists if d.scanStatus == "COVERED")
        pend_d = sum(1 for d in s_dists if d.scanStatus == "PENDING")
        verified_d = sum(1 for d in s_dists if dsm_map.get(d.id, {}).get("count", 0) > 0)
        scanned_d = news_d + nonews_d
        drafts_d = sum(
            max(draft_dist_map.get(d.id, 0), article_dist_drafts.get(d.name.strip().lower(), 0))
            for d in s_dists
        )
        last_succ = max((d.lastSuccessAt for d in s_dists if d.lastSuccessAt), default=None)
        state_coverage.append(
            {
                "id": st.id,
                "stateName": st.name,
                "stateCode": st.stateCode,
                "regionType": st.regionType,
                "totalDistricts": tot_d,
                "verifiedSourceDistricts": verified_d,
                "scannedDistricts": scanned_d,
                "pendingDistricts": pend_d,
                "needsSourceDistricts": needs_d,
                "partiallyCoveredDistricts": partial_d,
                "coveredDistricts": covered_d,
                "failedDistricts": fail_d,
                "newsFoundDistricts": news_d,
                "noNewsDistricts": nonews_d,
                "draftsGenerated": drafts_d,
                "coveragePct": round((scanned_d / tot_d) * 100, 1) if tot_d > 0 else 0.0,
                "lastSuccessAt": last_succ.isoformat() if last_succ else None,
            }
        )

    provider_health = await check_ai_provider_health(live_probe=probe_ai)
    cost_control = get_cost_summary(db)

    published_articles = 0
    pending_reviews = 0
    try:
        published_articles = int(
            db.execute(text('SELECT COUNT(*) FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false')).scalar() or 0
        )
        drafts_gen = int(
            db.execute(text('SELECT COUNT(*) FROM "Article" WHERE status IN (\'DRAFT\', \'PENDING_APPROVAL\', \'SCHEDULED\') AND "isDeleted" = false')).scalar() or 0
        )
        pending_reviews = int(
            db.execute(text('SELECT COUNT(*) FROM "Article" WHERE status IN (\'DRAFT\', \'PENDING_APPROVAL\') AND "editorialReadiness" != \'READY_FOR_PUBLICATION\' AND "isDeleted" = false')).scalar() or 0
        )
    except Exception:
        pass

    active_sources = db.query(NewsSource).filter(NewsSource.isEnabled == True).count()  # noqa: E712
    failed_sources = db.query(SourceHealth).filter(SourceHealth.status != "HEALTHY").count()
    states_with_news = (
        db.query(func.count(func.distinct(GeoDistrict.stateId)))
        .filter(GeoDistrict.scanStatus.in_(["NEWS_FOUND", "COVERED"]))
        .scalar()
        or 0
    )
    _s = get_settings()
    now = datetime.now(timezone.utc)
    next_scheduled_at = (now.replace(second=0, microsecond=0) + timedelta(minutes=10-now.minute%10)).isoformat()

    source_rows = []
    for src in db.query(NewsSource).options(joinedload(NewsSource.health)).order_by(NewsSource.name.asc()).all():
        h = src.health
        source_rows.append(
            {
                "id": src.id,
                "name": src.name,
                "sourceType": src.sourceType,
                "stateCode": src.stateCode,
                "language": src.language,
                "isEnabled": src.isEnabled,
                "lastPolledAt": src.lastPolledAt.isoformat() if src.lastPolledAt else None,
                "healthStatus": h.status if h else "UNKNOWN",
                "lastSuccessAt": h.lastSuccessAt.isoformat() if h and h.lastSuccessAt else None,
                "lastFailureAt": h.lastFailureAt.isoformat() if h and h.lastFailureAt else None,
                "lastErrorMessage": h.lastErrorMessage if h else None,
                "consecutiveFailures": h.consecutiveFailures if h else 0,
            }
        )

    # Editorial Quality & Geo-Match Audit summary
    ready_drafts = db.query(EditorialGeneration).filter(EditorialGeneration.verificationStatus == "READY_FOR_DRAFT").count()
    needs_ver_drafts = db.query(EditorialGeneration).filter(EditorialGeneration.verificationStatus == "NEEDS_VERIFICATION").count()
    det_fallbacks = (
        db.query(EditorialGeneration)
        .filter(EditorialGeneration.qualityIssues.ilike("%Deterministic fallback%"))
        .count()
    )
    unmatched_news = (
        db.query(RawNewsItem)
        .filter(RawNewsItem.isRelevant == True, RawNewsItem.districtId.is_(None))  # noqa: E712
        .count()
    )
    dup_clusters_cnt = int(
        db.query(func.count(func.distinct(RawNewsItem.clusterId)))
        .filter(RawNewsItem.isDuplicate == True, RawNewsItem.clusterId.isnot(None))  # noqa: E712
        .scalar()
        or 0
    )
    avg_match_conf = float(
        db.query(func.coalesce(func.avg(GeoDistrict.coverageConfidence), 0.0))
        .filter(GeoDistrict.isActive == True)  # noqa: E712
        .scalar()
        or 0.0
    )
    lang_rows = db.query(RawNewsItem.detectedLanguage, func.count(RawNewsItem.id)).group_by(RawNewsItem.detectedLanguage).all()
    language_breakdown = {lang: int(cnt) for lang, cnt in lang_rows if lang}

    return {
        "collectionPaused": is_collection_paused(),
        "nextScheduledAt": next_scheduled_at,
        "sources": source_rows,
        "editorialAudit": {
            "readyForDraft": ready_drafts,
            "needsVerification": needs_ver_drafts,
            "deterministicFallbacks": det_fallbacks,
            "unmatchedNews": unmatched_news,
            "duplicateClusters": dup_clusters_cnt,
            "avgMatchConfidence": round(avg_match_conf, 2),
            "languageBreakdown": language_breakdown,
        },
        "aiProviderHealth": {
            "provider": provider_health.provider,
            "model": provider_health.model,
            "configured": provider_health.configured,
            "status": provider_health.status,
            "errorCategory": provider_health.error_category,
            "message": provider_health.message,
            "latencyMs": provider_health.latency_ms,
        },
        "costControl": cost_control,
        "coverage": {
            "totalStates": total_states,
            "totalUts": total_uts,
            "statesWithNews": int(states_with_news),
            "totalDistricts": total_districts,
            "districtsWithVerifiedSources": sum(1 for d in all_active_dists if dsm_map.get(d.id, {}).get("count", 0) > 0),
            "districtsNationalOnly": sum(1 for d in all_active_dists if dsm_map.get(d.id, {}).get("scopes") == {"NATIONAL"}),
            "districtsRegionalCoverage": sum(1 for d in all_active_dists if bool(dsm_map.get(d.id, {}).get("scopes", set()) & {"STATE", "REGIONAL"})),
            "districtsLocalCoverage": sum(1 for d in all_active_dists if "DISTRICT" in dsm_map.get(d.id, {}).get("scopes", set())),
            "districtsNewsFound": scanned_ok,
            "districtsCovered": sum(1 for d in all_active_dists if d.scanStatus == "COVERED"),
            "districtsPartiallyCovered": sum(1 for d in all_active_dists if d.scanStatus == "PARTIALLY_COVERED"),
            "districtsNeedsSource": sum(1 for d in all_active_dists if d.scanStatus == "NEEDS_SOURCE"),
            "districtsNoNews": no_news,
            "districtsFailed": failed_dist,
        },
        "metrics": {
            "newsDiscovered": total_discovered,
            "relevantSelected": relevant_count,
            "irrelevantExcluded": max(0, total_discovered - relevant_count),
            "duplicatesDetected": duplicates_count,
            "regionalTranslations": translations_done,
            "imagesExtracted": images_valid,
            "imagesRightsReview": images_rights,
            "draftsGenerated": drafts_gen,
            "publishedArticles": published_articles,
            "pendingReviews": pending_reviews,
            "activeSources": active_sources,
            "failedSources": failed_sources,
            "verificationRequired": needs_ver,
            "estimatedCostUsd": round(float(total_cost), 4),
        },
        "lastRun": {
            "id": latest_run.id,
            "status": latest_run.status,
            "startedAt": latest_run.startedAt.isoformat(),
            "completedAt": latest_run.completedAt.isoformat() if latest_run.completedAt else None,
            "aiProvider": latest_run.aiProvider,
        } if latest_run else None,
        "stateCoverage": state_coverage,
        "districts": district_rows,
        "recentRuns": [
            {
                "id": r.id,
                "runType": r.runType,
                "status": r.status,
                "startedAt": r.startedAt.isoformat(),
                "draftsGenerated": r.draftsGenerated,
                "newsDiscovered": r.newsDiscovered,
            }
            for r in recent_runs
        ],
    }


@app.get("/api/v1/coverage/india")
async def india_coverage(db: Session = Depends(get_db)):
    import statistics
    from sqlalchemy import func
    from app.db.models import GeoImportLog
    total_states = db.query(func.count(GeoState.id)).filter(GeoState.isActive == True).scalar()  # noqa: E712
    state_types = dict(db.query(GeoState.regionType, func.count(GeoState.id)).filter(GeoState.isActive == True).group_by(GeoState.regionType).all())  # noqa: E712
    active_dists = db.query(GeoDistrict).filter(GeoDistrict.isActive == True).all()  # noqa: E712
    total_districts = len(active_dists)
    district_statuses = dict(db.query(GeoDistrict.scanStatus, func.count(GeoDistrict.id)).filter(GeoDistrict.isActive == True).group_by(GeoDistrict.scanStatus).all())  # noqa: E712
    district_outcomes = dict(db.query(GeoDistrict.discoveryOutcome, func.count(GeoDistrict.id)).filter(GeoDistrict.isActive == True).group_by(GeoDistrict.discoveryOutcome).all())  # noqa: E712
    total_sources = db.query(func.count(NewsSource.id)).filter(NewsSource.isEnabled == True).scalar()  # noqa: E712
    source_types = dict(db.query(NewsSource.sourceType, func.count(NewsSource.id)).filter(NewsSource.isEnabled == True).group_by(NewsSource.sourceType).all())  # noqa: E712
    total_mappings = db.query(func.count(DistrictSourceMapping.id)).scalar() or 0
    mapping_scopes = dict(db.query(DistrictSourceMapping.scope, func.count(DistrictSourceMapping.id)).group_by(DistrictSourceMapping.scope).all())

    # Exact reconciled per-district mapping statistics (fixing historical average discrepancies)
    ver_rows = dict(
        db.query(DistrictSourceMapping.districtId, func.count(DistrictSourceMapping.id))
        .filter(DistrictSourceMapping.isVerified == True)  # noqa: E712
        .group_by(DistrictSourceMapping.districtId)
        .all()
    )
    all_rows = dict(
        db.query(DistrictSourceMapping.districtId, func.count(DistrictSourceMapping.id))
        .group_by(DistrictSourceMapping.districtId)
        .all()
    )
    ver_counts = [int(ver_rows.get(d.id, 0)) for d in active_dists]
    all_counts = [int(all_rows.get(d.id, 0)) for d in active_dists]
    mapping_stats = {
        "totalVerifiedMappings": sum(ver_counts),
        "totalAllMappings": total_mappings,
        "districtsWithVerifiedSources": sum(1 for c in ver_counts if c > 0),
        "verifiedPerDistrict": {
            "min": min(ver_counts) if ver_counts else 0,
            "avg": round(sum(ver_counts) / len(ver_counts), 2) if ver_counts else 0.0,
            "median": round(statistics.median(ver_counts), 2) if ver_counts else 0.0,
            "max": max(ver_counts) if ver_counts else 0,
        },
        "allPerDistrict": {
            "min": min(all_counts) if all_counts else 0,
            "avg": round(sum(all_counts) / len(all_counts), 2) if all_counts else 0.0,
            "median": round(statistics.median(all_counts), 2) if all_counts else 0.0,
            "max": max(all_counts) if all_counts else 0,
        },
    }

    districts_scanned = sum(1 for d in active_dists if d.lastScannedAt is not None)
    districts_with_news = sum(1 for d in active_dists if d.discoveryOutcome == "NEWS_FOUND" or d.scanStatus in ("NEWS_FOUND", "COVERED", "COVERAGE_VERIFIED"))
    districts_no_news = sum(1 for d in active_dists if d.discoveryOutcome == "NO_NEWS_FOUND" or (d.discoveryOutcome != "NEWS_FOUND" and d.scanStatus == "NO_NEWS_FOUND"))
    districts_not_scanned = sum(1 for d in active_dists if d.discoveryOutcome == "NOT_SCANNED" and d.lastScannedAt is None)

    india_sources = db.query(NewsSource).options(joinedload(NewsSource.health)).order_by(NewsSource.name.asc()).all()
    health_counts: dict = {}
    for s in india_sources:
        st = s.health.status if s.health else "NEVER_TESTED"
        health_counts[st] = health_counts.get(st, 0) + 1
    latest_lgd = db.query(GeoImportLog).filter(GeoImportLog.importType == "LGD_SYNC").order_by(GeoImportLog.createdAt.desc()).first()

    return {
        "totalStates": total_states,
        "statesByType": state_types,
        "totalDistricts": total_districts,
        "districtsByStatus": district_statuses,
        "districtsByDiscoveryOutcome": district_outcomes,
        "districtsWithVerifiedSources": mapping_stats["districtsWithVerifiedSources"],
        "districtsScanned": districts_scanned,
        "districtsNotYetScanned": districts_not_scanned,
        "totalSources": total_sources,
        "totalAllSources": len(india_sources),
        "sourcesByType": source_types,
        "sourceHealthCounts": health_counts,
        "totalMappings": total_mappings,
        "mappingsByScope": mapping_scopes,
        "mappingStats": mapping_stats,
        "districtsWithNews": districts_with_news,
        "districtsNoNews": districts_no_news,
        "lgdSnapshot": json.loads(latest_lgd.details) if latest_lgd and latest_lgd.details else None,
        "sources": [
            {
                "id": s.id,
                "name": s.name,
                "sourceType": s.sourceType,
                "language": s.language,
                "stateCode": s.stateCode,
                "isEnabled": s.isEnabled,
                "robotsAllowed": s.health.robotsAllowed if s.health else s.robotsAllowed,
                "status": s.health.status if s.health else "NEVER_TESTED",
                "lastHttpStatus": s.health.lastHttpStatus if s.health else None,
                "feedItemCount": s.health.feedItemCount if s.health else 0,
                "relevantItemCount": s.health.relevantItemCount if s.health else 0,
                "totalFetched": s.health.totalFetched if s.health else 0,
                "consecutiveFailures": s.health.consecutiveFailures if s.health else 0,
                "lastSuccessAt": s.health.lastSuccessAt.isoformat() if s.health and s.health.lastSuccessAt else None,
                "lastFailureAt": s.health.lastFailureAt.isoformat() if s.health and s.health.lastFailureAt else None,
                "lastErrorMessage": s.health.lastErrorMessage if s.health else None,
            }
            for s in india_sources
        ],
    }


@app.get("/api/v1/coverage/worldwide")
async def worldwide_coverage(db: Session = Depends(get_db)):
    from app.db.models import GeoCountry, WorldwideNewsSource
    from sqlalchemy import func
    total_countries = db.query(func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).scalar()  # noqa: E712
    countries_by_continent = dict(db.query(GeoCountry.continent, func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).group_by(GeoCountry.continent).all())  # noqa: E712
    countries_by_region = dict(db.query(GeoCountry.region, func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).group_by(GeoCountry.region).all())  # noqa: E712
    countries_by_status = dict(db.query(GeoCountry.coverageStatus, func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).group_by(GeoCountry.coverageStatus).all())  # noqa: E712
    countries_by_health = dict(db.query(GeoCountry.sourceHealthStatus, func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).group_by(GeoCountry.sourceHealthStatus).all())  # noqa: E712
    countries_by_discovery = dict(db.query(GeoCountry.discoveryOutcome, func.count(GeoCountry.id)).filter(GeoCountry.isActive == True).group_by(GeoCountry.discoveryOutcome).all())  # noqa: E712
    total_sources = db.query(func.count(WorldwideNewsSource.id)).filter(WorldwideNewsSource.isEnabled == True).scalar()  # noqa: E712
    sources_by_continent = dict(db.query(WorldwideNewsSource.continent, func.count(WorldwideNewsSource.id)).filter(WorldwideNewsSource.isEnabled == True).group_by(WorldwideNewsSource.continent).all())  # noqa: E712
    sources_by_health = dict(db.query(WorldwideNewsSource.healthStatus, func.count(WorldwideNewsSource.id)).group_by(WorldwideNewsSource.healthStatus).all())
    working_sources = db.query(func.count(WorldwideNewsSource.id)).filter(WorldwideNewsSource.isEnabled == True, WorldwideNewsSource.healthStatus == "HEALTHY").scalar()  # noqa: E712
    failed_sources = db.query(func.count(WorldwideNewsSource.id)).filter(WorldwideNewsSource.healthStatus.in_(["DEGRADED", "UNAVAILABLE", "INVALID_FEED", "ROBOTS_BLOCKED"])).scalar()

    countries_rows = (
        db.query(GeoCountry)
        .filter(GeoCountry.isActive == True)  # noqa: E712
        .order_by(GeoCountry.isPrimary.desc(), GeoCountry.continent.asc(), GeoCountry.name.asc())
        .all()
    )
    src_counts_rows = (
        db.query(WorldwideNewsSource.countryId, func.count(WorldwideNewsSource.id))
        .filter(WorldwideNewsSource.countryId.isnot(None))
        .group_by(WorldwideNewsSource.countryId)
        .all()
    )
    src_count_map = {cid: int(cnt) for cid, cnt in src_counts_rows}

    ww_sources = db.query(WorldwideNewsSource).order_by(WorldwideNewsSource.continent.asc(), WorldwideNewsSource.name.asc()).all()
    country_iso_map = {c.id: c.iso2 for c in countries_rows}

    return {
        "totalCountries": total_countries,
        "countriesByContinent": countries_by_continent,
        "countriesByRegion": countries_by_region,
        "countriesByStatus": countries_by_status,
        "countriesBySourceHealth": countries_by_health,
        "countriesByDiscoveryOutcome": countries_by_discovery,
        "totalSources": total_sources,
        "totalAllSources": len(ww_sources),
        "sourcesByContinent": sources_by_continent,
        "sourcesByHealth": sources_by_health,
        "workingSources": working_sources,
        "failedSources": failed_sources,
        "countries": [
            {
                "id": c.id,
                "name": c.name,
                "iso2": c.iso2,
                "continent": c.continent,
                "region": c.region,
                "isPrimary": c.isPrimary,
                "coverageStatus": c.coverageStatus,
                "sourceHealthStatus": c.sourceHealthStatus,
                "discoveryOutcome": c.discoveryOutcome,
                "lastNewsPublishedAt": c.lastNewsPublishedAt.isoformat() if c.lastNewsPublishedAt else None,
                "sourceCount": src_count_map.get(c.id, 0),
                "lastVerifiedAt": c.lastVerifiedAt.isoformat() if c.lastVerifiedAt else None,
            }
            for c in countries_rows
        ],
        "sources": [
            {
                "id": s.id,
                "name": s.name,
                "countryIso2": country_iso_map.get(s.countryId) if s.countryId else "ZZ",
                "continent": s.continent,
                "category": s.category,
                "language": s.language,
                "isEnabled": s.isEnabled,
                "robotsAllowed": s.robotsAllowed,
                "healthStatus": s.healthStatus,
                "lastHttpStatus": s.lastHttpStatus,
                "feedItemCount": s.feedItemCount,
                "relevantItemCount": s.relevantItemCount,
                "lastSuccessAt": s.lastSuccessAt.isoformat() if s.lastSuccessAt else None,
                "consecutiveFailures": s.consecutiveFailures,
                "lastErrorMessage": s.lastErrorMessage,
            }
            for s in ww_sources
        ],
    }


@app.get("/api/v1/coverage/source-health")
async def source_health_summary(db: Session = Depends(get_db)):
    from sqlalchemy import func
    from app.db.models import WorldwideNewsSource
    health_statuses = dict(db.query(SourceHealth.status, func.count(SourceHealth.id)).group_by(SourceHealth.status).all())
    total_fetched = db.query(func.sum(SourceHealth.totalFetched)).scalar() or 0
    sources_never_fetched = db.query(func.count(SourceHealth.id)).filter(SourceHealth.totalFetched == 0).scalar()
    sources_with_failures = db.query(func.count(SourceHealth.id)).filter(SourceHealth.consecutiveFailures > 0).scalar()
    ww_health = dict(db.query(WorldwideNewsSource.healthStatus, func.count(WorldwideNewsSource.id)).group_by(WorldwideNewsSource.healthStatus).all())
    return {
        "healthStatuses": health_statuses,
        "totalItemsFetched": total_fetched,
        "sourcesNeverFetched": sources_never_fetched,
        "sourcesWithFailures": sources_with_failures,
        "worldwideHealthStatuses": ww_health,
        "worldwideWorkingSources": ww_health.get("HEALTHY", 0),
        "worldwideTotalSources": sum(ww_health.values()),
    }


@app.get("/api/v1/coverage/collection-analytics")
async def collection_analytics(db: Session = Depends(get_db)):
    from sqlalchemy import func
    total_runs = db.query(func.count(ScrapeRun.id)).scalar()
    run_statuses = dict(db.query(ScrapeRun.status, func.count(ScrapeRun.id)).group_by(ScrapeRun.status).all())
    agg = db.query(
        func.sum(ScrapeRun.newsDiscovered),
        func.sum(ScrapeRun.relevantSelected),
        func.sum(ScrapeRun.duplicatesDetected),
        func.sum(ScrapeRun.draftsGenerated),
        func.sum(ScrapeRun.estimatedCostUsd),
    ).first()
    raw_total = db.query(func.count(RawNewsItem.id)).scalar()
    raw_statuses = dict(db.query(RawNewsItem.status, func.count(RawNewsItem.id)).group_by(RawNewsItem.status).all())
    ed_statuses = dict(db.query(EditorialGeneration.status, func.count(EditorialGeneration.id)).group_by(EditorialGeneration.status).all())
    total_articles = db.execute(text('SELECT count(*) FROM "Article"')).scalar()
    article_statuses = dict(db.execute(text('SELECT status, count(*) FROM "Article" GROUP BY status')).fetchall())
    article_countries = dict(db.execute(text('SELECT COALESCE("countryCode", \'UNKNOWN\'), count(*) FROM "Article" GROUP BY "countryCode"')).fetchall())
    return {
        "totalRuns": total_runs,
        "runStatuses": run_statuses,
        "totalDiscovered": agg[0] or 0,
        "totalRelevant": agg[1] or 0,
        "totalDuplicates": agg[2] or 0,
        "totalDrafts": agg[3] or 0,
        "totalCostUsd": float(agg[4] or 0),
        "rawNewsItemsTotal": raw_total,
        "rawNewsItemStatuses": raw_statuses,
        "editorialGenerationStatuses": ed_statuses,
        "totalArticles": total_articles,
        "articleStatuses": article_statuses,
        "articleCountries": article_countries,
    }


@app.get("/api/v1/coverage/gaps")
async def coverage_gaps(db: Session = Depends(get_db)):
    from app.db.models import GeoCountry, WorldwideNewsSource, DistrictSourceMapping
    from sqlalchemy import func

    # India gaps
    districts_needs_source = db.query(GeoDistrict.name, GeoState.name).join(GeoState).filter(
        GeoDistrict.isActive == True, GeoDistrict.scanStatus == "NEEDS_SOURCE"  # noqa: E712
    ).all()
    districts_no_news = db.query(GeoDistrict.name, GeoState.name).join(GeoState).filter(
        GeoDistrict.isActive == True, GeoDistrict.scanStatus == "NO_NEWS_FOUND"  # noqa: E712
    ).all()

    # States without regional sources
    states_without_regional = []
    for state in db.query(GeoState).filter(GeoState.isActive == True).all():  # noqa: E712
        has_regional = db.query(NewsSource.id).filter(
            NewsSource.stateCode == state.stateCode, NewsSource.isEnabled == True  # noqa: E712
        ).first()
        if not has_regional:
            states_without_regional.append(state.name)

    # Countries without sources
    countries_no_sources = db.query(GeoCountry.name, GeoCountry.iso2).filter(
        GeoCountry.isActive == True,  # noqa: E712
        ~GeoCountry.id.in_(
            db.query(WorldwideNewsSource.countryId).filter(WorldwideNewsSource.countryId != None)  # noqa: E711
        )
    ).all()

    return {
        "india": {
            "districtsNeedSource": [{"district": d[0], "state": d[1]} for d in districts_needs_source],
            "districtsNoNews": [{"district": d[0], "state": d[1]} for d in districts_no_news],
            "statesWithoutRegionalSources": states_without_regional,
        },
        "worldwide": {
            "countriesWithoutSources": [{"name": c[0], "iso2": c[1]} for c in countries_no_sources],
        }
    }


@app.post("/api/v1/geography/sync-worldwide")
async def sync_worldwide(db: Session = Depends(get_db), _=Depends(verify_api_key)):
    from app.geography.worldwide_registry import seed_worldwide_countries
    from app.discovery.worldwide_sources import seed_worldwide_sources
    countries_result = seed_worldwide_countries(db)
    sources_result = seed_worldwide_sources(db)
    return {"countries": countries_result, "sources": sources_result}


@app.post("/api/v1/scrape/worldwide-validate", dependencies=[Depends(verify_api_key)])
async def validate_worldwide_sources(
    max_sources: int = Query(default=60, ge=1, le=150),
    ingest_drafts: bool = Query(default=False),
    max_items_per_source: int = Query(default=2, ge=1, le=5),
):
    from app.orchestrator.pipeline_runner import run_worldwide_validation_cycle
    return await run_worldwide_validation_cycle(
        max_sources=max_sources,
        ingest_drafts=ingest_drafts,
        max_items_per_source=max_items_per_source,
    )


@app.post("/api/v1/sources/audit-india", dependencies=[Depends(verify_api_key)])
async def audit_india_sources(
    max_sources: int = Query(default=120, ge=1, le=200),
    only_never_tested: bool = Query(default=False),
):
    from app.orchestrator.pipeline_runner import audit_and_test_all_india_sources
    return await audit_and_test_all_india_sources(
        max_sources=max_sources,
        only_never_tested=only_never_tested,
    )


class RewriteArticleRequest(BaseModel):
    raw_title: str
    raw_summary: str = ""
    raw_content: str = ""
    source_name: str = "Regional Wire"
    source_url: str = ""
    category_name: str = "Property Market Trends"
    state_name: Optional[str] = None
    district_name: Optional[str] = None
    country_name: str = "India"
    country_code: str = "IN"


@app.post("/api/v1/editorial/rewrite-article", dependencies=[Depends(verify_api_key)])
async def rewrite_article_pure_code(payload: RewriteArticleRequest):
    """Pure-code deterministic headline, body & SEO rewriter ($0.00 cost, zero external models)."""
    import httpx
    from app.editorial.rewriter import (
        extract_clean_source_paragraphs,
        fetch_source_article_text,
        rewrite_and_optimize_article,
    )

    paras, used_full = extract_clean_source_paragraphs(payload.raw_content, payload.raw_summary)
    if (not used_full or "..." in (payload.raw_content or "")) and payload.source_url.startswith("http"):
        async with httpx.AsyncClient(follow_redirects=True) as client:
            fetched_paras, fetched_full = await fetch_source_article_text(
                client, payload.source_url, payload.raw_summary
            )
            if fetched_paras and sum(len(p) for p in fetched_paras) > sum(len(p) for p in paras):
                paras = fetched_paras
                used_full = fetched_full

    rw = rewrite_and_optimize_article(
        raw_title=payload.raw_title,
        raw_summary=payload.raw_summary,
        raw_paragraphs=paras,
        source_name=payload.source_name,
        source_url=payload.source_url,
        category_name=payload.category_name,
        state_name=payload.state_name,
        district_name=payload.district_name,
        country_name=payload.country_name,
        country_code=payload.country_code,
    )
    return {
        "title": rw.title,
        "shortDescription": rw.short_description,
        "content": rw.content_html,
        "seoTitle": rw.seo_title,
        "seoDescription": rw.seo_description,
        "imageAlt": rw.image_alt,
        "tags": rw.tags,
        "readingTime": rw.reading_time,
        "wordCount": rw.word_count,
        "seoScore": rw.seo_score,
        "usedFullSource": used_full,
        "extractedSourceText": rw.extracted_source_text,
        "engine": "pure-code-rewriter",
        "costUsd": 0.0,
    }
