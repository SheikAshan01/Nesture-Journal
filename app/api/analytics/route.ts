import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { z } from 'zod';
import prisma from '@/lib/db';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { logAuditEvent } from '@/lib/auth/audit';

export const dynamic = 'force-dynamic';

const AnalyticsEventSchema = z.object({
  eventType: z.enum(['PAGE_VIEW', 'ARTICLE_VIEW', 'SHARE', 'CLICK', 'ENGAGEMENT']).optional().default('PAGE_VIEW'),
  path: z.string().trim().min(1).max(500).optional().default('/'),
  articleId: z.string().trim().max(100).nullable().optional(),
  categoryId: z.string().trim().max(100).nullable().optional(),
  referrer: z.string().trim().max(500).nullable().optional(),
  visitorId: z.string().trim().max(80).nullable().optional(),
  durationSec: z.number().min(0).max(3600).optional(),
  scrollPct: z.number().min(0).max(100).optional(),
  utmSource: z.string().trim().max(100).nullable().optional(),
  utmMedium: z.string().trim().max(100).nullable().optional(),
  utmCampaign: z.string().trim().max(120).nullable().optional(),
  timezone: z.string().trim().max(80).nullable().optional(),
});

function buildSessionHash(ip: string, userAgent: string, dt: Date, visitorId?: string | null): string {
  if (visitorId && /^[a-zA-Z0-9_-]{6,64}$/.test(visitorId)) {
    return `v_${visitorId.slice(0, 28)}`;
  }
  const dayKey = dt.toISOString().slice(0, 10);
  return crypto
    .createHash('sha256')
    .update(`${ip}|${userAgent}|${dayKey}`)
    .digest('hex')
    .slice(0, 16);
}

function classifyOS(ua?: string | null): string {
  const s = (ua || '').toLowerCase();
  if (!s) return 'Other';
  if (s.includes('windows')) return 'Windows';
  if (s.includes('iphone') || s.includes('ipad') || s.includes('ios')) return 'iOS';
  if (s.includes('android')) return 'Android';
  if (s.includes('mac os') || s.includes('macintosh')) return 'macOS';
  if (s.includes('linux')) return 'Linux';
  return 'Other';
}

function resolveCountryFromHeaders(req: NextRequest, tz?: string | null): string {
  const headerCountry =
    req.headers.get('x-vercel-ip-country') ||
    req.headers.get('cf-ipcountry') ||
    '';
  if (headerCountry && /^[A-Za-z]{2}$/.test(headerCountry.trim())) {
    return resolveCountryDisplayName(headerCountry.trim());
  }
  const cleanTz = (tz || '').toLowerCase();
  if (cleanTz.includes('kolkata') || cleanTz.includes('calcutta')) return 'India';
  if (cleanTz.includes('dubai')) return 'United Arab Emirates';
  if (cleanTz.includes('london')) return 'United Kingdom';
  if (cleanTz.includes('singapore')) return 'Singapore';
  if (cleanTz.includes('america/')) return 'United States';
  return 'India';
}

function classifyReferrerChannel(referrer?: string | null): 'Direct' | 'Google Search' | 'Internal Navigation' | 'Social & External' {
  const ref = (referrer || '').trim().toLowerCase();
  if (!ref) return 'Direct';
  if (
    ref.includes('google.') ||
    ref.includes('bing.com') ||
    ref.includes('yahoo.com') ||
    ref.includes('duckduckgo.com')
  ) {
    return 'Google Search';
  }
  if (
    ref.startsWith('/') ||
    ref.includes('localhost:3000') ||
    ref.includes('localhost:3001') ||
    ref.includes('127.0.0.1') ||
    ref.includes('nesturejournal')
  ) {
    return 'Internal Navigation';
  }
  return 'Social & External';
}

function classifyDevice(ua?: string | null): 'desktop' | 'mobile' | 'tablet' {
  const s = (ua || '').toLowerCase();
  if (!s) return 'desktop';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(s)) return 'tablet';
  if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(s)) return 'mobile';
  return 'desktop';
}

