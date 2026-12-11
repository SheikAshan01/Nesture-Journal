'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useTheme } from '@/components/common/ThemeProvider';
import { getCategoryBadgeStyle } from '@/lib/theme';
import { OVERSEAS_GEO_HIERARCHY } from '@/lib/geo/overseas-hierarchy';
import CustomizerSectionHandles, { broadcastCustomizerResize } from '@/components/common/CustomizerSectionHandles';
import {
  Layers,
  ArrowRight,
  Clock,
  Calendar,
  ShieldCheck,
  Building,
  Home,
  Coins,
  Scale,
  Construction,
  Cpu,
  MapPin,
  RotateCcw,
  Flame,
  Zap,
} from 'lucide-react';

interface GeoHierarchyNode {
  iso2: string;
  name: string;
  publishedCount: number;
  states: Array<{
    name: string;
    publishedCount: number;
    districts: Array<{
      name: string;
      publishedCount: number;
    }>;
  }>;
}

interface ArticleItem {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  featuredImage: string | null;
  category: { name: string; slug: string; color: string | null };
  publicationDate: string;
  readingTime: number;
  sourceName: string | null;
  sourceUrl: string | null;
  countryCode?: string | null;
  stateName?: string | null;
  districtName?: string | null;
  isTrending: boolean;
  isBreaking: boolean;
}

const SECTOR_TABS = [
  { label: 'All Sectors', slug: 'all', icon: Layers },
  { label: 'Residential', slug: 'residential', icon: Home },
  { label: 'Commercial', slug: 'commercial', icon: Building },
  { label: 'Development', slug: 'development', icon: Construction },
  { label: 'Finance & REITs', slug: 'finance', icon: Coins },
  { label: 'Legal & RERA', slug: 'legal', icon: Scale },
  { label: 'Realty Tech', slug: 'realty-tech', icon: Cpu },
];

function resolveCountryLabel(countryCode?: string | null): string {
  const cc = (countryCode || 'IN').toUpperCase();
  if (cc === 'IN') return 'India';
  if (cc === 'GL') return 'Global';
  if (OVERSEAS_GEO_HIERARCHY[cc]?.name) return OVERSEAS_GEO_HIERARCHY[cc].name;
  try {
    const dn = new Intl.DisplayNames(['en'], { type: 'region' });
    return dn.of(cc) || cc;
  } catch {
    return cc;
  }
}

function formatLocationLabel(
  countryCode?: string | null,
  stateName?: string | null,
  districtName?: string | null
): string {
  const country = resolveCountryLabel(countryCode);
  const parts: string[] = [];
  if (districtName && districtName.trim()) {
    parts.push(districtName.trim());
  }
  if (stateName && stateName.trim() && stateName.trim().toLowerCase() !== (districtName || '').trim().toLowerCase()) {
    parts.push(stateName.trim());
  }
  if (parts.length > 0) {
    return `${parts.join(', ')} • ${country}`;
  }
  return country;
}

