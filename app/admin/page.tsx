'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AdminLayout from '@/components/admin/AdminLayout';
import {
  Eye,
  CheckCircle,
  FileEdit,
  Search,
  Plus,
  ExternalLink,
  Sparkles,
  Globe,
  BarChart2,
  MapPin,
  ShieldCheck,
  Clock,
  ArrowUpRight,
  RefreshCw,
  Image as ImageIcon,
  FolderTree,
  Palette,
  Sliders,
  Building,
  Landmark,
  Map as MapIcon,
  FileText,
  ArrowRight,
} from 'lucide-react';

export default function AdminDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [seo, setSeo] = useState<any>(null);
  const [pendingDrafts, setPendingDrafts] = useState<any[]>([]);
  const [market, setMarket] = useState<any>(null);
  const [geoSummary, setGeoSummary] = useState<{
    indiaStates: number;
    indiaDistricts: number;
    overseasCountries: number;
    liveReports: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = () => {
    setLoading(true);
    Promise.all([
      fetch('/api/analytics', { cache: 'no-store' }).then((r) => r.json()).catch(() => null),
      fetch('/api/seo/audit', { cache: 'no-store' }).then((r) => r.json()).catch(() => null),
      fetch('/api/articles?status=UNPUBLISHED&limit=5', { cache: 'no-store' }).then((r) => r.json()).catch(() => null),
      fetch('/api/market?range=1mo', { cache: 'no-store' }).then((r) => r.json()).catch(() => null),
      fetch('/api/geo/hierarchy?scope=published', { cache: 'no-store' }).then((r) => r.json()).catch(() => null),
    ]).then(([analyticsJson, seoJson, draftsJson, marketJson, geoJson]) => {
      if (analyticsJson) setData(analyticsJson);
      if (seoJson) setSeo(seoJson);
      if (draftsJson?.articles) setPendingDrafts(draftsJson.articles);
      if (marketJson) setMarket(marketJson);
      if (geoJson?.summary && Array.isArray(geoJson?.countries)) {
        const liveReports = geoJson.countries.reduce(
          (sum: number, c: any) => sum + (Number(c.publishedCount) || 0),
          0
        );
        setGeoSummary({
          indiaStates: Number(geoJson.summary.indiaStates) || 36,
          indiaDistricts: Number(geoJson.summary.indiaDistricts) || 802,
          overseasCountries: Number(geoJson.summary.overseasCountriesWithPublished) || 0,
          liveReports,
        });
      }
      setLoading(false);
    });
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const publishedCount = data?.summary?.publishedArticles ?? 0;
  const draftCount = data?.summary?.draftArticles ?? 0;
  const totalStories = Math.max(1, publishedCount + draftCount);
  const publishedPct = Math.round((publishedCount / totalStories) * 100);

  const velocity: Array<{ date: string; label: string; drafts: number; published: number }> =
    data?.dailyVelocity || [];
  const maxDayVal = Math.max(1, ...velocity.map((v) => v.drafts + v.published));
  const cats: Array<{ name: string; count: number }> = data?.categoryDistribution || [];
  const maxCatVal = Math.max(1, ...cats.map((c) => c.count));

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Executive Header Banner */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Live Database Connected</span>
              </span>
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1877F2] border border-blue-200">
                <Sparkles size={11} />
                <span>5-Min Auto Collector ($0.00 AI Cost)</span>
              </span>
            </div>
            <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-slate-900 tracking-tight">
              Nesture Editorial Command Center
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Manage India &amp; Overseas news collection, editorial review queue, reader analytics, and SEO performance in real time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              className="inline-flex items-center space-x-1.5 px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <Link
              href="/admin/articles?status=UNPUBLISHED"
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 text-xs font-bold rounded-xl transition"
            >
              <FileEdit size={14} />
              <span>Review Drafts ({draftCount})</span>
            </Link>
            <Link
              href="/admin/ai-intelligence"
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 text-xs font-bold rounded-xl transition"
            >
              <Globe size={14} />
              <span>Auto Collector</span>
            </Link>
            <Link
              href="/admin/articles/new"
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-[#008F5A] hover:bg-[#006B45] text-white text-xs font-extrabold rounded-xl shadow-sm transition btn-press"
            >
              <Plus size={14} />
              <span>Add Story</span>
            </Link>
          </div>
        </div>

        {/* Advanced 4-Card Live KPI Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Link
            href="/admin/articles?status=PUBLISHED"
            className="bg-white p-5 rounded-2xl border border-slate-200/90 hover:border-emerald-300 shadow-xs hover:shadow-md transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Live Published Stories
              </span>
              <div className="p-2 rounded-xl bg-emerald-50 text-[#008F5A]">
                <CheckCircle size={18} />
              </div>
            </div>
            <div className="text-3xl font-extrabold font-serif text-slate-900 mt-2">
              {loading ? '—' : publishedCount.toLocaleString('en-IN')}
            </div>
            <div className="mt-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                <span>Live ratio of total corpus</span>
                <span className="font-mono font-bold text-[#008F5A]">{publishedPct}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div style={{ width: `${Math.max(4, publishedPct)}%` }} className="h-full bg-[#008F5A] rounded-full" />
              </div>
            </div>
          </Link>

          <Link
            href="/admin/articles?status=UNPUBLISHED"
            className="bg-white p-5 rounded-2xl border border-slate-200/90 hover:border-amber-300 shadow-xs hover:shadow-md transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Pending Draft Queue
              </span>
              <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
                <FileEdit size={18} />
              </div>
            </div>
            <div className="text-3xl font-extrabold font-serif text-amber-600 mt-2">
              {loading ? '—' : draftCount.toLocaleString('en-IN')}
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
              <span>Waiting for 1-click publish approval</span>
              <ArrowUpRight size={13} className="text-amber-600 group-hover:translate-x-0.5 transition" />
            </div>
          </Link>

          <Link
            href="/admin/ai-intelligence"
            className="bg-white p-5 rounded-2xl border border-slate-200/90 hover:border-blue-300 shadow-xs hover:shadow-md transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                India &amp; Global Reach
              </span>
              <div className="p-2 rounded-xl bg-blue-50 text-[#1877F2]">
                <MapPin size={18} />
              </div>
            </div>
            <div className="text-3xl font-extrabold font-serif text-slate-900 mt-2">
              {loading ? '—' : `${data?.summary?.districtsCovered ?? 0} Districts`}
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 font-medium">
              <span>
                {data?.summary?.statesCount ?? 36} States/UTs • {data?.summary?.countriesCount ?? 243} Countries
              </span>
              <ArrowUpRight size={13} className="text-[#1877F2] group-hover:translate-x-0.5 transition" />
            </div>
          </Link>

          <Link
            href="/admin/seo"
            className="bg-white p-5 rounded-2xl border border-slate-200/90 hover:border-indigo-300 shadow-xs hover:shadow-md transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Reader Views &amp; SEO
              </span>
              <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                <Eye size={18} />
              </div>
            </div>
            <div className="flex items-baseline gap-2.5 mt-2">
              <span className="text-3xl font-extrabold font-serif text-slate-900">
                {loading ? '—' : (data?.summary?.totalViews ?? 0).toLocaleString('en-IN')}
              </span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                SEO {seo?.healthScore ?? '—'}/100
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
              <span>{seo?.passedCount ?? 0} clean entities audited</span>
              <ArrowUpRight size={13} className="text-indigo-600 group-hover:translate-x-0.5 transition" />
            </div>
          </Link>
        </div>

        {/* Market Benchmarks & Pan-India/Global Coverage (Moved from Public Widget) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 3 Market & Network KPI Cards */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
            {(market?.kpis || [
              { key: 'k1', label: 'Housing Developers', value: '—', sublabel: 'Live NSE residential index', isPositive: true },
              { key: 'k2', label: 'Commercial & Infra', value: '—', sublabel: 'Live NSE commercial index', isPositive: true },
              { key: 'k3', label: 'Coverage Network', value: '—', sublabel: 'Live district coverage', isPositive: true },
            ]).map((kpi: any, idx: number) => {
              const Icon = idx === 0 ? Building : idx === 1 ? BarChart2 : Globe;
              return (
                <div
                  key={kpi.key}
                  data-testid="admin-market-kpi-card"
                  className="bg-white border border-slate-200/90 p-3.5 rounded-2xl shadow-xs flex items-center space-x-3 min-w-0"
                >
                  <div className="p-2.5 bg-emerald-50 text-[#008F5A] rounded-xl flex-shrink-0">
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] text-slate-500 font-semibold truncate">{kpi.label}</div>
                    <div
                      className={`text-sm sm:text-base font-bold font-mono truncate tabular-nums ${
                        kpi.isPositive ? 'text-[#008F5A]' : 'text-rose-600'
                      }`}
                    >
                      {kpi.value}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{kpi.sublabel}</div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pan-India & Global Coverage Summary Strip */}
          <div
            data-testid="admin-coverage-summary-strip"
            className="lg:col-span-7 bg-[#0B172A] text-white rounded-2xl p-5 sm:p-6 border border-slate-800 shadow-xs flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Globe size={16} className="text-emerald-400 shrink-0" />
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400 truncate">
                  Pan-India &amp; Global Coverage
                </span>
              </div>
              <Link
                href="/admin/ai-intelligence"
                className="text-xs font-mono text-slate-300 hover:text-emerald-400 inline-flex items-center gap-1 flex-shrink-0 transition"
              >
                <span>Explore Regions</span>
                <ArrowRight size={12} />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-3.5 py-3 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium truncate">
                  <Landmark size={12} className="text-emerald-400 shrink-0" />
                  <span className="truncate">Indian States</span>
                </div>
                <div className="text-xl font-mono font-bold text-white tabular-nums mt-1">
                  {geoSummary ? geoSummary.indiaStates : data?.summary?.statesCount ?? '36'}
                </div>
              </div>

              <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-3.5 py-3 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium truncate">
                  <MapIcon size={12} className="text-amber-300 shrink-0" />
                  <span className="truncate">Districts</span>
                </div>
                <div className="text-xl font-mono font-bold text-white tabular-nums mt-1">
                  {geoSummary ? geoSummary.indiaDistricts.toLocaleString('en-IN') : data?.summary?.districtsCovered ?? '802'}
                </div>
              </div>

              <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-3.5 py-3 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium truncate">
                  <Globe size={12} className="text-sky-400 shrink-0" />
                  <span className="truncate">Overseas</span>
                </div>
                <div className="text-xl font-mono font-bold text-white tabular-nums mt-1">
                  {geoSummary ? geoSummary.overseasCountries : '—'}
                </div>
              </div>

              <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-3.5 py-3 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium truncate">
                  <FileText size={12} className="text-emerald-400 shrink-0" />
                  <span className="truncate">Live Reports</span>
                </div>
                <div className="text-xl font-mono font-bold text-emerald-400 tabular-nums mt-1">
                  {geoSummary ? geoSummary.liveReports.toLocaleString('en-IN') : publishedCount.toLocaleString('en-IN')}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Middle Row: 7-Day Velocity + Category Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* 7-Day Editorial Velocity */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif font-bold text-base sm:text-lg text-slate-900 flex items-center space-x-2">
                  <BarChart2 size={18} className="text-[#008F5A]" />
                  <span>7-Day Collection &amp; Publishing Velocity</span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Daily articles ingested into Drafts vs published live on your website
                </p>
              </div>
              <div className="flex items-center space-x-3 text-[11px] font-semibold">
                <span className="inline-flex items-center space-x-1.5 text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 inline-block"></span>
                  <span>Drafts</span>
                </span>
                <span className="inline-flex items-center space-x-1.5 text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#008F5A] inline-block"></span>
                  <span>Published</span>
                </span>
              </div>
            </div>

            {loading ? (
              <div className="h-48 rounded-xl bg-slate-50 animate-pulse" />
            ) : (
              <div className="h-52 flex items-end justify-between gap-2 pt-4 border-b border-slate-200 pb-2">
                {velocity.map((day) => {
                  const dPct = Math.round((day.drafts / maxDayVal) * 100);
                  const pPct = Math.round((day.published / maxDayVal) * 100);
                  return (
                    <div key={day.date} className="flex-1 flex flex-col items-center h-full justify-end group">
                      <div className="text-[10px] font-mono font-bold text-slate-500 mb-1">
                        {day.drafts + day.published}
                      </div>
                      <div className="w-full max-w-[40px] flex flex-col justify-end h-36 bg-slate-100 rounded-t-md overflow-hidden">
                        <div
                          style={{ height: `${pPct}%` }}
                          className="w-full bg-[#008F5A] transition-all duration-300"
                          title={`${day.published} published`}
                        />
                        <div
                          style={{ height: `${dPct}%` }}
                          className="w-full bg-amber-400 transition-all duration-300"
                          title={`${day.drafts} drafts`}
                        />
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 mt-1.5 truncate">{day.label}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Category Breakdown */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-serif font-bold text-base sm:text-lg text-slate-900">
                  Stories by Editorial Section
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">Live counts across {cats.length} categories</p>
              </div>
              <Link href="/admin/categories" className="text-xs font-bold text-[#1877F2] hover:underline">
                Manage
              </Link>
            </div>

            <div className="space-y-3">
              {cats.slice(0, 8).map((c) => {
                const widthPct = Math.max(4, Math.round((c.count / maxCatVal) * 100));
                return (
                  <div key={c.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">{c.name}</span>
                      <span className="font-mono font-bold text-slate-600">{c.count.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className="h-full bg-gradient-to-r from-[#008F5A] to-emerald-400 rounded-full"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Operational Row: Pending Queue Preview + Top Stories & Reader Searches */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Pending Review Queue Preview */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-serif font-bold text-base sm:text-lg text-slate-900">
                  Latest Stories Waiting for Review
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Freshly collected stories ready to inspect and publish
                </p>
              </div>
              <Link
                href="/admin/articles?status=UNPUBLISHED"
                className="text-xs font-bold text-amber-700 hover:underline flex items-center space-x-1"
              >
                <span>Open Full Queue</span>
                <ExternalLink size={12} />
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {pendingDrafts.length > 0 ? (
                pendingDrafts.map((art: any) => (
                  <div key={art.id} className="py-3 flex items-center gap-3.5 group">
                    <div className="w-14 h-10 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 flex-shrink-0">
                      <img
                        src={
                          art.featuredImage ||
                          'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=400&q=80'
                        }
                        alt={art.title}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src =
                            'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=400&q=80';
                        }}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/admin/articles/${art.id}/edit`}
                        className="text-xs font-bold text-slate-900 hover:text-[#1877F2] transition line-clamp-1"
                      >
                        {art.title}
                      </Link>
                      <div className="flex items-center flex-wrap gap-1.5 mt-1 text-[10px] text-slate-500">
                        <span className="font-semibold text-emerald-700">{art.sourceName || 'Verified Wire'}</span>
                        {(art.districtName || art.stateName) && (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center space-x-0.5">
                              <MapPin size={9} className="text-[#008F5A]" />
                              <span>{[art.districtName, art.stateName].filter(Boolean).join(', ')}</span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <Link
                      href={`/admin/articles/${art.id}/edit`}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#1877F2] text-slate-700 hover:text-white text-[11px] font-bold transition flex-shrink-0"
                    >
                      Review
                    </Link>
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-xs text-slate-400">
                  No pending drafts found right now.
                </div>
              )}
            </div>
          </div>

          {/* Right: Top Stories + Reader Queries & Editorial Activity */}
          <div className="lg:col-span-6 space-y-6">
            {/* Top Performing Stories */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-serif font-bold text-base sm:text-lg text-slate-900">
                  Most Read Live Stories
                </h2>
                <Link
                  href="/admin/analytics"
                  className="text-xs font-bold text-[#008F5A] hover:underline flex items-center space-x-1"
                >
                  <span>Full Analytics</span>
                  <ExternalLink size={12} />
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {data?.topArticles?.length > 0 ? (
                  data.topArticles.slice(0, 5).map((art: any) => (
                    <div key={art.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/admin/articles/${art.id}/edit`}
                          className="text-xs font-bold text-slate-900 hover:text-[#008F5A] transition line-clamp-1"
                        >
                          {art.title}
                        </Link>
                        <div className="text-[10px] text-slate-500 mt-0.5">{art.category?.name || 'General'}</div>
                      </div>
                      <span className="text-xs font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md flex-shrink-0">
                        {(art.viewCount ?? 0).toLocaleString()} views
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="py-4 text-xs text-slate-400 text-center">No views tracked yet.</div>
                )}
              </div>
            </div>

            {/* Reader Searches & Activity Split */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5">
                <h3 className="font-serif font-bold text-sm text-slate-900 flex items-center space-x-1.5 mb-3">
                  <Search size={15} className="text-[#008F5A]" />
                  <span>Recent Reader Searches</span>
                </h3>
                <div className="space-y-2">
                  {data?.recentSearches?.length > 0 ? (
                    data.recentSearches.slice(0, 4).map((s: any) => (
                      <div key={s.id} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0">
                        <span className="font-medium text-slate-800 truncate">"{s.query}"</span>
                        <span className="text-[10px] font-mono text-slate-400">{s.resultCount} hits</span>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-slate-400">No queries logged yet.</div>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5">
                <h3 className="font-serif font-bold text-sm text-slate-900 flex items-center space-x-1.5 mb-3">
                  <ShieldCheck size={15} className="text-[#1877F2]" />
                  <span>Recent Editorial Actions</span>
                </h3>
                <div className="space-y-2">
                  {data?.recentAuditLogs?.length > 0 ? (
                    data.recentAuditLogs.slice(0, 4).map((log: any) => (
                      <div key={log.id} className="flex items-center justify-between gap-2 text-[11px] py-1 border-b border-slate-100 last:border-0">
                        <span className="font-semibold text-slate-700 truncate">
                          {log.action.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[10px] text-slate-400 flex items-center space-x-0.5 flex-shrink-0">
                          <Clock size={10} />
                          <span>
                            {new Date(log.createdAt).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-slate-400">No recent activity logged.</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Complete Workspace Directory (1-Click Access to Every Admin Tool) */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif font-bold text-base sm:text-lg text-slate-900">
                All Editorial &amp; Platform Tools
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Jump directly into any section of your Nesture Journal management console
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Categories', sub: 'News sections', href: '/admin/categories', icon: FolderTree, color: 'bg-blue-50 text-[#1877F2]' },
              { label: 'News Sources', sub: 'Publisher feeds', href: '/admin/sources', icon: Globe, color: 'bg-emerald-50 text-[#008F5A]' },
              { label: 'Media Library', sub: 'WebP photos', href: '/admin/media', icon: ImageIcon, color: 'bg-purple-50 text-purple-600' },
              { label: 'SEO Health', sub: 'Audit & meta', href: '/admin/seo', icon: Search, color: 'bg-indigo-50 text-indigo-600' },
              { label: 'Visual Studio', sub: 'Colors & fonts', href: '/admin/customize', icon: Palette, color: 'bg-pink-50 text-pink-600' },
              { label: 'Nav Menu', sub: 'Header links', href: '/admin/settings/navbar', icon: Sliders, color: 'bg-cyan-50 text-cyan-600' },
            ].map((tool) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.href}
                  href={tool.href}
                  className="p-3 rounded-xl border border-slate-200/80 hover:border-[#1877F2]/40 hover:bg-slate-50/80 transition flex flex-col gap-2 group"
                >
                  <div className={`w-8 h-8 rounded-lg ${tool.color} flex items-center justify-center`}>
                    <Icon size={16} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 group-hover:text-[#1877F2] truncate">{tool.label}</div>
                    <div className="text-[10px] text-slate-500 truncate">{tool.sub}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
