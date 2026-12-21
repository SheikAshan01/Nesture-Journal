"""Centralized configuration for Nesture Journal India AI News Intelligence Engine."""

from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Database & Cache
    database_url: str = "postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal"
    redis_url: str = "redis://127.0.0.1:6379/0"
    use_celery_eager: bool = True  # Set false when Redis/Celery worker is running

    # Next.js Integration
    nextjs_base_url: str = "https://nesture-journalvercelapp.vercel.app"
    cors_origins: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "https://nesture-journalvercelapp.vercel.app",
    ]
    internal_api_secret: str = ""
    ai_engine_api_key: str = ""
    use_python_ai_engine: bool = True

    # AI Providers & Cost Control
    allow_external_ai: bool = False
    ai_provider: str = "heuristic"  # auto | openai | gemini | heuristic
    openai_enabled: bool = False
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    openai_embedding_model: str = "text-embedding-3-small"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-flash-latest"

    # Token & Budget Guardrails
    ai_max_calls_per_article: int = 2
    ai_max_retries: int = 1
    ai_max_concurrent_requests: int = 2
    ai_daily_budget_usd: float | None = None
    ai_monthly_budget_usd: float | None = None
    ai_budget_safety_percent: int = 80
    ai_cache_enabled: bool = True
    ai_cost_control_enabled: bool = True
    ai_max_translation_input_chars: int = 3500
    ai_max_editorial_input_chars: int = 4000
    ai_max_output_tokens_translation: int = 900
    ai_max_output_tokens_editorial: int = 1100
    ai_max_total_tokens_per_article: int = 4500

    # Licensed News APIs (optional — only active when client provides keys)
    newsapi_key: str = ""
    gnews_api_key: str = ""

    # Security & Scraping Limits
    request_timeout_sec: float = 12.0
    max_download_bytes: int = 5 * 1024 * 1024  # 5 MB
    max_redirects: int = 5
    user_agent: str = "NestureJournalIndiaBot/1.0 (+https://nesturejournal.com/editorial-policy)"
    respect_robots_txt: bool = True

    # Allowed discovery domains (SSRF defense-in-depth; extensible via NewsSource.allowedDomains)
    default_allowed_domains: List[str] = [
        "economictimes.indiatimes.com",
        "www.moneycontrol.com",
        "www.livemint.com",
        "www.business-standard.com",
        "www.thehindubusinessline.com",
        "www.thehindu.com",
        "indianexpress.com",
        "timesofindia.indiatimes.com",
        "www.hindustantimes.com",
        "www.greaterkashmir.com",
        "risingkashmir.com",
        "garhwalpost.in",
        "www.eastmojo.com",
        "nenow.in",
        "www.sentinelassam.com",
        "theshillongtimes.com",
        "morungexpress.com",
        "www.andamansheekha.com",
        "www.rbi.org.in",
        "www.constructionweekonline.in",
        "realtynmore.com",
        "propnewstime.com",
        "api.gdeltproject.org",
        "news.google.com",
        "maharera.maharashtra.gov.in",
        "rera.tn.gov.in",
        "rera.karnataka.gov.in",
        "up-rera.in",
        "mohua.gov.in",
        "lgdirectory.gov.in",
    ]

    # Importance Scoring Weights (Must sum to 1.0)
    weight_real_estate_impact: float = 0.30
    weight_india_relevance: float = 0.25
    weight_economic_impact: float = 0.20
    weight_source_credibility: float = 0.15
    weight_freshness: float = 0.10

    # Quality & Verification Thresholds
    min_relevance_score: float = 0.55
    min_translation_confidence: float = 0.72
    min_editorial_quality_score: float = 0.65
    semantic_duplicate_threshold: float = 0.86

    # Daily automation
    scrape_interval_seconds: int = 600
    lock_ttl_seconds: int = 270


@lru_cache()
def get_settings() -> Settings:
    settings = Settings()
    settings.scrape_interval_seconds = 600
    if not settings.allow_external_ai:
        settings.ai_provider = 'heuristic'
        settings.openai_enabled = False
        settings.openai_api_key = settings.gemini_api_key = ''
        settings.newsapi_key = settings.gnews_api_key = ''
    return settings