function classifyBrowser(ua?: string | null): string {
  const s = (ua || '').toLowerCase();
  if (!s) return 'Other';
  if (s.includes('edg/')) return 'Edge';
  if (s.includes('chrome/') && !s.includes('edg/')) return 'Chrome';
  if (s.includes('firefox/')) return 'Firefox';
  if (s.includes('safari/') && !s.includes('chrome/')) return 'Safari';
  return 'Other';
}

function computeDeltaPct(current: number, previous: number): number {
  if (previous <= 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

function resolveCountryDisplayName(code: string): string {
  const cc = (code || 'IN').toUpperCase();
  if (cc === 'IN') return 'India';
  if (cc === 'GL') return 'Global';
  try {
    const dn = new Intl.DisplayNames(['en'], { type: 'region' });
    return dn.of(cc) || cc;
  } catch {
    return cc;
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`analytics:${ip}`, 180, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: 'Rate limit exceeded' }, { status: 429 });
    }

    const body = await req.json().catch(() => null);
    const parsed = AnalyticsEventSchema.safeParse(body || {});
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid analytics payload' }, { status: 400 });
    }

    const {
      eventType,
      path,
      articleId,
      categoryId,
      referrer,
      visitorId,
      durationSec,
      scrollPct,
      utmSource,
      utmMedium,
      utmCampaign,
      timezone,
    } = parsed.data;
    const userAgent = (req.headers.get('user-agent') || '').slice(0, 500) || '';
    const ipHash = buildSessionHash(ip, userAgent, new Date(), visitorId);
    const visitorCountry = resolveCountryFromHeaders(req, timezone);

    let storedReferrer = referrer || null;
    if (eventType === 'ENGAGEMENT') {
      storedReferrer = JSON.stringify({
        d: Math.round(durationSec || 0),
        s: Math.round(scrollPct || 0),
        c: visitorCountry,
      });
    } else if (utmSource || utmCampaign || visitorCountry) {
      storedReferrer = JSON.stringify({
        r: referrer || '',
        us: utmSource || '',
        um: utmMedium || '',
        uc: utmCampaign || '',
        c: visitorCountry,
      }).slice(0, 490);
    }

    await prisma.analyticsEvent.create({
      data: {
        eventType,
        path,
        articleId: articleId || null,
        categoryId: categoryId || null,
        referrer: storedReferrer,
        userAgent: userAgent || null,
        ipHash,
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

export async function GET(req: NextRequest) {
  try {
    const auth = await requireApiAuth({ roles: ['SUPER_ADMIN', 'EDITOR', 'ADMIN'] });
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const rawRange = searchParams.get('range') || '7d';
    const range: '24h' | '7d' | '30d' | '90d' =
      rawRange === '24h' || rawRange === '30d' || rawRange === '90d' ? rawRange : '7d';

    const nowMs = Date.now();
    const rangeMs =
      range === '24h'
        ? 24 * 3600 * 1000
        : range === '90d'
        ? 90 * 86400 * 1000
        : range === '30d'
        ? 30 * 86400 * 1000
        : 7 * 86400 * 1000;
    const rangeStart = new Date(nowMs - rangeMs);
    const prevStart = new Date(nowMs - rangeMs * 2);
    const sevenDaysAgo = new Date(nowMs - 7 * 86400 * 1000);
    const thirtyMinsAgo = new Date(nowMs - 30 * 60 * 1000);
    const fiveMinsAgoMs = nowMs - 5 * 60 * 1000;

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
      rangeEvents,
      prevRangeEvents,
      realtimeEvents,
      publishedGeoRows,
    ] = await Promise.all([
      prisma.article.count({ where: { isDeleted: false } }),
      prisma.article.count({ where: { status: 'PUBLISHED', isDeleted: false } }),
      prisma.article.count({ where: { status: 'DRAFT', isDeleted: false } }),
      prisma.analyticsEvent.count({ where: { eventType: { in: ['PAGE_VIEW', 'ARTICLE_VIEW'] } } }),
      prisma.article.aggregate({ _sum: { viewCount: true }, where: { isDeleted: false } }),
      prisma.article.findMany({
        where: { status: 'PUBLISHED', isDeleted: false },
        orderBy: { viewCount: 'desc' },
        take: 6,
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
          slug: true,
          _count: { select: { articles: { where: { isDeleted: false } } } },
          articles: {
            where: { status: 'PUBLISHED', isDeleted: false },
            select: { viewCount: true },
          },
        },
        orderBy: { name: 'asc' },
      }),
      prisma.geoState.count({ where: { isActive: true } }),
      prisma.geoDistrict.count({ where: { isActive: true, discoveryOutcome: 'NEWS_FOUND' } }),
      prisma.geoCountry.count({ where: { isActive: true } }),
      prisma.analyticsEvent.findMany({
        where: { createdAt: { gte: rangeStart } },
        select: {
          id: true,
          eventType: true,
          path: true,
          referrer: true,
          userAgent: true,
          ipHash: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.analyticsEvent.findMany({
        where: { createdAt: { gte: prevStart, lt: rangeStart } },
        select: { id: true, eventType: true, ipHash: true, userAgent: true },
      }),
      prisma.analyticsEvent.findMany({
        where: { createdAt: { gte: thirtyMinsAgo } },
        select: { id: true, eventType: true, path: true, ipHash: true, userAgent: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.article.findMany({
        where: { status: 'PUBLISHED', isDeleted: false },
        select: { countryCode: true, stateName: true, viewCount: true },
      }),
    ]);

    // Legacy 7-day editorial velocity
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

    // Real-Time Activity (5m / 30m / 30-min pulse / recentPaths)
    const active5mSet = new Set<string>();
    const active30mSet = new Set<string>();
    const pulseBuckets: Array<{ minute: string; views: number }> = [];
    for (let m = 29; m >= 0; m--) {
      const bucketDt = new Date(nowMs - m * 60 * 1000);
      const minuteLabel = bucketDt.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'Asia/Kolkata',
      });
      pulseBuckets.push({ minute: minuteLabel, views: 0 });
    }
    for (const ev of realtimeEvents) {
      const ts = new Date(ev.createdAt).getTime();
      const visitorKey = ev.ipHash || ev.userAgent || ev.id;
      active30mSet.add(visitorKey);
      if (ts >= fiveMinsAgoMs) active5mSet.add(visitorKey);
      const minsAgo = Math.floor((nowMs - ts) / 60000);
      const idx = 29 - minsAgo;
      if (idx >= 0 && idx < 30) {
        pulseBuckets[idx].views += 1;
      }
    }
    const recentPaths = realtimeEvents.slice(0, 8).map((ev) => ({
      path: ev.path,
      eventType: ev.eventType,
      createdAt: ev.createdAt,
    }));

    // Parse structured referrer JSON safely
    const parseMeta = (rawRef?: string | null) => {
      if (!rawRef) return { ref: '', utmSource: '', utmMedium: '', utmCampaign: '', country: '', durationSec: 0, scrollPct: 0 };
      if (rawRef.startsWith('{')) {
        try {
          const obj = JSON.parse(rawRef);
          return {
            ref: typeof obj.r === 'string' ? obj.r : '',
            utmSource: typeof obj.us === 'string' ? obj.us : '',
            utmMedium: typeof obj.um === 'string' ? obj.um : '',
            utmCampaign: typeof obj.uc === 'string' ? obj.uc : '',
            country: typeof obj.c === 'string' ? obj.c : '',
            durationSec: typeof obj.d === 'number' ? obj.d : 0,
            scrollPct: typeof obj.s === 'number' ? obj.s : 0,
          };
        } catch {}
      }
      return { ref: rawRef, utmSource: '', utmMedium: '', utmCampaign: '', country: '', durationSec: 0, scrollPct: 0 };
    };

    // Previous period comparison + prior visitor set for New vs Returning
    let prevPageViews = 0;
    const prevSessionSet = new Set<string>();
    for (const pev of prevRangeEvents) {
      if (pev.eventType === 'SHARE' || pev.eventType === 'ENGAGEMENT') continue;
      prevPageViews += 1;
      prevSessionSet.add(pev.ipHash || pev.userAgent || pev.id);
    }
    const prevSessions = prevSessionSet.size;

    // GA4 Overview & Breakdowns
    let pageViews = 0;
    let articleReads = 0;
    let shares = 0;
    let engagementDurationSum = 0;
    let engagementDurationCount = 0;
    let scrollPctSum = 0;
    let scrollPctCount = 0;

    const sessionCounts = new Map<string, number>();
    const sessionEventsMap = new Map<string, string[]>();
    const pathCounts = new Map<string, number>();
    const pathDurationMap = new Map<string, { sum: number; count: number }>();
    const referrerCounts: Record<string, number> = {
      Direct: 0,
      'Google Search': 0,
      'Internal Navigation': 0,
      'Social & External': 0,
    };
    const devices = { desktop: 0, mobile: 0, tablet: 0 };
    const browserCounts = new Map<string, number>();
    const osCounts = new Map<string, number>();
    const utmCampaignCounts = new Map<string, number>();
    const visitorCountryCounts = new Map<string, number>();

    const trafficMap = new Map<string, { label: string; pageViews: number; sessionSet: Set<string> }>();
    if (range === '24h') {
      for (let h = 23; h >= 0; h--) {
        const dt = new Date(nowMs - h * 3600 * 1000);
        const key = dt.toISOString().slice(0, 13);
        const label = dt.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
          timeZone: 'Asia/Kolkata',
        }).slice(0, 2) + ':00';
        trafficMap.set(key, { label, pageViews: 0, sessionSet: new Set() });
      }
    } else {
      const days = range === '90d' ? 90 : range === '30d' ? 30 : 7;
      for (let i = days - 1; i >= 0; i--) {
        const dt = new Date(nowMs - i * 86400 * 1000);
        const key = fmtKey(dt);
        trafficMap.set(key, { label: fmtLabel(dt), pageViews: 0, sessionSet: new Set() });
      }
    }

    for (const ev of rangeEvents) {
      const sKey = ev.ipHash || ev.userAgent || ev.id;
      const meta = parseMeta(ev.referrer);

      if (ev.eventType === 'ENGAGEMENT') {
        if (meta.durationSec > 0) {
          engagementDurationSum += meta.durationSec;
          engagementDurationCount += 1;
          const pd = pathDurationMap.get(ev.path) || { sum: 0, count: 0 };
          pd.sum += meta.durationSec;
          pd.count += 1;
          pathDurationMap.set(ev.path, pd);
        }
        if (meta.scrollPct > 0) {
          scrollPctSum += meta.scrollPct;
          scrollPctCount += 1;
        }
        continue;
      }

      if (ev.eventType === 'SHARE') {
        shares += 1;
        continue;
      }

      pageViews += 1;
      if (ev.eventType === 'ARTICLE_VIEW' || ev.path.startsWith('/articles/')) {
        articleReads += 1;
      }

      sessionCounts.set(sKey, (sessionCounts.get(sKey) || 0) + 1);
      const seq = sessionEventsMap.get(sKey) || [];
      seq.push(ev.path);
      sessionEventsMap.set(sKey, seq);

      pathCounts.set(ev.path, (pathCounts.get(ev.path) || 0) + 1);

      const channel = classifyReferrerChannel(meta.ref);
      referrerCounts[channel] = (referrerCounts[channel] || 0) + 1;

      if (meta.utmCampaign || meta.utmSource) {
        const campLabel = `${meta.utmSource || 'campaign'} / ${meta.utmCampaign || meta.utmMedium || 'utm'}`;
        utmCampaignCounts.set(campLabel, (utmCampaignCounts.get(campLabel) || 0) + 1);
      }

      if (meta.country) {
        visitorCountryCounts.set(meta.country, (visitorCountryCounts.get(meta.country) || 0) + 1);
      }

      const dev = classifyDevice(ev.userAgent);
      devices[dev] += 1;

      const br = classifyBrowser(ev.userAgent);
      browserCounts.set(br, (browserCounts.get(br) || 0) + 1);

      const os = classifyOS(ev.userAgent);
      osCounts.set(os, (osCounts.get(os) || 0) + 1);

      const dt = new Date(ev.createdAt);
      const tKey = range === '24h' ? dt.toISOString().slice(0, 13) : fmtKey(dt);
      const bucket = trafficMap.get(tKey);
      if (bucket) {
        bucket.pageViews += 1;
        bucket.sessionSet.add(sKey);
      }
    }

    const sessions = sessionCounts.size;
    let singleViewSessions = 0;
    let newUsers = 0;
    let returningUsers = 0;
    const landingCounts = new Map<string, number>();
    const exitCounts = new Map<string, number>();

    for (const [sKey, cnt] of Array.from(sessionCounts.entries())) {
      if (cnt === 1) singleViewSessions += 1;
      if (prevSessionSet.has(sKey)) returningUsers += 1;
      else newUsers += 1;

      const paths = sessionEventsMap.get(sKey) || [];
      if (paths.length > 0) {
        landingCounts.set(paths[0], (landingCounts.get(paths[0]) || 0) + 1);
        exitCounts.set(paths[paths.length - 1], (exitCounts.get(paths[paths.length - 1]) || 0) + 1);
      }
    }

    const avgViewsPerSession = sessions > 0 ? Number((pageViews / sessions).toFixed(2)) : 0;
    const bounceRate = sessions > 0 ? Math.round((singleViewSessions / sessions) * 100) : 0;
    const engagementRate = sessions > 0 ? Math.max(0, 100 - bounceRate) : 0;
    const avgEngagementSec =
      engagementDurationCount > 0 ? Math.round(engagementDurationSum / engagementDurationCount) : 0;
    const avgScrollPct =
      scrollPctCount > 0 ? Math.round(scrollPctSum / scrollPctCount) : 0;

    const topPages = Array.from(pathCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([path, views]) => {
        const pd = pathDurationMap.get(path);
        return {
          path,
          views,
          sharePct: pageViews > 0 ? Math.round((views / pageViews) * 100) : 0,
          avgTimeSec: pd && pd.count > 0 ? Math.round(pd.sum / pd.count) : 0,
        };
      });

    const landingPages = Array.from(landingCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([path, count]) => ({
        path,
        sessions: count,
        exits: exitCounts.get(path) || 0,
      }));

    const referrers = Object.entries(referrerCounts)
      .map(([channel, count]) => ({
        channel,
        count,
        pct: pageViews > 0 ? Math.round((count / pageViews) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const browsers = Array.from(browserCounts.entries())
      .map(([name, count]) => ({
        name,
        count,
        sharePct: pageViews > 0 ? Math.round((count / pageViews) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const osBreakdown = Array.from(osCounts.entries())
      .map(([name, count]) => ({
        name,
        count,
        sharePct: pageViews > 0 ? Math.round((count / pageViews) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const utmCampaigns = Array.from(utmCampaignCounts.entries())
      .map(([campaign, count]) => ({ campaign, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const visitorCountries = Array.from(visitorCountryCounts.entries())
      .map(([name, count]) => ({
        name,
        count,
        sharePct: pageViews > 0 ? Math.round((count / pageViews) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const eventStream = realtimeEvents.slice(0, 12).map((ev) => ({
      id: ev.id,
      eventType: ev.eventType,
      path: ev.path,
      device: classifyDevice(ev.userAgent),
      browser: classifyBrowser(ev.userAgent),
      createdAt: ev.createdAt,
    }));

    const trafficSeries = Array.from(trafficMap.values()).map((b) => ({
      label: b.label,
      pageViews: b.pageViews,
      sessions: b.sessionSet.size,
    }));

    const categoryPerformance = categoryRows
      .map((c) => {
        const pubCount = c.articles.length;
        const totalCatViews = c.articles.reduce((sum, a) => sum + (a.viewCount || 0), 0);
        return {
          name: c.name,
          slug: c.slug,
          articleCount: pubCount,
          views: totalCatViews,
          totalViews: totalCatViews,
          avgViews: pubCount > 0 ? Math.round(totalCatViews / pubCount) : 0,
        };
      })
      .sort((a, b) => b.totalViews - a.totalViews || b.articleCount - a.articleCount);

    const countryMap = new Map<string, { articles: number; views: number }>();
    const stateMap = new Map<string, { articles: number; views: number }>();
    for (const row of publishedGeoRows) {
      const cc = (row.countryCode || 'IN').toUpperCase();
      const ce = countryMap.get(cc) || { articles: 0, views: 0 };
      ce.articles += 1;
      ce.views += row.viewCount || 0;
      countryMap.set(cc, ce);

      if (row.stateName && row.stateName.trim()) {
        const st = row.stateName.trim();
        const se = stateMap.get(st) || { articles: 0, views: 0 };
        se.articles += 1;
        se.views += row.viewCount || 0;
        stateMap.set(st, se);
      }
    }

    const geoBreakdown = {
      topCountries: Array.from(countryMap.entries())
        .map(([countryCode, stats]) => ({
          countryCode,
          name: resolveCountryDisplayName(countryCode),
          count: stats.views || stats.articles,
          articles: stats.articles,
          views: stats.views,
        }))
        .sort((a, b) => b.views - a.views || b.articles - a.articles)
        .slice(0, 8),
      topStates: Array.from(stateMap.entries())
        .map(([stateName, stats]) => ({
          name: stateName,
          stateName,
          count: stats.views || stats.articles,
          articles: stats.articles,
          views: stats.views,
        }))
        .sort((a, b) => b.views - a.views || b.articles - a.articles)
        .slice(0, 8),
    };

    const totalViews = Math.max(totalPageViewEvents, articleViewAgg._sum.viewCount ?? 0);

    return NextResponse.json({
      range,
      realtime: {
        activeLast5m: active5mSet.size,
        activeLast30m: active30mSet.size,
        pulseByMinute: pulseBuckets,
        recentPaths,
        eventStream,
      },
      overview: {
        pageViews,
        prevPageViews,
        pageViewsDeltaPct: computeDeltaPct(pageViews, prevPageViews),
        sessions,
        prevSessions,
        sessionsDeltaPct: computeDeltaPct(sessions, prevSessions),
        newUsers,
        returningUsers,
        articleReads,
        shares,
        avgViewsPerSession,
        avgEngagementSec,
        avgScrollPct,
        bounceRate,
        engagementRate,
      },
      trafficSeries,
      topPages,
      landingPages,
      referrers,
      utmCampaigns,
      devices,
      browsers,
      osBreakdown,
      visitorCountries,
      categoryPerformance,
      geoBreakdown,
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

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireApiAuth({ roles: ['SUPER_ADMIN', 'ADMIN'] });
    if (auth.errorResponse) return auth.errorResponse;

    await prisma.$transaction([
      prisma.analyticsEvent.deleteMany({}),
      prisma.searchLog.deleteMany({}),
      prisma.article.updateMany({
        data: { viewCount: 0 },
      }),
    ]);

    await logAuditEvent({
      userId: auth.user.id,
      action: 'ANALYTICS_RESET',
      entityType: 'AnalyticsEvent',
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Analytics reset error:', error);
    return safeServerError('Failed to reset analytics data');
  }
}
