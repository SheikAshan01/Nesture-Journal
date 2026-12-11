import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/db';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const AnalyticsEventSchema = z.object({
  eventType: z.enum(['PAGE_VIEW', 'ARTICLE_VIEW', 'SHARE', 'CLICK']).optional().default('PAGE_VIEW'),
  path: z.string().trim().min(1).max(500).optional().default('/'),
  articleId: z.string().trim().max(100).nullable().optional(),
  categoryId: z.string().trim().max(100).nullable().optional(),
  referrer: z.string().trim().max(500).nullable().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`analytics:${ip}`, 120, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: 'Rate limit exceeded' }, { status: 429 });
    }

    const body = await req.json().catch(() => null);
    const parsed = AnalyticsEventSchema.safeParse(body || {});
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid analytics payload' }, { status: 400 });
    }

    const { eventType, path, articleId, categoryId, referrer } = parsed.data;
    const userAgent = (req.headers.get('user-agent') || '').slice(0, 500) || undefined;

    await prisma.analyticsEvent.create({
      data: {
        eventType,
        path,
        articleId: articleId || null,
        categoryId: categoryId || null,
        referrer: referrer || null,
        userAgent,
      },
    });

    if (articleId) {
      await prisma.article.update({
        where: { id: articleId },
        data: { viewCount: { increment: 1 } },
      }).catch(() => {});
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false }, { status: 500 });
  }
}

export async function GET() {
  try {
    const auth = await requireApiAuth({ roles: ['SUPER_ADMIN', 'EDITOR', 'ADMIN'] });
    if (auth.errorResponse) return auth.errorResponse;

    const nowMs = Date.now();
    const sevenDaysAgo = new Date(nowMs - 7 * 86400 * 1000);
    const fmtKey = (dt: Date) =>
      new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(dt);
    const fmtLabel = (dt: Date) =>
      dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' });

    const [
      totalArticles,
      publishedArticles,
      draftArticles,
      totalPageViewEvents,
      articleViewAgg,
      topArticles,
      recentSearches,
      categoriesCount,
      recentAuditLogs,
      recentArticles7d,
      categoryRows,
      statesCount,
      districtsCovered,
      countriesCount,
    ] = await Promise.all([
      prisma.article.count({ where: { isDeleted: false } }),
      prisma.article.count({ where: { status: 'PUBLISHED', isDeleted: false } }),
      prisma.article.count({ where: { status: 'DRAFT', isDeleted: false } }),
      prisma.analyticsEvent.count({ where: { eventType: 'PAGE_VIEW' } }),
      prisma.article.aggregate({ _sum: { viewCount: true }, where: { isDeleted: false } }),
      prisma.article.findMany({
        where: { status: 'PUBLISHED', isDeleted: false },
        orderBy: { viewCount: 'desc' },
        take: 5,
        select: { id: true, title: true, slug: true, viewCount: true, category: { select: { name: true } } },
      }),
      prisma.searchLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      prisma.category.count(),
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { user: { select: { name: true, email: true } } },
      }),
      prisma.article.findMany({
        where: { isDeleted: false, updatedDate: { gte: sevenDaysAgo } },
        select: { status: true, updatedDate: true },
      }),
      prisma.category.findMany({
        select: {
          name: true,
          _count: { select: { articles: { where: { isDeleted: false } } } },
        },
        orderBy: { name: 'asc' },
      }),
      prisma.geoState.count({ where: { isActive: true } }),
      prisma.geoDistrict.count({ where: { isActive: true, discoveryOutcome: 'NEWS_FOUND' } }),
      prisma.geoCountry.count({ where: { isActive: true } }),
    ]);

    const dayBuckets = new Map<string, { date: string; label: string; drafts: number; published: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(nowMs - i * 86400 * 1000);
      const key = fmtKey(d);
      dayBuckets.set(key, {
        date: key,
        label: fmtLabel(d),
        drafts: 0,
        published: 0,
      });
    }
    for (const row of recentArticles7d) {
      const key = fmtKey(new Date(row.updatedDate));
      const b = dayBuckets.get(key);
      if (!b) continue;
      if (row.status === 'PUBLISHED') b.published += 1;
      else if (row.status === 'DRAFT') b.drafts += 1;
    }

    const totalViews = Math.max(totalPageViewEvents, articleViewAgg._sum.viewCount ?? 0);

    return NextResponse.json({
      summary: {
        totalArticles,
        publishedArticles,
        draftArticles,
        categoriesCount,
        totalViews,
        statesCount,
        districtsCovered,
        countriesCount,
      },
      dailyVelocity: Array.from(dayBuckets.values()),
      categoryDistribution: categoryRows
        .map((c) => ({ name: c.name, count: c._count.articles }))
        .sort((a, b) => b.count - a.count),
      topArticles,
      recentSearches,
      recentAuditLogs,
    });
  } catch (error) {
    console.error('Analytics get error:', error);
    return safeServerError('Failed to get analytics summary');
  }
}
