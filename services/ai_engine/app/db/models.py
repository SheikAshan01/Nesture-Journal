"""SQLAlchemy models mapped 1-to-1 to the authoritative Prisma PostgreSQL schema."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship
from app.db.session import Base


def gen_cuid() -> str:
    return "py_" + uuid.uuid4().hex[:22]


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class GeoState(Base):
    __tablename__ = "GeoState"

    id = Column(String, primary_key=True, default=gen_cuid)
    name = Column(String, unique=True, nullable=False)
    stateCode = Column(String, unique=True, nullable=False)
    lgdCode = Column(String, unique=True, nullable=False)
    regionType = Column(String, default="STATE", nullable=False)
    aliases = Column(Text, nullable=True)
    localNames = Column(Text, nullable=True)
    transliterations = Column(Text, nullable=True)
    primaryLanguages = Column(Text, nullable=True)
    isActive = Column(Boolean, default=True, nullable=False)
    lastVerifiedAt = Column(DateTime, default=utcnow, nullable=False)
    createdAt = Column(DateTime, default=utcnow, nullable=False)
    updatedAt = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    districts = relationship("GeoDistrict", back_populates="state", cascade="all, delete-orphan")


class GeoDistrict(Base):
    __tablename__ = "GeoDistrict"

    id = Column(String, primary_key=True, default=gen_cuid)
    stateId = Column(String, ForeignKey("GeoState.id", ondelete="CASCADE"), nullable=False)
    name = Column(String, nullable=False)
    lgdCode = Column(String, unique=True, nullable=False)
    aliases = Column(Text, nullable=True)
    localNames = Column(Text, nullable=True)
    transliterations = Column(Text, nullable=True)
    majorCities = Column(Text, nullable=True)
    scanStatus = Column(String, default="NEEDS_SOURCE", nullable=False)
    discoveryOutcome = Column(String, default="NOT_SCANNED", nullable=False)
    sourceDiversityScore = Column(Integer, default=0, nullable=False)
    coverageConfidence = Column(Float, default=0.0, nullable=False)
    lastScannedAt = Column(DateTime, nullable=True)
    lastSuccessAt = Column(DateTime, nullable=True)
    lastNewsPublishedAt = Column(DateTime, nullable=True)
    nextRetryAt = Column(DateTime, nullable=True)
    consecutiveFailures = Column(Integer, default=0, nullable=False)
    lastError = Column(Text, nullable=True)
    geoMatchEvidence = Column(Text, nullable=True)
    isActive = Column(Boolean, default=True, nullable=False)
    lastVerifiedAt = Column(DateTime, default=utcnow, nullable=False)
    createdAt = Column(DateTime, default=utcnow, nullable=False)
    updatedAt = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    state = relationship("GeoState", back_populates="districts")
    queries = relationship("DiscoveryQuery", back_populates="district", cascade="all, delete-orphan")
    source_mappings = relationship("DistrictSourceMapping", back_populates="district", cascade="all, delete-orphan")


class NewsSource(Base):
    __tablename__ = "NewsSource"

    id = Column(String, primary_key=True, default=gen_cuid)
    name = Column(String, unique=True, nullable=False)
    baseUrl = Column(String, nullable=False)
    feedUrl = Column(String, nullable=True)
    sourceType = Column(String, default="RSS", nullable=False)
    allowedDomains = Column(Text, nullable=True)
    language = Column(String, default="en", nullable=False)
    stateCode = Column(String, nullable=True)
    credibilityScore = Column(Float, default=0.8, nullable=False)
    pollIntervalMinutes = Column(Integer, default=10, nullable=False)
    rateLimitPerMinute = Column(Integer, default=30, nullable=False)
    robotsAllowed = Column(Boolean, default=True, nullable=False)
    isEnabled = Column(Boolean, default=True, nullable=False)
    lastPolledAt = Column(DateTime, nullable=True)
    createdAt = Column(DateTime, default=utcnow, nullable=False)
    updatedAt = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)
    countryCode = Column(String, nullable=True)
    category = Column(String, default="GENERAL", nullable=True)

    health = relationship("SourceHealth", back_populates="source", uselist=False)
    district_mappings = relationship("DistrictSourceMapping", back_populates="source", cascade="all, delete-orphan")


class DistrictSourceMapping(Base):
    __tablename__ = "DistrictSourceMapping"

    id = Column(String, primary_key=True, default=gen_cuid)
    districtId = Column(String, ForeignKey("GeoDistrict.id", ondelete="CASCADE"), nullable=False)
    sourceId = Column(String, ForeignKey("NewsSource.id", ondelete="CASCADE"), nullable=False)
    scope = Column(String, default="STATE", nullable=False)  # NATIONAL, STATE, REGIONAL, DISTRICT
    supportedLanguages = Column(Text, nullable=True)
    isVerified = Column(Boolean, default=True, nullable=False)
    verifiedAt = Column(DateTime, default=utcnow, nullable=False)
    lastFetchedAt = Column(DateTime, nullable=True)
    lastMatchedAt = Column(DateTime, nullable=True)
    matchCount = Column(Integer, default=0, nullable=False)
    failureCount = Column(Integer, default=0, nullable=False)
    confidence = Column(Float, default=0.75, nullable=False)
    notes = Column(Text, nullable=True)
    createdAt = Column(DateTime, default=utcnow, nullable=False)
    updatedAt = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    district = relationship("GeoDistrict", back_populates="source_mappings")
    source = relationship("NewsSource", back_populates="district_mappings")


class SourceHealth(Base):
    __tablename__ = "SourceHealth"

    id = Column(String, primary_key=True, default=gen_cuid)
    sourceId = Column(String, ForeignKey("NewsSource.id", ondelete="CASCADE"), unique=True, nullable=False)
    status = Column(String, default="NEVER_TESTED", nullable=False)
    lastSuccessAt = Column(DateTime, nullable=True)
    lastFailureAt = Column(DateTime, nullable=True)
    lastHttpStatus = Column(Integer, nullable=True)
    lastErrorMessage = Column(Text, nullable=True)
    consecutiveFailures = Column(Integer, default=0, nullable=False)
    avgLatencyMs = Column(Integer, default=0, nullable=False)
    totalFetched = Column(Integer, default=0, nullable=False)
    feedItemCount = Column(Integer, default=0, nullable=False)
    relevantItemCount = Column(Integer, default=0, nullable=False)
    robotsAllowed = Column(Boolean, default=True, nullable=False)
    etag = Column(String, nullable=True)
    lastModified = Column(String, nullable=True)
    cooldownUntil = Column(DateTime, nullable=True)
    updatedAt = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    source = relationship("NewsSource", back_populates="health")


class DiscoveryQuery(Base):
    __tablename__ = "DiscoveryQuery"

    id = Column(String, primary_key=True, default=gen_cuid)
    districtId = Column(String, ForeignKey("GeoDistrict.id", ondelete="CASCADE"), nullable=True)
    language = Column(String, default="en", nullable=False)
    templateKey = Column(String, nullable=False)
    queryText = Column(String, nullable=False)
    lastExecutedAt = Column(DateTime, nullable=True)
    nextRunAt = Column(DateTime, nullable=True)
    hitCount = Column(Integer, default=0, nullable=False)
    isActive = Column(Boolean, default=True, nullable=False)
    createdAt = Column(DateTime, default=utcnow, nullable=False)

    district = relationship("GeoDistrict", back_populates="queries")


class ScrapeRun(Base):
    __tablename__ = "ScrapeRun"

    id = Column(String, primary_key=True, default=gen_cuid)
    runType = Column(String, default="SCHEDULED_10M", nullable=False)
    status = Column(String, default="RUNNING", nullable=False)
    startedAt = Column(DateTime, default=utcnow, nullable=False)
    completedAt = Column(DateTime, nullable=True)
    totalStates = Column(Integer, default=0, nullable=False)
    totalDistricts = Column(Integer, default=0, nullable=False)
    districtsScanned = Column(Integer, default=0, nullable=False)
    districtsNoNews = Column(Integer, default=0, nullable=False)
    districtsFailed = Column(Integer, default=0, nullable=False)
    newsDiscovered = Column(Integer, default=0, nullable=False)
    relevantSelected = Column(Integer, default=0, nullable=False)
    duplicatesDetected = Column(Integer, default=0, nullable=False)
    translationsDone = Column(Integer, default=0, nullable=False)
    imagesExtracted = Column(Integer, default=0, nullable=False)
    imagesRightsReview = Column(Integer, default=0, nullable=False)
    draftsGenerated = Column(Integer, default=0, nullable=False)
    verificationRequired = Column(Integer, default=0, nullable=False)
    aiProvider = Column(String, nullable=True)
    estimatedCostUsd = Column(Float, default=0.0, nullable=False)
    errorLog = Column(Text, nullable=True)


class NewsStoryCluster(Base):
    __tablename__ = "NewsStoryCluster"

    id = Column(String, primary_key=True, default=gen_cuid)
    canonicalTitle = Column(String, nullable=False)
    primaryUrl = Column(String, nullable=False)
    centroidEmbedding = Column(Text, nullable=True)
    storyCount = Column(Integer, default=1, nullable=False)
    importanceScore = Column(Float, default=0.0, nullable=False)
    firstSeenAt = Column(DateTime, default=utcnow, nullable=False)
    lastSeenAt = Column(DateTime, default=utcnow, nullable=False)


class RawNewsItem(Base):
    __tablename__ = "RawNewsItem"

    id = Column(String, primary_key=True, default=gen_cuid)
    scrapeRunId = Column(String, ForeignKey("ScrapeRun.id", ondelete="SET NULL"), nullable=True)
    sourceId = Column(String, ForeignKey("NewsSource.id", ondelete="SET NULL"), nullable=True)
    districtId = Column(String, ForeignKey("GeoDistrict.id", ondelete="SET NULL"), nullable=True)
    clusterId = Column(String, ForeignKey("NewsStoryCluster.id", ondelete="SET NULL"), nullable=True)
    sourceUrl = Column(String, unique=True, nullable=False)
    canonicalUrl = Column(String, nullable=True)
    title = Column(String, nullable=False)
    rawContent = Column(Text, nullable=True)
    rawSnippet = Column(Text, nullable=True)
    detectedLanguage = Column(String, default="en", nullable=False)
    publishedAt = Column(DateTime, nullable=True)
    discoveredAt = Column(DateTime, default=utcnow, nullable=False)
    contentHash = Column(String, nullable=True)
    isDuplicate = Column(Boolean, default=False, nullable=False)
    isRelevant = Column(Boolean, default=False, nullable=False)
    relevanceReason = Column(Text, nullable=True)
    importanceScore = Column(Float, default=0.0, nullable=False)
    status = Column(String, default="DISCOVERED", nullable=False)


class TranslationRecord(Base):
    __tablename__ = "TranslationRecord"

    id = Column(String, primary_key=True, default=gen_cuid)
    rawItemId = Column(String, ForeignKey("RawNewsItem.id", ondelete="CASCADE"), unique=True, nullable=False)
    sourceLanguage = Column(String, nullable=False)
    targetLanguage = Column(String, default="en", nullable=False)
    originalTitle = Column(String, nullable=False)
    originalContent = Column(Text, nullable=True)
    translatedTitle = Column(String, nullable=False)
    translatedContent = Column(Text, nullable=True)
    confidenceScore = Column(Float, default=1.0, nullable=False)
    glossaryTermsUsed = Column(Text, nullable=True)
    verificationIssues = Column(Text, nullable=True)
    status = Column(String, default="VERIFIED", nullable=False)
    createdAt = Column(DateTime, default=utcnow, nullable=False)


class NewsImageAsset(Base):
    __tablename__ = "NewsImageAsset"

    id = Column(String, primary_key=True, default=gen_cuid)
    rawItemId = Column(String, ForeignKey("RawNewsItem.id", ondelete="CASCADE"), unique=True, nullable=False)
    sourceUrl = Column(String, nullable=True)
    storedUrl = Column(String, nullable=True)
    extractionSource = Column(String, nullable=True)
    mimeType = Column(String, nullable=True)
    width = Column(Integer, nullable=True)
    height = Column(Integer, nullable=True)
    fileSize = Column(Integer, nullable=True)
    imageHash = Column(String, nullable=True)
    attribution = Column(String, nullable=True)
    credit = Column(String, nullable=True)
    rightsStatus = Column(String, default="IMAGE_UNAVAILABLE", nullable=False)
    isValid = Column(Boolean, default=False, nullable=False)
    createdAt = Column(DateTime, default=utcnow, nullable=False)


class AIAnalysis(Base):
    __tablename__ = "AIAnalysis"

    id = Column(String, primary_key=True, default=gen_cuid)
    rawItemId = Column(String, ForeignKey("RawNewsItem.id", ondelete="CASCADE"), unique=True, nullable=False)
    isRealEstate = Column(Boolean, default=False, nullable=False)
    realEstateCategory = Column(String, nullable=True)
    relevanceScore = Column(Float, default=0.0, nullable=False)
    verifiedCountry = Column(String, default="India", nullable=True)
    verifiedState = Column(String, nullable=True)
    verifiedDistrict = Column(String, nullable=True)
    verifiedCity = Column(String, nullable=True)
    realEstateImpactScore = Column(Float, default=0.0, nullable=False)
    indiaRelevanceScore = Column(Float, default=0.0, nullable=False)
    economicImpactScore = Column(Float, default=0.0, nullable=False)
    sourceCredibilityScore = Column(Float, default=0.0, nullable=False)
    freshnessScore = Column(Float, default=0.0, nullable=False)
    overallImportanceScore = Column(Float, default=0.0, nullable=False)
    embeddingVector = Column(Text, nullable=True)
    aiProvider = Column(String, nullable=True)
    tokensUsed = Column(Integer, default=0, nullable=False)
    estimatedCostUsd = Column(Float, default=0.0, nullable=False)
    createdAt = Column(DateTime, default=utcnow, nullable=False)


class EditorialGeneration(Base):
    __tablename__ = "EditorialGeneration"

    id = Column(String, primary_key=True, default=gen_cuid)
    rawItemId = Column(String, ForeignKey("RawNewsItem.id", ondelete="CASCADE"), unique=True, nullable=False)
    articleId = Column(String, nullable=True)
    generatedTitle = Column(String, nullable=False)
    generatedSlug = Column(String, nullable=False)
    shortDescription = Column(Text, nullable=False)
    generatedContent = Column(Text, nullable=False)
    seoTitle = Column(String, nullable=False)
    seoDescription = Column(String, nullable=False)
    categoryName = Column(String, nullable=False)
    tags = Column(Text, nullable=True)
    qualityScore = Column(Float, default=0.0, nullable=False)
    qualityIssues = Column(Text, nullable=True)
    verificationStatus = Column(String, default="READY_FOR_DRAFT", nullable=False)
    status = Column(String, default="SAVED_AS_DRAFT", nullable=False)
    createdAt = Column(DateTime, default=utcnow, nullable=False)


class AIBudgetConfig(Base):
    __tablename__ = "AIBudgetConfig"

    id = Column(String, primary_key=True, default="default")
    aiEnabled = Column(Boolean, default=True, nullable=False)
    dailyBudgetUsd = Column(Float, nullable=True)
    monthlyBudgetUsd = Column(Float, nullable=True)
    budgetSafetyPercent = Column(Integer, default=80, nullable=False)
    maxCallsPerArticle = Column(Integer, default=2, nullable=False)
    updatedBy = Column(String, nullable=True)
    updatedAt = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)


class AIUsageLedger(Base):
    __tablename__ = "AIUsageLedger"

    id = Column(String, primary_key=True, default=gen_cuid)
    provider = Column(String, nullable=False)
    model = Column(String, nullable=False)
    operationType = Column(String, nullable=False)
    articleId = Column(String, nullable=True)
    sourceId = Column(String, nullable=True)
    promptTokens = Column(Integer, default=0, nullable=False)
    completionTokens = Column(Integer, default=0, nullable=False)
    totalTokens = Column(Integer, default=0, nullable=False)
    estimatedCostUsd = Column(Float, default=0.0, nullable=False)
    costVerified = Column(Boolean, default=True, nullable=False)
    status = Column(String, nullable=False)
    errorCategory = Column(String, nullable=True)
    latencyMs = Column(Integer, nullable=True)
    createdAt = Column(DateTime, default=utcnow, nullable=False)


class AICacheEntry(Base):
    __tablename__ = "AICacheEntry"

    id = Column(String, primary_key=True, default=gen_cuid)
    cacheKey = Column(String, unique=True, nullable=False)
    operationType = Column(String, nullable=False)
    contentHash = Column(String, nullable=False)
    sourceLanguage = Column(String, default="en", nullable=False)
    targetLanguage = Column(String, default="en", nullable=False)
    model = Column(String, nullable=False)
    promptVersion = Column(String, default="v1", nullable=False)
    schemaVersion = Column(String, default="v1", nullable=False)
    responseJson = Column(Text, nullable=False)
    tokensSaved = Column(Integer, default=0, nullable=False)
    hitCount = Column(Integer, default=0, nullable=False)
    createdAt = Column(DateTime, default=utcnow, nullable=False)
    lastHitAt = Column(DateTime, default=utcnow, nullable=False)


class AIBudgetPeriod(Base):
    __tablename__ = "AIBudgetPeriod"

    id = Column(String, primary_key=True, default=gen_cuid)
    periodType = Column(String, nullable=False)
    periodKey = Column(String, nullable=False)
    spentUsd = Column(Float, default=0.0, nullable=False)
    reservedUsd = Column(Float, default=0.0, nullable=False)
    updatedAt = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)


class AIBudgetReservation(Base):
    __tablename__ = "AIBudgetReservation"

    id = Column(String, primary_key=True, default=gen_cuid)
    idempotencyKey = Column(String, unique=True, nullable=False)
    dailyPeriodKey = Column(String, nullable=False)
    monthlyPeriodKey = Column(String, nullable=False)
    operationType = Column(String, nullable=False)
    articleId = Column(String, nullable=True)
    reservedUsd = Column(Float, nullable=False)
    actualUsd = Column(Float, default=0.0, nullable=False)
    status = Column(String, default="RESERVED", nullable=False)
    expiresAt = Column(DateTime, nullable=False)
    reconciledAt = Column(DateTime, nullable=True)
    createdAt = Column(DateTime, default=utcnow, nullable=False)
    updatedAt = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)


class Category(Base):
    __tablename__ = "Category"

    id = Column(String, primary_key=True)
    name = Column(String, unique=True, nullable=False)
    slug = Column(String, unique=True, nullable=False)


class GeoCountry(Base):
    __tablename__ = "GeoCountry"

    id = Column(String, primary_key=True, default=gen_cuid)
    name = Column(String, unique=True, nullable=False)
    iso2 = Column(String(2), unique=True, nullable=False)
    iso3 = Column(String(3), unique=True, nullable=False)
    continent = Column(String, nullable=False)
    region = Column(String, nullable=True)
    aliases = Column(Text, nullable=True)
    localNames = Column(Text, nullable=True)
    primaryLanguages = Column(Text, nullable=True)
    currencyCode = Column(String, nullable=True)
    timeZone = Column(String, nullable=True)
    isActive = Column(Boolean, default=True, nullable=False)
    isPrimary = Column(Boolean, default=False, nullable=False)
    coverageStatus = Column(String, default="NOT_MAPPED", nullable=False)
    sourceHealthStatus = Column(String, default="NEVER_TESTED", nullable=False)
    discoveryOutcome = Column(String, default="NOT_SCANNED", nullable=False)
    lastNewsPublishedAt = Column(DateTime, nullable=True)
    lastVerifiedAt = Column(DateTime, default=utcnow, nullable=False)
    createdAt = Column(DateTime, default=utcnow, nullable=False)
    updatedAt = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)


class WorldwideNewsSource(Base):
    __tablename__ = "WorldwideNewsSource"

    id = Column(String, primary_key=True, default=gen_cuid)
    name = Column(String, unique=True, nullable=False)
    baseUrl = Column(String, nullable=False)
    feedUrl = Column(String, nullable=True)
    sourceType = Column(String, default="RSS", nullable=False)
    countryId = Column(String, ForeignKey("GeoCountry.id", ondelete="SET NULL"), nullable=True)
    continent = Column(String, nullable=True)
    language = Column(String, default="en", nullable=False)
    category = Column(String, default="GENERAL", nullable=False)
    credibilityScore = Column(Float, default=0.80, nullable=False)
    pollIntervalMinutes = Column(Integer, default=30, nullable=False)
    rateLimitPerMinute = Column(Integer, default=20, nullable=False)
    robotsAllowed = Column(Boolean, default=True, nullable=False)
    robotsCheckedAt = Column(DateTime, nullable=True)
    termsStatus = Column(String, default="UNKNOWN", nullable=False)
    isEnabled = Column(Boolean, default=True, nullable=False)
    lastPolledAt = Column(DateTime, nullable=True)
    lastSuccessAt = Column(DateTime, nullable=True)
    lastFailureAt = Column(DateTime, nullable=True)
    lastHttpStatus = Column(Integer, nullable=True)
    lastErrorMessage = Column(Text, nullable=True)
    feedItemCount = Column(Integer, default=0, nullable=False)
    relevantItemCount = Column(Integer, default=0, nullable=False)
    lastPublishedAt = Column(DateTime, nullable=True)
    consecutiveFailures = Column(Integer, default=0, nullable=False)
    totalFetched = Column(Integer, default=0, nullable=False)
    sourceConfidence = Column(Float, default=0.5, nullable=False)
    healthStatus = Column(String, default="NEVER_TESTED", nullable=False)
    etag = Column(String, nullable=True)
    lastModified = Column(String, nullable=True)
    cooldownUntil = Column(DateTime, nullable=True)
    createdAt = Column(DateTime, default=utcnow, nullable=False)
    updatedAt = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)
    country = relationship("GeoCountry")


class GeoImportLog(Base):
    __tablename__ = "GeoImportLog"

    id = Column(String, primary_key=True, default=gen_cuid)
    importType = Column(String, nullable=False)
    status = Column(String, nullable=False)
    details = Column(Text, nullable=True)
    statesAdded = Column(Integer, default=0, nullable=False)
    statesUpdated = Column(Integer, default=0, nullable=False)
    districtsAdded = Column(Integer, default=0, nullable=False)
    districtsUpdated = Column(Integer, default=0, nullable=False)
    countriesAdded = Column(Integer, default=0, nullable=False)
    countriesUpdated = Column(Integer, default=0, nullable=False)
    sourcesAdded = Column(Integer, default=0, nullable=False)
    sourcesUpdated = Column(Integer, default=0, nullable=False)
    errors = Column(Text, nullable=True)
    createdAt = Column(DateTime, default=utcnow, nullable=False)
