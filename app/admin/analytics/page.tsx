'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import AdminLayout from '@/components/admin/AdminLayout';
import {
  Eye,
  Layers,
  BarChart2,
  Globe,
  RefreshCw,
  Search,
  MapPin,
  FileCheck,
  ExternalLink,
} from 'lucide-react';

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = () => {
    setLoading(true);
    fetch('/api/analytics', { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        setData(json);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  const velocity: Array<{ date: string; label: string; drafts: number; published: number }> =
    data?.dailyVelocity || [];
  const maxDayVal = Math.max(1, ...velocity.map((v) => v.drafts + v.published));
  const cats: Array<{ name: string; count: number }> = data?.categoryDistribution || [];
  const maxCatVal = Math.max(1, ...cats.map((c) => c.count));

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Executive Header Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Live Database Metrics</span>
              </span>
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1877F2] border border-blue-200">
                <span>100% Privacy-First (No External Trackers)</span>
              </span>
            </div>
            <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-slate-900 tracking-tight">
              Traffic &amp; Reader Analytics
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Track live pageviews, 7-day publishing pace, most-read stories, and what readers search for.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadAnalytics}
              disabled={loading}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Refresh Metrics</span>
            </button>
            <Link
              href="/admin/seo"
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold rounded-xl shadow-xs transition"
            >
              <Search size={13} />
              <span>Open SEO Health</span>
            </Link>
          </div>
        </div>

        {/* Live Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Total Pageviews
              </span>
              <div className="p-2 rounded-xl bg-blue-50 text-[#1877F2]">
                <Eye size={17} />
              </div>
            </div>
            <div className="text-3xl font-extrabold font-serif text-slate-900 mt-2">
              {loading ? '—' : (data?.summary?.totalViews ?? 0).toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-[#008F5A] font-semibold mt-1.5">
              Live reader views tracked locally
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Published vs Drafts
              </span>
              <div className="p-2 rounded-xl bg-emerald-50 text-[#008F5A]">
                <FileCheck size={17} />
              </div>
            </div>
            <div className="text-3xl font-extrabold font-serif text-slate-900 mt-2">
              {loading ? '—' : (data?.summary?.publishedArticles ?? 0).toLocaleString('en-IN')}{' '}
              <span className="text-lg text-amber-600">/ {data?.summary?.draftArticles ?? 0}</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1.5">Live stories vs. Pending review</div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Geographic Reach
              </span>
              <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                <MapPin size={17} />
              </div>
            </div>
            <div className="text-3xl font-extrabold font-serif text-[#008F5A] mt-2">
              {loading ? '—' : `${data?.summary?.districtsCovered ?? 0} Districts`}
            </div>
            <div className="text-[11px] text-slate-500 mt-1.5">
              {data?.summary?.statesCount ?? 0} States &amp; UTs • {data?.summary?.countriesCount ?? 0} Countries
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Reader Searches
              </span>
              <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
                <Search size={17} />
              </div>
            </div>
            <div className="text-3xl font-extrabold font-serif text-slate-900 mt-2">
              {loading ? '—' : data?.recentSearches?.length ?? 0}
            </div>
            <div className="text-[11px] text-slate-500 mt-1.5">Recent search queries logged</div>
          </div>
        </div>

        {/* Live 7-Day Ingestion Chart + Category Distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif font-bold text-base sm:text-lg text-slate-900 flex items-center space-x-2">
                  <BarChart2 size={18} className="text-[#008F5A]" />
                  <span>7-Day Story Collection &amp; Publishing Pace</span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">Daily Drafts collected vs Live Published stories</p>
              </div>
              <div className="flex items-center space-x-3 text-[11px] font-semibold text-slate-600">
                <span className="inline-flex items-center space-x-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 inline-block"></span>
                  <span>Drafts</span>
                </span>
                <span className="inline-flex items-center space-x-1.5">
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

          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif font-bold text-base sm:text-lg text-slate-900 flex items-center space-x-2">
                <Globe size={18} className="text-[#008F5A]" />
                <span>Stories by Section</span>
              </h2>
              <Link href="/admin/categories" className="text-xs font-bold text-[#1877F2] hover:underline">
                Manage
              </Link>
            </div>
            <div className="space-y-3">
              {cats.map((c) => (
                <div key={c.name} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-800">{c.name}</span>
                    <span className="font-mono font-bold text-slate-700">{c.count.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${Math.max(4, Math.round((c.count / maxCatVal) * 100))}%` }}
                      className="h-full bg-gradient-to-r from-[#008F5A] to-emerald-400 rounded-full"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Panels: Top Articles, Reader Searches & Activity Log */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-4">
            <h2 className="font-serif font-bold text-base text-slate-900 flex items-center space-x-2">
              <Eye size={18} className="text-[#008F5A]" />
              <span>Most Read Stories</span>
            </h2>

            <div className="divide-y divide-slate-100">
              {data?.topArticles?.length > 0 ? (
                data.topArticles.map((art: any) => (
                  <div key={art.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/admin/articles/${art.id}/edit`}
                        className="text-xs font-bold text-slate-900 hover:text-[#1877F2] transition line-clamp-1 flex items-center space-x-1"
                      >
                        <span className="truncate">{art.title}</span>
                        <ExternalLink size={10} className="flex-shrink-0 text-slate-400" />
                      </Link>
                      <div className="text-[11px] text-[#008F5A] font-semibold mt-0.5">
                        {art.category?.name || 'General'}
                      </div>
                    </div>
                    <div className="text-right font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg flex-shrink-0">
                      {(art.viewCount ?? 0).toLocaleString()} views
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-6 text-center text-xs text-slate-400">No article views tracked yet.</div>
              )}
            </div>
          </div>

          <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-4">
            <h2 className="font-serif font-bold text-base text-slate-900 flex items-center space-x-2">
              <Search size={17} className="text-[#1877F2]" />
              <span>Reader Searches</span>
            </h2>
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {data?.recentSearches?.length > 0 ? (
                data.recentSearches.map((s: any) => (
                  <div key={s.id} className="py-2.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 truncate">&quot;{s.query}&quot;</span>
                    <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md flex-shrink-0">
                      {s.resultCount} hits
                    </span>
                  </div>
                ))
              ) : (
                <div className="py-6 text-center text-xs text-slate-400">No reader searches logged yet.</div>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-4">
            <h2 className="font-serif font-bold text-base text-slate-900 flex items-center space-x-2">
              <Layers size={18} className="text-[#1877F2]" />
              <span>Recent Editorial Activity</span>
            </h2>

            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {data?.recentAuditLogs?.length > 0 ? (
                data.recentAuditLogs.map((log: any) => (
                  <div key={log.id} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-800 truncate">
                        {String(log.action || '').replace(/_/g, ' ')}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono flex-shrink-0">
                        {new Date(log.createdAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      By {log.user?.name || 'System'} • {log.entityType}
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-6 text-center text-xs text-slate-400">No recent editorial activity recorded.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