export default function SectorSpotlight() {
  const { theme } = useTheme();
  const [activeTab, setActiveTab] = useState('all');
  const [articles, setArticles] = useState<ArticleItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [geoCountries, setGeoCountries] = useState<GeoHierarchyNode[]>([]);
  const [filterCountry, setFilterCountry] = useState('');
  const [filterState, setFilterState] = useState('');
  const [filterDistrict, setFilterDistrict] = useState('');
  const dragBaseRef = useRef({ imgHeight: 160, widthPct: 66 });

  useEffect(() => {
    fetch('/api/geo/hierarchy?scope=published', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.countries) setGeoCountries(data.countries);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const sp = new URLSearchParams({ status: 'PUBLISHED', limit: '25' });
    if (activeTab !== 'all') sp.set('category', activeTab);
    if (filterCountry) sp.set('country', filterCountry);
    if (filterState) sp.set('state', filterState);
    if (filterDistrict) sp.set('district', filterDistrict);

    fetch(`/api/articles?${sp.toString()}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.articles) {
          setArticles(data.articles);
          setTotalCount(data?.pagination?.total ?? data.articles.length);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [activeTab, filterCountry, filterState, filterDistrict]);

  const filtered =
    activeTab === 'all'
      ? articles
      : articles.filter((a) => a.category?.slug === activeTab);

  const displayArticles = filtered.slice(0, 8);

  if (theme?.sections && theme.sections.sectorSpotlight === false) {
    return null;
  }

  return (
    <section className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-8 border-t border-editorialBorder/80">
      {/* Header with Title and Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-1.5 h-6 bg-emerald-brand rounded-full flex-shrink-0"></span>
            <h2 className="font-serif font-bold text-xl sm:text-2xl text-editorialText-primary tracking-tight">
              Sector Intelligence &amp; Market Coverage
            </h2>
            <span className="text-[11px] bg-emerald-light text-emerald-deep font-mono font-bold px-2.5 py-0.5 rounded-full border border-emerald-brand/30 tabular-nums">
              {totalCount || articles.length} Stories
            </span>
          </div>
          <p className="text-xs sm:text-sm text-editorialText-secondary mt-1">
            Real-time reporting, regulatory decisions, institutional transactions, and infrastructure corridors.
          </p>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar pb-1 max-w-full">
          {SECTOR_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.slug;
            return (
              <button
                key={tab.slug}
                type="button"
                onClick={() => setActiveTab(tab.slug)}
                className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 btn-press ${
                  isActive
                    ? 'bg-navy-900 text-white shadow-xs'
                    : 'bg-softBg text-editorialText-secondary hover:text-editorialText-primary hover:bg-gray-200/80 border border-editorialBorder'
                }`}
              >
                <Icon size={13} className={isActive ? 'text-emerald-light' : 'text-editorialText-muted'} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Highlighted Cascading Location Filter Bar (Country -> State -> District) */}
      {(() => {
        const activeCountryObj = geoCountries.find((c) => c.iso2 === filterCountry);
        const stateOptions = filterCountry
          ? activeCountryObj?.states || []
          : geoCountries.find((c) => c.iso2 === 'IN')?.states || [];
        const activeStateObj = stateOptions.find((s) => s.name === filterState);
        const districtOptions = activeStateObj?.districts || [];
        const hasGeoFilter = Boolean(filterCountry || filterState || filterDistrict);
        const explorerHref = (() => {
          const sp = new URLSearchParams();
          if (filterCountry) sp.set('country', filterCountry);
          if (filterState) sp.set('state', filterState);
          if (filterDistrict) sp.set('district', filterDistrict);
          if (activeTab !== 'all') sp.set('category', activeTab);
          const qs = sp.toString();
          return qs ? `/articles?${qs}` : '/articles';
        })();

        const getSelectClass = (isActive: boolean, extra = '') =>
          `w-full sm:w-auto sm:max-w-[230px] min-w-0 px-2.5 py-1.5 rounded-lg text-xs transition-all focus:outline-none ${
            isActive
              ? 'bg-emerald-50/90 border-2 border-emerald-brand ring-2 ring-emerald-500/25 text-emerald-950 font-bold shadow-xs focus:ring-emerald-500/35'
              : 'bg-white/95 border border-emerald-200/90 hover:border-emerald-400 text-editorialText-primary font-semibold shadow-xs focus:border-emerald-brand focus:ring-2 focus:ring-emerald-500/20'
          } ${extra}`.trim();

        return (
          <div
            data-testid="location-filter-bar"
            className="mb-6 rounded-2xl bg-gradient-to-r from-emerald-50/95 via-white to-amber-50/85 border-2 border-emerald-400/70 shadow-[0_6px_20px_-6px_rgba(0,143,90,0.16)] ring-2 ring-emerald-500/10 px-3.5 py-3 sm:px-4 sm:py-3.5 transition-all"
          >
            <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 sm:gap-3 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-navy-900 text-white text-[11px] font-bold uppercase tracking-wider shadow-xs self-start lg:self-auto shrink-0">
                <MapPin size={13} className="text-amber-300 shrink-0" />
                <span>FILTER BY LOCATION</span>
              </span>

              <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 flex-1 min-w-0">
                <select
                  aria-label="Filter by Country"
                  value={filterCountry}
                  onChange={(e) => {
                    setFilterCountry(e.target.value);
                    setFilterState('');
                    setFilterDistrict('');
                  }}
                  className={getSelectClass(Boolean(filterCountry))}
                >
                  <option value="">All Countries (India &amp; Overseas)</option>
                  {geoCountries
                    .filter((c) => c.iso2 === 'IN' || c.publishedCount > 0)
                    .map((c) => (
                      <option key={c.iso2} value={c.iso2}>
                        {c.name} ({c.publishedCount})
                      </option>
                    ))}
                </select>

                <select
                  aria-label="Filter by State"
                  value={filterState}
                  onChange={(e) => {
                    const nextState = e.target.value;
                    if (!filterCountry && nextState) setFilterCountry('IN');
                    setFilterState(nextState);
                    setFilterDistrict('');
                  }}
                  className={getSelectClass(Boolean(filterState))}
                >
                  <option value="">{filterCountry ? 'All States / Regions' : 'All Indian States & UTs'}</option>
                  {stateOptions.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name} ({s.publishedCount})
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by District"
                  value={filterDistrict}
                  disabled={!filterState}
                  onChange={(e) => setFilterDistrict(e.target.value)}
                  className={getSelectClass(
                    Boolean(filterDistrict),
                    'disabled:opacity-55 disabled:bg-gray-50/80 disabled:border-gray-200 disabled:cursor-not-allowed'
                  )}
                >
                  <option value="">{filterState ? 'All Districts / Cities' : 'Select State First'}</option>
                  {districtOptions.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name} ({d.publishedCount})
                    </option>
                  ))}
                </select>

                {hasGeoFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterCountry('');
                      setFilterState('');
                      setFilterDistrict('');
                    }}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-bold text-rose-700 bg-rose-50/90 hover:bg-rose-100 border border-rose-200 rounded-lg shadow-xs transition"
                  >
                    <RotateCcw size={12} />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              <Link
                href={explorerHref}
                className="w-full sm:w-auto lg:ml-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-emerald-900 border border-emerald-300 hover:border-emerald-500 text-xs font-bold shadow-xs transition whitespace-nowrap shrink-0"
              >
                <span>Browse Full Directory</span>
                <ArrowRight size={12} />
              </Link>
            </div>
          </div>
        );
      })()}

      {/* Full-Width Responsive Sector News Grid */}
      {(() => {
        const sectorImgHeight = parseInt((theme as any)?.sectorImageHeight || '160px', 10) || 160;
        const sectorCols = (theme as any)?.sectorColumns || '4';
        const sectorColClass =
          sectorCols === '2'
            ? 'grid-cols-1 sm:grid-cols-2'
            : sectorCols === '3'
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

        return (
          <div className="w-full min-w-0 relative rounded-2xl">
            <CustomizerSectionHandles
              badgeText={`Sector Grid: ${sectorCols}-Cols × ${sectorImgHeight}px`}
              bottomLabel={`Resize Sector Images (${sectorImgHeight}px)`}
              sideLabel={`${sectorCols}-Cols`}
              onDragStart={() => {
                dragBaseRef.current.imgHeight = sectorImgHeight;
              }}
              onVerticalDrag={(deltaY) => {
                const nextH = Math.max(90, Math.min(280, dragBaseRef.current.imgHeight + Math.round(deltaY / 2)));
                broadcastCustomizerResize({ sectorImageHeight: `${nextH}px` } as any);
              }}
              onHorizontalClick={() => {
                const nextCols = sectorCols === '4' ? '3' : sectorCols === '3' ? '2' : '4';
                broadcastCustomizerResize({ sectorColumns: nextCols } as any);
              }}
            />

            {loading && displayArticles.length === 0 ? (
              <div className={`grid ${sectorColClass} gap-4 sm:gap-5`}>
                {[0, 1, 2, 3].map((skel) => (
                  <div
                    key={skel}
                    style={{ borderRadius: theme?.borderRadius || '12px' }}
                    className="bg-white border border-editorialBorder overflow-hidden animate-pulse"
                  >
                    <div style={{ height: `${sectorImgHeight}px` }} className="bg-gray-200" />
                    <div className="p-3.5 space-y-2">
                      <div className="h-3 w-24 bg-gray-200 rounded" />
                      <div className="h-4 w-full bg-gray-200 rounded" />
                      <div className="h-3 w-4/5 bg-gray-100 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className={`grid ${sectorColClass} gap-4 sm:gap-5`}>
                {displayArticles.map((art) => {
                  const locationText = formatLocationLabel(art.countryCode, art.stateName, art.districtName);
                  const dateText = new Date(art.publicationDate || Date.now()).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  });

                  return (
                    <article
                      key={art.id}
                      style={{ borderRadius: theme?.borderRadius || '12px' }}
                      className="bg-white rounded-xl border border-editorialBorder hover:border-emerald-brand/60 shadow-xs hover:shadow-lg transition-all duration-300 flex flex-col justify-between overflow-hidden card-hover-modern group min-w-0"
                    >
                      <div className="min-w-0">
                        {/* Thumbnail with Verified Source Shield & Read Time */}
                        <Link
                          href={`/articles/${art.slug}`}
                          style={{ height: `${sectorImgHeight}px` }}
                          className="block bg-softBg relative overflow-hidden"
                        >
                          <img
                            src={
                              art.featuredImage ||
                              'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=600&q=80'
                            }
                            alt={art.title}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src =
                                'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=600&q=80';
                            }}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-navy-950/70 via-transparent to-navy-950/20" />

                          {/* Top Left: Verified Source Shield */}
                          <div className="absolute top-2.5 left-2.5 max-w-[65%] bg-navy-950/80 backdrop-blur-xs text-white text-[9px] font-mono font-semibold px-2 py-0.5 rounded-md border border-white/15 flex items-center space-x-1 truncate">
                            <ShieldCheck size={10} className="text-emerald-400 flex-shrink-0" />
                            <span className="truncate">{art.sourceName || 'Nesture Editorial'}</span>
                          </div>

                          {/* Top Right: Breaking / Trending Micro-Badge */}
                          {(art.isBreaking || art.isTrending) && (
                            <div
                              className={`absolute top-2.5 right-2.5 px-1.5 py-0.5 rounded-md text-[8px] font-mono font-bold uppercase tracking-wider flex items-center gap-0.5 shadow-xs ${
                                art.isBreaking
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-amber-400 text-navy-950'
                              }`}
                            >
                              {art.isBreaking ? <Zap size={9} /> : <Flame size={9} />}
                              <span>{art.isBreaking ? 'Breaking' : 'Trending'}</span>
                            </div>
                          )}

                          {/* Bottom Left: Location Pill on Thumbnail */}
                          <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2 text-[9px] text-white font-mono">
                            <span className="inline-flex items-center gap-1 bg-black/55 backdrop-blur-xs px-2 py-0.5 rounded border border-white/15 truncate max-w-[70%]">
                              <MapPin size={9} className="text-amber-300 flex-shrink-0" />
                              <span className="truncate">{locationText}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 bg-black/55 backdrop-blur-xs px-1.5 py-0.5 rounded border border-white/15 flex-shrink-0">
                              <Clock size={9} className="text-emerald-300" />
                              <span>{art.readingTime || 4}m</span>
                            </span>
                          </div>
                        </Link>

                        {/* Body Content */}
                        <div className="p-3.5 space-y-2 min-w-0">
                          <div className="flex items-center justify-between gap-2 min-w-0">
                            <span
                              style={getCategoryBadgeStyle(art.category?.name || 'General', theme?.categoryColors)}
                              className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border truncate max-w-[55%]"
                            >
                              {art.category?.name || 'General'}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] text-editorialText-secondary font-mono flex-shrink-0">
                              <Calendar size={10} className="text-editorialText-muted" />
                              <span>{dateText}</span>
                            </span>
                          </div>

                          <h3 className="font-serif font-bold text-xs sm:text-sm text-editorialText-primary group-hover:text-emerald-brand transition line-clamp-2 leading-snug">
                            <Link href={`/articles/${art.slug}`}>{art.title}</Link>
                          </h3>

                          <p className="text-[11px] text-editorialText-secondary line-clamp-2 leading-relaxed">
                            {art.shortDescription}
                          </p>
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-[10px] text-editorialText-secondary font-mono border-t border-editorialBorder/60 bg-softBg/40">
                        <span className="inline-flex items-center gap-1 truncate min-w-0">
                          <Clock size={10} className="text-emerald-brand flex-shrink-0" />
                          <span>{art.readingTime || 4} min read</span>
                        </span>
                        <Link
                          href={`/articles/${art.slug}`}
                          className="inline-flex items-center space-x-1 text-emerald-brand font-bold hover:underline flex-shrink-0"
                        >
                          <span>Read Story</span>
                          <ArrowRight size={11} className="group-hover:translate-x-0.5 transition-transform" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {displayArticles.length === 0 && !loading && (
              <div className="p-8 text-center bg-softBg rounded-xl border border-editorialBorder text-xs text-editorialText-secondary space-y-2">
                <div>
                  No published articles found
                  {filterDistrict ? ` in ${filterDistrict}` : filterState ? ` in ${filterState}` : ''}
                  {activeTab !== 'all' ? ` under ${activeTab}` : ''}.
                </div>
                {(filterCountry || filterState || filterDistrict) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (filterDistrict) {
                        setFilterDistrict('');
                      } else {
                        setFilterCountry('');
                        setFilterState('');
                        setFilterDistrict('');
                      }
                    }}
                    className="px-3.5 py-1.5 bg-navy-900 text-white rounded-lg text-xs font-bold hover:bg-navy-800 transition"
                  >
                    {filterDistrict ? `Show All in ${filterState}` : 'Reset Location Filter'}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })()}
    </section>
  );
}
