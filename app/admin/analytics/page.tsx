'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import AdminLayout from '@/components/admin/AdminLayout';
import {
  Activity,
  Eye,
  Users,
  BookOpen,
  TrendingUp,
  RefreshCw,
  Monitor,
  Smartphone,
  Tablet,
  Globe,
  Search,
  ExternalLink,
  Radio,
  Download,
  Clock,
  Layers,
  UserCheck,
  Compass,
  Trash2,
} from 'lucide-react';

type RangeKey = '24h' | '7d' | '30d' | '90d';
type AnalyticsTab = 'overview' | 'realtime' | 'acquisition' | 'content';

interface AnalyticsPayload {
  range?: RangeKey;
  realtime?: {
    activeLast5m: number;
    activeLast30m: number;
    pulseByMinute: Array<{ minute: string; views: number }>;
    recentPaths?: Array<{ path: string; eventType?: string; createdAt?: string }>;
    eventStream?: Array<{
      id: string;
      eventType: string;
      path: string;
      device: string;
      browser: string;
      createdAt: string;
    }>;
  };
  overview?: {
    pageViews: number;
    prevPageViews?: number;
    pageViewsDeltaPct?: number;
    sessions: number;
    prevSessions?: number;
    sessionsDeltaPct?: number;
    newUsers?: number;
    returningUsers?: number;
    articleReads: number;
    shares?: number;
    avgViewsPerSession: number;
    avgEngagementSec?: number;
    avgScrollPct?: number;
    bounceRate: number;
    engagementRate?: number;
  };
  trafficSeries?: Array<{
    label: string;
    pageViews: number;
    sessions: number;
  }>;
  topPages?: Array<{
    path: string;
    views: number;
    sharePct?: number;
    avgTimeSec?: number;
  }>;
  landingPages?: Array<{
    path: string;
    sessions: number;
    exits: number;
  }>;
  referrers?: Array<{
    channel: string;
    count?: number;
    pct?: number;
  }>;
  utmCampaigns?: Array<{
    campaign: string;
    count: number;
  }>;
  devices?: {
    desktop: number;
    mobile: number;
    tablet: number;
  };
  browsers?: Array<{
    name: string;
    count: number;
    sharePct?: number;
  }>;
  osBreakdown?: Array<{
    name: string;
    count: number;
    sharePct?: number;
  }>;
  visitorCountries?: Array<{
    name: string;
    count: number;
    sharePct?: number;
  }>;
  categoryPerformance?: Array<{
    name: string;
    slug: string;
    articleCount: number;
    views?: number;
    totalViews?: number;
    avgViews?: number;
  }>;
  topArticles?: Array<{
    id: string;
    title: string;
    slug: string;
    viewCount: number;
    category?: { name: string } | null;
  }>;
  recentSearches?: Array<{
    id: string;
    query: string;
    resultCount: number;
  }>;
}

function formatDuration(sec?: number): string {
  const s = Math.max(0, Math.round(sec || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem}s`;
}

function AnimatedCounter({
  value,
  suffix = '',
  decimals = 0,
}: {
  value: number;
  suffix?: string;
  decimals?: number;
}) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const target = Number.isFinite(value) ? value : 0;
    let frameId = 0;
    const start = performance.now();
    const duration = 650;
    const from = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(from + (target - from) * eased);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString('en-IN');

  return (
    <span>
      {formatted}
      {suffix}
    </span>
  );
}

function DeltaPill({ value }: { value?: number }) {
  if (typeof value !== 'number' || Number.isNaN(value)) return null;
  const positive = value >= 0;
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${
        positive
          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          : 'bg-rose-50 text-rose-700 border border-rose-200'
      }`}
    >
      {positive ? `+${value}%` : `${value}%`}
    </span>
  );
}

