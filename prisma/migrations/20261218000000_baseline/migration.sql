-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "avatar" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Role" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Permission" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,

    CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RolePermission" (
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,

    CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("roleId","permissionId")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Author" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "bio" TEXT,
    "avatar" TEXT,
    "roleTitle" TEXT DEFAULT 'Senior Editorial Analyst',
    "email" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Author_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "color" TEXT DEFAULT '#008F5A',
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Subcategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Subcategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tag" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Tag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArticleTag" (
    "articleId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    CONSTRAINT "ArticleTag_pkey" PRIMARY KEY ("articleId","tagId")
);

-- CreateTable
CREATE TABLE "ArticleImage" (
    "id" TEXT NOT NULL,
    "articleId" TEXT,
    "url" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "alt" TEXT,
    "caption" TEXT,
    "fileSize" INTEGER,
    "mimeType" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArticleImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Article" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "shortDescription" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "featuredImage" TEXT,
    "imageAlt" TEXT,
    "categoryId" TEXT NOT NULL,
    "subcategoryId" TEXT,
    "authorId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "publicationDate" TIMESTAMP(3),
    "updatedDate" TIMESTAMP(3) NOT NULL,
    "readingTime" INTEGER NOT NULL DEFAULT 5,
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "canonicalUrl" TEXT,
    "sourceAttribution" TEXT,
    "sourceName" TEXT,
    "sourceUrl" TEXT,
    "originalSourceTitle" TEXT,
    "originalSourceContent" TEXT,
    "sourceContentStatus" TEXT NOT NULL DEFAULT 'PARTIAL_SOURCE',
    "sourceExtractedAt" TIMESTAMP(3),
    "originalLanguage" TEXT NOT NULL DEFAULT 'en',
    "stateName" TEXT,
    "districtName" TEXT,
    "relevanceStatus" TEXT NOT NULL DEFAULT 'RELEVANT',
    "editorialReadiness" TEXT NOT NULL DEFAULT 'NEEDS_EDITORIAL_REVIEW',
    "imageStatus" TEXT NOT NULL DEFAULT 'PLACEHOLDER',
    "imageRightsStatus" TEXT NOT NULL DEFAULT 'IMAGE_UNAVAILABLE',
    "imageAttribution" TEXT,
    "factCheckStatus" TEXT NOT NULL DEFAULT 'UNCHECKED',
    "factCheckDetails" TEXT,
    "isAiGenerated" BOOLEAN NOT NULL DEFAULT false,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "isTrending" BOOLEAN NOT NULL DEFAULT false,
    "isBreaking" BOOLEAN NOT NULL DEFAULT false,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "countryCode" TEXT,
    "continent" TEXT,
    "realEstateCategory" TEXT,
    "priorityLevel" INTEGER NOT NULL DEFAULT 5,

    CONSTRAINT "Article_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContentSource" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL DEFAULT 'NEWS_PORTAL',
    "category" TEXT,
    "description" TEXT,
    "countryName" TEXT,
    "stateName" TEXT,
    "districtName" TEXT,
    "articleCount" INTEGER NOT NULL DEFAULT 0,
    "lastSyncAt" TIMESTAMP(3),
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContentSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NavbarItem" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "href" TEXT NOT NULL,
    "categorySlug" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "isVisible" BOOLEAN NOT NULL DEFAULT true,
    "isExternal" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NavbarItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContentProcessingJob" (
    "id" TEXT NOT NULL,
    "articleId" TEXT,
    "jobType" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "result" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContentProcessingJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScheduledPost" (
    "id" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "scheduledFor" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScheduledPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SEOSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "siteTitle" TEXT NOT NULL DEFAULT 'Nesture Journal | Real Estate News, Insights & Market Intelligence',
    "siteDescription" TEXT NOT NULL DEFAULT 'In-depth news, market trends, policy updates and expert insights from India and around the world.',
    "defaultOgImage" TEXT,
    "robotsDirectives" TEXT NOT NULL DEFAULT 'User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/
Sitemap: http://localhost:3000/sitemap.xml',
    "googleSiteVerification" TEXT,
    "canonicalDomain" TEXT NOT NULL DEFAULT 'http://localhost:3000',
    "structuredDataOrg" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SEOSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketData" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "currentValue" DOUBLE PRECISION NOT NULL,
    "previousValue" DOUBLE PRECISION,
    "change" DOUBLE PRECISION NOT NULL,
    "percentChange" DOUBLE PRECISION NOT NULL,
    "period" TEXT NOT NULL DEFAULT 'Daily',
    "dataPoints" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketData_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsEvent" (
    "id" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "articleId" TEXT,
    "categoryId" TEXT,
    "referrer" TEXT,
    "userAgent" TEXT,
    "ipHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalyticsEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SearchLog" (
    "id" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "resultCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SearchLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NewsletterSubscriber" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "token" TEXT NOT NULL,
    "consentGiven" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NewsletterSubscriber_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SiteSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "siteName" TEXT NOT NULL DEFAULT 'Nesture Journal',
    "tagline" TEXT NOT NULL DEFAULT 'Real Estate News, Insights & Markets',
    "logoUrl" TEXT,
    "contactEmail" TEXT NOT NULL DEFAULT 'editor@nesturejournal.com',
    "contactPhone" TEXT DEFAULT '+91 (0) 11 4567 8900',
    "contactAddress" TEXT DEFAULT 'Editorial Towers, Connaught Place, New Delhi 110001, India',
    "socialLinks" TEXT,
    "footerText" TEXT,
    "breakingNewsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "realtyStocksEnabled" BOOLEAN NOT NULL DEFAULT true,
    "themeConfig" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "details" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GeoState" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "stateCode" TEXT NOT NULL,
    "lgdCode" TEXT NOT NULL,
    "regionType" TEXT NOT NULL DEFAULT 'STATE',
    "aliases" TEXT,
    "localNames" TEXT,
    "transliterations" TEXT,
    "primaryLanguages" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastVerifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GeoState_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GeoDistrict" (
    "id" TEXT NOT NULL,
    "stateId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "lgdCode" TEXT NOT NULL,
    "aliases" TEXT,
    "localNames" TEXT,
    "transliterations" TEXT,
    "majorCities" TEXT,
    "scanStatus" TEXT NOT NULL DEFAULT 'NEEDS_SOURCE',
    "discoveryOutcome" TEXT NOT NULL DEFAULT 'NOT_SCANNED',
    "sourceDiversityScore" INTEGER NOT NULL DEFAULT 0,
    "coverageConfidence" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "lastScannedAt" TIMESTAMP(3),
    "lastSuccessAt" TIMESTAMP(3),
    "lastNewsPublishedAt" TIMESTAMP(3),
    "nextRetryAt" TIMESTAMP(3),
    "consecutiveFailures" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "geoMatchEvidence" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastVerifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GeoDistrict_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NewsSource" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "baseUrl" TEXT NOT NULL,
    "feedUrl" TEXT,
    "sourceType" TEXT NOT NULL DEFAULT 'RSS',
    "allowedDomains" TEXT,
    "language" TEXT NOT NULL DEFAULT 'en',
    "stateCode" TEXT,
    "credibilityScore" DOUBLE PRECISION NOT NULL DEFAULT 0.8,
    "pollIntervalMinutes" INTEGER NOT NULL DEFAULT 10,
    "rateLimitPerMinute" INTEGER NOT NULL DEFAULT 30,
    "robotsAllowed" BOOLEAN NOT NULL DEFAULT true,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "lastPolledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "countryCode" TEXT,
    "category" TEXT DEFAULT 'GENERAL',

    CONSTRAINT "NewsSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DistrictSourceMapping" (
    "id" TEXT NOT NULL,
    "districtId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "scope" TEXT NOT NULL DEFAULT 'STATE',
    "supportedLanguages" TEXT,
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastFetchedAt" TIMESTAMP(3),
    "lastMatchedAt" TIMESTAMP(3),
    "matchCount" INTEGER NOT NULL DEFAULT 0,
    "failureCount" INTEGER NOT NULL DEFAULT 0,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.75,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DistrictSourceMapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SourceHealth" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NEVER_TESTED',
    "lastSuccessAt" TIMESTAMP(3),
    "lastFailureAt" TIMESTAMP(3),
    "lastHttpStatus" INTEGER,
    "lastErrorMessage" TEXT,
    "consecutiveFailures" INTEGER NOT NULL DEFAULT 0,
    "avgLatencyMs" INTEGER NOT NULL DEFAULT 0,
    "totalFetched" INTEGER NOT NULL DEFAULT 0,
    "feedItemCount" INTEGER NOT NULL DEFAULT 0,
    "relevantItemCount" INTEGER NOT NULL DEFAULT 0,
    "robotsAllowed" BOOLEAN NOT NULL DEFAULT true,
    "etag" TEXT,
    "lastModified" TEXT,
    "cooldownUntil" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SourceHealth_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoveryQuery" (
    "id" TEXT NOT NULL,
    "districtId" TEXT,
    "language" TEXT NOT NULL DEFAULT 'en',
    "templateKey" TEXT NOT NULL,
    "queryText" TEXT NOT NULL,
    "lastExecutedAt" TIMESTAMP(3),
    "nextRunAt" TIMESTAMP(3),
    "hitCount" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiscoveryQuery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScrapeRun" (
    "id" TEXT NOT NULL,
    "runType" TEXT NOT NULL DEFAULT 'SCHEDULED_10M',
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "totalStates" INTEGER NOT NULL DEFAULT 0,
    "totalDistricts" INTEGER NOT NULL DEFAULT 0,
    "districtsScanned" INTEGER NOT NULL DEFAULT 0,
    "districtsNoNews" INTEGER NOT NULL DEFAULT 0,
    "districtsFailed" INTEGER NOT NULL DEFAULT 0,
    "newsDiscovered" INTEGER NOT NULL DEFAULT 0,
    "relevantSelected" INTEGER NOT NULL DEFAULT 0,
    "duplicatesDetected" INTEGER NOT NULL DEFAULT 0,
    "translationsDone" INTEGER NOT NULL DEFAULT 0,
    "imagesExtracted" INTEGER NOT NULL DEFAULT 0,
    "imagesRightsReview" INTEGER NOT NULL DEFAULT 0,
    "draftsGenerated" INTEGER NOT NULL DEFAULT 0,
    "verificationRequired" INTEGER NOT NULL DEFAULT 0,
    "aiProvider" TEXT,
    "estimatedCostUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "errorLog" TEXT,

    CONSTRAINT "ScrapeRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NewsStoryCluster" (
    "id" TEXT NOT NULL,
    "canonicalTitle" TEXT NOT NULL,
    "primaryUrl" TEXT NOT NULL,
    "centroidEmbedding" TEXT,
    "storyCount" INTEGER NOT NULL DEFAULT 1,
    "importanceScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NewsStoryCluster_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RawNewsItem" (
    "id" TEXT NOT NULL,
    "scrapeRunId" TEXT,
    "sourceId" TEXT,
    "districtId" TEXT,
    "clusterId" TEXT,
    "sourceUrl" TEXT NOT NULL,
    "canonicalUrl" TEXT,
    "title" TEXT NOT NULL,
    "rawContent" TEXT,
    "rawSnippet" TEXT,
    "detectedLanguage" TEXT NOT NULL DEFAULT 'en',
    "publishedAt" TIMESTAMP(3),
    "discoveredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "contentHash" TEXT,
    "isDuplicate" BOOLEAN NOT NULL DEFAULT false,
    "isRelevant" BOOLEAN NOT NULL DEFAULT false,
    "relevanceReason" TEXT,
    "importanceScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'DISCOVERED',

    CONSTRAINT "RawNewsItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TranslationRecord" (
    "id" TEXT NOT NULL,
    "rawItemId" TEXT NOT NULL,
    "sourceLanguage" TEXT NOT NULL,
    "targetLanguage" TEXT NOT NULL DEFAULT 'en',
    "originalTitle" TEXT NOT NULL,
    "originalContent" TEXT,
    "translatedTitle" TEXT NOT NULL,
    "translatedContent" TEXT,
    "confidenceScore" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "glossaryTermsUsed" TEXT,
    "verificationIssues" TEXT,
    "status" TEXT NOT NULL DEFAULT 'VERIFIED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TranslationRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NewsImageAsset" (
    "id" TEXT NOT NULL,
    "rawItemId" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "storedUrl" TEXT,
    "extractionSource" TEXT,
    "mimeType" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "fileSize" INTEGER,
    "imageHash" TEXT,
    "attribution" TEXT,
    "credit" TEXT,
    "rightsStatus" TEXT NOT NULL DEFAULT 'IMAGE_UNAVAILABLE',
    "isValid" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NewsImageAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIAnalysis" (
    "id" TEXT NOT NULL,
    "rawItemId" TEXT NOT NULL,
    "isRealEstate" BOOLEAN NOT NULL DEFAULT false,
    "realEstateCategory" TEXT,
    "relevanceScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "verifiedCountry" TEXT DEFAULT 'India',
    "verifiedState" TEXT,
    "verifiedDistrict" TEXT,
    "verifiedCity" TEXT,
    "realEstateImpactScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "indiaRelevanceScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "economicImpactScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sourceCredibilityScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "freshnessScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "overallImportanceScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "embeddingVector" TEXT,
    "aiProvider" TEXT,
    "tokensUsed" INTEGER NOT NULL DEFAULT 0,
    "estimatedCostUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AIAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EditorialGeneration" (
    "id" TEXT NOT NULL,
    "rawItemId" TEXT NOT NULL,
    "articleId" TEXT,
    "generatedTitle" TEXT NOT NULL,
    "generatedSlug" TEXT NOT NULL,
    "shortDescription" TEXT NOT NULL,
    "generatedContent" TEXT NOT NULL,
    "seoTitle" TEXT NOT NULL,
    "seoDescription" TEXT NOT NULL,
    "categoryName" TEXT NOT NULL,
    "tags" TEXT,
    "qualityScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "qualityIssues" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'READY_FOR_DRAFT',
    "status" TEXT NOT NULL DEFAULT 'SAVED_AS_DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EditorialGeneration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIBudgetConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "aiEnabled" BOOLEAN NOT NULL DEFAULT true,
    "dailyBudgetUsd" DOUBLE PRECISION,
    "monthlyBudgetUsd" DOUBLE PRECISION,
    "budgetSafetyPercent" INTEGER NOT NULL DEFAULT 80,
    "maxCallsPerArticle" INTEGER NOT NULL DEFAULT 2,
    "updatedBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AIBudgetConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIUsageLedger" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "operationType" TEXT NOT NULL,
    "articleId" TEXT,
    "sourceId" TEXT,
    "promptTokens" INTEGER NOT NULL DEFAULT 0,
    "completionTokens" INTEGER NOT NULL DEFAULT 0,
    "totalTokens" INTEGER NOT NULL DEFAULT 0,
    "estimatedCostUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "costVerified" BOOLEAN NOT NULL DEFAULT true,
    "status" TEXT NOT NULL,
    "errorCategory" TEXT,
    "latencyMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AIUsageLedger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AICacheEntry" (
    "id" TEXT NOT NULL,
    "cacheKey" TEXT NOT NULL,
    "operationType" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "sourceLanguage" TEXT NOT NULL DEFAULT 'en',
    "targetLanguage" TEXT NOT NULL DEFAULT 'en',
    "model" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL DEFAULT 'v1',
    "schemaVersion" TEXT NOT NULL DEFAULT 'v1',
    "responseJson" TEXT NOT NULL,
    "tokensSaved" INTEGER NOT NULL DEFAULT 0,
    "hitCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastHitAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AICacheEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIBudgetPeriod" (
    "id" TEXT NOT NULL,
    "periodType" TEXT NOT NULL,
    "periodKey" TEXT NOT NULL,
    "spentUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reservedUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AIBudgetPeriod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIBudgetReservation" (
    "id" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "dailyPeriodKey" TEXT NOT NULL,
    "monthlyPeriodKey" TEXT NOT NULL,
    "operationType" TEXT NOT NULL,
    "articleId" TEXT,
    "reservedUsd" DOUBLE PRECISION NOT NULL,
    "actualUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'RESERVED',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "reconciledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AIBudgetReservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GeoCountry" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "iso2" TEXT NOT NULL,
    "iso3" TEXT NOT NULL,
    "continent" TEXT NOT NULL,
    "region" TEXT,
    "aliases" TEXT,
    "localNames" TEXT,
    "primaryLanguages" TEXT,
    "currencyCode" TEXT,
    "timeZone" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "coverageStatus" TEXT NOT NULL DEFAULT 'NOT_MAPPED',
    "sourceHealthStatus" TEXT NOT NULL DEFAULT 'NEVER_TESTED',
    "discoveryOutcome" TEXT NOT NULL DEFAULT 'NOT_SCANNED',
    "lastNewsPublishedAt" TIMESTAMP(3),
    "lastVerifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GeoCountry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorldwideNewsSource" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "baseUrl" TEXT NOT NULL,
    "feedUrl" TEXT,
    "sourceType" TEXT NOT NULL DEFAULT 'RSS',
    "countryId" TEXT,
    "continent" TEXT,
    "language" TEXT NOT NULL DEFAULT 'en',
    "category" TEXT NOT NULL DEFAULT 'GENERAL',
    "credibilityScore" DOUBLE PRECISION NOT NULL DEFAULT 0.80,
    "pollIntervalMinutes" INTEGER NOT NULL DEFAULT 30,
    "rateLimitPerMinute" INTEGER NOT NULL DEFAULT 20,
    "robotsAllowed" BOOLEAN NOT NULL DEFAULT true,
    "robotsCheckedAt" TIMESTAMP(3),
    "termsStatus" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "lastPolledAt" TIMESTAMP(3),
    "lastSuccessAt" TIMESTAMP(3),
    "lastFailureAt" TIMESTAMP(3),
    "lastHttpStatus" INTEGER,
    "lastErrorMessage" TEXT,
    "feedItemCount" INTEGER NOT NULL DEFAULT 0,
    "relevantItemCount" INTEGER NOT NULL DEFAULT 0,
    "lastPublishedAt" TIMESTAMP(3),
    "consecutiveFailures" INTEGER NOT NULL DEFAULT 0,
    "totalFetched" INTEGER NOT NULL DEFAULT 0,
    "sourceConfidence" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "healthStatus" TEXT NOT NULL DEFAULT 'NEVER_TESTED',
    "etag" TEXT,
    "lastModified" TEXT,
    "cooldownUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorldwideNewsSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GeoImportLog" (
    "id" TEXT NOT NULL,
    "importType" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "details" TEXT,
    "statesAdded" INTEGER NOT NULL DEFAULT 0,
    "statesUpdated" INTEGER NOT NULL DEFAULT 0,
    "districtsAdded" INTEGER NOT NULL DEFAULT 0,
    "districtsUpdated" INTEGER NOT NULL DEFAULT 0,
    "countriesAdded" INTEGER NOT NULL DEFAULT 0,
    "countriesUpdated" INTEGER NOT NULL DEFAULT 0,
    "sourcesAdded" INTEGER NOT NULL DEFAULT 0,
    "sourcesUpdated" INTEGER NOT NULL DEFAULT 0,
    "errors" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GeoImportLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_roleId_idx" ON "User"("roleId");

-- CreateIndex
CREATE UNIQUE INDEX "Role_name_key" ON "Role"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Permission_name_key" ON "Permission"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Session_token_key" ON "Session"("token");

-- CreateIndex
CREATE INDEX "Session_token_idx" ON "Session"("token");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Author_userId_key" ON "Author"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Author_slug_key" ON "Author"("slug");

-- CreateIndex
CREATE INDEX "Author_slug_idx" ON "Author"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");

-- CreateIndex
CREATE INDEX "Category_slug_idx" ON "Category"("slug");

-- CreateIndex
CREATE INDEX "Subcategory_slug_idx" ON "Subcategory"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Subcategory_categoryId_slug_key" ON "Subcategory"("categoryId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "Tag_name_key" ON "Tag"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Tag_slug_key" ON "Tag"("slug");

-- CreateIndex
CREATE INDEX "Tag_slug_idx" ON "Tag"("slug");

-- CreateIndex
CREATE INDEX "ArticleImage_articleId_idx" ON "ArticleImage"("articleId");

-- CreateIndex
CREATE UNIQUE INDEX "Article_slug_key" ON "Article"("slug");

-- CreateIndex
CREATE INDEX "Article_slug_idx" ON "Article"("slug");

-- CreateIndex
CREATE INDEX "Article_categoryId_idx" ON "Article"("categoryId");

-- CreateIndex
CREATE INDEX "Article_status_idx" ON "Article"("status");

-- CreateIndex
CREATE INDEX "Article_isFeatured_idx" ON "Article"("isFeatured");

-- CreateIndex
CREATE INDEX "Article_isTrending_idx" ON "Article"("isTrending");

-- CreateIndex
CREATE INDEX "Article_isBreaking_idx" ON "Article"("isBreaking");

-- CreateIndex
CREATE INDEX "Article_publicationDate_idx" ON "Article"("publicationDate");

-- CreateIndex
CREATE INDEX "ContentSource_countryName_idx" ON "ContentSource"("countryName");

-- CreateIndex
CREATE INDEX "ContentSource_stateName_idx" ON "ContentSource"("stateName");

-- CreateIndex
CREATE INDEX "ContentProcessingJob_articleId_idx" ON "ContentProcessingJob"("articleId");

-- CreateIndex
CREATE INDEX "ContentProcessingJob_jobType_idx" ON "ContentProcessingJob"("jobType");

-- CreateIndex
CREATE UNIQUE INDEX "ScheduledPost_articleId_key" ON "ScheduledPost"("articleId");

-- CreateIndex
CREATE INDEX "ScheduledPost_scheduledFor_idx" ON "ScheduledPost"("scheduledFor");

-- CreateIndex
CREATE INDEX "ScheduledPost_status_idx" ON "ScheduledPost"("status");

-- CreateIndex
CREATE UNIQUE INDEX "MarketData_symbol_key" ON "MarketData"("symbol");

-- CreateIndex
CREATE INDEX "MarketData_category_idx" ON "MarketData"("category");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_eventType_idx" ON "AnalyticsEvent"("eventType");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_path_idx" ON "AnalyticsEvent"("path");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_articleId_idx" ON "AnalyticsEvent"("articleId");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_createdAt_idx" ON "AnalyticsEvent"("createdAt");

-- CreateIndex
CREATE INDEX "SearchLog_query_idx" ON "SearchLog"("query");

-- CreateIndex
CREATE UNIQUE INDEX "NewsletterSubscriber_email_key" ON "NewsletterSubscriber"("email");

-- CreateIndex
CREATE UNIQUE INDEX "NewsletterSubscriber_token_key" ON "NewsletterSubscriber"("token");

-- CreateIndex
CREATE INDEX "NewsletterSubscriber_email_idx" ON "NewsletterSubscriber"("email");

-- CreateIndex
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_idx" ON "AuditLog"("entityType");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "GeoState_name_key" ON "GeoState"("name");

-- CreateIndex
CREATE UNIQUE INDEX "GeoState_stateCode_key" ON "GeoState"("stateCode");

-- CreateIndex
CREATE UNIQUE INDEX "GeoState_lgdCode_key" ON "GeoState"("lgdCode");

-- CreateIndex
CREATE INDEX "GeoState_stateCode_idx" ON "GeoState"("stateCode");

-- CreateIndex
CREATE INDEX "GeoState_isActive_idx" ON "GeoState"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "GeoDistrict_lgdCode_key" ON "GeoDistrict"("lgdCode");

-- CreateIndex
CREATE INDEX "GeoDistrict_scanStatus_idx" ON "GeoDistrict"("scanStatus");

-- CreateIndex
CREATE INDEX "GeoDistrict_isActive_idx" ON "GeoDistrict"("isActive");

-- CreateIndex
CREATE INDEX "GeoDistrict_stateId_idx" ON "GeoDistrict"("stateId");

-- CreateIndex
CREATE UNIQUE INDEX "GeoDistrict_stateId_name_key" ON "GeoDistrict"("stateId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "NewsSource_name_key" ON "NewsSource"("name");

-- CreateIndex
CREATE INDEX "NewsSource_sourceType_idx" ON "NewsSource"("sourceType");

-- CreateIndex
CREATE INDEX "NewsSource_isEnabled_idx" ON "NewsSource"("isEnabled");

-- CreateIndex
CREATE INDEX "DistrictSourceMapping_districtId_idx" ON "DistrictSourceMapping"("districtId");

-- CreateIndex
CREATE INDEX "DistrictSourceMapping_sourceId_idx" ON "DistrictSourceMapping"("sourceId");

-- CreateIndex
CREATE INDEX "DistrictSourceMapping_scope_idx" ON "DistrictSourceMapping"("scope");

-- CreateIndex
CREATE INDEX "DistrictSourceMapping_isVerified_idx" ON "DistrictSourceMapping"("isVerified");

-- CreateIndex
CREATE UNIQUE INDEX "DistrictSourceMapping_districtId_sourceId_key" ON "DistrictSourceMapping"("districtId", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "SourceHealth_sourceId_key" ON "SourceHealth"("sourceId");

-- CreateIndex
CREATE INDEX "DiscoveryQuery_districtId_idx" ON "DiscoveryQuery"("districtId");

-- CreateIndex
CREATE INDEX "DiscoveryQuery_language_idx" ON "DiscoveryQuery"("language");

-- CreateIndex
CREATE INDEX "DiscoveryQuery_isActive_idx" ON "DiscoveryQuery"("isActive");

-- CreateIndex
CREATE INDEX "ScrapeRun_status_idx" ON "ScrapeRun"("status");

-- CreateIndex
CREATE INDEX "ScrapeRun_startedAt_idx" ON "ScrapeRun"("startedAt");

-- CreateIndex
CREATE INDEX "NewsStoryCluster_importanceScore_idx" ON "NewsStoryCluster"("importanceScore");

-- CreateIndex
CREATE UNIQUE INDEX "RawNewsItem_sourceUrl_key" ON "RawNewsItem"("sourceUrl");

-- CreateIndex
CREATE INDEX "RawNewsItem_canonicalUrl_idx" ON "RawNewsItem"("canonicalUrl");

-- CreateIndex
CREATE INDEX "RawNewsItem_contentHash_idx" ON "RawNewsItem"("contentHash");

-- CreateIndex
CREATE INDEX "RawNewsItem_status_idx" ON "RawNewsItem"("status");

-- CreateIndex
CREATE INDEX "RawNewsItem_districtId_idx" ON "RawNewsItem"("districtId");

-- CreateIndex
CREATE INDEX "RawNewsItem_detectedLanguage_idx" ON "RawNewsItem"("detectedLanguage");

-- CreateIndex
CREATE UNIQUE INDEX "TranslationRecord_rawItemId_key" ON "TranslationRecord"("rawItemId");

-- CreateIndex
CREATE UNIQUE INDEX "NewsImageAsset_rawItemId_key" ON "NewsImageAsset"("rawItemId");

-- CreateIndex
CREATE INDEX "NewsImageAsset_rightsStatus_idx" ON "NewsImageAsset"("rightsStatus");

-- CreateIndex
CREATE INDEX "NewsImageAsset_imageHash_idx" ON "NewsImageAsset"("imageHash");

-- CreateIndex
CREATE UNIQUE INDEX "AIAnalysis_rawItemId_key" ON "AIAnalysis"("rawItemId");

-- CreateIndex
CREATE UNIQUE INDEX "EditorialGeneration_rawItemId_key" ON "EditorialGeneration"("rawItemId");

-- CreateIndex
CREATE INDEX "EditorialGeneration_verificationStatus_idx" ON "EditorialGeneration"("verificationStatus");

-- CreateIndex
CREATE INDEX "EditorialGeneration_articleId_idx" ON "EditorialGeneration"("articleId");

-- CreateIndex
CREATE INDEX "AIUsageLedger_createdAt_idx" ON "AIUsageLedger"("createdAt");

-- CreateIndex
CREATE INDEX "AIUsageLedger_operationType_idx" ON "AIUsageLedger"("operationType");

-- CreateIndex
CREATE INDEX "AIUsageLedger_status_idx" ON "AIUsageLedger"("status");

-- CreateIndex
CREATE INDEX "AIUsageLedger_articleId_idx" ON "AIUsageLedger"("articleId");

-- CreateIndex
CREATE UNIQUE INDEX "AICacheEntry_cacheKey_key" ON "AICacheEntry"("cacheKey");

-- CreateIndex
CREATE INDEX "AICacheEntry_contentHash_idx" ON "AICacheEntry"("contentHash");

-- CreateIndex
CREATE INDEX "AICacheEntry_operationType_idx" ON "AICacheEntry"("operationType");

-- CreateIndex
CREATE INDEX "AIBudgetPeriod_periodKey_idx" ON "AIBudgetPeriod"("periodKey");

-- CreateIndex
CREATE UNIQUE INDEX "AIBudgetPeriod_periodType_periodKey_key" ON "AIBudgetPeriod"("periodType", "periodKey");

-- CreateIndex
CREATE UNIQUE INDEX "AIBudgetReservation_idempotencyKey_key" ON "AIBudgetReservation"("idempotencyKey");

-- CreateIndex
CREATE INDEX "AIBudgetReservation_status_expiresAt_idx" ON "AIBudgetReservation"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "AIBudgetReservation_articleId_idx" ON "AIBudgetReservation"("articleId");

-- CreateIndex
CREATE UNIQUE INDEX "GeoCountry_name_key" ON "GeoCountry"("name");

-- CreateIndex
CREATE UNIQUE INDEX "GeoCountry_iso2_key" ON "GeoCountry"("iso2");

-- CreateIndex
CREATE UNIQUE INDEX "GeoCountry_iso3_key" ON "GeoCountry"("iso3");

-- CreateIndex
CREATE INDEX "GeoCountry_continent_idx" ON "GeoCountry"("continent");

-- CreateIndex
CREATE INDEX "GeoCountry_coverageStatus_idx" ON "GeoCountry"("coverageStatus");

-- CreateIndex
CREATE INDEX "GeoCountry_isPrimary_idx" ON "GeoCountry"("isPrimary");

-- CreateIndex
CREATE UNIQUE INDEX "WorldwideNewsSource_name_key" ON "WorldwideNewsSource"("name");

-- CreateIndex
CREATE INDEX "WorldwideNewsSource_sourceType_idx" ON "WorldwideNewsSource"("sourceType");

-- CreateIndex
CREATE INDEX "WorldwideNewsSource_isEnabled_idx" ON "WorldwideNewsSource"("isEnabled");

-- CreateIndex
CREATE INDEX "WorldwideNewsSource_countryId_idx" ON "WorldwideNewsSource"("countryId");

-- CreateIndex
CREATE INDEX "WorldwideNewsSource_continent_idx" ON "WorldwideNewsSource"("continent");

-- CreateIndex
CREATE INDEX "GeoImportLog_importType_idx" ON "GeoImportLog"("importType");

-- CreateIndex
CREATE INDEX "GeoImportLog_createdAt_idx" ON "GeoImportLog"("createdAt");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Author" ADD CONSTRAINT "Author_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Subcategory" ADD CONSTRAINT "Subcategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleTag" ADD CONSTRAINT "ArticleTag_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleTag" ADD CONSTRAINT "ArticleTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleImage" ADD CONSTRAINT "ArticleImage_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Article" ADD CONSTRAINT "Article_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Article" ADD CONSTRAINT "Article_subcategoryId_fkey" FOREIGN KEY ("subcategoryId") REFERENCES "Subcategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Article" ADD CONSTRAINT "Article_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Author"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContentProcessingJob" ADD CONSTRAINT "ContentProcessingJob_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScheduledPost" ADD CONSTRAINT "ScheduledPost_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnalyticsEvent" ADD CONSTRAINT "AnalyticsEvent_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GeoDistrict" ADD CONSTRAINT "GeoDistrict_stateId_fkey" FOREIGN KEY ("stateId") REFERENCES "GeoState"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DistrictSourceMapping" ADD CONSTRAINT "DistrictSourceMapping_districtId_fkey" FOREIGN KEY ("districtId") REFERENCES "GeoDistrict"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DistrictSourceMapping" ADD CONSTRAINT "DistrictSourceMapping_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "NewsSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceHealth" ADD CONSTRAINT "SourceHealth_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "NewsSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoveryQuery" ADD CONSTRAINT "DiscoveryQuery_districtId_fkey" FOREIGN KEY ("districtId") REFERENCES "GeoDistrict"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RawNewsItem" ADD CONSTRAINT "RawNewsItem_scrapeRunId_fkey" FOREIGN KEY ("scrapeRunId") REFERENCES "ScrapeRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RawNewsItem" ADD CONSTRAINT "RawNewsItem_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "NewsSource"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RawNewsItem" ADD CONSTRAINT "RawNewsItem_districtId_fkey" FOREIGN KEY ("districtId") REFERENCES "GeoDistrict"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RawNewsItem" ADD CONSTRAINT "RawNewsItem_clusterId_fkey" FOREIGN KEY ("clusterId") REFERENCES "NewsStoryCluster"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TranslationRecord" ADD CONSTRAINT "TranslationRecord_rawItemId_fkey" FOREIGN KEY ("rawItemId") REFERENCES "RawNewsItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NewsImageAsset" ADD CONSTRAINT "NewsImageAsset_rawItemId_fkey" FOREIGN KEY ("rawItemId") REFERENCES "RawNewsItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIAnalysis" ADD CONSTRAINT "AIAnalysis_rawItemId_fkey" FOREIGN KEY ("rawItemId") REFERENCES "RawNewsItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EditorialGeneration" ADD CONSTRAINT "EditorialGeneration_rawItemId_fkey" FOREIGN KEY ("rawItemId") REFERENCES "RawNewsItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorldwideNewsSource" ADD CONSTRAINT "WorldwideNewsSource_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "GeoCountry"("id") ON DELETE SET NULL ON UPDATE CASCADE;
