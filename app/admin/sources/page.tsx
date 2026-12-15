'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import AdminLayout from '@/components/admin/AdminLayout';
import AdminModal from '@/components/admin/AdminModal';
import {
  Globe,
  ExternalLink,
  Plus,
  RefreshCw,
  ShieldCheck,
  Search,
  Sparkles,
  FileText,
  X,
  ChevronLeft,
  ChevronRight,
  MapPin,
  RotateCcw,
} from 'lucide-react';

type SourceRegionFilter = 'all' | 'india-national' | 'india-regional' | 'portals' | 'global';

function extractDomain(url?: string): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

export default function SourcesManagementPage() {
  const [sources, setSources] = useState<any[]>([]);
  const [articles, setArticles] = useState<any[]>([]);
  const [totalSources, setTotalSources] = useState(0);
  const [enabledSources, setEnabledSources] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [regionCounts, setRegionCounts] = useState<Record<string, number>>({});

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [scraping, setScraping] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState<SourceRegionFilter>('all');
  const [countryFilter, setCountryFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [geoFacets, setGeoFacets] = useState<{
    countries: string[];
    states: string[];
    districts: string[];
  }>({ countries: [], states: [], districts: [] });

  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    url: '',
    category: '',
    description: '',
    countryName: 'India',
    stateName: '',
    districtName: '',
  });
  const [actionMsg, setActionMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchSources = useCallback(
    async (
      targetPage = page,
      q = debouncedSearch,
      region = regionFilter,
      country = countryFilter,
      state = stateFilter,
      district = districtFilter
    ) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: '48',
        });
        if (q) params.set('q', q);
        if (region && region !== 'all') params.set('region', region);
        if (country) params.set('country', country);
        if (state) params.set('state', state);
        if (district) params.set('district', district);

        const res = await fetch(`/api/sources?${params.toString()}`, { cache: 'no-store' });
        const data = await res.json();
        if (data?.sources) {
          setSources(data.sources);
          setArticles(data.articles || []);
          setTotalSources(data.totalSources ?? data.sources.length);
          setEnabledSources(
            data.enabledSources ?? data.sources.filter((s: any) => s.isEnabled !== false).length
          );
          setTotalPages(Math.max(1, data.totalPages ?? 1));
          if (data.regionCounts) setRegionCounts(data.regionCounts);
          if (data.geoFacets) setGeoFacets(data.geoFacets);
          return (data.totalSources ?? data.sources.length) as number;
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
      return 0;
    },
    [page, debouncedSearch, regionFilter, countryFilter, stateFilter, districtFilter]
  );

  useEffect(() => {
    fetchSources(page, debouncedSearch, regionFilter, countryFilter, stateFilter, districtFilter);
  }, [page, debouncedSearch, regionFilter, countryFilter, stateFilter, districtFilter, fetchSources]);

  const totalAttributedStories = useMemo(
    () => sources.reduce((sum, s) => sum + (s.articleCount ?? 0), 0),
    [sources]
  );

  const handleSyncAllSources = async () => {
    setSyncing(true);
    setActionMsg(null);
    try {
      const count = await fetchSources(page, debouncedSearch, regionFilter);
      setActionMsg({
        text: `Synced ${count.toLocaleString('en-IN')} verified real estate news sources.`,
        type: 'success',
      });
    } catch {
      setActionMsg({ text: 'Failed to sync sources.', type: 'error' });
    } finally {
      setSyncing(false);
    }
  };

  const handleRunCollector = async () => {
    setScraping(true);
    setActionMsg(null);
    try {
      const res = await fetch('/api/sources/scrape', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setActionMsg({
          text: data.message || 'Latest news collected and sent to your Pending Drafts queue.',
          type: 'success',
        });
        fetchSources(page, debouncedSearch, regionFilter);
      } else {
        setActionMsg({ text: data.error || 'Collection failed.', type: 'error' });
      }
    } catch {
      setActionMsg({ text: 'Network error while running collector.', type: 'error' });
    } finally {
      setScraping(false);
    }
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMsg({ text: data.error || 'Failed to add source.', type: 'error' });
        return;
      }
      setActionMsg({ text: `Source "${formData.name}" added to your verified directory!`, type: 'success' });
      setShowAddModal(false);
      setFormData({
        name: '',
        url: '',
        category: '',
        description: '',
        countryName: 'India',
        stateName: '',
        districtName: '',
      });
      fetchSources(1, debouncedSearch, regionFilter, countryFilter, stateFilter, districtFilter);
    } catch (e) {
      console.error(e);
      setActionMsg({ text: 'Network error while adding source.', type: 'error' });
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Executive Header Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <ShieldCheck size={11} />
                <span>Verified Real Websites • Zero XML/RSS Links</span>
              </span>
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1877F2] border border-blue-200">
                <FileText size={11} />
                <span>{enabledSources.toLocaleString('en-IN')} Active Publishers</span>
              </span>
            </div>
            <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-slate-900 tracking-tight">
              News Sources &amp; Publisher Websites
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Real Verified Websites &amp; Publisher Desks — every &quot;Visit Website&quot; link opens the real publisher site.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSyncAllSources}
              disabled={syncing || loading}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl transition disabled:opacity-60"
            >
              <RefreshCw size={13} className={syncing || loading ? 'animate-spin' : ''} />
              <span>{syncing ? 'Syncing...' : 'Sync All Sources'}</span>
            </button>
            <button
              type="button"
              onClick={handleRunCollector}
              disabled={scraping}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-[#008F5A] hover:bg-[#006B45] text-white text-xs font-bold rounded-xl shadow-xs transition btn-press disabled:opacity-60"
            >
              <Sparkles size={14} className={scraping ? 'animate-spin' : ''} />
              <span>{scraping ? 'Collecting...' : 'Collect Latest News'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold rounded-xl shadow-xs transition btn-press"
            >
              <Plus size={15} />
              <span>Add News Source</span>
            </button>
          </div>
        </div>

        {/* Feedback Alert */}
        {actionMsg && (
          <div
            className={`p-3.5 rounded-xl text-xs font-bold flex items-center justify-between animate-fade-in ${
              actionMsg.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            <span>{actionMsg.text}</span>
            <button onClick={() => setActionMsg(null)} className="text-slate-500 hover:text-slate-800">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Verified Sources
            </div>
            <div className="text-3xl font-extrabold text-[#1C1E21] mt-1.5 font-serif">
              {totalSources.toLocaleString('en-IN')}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {enabledSources.toLocaleString('en-IN')} active feeds monitored
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Attributed Stories (Page)
            </div>
            <div className="text-3xl font-extrabold text-[#008F5A] mt-1.5 font-serif">
              {(totalAttributedStories || articles.length).toLocaleString('en-IN')}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Every story links cleanly to its original publisher</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Pan-India &amp; Global Reach
            </div>
            <div className="text-3xl font-extrabold text-[#1877F2] mt-1.5 font-serif">
              802 Districts
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              <Link href="/admin/ai-intelligence" className="text-[#1877F2] font-bold hover:underline">
                Explore district &amp; country coverage →
              </Link>
            </p>
          </div>
        </div>

        {/* Search & Region Filter Pills Bar + Cascading Country/State/District Filters */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All Websites${totalSources ? ` (${totalSources.toLocaleString('en-IN')})` : ''}` },
                  { id: 'india-national', label: `India National${regionCounts['india-national'] ? ` (${regionCounts['india-national'].toLocaleString('en-IN')})` : ''}` },
                  { id: 'india-regional', label: `India Regional${regionCounts['india-regional'] ? ` (${regionCounts['india-regional'].toLocaleString('en-IN')})` : ''}` },
                  { id: 'portals', label: `Property Portals${regionCounts.portals ? ` (${regionCounts.portals.toLocaleString('en-IN')})` : ''}` },
                  { id: 'global', label: `Global / Overseas${regionCounts.global ? ` (${regionCounts.global.toLocaleString('en-IN')})` : ''}` },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => {
                    setRegionFilter(pill.id);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                    regionFilter === pill.id
                      ? 'bg-[#1877F2] text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 w-full lg:w-auto">
              <div className="relative flex-1 lg:w-72">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search publishers, country, state, or district..."
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#1877F2] focus:bg-white transition"
                />
              </div>
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                Page {page} of {totalPages}
              </span>
            </div>
          </div>

          {/* Country -> State -> District Cascading Geo Filter Bar */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mr-1">
              <MapPin size={14} className="text-emerald-600" />
              <span>Location Filter:</span>
            </div>

            <select
              aria-label="Filter by Country"
              data-testid="sources-country-filter"
              value={countryFilter}
              onChange={(e) => {
                setCountryFilter(e.target.value);
                setStateFilter('');
                setDistrictFilter('');
                setPage(1);
              }}
              className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1877F2]"
            >
              <option value="">All Countries ({geoFacets.countries.length})</option>
              {geoFacets.countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by State"
              data-testid="sources-state-filter"
              value={stateFilter}
              onChange={(e) => {
                setStateFilter(e.target.value);
                setDistrictFilter('');
                setPage(1);
              }}
              disabled={geoFacets.states.length === 0 && !stateFilter}
              className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1877F2] disabled:opacity-50"
            >
              <option value="">All States / Regions ({geoFacets.states.length})</option>
              {geoFacets.states.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by District"
              data-testid="sources-district-filter"
              value={districtFilter}
              onChange={(e) => {
                setDistrictFilter(e.target.value);
                setPage(1);
              }}
              disabled={geoFacets.districts.length === 0 && !districtFilter}
              className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1877F2] disabled:opacity-50"
            >
              <option value="">All Districts / Cities ({geoFacets.districts.length})</option>
              {geoFacets.districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            {(countryFilter || stateFilter || districtFilter) && (
              <button
                type="button"
                data-testid="reset-geo-filter-btn"
                onClick={() => {
                  setCountryFilter('');
                  setStateFilter('');
                  setDistrictFilter('');
                  setPage(1);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition"
              >
                <RotateCcw size={12} />
                <span>Reset Geo</span>
              </button>
            )}
          </div>
        </div>

        {/* Active Sources Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {loading ? (
            <div className="col-span-full py-12 text-center text-xs text-slate-400 animate-pulse bg-white rounded-2xl border border-slate-200">
              Loading news sources...
            </div>
          ) : sources.length === 0 ? (
            <div className="col-span-full py-12 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">
              No matching sources found. Try another search or filter.
            </div>
          ) : (
            sources.map((src, i) => (
              <div
                key={src.id || i}
                className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-[#EBF5FF] text-[#1877F2] flex items-center justify-center font-extrabold text-sm flex-shrink-0">
                        {src.name.charAt(0)}
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-bold text-sm sm:text-base text-[#1C1E21] truncate">{src.name}</h3>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                          {extractDomain(src.url) && (
                            <span className="font-mono text-[#1877F2] truncate max-w-[160px]">
                              {extractDomain(src.url)}
                            </span>
                          )}
                          <span>•</span>
                          <span>{(src.articleCount ?? 0).toLocaleString('en-IN')} stories</span>
                        </div>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center space-x-1 flex-shrink-0">
                      <ShieldCheck size={11} />
                      <span>{src.isEnabled === false ? 'Paused' : 'Verified'}</span>
                    </span>
                  </div>

                  {/* Country • State • District Location Hierarchy */}
                  <div
                    data-testid="source-geo-badge"
                    className="mt-3 flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-[11px] font-semibold text-emerald-900"
                  >
                    <MapPin size={12} className="text-emerald-700 shrink-0" />
                    <span>{src.countryName || 'Global / International'}</span>
                    {src.stateName && (
                      <>
                        <span className="text-emerald-400">›</span>
                        <span>{src.stateName}</span>
                      </>
                    )}
                    {src.districtName && (
                      <>
                        <span className="text-emerald-400">›</span>
                        <span className="font-bold">{src.districtName}</span>
                      </>
                    )}
                  </div>

                  {src.category && (
                    <div className="mt-2">
                      <span className="inline-block px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold">
                        {src.category}
                      </span>
                    </div>
                  )}

                  <p className="text-xs text-slate-500 mt-2.5 line-clamp-2 leading-relaxed">
                    {src.description || 'Verified real estate publication with active story attribution.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-[#1877F2] hover:underline flex items-center space-x-1"
                  >
                    <Globe size={12} />
                    <span>Visit Website</span>
                    <ExternalLink size={11} />
                  </a>

                  <Link
                    href={`/admin/articles?q=${encodeURIComponent(src.name)}`}
                    className="text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl transition"
                  >
                    View Stories →
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination Controls */}
        {!loading && totalPages > 1 && (
          <div className="bg-white px-5 py-3.5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs text-slate-600 font-medium">
              Page <strong className="text-slate-900">{page}</strong> of{' '}
              <strong className="text-slate-900">{totalPages}</strong> • Total{' '}
              <strong className="text-slate-900">{totalSources.toLocaleString('en-IN')}</strong> sources
            </div>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => setPage(1)}
                disabled={page <= 1}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                First
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft size={13} />
                <span>Prev</span>
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight size={13} />
              </button>
              <button
                type="button"
                onClick={() => setPage(totalPages)}
                disabled={page >= totalPages}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Last
              </button>
            </div>
          </div>
        )}

        {/* Add Source Modal (Portal Centered) */}
        <AdminModal open={showAddModal} onClose={() => setShowAddModal(false)} maxWidthClass="max-w-md">
          <div className="bg-white rounded-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-fade-in-up">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-serif font-bold text-lg text-[#1C1E21]">Add News Source</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddSource} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Publisher Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. PropNewsTime"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#1877F2] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Website URL *</label>
                <input
                  type="url"
                  required
                  value={formData.url}
                  onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                  placeholder="https://propnewstime.com"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:border-[#1877F2] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Topics Covered</label>
                <input
                  type="text"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  placeholder="e.g. Residential, Commercial, RERA"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#1877F2] focus:bg-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Country</label>
                  <input
                    type="text"
                    value={formData.countryName}
                    onChange={(e) => setFormData({ ...formData, countryName: e.target.value })}
                    placeholder="e.g. India"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#1877F2] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">State / Region</label>
                  <input
                    type="text"
                    value={formData.stateName}
                    onChange={(e) => setFormData({ ...formData, stateName: e.target.value })}
                    placeholder="e.g. Maharashtra"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#1877F2] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">District / City</label>
                  <input
                    type="text"
                    value={formData.districtName}
                    onChange={(e) => setFormData({ ...formData, districtName: e.target.value })}
                    placeholder="e.g. Mumbai"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#1877F2] focus:bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Brief summary of news coverage..."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#1877F2] focus:bg-white"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold rounded-xl shadow-xs"
                >
                  Save Source
                </button>
              </div>
            </form>
          </div>
        </AdminModal>
      </div>
    </AdminLayout>
  );
}
