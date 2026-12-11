'use client';

import React, { useState, useEffect, useMemo } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import {
  Search,
  CheckCircle,
  AlertTriangle,
  XCircle,
  RefreshCw,
  Globe,
  FileCode,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import Link from 'next/link';

export default function AdminSEOPage() {
  const [audit, setAudit] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'ERROR' | 'WARNING'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const runAudit = () => {
    setLoading(true);
    fetch('/api/seo/audit', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        setAudit(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  };

  useEffect(() => {
    runAudit();
  }, []);

  const issues = audit?.issues || [];

  const filteredIssues = useMemo(() => {
    return issues.filter((item: any) => {
      if (severityFilter !== 'ALL' && item.type !== severityFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!`${item.target || ''} ${item.message || ''}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [issues, severityFilter, searchQuery]);

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Executive Header Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle size={11} />
                <span>Score: {audit ? `${audit.healthScore}/100` : 'Scanning...'}</span>
              </span>
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1877F2] border border-blue-200">
                <span>Live Database Scan</span>
              </span>
            </div>
            <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-slate-900 tracking-tight">
              SEO Health &amp; Search Audit
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Automatically checks story titles, meta descriptions, photo alt text, and article depth for Google ranking.
            </p>
          </div>

          <button
            type="button"
            onClick={runAudit}
            disabled={loading}
            className="inline-flex items-center space-x-2 px-4 py-2.5 bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold rounded-xl shadow-xs transition disabled:opacity-50 btn-press self-start lg:self-auto"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>{loading ? 'Scanning Stories...' : 'Run SEO Scan Now'}</span>
          </button>
        </div>

        {/* Score & Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                SEO Health Score
              </div>
              <div className="text-3xl font-extrabold text-[#008F5A] mt-1 font-serif">
                {audit ? `${audit.healthScore}/100` : '—'}
              </div>
            </div>
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
              <CheckCircle size={22} />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Items Checked
              </div>
              <div className="text-2xl font-extrabold text-[#1C1E21] mt-1 font-serif">
                {audit?.totalAudited?.toLocaleString('en-IN') ?? '—'}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {audit ? `${audit.passedCount} passed clean` : ''}
              </div>
            </div>
            <div className="p-3 bg-[#EBF5FF] text-[#1877F2] rounded-xl">
              <Globe size={22} />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Live Search Pages
              </div>
              <div className="text-2xl font-extrabold text-[#008F5A] mt-1 font-serif">
                {audit?.indexableCount?.toLocaleString('en-IN') ?? '—'}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {audit ? `${audit.draftAudited} in Drafts` : ''}
              </div>
            </div>
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
              <ShieldCheck size={22} />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Items to Improve
              </div>
              <div className="text-2xl font-extrabold text-amber-600 mt-1 font-serif">
                {audit?.totalIssues ?? '—'}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {audit ? `${audit.errorsCount} errors • ${audit.warningsCount} warnings` : ''}
              </div>
            </div>
            <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
              <FileCode size={22} />
            </div>
          </div>
        </div>

        {/* Audit Details Table */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif font-bold text-base text-[#1C1E21] mr-2">
                Audit Findings ({filteredIssues.length})
              </h2>
              {(['ALL', 'ERROR', 'WARNING'] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition ${
                    severityFilter === sev
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {sev === 'ALL' ? 'All' : sev === 'ERROR' ? `Errors (${audit?.errorsCount ?? 0})` : `Warnings (${audit?.warningsCount ?? 0})`}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by story or issue..."
                className="w-full pl-9 pr-4 py-1.5 bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:border-[#1877F2]"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {loading ? (
              <div className="py-12 text-center text-xs text-slate-400 animate-pulse">
                Running live SEO scan...
              </div>
            ) : filteredIssues.length === 0 ? (
              <div className="p-10 text-center text-xs text-emerald-700 font-semibold">
                {issues.length === 0
                  ? 'All audited stories and sections meet SEO title, meta description, alt-text, and word-count guidelines.'
                  : 'No SEO findings match your current filter.'}
              </div>
            ) : (
              filteredIssues.map((item: any, i: number) => {
                const isErr = item.type === 'ERROR';
                const isCategory = String(item.target || '').startsWith('Category:');
                return (
                  <div
                    key={`${item.id}-${i}`}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50/80 transition"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#1C1E21] flex items-center space-x-2">
                        {isErr ? (
                          <XCircle size={14} className="text-rose-500 flex-shrink-0" />
                        ) : (
                          <AlertTriangle size={14} className="text-amber-500 flex-shrink-0" />
                        )}
                        <span className="truncate">{item.target}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{item.message}</div>
                    </div>
                    <div className="flex items-center space-x-2 flex-shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          isErr
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {item.type}
                      </span>
                      <Link
                        href={isCategory ? '/admin/categories' : `/admin/articles/${item.id}/edit`}
                        className="inline-flex items-center space-x-1 px-3 py-1 rounded-xl bg-slate-100 hover:bg-[#1877F2] text-slate-700 hover:text-white text-[11px] font-bold transition"
                      >
                        <span>Fix Now</span>
                        <ExternalLink size={10} />
                      </Link>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
