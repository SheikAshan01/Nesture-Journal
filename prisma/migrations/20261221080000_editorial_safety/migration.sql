CREATE TABLE IF NOT EXISTS "AdminRecovery" (
  "userId" TEXT PRIMARY KEY REFERENCES "User"(id) ON DELETE CASCADE,
  digest TEXT NOT NULL UNIQUE,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "accountVersion" TIMESTAMP(3) NOT NULL
);
CREATE TABLE IF NOT EXISTS "ArticleRevision" (
  id TEXT PRIMARY KEY,
  "articleId" TEXT NOT NULL REFERENCES "Article"(id) ON DELETE CASCADE,
  "savedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  snapshot JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS "ArticleRevision_articleId_savedAt_idx" ON "ArticleRevision" ("articleId","savedAt");
CREATE INDEX IF NOT EXISTS "Article_queue_idx" ON "Article" (status,"updatedDate" DESC) WHERE NOT "isDeleted";
CREATE INDEX IF NOT EXISTS "Draft_check_date_idx" ON "ContentProcessingJob" ("articleId","createdAt") WHERE "jobType"='DRAFT_CHECK';
CREATE INDEX IF NOT EXISTS "ScrapeRun_running_idx" ON "ScrapeRun" ("startedAt") WHERE status='RUNNING';
