# Nesture Journal – India AI News Intelligence & Editorial Engine (Phase 1)

Python-powered AI news discovery, multilingual translation, image extraction & rights validation, Real Estate intelligence scoring, semantic deduplication, and editorial draft generation service for **Nesture Journal**.

## Architecture Overview

- **Phase 1 Scope**: India Only — all **28 States**, **8 Union Territories**, and LGD-aligned districts across **16 Real Estate categories**.
- **10-Minute Automation**: Celery Beat + Celery Worker with `DistributedRunLock` (Redis in production, in-process fallback locally) and adaptive source polling.
- **Safety & Editorial Control**: All generated articles are submitted to Next.js via `POST /api/internal/ai-news/publish-draft` (`x-internal-secret`) and saved strictly as `DRAFT` — never auto-published.
- **Image Rights**: Extracts original publisher images (`Schema.org`, `og:image`, `twitter:image`, RSS enclosures) without unrelated stock fallbacks (`APPROVED_ORIGINAL`, `RIGHTS_REVIEW_REQUIRED`, `IMAGE_UNAVAILABLE`).

## Local Development (Windows / Linux)

1. Activate the virtual environment and install dependencies:
   ```powershell
   cd services\ai_engine
   .venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```
2. Copy `.env.example` to `.env` and configure `DATABASE_URL`, `AI_ENGINE_API_KEY`, `INTERNAL_API_SECRET`, and optional `OPENAI_API_KEY` / `GEMINI_API_KEY`.
3. Run the FastAPI server:
   ```powershell
   uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
   ```
4. Run the Pytest suite:
   ```powershell
   .venv\Scripts\python.exe -m pytest -v
   ```

## Production Deployment (Docker + Redis + Celery)

Start Redis, FastAPI, Celery Worker, and the 10-minute Celery Beat scheduler:
```bash
docker compose up -d --build
```

## Feature Flag & Rollback

In the root Next.js `.env`:
- `USE_PYTHON_AI_ENGINE="true"` routes `/api/sources/scrape` and the Admin UI to the Python India AI Engine.
- Set `USE_PYTHON_AI_ENGINE="false"` to immediately roll back to the legacy TypeScript RSS scraper without code changes.
