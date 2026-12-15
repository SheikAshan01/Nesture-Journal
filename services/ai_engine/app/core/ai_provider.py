"""Centralized AI Provider client (OpenAI primary + Gemini fallback) with budget, caching & retry policies."""

import asyncio
import json
import random
import time
from dataclasses import dataclass
from typing import Any, Dict, Optional, Tuple

import httpx
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.cost_control import (
    build_cache_key,
    get_cached_ai_response,
    get_concurrency_semaphore,
    reconcile_ai_reservation,
    record_ai_ledger,
    reserve_ai_budget,
    save_cached_ai_response,
)

# Circuit breaker timestamps (epoch seconds)
_OPENAI_CIRCUIT_OPEN_UNTIL = 0.0
_OPENAI_AUTH_FAILED = False


class AIProviderError(Exception):
    """Structured AI provider error without exposing credentials."""

    def __init__(self, category: str, message: str, status_code: Optional[int] = None) -> None:
        self.category = category
        self.status_code = status_code
        super().__init__(f"[{category}] {message}")


@dataclass
class AIProviderHealth:
    provider: str
    model: str
    configured: bool
    status: str  # HEALTHY | DEGRADED | UNCONFIGURED | ERROR
    error_category: Optional[str] = None
    message: str = ""
    latency_ms: Optional[int] = None


def reset_provider_circuit_breakers() -> None:
    """Reset circuit breakers (used in unit tests or after admin key update)."""
    global _OPENAI_CIRCUIT_OPEN_UNTIL, _OPENAI_AUTH_FAILED
    _OPENAI_CIRCUIT_OPEN_UNTIL = 0.0
    _OPENAI_AUTH_FAILED = False


def _strip_json_fences(raw: str) -> str:
    text = (raw or "").strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return text


def classify_gemini_http_error(status_code: int, body_text: str) -> AIProviderError:
    lower = (body_text or "").lower()
    if status_code in (401, 403) or "api key not valid" in lower or "api_key_invalid" in lower:
        return AIProviderError("INVALID_API_KEY", "Gemini API key is invalid or unauthorized.", status_code)
    if status_code == 429 or "resource_exhausted" in lower or "quota" in lower:
        category = "QUOTA_EXCEEDED" if "quota" in lower else "RATE_LIMITED"
        return AIProviderError(category, "Gemini API rate limit or quota exceeded.", status_code)
    if status_code == 404 or "not found" in lower or "not supported" in lower:
        return AIProviderError("UNSUPPORTED_MODEL", "Configured Gemini model is unsupported or not found.", status_code)
    if status_code >= 500:
        return AIProviderError("SERVER_ERROR", f"Gemini API server error (HTTP {status_code}).", status_code)
    return AIProviderError("API_ERROR", f"Gemini API returned HTTP {status_code}.", status_code)


async def call_gemini_generate_content(
    prompt: str,
    *,
    expect_json: bool = False,
    temperature: float = 0.2,
    timeout_sec: float = 25.0,
    max_retries: int = 1,
) -> str:
    settings = get_settings()
    if not settings.gemini_api_key:
        raise AIProviderError("UNCONFIGURED", "GEMINI_API_KEY is not configured.")

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.gemini_model}:generateContent"
    headers = {
        "Content-Type": "application/json",
        "X-goog-api-key": settings.gemini_api_key,
    }
    payload: Dict[str, Any] = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": temperature,
            **({"responseMimeType": "application/json"} if expect_json else {}),
        },
    }

    last_err: Optional[AIProviderError] = None
    for attempt in range(max_retries + 1):
        try:
            async with httpx.AsyncClient(timeout=timeout_sec) as client:
                resp = await client.post(url, headers=headers, json=payload)

            if resp.status_code == 200:
                data = resp.json()
                candidates = data.get("candidates") or []
                if not candidates:
                    raise AIProviderError("EMPTY_RESPONSE", "Gemini returned no candidates.")
                parts = candidates[0].get("content", {}).get("parts") or []
                text = "".join(p.get("text", "") for p in parts).strip()
                if not text:
                    raise AIProviderError("EMPTY_RESPONSE", "Gemini returned empty text.")
                return text

            err = classify_gemini_http_error(resp.status_code, resp.text[:500])
            last_err = err
            if err.category in {"RATE_LIMITED", "SERVER_ERROR"} and attempt < max_retries:
                await asyncio.sleep(1.5 * (attempt + 1) + random.uniform(0.0, 0.4))
                continue
            raise err
        except httpx.TimeoutException:
            last_err = AIProviderError("NETWORK_TIMEOUT", f"Gemini request timed out after {timeout_sec}s.")
            if attempt < max_retries:
                await asyncio.sleep(1.5 * (attempt + 1))
                continue
            raise last_err
        except httpx.RequestError as exc:
            last_err = AIProviderError("NETWORK_ERROR", f"Network error contacting Gemini: {type(exc).__name__}")
            if attempt < max_retries:
                await asyncio.sleep(1.5 * (attempt + 1))
                continue
            raise last_err

    raise last_err or AIProviderError("UNKNOWN_ERROR", "Gemini call failed.")


