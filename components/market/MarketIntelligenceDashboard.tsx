'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import LiveRealtyChart from '@/components/market/LiveRealtyChart';
import type { LiveMarketOverview, MarketRange } from '@/lib/market/live-market';
import {
  Activity,
  ArrowRight,
  BarChart2,
  Building,
  Cpu,
  Globe,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';

interface MarketIntelligenceDashboardProps {
  initialData: LiveMarketOverview;
}

export default function MarketIntelligenceDashboard({ initialData }: MarketIntelligenceDashboardProps) {
  const [data, setData] = useState<LiveMarketOverview>(initialData);
  const [range, setRange] = useState<MarketRange>(initialData.range || '6mo');
  const [loading, setLoading] = useState(false);

  const loadRange = async (targetRange: MarketRange) => {
    setRange(targetRange);
    setLoading(true);
    try {
      const res = await fetch(`/api/market?range=${targetRange}`, { cache: 'no-store' });
      if (res.ok) {
        const next: LiveMarketOverview = await res.json();
        if (next?.index) setData(next);
      }
    } catch {
      // keep previous live payload
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const id = setInterval(() => {
      loadRange(range);
    }, 60_000);
    return () => clearInterval(id);
  }, [range]);

  const idx = data.index;
  const isUp = idx.periodChangePercent >= 0;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Live Status Banner */}
      <div className="p-3.5 sm:p-4 bg-emerald-50/80 border border-emerald-200/90 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-emerald-950 text-xs">
        <div className="flex items-start sm:items-center space-x-2.5">
          <span className="relative flex h-2.5 w-2.5 mt-1 sm:mt-0 flex-shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600"></span>
          </span>
          <span>
            <strong>LIVE NSE BENCHMARK &amp; DATABASE TELEMETRY.</strong> Tracking real-time{' '}
            <span className="font-mono font-semibold">NIFTY REALTY (^CNXREALTY)</span>, top 8 NSE real estate
            developers, and live Nesture coverage across {data.editorial.districtsCovered} Indian districts.
          </span>
        </div>

        <button
          type="button"
          onClick={() => loadRange(range)}
          disabled={loading}
          className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-white border border-emerald-200 rounded-lg font-mono text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100/60 transition self-start sm:self-auto flex-shrink-0"
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
          <span>{loading ? 'Refreshing...' : 'Refresh Live'}</span>
        </button>
      </div>

      {/* Top 3 Real-Time KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {data.kpis.map((kpi, i) => {
          const Icon = i === 0 ? Building : i === 1 ? BarChart2 : Globe;
          return (
            <div
              key={kpi.key}
              className="bg-white p-5 sm:p-6 rounded-2xl border border-editorialBorder shadow-sm flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-editorialText-secondary uppercase tracking-wider truncate">
                  {kpi.label}
                </div>
                <div
                  className={`text-2xl sm:text-3xl font-bold font-serif mt-1 truncate ${
                    kpi.isPositive ? 'text-emerald-brand' : 'text-red-600'
                  }`}
                >
                  {kpi.value}
                </div>
                <div className="text-xs text-gray-500 mt-1 truncate">{kpi.sublabel}</div>
              </div>
              <div className="p-3 bg-emerald-50 text-emerald-brand rounded-xl flex-shrink-0">
                <Icon size={24} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Interactive Index Chart */}
      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-editorialBorder shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-gray-100 pb-4">
          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <h2 className="font-serif font-bold text-lg sm:text-xl text-editorialText-primary truncate">
                {idx.name} ({idx.symbol})
              </h2>
              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-mono font-bold">
                {data.source === 'NSE_LIVE' ? 'LIVE' : 'CACHED'}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              {range.toUpperCase()} Period Range • Low {idx.periodLow.toLocaleString('en-IN')} – High{' '}
              {idx.periodHigh.toLocaleString('en-IN')} • Updated{' '}
              {new Date(data.fetchedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>

          <div
            className={`px-3 py-1.5 rounded-lg text-sm font-bold font-mono inline-flex items-center space-x-1.5 self-start sm:self-auto ${
              isUp ? 'bg-emerald-brand text-white' : 'bg-red-600 text-white'
            }`}
          >
            {isUp ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            <span>{idx.currentValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            <span className="text-xs font-normal opacity-95">
              ({isUp ? '+' : ''}
              {idx.periodChangePercent.toFixed(2)}% in {range.toUpperCase()})
            </span>
          </div>
        </div>

        <LiveRealtyChart
          dataPoints={idx.dataPoints}
          range={range}
          onRangeChange={loadRange}
          loading={loading}
        />
      </div>

      {/* Live NSE Listed Realty Stocks Grid */}
      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-editorialBorder shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="font-serif font-bold text-lg text-editorialText-primary">
              Live NSE Real Estate Equities
            </h3>
            <p className="text-xs text-gray-500">
              Real-time developer stock pricing powering index sector benchmarks.
            </p>
          </div>
          <Link
            href="/realty-stocks"
            className="text-xs font-semibold text-emerald-brand hover:underline inline-flex items-center space-x-1"
          >
            <span>Open Full Equities Table</span>
            <ArrowRight size={12} />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {data.stocks.map((stk) => {
            const stkUp = stk.percentChange >= 0;
            return (
              <div
                key={stk.symbol}
                className="p-3.5 rounded-xl bg-softBg border border-editorialBorder flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-mono font-bold text-xs text-editorialText-primary truncate">
                    {stk.shortLabel}
                  </div>
                  <div className="text-[11px] text-gray-500 truncate">{stk.name}</div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="font-mono font-bold text-xs text-editorialText-primary">
                    ₹{stk.currentValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div
                    className={`font-mono font-bold text-[11px] ${
                      stkUp ? 'text-emerald-brand' : 'text-red-600'
                    }`}
                  >
                    {stkUp ? '▲ +' : '▼ '}
                    {Math.abs(stk.percentChange).toFixed(2)}%
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Editorial Coverage & AI Engine Status Banner */}
      <div className="bg-gradient-to-r from-navy-950 to-navy-900 text-white p-6 sm:p-8 rounded-2xl shadow-lg border border-navy-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 text-emerald-light text-xs font-semibold uppercase tracking-wider">
            <Cpu size={16} />
            <span>Nesture Live Editorial Engine</span>
          </div>
          <h3 className="font-serif font-bold text-xl sm:text-2xl text-white">
            Pan-India &amp; Global Property Coverage
          </h3>
          <p className="text-xs sm:text-sm text-gray-300 max-w-xl leading-relaxed">
            Currently indexing {data.editorial.statesCovered} Indian States &amp; UTs,{' '}
            {data.editorial.districtsCovered} districts, and {data.editorial.countriesTotal} countries with{' '}
            {data.editorial.publishedCount} published reports and {data.editorial.draftCount} editorial drafts.
          </p>
        </div>
        <Link
          href="/articles"
          className="px-5 py-2.5 bg-emerald-brand hover:bg-emerald-dark text-white rounded-xl text-sm font-semibold transition flex items-center space-x-2 whitespace-nowrap flex-shrink-0"
        >
          <Activity size={16} />
          <span>Explore All Reports</span>
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
