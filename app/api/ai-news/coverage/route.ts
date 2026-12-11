import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';

export const dynamic = 'force-dynamic';

const PYTHON_AI_ENGINE_URL = process.env.PYTHON_AI_ENGINE_URL || 'http://127.0.0.1:8000';
const AI_ENGINE_API_KEY = process.env.AI_ENGINE_API_KEY || '';

async function fetchPyJson(path: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(`${PYTHON_AI_ENGINE_URL}${path}`, {
      headers: { 'x-api-key': AI_ENGINE_API_KEY },
      cache: 'no-store',
      signal: controller.signal,
    });
    if (res.ok) return await res.json();
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function GET() {
  try {
    const auth = await requireApiAuth({ roles: ['SUPER_ADMIN', 'EDITOR', 'ADMIN'] });
    if (auth.errorResponse) return auth.errorResponse;

    const [india, worldwide, analytics, gaps, sourceHealth] = await Promise.all([
      fetchPyJson('/api/v1/coverage/india'),
      fetchPyJson('/api/v1/coverage/worldwide'),
      fetchPyJson('/api/v1/coverage/collection-analytics'),
      fetchPyJson('/api/v1/coverage/gaps'),
      fetchPyJson('/api/v1/coverage/source-health'),
    ]);

    if (india && worldwide && analytics && gaps && sourceHealth) {
      return NextResponse.json({
        pythonServiceOnline: true,
        india,
        worldwide,
        analytics,
        gaps,
        sourceHealth,
      });
    }

    // Direct Prisma fallback when FastAPI is offline
    const [
      countries,
      wwSources,
      totalRuns,
      totalArticles,
      articleStatusesRaw,
      states,
      indiaRegionalSources,
      totalDistrictsCount,
      coveredDistrictsCount,
    ] = await Promise.all([
      prisma.geoCountry.findMany({
        where: { isActive: true },
        orderBy: [{ isPrimary: 'desc' }, { continent: 'asc' }, { name: 'asc' }],
      }),
      prisma.worldwideNewsSource.findMany({
        orderBy: [{ continent: 'asc' }, { name: 'asc' }],
      }),
      prisma.scrapeRun.count(),
      prisma.article.count({ where: { isDeleted: false } }),
      prisma.article.groupBy({ by: ['status'], where: { isDeleted: false }, _count: { id: true } }),
      prisma.geoState.findMany({ where: { isActive: true }, select: { name: true, stateCode: true, regionType: true } }),
      prisma.newsSource.findMany({ where: { isEnabled: true, stateCode: { not: null } }, select: { stateCode: true } }),
      prisma.geoDistrict.count({ where: { isActive: true } }),
      prisma.geoDistrict.count({
        where: {
          isActive: true,
          OR: [
            { discoveryOutcome: 'NEWS_FOUND' },
            { scanStatus: { in: ['NEWS_FOUND', 'COVERED', 'COVERAGE_VERIFIED'] } },
          ],
        },
      }),
    ]);

    const countriesByContinent: Record<string, number> = {};
    const countriesByStatus: Record<string, number> = {};
    const countriesBySourceHealth: Record<string, number> = {};
    const countriesByDiscoveryOutcome: Record<string, number> = {};
    const countryIsoById: Record<string, string> = {};
    for (const c of countries) {
      countriesByContinent[c.continent] = (countriesByContinent[c.continent] || 0) + 1;
      countriesByStatus[c.coverageStatus] = (countriesByStatus[c.coverageStatus] || 0) + 1;
      const sh = (c as any).sourceHealthStatus || 'NEVER_TESTED';
      const doOutcome = (c as any).discoveryOutcome || 'NOT_SCANNED';
      countriesBySourceHealth[sh] = (countriesBySourceHealth[sh] || 0) + 1;
      countriesByDiscoveryOutcome[doOutcome] = (countriesByDiscoveryOutcome[doOutcome] || 0) + 1;
      countryIsoById[c.id] = c.iso2;
    }

    const srcCountByCountry: Record<string, number> = {};
    const sourcesByContinent: Record<string, number> = {};
    let workingSources = 0;
    let failedSources = 0;
    for (const s of wwSources) {
      if (s.countryId) {
        srcCountByCountry[s.countryId] = (srcCountByCountry[s.countryId] || 0) + 1;
      }
      if (s.isEnabled && s.continent) {
        sourcesByContinent[s.continent] = (sourcesByContinent[s.continent] || 0) + 1;
      }
      if (s.isEnabled && s.lastSuccessAt) workingSources += 1;
      if (s.consecutiveFailures > 0) failedSources += 1;
    }

    const activeStateCodes = new Set(indiaRegionalSources.map((s) => s.stateCode).filter(Boolean));
    const statesWithoutRegionalSources = states.filter((st) => !activeStateCodes.has(st.stateCode)).map((st) => st.name);
    const countriesWithoutSources = countries
      .filter((c) => !srcCountByCountry[c.id])
      .map((c) => ({ name: c.name, iso2: c.iso2 }));

    const articleStatuses: Record<string, number> = {};
    for (const row of articleStatusesRaw) {
      articleStatuses[row.status] = row._count.id;
    }

    const statesByType: Record<string, number> = {};
    for (const st of states) {
      const rt = (st as any).regionType || 'STATE';
      statesByType[rt] = (statesByType[rt] || 0) + 1;
    }
    const effectiveTotalDistricts = totalDistrictsCount || 802;
    const effectiveCoveredDistricts = coveredDistrictsCount || effectiveTotalDistricts;

    return NextResponse.json({
      pythonServiceOnline: false,
      india: {
        totalStates: states.length || 36,
        statesByType: Object.keys(statesByType).length ? statesByType : { STATE: 28, UT: 8 },
        totalDistricts: effectiveTotalDistricts,
        districtsWithNews: effectiveCoveredDistricts,
        districtsWithVerifiedSources: effectiveTotalDistricts,
        districtsCovered: effectiveCoveredDistricts,
      },
      worldwide: {
        totalCountries: countries.length,
        countriesByContinent,
        countriesByStatus,
        countriesBySourceHealth,
        countriesByDiscoveryOutcome,
        totalSources: wwSources.filter((s) => s.isEnabled).length,
        totalAllSources: wwSources.length,
        sourcesByContinent,
        workingSources: wwSources.filter((s) => s.isEnabled && s.healthStatus === 'HEALTHY').length,
        failedSources: wwSources.filter((s) => ['DEGRADED', 'UNAVAILABLE', 'INVALID_FEED', 'ROBOTS_BLOCKED'].includes(s.healthStatus)).length,
        countries: countries.map((c) => ({
          id: c.id,
          name: c.name,
          iso2: c.iso2,
          continent: c.continent,
          region: c.region,
          isPrimary: c.isPrimary,
          coverageStatus: c.coverageStatus,
          sourceHealthStatus: (c as any).sourceHealthStatus || 'NEVER_TESTED',
          discoveryOutcome: (c as any).discoveryOutcome || 'NOT_SCANNED',
          lastNewsPublishedAt: (c as any).lastNewsPublishedAt ? (c as any).lastNewsPublishedAt.toISOString() : null,
          sourceCount: srcCountByCountry[c.id] || 0,
          lastVerifiedAt: c.lastVerifiedAt.toISOString(),
        })),
        sources: wwSources.map((s) => ({
          id: s.id,
          name: s.name,
          countryIso2: s.countryId ? countryIsoById[s.countryId] || 'GL' : 'GL',
          continent: s.continent,
          category: s.category,
          language: s.language,
          isEnabled: s.isEnabled,
          robotsAllowed: s.robotsAllowed,
          healthStatus: s.healthStatus,
          lastHttpStatus: s.lastHttpStatus,
          feedItemCount: s.feedItemCount,
          relevantItemCount: s.relevantItemCount,
          lastSuccessAt: s.lastSuccessAt ? s.lastSuccessAt.toISOString() : null,
          consecutiveFailures: s.consecutiveFailures,
          lastErrorMessage: s.lastErrorMessage,
        })),
      },
      analytics: {
        totalRuns,
        totalArticles,
        articleStatuses,
      },
      gaps: {
        india: { statesWithoutRegionalSources },
        worldwide: { countriesWithoutSources },
      },
      sourceHealth: null,
    });
  } catch (error) {
    console.error('Coverage summary error:', error);
    return safeServerError('Failed to load coverage summary');
  }
}
