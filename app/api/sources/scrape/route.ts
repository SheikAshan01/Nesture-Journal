import { NextRequest, NextResponse } from 'next/server';
import { scrapeWorldwideFeeds, WORLDWIDE_FEEDS } from '@/lib/scraper/worldwide-scraper';
import { getCurrentUser, hasPermission } from '@/lib/auth/session';
import prisma from '@/lib/db';
import { safeServerError, timingSafeEqualStr } from '@/lib/security/api-helpers';

export const dynamic = 'force-dynamic';

const USE_PYTHON_AI_ENGINE = process.env.USE_PYTHON_AI_ENGINE === 'true';
const PYTHON_AI_ENGINE_URL = process.env.PYTHON_AI_ENGINE_URL || 'http://127.0.0.1:8000';
const AI_ENGINE_API_KEY = process.env.AI_ENGINE_API_KEY || '';

let lastScrapeTime: Date | null = null;
let lastResultSummary: any = null;

function hasValidCronSecret(req: NextRequest): boolean {
  const configuredSecret = process.env.CRON_SECRET;
  if (!configuredSecret) return false;
  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return false;
  const provided = authHeader.slice('Bearer '.length).trim();
  return timingSafeEqualStr(provided, configuredSecret);
}

async function triggerPythonAiEngine(runType: 'MANUAL' | 'SCHEDULED') {
  const response = await fetch(
    `${PYTHON_AI_ENGINE_URL}/api/v1/scrape/run?run_type=${runType}&district_batch_limit=12`,
    {
      method: 'POST',
      headers: {
        'x-api-key': AI_ENGINE_API_KEY,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    }
  );
  if (!response.ok) {
    throw new Error(`Python AI Engine returned ${response.status}`);
  }
  return response.json();
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    const isCronAuth = hasValidCronSecret(req);
    if (!user && !isCronAuth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const isCronParam = req.nextUrl.searchParams.get('cron') === '1';
    const isVercelCron = req.headers.get('x-vercel-cron') === '1';
    if (isCronParam || isVercelCron) {
      if (!isCronAuth && (!user || (!hasPermission(user, 'settings:manage') && !hasPermission(user, 'article:create')))) {
        return NextResponse.json({ error: 'Forbidden: Insufficient permissions' }, { status: 403 });
      }
      if (USE_PYTHON_AI_ENGINE) {
        const result = await triggerPythonAiEngine('SCHEDULED');
        lastScrapeTime = new Date();
        lastResultSummary = { timestamp: lastScrapeTime, engine: 'python-india-ai', ...result };
        return NextResponse.json({ success: true, engine: 'python-india-ai', result });
      }
      const result = await scrapeWorldwideFeeds();
      lastScrapeTime = new Date();
      lastResultSummary = {
        timestamp: lastScrapeTime,
        totalProcessed: result.totalProcessed,
        newArticlesCount: result.newArticlesCount,
        sourcesReport: result.sourcesReport,
      };
      return NextResponse.json({ success: true, result });
    }

    const unpublishedCount = await prisma.article.count({
      where: {
        status: { in: ["DRAFT", "PENDING_APPROVAL", "SCHEDULED"] },
        relevanceStatus: { not: "IRRELEVANT" },
        isDeleted: false,
      },
    });

    const sources = await prisma.contentSource.findMany({
      orderBy: { lastSyncAt: 'desc' },
      take: 50,
    });

    return NextResponse.json({
      status: 'active',
      engine: USE_PYTHON_AI_ENGINE ? 'python-india-ai' : 'legacy-worldwide-rss',
      usePythonAiEngine: USE_PYTHON_AI_ENGINE,
      scheduleInterval: 'Every 10 minutes',
      lastScrapeTime,
      unpublishedCount,
      activeSources: WORLDWIDE_FEEDS.map((f) => ({ name: f.name, region: f.region, url: f.url })),
      dbSources: sources,
      lastSummary: lastResultSummary,
    });
  } catch (error) {
    console.error('Scrape status error:', error);
    return safeServerError('Failed to check scraper status');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    const isCronAuthorized = hasValidCronSecret(req);

    if (!user && !isCronAuthorized) {
      return NextResponse.json({ error: 'Unauthorized to trigger scraper.' }, { status: 401 });
    }

    if (user && !isCronAuthorized && !hasPermission(user, 'settings:manage') && !hasPermission(user, 'article:create')) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions' }, { status: 403 });
    }

    if (USE_PYTHON_AI_ENGINE) {
      const result = await triggerPythonAiEngine(isCronAuthorized ? 'SCHEDULED' : 'MANUAL');
      lastScrapeTime = new Date();
      lastResultSummary = { timestamp: lastScrapeTime, engine: 'python-india-ai', ...result };
      return NextResponse.json({
        success: true,
        engine: 'python-india-ai',
        message: `India AI Engine cycle complete (${result.status}). Discovered ${result.discoveredCount ?? 0} items, created ${result.draftsCreated ?? 0} drafts.`,
        result,
      });
    }

    const result = await scrapeWorldwideFeeds();
    lastScrapeTime = new Date();
    lastResultSummary = {
      timestamp: lastScrapeTime,
      totalProcessed: result.totalProcessed,
      newArticlesCount: result.newArticlesCount,
      sourcesReport: result.sourcesReport,
    };

    return NextResponse.json({
      success: true,
      message: `Successfully processed ${result.totalProcessed} worldwide stories. Ingested ${result.newArticlesCount} new unpublished articles.`,
      result,
    });
  } catch (error) {
    console.error('Scrape API execution error:', error);
    return safeServerError('Failed to run worldwide scraper');
  }
}
