'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import AdminLayout from '@/components/admin/AdminLayout';
import AdminModal from '@/components/admin/AdminModal';
import {
  Trash2,
  RotateCcw,
  CheckCircle2,
  Search,
  MapPin,
  ArrowLeft,
  AlertTriangle,
  RefreshCw,
  X,
} from 'lucide-react';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=600&q=80';

export default function ArticlesDeletePage() {
  const [articles, setArticles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [actionMsg, setActionMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    mode: 'single' | 'all';
    id?: string;
    title?: string;
  } | null>(null);

  const fetchDeleted = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/articles/trash', { cache: 'no-store' });
      const data = await res.json();
      if (data?.articles) {
        setArticles(data.articles);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeleted();
  }, []);

  const categoriesList = useMemo(() => {
    const names = new Set<string>();
    articles.forEach((a) => {
      if (a.category?.name) names.add(a.category.name);
    });
    return Array.from(names).sort();
  }, [articles]);

  const filteredArticles = useMemo(() => {
    return articles.filter((art) => {
      if (categoryFilter && art.category?.name !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${art.title || ''} ${art.sourceName || ''} ${art.districtName || ''} ${art.stateName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [articles, categoryFilter, searchQuery]);

  const handleRestore = async (id: string, title: string) => {
    setBusyId(id);
    try {
      const res = await fetch('/api/articles/trash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ articleId: id, action: 'restore' }),
      });
      if (res.ok) {
        setActionMsg({ text: `"${title}" has been restored back to your Articles Desk.`, type: 'success' });
        fetchDeleted();
      } else {
        setActionMsg({ text: 'Failed to restore article.', type: 'error' });
      }
    } catch (e) {
      console.error(e);
      setActionMsg({ text: 'Network error while restoring article.', type: 'error' });
    } finally {
      setBusyId(null);
    }
  };

  const executeConfirmedDelete = async () => {
    if (!confirmState) return;
    setBusyId(confirmState.id || 'ALL');
    try {
      const url =
        confirmState.mode === 'all'
          ? '/api/articles/trash?emptyAll=true'
          : `/api/articles/trash?id=${confirmState.id}`;
      const res = await fetch(url, { method: 'DELETE' });
      if (res.ok) {
        setActionMsg({
          text:
            confirmState.mode === 'all'
              ? 'All trashed stories have been permanently deleted.'
              : 'Story permanently deleted.',
          type: 'success',
        });
        fetchDeleted();
      } else {
        setActionMsg({ text: 'Unable to delete story.', type: 'error' });
      }
    } catch (e) {
      console.error(e);
      setActionMsg({ text: 'Network error while deleting.', type: 'error' });
    } finally {
      setBusyId(null);
      setConfirmState(null);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Executive Header Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                <Trash2 size={11} />
                <span>{articles.length} {articles.length === 1 ? 'Story' : 'Stories'} in Trash</span>
              </span>
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <RotateCcw size={11} />
                <span>1-Click Recovery Available</span>
              </span>
            </div>
            <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-slate-900 tracking-tight">
              Trash &amp; Deleted Stories
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Recover accidentally removed articles back to your editorial desk, or permanently clear unwanted drafts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchDeleted}
              disabled={loading}
              className="inline-flex items-center space-x-1.5 px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <Link
              href="/admin/articles"
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
            >
              <ArrowLeft size={13} />
              <span>Back to Articles</span>
            </Link>
            {articles.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmState({ mode: 'all' })}
                className="inline-flex items-center space-x-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs transition btn-press"
              >
                <Trash2 size={14} />
                <span>Empty Trash ({articles.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* Feedback Toast */}
        {actionMsg && (
          <div
            className={`p-3.5 rounded-xl text-xs font-bold flex items-center justify-between animate-fade-in ${
              actionMsg.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            <span>{actionMsg.text}</span>
            <button onClick={() => setActionMsg(null)} className="p-1 text-slate-500 hover:text-slate-800">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Filter & Search Bar */}
        {articles.length > 0 && (
          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search deleted stories by headline, source, or city..."
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#1877F2] focus:bg-white transition"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#1877F2]"
              >
                <option value="">All Categories</option>
                {categoriesList.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <span className="text-xs font-medium text-slate-500 px-2">
                Showing {filteredArticles.length} of {articles.length}
              </span>
            </div>
          </div>
        )}

        {/* Trashed Stories List */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-14 text-center text-xs text-slate-400 animate-pulse">
            Loading deleted articles...
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-12 text-center shadow-xs">
            <div className="flex flex-col items-center space-y-2.5 max-w-md mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#008F5A] flex items-center justify-center">
                <CheckCircle2 size={26} />
              </div>
              <h2 className="font-serif font-bold text-lg text-slate-900">
                {articles.length === 0 ? 'Trash Bin is Empty' : 'No Matching Trashed Stories'}
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                {articles.length === 0
                  ? 'All active stories are safely managed in your Published and Pending Drafts workspace.'
                  : 'Try clearing your search or category filter to view all trashed stories.'}
              </p>
              <Link
                href="/admin/articles"
                className="mt-2 inline-flex items-center space-x-1.5 px-4 py-2 bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold rounded-xl transition"
              >
                <ArrowLeft size={13} />
                <span>Go to Articles Workspace</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredArticles.map((art) => {
              const locationStr = [
                art.districtName,
                art.stateName,
                art.countryCode === 'IN' ? 'India' : art.countryCode,
              ]
                .filter(Boolean)
                .join(', ');

              return (
                <div
                  key={art.id}
                  className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs hover:shadow-md transition flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    <div className="w-20 h-14 sm:w-28 sm:h-20 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex-shrink-0">
                      <img
                        src={art.featuredImage || FALLBACK_IMAGE}
                        alt={art.title}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = FALLBACK_IMAGE;
                        }}
                        className="w-full h-full object-cover opacity-85"
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="px-2 py-0.5 rounded-md font-bold bg-slate-100 text-slate-700 border border-slate-200">
                          {art.category?.name || 'General'}
                        </span>
                        {art.sourceName && (
                          <span className="px-2 py-0.5 rounded-md font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {art.sourceName}
                          </span>
                        )}
                        {locationStr && (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-blue-50 text-[#1877F2] font-semibold">
                            <MapPin size={10} />
                            <span>{locationStr}</span>
                          </span>
                        )}
                      </div>

                      <h3 className="font-bold text-sm sm:text-base text-slate-900 line-clamp-2 leading-snug">
                        {art.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span>By {art.author?.name || 'Editorial Team'}</span>
                        <span>•</span>
                        <span>
                          Removed on{' '}
                          {new Date(art.updatedDate).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
                    <button
                      type="button"
                      disabled={busyId === art.id}
                      onClick={() => handleRestore(art.id, art.title)}
                      className="flex-1 md:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#047857] hover:bg-[#065F46] text-white border border-transparent text-xs font-bold rounded-xl transition-colors btn-press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-wait disabled:bg-slate-600"
                    >
                      <RotateCcw size={15} className="shrink-0" aria-hidden="true" />
                      <span>Restore Story</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === art.id}
                      onClick={() => setConfirmState({ mode: 'single', id: art.id, title: art.title })}
                      className="flex-1 md:flex-initial inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 text-xs font-bold rounded-xl transition btn-press disabled:opacity-50"
                    >
                      <Trash2 size={13} />
                      <span>Delete Forever</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Confirmation Modal (Portal Centered) */}
        <AdminModal
          open={!!confirmState}
          onClose={() => !busyId && setConfirmState(null)}
          closeDisabled={!!busyId}
          maxWidthClass="max-w-md"
        >
          {confirmState && (
            <div className="bg-white rounded-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-fade-in-up">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center flex-shrink-0">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">
                    {confirmState.mode === 'all'
                      ? `Permanently Delete All ${articles.length} Stories?`
                      : 'Permanently Delete This Story?'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {confirmState.mode === 'all'
                      ? 'Every story currently in Trash will be removed forever. This action cannot be undone.'
                      : `"${confirmState.title}" will be permanently erased and cannot be recovered later.`}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  disabled={!!busyId}
                  onClick={() => setConfirmState(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!!busyId}
                  onClick={executeConfirmedDelete}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition disabled:opacity-50"
                >
                  {busyId ? 'Deleting...' : 'Confirm Delete Forever'}
                </button>
              </div>
            </div>
          )}
        </AdminModal>
      </div>
    </AdminLayout>
  );
}