async def _call_openai_json(
    prompt: str,
    *,
    model: str,
    max_output_tokens: int,
    temperature: float,
    timeout_sec: float,
    max_retries: int,
) -> Tuple[Dict[str, Any], int, int]:
    """Execute bounded OpenAI chat completion with Phase 7 retry & circuit-breaker rules."""
    global _OPENAI_CIRCUIT_OPEN_UNTIL, _OPENAI_AUTH_FAILED
    settings = get_settings()

    if _OPENAI_AUTH_FAILED:
        raise AIProviderError("INVALID_API_KEY", "OpenAI authentication previously failed (401); halted.", 401)
    if time.time() < _OPENAI_CIRCUIT_OPEN_UNTIL:
        raise AIProviderError("RATE_LIMITED", "OpenAI circuit breaker open after 429; cooling down.", 429)

    from openai import APITimeoutError, AsyncOpenAI, AuthenticationError, APIStatusError, RateLimitError

    client = AsyncOpenAI(api_key=settings.openai_api_key, timeout=timeout_sec, max_retries=0)

    for attempt in range(max_retries + 1):
        try:
            resp = await client.chat.completions.create(
                model=model,
                messages=[{"role": "user", "content": prompt}],
                response_format={"type": "json_object"},
                temperature=temperature,
                max_tokens=max_output_tokens,
            )
            raw = resp.choices[0].message.content or "{}"
            parsed = json.loads(raw)
            usage = getattr(resp, "usage", None)
            p_tok = int(getattr(usage, "prompt_tokens", 0) or 0)
            c_tok = int(getattr(usage, "completion_tokens", 0) or 0)
            return parsed, p_tok, c_tok
        except AuthenticationError:
            _OPENAI_AUTH_FAILED = True
            raise AIProviderError("INVALID_API_KEY", "OpenAI API key rejected (HTTP 401).", 401)
        except RateLimitError as exc:
            # Never retry storm on 429; open circuit breaker
            retry_after = 60.0
            try:
                hdrs = getattr(exc, "response", None) and exc.response.headers
                if hdrs and hdrs.get("retry-after"):
                    retry_after = min(300.0, max(10.0, float(hdrs.get("retry-after"))))
            except Exception:
                pass
            _OPENAI_CIRCUIT_OPEN_UNTIL = time.time() + retry_after
            raise AIProviderError("RATE_LIMITED", "OpenAI 429 rate limit or quota exhausted.", 429)
        except APITimeoutError:
            raise AIProviderError("NETWORK_TIMEOUT", f"OpenAI request timed out after {timeout_sec}s.")
        except json.JSONDecodeError:
            raise AIProviderError("INVALID_JSON", "OpenAI returned malformed JSON.")
        except APIStatusError as exc:
            code = getattr(exc, "status_code", 500)
            if code >= 500 and attempt < max_retries:
                await asyncio.sleep(1.0 * (attempt + 1) + random.uniform(0.0, 0.5))
                continue
            raise AIProviderError("SERVER_ERROR", f"OpenAI server error (HTTP {code}).", code)

    raise AIProviderError("SERVER_ERROR", "OpenAI retries exhausted.", 500)


