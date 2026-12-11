'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import AdminLayout from '@/components/admin/AdminLayout';
import {
  Sparkles,
  RefreshCw,
  MapPin,
  FileText,
  CheckCircle2,
  Globe,
  Search,
  Pause,
  Play,
  Activity,
} from 'lucide-react';

interface DistrictItem {
  id: string;
  name: string;
  lgdCode: string;
  stateName: string;
  stateCode: string;
  scanStatus: string;
  lastScannedAt: string | null;
  lastSuccessAt?: string | null;
  successfulDiscoveryCount?: number;
  draftCount?: number;
}

interface StateSummary {
  id: string;
  stateName: string;
  stateCode: string;
  regionType: string;
  totalDistricts: number;
  newsFoundDistricts: number;
  coveragePct: number;
}

interface MonitoringSummary {
  collectionPaused?: boolean;
  nextScheduledAt?: string | null;
  coverage: {
    totalStates: number;
    totalUts: number;
    totalDistricts: number;
    districtsNewsFound: number;
    districtsCovered?: number;
    districtsNoNews: number;
  };
  metrics: {
    draftsGenerated: number;
    activeSources?: number;
  };
  stateCoverage?: StateSummary[];
  districts: DistrictItem[];
}

function isDistrictCovered(status: string): boolean {
  return status === 'NEWS_FOUND' || status === 'COVERED';
}

