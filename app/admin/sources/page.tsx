'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import AdminLayout from '@/components/admin/AdminLayout';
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
} from 'lucide-react';

type SourceGroupFilter = 'ALL' | 'INDIA' | 'PROPERTY_PORTALS' | 'MARKETS' | 'GLOBAL';

function matchesSourceGroup(src: any, group: SourceGroupFilter): boolean {
  if (group === 'ALL') return true;
  const hay = `${src.name || ''} ${src.category || ''} ${src.description || ''} ${src.url || ''}`.toLowerCase();
  if (group === 'GLOBAL') {
    return (
      hay.includes('international') ||
      hay.includes('global') ||
      hay.includes('reuters') ||
      hay.includes('world property') ||
      hay.includes('gulf') ||
      hay.includes('cross-border')
    );
  }
  if (group === 'MARKETS') {
    return (
      hay.includes('finance') ||
      hay.includes('reit') ||
      hay.includes('mint') ||
      hay.includes('moneycontrol') ||
      hay.includes('economic times') ||
      hay.includes('financial express')
    );
  }
  if (group === 'PROPERTY_PORTALS') {
    return (
      hay.includes('magicbricks') ||
      hay.includes('housing') ||
      hay.includes('99acres') ||
      hay.includes('proptiger') ||
      hay.includes('propnews') ||
      hay.includes('realty') ||
      hay.includes('construction')
    );
  }
  // INDIA default
  return !matchesSourceGroup(src, 'GLOBAL');
}

export default function SourcesManagementPage() {
  const [sources, setSources] = useState<any[]>([]);
  const [articles, setArticles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [scraping, setScraping] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<SourceGroupFilter>('ALL');
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({ name: '', url: '', category: '', description: '' });
  const [actionMsg, setActionMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchSources = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/sources', { cache: 'no-store' });
      const data = await res.json();
      if (data?.sources) {
        setSources(data.sources);
        setArticles(data.articles || []);
        return data.sources.length as number;
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
    return 0;
  };

  useEffect(() => {
    fetchSources();
  }, []);

  const totalAttributedStories = useMemo(
    () => sources.reduce((sum, s) => sum + (s.articleCount ?? 0), 0),
    [sources]
  );

  const activeCount = useMemo(
    () => sources.filter((s) => s.isEnabled !== false).length,
    [sources]
  );

  const filteredSources = useMemo(() => {
    return sources.filter((s) => {
      if (!matchesSourceGroup(s, groupFilter)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return `${s.name || ''} ${s.category || ''} ${s.description || ''} ${s.url || ''}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [sources, groupFilter, searchQuery]);

  const handleSyncAllSources = async () => {
    setSyncing(true);
    setActionMsg(null);
    try {
      const count = await fetchSources();
      setActionMsg({
        text: `Synced ${count} verified real estate news sources.`,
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
        fetchSources();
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
      setFormData({ name: '', url: '', category: '', description: '' });
      fetchSources();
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
                <span>{activeCount} Active Sources</span>
              </span>
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1877F2] border border-blue-200">
                <FileText size={11} />
                <span>100% Canonical Attribution</span>
              </span>
            </div>
            <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-slate-900 tracking-tight">
              News Sources &amp; Publisher Feeds
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Manage trusted India &amp; global real estate publications, browse story counts, and sync new feeds.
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
              Verified News Portals
            </div>
            <div className="text-3xl font-extrabold text-[#1C1E21] mt-1.5 font-serif">
              {sources.length}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {activeCount} active publishers monitored
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Stories with Source Credit
            </div>
            <div className="text-3xl font-extrabold text-[#008F5A] mt-1.5 font-serif">
              {(totalAttributedStories || articles.length).toLocaleString('en-IN')}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Every story links cleanly to its original publisher</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Pan-India &amp; Global Coverage
            </div>
            <div className="text-3xl font-extrabold text-[#1877F2] mt-1.5 font-serif">
              802 Districts
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              <Link href="/admin/ai-intelligence" className="text-[#1877F2] font-bold hover:underline">
                Explore district coverage →
              </Link>
            </p>
          </div>
        </div>

        {/* Search & Filter Pills Bar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: `All (${sources.length})` },
                { id: 'INDIA', label: 'India National & Cities' },
                { id: 'PROPERTY_PORTALS', label: 'Property Portals' },
                { id: 'MARKETS', label: 'Finance & REITs' },
                { id: 'GLOBAL', label: 'Global / Overseas' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setGroupFilter(pill.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  groupFilter === pill.id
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
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sources by name, topic, or website..."
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#1877F2] focus:bg-white transition"
              />
            </div>
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
              {filteredSources.length} shown
            </span>
          </div>
        </div>

        {/* Active Sources Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {loading ? (
            <div className="col-span-full py-12 text-center text-xs text-slate-400 animate-pulse bg-white rounded-2xl border border-slate-200">
              Loading news sources...
            </div>
          ) : filteredSources.length === 0 ? (
            <div className="col-span-full py-12 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">
              No matching sources found.
            </div>
          ) : (
            filteredSources.map((src, i) => (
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
                        <span className="text-[11px] font-semibold text-slate-500">
                          {(src.articleCount ?? 0).toLocaleString('en-IN')} stories collected
                        </span>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center space-x-1 flex-shrink-0">
                      <ShieldCheck size={11} />
                      <span>{src.isEnabled === false ? 'Paused' : 'Verified'}</span>
                    </span>
                  </div>

                  {src.category && (
                    <div className="mt-3">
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
                    rel="noreferrer"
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

        {/* Add Source Modal */}
        {showAddModal && (
          <div
            onClick={() => setShowAddModal(false)}
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-fade-in-up"
            >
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
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