async def generate_json_with_ai(
    prompt: str,
    *,
    operation_type: str = "GENERAL",
    db: Optional[Session] = None,
    content_hash: Optional[str] = None,
    source_language: str = "en",
    target_language: str = "en",
    article_id: Optional[str] = None,
    source_id: Optional[str] = None,
    prompt_version: str = "v1",
    schema_version: str = "v1",
    max_output_tokens: int = 900,
    temperature: float = 0.2,
    timeout_sec: float = 25.0,
) -> Optional[Dict[str, Any]]:
    """Centralized, budget-enforced, cached AI JSON gateway."""
    settings = get_settings()
    model = settings.openai_model if settings.openai_api_key else settings.gemini_model

    # 1. Persistent DB cache lookup before any budget or API call
    cache_key: Optional[str] = None
    if db is not None and content_hash:
        cache_key = build_cache_key(
            operation_type,
            content_hash,
            source_language,
            target_language,
            model,
            prompt_version=prompt_version,
            schema_version=schema_version,
        )
        cached = get_cached_ai_response(db, cache_key, article_id=article_id, source_id=source_id)
        if cached is not None:
            return cached

    # 2. Check provider configuration
    use_openai = bool(settings.openai_api_key and settings.openai_enabled and settings.ai_provider in {"auto", "openai"})
    use_gemini = bool(not use_openai and settings.gemini_api_key and settings.ai_provider in {"auto", "gemini"})
    if not use_openai and not use_gemini:
        return None

    # 3. Atomic PostgreSQL budget & per-article call limit reservation
    idem_key = f"{operation_type}:{article_id or 'anon'}:{content_hash or cache_key or 'none'}"
    is_pg = bool(db is not None and db.bind is not None and db.bind.dialect.name == "postgresql")
    decision = reserve_ai_budget(
        db,
        operation_type=operation_type,
        article_id=article_id,
        idempotency_key=idem_key,
        commit_reservation=is_pg,
    )
    if not decision.allowed:
        record_ai_ledger(
            db,
            provider="openai" if use_openai else "gemini",
            model=model,
            operation_type=operation_type,
            status=decision.status_code,
            article_id=article_id,
            source_id=source_id,
            error_category=decision.status_code,
        )
        return None

    t0 = time.time()
    sem = get_concurrency_semaphore()
    reconciled = False
    try:
        async with sem:
            if use_openai:
                data, p_tok, c_tok = await _call_openai_json(
                    prompt,
                    model=settings.openai_model,
                    max_output_tokens=max_output_tokens,
                    temperature=temperature,
                    timeout_sec=timeout_sec,
                    max_retries=settings.ai_max_retries,
                )
                latency = int((time.time() - t0) * 1000)
                actual_cost = record_ai_ledger(
                    db,
                    provider="openai",
                    model=settings.openai_model,
                    operation_type=operation_type,
                    status="SUCCESS",
                    article_id=article_id,
                    source_id=source_id,
                    prompt_tokens=p_tok,
                    completion_tokens=c_tok,
                    latency_ms=latency,
                )
                reconcile_ai_reservation(
                    db,
                    decision.reservation_id,
                    status="COMPLETED",
                    actual_usd=actual_cost,
                    commit_reconciliation=is_pg,
                )
                reconciled = True
                if db is not None and cache_key and content_hash:
                    save_cached_ai_response(
                        db,
                        cache_key=cache_key,
                        operation_type=operation_type,
                        content_hash=content_hash,
                        source_language=source_language,
                        target_language=target_language,
                        model=settings.openai_model,
                        response_data=data,
                        tokens_saved=p_tok + c_tok,
                        prompt_version=prompt_version,
                        schema_version=schema_version,
                    )
                return data

            # Gemini secondary path
            raw = await call_gemini_generate_content(
                prompt,
                expect_json=True,
                temperature=temperature,
                timeout_sec=timeout_sec,
                max_retries=settings.ai_max_retries,
            )
            data = json.loads(_strip_json_fences(raw))
            latency = int((time.time() - t0) * 1000)
            actual_cost = record_ai_ledger(
                db,
                provider="gemini",
                model=settings.gemini_model,
                operation_type=operation_type,
                status="SUCCESS",
                article_id=article_id,
                source_id=source_id,
                latency_ms=latency,
            )
            reconcile_ai_reservation(
                db,
                decision.reservation_id,
                status="COMPLETED",
                actual_usd=actual_cost,
                commit_reconciliation=is_pg,
            )
            reconciled = True
            if db is not None and cache_key and content_hash:
                save_cached_ai_response(
                    db,
                    cache_key=cache_key,
                    operation_type=operation_type,
                    content_hash=content_hash,
                    source_language=source_language,
                    target_language=target_language,
                    model=settings.gemini_model,
                    response_data=data,
                    prompt_version=prompt_version,
                    schema_version=schema_version,
                )
            return data

    except AIProviderError as exc:
        latency = int((time.time() - t0) * 1000)
        status_map = {
            "INVALID_API_KEY": "ERROR_401",
            "RATE_LIMITED": "ERROR_429",
            "QUOTA_EXCEEDED": "ERROR_429",
            "NETWORK_TIMEOUT": "ERROR_TIMEOUT",
            "INVALID_JSON": "ERROR_INVALID_JSON",
        }
        record_ai_ledger(
            db,
            provider="openai" if use_openai else "gemini",
            model=model,
            operation_type=operation_type,
            status=status_map.get(exc.category, "ERROR_5XX"),
            article_id=article_id,
            source_id=source_id,
            error_category=exc.category,
            latency_ms=latency,
        )
        reconcile_ai_reservation(
            db,
            decision.reservation_id,
            status="FAILED",
            actual_usd=0.0,
            commit_reconciliation=is_pg,
        )
        reconciled = True
        raise
    finally:
        if not reconciled:
            reconcile_ai_reservation(
                db,
                decision.reservation_id,
                status="RELEASED",
                actual_usd=0.0,
                commit_reconciliation=is_pg,
            )


