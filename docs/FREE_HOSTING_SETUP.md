# Free Hosting Setup Guide — Nesture Journal

Your frontend is already live on **Vercel**: `https://nesture-journalvercelapp.vercel.app/`

To host the complete backend **100% Free** (no credit card / free tier):

## Recommended Free Architecture
1. **PostgreSQL Database → [Neon](https://neon.tech) (Recommended, Free Forever)** or **[Supabase](https://supabase.com)**
   - Why Neon: 500 MB free serverless Postgres that **never expires** (unlike Render's 30-day free DB), works natively with Prisma and SQLAlchemy.
2. **Python FastAPI AI & Discovery Backend (`services/ai_engine`) → [Render](https://render.com) Free Web Service** (or **Hugging Face Spaces Docker** / **Koyeb Free**)
   - Pre-configured via [`render.yaml`](../render.yaml) and [`services/ai_engine/Dockerfile`](../services/ai_engine/Dockerfile).
   - Supports dynamic `$PORT` binding and already allows CORS from `https://nesture-journalvercelapp.vercel.app`.
3. **Next.js API Routes + Frontend → [Vercel](https://vercel.com) (Free Hobby Plan)**
   - Already hosting your UI and `/api/*` endpoints. Connect the same `DATABASE_URL` and `PYTHON_AI_ENGINE_URL`.

## Step-by-Step Deployment

### Step 1: Create Free PostgreSQL on Neon
1. Sign in to **neon.tech** → Create Project (`nesture-journal`).
2. Copy the **Pooled Connection String** (`postgresql://...?sslmode=require`).
3. Push your Prisma schema from local:
   ```powershell
   $env:DATABASE_URL="YOUR_NEON_CONNECTION_STRING"
   npx prisma db push
   ```
4. (Optional) Migrate your local **9,280 sources & articles** to Neon:
   ```powershell
   pg_dump -d postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal --no-owner --no-acl -f nesture_dump.sql
   psql "YOUR_NEON_CONNECTION_STRING" -f nesture_dump.sql
   ```

### Step 2: Deploy Python Backend on Render (Free)
1. Push this repo to GitHub.
2. In **Render Dashboard** → **New +** → **Blueprint** (or **Web Service** pointing to `services/ai_engine/Dockerfile`).
3. Render automatically reads `render.yaml`. Paste your Neon `DATABASE_URL` when prompted.
4. Once live, test `https://your-service.onrender.com/health` → should return `{"status":"ok","db":"ok"}`.

### Step 3: Connect Vercel Frontend to Backend + DB
In **Vercel → Project Settings → Environment Variables** (see `.env.production.example`), set:
- `DATABASE_URL` = your Neon Postgres URL
- `APP_URL` = `https://nesture-journalvercelapp.vercel.app`
- `SESSION_SECRET` = strong random 64-char secret
- `USE_PYTHON_AI_ENGINE` = `true`
- `PYTHON_AI_ENGINE_URL` = `https://your-service.onrender.com`
- `AI_ENGINE_API_KEY` & `INTERNAL_API_SECRET` = matching values from Render
Then click **Redeploy** in Vercel.

### Step 4: Keep Free Backend Awake + Auto Collect Every 15 Minutes (Free)
Render Free sleeps after 15 minutes of inactivity. Use **[cron-job.org](https://cron-job.org)** (100% free) to ping:
1. `https://your-service.onrender.com/health` every **10 minutes** (keeps backend warm).
2. `https://nesture-journalvercelapp.vercel.app/api/sources/scrape?cron=1` every **15 minutes** (triggers news + source collection automatically).