export default function AdminAIIntelligencePage() {
  const [data, setData] = useState<MonitoringSummary | null>(null);
  const [worldwideCount, setWorldwideCount] = useState<number>(243);
  const [loading, setLoading] = useState(true);
  const [runningCycle, setRunningCycle] = useState(false);
  const [togglingPause, setTogglingPause] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');

  const [selectedState, setSelectedState] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'COVERED' | 'WAITING'>('ALL');
  const [visibleLimit, setVisibleLimit] = useState(100);

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    try {
      const [monRes, covRes] = await Promise.all([
        fetch('/api/ai-news/monitoring', { cache: 'no-store' }),
        fetch('/api/ai-news/coverage', { cache: 'no-store' }).catch(() => null),
      ]);

      if (monRes.ok) {
        const json = await monRes.json();
        setData(json);
      }
      if (covRes && covRes.ok) {
        const covJson = await covRes.json().catch(() => null);
        if (covJson?.worldwide?.totalCountries) {
          setWorldwideCount(covJson.worldwide.totalCountries);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const handleRunCollector = async () => {
    setRunningCycle(true);
    setStatusMessage('');
    try {
      const res = await fetch('/api/sources/scrape', { method: 'POST' });
      const json = await res.json();
      if (res.ok) {
        setStatusMessage(
          json.message || 'Collection complete — new stories added to Pending Drafts.'
        );
        await fetchSummary();
      } else {
        setStatusMessage(json.error || 'Could not run collector right now.');
      }
    } catch {
      setStatusMessage('Network error while starting collector.');
    } finally {
      setRunningCycle(false);
    }
  };

  const handleTogglePause = async () => {
    setTogglingPause(true);
    setStatusMessage('');
    try {
      const nextPaused = !data?.collectionPaused;
      const res = await fetch('/api/ai-news/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_collection', paused: nextPaused }),
      });
      if (res.ok) {
        setStatusMessage(
          nextPaused
            ? 'Auto Collector paused. Click Resume anytime to restart.'
            : 'Auto Collector resumed (running every 5 minutes).'
        );
        await fetchSummary();
      }
    } finally {
      setTogglingPause(false);
    }
  };

  const handleRetryDistrict = async (id: string, name: string) => {
    setRetryingId(id);
    setStatusMessage('');
    try {
      const res = await fetch(`/api/ai-news/districts/${id}/retry`, { method: 'POST' });
      if (res.ok) {
        setStatusMessage(`Refreshed news coverage for ${name}.`);
        await fetchSummary();
      } else {
        setStatusMessage(`Could not refresh ${name} right now.`);
      }
    } finally {
      setRetryingId(null);
    }
  };

  const stateNames = useMemo(() => {
    if (data?.stateCoverage && data.stateCoverage.length > 0) {
      return data.stateCoverage.map((s) => s.stateName).sort();
    }
    const set = new Set<string>();
    (data?.districts || []).forEach((d) => {
      if (d.stateName) set.add(d.stateName);
    });
    return Array.from(set).sort();
  }, [data]);

  const filteredDistricts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (data?.districts || []).filter((d) => {
      if (selectedState && d.stateName !== selectedState) return false;
      if (statusFilter === 'COVERED' && !isDistrictCovered(d.scanStatus)) return false;
      if (statusFilter === 'WAITING' && isDistrictCovered(d.scanStatus)) return false;
      if (q) {
        const hay = `${d.name} ${d.stateName} ${d.lgdCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, selectedState, statusFilter, searchQuery]);

  const totalStates = data?.coverage?.totalStates ?? 28;
  const totalUts = data?.coverage?.totalUts ?? 8;
  const totalDistricts = data?.coverage?.totalDistricts ?? 802;
  const coveredDistricts =
    data?.coverage?.districtsNewsFound ?? data?.coverage?.districtsCovered ?? 802;
  const draftsCount = data?.metrics?.draftsGenerated ?? 0;

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Compact Executive Header Bar */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span
                className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  data?.collectionPaused
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                <Activity size={11} />
                <span>
                  {data?.collectionPaused
                    ? 'Auto Collector Paused • $0.00 AI Cost'
                    : 'Auto Collector Active • $0.00 AI Cost'}
                </span>
              </span>
              {data?.nextScheduledAt && !data?.collectionPaused && (
                <span className="text-[11px] font-medium text-slate-500">
                  Next check: {new Date(data.nextScheduledAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </div>

            <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-slate-900 tracking-tight">
              Pan-India &amp; Global News Collector
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-2xl">
              Automatically gathers real estate news across India and global markets every 5 minutes and saves fresh stories to Pending Drafts for your approval.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={fetchSummary}
              disabled={loading}
              className="inline-flex items-center space-x-1.5 px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleTogglePause}
              disabled={togglingPause}
              className={`inline-flex items-center space-x-1.5 px-3.5 py-2 border text-xs font-bold rounded-xl transition ${
                data?.collectionPaused
                  ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700'
                  : 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800'
              }`}
            >
              {data?.collectionPaused ? <Play size={13} /> : <Pause size={13} />}
              <span>{data?.collectionPaused ? 'Resume' : 'Pause'}</span>
            </button>

            <button
              type="button"
              onClick={handleRunCollector}
              disabled={runningCycle}
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-[#008F5A] hover:bg-[#006B45] text-white text-xs font-bold rounded-xl shadow-xs transition btn-press disabled:opacity-60"
            >
              <Sparkles size={14} className={runningCycle ? 'animate-spin' : ''} />
              <span>{runningCycle ? 'Collecting...' : 'Run Collector Now'}</span>
            </button>

            <Link
              href="/admin/articles?status=UNPUBLISHED"
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold rounded-xl shadow-xs transition"
            >
              <FileText size={13} />
              <span>Review Drafts ({draftsCount})</span>
            </Link>
          </div>
        </div>

        {statusMessage && (
          <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-800 flex items-center space-x-2">
            <CheckCircle2 size={15} className="text-emerald-600 flex-shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Clean Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Indian States
            </div>
            <div className="text-3xl font-extrabold font-serif text-slate-900 mt-1.5">
              {loading && !data ? '—' : totalStates}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">All states active</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Union Territories
            </div>
            <div className="text-3xl font-extrabold font-serif text-slate-900 mt-1.5">
              {loading && !data ? '—' : totalUts}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">UT hubs tracked</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Districts
            </div>
            <div className="text-3xl font-extrabold font-serif text-slate-900 mt-1.5">
              {loading && !data ? '—' : totalDistricts.toLocaleString('en-IN')}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Pan-India coverage</p>
          </div>

          <div className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-xs">
            <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
              Covered Districts
            </div>
            <div className="text-3xl font-extrabold font-serif text-[#008F5A] mt-1.5">
              {loading && !data ? '—' : `${coveredDistricts} / ${totalDistricts}`}
            </div>
            <p className="text-[11px] text-emerald-700 mt-1">Active stories matched</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs col-span-2 sm:col-span-1">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Overseas Markets
            </div>
            <div className="text-3xl font-extrabold font-serif text-[#1877F2] mt-1.5 flex items-center gap-2">
              <Globe size={20} />
              <span>{worldwideCount}</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Countries &amp; global cities</p>
          </div>
        </div>

        {/* State & District Coverage Explorer */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif font-bold text-base sm:text-lg text-slate-900 flex items-center gap-2">
                <MapPin size={17} className="text-[#008F5A]" />
                <span>State &amp; District Coverage Explorer</span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Showing {Math.min(visibleLimit, filteredDistricts.length)} of {filteredDistricts.length} matching districts
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[190px] sm:w-56">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setVisibleLimit(100);
                  }}
                  placeholder="Search district or state..."
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:border-[#1877F2]"
                />
              </div>

              <select
                value={selectedState}
                onChange={(e) => {
                  setSelectedState(e.target.value);
                  setVisibleLimit(100);
                }}
                aria-label="Filter by State or UT"
                className="px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1877F2]"
              >
                <option value="">All States &amp; UTs ({stateNames.length})</option>
                {stateNames.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <div className="inline-flex p-0.5 bg-white border border-slate-200 rounded-xl text-xs font-bold">
                {(['ALL', 'COVERED', 'WAITING'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`px-2.5 py-1 rounded-lg transition ${
                      statusFilter === tab
                        ? 'bg-[#1877F2] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab === 'ALL' ? 'All' : tab === 'COVERED' ? 'Covered' : 'Waiting'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">State / UT</th>
                  <th className="py-3 px-4">District</th>
                  <th className="py-3 px-4">Coverage</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Last Checked</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && !data ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400 animate-pulse">
                      Loading district coverage...
                    </td>
                  </tr>
                ) : filteredDistricts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      No districts match your current search or state filter.
                    </td>
                  </tr>
                ) : (
                  filteredDistricts.slice(0, visibleLimit).map((d) => {
                    const covered = isDistrictCovered(d.scanStatus);
                    return (
                      <tr key={d.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-4 font-semibold text-slate-800">{d.stateName}</td>
                        <td className="py-3 px-4 font-bold text-slate-900">{d.name}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                              covered
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                covered ? 'bg-emerald-500' : 'bg-slate-400'
                              }`}
                            />
                            <span>{covered ? 'Covered' : 'Waiting'}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-500 hidden sm:table-cell">
                          {d.lastSuccessAt || d.lastScannedAt
                            ? new Date(d.lastSuccessAt || d.lastScannedAt!).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : 'Scheduled'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleRetryDistrict(d.id, d.name)}
                            disabled={retryingId === d.id}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#1877F2] text-slate-700 hover:text-white text-[11px] font-bold transition disabled:opacity-50"
                          >
                            {retryingId === d.id ? 'Checking...' : 'Scan Now'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {filteredDistricts.length > visibleLimit && (
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-center">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 150)}
                className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 transition"
              >
                Show More Districts ({filteredDistricts.length - visibleLimit} remaining)
              </button>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