async def check_ai_provider_health(live_probe: bool = False) -> AIProviderHealth:
    """Return safe AI provider health status (never exposing API keys)."""
    settings = get_settings()
    if settings.openai_api_key and settings.openai_enabled and settings.ai_provider in {"auto", "openai"}:
        if _OPENAI_AUTH_FAILED:
            return AIProviderHealth(
                provider="openai",
                model=settings.openai_model,
                configured=True,
                status="ERROR",
                error_category="INVALID_API_KEY",
                message="OpenAI authentication failed (401).",
            )
        if not live_probe:
            return AIProviderHealth(
                provider="openai",
                model=settings.openai_model,
                configured=True,
                status="HEALTHY",
                message="OpenAI provider configured.",
            )
        t0 = time.time()
        try:
            from openai import AsyncOpenAI
            client = AsyncOpenAI(api_key=settings.openai_api_key, timeout=12.0, max_retries=0)
            resp = await client.chat.completions.create(
                model=settings.openai_model,
                messages=[{"role": "user", "content": "OK"}],
                max_tokens=5,
            )
            latency = int((time.time() - t0) * 1000)
            return AIProviderHealth(
                provider="openai",
                model=settings.openai_model,
                configured=True,
                status="HEALTHY",
                message=f"OpenAI live probe succeeded ({len(resp.choices[0].message.content or '')} chars).",
                latency_ms=latency,
            )
        except Exception as exc:
            latency = int((time.time() - t0) * 1000)
            return AIProviderHealth(
                provider="openai",
                model=settings.openai_model,
                configured=True,
                status="DEGRADED",
                error_category=type(exc).__name__,
                message=f"OpenAI probe error: {type(exc).__name__}",
                latency_ms=latency,
            )

    if settings.gemini_api_key and settings.ai_provider in {"auto", "gemini"}:
        return AIProviderHealth(
            provider="gemini",
            model=settings.gemini_model,
            configured=True,
            status="HEALTHY",
            message="Gemini API key configured (X-goog-api-key).",
        )

    return AIProviderHealth(
        provider="heuristic",
        model="deterministic-fallback",
        configured=False,
        status="UNCONFIGURED",
        error_category="UNCONFIGURED",
        message="No active AI provider configured; using deterministic fallback.",
    )
