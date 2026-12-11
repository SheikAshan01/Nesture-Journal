"""Celery Worker & 10-Minute Beat Scheduler Configuration."""

from celery import Celery
from app.core.config import get_settings

settings = get_settings()

celery_app = Celery(
    "nesture_india_ai",
    broker=settings.redis_url,
    backend=settings.redis_url,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Kolkata",
    enable_utc=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    task_always_eager=settings.use_celery_eager,
    beat_schedule={
        "india-real-estate-10min-discovery": {
            "task": "app.celery_app.scheduled_discovery_task",
            "schedule": float(settings.scrape_interval_seconds),
            "options": {"expires": max(60, int(settings.scrape_interval_seconds) - 30)},
        },
        "worldwide-real-estate-30min-validation": {
            "task": "app.celery_app.scheduled_worldwide_validation_task",
            "schedule": 1800.0,
            "options": {"expires": 1500},
        },
    },
)


@celery_app.task(
    bind=True,
    name="app.celery_app.scheduled_discovery_task",
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_backoff_max=600,
    max_retries=3,
)
def scheduled_discovery_task(self, run_type: str = "SCHEDULED_10M", district_batch_limit: int = 12):
    from app.orchestrator.pipeline_runner import is_collection_paused, run_discovery_cycle_sync
    if run_type == "SCHEDULED_10M" and is_collection_paused():
        return {"status": "PAUSED", "message": "Automated collection paused."}
    return run_discovery_cycle_sync(run_type=run_type, district_batch_limit=district_batch_limit)


@celery_app.task(
    bind=True,
    name="app.celery_app.scheduled_worldwide_validation_task",
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_backoff_max=900,
    max_retries=2,
)
def scheduled_worldwide_validation_task(self, max_sources: int = 25, ingest_drafts: bool = True):
    import asyncio
    from app.orchestrator.pipeline_runner import DistributedRunLock, is_collection_paused, run_worldwide_validation_cycle
    if is_collection_paused():
        return {"status": "PAUSED", "message": "Automated collection paused."}
    lock = DistributedRunLock(key="nesture:ai_engine:worldwide_validation_lock", ttl=1500)
    if not lock.acquire():
        return {"status": "LOCKED_SKIPPED", "message": "Worldwide validation cycle already running."}
    try:
        return asyncio.run(run_worldwide_validation_cycle(max_sources=max_sources, ingest_drafts=ingest_drafts))
    finally:
        lock.release()


@celery_app.task(
    bind=True,
    name="app.celery_app.retry_district_task",
    autoretry_for=(Exception,),
    retry_backoff=True,
    max_retries=3,
)
def retry_district_task(self, district_id: str):
    from app.orchestrator.pipeline_runner import run_discovery_cycle_sync
    return run_discovery_cycle_sync(run_type="RETRY", district_batch_limit=1, target_district_id=district_id)
