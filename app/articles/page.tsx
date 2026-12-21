import React from 'react';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import RealtyStocksTicker from '@/components/home/RealtyStocksTicker';
import LocationExplorerFilters, { FilterHierarchyNode } from '@/components/articles/LocationExplorerFilters';
import prisma from '@/lib/db';
import Link from 'next/link';
import { Clock, ArrowRight, MapPin, ChevronRight } from 'lucide-react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'All Editorial Articles & Location Explorer | Nesture Journal',
  description:
    'Browse Nesture Journal real estate publications filtered by Country (India & Overseas), State/Region, District/City, and Sector.',
  alternates: { canonical: '/articles' },
};

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface ArticlesPageProps {
  searchParams?: Promise<{
    country?: string;
    state?: string;
    district?: string;
    category?: string;
    q?: string;
    page?: string;
    lang?: string;
    sort?: string;
    period?: string;
  }>;
}

export default async function ArticlesPage({ searchParams }: ArticlesPageProps) {
  const countryFilter = ((await searchParams)?.country || '').trim().toUpperCase();
  const stateFilter = ((await searchParams)?.state || '').trim();
  const districtFilter = ((await searchParams)?.district || '').trim();
  const categoryFilter = ((await searchParams)?.category || '').trim();
  const qFilter = ((await searchParams)?.q || '').trim();
  const page = Math.max(1, parseInt((await searchParams)?.page || '1', 10) || 1);
  const limit = 18;
  const skip = (page - 1) * limit;

  const where: any = {
    status: 'PUBLISHED',
    AND:[{OR:[{publicationDate:null},{publicationDate:{lte:new Date()}}]}],
    isDeleted: false,
  };
  const filters=await searchParams;
  const {lang='',sort='',period=''}=filters||{};
  if(['en','ta','hi'].includes(lang)) where.originalLanguage=lang;
  if(['1','7','30','365'].includes(period)) where.publicationDate={gte:new Date(Date.now()-Number(period)*86400000)};
  if (countryFilter) where.countryCode = countryFilter;
  if (stateFilter) where.stateName = stateFilter;
  if (districtFilter) where.districtName = districtFilter;
  if (categoryFilter) where.category = { slug: categoryFilter };
  if (qFilter) {
    where.OR = [
      { title: { contains: qFilter, mode: 'insensitive' } },
      { shortDescription: { contains: qFilter, mode: 'insensitive' } },
      { districtName: { contains: qFilter, mode: 'insensitive' } },
      { stateName: { contains: qFilter, mode: 'insensitive' } },
    ];
  }

  let articles: any[] = [];
  let totalCount = 0;
  let categories: Array<{ id: string; name: string; slug: string }> = [];
  let facetRows: Array<{
    _count:{_all:number};
    countryCode: string | null;
    stateName: string | null;
    districtName: string | null;
  }> = [];
  let geoCountries: Array<{ iso2: string; name: string; isPrimary: boolean }> = [];
  let indiaStates: Array<{ name: string; districts: Array<{ name: string }> }> = [];

  try {
    [articles, totalCount, categories, facetRows, geoCountries, indiaStates] = await Promise.all([
      prisma.article.findMany({
        where,
        include: {
          category: true,
          author: true,
        },
        orderBy: sort==='popular'?[{viewCount:'desc'},{id:'desc'}]:[{ isBreaking: 'desc' }, { publicationDate: 'desc' }, { updatedDate: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.article.count({ where }),
      prisma.category.findMany({
        select: { id: true, name: true, slug: true },
        orderBy: { name: 'asc' },
      }),
      prisma.article.groupBy({
        where: { status: 'PUBLISHED', isDeleted: false },
        by:['countryCode','stateName','districtName'],_count:{_all:true},
      }),
      prisma.geoCountry.findMany({
        where: { isActive: true },
        orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }],
        select: { iso2: true, name: true, isPrimary: true },
      }),
      prisma.geoState.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: {
          name: true,
          districts: {
            where: { isActive: true },
            orderBy: { name: 'asc' },
            select: { name: true },
          },
        },
      }),
    ]);
  } catch {}

  const countryNameMap = new Map<string, string>();
  for (const gc of geoCountries) {
    countryNameMap.set(gc.iso2.toUpperCase(), gc.name.split(',')[0].trim());
  }
  countryNameMap.set('IN', 'India');
  countryNameMap.set('ZZ', 'Global Markets');

  // Build clean cascading Country -> State -> District hierarchy with live counts
  const countsMap = new Map<
    string,
    {
      count: number;
      states: Map<string, { count: number; districts: Map<string, number> }>;
    }
  >();

  for (const row of facetRows) {
    const cc = (row.countryCode || 'IN').toUpperCase();
    const st = (row.stateName || (cc === 'IN' ? 'All India (National)' : 'National')).trim();
    const dist = (row.districtName || st).trim();

    if (!countsMap.has(cc)) countsMap.set(cc, { count: 0, states: new Map() });
    const ce = countsMap.get(cc)!;
    ce.count += row._count._all;

    if (!ce.states.has(st)) ce.states.set(st, { count: 0, districts: new Map() });
    const se = ce.states.get(st)!;
    se.count += row._count._all;
    se.districts.set(dist, (se.districts.get(dist) || 0) + row._count._all);
  }

  const hierarchyCountries: FilterHierarchyNode[] = [];
  // India first with ALL 36 active GeoStates & their districts ordered alphabetically
  const inCounts = countsMap.get('IN');
  const inStateNodes = indiaStates.map((st) => {
    const stCounts = inCounts?.states.get(st.name);
    const dSet = new Set<string>(st.districts.map((d) => d.name));
    if (stCounts) Array.from(stCounts.districts.keys()).forEach((d) => dSet.add(d));
    return {
      name: st.name,
      publishedCount: stCounts?.count || 0,
      districts: Array.from(dSet)
        .sort((a, b) => a.localeCompare(b))
        .map((d) => ({
          name: d,
          publishedCount: stCounts?.districts.get(d) || 0,
        })),
    };
  });
  if (inCounts?.states.has('All India (National)')) {
    const nat = inCounts.states.get('All India (National)')!;
    inStateNodes.push({
      name: 'All India (National)',
      publishedCount: nat.count,
      districts: Array.from(nat.districts.entries()).map(([name, cnt]) => ({
        name,
        publishedCount: cnt,
      })),
    });
  }
  hierarchyCountries.push({
    iso2: 'IN',
    name: 'India',
    publishedCount: inCounts?.count || 0,
    states: inStateNodes,
  });

  // Overseas countries sorted by published story count then alphabetical name
  const ovEntries = Array.from(countsMap.entries())
    .filter(([iso2]) => iso2 !== 'IN')
    .sort((a, b) => {
      if (b[1].count !== a[1].count) return b[1].count - a[1].count;
      return (countryNameMap.get(a[0]) || a[0]).localeCompare(countryNameMap.get(b[0]) || b[0]);
    });

  for (const [iso2, cVal] of ovEntries) {
    hierarchyCountries.push({
      iso2,
      name: countryNameMap.get(iso2) || iso2,
      publishedCount: cVal.count,
      states: Array.from(cVal.states.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([stName, stVal]) => ({
          name: stName,
          publishedCount: stVal.count,
          districts: Array.from(stVal.districts.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([dName, cnt]) => ({
              name: dName,
              publishedCount: cnt,
            })),
        })),
    });
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const activeCountryName = countryFilter ? countryNameMap.get(countryFilter) || countryFilter : '';

  const buildPageHref = (targetPage: number) => {
    const sp = new URLSearchParams();
    if (countryFilter) sp.set('country', countryFilter);
    if (stateFilter) sp.set('state', stateFilter);
    if (districtFilter) sp.set('district', districtFilter);
    if (categoryFilter) sp.set('category', categoryFilter);
    if(lang) sp.set('lang',lang);
    if(period) sp.set('period',period);
    if(sort) sp.set('sort',sort);
    if (qFilter) sp.set('q', qFilter);
    sp.set('page', String(targetPage));
    return `/articles?${sp.toString()}`;
  };

  return (
    <>
      <Header />
      <RealtyStocksTicker />

      <main className="flex-1 max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 w-full space-y-6">
        {/* Ordered Location Breadcrumb */}
        <nav className="flex items-center flex-wrap gap-1.5 text-xs text-gray-500">
          <Link href="/" className="hover:text-emerald-brand">
            Home
          </Link>
          <ChevronRight size={12} />
          <Link href="/articles" className="hover:text-emerald-brand font-medium text-editorialText-primary">
            Location Explorer
          </Link>
          {countryFilter && (
            <>
              <ChevronRight size={12} />
              <Link
                href={`/articles?country=${countryFilter}`}
                className="hover:text-emerald-brand font-semibold text-editorialText-primary"
              >
                {activeCountryName}
              </Link>
            </>
          )}
          {stateFilter && (
            <>
              <ChevronRight size={12} />
              <Link
                href={`/articles?${new URLSearchParams({
                  ...(countryFilter ? { country: countryFilter } : {}),
                  state: stateFilter,
                }).toString()}`}
                className="hover:text-emerald-brand font-semibold text-editorialText-primary"
              >
                {stateFilter}
              </Link>
            </>
          )}
          {districtFilter && (
            <>
              <ChevronRight size={12} />
              <span className="text-emerald-deep font-bold">{districtFilter}</span>
            </>
          )}
        </nav>

        {/* Page Title */}
        <div className="border-b border-editorialBorder pb-5 sm:pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center space-x-3 mb-2">
              <div className="w-1.5 h-6 bg-emerald-brand rounded-full"></div>
              <h1 className="font-serif font-bold text-2xl sm:text-3xl text-editorialText-primary tracking-tight">
                Editorial Publications &amp; Location Explorer
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-editorialText-secondary max-w-2xl">
              Browse neatly organized real estate reporting across India (State &rarr; District) and Overseas (Country &rarr; Region &rarr; City).
            </p>
          </div>
          <div className="text-xs font-mono font-bold px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 self-start sm:self-auto">
            {totalCount} Published Stories
          </div>
        </div>

        <nav aria-label="Property guides" className="flex flex-wrap gap-4 text-sm font-semibold text-emerald-800">
          <Link href="/guides/en">How to read a property report</Link>
          <Link href="/guides/ta" lang="ta">தமிழ் வழிகாட்டி</Link>
          <Link href="/guides/hi" lang="hi">हिन्दी मार्गदर्शिका</Link>
        </nav>
        {/* Cascading Location & Topic Filter Bar */}
        <LocationExplorerFilters
          countries={hierarchyCountries}
          categories={categories}
          initialCountry={countryFilter}
          initialState={stateFilter}
          initialDistrict={districtFilter}
          initialCategory={categoryFilter}
          initialQ={qFilter}
        />

        <form className="flex flex-wrap items-center gap-3 text-sm py-4">
          {Object.entries({country:countryFilter,state:stateFilter,district:districtFilter,category:categoryFilter,q:qFilter}).map(([key,val])=>val && <input key={key} type="hidden" name={key} value={val}/>)}
          <select aria-label="Language" name="lang" defaultValue={lang} className="border rounded-lg p-2"><option value="">All languages</option><option value="ta">தமிழ்</option><option value="hi">हिन्दी</option><option value="en">English</option></select>
          <select aria-label="Sort" name="sort" defaultValue={sort} className="border rounded-lg p-2"><option value="">Latest</option><option value="popular">Most read</option></select>
          <select aria-label="Period" name="period" defaultValue={period} className="border rounded-lg p-2"><option value="">Any time</option><option value="1">24 hours</option><option value="7">7 days</option><option value="30">30 days</option><option value="365">One year</option></select>
          <button className="bg-emerald-800 text-white rounded-lg px-5 py-2">Apply filters</button><Link href="/saved">Saved articles →</Link>
        </form>
        {/* Articles Grid */}
        {articles.length === 0 ? (
          <div className="bg-white rounded-2xl border border-editorialBorder p-10 text-center space-y-2">
            <div className="font-serif font-bold text-lg text-editorialText-primary">
              No published stories matched those filters
            </div>
            <p className="text-xs text-gray-500">
              Try clearing the district filter or browse all published stories in {stateFilter || activeCountryName || 'Nesture Journal'}.
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              {districtFilter && stateFilter && (
                <Link
                  href={`/articles?${new URLSearchParams({
                    ...(countryFilter ? { country: countryFilter } : {}),
                    state: stateFilter,
                  }).toString()}`}
                  className="px-4 py-2 bg-navy-900 text-white text-xs font-bold rounded-lg"
                >
                  Show All in {stateFilter}
                </Link>
              )}
              <Link
                href="/articles"
                className="px-4 py-2 bg-emerald-brand text-white text-xs font-bold rounded-lg"
              >
                Show All Published Articles
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {articles.map((art) => {
              const cc = (art.countryCode || 'IN').toUpperCase();
              const cLabel = countryNameMap.get(cc) || cc;
              const locParts = [art.districtName, art.stateName, cLabel].filter(Boolean);
              const locLabel = locParts.slice(0, 3).join(', ');
              return (
                <article
                  key={art.id}
                  className="group bg-white rounded-xl border border-editorialBorder hover:border-emerald-brand/40 shadow-xs hover:shadow-md transition duration-200 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {art.featuredImage && (
                      <div className="aspect-[16/10] bg-gray-100 overflow-hidden">
                        <img
                          src={art.featuredImage}
                          alt={art.imageAlt || art.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      </div>
                    )}

                    <div className="p-5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-semibold text-emerald-brand">
                        <div className="flex items-center space-x-1.5">
                          <span>{art.category?.name}</span>
                          <span className="text-gray-300">|</span>
                          <span className="text-gray-400 font-normal">
                            {art.publicationDate
                              ? new Date(art.publicationDate).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })
                              : 'Recent'}
                          </span>
                        </div>
                        {locLabel && (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-softBg border border-editorialBorder text-[10px] text-gray-600 font-medium max-w-full">
                            <MapPin size={10} className="text-emerald-brand flex-shrink-0" />
                            <span className="truncate">{locLabel}</span>
                          </span>
                        )}
                      </div>

                      <h2 className="font-serif font-bold text-base text-editorialText-primary group-hover:text-emerald-brand transition leading-snug line-clamp-2">
                        <Link href={`/articles/${art.slug}`}>{art.title}</Link>
                      </h2>

                      <p className="text-xs text-editorialText-secondary line-clamp-3 leading-relaxed">
                        {art.shortDescription}
                      </p>
                    </div>
                  </div>

                  <div className="p-5 pt-0 flex items-center justify-between text-xs text-editorialText-secondary border-t border-transparent">
                    <div className="flex items-center space-x-1.5 font-mono text-[11px] text-gray-400">
                      <Clock size={13} />
                      <span>{art.readingTime} min read</span>
                    </div>
                    <Link
                      href={`/articles/${art.slug}`}
                      className="text-xs font-semibold text-emerald-brand hover:underline flex items-center space-x-1"
                    >
                      <span>Read Article</span>
                      <ArrowRight size={12} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-4 border-t border-editorialBorder text-xs">
            <div className="text-gray-500 font-mono">
              Page {page} of {totalPages} ({totalCount} stories)
            </div>
            <div className="flex items-center space-x-2">
              {page > 1 && (
                <Link
                  href={buildPageHref(page - 1)}
                  className="px-3 py-1.5 bg-white border border-editorialBorder rounded-lg font-semibold hover:bg-softBg transition"
                >
                  ← Prev
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={buildPageHref(page + 1)}
                  className="px-3 py-1.5 bg-emerald-brand text-white rounded-lg font-semibold hover:bg-emerald-hover transition"
                >
                  Next →
                </Link>
              )}
            </div>
          </div>
        )}
      </main>

      <Footer />
    </>
  );
}