export default function AdminSiteAnalyticsPage() {
  const [range, setRange] = useState<RangeKey>('7d');
  const [tab, setTab] = useState<AnalyticsTab>('overview');
  const [liveAuto, setLiveAuto] = useState(false);
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [hoveredTrafficIdx, setHoveredTrafficIdx] = useState<number | null>(null);
  const [hoveredPulseIdx, setHoveredPulseIdx] = useState<number | null>(null);

  const loadAnalytics = useCallback(
    async (selectedRange = range) => {
      setLoading(true);
      try {
        const res = await fetch(`/api/analytics?range=${selectedRange}`, { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          setData(json);
        }
      } finally {
        setLoading(false);
      }
    },
    [range]
  );

  useEffect(() => {
    loadAnalytics(range);
  }, [range, loadAnalytics]);

  useEffect(() => {
    if (!liveAuto) return;
    const timer = setInterval(() => {
      loadAnalytics(range);
    }, 15000);
    return () => clearInterval(timer);
  }, [liveAuto, range, loadAnalytics]);

  const overview = data?.overview || {
    pageViews: 0,
    prevPageViews: 0,
    pageViewsDeltaPct: 0,
    sessions: 0,
    prevSessions: 0,
    sessionsDeltaPct: 0,
    newUsers: 0,
    returningUsers: 0,
    articleReads: 0,
    shares: 0,
    avgViewsPerSession: 0,
    avgEngagementSec: 0,
    avgScrollPct: 0,
    bounceRate: 0,
    engagementRate: 0,
  };

  const realtime = data?.realtime || {
    activeLast5m: 0,
    activeLast30m: 0,
    pulseByMinute: [],
    recentPaths: [],
    eventStream: [],
  };

  const trafficSeries = data?.trafficSeries || [];
  const topPages = data?.topPages || [];
  const landingPages = data?.landingPages || [];
  const referrers = data?.referrers || [];
  const utmCampaigns = data?.utmCampaigns || [];
  const devices = data?.devices || { desktop: 0, mobile: 0, tablet: 0 };
  const totalDevices = Math.max(1, devices.desktop + devices.mobile + devices.tablet);
  const devicePct = {
    desktop: Math.round((devices.desktop / totalDevices) * 100),
    mobile: Math.round((devices.mobile / totalDevices) * 100),
    tablet: Math.round((devices.tablet / totalDevices) * 100),
  };
  const browsers = data?.browsers || [];
  const osBreakdown = data?.osBreakdown || [];
  const visitorCountries = data?.visitorCountries || [];
  const categoryPerf = data?.categoryPerformance || [];
  const topArticles = data?.topArticles || [];
  const recentSearches = data?.recentSearches || [];

  const maxCatViews = Math.max(1, ...categoryPerf.map((c) => c.views ?? c.totalViews ?? 0));
  const maxPulse = Math.max(1, ...realtime.pulseByMinute.map((p) => p.views));
  const maxTraffic = Math.max(1, ...trafficSeries.map((t) => t.pageViews));

  const chartPoints = useMemo(() => {
    if (trafficSeries.length === 0) return { viewsPath: '', areaPath: '', sessionsPath: '', pts: [] as Array<{ x: number; yViews: number; ySess: number; label: string; pageViews: number; sessions: number }> };
    const w = 720;
    const h = 180;
    const padX = 12;
    const padY = 16;
    const usableW = w - padX * 2;
    const usableH = h - padY * 2;
    const stepX = trafficSeries.length > 1 ? usableW / (trafficSeries.length - 1) : 0;

    const pts = trafficSeries.map((pt, i) => {
      const x = padX + i * stepX;
      const yViews = padY + usableH - (pt.pageViews / maxTraffic) * usableH;
      const ySess = padY + usableH - (pt.sessions / maxTraffic) * usableH;
      return { x, yViews, ySess, label: pt.label, pageViews: pt.pageViews, sessions: pt.sessions };
    });

    const viewsPath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yViews.toFixed(1)}`).join(' ');
    const sessionsPath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.ySess.toFixed(1)}`).join(' ');
    const last = pts[pts.length - 1];
    const first = pts[0];
    const areaPath = `${viewsPath} L ${last.x.toFixed(1)} ${(h - padY).toFixed(1)} L ${first.x.toFixed(1)} ${(h - padY).toFixed(1)} Z`;

    return { viewsPath, areaPath, sessionsPath, pts };
  }, [trafficSeries, maxTraffic]);

  const handleResetAnalytics = async () => {
    setResetting(true);
    try {
      const res = await fetch('/api/analytics', { method: 'DELETE' });
      if (res.ok) {
        setConfirmReset(false);
        await loadAnalytics(range);
      }
    } finally {
      setResetting(false);
    }
  };

  const handleExportCsv = () => {
    const lines: string[] = [];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    lines.push(['Section', 'Metric / Label', 'Value', 'Extra'].map(esc).join(','));
    lines.push(['Overview', 'Range', range, ''].map(esc).join(','));
    lines.push(['Overview', 'Active Users (5m)', realtime.activeLast5m, ''].map(esc).join(','));
    lines.push(['Overview', 'Pageviews', overview.pageViews, `${overview.pageViewsDeltaPct ?? 0}%`].map(esc).join(','));
    lines.push(['Overview', 'Sessions', overview.sessions, `${overview.sessionsDeltaPct ?? 0}%`].map(esc).join(','));
    lines.push(['Overview', 'New Users', overview.newUsers ?? 0, ''].map(esc).join(','));
    lines.push(['Overview', 'Returning Users', overview.returningUsers ?? 0, ''].map(esc).join(','));
    lines.push(['Overview', 'Avg Engagement Time', formatDuration(overview.avgEngagementSec), `${overview.avgScrollPct ?? 0}% scroll`].map(esc).join(','));
    lines.push(['Overview', 'Engagement Rate', `${overview.engagementRate ?? 0}%`, `Bounce ${overview.bounceRate}%`].map(esc).join(','));

    for (const row of trafficSeries) {
      lines.push(['Traffic Series', row.label, row.pageViews, `${row.sessions} sessions`].map(esc).join(','));
    }
    for (const p of topPages) {
      lines.push(['Top Pages', p.path, p.views, `${p.sharePct ?? 0}%`].map(esc).join(','));
    }
    for (const r of referrers) {
      lines.push(['Traffic Channels', r.channel, r.count ?? 0, `${r.pct ?? 0}%`].map(esc).join(','));
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nesture-site-analytics-${range}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const newUsersCount = overview.newUsers ?? 0;
  const returningUsersCount = overview.returningUsers ?? 0;
  const totalUserSplit = Math.max(1, newUsersCount + returningUsersCount);
  const newUsersPct = Math.round((newUsersCount / totalUserSplit) * 100);

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Executive Header & Controls */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span>Active Users Now: {realtime.activeLast5m}</span>
              </span>
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1877F2] border border-blue-200">
                <span>First-Party GA4 Telemetry • Real Data Only</span>
              </span>
            </div>
            <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-slate-900 tracking-tight">
              Site Analytics
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Real-time visitors, acquisition channels, engagement time, landing pages, and reader behavior across Nesture Journal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Date Range Selector */}
            <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
              {([
                { key: '24h', label: '24H' },
                { key: '7d', label: '7D' },
                { key: '30d', label: '30D' },
                { key: '90d', label: '90D' },
              ] as const).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setRange(item.key)}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    range === item.key
                      ? 'bg-white text-[#1877F2] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setLiveAuto((prev) => !prev)}
              className={`inline-flex items-center space-x-1.5 px-3 py-2 text-xs font-bold rounded-xl border transition ${
                liveAuto
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Radio size={13} className={liveAuto ? 'animate-pulse' : ''} />
              <span>{liveAuto ? 'Live On' : 'Live'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center space-x-1.5 px-3 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition"
            >
              <Download size={13} />
              <span>Export CSV</span>
            </button>

            {confirmReset ? (
              <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2 py-1 rounded-xl">
                <button
                  type="button"
                  disabled={resetting}
                  onClick={handleResetAnalytics}
                  data-testid="confirm-reset-analytics-btn"
                  className="px-2.5 py-1 text-[11px] font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition disabled:opacity-50"
                >
                  {resetting ? 'Clearing...' : 'Confirm Clear'}
                </button>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-1 text-[11px] font-bold text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                data-testid="reset-analytics-btn"
                className="inline-flex items-center space-x-1.5 px-3 py-2 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition"
                title="Clear local test analytics before going live"
              >
                <Trash2 size={13} />
                <span>Reset Data</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => loadAnalytics(range)}
              disabled={loading}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#1877F2] hover:bg-[#166FE5] rounded-xl shadow-xs transition disabled:opacity-60"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Clean GA4 Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200/90 shadow-xs w-fit">
          {([
            { id: 'overview', label: 'Overview', icon: TrendingUp },
            { id: 'realtime', label: 'Real-Time Stream', icon: Activity },
            { id: 'acquisition', label: 'Acquisition & Tech', icon: Compass },
            { id: 'content', label: 'Content & Search', icon: BookOpen },
          ] as const).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                  tab === t.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon size={13} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* OVERVIEW TAB */}
        {tab === 'overview' && (
          <div className="space-y-6">
            {/* Real-Time Reader Pulse Bar */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="font-serif font-bold text-base text-slate-900 flex items-center space-x-2">
                    <Activity size={17} className="text-[#008F5A]" />
                    <span>Real-Time Reader Pulse (Last 30 Minutes)</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Live public pageviews recorded per minute
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                    Last 5 min: {realtime.activeLast5m}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-[#1877F2] font-bold border border-blue-200">
                    Last 30 min: {realtime.activeLast30m}
                  </span>
                </div>
              </div>

              <div className="relative grid grid-cols-30 gap-1 items-end h-16 pt-2">
                {hoveredPulseIdx !== null && realtime.pulseByMinute[hoveredPulseIdx] && (
                  <div className="absolute -top-6 right-0 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[10px] font-mono shadow-md pointer-events-none">
                    {realtime.pulseByMinute[hoveredPulseIdx].minute} •{' '}
                    <span className="text-emerald-300 font-bold">
                      {realtime.pulseByMinute[hoveredPulseIdx].views} views
                    </span>
                  </div>
                )}
                {realtime.pulseByMinute.map((b, idx) => {
                  const pct = b.views > 0 ? Math.max(14, Math.round((b.views / maxPulse) * 100)) : 8;
                  const isHover = hoveredPulseIdx === idx;
                  return (
                    <div
                      key={`${b.minute}-${idx}`}
                      onMouseEnter={() => setHoveredPulseIdx(idx)}
                      onMouseLeave={() => setHoveredPulseIdx(null)}
                      className="h-full flex items-end cursor-pointer"
                    >
                      <div
                        style={{ height: `${pct}%` }}
                        className={`w-full rounded-t transition-all duration-500 ease-out ${
                          b.views > 0
                            ? isHover
                              ? 'bg-emerald-400 scale-y-105'
                              : 'bg-[#008F5A]'
                            : isHover
                            ? 'bg-slate-300'
                            : 'bg-slate-100'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Core GA4 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <span>Pageviews</span>
                  <Eye size={15} className="text-[#1877F2]" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-serif font-extrabold text-2xl text-slate-900">
                    <AnimatedCounter value={overview.pageViews ?? 0} />
                  </span>
                  <DeltaPill value={overview.pageViewsDeltaPct} />
                </div>
                <p className="text-[11px] text-slate-400">Total views in range</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <span>Sessions</span>
                  <Users size={15} className="text-[#008F5A]" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-serif font-extrabold text-2xl text-slate-900">
                    <AnimatedCounter value={overview.sessions ?? 0} />
                  </span>
                  <DeltaPill value={overview.sessionsDeltaPct} />
                </div>
                <p className="text-[11px] text-slate-400">Unique reader visits</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <span>New vs Returning</span>
                  <UserCheck size={15} className="text-indigo-600" />
                </div>
                <div className="font-serif font-extrabold text-2xl text-slate-900">
                  <AnimatedCounter value={newUsersCount} />{' '}
                  <span className="text-sm font-sans text-slate-400">/ <AnimatedCounter value={returningUsersCount} /></span>
                </div>
                <p className="text-[11px] text-slate-400">{newUsersPct}% new readers</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <span>Avg. Time</span>
                  <Clock size={15} className="text-sky-600" />
                </div>
                <div className="font-serif font-extrabold text-2xl text-slate-900">
                  {formatDuration(overview.avgEngagementSec)}
                </div>
                <p className="text-[11px] text-slate-400">Avg scroll: {overview.avgScrollPct ?? 0}%</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <span>Engagement</span>
                  <TrendingUp size={15} className="text-[#008F5A]" />
                </div>
                <div className="font-serif font-extrabold text-2xl text-[#008F5A]">
                  <AnimatedCounter value={overview.engagementRate ?? 0} suffix="%" />
                </div>
                <p className="text-[11px] text-slate-400">Bounce rate: {overview.bounceRate}%</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <span>Article Reads</span>
                  <BookOpen size={15} className="text-amber-600" />
                </div>
                <div className="font-serif font-extrabold text-2xl text-slate-900">
                  <AnimatedCounter value={overview.articleReads ?? 0} />
                </div>
                <p className="text-[11px] text-slate-400">{overview.avgViewsPerSession} views / session</p>
              </div>
            </div>

            {/* Interactive Traffic Over Time Chart */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="font-serif font-bold text-base text-slate-900">Traffic Over Time</h2>
                  <p className="text-xs text-slate-500">Hover any point to inspect Pageviews vs Sessions</p>
                </div>
                <div className="flex items-center space-x-4 text-xs font-semibold">
                  <span className="inline-flex items-center space-x-1.5 text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#1877F2]" />
                    <span>Pageviews</span>
                  </span>
                  <span className="inline-flex items-center space-x-1.5 text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#008F5A]" />
                    <span>Sessions</span>
                  </span>
                </div>
              </div>

              {trafficSeries.length > 0 ? (
                <div className="relative space-y-2">
                  {hoveredTrafficIdx !== null && chartPoints.pts[hoveredTrafficIdx] && (
                    <div className="absolute top-0 right-2 z-10 px-3 py-1.5 rounded-xl bg-slate-900/95 text-white text-[11px] font-mono shadow-lg pointer-events-none flex items-center gap-3">
                      <span className="text-slate-300 font-bold">{chartPoints.pts[hoveredTrafficIdx].label}</span>
                      <span className="text-sky-300">Views: {chartPoints.pts[hoveredTrafficIdx].pageViews}</span>
                      <span className="text-emerald-300">Sessions: {chartPoints.pts[hoveredTrafficIdx].sessions}</span>
                    </div>
                  )}
                  <svg
                    viewBox="0 0 720 180"
                    className="w-full h-48 overflow-visible"
                    onMouseLeave={() => setHoveredTrafficIdx(null)}
                  >
                    <defs>
                      <linearGradient id="gaAreaGrad" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor="#1877F2" stopOpacity="0.24" />
                        <stop offset="100%" stopColor="#1877F2" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>
                    <line x1="12" y1="16" x2="708" y2="16" stroke="#E2E8F0" strokeDasharray="3 3" />
                    <line x1="12" y1="90" x2="708" y2="90" stroke="#E2E8F0" strokeDasharray="3 3" />
                    <line x1="12" y1="164" x2="708" y2="164" stroke="#E2E8F0" />
                    {chartPoints.areaPath && (
                      <path d={chartPoints.areaPath} fill="url(#gaAreaGrad)" className="transition-all duration-700" />
                    )}
                    {chartPoints.viewsPath && (
                      <path
                        d={chartPoints.viewsPath}
                        fill="none"
                        stroke="#1877F2"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        className="transition-all duration-700"
                      />
                    )}
                    {chartPoints.sessionsPath && (
                      <path
                        d={chartPoints.sessionsPath}
                        fill="none"
                        stroke="#008F5A"
                        strokeWidth="2"
                        strokeDasharray="5 3"
                        strokeLinecap="round"
                        className="transition-all duration-700"
                      />
                    )}
                    {hoveredTrafficIdx !== null && chartPoints.pts[hoveredTrafficIdx] && (
                      <g>
                        <line
                          x1={chartPoints.pts[hoveredTrafficIdx].x}
                          y1="16"
                          x2={chartPoints.pts[hoveredTrafficIdx].x}
                          y2="164"
                          stroke="#94A3B8"
                          strokeDasharray="3 3"
                        />
                        <circle
                          cx={chartPoints.pts[hoveredTrafficIdx].x}
                          cy={chartPoints.pts[hoveredTrafficIdx].yViews}
                          r="5"
                          fill="#1877F2"
                          stroke="#FFFFFF"
                          strokeWidth="2"
                        />
                        <circle
                          cx={chartPoints.pts[hoveredTrafficIdx].x}
                          cy={chartPoints.pts[hoveredTrafficIdx].ySess}
                          r="4.5"
                          fill="#008F5A"
                          stroke="#FFFFFF"
                          strokeWidth="2"
                        />
                      </g>
                    )}
                    {chartPoints.pts.map((p, idx) => (
                      <rect
                        key={`${p.label}-${idx}`}
                        x={Math.max(0, p.x - 18)}
                        y="0"
                        width="36"
                        height="180"
                        fill="transparent"
                        className="cursor-crosshair"
                        onMouseEnter={() => setHoveredTrafficIdx(idx)}
                      />
                    ))}
                  </svg>
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 px-1">
                    {trafficSeries
                      .filter((_, idx) => idx === 0 || idx === Math.floor(trafficSeries.length / 2) || idx === trafficSeries.length - 1)
                      .map((item, i) => (
                        <span key={`${item.label}-${i}`}>{item.label}</span>
                      ))}
                  </div>
                </div>
              ) : (
                <div className="h-44 rounded-xl bg-slate-50 flex items-center justify-center text-xs text-slate-400">
                  No traffic recorded for this period yet.
                </div>
              )}
            </div>

            {/* Top Pages + Landing & Exit Pages */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
                <h2 className="font-serif font-bold text-base text-slate-900">Top Pages</h2>
                <div className="space-y-3">
                  {topPages.length > 0 ? (
                    topPages.slice(0, 8).map((p) => (
                      <div key={p.path} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-semibold text-slate-800 truncate">{p.path}</span>
                          <span className="font-mono font-bold text-slate-700 flex-shrink-0">
                            {p.views.toLocaleString('en-IN')} ({p.sharePct ?? 0}%)
                            {(p.avgTimeSec ?? 0) > 0 ? ` • ${formatDuration(p.avgTimeSec)}` : ''}
                          </span>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div style={{ width: `${Math.max(4, p.sharePct ?? 0)}%` }} className="h-full bg-[#1877F2] rounded-full" />
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="py-6 text-center text-xs text-slate-400">No pageviews recorded yet.</div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
                <h2 className="font-serif font-bold text-base text-slate-900">Landing &amp; Exit Pages</h2>
                <div className="divide-y divide-slate-100">
                  {landingPages.length > 0 ? (
                    landingPages.map((lp) => (
                      <div key={lp.path} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-slate-800 truncate">{lp.path}</span>
                        <div className="flex items-center gap-2 flex-shrink-0 font-mono text-[11px]">
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">
                            {lp.sessions} entries
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                            {lp.exits} exits
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="py-6 text-center text-xs text-slate-400">No session paths recorded yet.</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* REAL-TIME STREAM TAB */}
        {tab === 'realtime' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif font-bold text-base text-slate-900 flex items-center space-x-2">
                  <Radio size={17} className="text-emerald-600 animate-pulse" />
                  <span>Live Event Stream (Last 30 Minutes)</span>
                </h2>
                <span className="text-xs font-mono font-bold text-emerald-700">
                  {realtime.activeLast30m} active visitors
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 pr-4">Event</th>
                      <th className="py-2.5 pr-4">Page Path</th>
                      <th className="py-2.5 pr-4">Device</th>
                      <th className="py-2.5 pr-4">Browser</th>
                      <th className="py-2.5 text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(realtime.eventStream || []).length > 0 ? (
                      (realtime.eventStream || []).map((ev) => (
                        <tr key={ev.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 pr-4">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                                ev.eventType === 'ARTICLE_VIEW'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : ev.eventType === 'ENGAGEMENT'
                                  ? 'bg-purple-50 text-purple-700'
                                  : 'bg-blue-50 text-[#1877F2]'
                              }`}
                            >
                              {ev.eventType}
                            </span>
                          </td>
                          <td className="py-2.5 pr-4 font-mono font-semibold text-slate-800">{ev.path}</td>
                          <td className="py-2.5 pr-4 capitalize text-slate-600">{ev.device}</td>
                          <td className="py-2.5 pr-4 text-slate-600">{ev.browser}</td>
                          <td className="py-2.5 text-right font-mono text-slate-500">
                            {new Date(ev.createdAt).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400">
                          No real-time events in the last 30 minutes yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ACQUISITION & TECH TAB */}
        {tab === 'acquisition' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
              <h2 className="font-serif font-bold text-base text-slate-900 flex items-center space-x-2">
                <Globe size={17} className="text-[#008F5A]" />
                <span>Traffic Channels</span>
              </h2>
              <div className="space-y-3">
                {referrers.length > 0 ? (
                  referrers.map((ref) => {
                    const countVal = ref.count ?? 0;
                    const pctVal = ref.pct ?? 0;
                    return (
                      <div key={ref.channel} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800">{ref.channel}</span>
                          <span className="font-mono font-bold text-slate-700">
                            {countVal.toLocaleString('en-IN')} ({pctVal}%)
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div style={{ width: `${Math.max(4, pctVal)}%` }} className="h-full bg-[#008F5A] rounded-full" />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="py-6 text-center text-xs text-slate-400">No channel data yet.</div>
                )}
              </div>

              {utmCampaigns.length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">UTM Campaigns</div>
                  {utmCampaigns.map((u) => (
                    <div key={u.campaign} className="flex items-center justify-between text-xs">
                      <span className="font-mono text-slate-700 truncate">{u.campaign}</span>
                      <span className="font-mono font-bold text-slate-900">{u.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
              <h2 className="font-serif font-bold text-base text-slate-900">Devices, Browsers &amp; OS</h2>
              <div className="space-y-3">
                {[
                  { label: 'Desktop', count: devices.desktop, pct: devicePct.desktop, icon: Monitor, bar: 'bg-[#1877F2]' },
                  { label: 'Mobile', count: devices.mobile, pct: devicePct.mobile, icon: Smartphone, bar: 'bg-[#008F5A]' },
                  { label: 'Tablet', count: devices.tablet, pct: devicePct.tablet, icon: Tablet, bar: 'bg-amber-500' },
                ].map((d) => {
                  const Icon = d.icon;
                  return (
                    <div key={d.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center space-x-1.5 font-semibold text-slate-800">
                          <Icon size={14} className="text-slate-500" />
                          <span>{d.label}</span>
                        </span>
                        <span className="font-mono font-bold text-slate-700">
                          {d.count} ({d.pct}%)
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div style={{ width: `${Math.max(3, d.pct)}%` }} className={`h-full ${d.bar} rounded-full`} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {browsers.length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Browsers</div>
                  {browsers.slice(0, 4).map((b) => (
                    <div key={b.name} className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 font-medium">{b.name}</span>
                      <span className="font-mono text-slate-600">{b.count} ({b.sharePct ?? 0}%)</span>
                    </div>
                  ))}
                </div>
              )}

              {osBreakdown.length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Operating Systems</div>
                  {osBreakdown.slice(0, 4).map((os) => (
                    <div key={os.name} className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 font-medium">{os.name}</span>
                      <span className="font-mono text-slate-600">{os.count} ({os.sharePct ?? 0}%)</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
              <h2 className="font-serif font-bold text-base text-slate-900">Reader Countries</h2>
              <div className="space-y-2.5">
                {visitorCountries.length > 0 ? (
                  visitorCountries.map((vc) => (
                    <div key={vc.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{vc.name}</span>
                        <span className="font-mono font-bold text-slate-700">
                          {vc.count.toLocaleString('en-IN')} ({vc.sharePct ?? 0}%)
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div style={{ width: `${Math.max(4, vc.sharePct ?? 0)}%` }} className="h-full bg-indigo-600 rounded-full" />
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-6 text-center text-xs text-slate-400">
                    Visitor geography appears automatically as readers browse your site.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* CONTENT & SEARCH TAB */}
        {tab === 'content' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
              <h2 className="font-serif font-bold text-base text-slate-900 flex items-center space-x-2">
                <Layers size={17} className="text-[#1877F2]" />
                <span>Category Traffic</span>
              </h2>
              <div className="space-y-3">
                {categoryPerf.length > 0 ? (
                  categoryPerf.slice(0, 8).map((c) => {
                    const viewsVal = c.views ?? c.totalViews ?? 0;
                    const barPct = Math.max(4, Math.round((viewsVal / maxCatViews) * 100));
                    return (
                      <div key={c.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800">{c.name}</span>
                          <span className="font-mono font-bold text-slate-700">
                            {viewsVal.toLocaleString('en-IN')} views
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            style={{ width: `${barPct}%` }}
                            className="h-full bg-gradient-to-r from-[#1877F2] to-sky-400 rounded-full"
                          />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="py-6 text-center text-xs text-slate-400">No category traffic yet.</div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
              <h2 className="font-serif font-bold text-base text-slate-900 flex items-center space-x-2">
                <Eye size={17} className="text-[#008F5A]" />
                <span>Top Performing Stories</span>
              </h2>
              <div className="divide-y divide-slate-100">
                {topArticles.length > 0 ? (
                  topArticles.map((art) => (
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
                      <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg flex-shrink-0">
                        {(art.viewCount ?? 0).toLocaleString('en-IN')} views
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="py-6 text-center text-xs text-slate-400">No story reads tracked yet.</div>
                )}
              </div>
            </div>

            <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
              <h2 className="font-serif font-bold text-base text-slate-900 flex items-center space-x-2">
                <Search size={17} className="text-[#1877F2]" />
                <span>Top Reader Searches</span>
              </h2>
              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {recentSearches.length > 0 ? (
                  recentSearches.map((s) => (
                    <div key={s.id} className="py-2.5 flex items-center justify-between text-xs gap-2">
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
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
