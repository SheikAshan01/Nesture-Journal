'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useTheme } from '@/components/common/ThemeProvider';
import { getCategoryBadgeStyle } from '@/lib/theme';
import { OVERSEAS_GEO_HIERARCHY } from '@/lib/geo/overseas-hierarchy';
import CustomizerSectionHandles, { broadcastCustomizerResize } from '@/components/common/CustomizerSectionHandles';
import LiveRealtyChart from '@/components/market/LiveRealtyChart';
import type { LiveMarketOverview, MarketRange } from '@/lib/market/live-market';
import {
  Clock,
  Calendar,
  Bookmark,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Building,
  BarChart2,
  Globe,
  Cpu,
  MapPin,
  ShieldCheck,
  Map as MapIcon,
  FileText,
  Landmark,
} from 'lucide-react';

interface ArticleItem {
  id: string;
  title: string;
  slug: string;
  category: string;
  categorySlug: string;
  date: string;
  summary: string;
  readingTime: number;
  image: string;
  sourceName: string;
  locationLabel: string;
}

interface GeoCoverageSummary {
  indiaStates: number;
  indiaDistricts: number;
  overseasCountries: number;
  liveReports: number;
}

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

export default function LatestInsightsSection() {
  const { theme } = useTheme();
  const [bookmarked, setBookmarked] = useState<Record<string, boolean>>({});
  const [articles, setArticles] = useState<ArticleItem[]>([]);
  const [articlesLoaded, setArticlesLoaded] = useState(false);
  const [market, setMarket] = useState<LiveMarketOverview | null>(null);
  const [marketRange, setMarketRange] = useState<MarketRange>('6mo');
  const [marketLoading, setMarketLoading] = useState(false);
  const [geoSummary, setGeoSummary] = useState<GeoCoverageSummary | null>(null);
  const insightsRowRef = useRef<HTMLDivElement>(null);
  const dragBaseRef = useRef({ imgHeight: 180, marketHeight: 404, widthPct: 58, rowWidth: 1200 });

  const fetchMarket = async (r: MarketRange) => {
    setMarketLoading(true);
    try {
      const res = await fetch(`/api/market?range=${r}`, { cache: 'no-store' });
      if (res.ok) {
        const json: LiveMarketOverview = await res.json();
        if (json?.index) setMarket(json);
      }
    } catch {
      // keep previous live state
    } finally {
      setMarketLoading(false);
    }
  };

  useEffect(() => {
    fetch('/api/articles?status=PUBLISHED&limit=6', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.articles && data.articles.length > 0) {
          const mapped = data.articles.map((a: any) => ({
            id: a.id,
            title: a.title,
            slug: a.slug,
            category: a.category?.name || 'General',
            categorySlug: a.category?.slug || 'general',
            date: new Date(a.publicationDate || Date.now()).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            }),
            summary: a.shortDescription,
            readingTime: a.readingTime || 5,
            image: a.featuredImage || '',
            sourceName: a.sourceName || 'Nesture Editorial',
            locationLabel: formatLocationLabel(a.countryCode, a.stateName, a.districtName),
          }));
          setArticles(mapped);
        }
      })
      .catch(() => {})
      .finally(() => setArticlesLoaded(true));
  }, []);

  useEffect(() => {
    fetch('/api/geo/hierarchy?scope=published', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.summary && Array.isArray(data?.countries)) {
          const liveReports = data.countries.reduce(
            (sum: number, c: any) => sum + (Number(c.publishedCount) || 0),
            0
          );
          setGeoSummary({
            indiaStates: Number(data.summary.indiaStates) || 36,
            indiaDistricts: Number(data.summary.indiaDistricts) || 802,
            overseasCountries: Number(data.summary.overseasCountriesWithPublished) || 0,
            liveReports,
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchMarket(marketRange);
    const intervalId = setInterval(() => fetchMarket(marketRange), 60_000);
    return () => clearInterval(intervalId);
  }, [marketRange]);

  const toggleBookmark = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    setBookmarked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const hiddenPages = theme?.hiddenPages || [];
  const isPageVisible = (p: string) => !hiddenPages.includes(p);

  if (theme?.sections && theme.sections.latestInsights === false) {
    return null;
  }

  const showMarketIntelligence = theme?.sections?.marketIntelligence !== false;
  const cols = theme?.insightsCardColumns || '2';
  const widthPct = Math.max(35, Math.min(100, Number((theme as any)?.insightsWidthPct) || 58));
  const imgHeightNum = parseInt(theme?.insightsCardImageHeight || '180px', 10) || 180;
  const marketHeightNum = parseInt(theme?.marketWidgetHeight || '404px', 10) || 404;
  const colClass =
    cols === '1'
      ? 'grid-cols-1'
      : cols === '3'
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2';

  return (
    <section className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-3 mb-5 sm:mb-6">
        <div className="flex items-center space-x-2 sm:space-x-2.5 min-w-0">
          <div className="w-1.5 h-5 sm:h-6 bg-emerald-brand rounded-full flex-shrink-0"></div>
          <div className="min-w-0">
            <h2 className="font-serif font-bold text-xl sm:text-2xl text-editorialText-primary tracking-tight truncate">
              Latest Insights
            </h2>
          </div>
        </div>

        {isPageVisible('/articles') && (
          <Link
            href="/articles"
            className="text-xs font-semibold text-emerald-brand hover:underline flex items-center space-x-1 group flex-shrink-0"
          >
            <span>View All Articles</span>
            <ArrowRight size={13} className="group-hover:translate-x-1 transition duration-200" />
          </Link>
        )}
      </div>

      {/* Main Row: Articles on Left (Resizable %), Market Intelligence on Right */}
      <div ref={insightsRowRef} className="flex flex-col lg:flex-row lg:flex-wrap items-start gap-5 sm:gap-6">
        {/* Left: Article Cards Grid */}
        <div
          style={
            {
              '--insights-w': showMarketIntelligence ? `${widthPct}%` : '100%',
            } as React.CSSProperties
          }
          className={`w-full lg:w-[var(--insights-w)] flex-shrink-0 grid ${colClass} gap-4 sm:gap-5 relative rounded-2xl`}
        >
          <CustomizerSectionHandles
            badgeText={`Insights: ${cols}-Cols • ${widthPct}% × ${imgHeightNum}px`}
            bottomLabel={`Resize Card Image (${imgHeightNum}px)`}
            sideLabel={`Width ${widthPct}% • ${cols}-Cols`}
            onDragStart={() => {
              dragBaseRef.current.imgHeight = imgHeightNum;
              dragBaseRef.current.widthPct = widthPct;
              dragBaseRef.current.rowWidth = insightsRowRef.current?.getBoundingClientRect().width || 1200;
            }}
            onVerticalDrag={(deltaY) => {
              const nextH = Math.max(80, Math.min(420, dragBaseRef.current.imgHeight + Math.round(deltaY / 2)));
              broadcastCustomizerResize({ insightsCardImageHeight: `${nextH}px` });
            }}
            onHorizontalDrag={(deltaX) => {
              const rowW = Math.max(320, dragBaseRef.current.rowWidth || 1200);
              const deltaPct = Math.round((deltaX / rowW) * 100);
              const nextW = Math.max(35, Math.min(100, dragBaseRef.current.widthPct + deltaPct));
              if (nextW !== widthPct) {
                broadcastCustomizerResize({ insightsWidthPct: nextW });
              }
            }}
            onHorizontalClick={() => {
              const nextCols = cols === '1' ? '2' : cols === '2' ? '3' : '1';
              broadcastCustomizerResize({ insightsCardColumns: nextCols });
            }}
          />
          {!articlesLoaded &&
            [0, 1, 2, 3].map((skel) => (
              <div
                key={skel}
                className="bg-white border border-editorialBorder rounded-xl overflow-hidden animate-pulse"
              >
                <div style={{ height: `${imgHeightNum}px` }} className="bg-gray-200" />
                <div className="p-4 space-y-2.5">
                  <div className="h-3 w-20 bg-gray-200 rounded" />
                  <div className="h-4 w-full bg-gray-200 rounded" />
                  <div className="h-3 w-4/5 bg-gray-100 rounded" />
                </div>
              </div>
            ))}
          {articles.map((article) => (
            <article
              key={article.id}
              style={{ borderRadius: theme?.borderRadius || '14px' }}
              className="group bg-white border border-editorialBorder hover:border-emerald-brand/50 shadow-xs hover:shadow-lg transition duration-300 overflow-hidden flex flex-col justify-between card-hover-modern min-w-0"
            >
              <div className="min-w-0">
                {/* Image with Source Shield & Location Pill */}
                <Link
                  href={`/articles/${article.slug}`}
                  style={{ height: `${imgHeightNum}px` }}
                  className="block bg-softBg overflow-hidden relative"
                >
                  <img
                    src={
                      article.image ||
                      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=600&q=80'
                    }
                    alt={article.title}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src =
                        'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=600&q=80';
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy-950/65 via-transparent to-navy-950/20" />

                  <div className="absolute top-2.5 left-2.5 max-w-[75%] bg-navy-950/80 backdrop-blur-xs text-white text-[9px] font-mono font-semibold px-2 py-0.5 rounded-md border border-white/15 inline-flex items-center gap-1 truncate">
                    <ShieldCheck size={10} className="text-emerald-400 shrink-0" />
                    <span className="truncate">{article.sourceName}</span>
                  </div>

                  <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 bg-black/55 backdrop-blur-xs text-white text-[9px] font-mono px-2 py-0.5 rounded border border-white/15 truncate max-w-full">
                      <MapPin size={9} className="text-amber-300 shrink-0" />
                      <span className="truncate">{article.locationLabel}</span>
                    </span>
                  </div>
                </Link>

                {/* Content */}
                <div className="p-3.5 sm:p-4 space-y-2 min-w-0">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span
                      style={getCategoryBadgeStyle(article.category, theme?.categoryColors)}
                      className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border truncate max-w-[55%]"
                    >
                      {article.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] text-editorialText-secondary font-mono flex-shrink-0">
                      <Calendar size={10} className="text-editorialText-muted" />
                      <span>{article.date}</span>
                    </span>
                  </div>

                  <h3 className="font-serif font-bold text-sm text-editorialText-primary group-hover:text-emerald-brand transition leading-snug line-clamp-2">
                    <Link href={`/articles/${article.slug}`}>{article.title}</Link>
                  </h3>

                  <p className="text-xs text-editorialText-secondary line-clamp-3 leading-relaxed">
                    {article.summary}
                  </p>
                </div>
              </div>

              {/* Card Footer */}
              <div className="px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-editorialText-secondary border-t border-editorialBorder/60 bg-softBg/35">
                <div className="flex items-center space-x-2 text-[10px] sm:text-[11px] font-mono min-w-0">
                  <span className="inline-flex items-center gap-1 flex-shrink-0">
                    <Clock size={12} className="text-emerald-brand flex-shrink-0" />
                    <span>{article.readingTime} min read</span>
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <Link
                    href={`/articles/${article.slug}`}
                    className="text-[10px] font-mono font-bold text-emerald-brand hover:underline inline-flex items-center gap-0.5"
                  >
                    <span>Read</span>
                    <ArrowRight size={10} />
                  </Link>
                  <button
                    type="button"
                    onClick={(e) => toggleBookmark(article.id, e)}
                    aria-label="Bookmark article"
                    className="p-1 text-editorialText-muted hover:text-emerald-brand transition"
                  >
                    <Bookmark
                      size={14}
                      className={bookmarked[article.id] ? 'fill-emerald-brand text-emerald-brand' : ''}
                    />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Right: Market Intelligence Widget (5 Cols) */}
        {showMarketIntelligence && (
          <div
            style={{
              minHeight: theme?.marketWidgetHeight || '404px',
            }}
            className="w-full lg:flex-1 lg:min-w-[300px] flex flex-col h-fit self-start relative rounded-xl"
          >
            <CustomizerSectionHandles
              badgeText={`Market Widget: ${100 - widthPct}% × ${marketHeightNum}px`}
              bottomLabel={`Resize Market Widget (${marketHeightNum}px)`}
              sideLabel={`Width ${Math.max(20, 100 - widthPct)}%`}
              onDragStart={() => {
                dragBaseRef.current.marketHeight = marketHeightNum;
                dragBaseRef.current.widthPct = widthPct;
                dragBaseRef.current.rowWidth = insightsRowRef.current?.getBoundingClientRect().width || 1200;
              }}
              onVerticalDrag={(deltaY) => {
                const nextH = Math.max(240, Math.min(800, dragBaseRef.current.marketHeight + deltaY));
                broadcastCustomizerResize({ marketWidgetHeight: `${nextH}px` });
              }}
              onHorizontalDrag={(deltaX) => {
                const rowW = Math.max(320, dragBaseRef.current.rowWidth || 1200);
                const deltaPct = Math.round((deltaX / rowW) * 100);
                const nextInsightsW = Math.max(35, Math.min(75, dragBaseRef.current.widthPct - deltaPct));
                if (nextInsightsW !== widthPct) {
                  broadcastCustomizerResize({ insightsWidthPct: nextInsightsW });
                }
              }}
            />
            {/* Header pill */}
            <div className="bg-emerald-deep text-white p-3 sm:p-3.5 rounded-t-xl flex items-center justify-between gap-2 shadow-sm">
              <div className="flex items-center space-x-2.5 min-w-0">
                <TrendingUp size={18} className="text-emerald-light flex-shrink-0" />
                <div className="min-w-0">
                  <h3 className="font-serif font-bold text-xs sm:text-sm leading-tight truncate">
                    Market Intelligence
                  </h3>
                  <p className="text-[9px] sm:text-[10px] text-emerald-light opacity-90 mt-0.5 truncate">
                    Live NSE indices, sector benchmarks &amp; regional coverage
                  </p>
                </div>
              </div>
              <span className="text-[9px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-white/15 border border-white/20 flex-shrink-0">
                LIVE FEED
              </span>
            </div>

            {/* Main Card Body */}
            <div className="bg-white rounded-b-xl border border-t-0 border-editorialBorder p-4 sm:p-5 shadow-sm space-y-4">
              {/* Index Header */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center space-x-1.5">
                      <span className="relative flex h-2 w-2 flex-shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                      </span>
                      <h4 className="font-serif font-bold text-xs sm:text-sm text-editorialText-primary truncate">
                        {market?.index?.name || 'NIFTY Realty Index'}
                      </h4>
                    </div>
                    <div className="text-[8px] sm:text-[9px] text-emerald-700 font-mono uppercase mt-0.5 truncate font-semibold">
                      {market?.index?.subtitle || `NSE LIVE BENCHMARK • ${marketRange.toUpperCase()}`}
                    </div>
                  </div>
                  {(() => {
                    const pct = market?.index?.periodChangePercent ?? 0;
                    const idxUp = pct >= 0;
                    return (
                      <div
                        className={`px-2 sm:px-2.5 py-0.5 sm:py-1 text-white rounded text-[11px] sm:text-xs font-bold font-mono flex-shrink-0 inline-flex items-center space-x-1 tabular-nums ${
                          idxUp ? 'bg-emerald-brand' : 'bg-red-600'
                        }`}
                      >
                        {idxUp ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                        <span>
                          {market?.index?.currentValue
                            ? market.index.currentValue.toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })
                            : '...'}
                        </span>
                        <span className="text-[9px] sm:text-[10px] font-normal">
                          {market ? `${idxUp ? '+' : ''}${pct.toFixed(2)}%` : ''}
                        </span>
                      </div>
                    );
                  })()}
                </div>

                {/* Interactive Live Chart on Left + 3 Real KPI Stats Stacked on Right */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-center mt-3">
                  <div className="xl:col-span-7 min-w-0">
                    <LiveRealtyChart
                      dataPoints={market?.index?.dataPoints || []}
                      range={marketRange}
                      onRangeChange={(r) => setMarketRange(r)}
                      compact
                      accentColor={theme?.primaryColor || '#008F5A'}
                      loading={marketLoading}
                    />
                  </div>

                  {/* 3 Live KPI Cards */}
                  <div className="xl:col-span-5 grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-2">
                    {(market?.kpis || [
                      { key: 'k1', label: 'Housing Developers', value: 'Loading...', sublabel: 'Live NSE residential index', isPositive: true },
                      { key: 'k2', label: 'Commercial & Infra', value: 'Loading...', sublabel: 'Live NSE commercial index', isPositive: true },
                      { key: 'k3', label: 'Coverage Network', value: 'Loading...', sublabel: 'Live district coverage', isPositive: true },
                    ]).map((kpi, idx) => {
                      const Icon = idx === 0 ? Building : idx === 1 ? BarChart2 : Globe;
                      return (
                        <div
                          key={kpi.key}
                          className="bg-softBg border border-editorialBorder p-2.5 rounded-lg flex items-center space-x-2 min-w-0"
                        >
                          <div className="p-1.5 bg-emerald-100 text-emerald-deep rounded flex-shrink-0">
                            <Icon size={14} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[9px] text-editorialText-secondary font-medium truncate">{kpi.label}</div>
                            <div
                              className={`text-xs font-bold font-mono truncate tabular-nums ${
                                kpi.isPositive ? 'text-emerald-brand' : 'text-red-600'
                              }`}
                            >
                              {kpi.value}
                            </div>
                            <div className="text-[9px] text-editorialText-muted truncate">{kpi.sublabel}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Pan-India & Global Coverage Summary Strip */}
              <div
                data-testid="coverage-summary-strip"
                className="bg-navy-900 text-white rounded-xl p-3 sm:p-3.5 border border-navy-800 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Globe size={13} className="text-emerald-light shrink-0" />
                    <span className="text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-light truncate">
                      Pan-India &amp; Global Coverage
                    </span>
                  </div>
                  {isPageVisible('/articles') && (
                    <Link
                      href="/articles"
                      className="text-[10px] font-mono text-gray-300 hover:text-emerald-light inline-flex items-center gap-1 flex-shrink-0 transition"
                    >
                      <span>Explore Regions</span>
                      <ArrowRight size={10} />
                    </Link>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="bg-navy-950/70 border border-navy-800 rounded-lg px-2.5 py-2 min-w-0">
                    <div className="flex items-center gap-1 text-[9px] text-gray-400 font-medium truncate">
                      <Landmark size={10} className="text-emerald-brand shrink-0" />
                      <span className="truncate">Indian States</span>
                    </div>
                    <div className="text-sm font-mono font-bold text-white tabular-nums mt-0.5">
                      {geoSummary ? geoSummary.indiaStates : '36'}
                    </div>
                  </div>

                  <div className="bg-navy-950/70 border border-navy-800 rounded-lg px-2.5 py-2 min-w-0">
                    <div className="flex items-center gap-1 text-[9px] text-gray-400 font-medium truncate">
                      <MapIcon size={10} className="text-amber-300 shrink-0" />
                      <span className="truncate">Districts</span>
                    </div>
                    <div className="text-sm font-mono font-bold text-white tabular-nums mt-0.5">
                      {geoSummary ? geoSummary.indiaDistricts.toLocaleString('en-IN') : '802'}
                    </div>
                  </div>

                  <div className="bg-navy-950/70 border border-navy-800 rounded-lg px-2.5 py-2 min-w-0">
                    <div className="flex items-center gap-1 text-[9px] text-gray-400 font-medium truncate">
                      <Globe size={10} className="text-sky-400 shrink-0" />
                      <span className="truncate">Overseas</span>
                    </div>
                    <div className="text-sm font-mono font-bold text-white tabular-nums mt-0.5">
                      {geoSummary ? geoSummary.overseasCountries : '—'}
                    </div>
                  </div>

                  <div className="bg-navy-950/70 border border-navy-800 rounded-lg px-2.5 py-2 min-w-0">
                    <div className="flex items-center gap-1 text-[9px] text-gray-400 font-medium truncate">
                      <FileText size={10} className="text-emerald-400 shrink-0" />
                      <span className="truncate">Live Reports</span>
                    </div>
                    <div className="text-sm font-mono font-bold text-emerald-light tabular-nums mt-0.5">
                      {geoSummary ? geoSummary.liveReports.toLocaleString('en-IN') : '—'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom AI Market Insights Banner */}
              <div className="bg-emerald-50/70 border border-emerald-brand/20 p-3 sm:p-3.5 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 bg-emerald-brand/10 border border-emerald-brand/30 rounded-lg flex items-center justify-center text-emerald-brand flex-shrink-0">
                    <Cpu size={16} />
                  </div>
                  <div className="min-w-0">
                    <h5 className="font-serif font-bold text-xs text-editorialText-primary truncate">
                      AI Market Insights
                    </h5>
                    <p className="text-[9px] sm:text-[10px] text-editorialText-secondary line-clamp-1 sm:line-clamp-none">
                      Auto-updated trends, category analysis and opportunities.
                    </p>
                  </div>
                </div>

                {isPageVisible('/market-intelligence') && (
                  <Link
                    href="/market-intelligence"
                    className="w-full sm:w-auto text-center px-3 sm:px-3.5 py-1.5 sm:py-2 bg-emerald-deep hover:bg-emerald-brand text-white rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap shadow-xs transition flex items-center justify-center space-x-1 flex-shrink-0 btn-press"
                  >
                    <span>Explore Insights</span>
                    <ArrowRight size={12} />
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
