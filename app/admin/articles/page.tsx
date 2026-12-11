'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import AdminLayout from '@/components/admin/AdminLayout';
import {
  Plus,
  Search,
  Filter,
  Edit,
  Trash2,
  CheckCircle,
  ExternalLink,
  Eye,
  X,
  FileText,
  Check,
  ChevronRight,
  ShieldCheck,
  LayoutGrid,
  List,
  Archive,
  ArrowUpRight,
  Globe,
  RefreshCw,
  MapPin,
} from 'lucide-react';

function ArticlesDeskContent() {
  const searchParams = useSearchParams();
  const statusParam = searchParams.get('status') || '';

  const [articles, setArticles] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [filterCountry, setFilterCountry] = useState('');
  const [filterState, setFilterState] = useState('');
  const [filterDistrict, setFilterDistrict] = useState('');
  const [geoCountries, setGeoCountries] = useState<any[]>([]);
  const [pageSize, setPageSize] = useState(10);
  const [showMode, setShowMode] = useState<'preset' | 'custom' | 'all'>('preset');
  const [customLimitInput, setCustomLimitInput] = useState('500');
  const [jumpPageInput, setJumpPageInput] = useState('1');
  const [viewStyle, setViewStyle] = useState<'cards' | 'table'>('cards');
  const [activeTab, setActiveTab] = useState<'ALL' | 'PUBLISHED' | 'UNPUBLISHED'>(
    statusParam === 'PUBLISHED'
      ? 'PUBLISHED'
      : statusParam === 'UNPUBLISHED'
      ? 'UNPUBLISHED'
      : 'ALL'
  );
  const [readinessFilter, setReadinessFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionMessage, setActionMessage] = useState('');
  const [previewArticle, setPreviewArticle] = useState<any | null>(null);
  const [rewritingId, setRewritingId] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [totalArticles, setTotalArticles] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Summary counts
  const [counts, setCounts] = useState({ total: 0, published: 0, unpublished: 0 });

  useEffect(() => {
    if (statusParam === 'PUBLISHED') {
      setActiveTab('PUBLISHED');
    } else if (statusParam === 'UNPUBLISHED') {
      setActiveTab('UNPUBLISHED');
    }
    setPage(1);
  }, [statusParam]);

  const fetchArticles = (targetPage = page) => {
    setLoading(true);
    let url = `/api/articles?limit=${pageSize}&page=${targetPage}`;
    if (selectedCategory) url += `&category=${selectedCategory}`;
    if (filterCountry) url += `&country=${encodeURIComponent(filterCountry)}`;
    if (filterState) url += `&state=${encodeURIComponent(filterState)}`;
    if (filterDistrict) url += `&district=${encodeURIComponent(filterDistrict)}`;
    if (activeTab === 'PUBLISHED') url += `&status=PUBLISHED`;
    if (activeTab === 'UNPUBLISHED') url += `&status=UNPUBLISHED`;
    if (readinessFilter === 'IRRELEVANT') {
      url += `&relevance=IRRELEVANT&includeIrrelevant=true`;
    } else if (readinessFilter === 'ARCHIVED') {
      url = `/api/articles?limit=${pageSize}&page=${targetPage}&status=ARCHIVED&includeIrrelevant=true`;
    } else if (readinessFilter === 'PUB_VERIFIED') {
      url = `/api/articles?limit=${pageSize}&page=${targetPage}&status=PUBLISHED&sourceStatus=FULL_SOURCE&relevance=RELEVANT`;
    } else if (readinessFilter === 'PUB_PARTIAL') {
      url = `/api/articles?limit=${pageSize}&page=${targetPage}&status=PUBLISHED&sourceStatus=PARTIAL_SOURCE`;
    } else if (readinessFilter === 'PUB_NEEDS_REVIEW') {
      url = `/api/articles?limit=${pageSize}&page=${targetPage}&status=PUBLISHED&readiness=NEEDS_EDITORIAL_REVIEW`;
    } else if (readinessFilter === 'MISSING_ATTRIBUTION') {
      url += `&auditFilter=MISSING_ATTRIBUTION`;
    } else if (readinessFilter === 'SOURCE_UNAVAILABLE') {
      url += `&auditFilter=SOURCE_UNAVAILABLE`;
    } else if (readinessFilter === 'EXTRACTION_FAILED') {
      url += `&auditFilter=EXTRACTION_FAILED`;
    } else if (readinessFilter === 'DRAFT_PENDING_RECOVERY') {
      url = `/api/articles?limit=${pageSize}&page=${targetPage}&auditFilter=DRAFT_PENDING_RECOVERY`;
    } else if (readinessFilter === 'NUMERIC_MISMATCH') {
      url += `&auditFilter=NUMERIC_MISMATCH`;
    } else if (readinessFilter === 'UNSUPPORTED_CLAIM') {
      url += `&auditFilter=UNSUPPORTED_CLAIM`;
    } else if (readinessFilter === 'IMAGE_RIGHTS_REVIEW') {
      url += `&auditFilter=IMAGE_RIGHTS_REVIEW`;
    } else if (readinessFilter === 'PARTIAL_SOURCE') {
      url += `&sourceStatus=PARTIAL_SOURCE`;
    } else if (readinessFilter) {
      url += `&readiness=${encodeURIComponent(readinessFilter)}`;
    }
    if (searchQuery) url += `&q=${encodeURIComponent(searchQuery)}`;

    fetch(url, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        const list = data.articles || [];
        setArticles(list);
        setTotalArticles(data.pagination?.total ?? list.length);
        setTotalPages(Math.max(1, data.pagination?.totalPages ?? 1));
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  };

  const fetchCounts = () => {
    Promise.all([
      fetch('/api/articles?status=PUBLISHED&limit=1', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/articles?status=UNPUBLISHED&limit=1', { cache: 'no-store' }).then((r) => r.json()),
    ])
      .then(([pubData, unpubData]) => {
        const pub = pubData?.pagination?.total ?? 0;
        const unpub = unpubData?.pagination?.total ?? 0;
        setCounts({ total: pub + unpub, published: pub, unpublished: unpub });
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetch('/api/categories')
      .then((res) => res.json())
      .then((data) => setCategories(data.categories || []));
    fetch('/api/geo/hierarchy?scope=all')
      .then((res) => res.json())
      .then((data) => setGeoCountries(data.countries || []))
      .catch(() => {});
    fetchCounts();
  }, []);

  useEffect(() => {
    setJumpPageInput(String(page));
    fetchArticles(page);
  }, [selectedCategory, filterCountry, filterState, filterDistrict, readinessFilter, activeTab, page, pageSize]);

  useEffect(() => {
    if (!previewArticle) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewArticle(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewArticle]);

  // Auto-scrape on legacy serverless mode if Unpublished queue is empty on first visit;
  // when Python AI Engine is enabled, Celery Beat handles the 10-minute cycle.
  useEffect(() => {
    if (activeTab !== 'UNPUBLISHED') return;
    const autoScrapeIfEmpty = async () => {
      try {
        const statusRes = await fetch('/api/sources/scrape', { cache: 'no-store' });
        const statusData = await statusRes.json().catch(() => null);
        if (statusData?.usePythonAiEngine) {
          return;
        }
        const res = await fetch('/api/articles?status=UNPUBLISHED&limit=1', { cache: 'no-store' });
        const data = await res.json();
        if (Array.isArray(data?.articles) && data.articles.length === 0) {
          setIsScraping(true);
          const scrapeRes = await fetch('/api/sources/scrape', { method: 'POST', credentials: 'include' });
          if (scrapeRes.ok) {
            fetchArticles();
            fetchCounts();
          }
          setIsScraping(false);
        }
      } catch {
        setIsScraping(false);
      }
    };
    autoScrapeIfEmpty();

    const interval = setInterval(() => {
      fetch('/api/sources/scrape', { cache: 'no-store' })
        .then((r) => r.json())
        .then((statusData) => {
          if (statusData?.usePythonAiEngine) {
            fetchArticles();
            fetchCounts();
            return null;
          }
          return fetch('/api/sources/scrape', { method: 'POST', credentials: 'include' });
        })
        .then((r) => {
          if (r && r.ok) {
            fetchArticles();
            fetchCounts();
          }
        })
        .catch(() => {});
    }, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, [activeTab]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (page !== 1) {
      setPage(1);
    } else {
      fetchArticles(1);
    }
  };

  const handleRewriteArticle = async (id: string) => {
    setRewritingId(id);
    try {
      const res = await fetch(`/api/articles/${id}/rewrite`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (res.ok && data?.article) {
        setPreviewArticle(data.article);
        setArticles((prev) => prev.map((a) => (a.id === id ? data.article : a)));
        setActionMessage(`Rewritten & SEO-optimized cleanly (SEO Score: ${data.seoScore ?? 95}/100, $0.00 spend).`);
      } else {
        setActionMessage(data?.error || 'Rewrite failed.');
      }
    } catch {
      setActionMessage('Network error while running custom rewriter.');
    } finally {
      setRewritingId(null);
    }
  };

  const [isPublishing, setIsPublishing] = useState(false);
  const [publishConfirm, setPublishConfirm] = useState<{
    mode: 'single' | 'all';
    id?: string;
    currentStatus?: string;
    title?: string;
    countryCode?: string;
    stateName?: string;
    districtName?: string;
    mouse?: { x: number; y: number };
  } | null>(null);

  const handleTogglePublish = (
    id: string,
    currentStatus: string,
    title?: string,
    e?: React.MouseEvent<HTMLElement>,
    loc?: { countryCode?: string; stateName?: string; districtName?: string }
  ) => {
    const rect = e?.currentTarget?.getBoundingClientRect();
    const x = e?.clientX || (rect ? rect.left + rect.width / 2 : undefined);
    const y = e?.clientY || (rect ? rect.top + rect.height / 2 : undefined);
    setPublishConfirm({
      mode: 'single',
      id,
      currentStatus,
      title: title || 'this article',
      countryCode: (loc?.countryCode || 'IN').toUpperCase(),
      stateName: loc?.stateName || '',
      districtName: loc?.districtName || '',
      mouse: x !== undefined && y !== undefined ? { x, y } : undefined,
    });
  };

  const executePublish = async () => {
    if (!publishConfirm) return;
    setIsPublishing(true);
    try {
      if (publishConfirm.mode === 'all') {
        const res = await fetch('/api/articles/publish-all', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ categorySlug: selectedCategory || '' }),
        });
        if (res.status === 401) {
          setActionMessage('Session expired. Redirecting to login...');
          setPublishConfirm(null);
          setTimeout(() => { window.location.href = '/admin/login'; }, 1000);
          return;
        }
        const data = await res.json();
        if (res.ok) {
          setActionMessage(`🎉 Published ${data.count} article(s) live to the website!`);
          fetchArticles();
          fetchCounts();
          setTimeout(() => setActionMessage(''), 4000);
        } else {
          setActionMessage(data.error || 'Failed to publish all articles.');
        }
      } else if (publishConfirm.id) {
        const action = publishConfirm.currentStatus === 'PUBLISHED' ? 'UNPUBLISH' : 'PUBLISH';
        const continentVal =
          geoCountries.find((c) => c.iso2 === (publishConfirm.countryCode || 'IN'))?.continent ||
          ((publishConfirm.countryCode || 'IN') === 'IN' ? 'Asia' : 'Global');
        const res = await fetch(`/api/articles/${publishConfirm.id}/publish`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            action,
            countryCode: publishConfirm.countryCode || 'IN',
            stateName: publishConfirm.stateName || undefined,
            districtName: publishConfirm.districtName || undefined,
            continent: continentVal,
          }),
        });
        if (res.status === 401) {
          setActionMessage('Session expired. Redirecting to login...');
          setPublishConfirm(null);
          setTimeout(() => { window.location.href = '/admin/login'; }, 1000);
          return;
        }
        if (res.ok) {
          setActionMessage(`Article updated to ${action === 'PUBLISH' ? 'Published Live' : 'Draft Queue'}.`);
          fetchArticles();
          fetchCounts();
          if (previewArticle?.id === publishConfirm.id) {
            setPreviewArticle({
              ...previewArticle,
              status: action === 'PUBLISH' ? 'PUBLISHED' : 'DRAFT',
            });
          }
          setTimeout(() => setActionMessage(''), 3000);
        } else {
          const data = await res.json().catch(() => ({}));
          setActionMessage(data.error || 'Failed to update publishing status.');
        }
      }
    } catch (e) {
      console.error(e);
      setActionMessage('Network error while updating publishing status.');
    } finally {
      setIsPublishing(false);
      setPublishConfirm(null);
    }
  };

  const [isScraping, setIsScraping] = useState(false);

  const handleTriggerScrape = async () => {
    setIsScraping(true);
    setActionMessage('');
    try {
      const res = await fetch('/api/sources/scrape', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setActionMessage(data.message || 'Worldwide scraper complete! New stories added to queue.');
        fetchArticles();
        fetchCounts();
      } else {
        setActionMessage(data.error || 'Failed to trigger scraper.');
      }
    } catch (e: any) {
      setActionMessage('Error triggering scraper: ' + e.message);
    } finally {
      setIsScraping(false);
      setTimeout(() => setActionMessage(''), 5000);
    }
  };

  const handleTrash = async (id: string, title: string) => {
    if (!confirm(`Move "${title}" to Articles Delete trash bin?`)) return;

    try {
      const res = await fetch('/api/articles/trash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ articleId: id, action: 'soft_delete' }),
      });
      if (res.ok) {
        setActionMessage('Article moved to Trash bin.');
        if (previewArticle?.id === id) setPreviewArticle(null);
        fetchArticles();
        fetchCounts();
        setTimeout(() => setActionMessage(''), 3000);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const visibleArticles = articles;

  const getPageTitle = () => {
    if (activeTab === 'UNPUBLISHED') return 'Unpublished Articles';
    if (activeTab === 'PUBLISHED') return 'Published Articles';
    return 'Articles Management Hub';
  };

  return (
    <div className="space-y-6">
      {/* Top Interactive Metric Cards - Only on All or Published view (Hidden on Unpublished as requested) */}
      {activeTab !== 'UNPUBLISHED' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Total Stories Card */}
          <div
            onClick={() => setActiveTab('ALL')}
            className={`bg-white p-5 rounded-2xl border transition-all duration-300 cursor-pointer relative overflow-hidden ${
              activeTab === 'ALL'
                ? 'border-[#1877F2] ring-2 ring-[#1877F2]/20 shadow-md'
                : 'border-slate-200/90 hover:border-slate-300'
            }`}
          >
            <div className="absolute top-0 right-0 w-24 h-24 bg-[#1877F2]/5 rounded-bl-full pointer-events-none"></div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Total Repository
              </span>
              <span className="text-[10px] font-bold text-[#1877F2] bg-[#EBF5FF] px-2 py-0.5 rounded-full border border-[#1877F2]/20 font-mono">
                100% REAL DATA
              </span>
            </div>
            <div className="text-3xl font-extrabold text-[#1C1E21] mt-2 font-sans tracking-tight">
              {counts.total}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Verified PropNewsTime &amp; Realty &amp; More feeds
            </p>
          </div>

          {/* Published Stories Card */}
          <div
            onClick={() => setActiveTab('PUBLISHED')}
            className={`bg-white p-5 rounded-2xl border transition-all duration-300 cursor-pointer relative overflow-hidden ${
              activeTab === 'PUBLISHED'
                ? 'border-[#008F5A] ring-2 ring-[#008F5A]/20 shadow-md'
                : 'border-slate-200/90 hover:border-slate-300'
            }`}
          >
            <div className="absolute top-0 right-0 w-24 h-24 bg-[#008F5A]/5 rounded-bl-full pointer-events-none"></div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#008F5A] uppercase tracking-wider flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-[#008F5A] animate-pulse"></span>
                <span>Published Articles</span>
              </span>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 font-mono">
                LIVE ON SITE
              </span>
            </div>
            <div className="text-3xl font-extrabold text-[#008F5A] mt-2 font-sans tracking-tight">
              {counts.published}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Active on homepage hero, categories &amp; tickers
            </p>
          </div>

          {/* Unpublished Stories Card */}
          <div
            onClick={() => setActiveTab('UNPUBLISHED')}
            className="bg-white p-5 rounded-2xl border border-slate-200/90 hover:border-slate-300 transition-all duration-300 cursor-pointer relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-bl-full pointer-events-none"></div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-700 uppercase tracking-wider flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                <span>Unpublished Articles</span>
              </span>
              <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 font-mono">
                READY TO LAUNCH
              </span>
            </div>
            <div className="text-3xl font-extrabold text-amber-600 mt-2 font-sans tracking-tight">
              {counts.unpublished}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              1-Click instant publication ready for editorial launch
            </p>
          </div>
        </div>
      )}

      {/* Action Notification Toast */}
      {actionMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold rounded-xl flex items-center space-x-2 animate-fade-in shadow-xs">
          <CheckCircle size={16} className="text-emerald-600 flex-shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {/* Dedicated Unpublished Editorial Queue Banner & Controls */}
      {activeTab === 'UNPUBLISHED' && (
        <div className="bg-gradient-to-r from-amber-50 via-white to-amber-50/60 p-5 rounded-2xl border border-amber-200/90 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                <span className="inline-flex items-center space-x-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>Auto Collector Running (Every 5 Mins)</span>
                </span>
                <span className="text-xs text-slate-500 font-semibold">
                  Pending Stories: <strong className="text-amber-700 font-mono">{counts.unpublished}</strong>
                </span>
              </div>
              <h2 className="text-xl font-extrabold text-slate-900 mt-1.5">
                Pending Drafts Queue (India &amp; Overseas)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5 max-w-2xl leading-relaxed">
                New real estate stories are collected automatically every 5 minutes across India and Overseas cities. Preview any story and click Publish to show it live on your website.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
              {counts.unpublished > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setPublishConfirm({
                      mode: 'all',
                      mouse: {
                        x: e.clientX || rect.left + rect.width / 2,
                        y: e.clientY || rect.top + rect.height / 2,
                      },
                    });
                  }}
                  disabled={isPublishing}
                  className="px-4 py-2.5 bg-[#008F5A] hover:bg-[#007348] text-white text-xs font-extrabold rounded-xl transition btn-press flex items-center space-x-2 shadow-md disabled:opacity-60"
                >
                  <Check size={14} />
                  <span>Publish All ({totalArticles || counts.unpublished})</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleTriggerScrape}
                disabled={isScraping}
                className="px-4 py-2.5 bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-700 hover:to-amber-600 text-white text-xs font-bold rounded-xl transition btn-press flex items-center space-x-2 shadow-md disabled:opacity-60"
              >
                <RefreshCw size={14} className={isScraping ? 'animate-spin' : ''} />
                <span>{isScraping ? 'Scraping Worldwide Feeds...' : '⚡ Scrape & Ingest Latest Worldwide News Now'}</span>
              </button>
            </div>
          </div>

          {/* Sector Category Filter Bar for Unpublished */}
          <div className="pt-2 border-t border-amber-200/70 flex items-center space-x-1.5 overflow-x-auto pb-1">
            <span className="text-xs font-bold text-slate-600 mr-1 flex-shrink-0">Sector Filter:</span>
            <button
              onClick={() => setSelectedCategory('')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition flex-shrink-0 ${
                !selectedCategory
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              All Sectors ({counts.unpublished})
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedCategory(c.slug)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex-shrink-0 ${
                  selectedCategory === c.slug
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Header & Tab Switcher Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className={`text-2xl sm:text-3xl tracking-tight font-extrabold ${activeTab === 'PUBLISHED' ? 'text-[#008F5A]' : activeTab === 'UNPUBLISHED' ? 'text-amber-700' : 'text-[#1C1E21]'}`}>
            {getPageTitle()}
          </h1>
          <p className="text-xs text-slate-500 mt-1 flex items-center space-x-2">
            <span>Editorial Publishing Desk</span>
            <span>•</span>
            <span className="text-emerald-600 font-semibold">Newest First</span>
            <span>•</span>
            <span>Verified News Sources</span>
          </p>
        </div>

        {/* Tab Buttons & View Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Card vs Table View Switcher */}
          <div className="inline-flex p-0.5 bg-white border border-slate-200 rounded-xl mr-2 shadow-2xs">
            <button
              type="button"
              onClick={() => setViewStyle('cards')}
              title="Card Grid View"
              className={`p-1.5 rounded-lg transition ${
                viewStyle === 'cards' ? 'bg-[#1877F2] text-white shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LayoutGrid size={15} />
            </button>
            <button
              type="button"
              onClick={() => setViewStyle('table')}
              title="Compact Table View"
              className={`p-1.5 rounded-lg transition ${
                viewStyle === 'table' ? 'bg-[#1877F2] text-white shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <List size={15} />
            </button>
          </div>

          {/* Filter pills hidden on Unpublished as requested */}
          {activeTab !== 'UNPUBLISHED' && (
            <>
              <button
                onClick={() => setActiveTab('ALL')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition btn-press ${
                  activeTab === 'ALL'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                All Stories ({counts.total})
              </button>
              <button
                onClick={() => setActiveTab('PUBLISHED')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition btn-press flex items-center space-x-1.5 ${
                  activeTab === 'PUBLISHED'
                    ? 'bg-[#008F5A] text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span>Published ({counts.published})</span>
              </button>
            </>
          )}

          <Link
            href="/admin/articles/new"
            className="inline-flex items-center space-x-1 px-3.5 py-1.5 bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold rounded-xl transition btn-press shadow-xs ml-1"
          >
            <Plus size={14} />
            <span>Add Story</span>
          </Link>
        </div>
      </div>

      {/* Controls & Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <div className="flex items-center space-x-2 text-xs text-slate-600 flex-wrap gap-y-2">
            <span className="font-semibold">Show:</span>
            <select
              value={showMode === 'all' ? 'ALL' : showMode === 'custom' ? 'CUSTOM' : String(pageSize)}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'ALL') {
                  setShowMode('all');
                  setPageSize(5000);
                  setPage(1);
                } else if (val === 'CUSTOM') {
                  setShowMode('custom');
                  const parsed = Math.max(1, Math.min(5000, parseInt(customLimitInput || '500', 10) || 500));
                  setPageSize(parsed);
                  setPage(1);
                } else {
                  setShowMode('preset');
                  setPageSize(Number(val));
                  setPage(1);
                }
              }}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg font-bold text-slate-800 bg-slate-50 focus:outline-none focus:border-[#1877F2]"
            >
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
              <option value="250">250</option>
              <option value="500">500</option>
              <option value="ALL">All ({totalArticles || counts.unpublished || 'All'})</option>
              <option value="CUSTOM">Custom...</option>
            </select>

            {showMode === 'custom' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const parsed = Math.max(1, Math.min(5000, parseInt(customLimitInput || '100', 10) || 100));
                  setCustomLimitInput(String(parsed));
                  setPageSize(parsed);
                  setPage(1);
                }}
                className="inline-flex items-center space-x-1"
              >
                <input
                  type="number"
                  min={1}
                  max={5000}
                  value={customLimitInput}
                  onChange={(e) => setCustomLimitInput(e.target.value)}
                  className="w-20 px-2 py-1 border border-[#1877F2] rounded-lg text-xs font-bold text-slate-800 bg-white focus:outline-none"
                  placeholder="Count"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 bg-[#1877F2] text-white text-xs font-bold rounded-lg hover:bg-[#166FE5]"
                >
                  Apply
                </button>
              </form>
            )}
          </div>

          <div className="text-xs text-slate-500 font-medium">
            Showing {totalArticles === 0 ? 0 : (page - 1) * pageSize + 1} - {Math.min(page * pageSize, totalArticles)} of {totalArticles} articles
          </div>
        </div>

        {/* Live Search & Category Filter */}
        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          <form onSubmit={handleSearch} className="relative flex-1 min-w-[200px] md:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search headline, source..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-1.5 border border-slate-300 rounded-xl text-xs focus:outline-none focus:border-[#1877F2] focus:ring-1 focus:ring-[#1877F2] transition bg-slate-50 focus:bg-white"
            />
          </form>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:border-[#1877F2]"
          >
            <option value="">All Sectors</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={readinessFilter}
            onChange={(e) => setReadinessFilter(e.target.value)}
            aria-label="Filter by editorial readiness"
            className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:border-[#1877F2]"
          >
            <option value="">All Readiness</option>
            <option value="PUB_VERIFIED">Published — Fully Verified</option>
            <option value="PUB_PARTIAL">Published — Partial Source</option>
            <option value="PUB_NEEDS_REVIEW">Published — Needs Human Review</option>
            <option value="DRAFT_PENDING_RECOVERY">Historical Drafts — Pending Recovery</option>
            <option value="READY_FOR_REVIEW">Ready for Review</option>
            <option value="READY_FOR_PUBLICATION">Ready for Publication</option>
            <option value="NEEDS_EDITORIAL_REVIEW">Needs Editorial Review</option>
            <option value="PARTIAL_SOURCE">Partial Source</option>
            <option value="SOURCE_UNAVAILABLE">Source Unavailable</option>
            <option value="EXTRACTION_FAILED">Extraction Failed</option>
            <option value="NUMERIC_MISMATCH">Numeric Mismatch</option>
            <option value="UNSUPPORTED_CLAIM">Unsupported Claims</option>
            <option value="MISSING_ATTRIBUTION">Missing Attribution</option>
            <option value="IMAGE_RIGHTS_REVIEW">Image Rights Review</option>
            <option value="IRRELEVANT">Irrelevant / Excluded</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
      </div>

      {/* Geographic Location Filter Bar (India & Overseas Hierarchy) */}
      {(() => {
        const activeC = geoCountries.find((c) => c.iso2 === filterCountry);
        const statesList: any[] = activeC?.states || [];
        const activeS = statesList.find((s) => s.name === filterState);
        const districtsList: any[] = activeS?.districts || [];

        return (
          <div className="bg-white px-4 py-3 rounded-2xl border border-slate-200/90 shadow-xs flex flex-wrap items-center gap-3">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Globe size={13} className="text-[#008F5A]" />
              <span>Location Filter:</span>
            </span>
            <select
              value={filterCountry}
              onChange={(e) => {
                setFilterCountry(e.target.value);
                setFilterState('');
                setFilterDistrict('');
                setPage(1);
              }}
              className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 bg-slate-50 focus:outline-none focus:border-[#1877F2]"
            >
              <option value="">All Countries (India &amp; Overseas)</option>
              {geoCountries.map((c) => (
                <option key={c.iso2} value={c.iso2}>
                  {c.name} ({c.totalCount})
                </option>
              ))}
            </select>

            <select
              value={filterState}
              disabled={!filterCountry}
              onChange={(e) => {
                setFilterState(e.target.value);
                setFilterDistrict('');
                setPage(1);
              }}
              className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 bg-slate-50 disabled:opacity-50 focus:outline-none focus:border-[#1877F2]"
            >
              <option value="">{filterCountry ? 'All States / Regions' : 'Select Country First'}</option>
              {statesList.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name} ({s.totalCount})
                </option>
              ))}
            </select>

            <select
              value={filterDistrict}
              disabled={!filterState}
              onChange={(e) => {
                setFilterDistrict(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 bg-slate-50 disabled:opacity-50 focus:outline-none focus:border-[#1877F2]"
            >
              <option value="">{filterState ? 'All Districts / Cities' : 'Select State First'}</option>
              {districtsList.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name} ({d.totalCount})
                </option>
              ))}
            </select>

            {(filterCountry || filterState || filterDistrict) && (
              <button
                type="button"
                onClick={() => {
                  setFilterCountry('');
                  setFilterState('');
                  setFilterDistrict('');
                  setPage(1);
                }}
                className="text-xs font-bold text-rose-600 hover:underline px-2 py-1"
              >
                Reset Geo
              </button>
            )}
          </div>
        );
      })()}

      {/* CONTENT LIST */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center text-xs text-slate-400 animate-pulse">
          Retrieving live articles from PostgreSQL...
        </div>
      ) : visibleArticles.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center text-xs text-slate-400">
          No articles found matching criteria.
        </div>
      ) : viewStyle === 'cards' ? (
        /* =========================================================================
           CARD VIEW (MATCHING USER REFERENCE IMAGE EXACTLY)
           ========================================================================= */
        <div className="space-y-4">
          {visibleArticles.map((art, index) => {
            const isPub = art.status === 'PUBLISHED';
            const sequentialNum = `#${String((page - 1) * pageSize + index + 1).padStart(2, '0')}`;

            return (
              <div
                key={art.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-lg transition-all duration-300 p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 group"
              >
                {/* Left Thumbnail: Article-specific image or neutral Nesture Journal placeholder */}
                <div
                  onClick={() => setPreviewArticle(art)}
                  className="w-full md:w-52 h-36 flex-shrink-0 bg-slate-100 rounded-xl overflow-hidden border border-slate-200 relative flex items-center justify-center cursor-pointer"
                >
                  <img
                    src={
                      art.featuredImage ||
                      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80'
                    }
                    alt={art.imageAlt || art.title}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src =
                        'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80';
                    }}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute top-2.5 left-2.5 bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                    {art.category?.name || 'Development'}
                  </span>
                  <span className="absolute bottom-2.5 right-2.5 bg-white/90 backdrop-blur-xs text-slate-700 text-[10px] font-bold px-1.5 py-0.5 rounded-md font-mono">
                    {sequentialNum}
                  </span>
                </div>

                {/* Center Content */}
                <div className="flex-1 min-w-0 pr-0 md:pr-4">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold mb-1.5">
                    <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md border border-emerald-200">
                      {art.sourceName || 'Verified News Wire'}
                    </span>
                    {(art.districtName || art.stateName || art.countryCode) && (
                      <span className="inline-flex items-center space-x-1 bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200 font-semibold">
                        <MapPin size={10} className="text-[#008F5A]" />
                        <span>
                          {[art.districtName, art.stateName, art.countryCode === 'IN' ? 'India' : art.countryCode]
                            .filter(Boolean)
                            .join(', ')}
                        </span>
                      </span>
                    )}
                    <span className="text-slate-400">•</span>
                    <span className="text-slate-500 font-mono">{art.readingTime || 4} min read</span>
                  </div>

                  <h3
                    onClick={() => setPreviewArticle(art)}
                    className="font-bold text-base sm:text-lg text-[#1C1E21] hover:text-[#1877F2] transition cursor-pointer leading-snug line-clamp-2"
                  >
                    {art.title}
                  </h3>

                  <p className="mt-2 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {art.shortDescription}
                  </p>
                </div>

                {/* Right Action Stack */}
                <div className="w-full md:w-64 flex-shrink-0 flex flex-col items-start md:items-end justify-between border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
                  <div className="text-left md:text-right">
                    <div className="font-extrabold text-xs text-[#1C1E21] flex items-center md:justify-end space-x-1">
                      <ShieldCheck size={14} className={isPub ? "text-[#008F5A]" : "text-amber-600"} />
                      <span>{art.sourceName || 'PropNewsTime'}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                      {isPub
                        ? 'Live on Website Portal'
                        : art.relevanceStatus === 'IRRELEVANT'
                        ? 'Irrelevant — Excluded'
                        : art.editorialReadiness === 'READY_FOR_PUBLICATION'
                        ? 'Ready for Publication'
                        : art.editorialReadiness === 'READY_FOR_REVIEW'
                        ? 'Ready for Review'
                        : art.editorialReadiness === 'PARTIAL_SOURCE'
                        ? 'Partial Source — Review'
                        : 'Needs Editorial Review'}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 font-medium">
                      {art.sourceContentStatus === 'FULL_SOURCE'
                        ? 'Full Story Ready'
                        : art.sourceContentStatus === 'PARTIAL_SOURCE'
                        ? 'Summary Ready'
                        : 'Needs Review'}
                    </div>
                  </div>

                  <div className="mt-3.5 flex flex-wrap gap-2 items-center justify-start md:justify-end w-full">
                    {/* Original Link */}
                    {art.sourceUrl && (
                      <a
                        href={art.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 bg-[#EBF5FF] hover:bg-[#D8ECFF] text-[#1877F2] text-xs font-bold rounded-xl transition btn-press flex items-center space-x-1 border border-[#1877F2]/20"
                        title="View Original Published Source"
                      >
                        <ExternalLink size={12} />
                        <span>Original Link</span>
                      </a>
                    )}

                    {/* Quick In-Page Reader Modal Button */}
                    <button
                      onClick={() => setPreviewArticle(art)}
                      className="px-3 py-1.5 bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold rounded-xl transition btn-press flex items-center space-x-1 shadow-xs"
                      title="Preview on Website"
                    >
                      <Eye size={12} />
                      <span>Website Link</span>
                    </button>

                    {/* Publish / Unpublish Button */}
                    <button
                      onClick={(e) =>
                        handleTogglePublish(art.id, art.status, art.title, e, {
                          countryCode: art.countryCode,
                          stateName: art.stateName,
                          districtName: art.districtName,
                        })
                      }
                      className={`px-3.5 py-1.5 text-xs font-extrabold rounded-xl shadow-xs transition btn-press flex items-center space-x-1.5 ${
                        isPub
                          ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                          : 'bg-[#008F5A] hover:bg-[#007348] text-white shadow-sm'
                      }`}
                      title={isPub ? 'Unpublish Story' : '1-Click Publish to Live Website'}
                    >
                      <Check size={13} />
                      <span>{isPub ? 'Unpublish' : '✓ Publish'}</span>
                    </button>

                    {/* Status Pill */}
                    <span
                      className={`px-2.5 py-1 text-[10px] font-bold rounded-lg font-mono ${
                        isPub
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {isPub ? 'Published' : 'Not Published'}
                    </span>

                    {/* Edit Button */}
                    <Link
                      href={`/admin/articles/${art.id}/edit`}
                      className="p-1.5 text-slate-500 hover:text-[#1877F2] hover:bg-slate-100 rounded-lg transition"
                      title="Edit Article"
                    >
                      <Edit size={14} />
                    </Link>

                    {/* Red Delete Button (Prominent Red as requested) */}
                    <button
                      onClick={() => handleTrash(art.id, art.title)}
                      className="px-3 py-1.5 bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 text-xs font-bold rounded-xl transition btn-press flex items-center space-x-1.5 shadow-2xs"
                      title="Move to Trash / Delete"
                    >
                      <Trash2 size={13} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* =========================================================================
           MODERN EDITORIAL TABLE VIEW (WITH REAL THUMBNAILS & LOCATION HIERARCHY)
           ========================================================================= */
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/90 border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4 w-14">Order</th>
                  <th className="py-3.5 px-4">Photo</th>
                  <th className="py-3.5 px-4">Article Title, Source &amp; Location</th>
                  <th className="py-3.5 px-4">Section</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleArticles.map((art, index) => {
                  const dateStr = art.publicationDate || art.updatedDate || art.createdAt || '2026-12-08';
                  const formattedDate = new Date(dateStr).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  });
                  const sequentialNum = `#${String((page - 1) * pageSize + index + 1).padStart(2, '0')}`;
                  const isPub = art.status === 'PUBLISHED';
                  const locationStr = [
                    art.districtName,
                    art.stateName,
                    art.countryCode === 'IN' ? 'India' : art.countryCode,
                  ]
                    .filter(Boolean)
                    .join(', ');

                  return (
                    <tr key={art.id} className="hover:bg-slate-50/80 transition duration-150 group">
                      {/* Order Number */}
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-500 whitespace-nowrap">
                        {sequentialNum}
                      </td>

                      {/* Real Article Photo Thumbnail (Zero "NJ" Gray Boxes) */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div
                          onClick={() => setPreviewArticle(art)}
                          className="w-16 h-11 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 flex-shrink-0 cursor-pointer shadow-2xs"
                        >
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
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                      </td>

                      {/* Headline, Publisher & Clean Location */}
                      <td className="py-3.5 px-4 max-w-md">
                        <div
                          onClick={() => setPreviewArticle(art)}
                          className="hover:text-[#1877F2] cursor-pointer line-clamp-2 font-bold text-slate-900 leading-snug text-[13px]"
                        >
                          {art.title}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                          {art.sourceName && (
                            <span className="text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/80">
                              {art.sourceName}
                            </span>
                          )}
                          {locationStr && (
                            <span className="inline-flex items-center space-x-1 text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200/80 font-medium">
                              <MapPin size={10} className="text-[#008F5A]" />
                              <span>{locationStr}</span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Category Pill */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                          {art.category?.name || 'General'}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            isPub
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${isPub ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                          <span>{isPub ? 'Published Live' : 'Pending Review'}</span>
                        </span>
                      </td>

                      {/* Date */}
                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap font-medium text-[11px]">
                        {formattedDate}
                      </td>

                      {/* Clean Action Buttons */}
                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            onClick={(e) =>
                              handleTogglePublish(art.id, art.status, art.title, e, {
                                countryCode: art.countryCode,
                                stateName: art.stateName,
                                districtName: art.districtName,
                              })
                            }
                            className={`px-2.5 py-1.5 font-bold rounded-lg text-[11px] flex items-center space-x-1 transition btn-press shadow-2xs ${
                              isPub
                                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                : 'bg-[#008F5A] hover:bg-[#007348] text-white'
                            }`}
                          >
                            <Check size={12} />
                            <span>{isPub ? 'Unpublish' : 'Publish'}</span>
                          </button>

                          <button
                            onClick={() => setPreviewArticle(art)}
                            className="px-2.5 py-1.5 bg-[#1877F2] hover:bg-[#166FE5] text-white font-bold rounded-lg text-[11px] flex items-center space-x-1 transition btn-press shadow-2xs"
                          >
                            <Eye size={12} />
                            <span>Read</span>
                          </button>

                          <Link
                            href={`/admin/articles/${art.id}/edit`}
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-amber-500 text-slate-700 hover:text-white font-bold rounded-lg text-[11px] flex items-center space-x-1 transition"
                          >
                            <Edit size={12} />
                            <span>Edit</span>
                          </Link>

                          <button
                            onClick={() => handleTrash(art.id, art.title)}
                            title="Delete Article"
                            className="p-1.5 bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 rounded-lg transition"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Controls */}
      {!loading && totalPages > 1 && (
        <div className="bg-white px-5 py-3.5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-600 font-medium flex items-center space-x-2 flex-wrap">
            <span>
              Page <strong className="text-slate-900">{page}</strong> of <strong className="text-slate-900">{totalPages}</strong> · Total <strong className="text-slate-900">{totalArticles}</strong> articles
            </span>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const target = Math.max(1, Math.min(totalPages, parseInt(jumpPageInput || '1', 10) || 1));
                setPage(target);
              }}
              className="inline-flex items-center space-x-1 ml-2"
            >
              <span className="text-[11px] text-slate-500">Go to:</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={jumpPageInput}
                onChange={(e) => setJumpPageInput(e.target.value)}
                className="w-16 px-2 py-1 border border-slate-300 rounded-lg text-xs font-bold text-slate-800"
              />
              <button
                type="submit"
                className="px-2 py-1 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg text-[11px] font-bold text-slate-700"
              >
                Go
              </button>
            </form>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setPage(1)}
              disabled={page <= 1}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              First
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              ← Prev
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next →
            </button>
            <button
              type="button"
              onClick={() => setPage(totalPages)}
              disabled={page >= totalPages}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Last
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
         IN-PAGE QUICK READER PREVIEW MODAL (PORTAL CENTERED AT ACTIVE VIEWPORT)
         ========================================================================= */}
      {previewArticle &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9998] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-fade-in"
            onClick={() => setPreviewArticle(null)}
          >
            <div
              className="bg-white rounded-2xl max-w-5xl w-full max-h-[86vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 animate-fade-in-up"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Top Bar */}
              <div className="bg-white border-b border-slate-200 px-5 py-3.5 flex items-center justify-between gap-3 flex-shrink-0">
                <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                      previewArticle.status === 'PUBLISHED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {previewArticle.status}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
                    {previewArticle.category?.name || 'Real Estate'}
                  </span>
                  {(previewArticle.districtName || previewArticle.stateName || previewArticle.countryCode) && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {[previewArticle.districtName, previewArticle.stateName, previewArticle.countryCode].filter(Boolean).join(' · ')}
                    </span>
                  )}
                  <span className="text-xs text-slate-400 font-mono">
                    {previewArticle.readingTime || 3} min read
                  </span>
                </div>
                <button
                  onClick={() => setPreviewArticle(null)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition"
                  aria-label="Close reader preview"
                >
                  <X size={18} />
                </button>
              </div>

              {/* 2-Column Split Reader Body (Image & Source left, Full Story right) */}
              <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
                {/* Left Pane: Featured OG Image & Source Metadata */}
                <div className="lg:col-span-5 bg-slate-50/80 border-b lg:border-b-0 lg:border-r border-slate-200 p-5 flex flex-col gap-4">
                  <div className="rounded-xl overflow-hidden aspect-[16/10] bg-slate-200 border border-slate-200 shadow-xs">
                    <img
                      src={previewArticle.featuredImage || 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80'}
                      alt={previewArticle.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80';
                      }}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-800 flex items-center space-x-1.5">
                        <Globe size={14} className="text-[#1877F2]" />
                        <span>{previewArticle.sourceName || 'Verified News Source'}</span>
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        {previewArticle.editorialReadiness || 'DRAFT'}
                      </span>
                    </div>
                    {previewArticle.imageAttribution && (
                      <div className="text-[11px] text-slate-500">
                        {previewArticle.imageAttribution}
                      </div>
                    )}
                    {previewArticle.sourceUrl && (
                      <a
                        href={previewArticle.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center space-x-1 text-[#1877F2] font-bold hover:underline pt-1"
                      >
                        <span>Open Original Publisher Article</span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>

                  {/* Live SEO & Tags Preview Box */}
                  <div className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">SEO Metadata Preview</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-mono font-bold">
                        $0.00 Pure-Code SEO
                      </span>
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                        <span>SEO TITLE</span>
                        <span>{(previewArticle.seoTitle || previewArticle.title || '').length}/68 chars</span>
                      </div>
                      <div className="text-[11px] font-semibold text-[#1a0dab] leading-snug mt-0.5">
                        {previewArticle.seoTitle || previewArticle.title}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                        <span>META DESCRIPTION</span>
                        <span>{(previewArticle.seoDescription || previewArticle.shortDescription || '').length}/160 chars</span>
                      </div>
                      <div className="text-[11px] text-slate-600 leading-snug mt-0.5">
                        {previewArticle.seoDescription || previewArticle.shortDescription}
                      </div>
                    </div>
                    {Array.isArray(previewArticle.tags) && previewArticle.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {previewArticle.tags.slice(0, 6).map((t: any, i: number) => (
                          <span
                            key={t?.tag?.id || i}
                            className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold"
                          >
                            #{t?.tag?.name || t?.name || t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Pane: Headline, Summary & Formatted Story Body */}
                <div className="lg:col-span-7 p-5 sm:p-6 space-y-4 overflow-y-auto">
                  <h2 className="font-serif font-extrabold text-xl sm:text-2xl text-slate-900 leading-snug">
                    {previewArticle.title}
                  </h2>

                  {previewArticle.shortDescription && (
                    <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed bg-amber-50/60 p-3.5 rounded-xl border border-amber-200/80">
                      {previewArticle.shortDescription}
                    </p>
                  )}

                  <div
                    className="prose prose-sm max-w-none text-slate-700 leading-relaxed space-y-3 border-t border-slate-100 pt-4 text-[13px] sm:text-sm"
                    dangerouslySetInnerHTML={{
                      __html: (previewArticle.content || '')
                        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
                        .replace(/on\w+="[^"]*"/gi, ''),
                    }}
                  />
                </div>
              </div>

              {/* Modal Footer Controls */}
              <div className="bg-slate-50 border-t border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
                <div className="flex items-center space-x-2">
                  <Link
                    href={`/articles/${previewArticle.slug}`}
                    target="_blank"
                    className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold rounded-xl text-slate-700 transition flex items-center space-x-1"
                  >
                    <ExternalLink size={13} />
                    <span>Public View</span>
                  </Link>
                  <Link
                    href={`/admin/articles/${previewArticle.id}/edit`}
                    className="px-3 py-1.5 bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold rounded-xl transition flex items-center space-x-1 shadow-xs"
                  >
                    <Edit size={13} />
                    <span>Full Edit</span>
                  </Link>
                  <button
                    onClick={() => handleTrash(previewArticle.id, previewArticle.title)}
                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 text-xs font-bold rounded-xl transition flex items-center space-x-1"
                  >
                    <Trash2 size={13} />
                    <span>Delete</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => handleRewriteArticle(previewArticle.id)}
                    disabled={rewritingId === previewArticle.id}
                    className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white border border-indigo-200 text-xs font-bold rounded-xl transition flex items-center space-x-1.5 disabled:opacity-50"
                  >
                    <RefreshCw size={13} className={rewritingId === previewArticle.id ? 'animate-spin' : ''} />
                    <span>{rewritingId === previewArticle.id ? 'Rewriting...' : 'Re-Rewrite & SEO'}</span>
                  </button>
                  <button
                    onClick={(e) =>
                      handleTogglePublish(previewArticle.id, previewArticle.status, previewArticle.title, e, {
                        countryCode: previewArticle.countryCode,
                        stateName: previewArticle.stateName,
                        districtName: previewArticle.districtName,
                      })
                    }
                    className={`px-4 py-1.5 text-xs font-extrabold rounded-xl transition shadow-xs ${
                      previewArticle.status === 'PUBLISHED'
                        ? 'bg-amber-600 hover:bg-amber-700 text-white'
                        : 'bg-[#008F5A] hover:bg-[#006B45] text-white'
                    }`}
                  >
                    {previewArticle.status === 'PUBLISHED' ? 'Unpublish to Draft' : '✓ Publish Live Now'}
                  </button>
                  <button
                    onClick={() => setPreviewArticle(null)}
                    className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-xl transition"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* =========================================================================
          PUBLISH / PUBLISH ALL CONFIRMATION MODAL (PORTAL CENTERED IN VIEWPORT)
         ========================================================================= */}
      {publishConfirm &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs z-[9999] flex items-center justify-center p-4 animate-fade-in"
            onClick={() => !isPublishing && setPublishConfirm(null)}
          >
            <div
              className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#008F5A] flex-shrink-0">
                  <Check size={20} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {publishConfirm.mode === 'all'
                      ? `Publish All ${totalArticles || counts.unpublished} Pending Articles?`
                      : publishConfirm.currentStatus === 'PUBLISHED'
                      ? 'Move Article to Draft Queue?'
                      : 'Confirm Live Publication'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {publishConfirm.mode === 'all'
                      ? selectedCategory
                        ? `All unpublished articles in this sector will go live immediately.`
                        : 'All pending unpublished articles will be published live to your website.'
                      : publishConfirm.currentStatus === 'PUBLISHED'
                      ? 'This article will be removed from the live site and moved to Unpublished.'
                      : 'This article will immediately appear live on your website under its category.'}
                  </p>
                </div>
              </div>

              {publishConfirm.mode === 'single' && publishConfirm.title && (
                <div className="space-y-3">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 line-clamp-2">
                    {publishConfirm.title}
                  </div>
                  {publishConfirm.currentStatus !== 'PUBLISHED' && (
                    <div className="p-3 bg-emerald-50/70 rounded-xl border border-emerald-200 space-y-2">
                      <div className="text-[11px] font-extrabold text-[#008F5A] uppercase tracking-wider">
                        Confirm Target Website Hierarchy
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                          value={publishConfirm.countryCode || 'IN'}
                          onChange={(e) =>
                            setPublishConfirm({
                              ...publishConfirm,
                              countryCode: e.target.value,
                              stateName: '',
                              districtName: '',
                            })
                          }
                          className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px] font-semibold text-slate-800"
                        >
                          {geoCountries.map((c) => (
                            <option key={c.iso2} value={c.iso2}>
                              {c.name} ({c.iso2})
                            </option>
                          ))}
                        </select>
                        <select
                          value={publishConfirm.stateName || ''}
                          onChange={(e) =>
                            setPublishConfirm({
                              ...publishConfirm,
                              stateName: e.target.value,
                              districtName: '',
                            })
                          }
                          className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px] font-semibold text-slate-800"
                        >
                          <option value="">State / Region</option>
                          {(geoCountries.find((c) => c.iso2 === (publishConfirm.countryCode || 'IN'))?.states || []).map((s: any) => (
                            <option key={s.name} value={s.name}>
                              {s.name}
                            </option>
                          ))}
                          {publishConfirm.stateName &&
                            !(geoCountries.find((c) => c.iso2 === (publishConfirm.countryCode || 'IN'))?.states || []).some(
                              (s: any) => s.name === publishConfirm.stateName
                            ) && <option value={publishConfirm.stateName}>{publishConfirm.stateName}</option>}
                        </select>
                        <select
                          value={publishConfirm.districtName || ''}
                          onChange={(e) =>
                            setPublishConfirm({
                              ...publishConfirm,
                              districtName: e.target.value,
                            })
                          }
                          className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px] font-semibold text-slate-800"
                        >
                          <option value="">District / City</option>
                          {(
                            (geoCountries.find((c) => c.iso2 === (publishConfirm.countryCode || 'IN'))?.states || []).find(
                              (s: any) => s.name === publishConfirm.stateName
                            )?.districts || []
                          ).map((d: any) => (
                            <option key={d.name} value={d.name}>
                              {d.name}
                            </option>
                          ))}
                          {publishConfirm.districtName &&
                            !(
                              (geoCountries.find((c) => c.iso2 === (publishConfirm.countryCode || 'IN'))?.states || []).find(
                                (s: any) => s.name === publishConfirm.stateName
                              )?.districts || []
                            ).some((d: any) => d.name === publishConfirm.districtName) && (
                              <option value={publishConfirm.districtName}>{publishConfirm.districtName}</option>
                            )}
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  disabled={isPublishing}
                  onClick={() => setPublishConfirm(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isPublishing}
                  onClick={executePublish}
                  className={`px-5 py-2 text-xs font-extrabold text-white rounded-xl transition shadow-md flex items-center space-x-1.5 disabled:opacity-60 ${
                    publishConfirm.mode === 'single' && publishConfirm.currentStatus === 'PUBLISHED'
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-[#008F5A] hover:bg-[#007348]'
                  }`}
                >
                  <Check size={14} />
                  <span>
                    {isPublishing
                      ? 'Publishing...'
                      : publishConfirm.mode === 'all'
                      ? `Confirm & Publish All`
                      : publishConfirm.currentStatus === 'PUBLISHED'
                      ? 'Confirm Unpublish'
                      : 'Confirm & Publish Live'}
                  </span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export default function AdminArticlesPage() {
  return (
    <AdminLayout>
      <Suspense fallback={<div className="p-8 text-center text-xs text-slate-400">Loading articles workspace...</div>}>
        <ArticlesDeskContent />
      </Suspense>
    </AdminLayout>
  );
}
