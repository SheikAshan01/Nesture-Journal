import { storyCoverage } from '@/lib/geo/story-coverage';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';

export const dynamic = 'force-dynamic';

const PYTHON_AI_ENGINE_URL = process.env.PYTHON_AI_ENGINE_URL || 'http://127.0.0.1:8000';
const AI_ENGINE_API_KEY = process.env.AI_ENGINE_API_KEY || '';

export async function GET(req: NextRequest) {
  try {
    const auth = await requireApiAuth({ roles: ['SUPER_ADMIN', 'EDITOR', 'ADMIN'] });
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const live = await storyCoverage(searchParams);
    const qs = new URLSearchParams();
    for (const key of ['state', 'district', 'language', 'category', 'min_importance', 'editorial_status', 'probe_ai']) {
      const val = searchParams.get(key);
      if (val) qs.set(key, val);
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), searchParams.get('probe_ai') === 'true' ? 18000 : 4500);
      const res = await fetch(
        `${PYTHON_AI_ENGINE_URL}/api/v1/monitoring/summary${qs.toString() ? `?${qs.toString()}` : ''}`,
        {
          headers: { 'x-api-key': AI_ENGINE_API_KEY },
          cache: 'no-store',
          signal: controller.signal,
        }
      );
      clearTimeout(timeout);
      if (res.ok) {
        const data = await res.json();
        return NextResponse.json({ ...data, ...live, pythonServiceOnline: true });
      }
    } catch {
      // Fall back to direct Prisma read if Python FastAPI is offline
    }

    const languageFilter = searchParams.get('language') || undefined;
    const minImportance = searchParams.get('min_importance')
      ? parseFloat(searchParams.get('min_importance')!)
      : undefined;

    const [
      latestRun,
      recentRuns,
      newsDiscovered,
      relevantSelected,
      duplicatesDetected,
      regionalTranslations,
      imagesExtracted,
      imagesRightsReview,
      draftsGenerated,
      verificationRequired,
      costAgg,
    ] = await Promise.all([
      prisma.scrapeRun.findFirst({ orderBy: { startedAt: 'desc' } }),
      prisma.scrapeRun.findMany({ orderBy: { startedAt: 'desc' }, take: 10 }),
      prisma.rawNewsItem.count({
        where: {
          ...(languageFilter ? { detectedLanguage: languageFilter } : {}),
          ...(minImportance !== undefined ? { importanceScore: { gte: minImportance } } : {}),
        },
      }),
      prisma.rawNewsItem.count({ where: { isRelevant: true } }),
      prisma.rawNewsItem.count({ where: { isDuplicate: true } }),
      prisma.translationRecord.count({ where: { sourceLanguage: { not: 'en' } } }),
      prisma.newsImageAsset.count({ where: { isValid: true } }),
      prisma.newsImageAsset.count({ where: { rightsStatus: 'RIGHTS_REVIEW_REQUIRED' } }),
      prisma.article.count({ where: { status: { in: ['DRAFT', 'PENDING_APPROVAL', 'SCHEDULED'] }, isDeleted: false } }),
      prisma.editorialGeneration.count({ where: { verificationStatus: 'NEEDS_VERIFICATION' } }),
      prisma.aIAnalysis.aggregate({ _sum: { estimatedCostUsd: true } }),
    ]);

    const now = new Date();
    const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

    const [
      budgetCfg,
      dailyReqs,
      monthlyReqs,
      dailyCostAgg,
      monthlyCostAgg,
      tokenAgg,
      cachedCount,
      failedCount,
      quotaCount,
      blockedCount,
      recentLedger,
    ] = await Promise.all([
      prisma.aIBudgetConfig.findUnique({ where: { id: 'default' } }),
      prisma.aIUsageLedger.count({ where: { createdAt: { gte: dayStart }, status: 'SUCCESS' } }),
      prisma.aIUsageLedger.count({ where: { createdAt: { gte: monthStart }, status: 'SUCCESS' } }),
      prisma.aIUsageLedger.aggregate({
        where: { createdAt: { gte: dayStart }, status: 'SUCCESS' },
        _sum: { estimatedCostUsd: true },
      }),
      prisma.aIUsageLedger.aggregate({
        where: { createdAt: { gte: monthStart }, status: 'SUCCESS' },
        _sum: { estimatedCostUsd: true },
      }),
      prisma.aIUsageLedger.aggregate({
        where: { createdAt: { gte: monthStart }, status: 'SUCCESS' },
        _sum: { promptTokens: true, completionTokens: true, totalTokens: true },
      }),
      prisma.aIUsageLedger.count({ where: { createdAt: { gte: monthStart }, status: 'CACHED' } }),
      prisma.aIUsageLedger.count({ where: { createdAt: { gte: monthStart }, status: { startsWith: 'ERROR_' } } }),
      prisma.aIUsageLedger.count({ where: { createdAt: { gte: monthStart }, status: 'ERROR_429' } }),
      prisma.aIUsageLedger.count({ where: { createdAt: { gte: monthStart }, status: { startsWith: 'BLOCKED_' } } }),
      prisma.aIUsageLedger.findMany({ orderBy: { createdAt: 'desc' }, take: 25 }),
    ]);

    const dailySpent = Number((dailyCostAgg._sum.estimatedCostUsd ?? 0).toFixed(6));
    const monthlySpent = Number((monthlyCostAgg._sum.estimatedCostUsd ?? 0).toFixed(6));
    const dailyBudget = budgetCfg?.dailyBudgetUsd ?? null;
    const monthlyBudget = budgetCfg?.monthlyBudgetUsd ?? null;

    return NextResponse.json({
      pythonServiceOnline: false,
      costControl: {
        aiEnabled: budgetCfg?.aiEnabled ?? true,
        aiState:
          budgetCfg && !budgetCfg.aiEnabled
            ? 'DISABLED_BY_ADMIN'
            : dailyBudget === null || monthlyBudget === null
            ? 'DISABLED_PENDING_BUDGET'
            : dailySpent >= dailyBudget || monthlySpent >= monthlyBudget
            ? 'BUDGET_EXHAUSTED'
            : 'ACTIVE',
        provider: budgetCfg?.aiEnabled ? 'openai' : 'heuristic',
        model: budgetCfg?.aiEnabled ? 'gpt-4o-mini' : 'deterministic-fallback',
        dailyRequests: dailyReqs,
        monthlyRequests: monthlyReqs,
        dailyCostUsd: dailySpent,
        monthlyCostUsd: monthlySpent,
        dailyBudgetUsd: dailyBudget,
        monthlyBudgetUsd: monthlyBudget,
        remainingDailyUsd: Math.max(0, Number(((dailyBudget ?? 0) - dailySpent).toFixed(6))),
        remainingMonthlyUsd: Math.max(0, Number(((monthlyBudget ?? 0) - monthlySpent).toFixed(6))),
        promptTokens: tokenAgg._sum.promptTokens ?? 0,
        completionTokens: tokenAgg._sum.completionTokens ?? 0,
        totalTokens: tokenAgg._sum.totalTokens ?? 0,
        cachedResponses: cachedCount,
        cacheHitRate:
          monthlyReqs + cachedCount > 0
            ? Number(((cachedCount / (monthlyReqs + cachedCount)) * 100).toFixed(1))
            : 0,
        failedCalls: failedCount,
        quotaErrors: quotaCount,
        blockedCalls: blockedCount,
        breakdownByOperation: [],
        recentUsage: recentLedger.map((u) => ({
          id: u.id,
          provider: u.provider,
          model: u.model,
          operationType: u.operationType,
          articleId: u.articleId,
          totalTokens: u.totalTokens,
          estimatedCostUsd: u.estimatedCostUsd,
          status: u.status,
          errorCategory: u.errorCategory,
          latencyMs: u.latencyMs,
          createdAt: u.createdAt.toISOString(),
        })),
      },
      ...live,
      metrics: {
        newsDiscovered,
        relevantSelected,
        duplicatesDetected,
        regionalTranslations,
        imagesExtracted,
        imagesRightsReview,
        draftsGenerated,
        verificationRequired,
        estimatedCostUsd: Number((costAgg._sum.estimatedCostUsd ?? 0).toFixed(4)),
      },
      lastRun: latestRun
        ? {
            id: latestRun.id,
            status: latestRun.status,
            startedAt: latestRun.startedAt.toISOString(),
            completedAt: latestRun.completedAt ? latestRun.completedAt.toISOString() : null,
            aiProvider: latestRun.aiProvider,
          }
        : null,
      recentRuns: recentRuns.map((r) => ({
        id: r.id,
        runType: r.runType,
        status: r.status,
        startedAt: r.startedAt.toISOString(),
        draftsGenerated: r.draftsGenerated,
        newsDiscovered: r.newsDiscovered,
      })),
    });
  } catch (error) {
    console.error('Monitoring summary error:', error);
    return safeServerError('Failed to fetch monitoring summary');
  }
}
