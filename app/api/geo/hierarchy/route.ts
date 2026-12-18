import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { OVERSEAS_GEO_HIERARCHY } from '@/lib/geo/overseas-hierarchy';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export interface HierarchyDistrictNode {
  name: string;
  publishedCount: number;
  draftCount: number;
  totalCount: number;
}

export interface HierarchyStateNode {
  name: string;
  stateCode?: string;
  regionType?: string;
  publishedCount: number;
  draftCount: number;
  totalCount: number;
  districts: HierarchyDistrictNode[];
}

export interface HierarchyCountryNode {
  iso2: string;
  name: string;
  continent: string;
  isPrimary: boolean;
  publishedCount: number;
  draftCount: number;
  totalCount: number;
  states: HierarchyStateNode[];
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get('scope') || 'all'; // 'all' | 'published'

    const [geoStates, geoCountries, articleRows] = await Promise.all([
      prisma.geoState.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: {
          name: true,
          stateCode: true,
          regionType: true,
          districts: {
            where: { isActive: true },
            orderBy: { name: 'asc' },
            select: { name: true },
          },
        },
      }),
      prisma.geoCountry.findMany({
        where: { isActive: true },
        orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }],
        select: { iso2: true, name: true, continent: true, isPrimary: true },
      }),
      prisma.article.findMany({
        where: {
          isDeleted: false,
          ...(scope === 'published' ? { status: 'PUBLISHED' } : { status: { in: ['PUBLISHED', 'DRAFT', 'PENDING_APPROVAL', 'SCHEDULED'] } }),
        },
        select: {
          status: true,
          countryCode: true,
          stateName: true,
          districtName: true,
        },
      }),
    ]);

    // Map counts keyed by country -> state -> district
    const countsMap = new Map<
      string,
      {
        pub: number;
        draft: number;
        states: Map<
          string,
          {
            pub: number;
            draft: number;
            districts: Map<string, { pub: number; draft: number }>;
          }
        >;
      }
    >();

    for (const row of articleRows) {
      const cc = (row.countryCode || 'IN').toUpperCase();
      const isPub = row.status === 'PUBLISHED';
      const st = (row.stateName || (cc === 'IN' ? 'All India (National)' : 'National')).trim();
      const dist = (row.districtName || st).trim();

      if (!countsMap.has(cc)) {
        countsMap.set(cc, { pub: 0, draft: 0, states: new Map() });
      }
      const cEntry = countsMap.get(cc)!;
      if (isPub) cEntry.pub += 1;
      else cEntry.draft += 1;

      if (!cEntry.states.has(st)) {
        cEntry.states.set(st, { pub: 0, draft: 0, districts: new Map() });
      }
      const sEntry = cEntry.states.get(st)!;
      if (isPub) sEntry.pub += 1;
      else sEntry.draft += 1;

      if (!sEntry.districts.has(dist)) {
        sEntry.districts.set(dist, { pub: 0, draft: 0 });
      }
      const dEntry = sEntry.districts.get(dist)!;
      if (isPub) dEntry.pub += 1;
      else dEntry.draft += 1;
    }

    const countries: HierarchyCountryNode[] = [];

    // 1. Build India node cleanly from all 36 GeoStates + 802 GeoDistricts + article counts
    const inMeta = geoCountries.find((c) => c.iso2.toUpperCase() === 'IN');
    const inCounts = countsMap.get('IN');
    const inStates: HierarchyStateNode[] = geoStates.map((st) => {
      const stCounts = inCounts?.states.get(st.name);
      const distMap = new Map<string, HierarchyDistrictNode>();

      for (const d of st.districts) {
        const dc = stCounts?.districts.get(d.name);
        const pub = dc?.pub || 0;
        const draft = dc?.draft || 0;
        distMap.set(d.name, {
          name: d.name,
          publishedCount: pub,
          draftCount: draft,
          totalCount: pub + draft,
        });
      }
      // Include any extra district names present in articles
      if (stCounts) {
        for (const [dName, dc] of Array.from(stCounts.districts.entries())) {
          if (!distMap.has(dName)) {
            distMap.set(dName, {
              name: dName,
              publishedCount: dc.pub,
              draftCount: dc.draft,
              totalCount: dc.pub + dc.draft,
            });
          }
        }
      }

      const sortedDists = Array.from(distMap.values()).sort((a, b) => a.name.localeCompare(b.name));
      return {
        name: st.name,
        stateCode: st.stateCode,
        regionType: st.regionType,
        publishedCount: stCounts?.pub || 0,
        draftCount: stCounts?.draft || 0,
        totalCount: (stCounts?.pub || 0) + (stCounts?.draft || 0),
        districts: sortedDists,
      };
    });

    // Also include Pan-India National bucket if present in articles
    if (inCounts?.states.has('All India (National)')) {
      const nat = inCounts.states.get('All India (National)')!;
      inStates.push({
        name: 'All India (National)',
        stateCode: 'IN-NAT',
        regionType: 'NATIONAL',
        publishedCount: nat.pub,
        draftCount: nat.draft,
        totalCount: nat.pub + nat.draft,
        districts: Array.from(nat.districts.entries()).map(([name, dc]) => ({
          name,
          publishedCount: dc.pub,
          draftCount: dc.draft,
          totalCount: dc.pub + dc.draft,
        })),
      });
    }

    countries.push({
      iso2: 'IN',
      name: inMeta?.name || 'India',
      continent: inMeta?.continent || 'Asia',
      isPrimary: true,
      publishedCount: inCounts?.pub || 0,
      draftCount: inCounts?.draft || 0,
      totalCount: (inCounts?.pub || 0) + (inCounts?.draft || 0),
      states: inStates,
    });

    // 2. Build Overseas Country -> State/Region -> District/City nodes
    for (const c of geoCountries) {
      const iso2 = c.iso2.toUpperCase();
      if (iso2 === 'IN') continue;
      const cleanName = c.name.split(',')[0].trim();
      const cCounts = countsMap.get(iso2);
      const ovPreset = OVERSEAS_GEO_HIERARCHY[iso2];

      const stateNamesSet = new Set<string>();
      if (ovPreset) {
        Object.keys(ovPreset.states).forEach((s) => stateNamesSet.add(s));
      }
      if (cCounts) {
        Array.from(cCounts.states.keys()).forEach((s) => stateNamesSet.add(s));
      }
      if (stateNamesSet.size === 0) {
        stateNamesSet.add(`${cleanName} National`);
      }

      const stateNodes: HierarchyStateNode[] = Array.from(stateNamesSet)
        .sort((a, b) => a.localeCompare(b))
        .map((stName) => {
          const stCounts = cCounts?.states.get(stName);
          const distNamesSet = new Set<string>(ovPreset?.states[stName] || []);
          if (stCounts) {
            Array.from(stCounts.districts.keys()).forEach((d) => distNamesSet.add(d));
          }
          if (distNamesSet.size === 0) {
            distNamesSet.add(stName === `${cleanName} National` ? cleanName : stName);
          }

          const districts: HierarchyDistrictNode[] = Array.from(distNamesSet)
            .sort((a, b) => a.localeCompare(b))
            .map((dName) => {
              const dc = stCounts?.districts.get(dName);
              const pub = dc?.pub || 0;
              const draft = dc?.draft || 0;
              return {
                name: dName,
                publishedCount: pub,
                draftCount: draft,
                totalCount: pub + draft,
              };
            });

          return {
            name: stName,
            publishedCount: stCounts?.pub || 0,
            draftCount: stCounts?.draft || 0,
            totalCount: (stCounts?.pub || 0) + (stCounts?.draft || 0),
            districts,
          };
        });

      countries.push({
        iso2,
        name: cleanName,
        continent: c.continent || ovPreset?.continent || 'Global',
        isPrimary: false,
        publishedCount: cCounts?.pub || 0,
        draftCount: cCounts?.draft || 0,
        totalCount: (cCounts?.pub || 0) + (cCounts?.draft || 0),
        states: stateNodes,
      });
    }

    // Include GL bucket if articles exist under GL
    if (countsMap.has('GL')) {
      const glCounts = countsMap.get('GL')!;
      countries.push({
        iso2: 'GL',
        name: 'Global Markets',
        continent: 'Global',
        isPrimary: false,
        publishedCount: glCounts.pub,
        draftCount: glCounts.draft,
        totalCount: glCounts.pub + glCounts.draft,
        states: Array.from(glCounts.states.entries()).map(([stName, stVal]) => ({
          name: stName,
          publishedCount: stVal.pub,
          draftCount: stVal.draft,
          totalCount: stVal.pub + stVal.draft,
          districts: Array.from(stVal.districts.entries()).map(([dName, dc]) => ({
            name: dName,
            publishedCount: dc.pub,
            draftCount: dc.draft,
            totalCount: dc.pub + dc.draft,
          })),
        })),
      });
    }

    return NextResponse.json(
      {
        countries,
        summary: {
          totalCountries: countries.length,
          indiaStates: inStates.length,
          indiaDistricts: inStates.reduce((acc, s) => acc + s.districts.length, 0),
          overseasCountriesWithPublished: countries.filter((c) => !c.isPrimary && c.publishedCount > 0).length,
          overseasCountriesWithAnyArticles: countries.filter((c) => !c.isPrimary && c.totalCount > 0).length,
        },
      },
      {
        headers: {
          'Cache-Control':
            scope === 'published'
              ? 'public, s-maxage=60, stale-while-revalidate=300'
              : 'no-store, no-cache, must-revalidate, max-age=0',
        },
      }
    );
  } catch (err: any) {
    console.error('Geo hierarchy API error:', err);
    return NextResponse.json({ countries: [], error: 'Failed to load geo hierarchy' }, { status: 500 });
  }
}
