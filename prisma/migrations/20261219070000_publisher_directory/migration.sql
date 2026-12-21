CREATE TABLE IF NOT EXISTS "PropertyPublisher" (
 "domain" TEXT PRIMARY KEY,
 "name" TEXT NOT NULL,
 "nameKey" TEXT UNIQUE NOT NULL,
 "url" TEXT NOT NULL,
 "sampleUrl" TEXT UNIQUE NOT NULL,
 "headline" TEXT,
 "topic" TEXT NOT NULL,
 "edition" TEXT,
 "language" TEXT,
 "observedAt" TIMESTAMP(3) NOT NULL,
 "indexedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "evidenceCount" INT NOT NULL CHECK ("evidenceCount">0),
 "provider" TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS "PropertyPublisher_observedAt_domain_idx" ON "PropertyPublisher" ("observedAt","domain");
CREATE INDEX IF NOT EXISTS "PropertyPublisher_edition_observedAt_idx" ON "PropertyPublisher" ("edition","observedAt");
CREATE INDEX IF NOT EXISTS "Article_countryCode_status_isDeleted_relevanceStatus_idx" ON "Article" ("countryCode","status","isDeleted","relevanceStatus");
CREATE INDEX IF NOT EXISTS "NewsletterSubscriber_createdAt_id_idx" ON "NewsletterSubscriber" ("createdAt","id");
CREATE INDEX IF NOT EXISTS "NewsletterSubscriber_status_consentGiven_id_idx" ON "NewsletterSubscriber" ("status","consentGiven","id");
CREATE INDEX IF NOT EXISTS "DistrictSourceMapping_scope_districtId_sourceId_idx" ON "DistrictSourceMapping" ("scope","districtId","sourceId");
