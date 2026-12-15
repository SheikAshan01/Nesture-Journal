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
  Sparkles,
  Wand2,
  TrendingUp,
} from 'lucide-react';
import Link from 'next/link';

export default function AdminSEOPage() {
  const [audit, setAudit] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [fixingKey, setFixingKey] = useState<string | null>(null);
  const [fixingAll, setFixingAll] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const [editedSuggestions, setEditedSuggestions] = useState<Record<string, string>>({});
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
        if (
          !`${item.target || ''} ${item.message || ''} ${item.fieldLabel || ''} ${item.aiSuggestion || ''}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [issues, severityFilter, searchQuery]);

  const handleAutoFixSingle = async (item: any, rowKey: string) => {
    setFixingKey(rowKey);
    setStatusBanner(null);
    try {
      const customValue = editedSuggestions[rowKey] ?? item.aiSuggestion;
      const res = await fetch('/api/seo/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'single',
          id: item.id,
          issueCode: item.issueCode,
          customValue,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusBanner({ ok: false, text: data?.error || 'Failed to auto-fix SEO issue.' });
      } else {
        setStatusBanner({
          ok: true,
          text: `Fixed "${item.fieldLabel}" for "${item.target}" cleanly.`,
        });
        runAudit();
      }
    } catch {
      setStatusBanner({ ok: false, text: 'Network error while applying SEO auto-fix.' });
    } finally {
      setFixingKey(null);
    }
  };

  const handleAutoFixAll = async () => {
    if (issues.length === 0) return;
    setFixingAll(true);
    setStatusBanner(null);
    try {
      const res = await fetch('/api/seo/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'all' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusBanner({ ok: false, text: data?.error || 'Failed to auto-fix all issues.' });
      } else {
        setStatusBanner({
          ok: true,
          text: data?.message || `Auto-fixed SEO across ${data?.fixedCount || 0} item(s).`,
        });
        runAudit();
      }
    } catch {
      setStatusBanner({ ok: false, text: 'Network error during bulk SEO auto-fix.' });
    } finally {
      setFixingAll(false);
    }
  };

  const score = Number(audit?.healthScore ?? 0);
  const scoreBadge =
    score >= 85
      ? { label: 'Excellent', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', bar: 'bg-emerald-500' }
      : score >= 60
      ? { label: 'Needs Polish', cls: 'bg-amber-50 text-amber-700 border-amber-200', bar: 'bg-amber-500' }
      : { label: 'Action Needed', cls: 'bg-rose-50 text-rose-700 border-rose-200', bar: 'bg-rose-500' };

  return (
    <AdminLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Clean Executive Header */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${scoreBadge.cls}`}>
                <TrendingUp size={11} />
                <span>{audit ? `${score}/100 • ${scoreBadge.label}` : 'Scanning...'}</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                <Sparkles size={11} />
                <span>1-Click Auto-Fix Ready</span>
              </span>
            </div>
            <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-slate-900 tracking-tight">
              SEO Health &amp; Search Audit
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 max-w-2xl">
              Review missing titles, meta descriptions, image alt text, and thin content in one place — edit or fix in a single click.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {issues.length > 0 && (
              <button
                type="button"
                data-testid="seo-auto-fix-all"
                onClick={handleAutoFixAll}
                disabled={fixingAll || loading}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition disabled:opacity-50"
              >
                <Wand2 size={14} className={fixingAll ? 'animate-spin' : ''} />
                <span>{fixingAll ? 'Fixing All...' : `Auto Fix All (${issues.length})`}</span>
              </button>
            )}
            <button
              type="button"
              onClick={runAudit}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-xs transition disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>{loading ? 'Scanning...' : 'Scan Site Now'}</span>
            </button>
          </div>
        </div>

        {statusBanner && (
          <div
            data-testid="seo-status-banner"
            className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              statusBanner.ok
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            <span>{statusBanner.text}</span>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-[11px] underline opacity-80 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* 4 Clean KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Health Score</span>
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                <CheckCircle size={17} />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-slate-900 font-serif">
              {audit ? `${score}/100` : '—'}
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                style={{ width: `${Math.max(4, Math.min(100, score))}%` }}
                className={`h-full rounded-full transition-all duration-500 ${scoreBadge.bar}`}
              />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Pages Audited</span>
              <div className="p-2 bg-sky-50 text-sky-600 rounded-lg">
                <Globe size={17} />
              </div>
            </div>
            <div className="text-2xl font-extrabold text-slate-900 font-serif">
              {audit?.totalAudited?.toLocaleString('en-IN') ?? '—'}
            </div>
            <div className="text-[11px] text-emerald-700 font-medium">
              {audit ? `${audit.passedCount} passed all checks` : 'Waiting for scan...'}
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Search Indexable</span>
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                <ShieldCheck size={17} />
              </div>
            </div>
            <div className="text-2xl font-extrabold text-emerald-700 font-serif">
              {audit?.indexableCount?.toLocaleString('en-IN') ?? '—'}
            </div>
            <div className="text-[11px] text-slate-500">
              {audit ? `${audit.draftAudited} drafts excluded from Google` : '—'}
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Needs Attention</span>
              <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
                <FileCode size={17} />
              </div>
            </div>
            <div className="text-2xl font-extrabold text-amber-600 font-serif">
              {audit?.totalIssues ?? '—'}
            </div>
            <div className="text-[11px] text-slate-500">
              {audit ? `${audit.errorsCount} critical • ${audit.warningsCount} warnings` : '—'}
            </div>
          </div>
        </div>

        {/* Clean Findings List */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 bg-slate-50/80 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif font-bold text-base text-slate-900 mr-1">
                SEO Checklist ({filteredIssues.length})
              </h2>
              {(['ALL', 'ERROR', 'WARNING'] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    severityFilter === sev
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {sev === 'ALL'
                    ? `All (${issues.length})`
                    : sev === 'ERROR'
                    ? `Critical (${audit?.errorsCount ?? 0})`
                    : `Warnings (${audit?.warningsCount ?? 0})`}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search story, category, or issue..."
                className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {loading ? (
              <div className="py-14 text-center text-xs text-slate-400 animate-pulse">
                Scanning published pages and generating SEO recommendations...
              </div>
            ) : filteredIssues.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <CheckCircle size={28} className="mx-auto text-emerald-500" />
                <div className="text-sm font-bold text-slate-800">
                  {issues.length === 0 ? 'All SEO Checks Passed!' : 'No matching findings'}
                </div>
                <p className="text-xs text-slate-500">
                  {issues.length === 0
                    ? 'Every audited story and category has healthy titles, meta descriptions, image alt text, and word count.'
                    : 'Try clearing your search or severity filter.'}
                </p>
              </div>
            ) : (
              filteredIssues.map((item: any, i: number) => {
                const isErr = item.type === 'ERROR';
                const isCategory = item.entityType === 'category' || String(item.target || '').startsWith('Category:');
                const rowKey = `${item.id}-${item.issueCode || i}`;
                const suggestionValue = editedSuggestions[rowKey] ?? item.aiSuggestion ?? '';
                const isFixingThis = fixingKey === rowKey;
                const editHref = isCategory
                  ? '/admin/categories'
                  : `/admin/articles/${item.id}/edit${item.editAnchor || ''}`;

                return (
                  <div
                    key={rowKey}
                    data-testid="seo-audit-row"
                    className="p-4 sm:p-5 flex flex-col gap-3 hover:bg-slate-50/70 transition"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {isErr ? (
                            <XCircle size={15} className="text-rose-500 shrink-0" />
                          ) : (
                            <AlertTriangle size={15} className="text-amber-500 shrink-0" />
                          )}
                          <span className="text-xs sm:text-sm font-bold text-slate-900 truncate max-w-2xl">
                            {item.target}
                          </span>
                          {item.fieldLabel && (
                            <span
                              data-testid="seo-field-badge"
                              className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold"
                            >
                              Field: {item.fieldLabel}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              isErr
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {isErr ? 'Critical' : 'Warning'}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600">{item.message}</p>

                        {item.currentValue && (
                          <div className="text-[11px] text-slate-500">
                            <span className="font-semibold text-slate-600">Current: </span>
                            <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                              {String(item.currentValue).slice(0, 140)}
                              {String(item.currentValue).length > 140 ? '…' : ''}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          data-testid="seo-auto-fix-btn"
                          onClick={() => handleAutoFixSingle(item, rowKey)}
                          disabled={isFixingThis || fixingAll}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-2xs transition disabled:opacity-50"
                        >
                          <Wand2 size={12} className={isFixingThis ? 'animate-spin' : ''} />
                          <span>{isFixingThis ? 'Fixing...' : 'Apply Fix'}</span>
                        </button>

                        <Link
                          href={editHref}
                          data-testid="seo-open-editor-link"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-900 text-slate-700 hover:text-white text-[11px] font-bold transition"
                        >
                          <span>Edit</span>
                          <ExternalLink size={11} />
                        </Link>
                      </div>
                    </div>

                    {item.aiSuggestion && (
                      <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-xl p-3">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800">
                            <Sparkles size={12} className="text-emerald-600" />
                            <span>Recommended Fix (editable)</span>
                          </span>
                          {item.issueCode !== 'THIN_CONTENT' && (
                            <span className="text-[10px] font-mono text-emerald-700">
                              {suggestionValue.length} chars
                            </span>
                          )}
                        </div>
                        {item.issueCode === 'THIN_CONTENT' ? (
                          <div className="text-[11px] text-slate-700 bg-white border border-emerald-200 rounded-lg p-2.5 leading-relaxed">
                            Appends a structured <strong>Regional Market Context &amp; Takeaways</strong> section to meet the 200+ word search threshold cleanly.
                          </div>
                        ) : (
                          <input
                            type="text"
                            data-testid="seo-ai-suggestion-input"
                            value={suggestionValue}
                            onChange={(e) =>
                              setEditedSuggestions((prev) => ({ ...prev, [rowKey]: e.target.value }))
                            }
                            className="w-full px-3 py-1.5 bg-white border border-emerald-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-emerald-600"
                          />
                        )}
                      </div>
                    )}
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
