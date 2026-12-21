import React from 'react';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import RealtyStocksTicker from '@/components/home/RealtyStocksTicker';
import prisma from '@/lib/db';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Clock, ArrowRight, MapPin, ChevronRight } from 'lucide-react';
import LocationExplorerFilters, { FilterHierarchyNode } from '@/components/articles/LocationExplorerFilters';
import type { Metadata } from 'next';
import { getSiteUrl } from '@/lib/seo/site-url';

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{
    country?: string;
    state?: string;
    district?: string;
    q?: string;
    page?: string;
  }>;
}

export async function generateMetadata({ params, searchParams }: CategoryPageProps): Promise<Metadata> {
  const category = await prisma.category.findUnique({
    where: { slug: (await params).slug },
  });

  if (!category) {
    return { title: 'Category Not Found | Nesture Journal', robots: { index: false, follow: false } };
  }

  const siteUrl = getSiteUrl();
  const locParts = [(await searchParams)?.district, (await searchParams)?.state, (await searchParams)?.country].filter(Boolean);
  const locSuffix = locParts.length > 0 ? ` — ${locParts.join(', ')}` : '';
  const baseTitle = (category.seoTitle || `${category.name} Real Estate News & Market Trends`).trim();
  const withLoc = locSuffix ? `${baseTitle.replace(/\s*\|\s*Nesture Journal$/i, '')}${locSuffix}` : baseTitle;
  const title = /nesture journal$/i.test(withLoc) ? withLoc : `${withLoc} | Nesture Journal`;
  const description =
    category.seoDescription ||
    category.description ||
    `In-depth real estate reporting, policy updates, and regional market intelligence in ${category.name}${locSuffix}.`;

  return {
    title,
    description,
    keywords: [category.name, `${category.name} Real Estate`, 'India Property News', ...locParts as string[]],
    alternates: { canonical: `${siteUrl}/category/${category.slug}` },
    openGraph: {
      title,
      description,
      url: `${siteUrl}/category/${category.slug}`,
      siteName: 'Nesture Journal',
      locale: 'en_IN',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const category = await prisma.category.findUnique({
    where: { slug: (await params).slug },
    include: { subcategories: true },
  });

  if (!category) {
    notFound();
  }

  const basePath = `/category/${category.slug}`;
  const countryFilter = ((await searchParams)?.country || '').trim().toUpperCase();
  const stateFilter = ((await searchParams)?.state || '').trim();
  const districtFilter = ((await searchParams)?.district || '').trim();
  const qFilter = ((await searchParams)?.q || '').trim();
  const page = Math.max(1, parseInt((await searchParams)?.page || '1', 10) || 1);
  const limit = 18;
  const skip = (page - 1) * limit;

  const where: any = {
    categoryId: category.id,
    status: 'PUBLISHED',
    isDeleted: false,
  };
  if (countryFilter) where.countryCode = countryFilter;
  if (stateFilter) where.stateName = stateFilter;
  if (districtFilter) where.districtName = districtFilter;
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
  let facetRows: Array<{
    countryCode: string | null;
    stateName: string | null;
    districtName: string | null;
  }> = [];
  let geoCountries: Array<{ iso2: string; name: string; isPrimary: boolean }> = [];
  let indiaStates: Array<{ name: string; districts: Array<{ name: string }> }> = [];

  try {
    [articles, totalCount, facetRows, geoCountries, indiaStates] = await Promise.all([
      prisma.article.findMany({
        where,
        include: { author: true },
        orderBy: [{ isBreaking: 'desc' }, { publicationDate: 'desc' }, { updatedDate: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.article.count({ where }),
      prisma.article.findMany({
        where: { categoryId: category.id, status: 'PUBLISHED', isDeleted: false },
        select: { countryCode: true, stateName: true, districtName: true },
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

  // Build cascading Country -> State -> District hierarchy scoped to published stories in this category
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
    ce.count += 1;

    if (!ce.states.has(st)) ce.states.set(st, { count: 0, districts: new Map() });
    const se = ce.states.get(st)!;
    se.count += 1;
    se.districts.set(dist, (se.districts.get(dist) || 0) + 1);
  }

  const hierarchyCountries: FilterHierarchyNode[] = [];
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

  if (countryFilter && countryFilter !== 'IN' && !countsMap.has(countryFilter)) {
    hierarchyCountries.push({
      iso2: countryFilter,
      name: countryNameMap.get(countryFilter) || countryFilter,
      publishedCount: 0,
      states: [],
    });
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const activeCountryName = countryFilter ? countryNameMap.get(countryFilter) || countryFilter : '';

  const buildPageHref = (targetPage: number) => {
    const sp = new URLSearchParams();
    if (countryFilter) sp.set('country', countryFilter);
    if (stateFilter) sp.set('state', stateFilter);
    if (districtFilter) sp.set('district', districtFilter);
    if (qFilter) sp.set('q', qFilter);
    sp.set('page', String(targetPage));
    return `${basePath}?${sp.toString()}`;
  };

  return (
    <>
      <Header />
      <RealtyStocksTicker />

      <main className="flex-1 max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 w-full space-y-6">
        {/* Ordered Location Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs text-gray-500">
          <Link href="/" className="hover:text-emerald-brand">
            Home
          </Link>
          <ChevronRight size={12} />
          <Link href="/articles" className="hover:text-emerald-brand">
            Categories
          </Link>
          <ChevronRight size={12} />
          <Link
            href={basePath}
            className={`hover:text-emerald-brand ${
              !countryFilter && !stateFilter && !districtFilter
                ? 'text-editorialText-primary font-semibold'
                : 'font-medium text-editorialText-primary'
            }`}
          >
            {category.name}
          </Link>
          {countryFilter && (
            <>
              <ChevronRight size={12} />
              <Link
                href={`${basePath}?country=${countryFilter}`}
                className={`hover:text-emerald-brand font-semibold ${
                  !stateFilter && !districtFilter ? 'text-emerald-deep font-bold' : 'text-editorialText-primary'
                }`}
              >
                {activeCountryName}
              </Link>
            </>
          )}
          {stateFilter && (
            <>
              <ChevronRight size={12} />
              <Link
                href={`${basePath}?${new URLSearchParams({
                  ...(countryFilter ? { country: countryFilter } : {}),
                  state: stateFilter,
                }).toString()}`}
                className={`hover:text-emerald-brand font-semibold ${
                  !districtFilter ? 'text-emerald-deep font-bold' : 'text-editorialText-primary'
                }`}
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

        {/* Category Header */}
        <div className="border-b border-editorialBorder pb-5 sm:pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center space-x-3 mb-2">
              <span
                className="w-2.5 h-7 rounded-full shrink-0"
                style={{ backgroundColor: category.color || '#008F5A' }}
              ></span>
              <h1 className="font-serif font-bold text-2xl sm:text-3xl text-editorialText-primary tracking-tight">
                {category.name}
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-editorialText-secondary max-w-2xl">
              {category.description || `Comprehensive editorial coverage and analysis for ${category.name.toLowerCase()} properties.`}
            </p>

            {/* Subcategories Ribbon */}
            {category.subcategories.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-gray-100">
                <span className="text-xs text-gray-400 font-medium mr-1">Topics:</span>
                {category.subcategories.map((sub) => (
                  <Link
                    key={sub.id}
                    href={`/category/${category.slug}/${sub.slug}`}
                    className="px-3 py-1 bg-softBg hover:bg-emerald-50 text-editorialText-secondary hover:text-emerald-brand text-xs rounded-full border border-editorialBorder transition"
                  >
                    {sub.name}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="text-xs font-mono font-bold px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 self-start sm:self-auto shrink-0">
            {totalCount} Published Stories
          </div>
        </div>

        {/* Cascading Location Filter Bar */}
        <LocationExplorerFilters
          countries={hierarchyCountries}
          basePath={basePath}
          hideCategorySelect
          initialCountry={countryFilter}
          initialState={stateFilter}
          initialDistrict={districtFilter}
          initialCategory=""
          initialQ={qFilter}
        />

        {/* Articles List */}
        {articles.length > 0 ? (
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
                        <span>
                          {art.publicationDate
                            ? new Date(art.publicationDate).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })
                            : 'Recent'}
                        </span>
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
                      <span>Read Story</span>
                      <ArrowRight size={12} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-editorialBorder p-10 text-center space-y-2">
            <div className="font-serif font-bold text-lg text-editorialText-primary">
              No published stories in {category.name} matched those filters
            </div>
            <p className="text-xs text-gray-500">
              Try clearing the location filter or view all published {category.name.toLowerCase()} coverage.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              {districtFilter && stateFilter && (
                <Link
                  href={`${basePath}?${new URLSearchParams({
                    ...(countryFilter ? { country: countryFilter } : {}),
                    state: stateFilter,
                  }).toString()}`}
                  className="px-4 py-2 bg-navy-900 text-white text-xs font-bold rounded-lg"
                >
                  Show All in {stateFilter}
                </Link>
              )}
              <Link
                href={basePath}
                className="px-4 py-2 bg-emerald-brand text-white text-xs font-bold rounded-lg"
              >
                Show All {category.name} Stories
              </Link>
            </div>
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
