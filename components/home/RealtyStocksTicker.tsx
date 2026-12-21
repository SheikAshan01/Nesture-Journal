'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { TrendingUp, ArrowRight } from 'lucide-react';
import { useTheme } from '@/components/common/ThemeProvider';

interface StockQuote {
  symbol: string;
  shortLabel?: string;
  name: string;
  currentValue: number;
  change: number;
  percentChange: number;
}

export default function RealtyStocksTicker() {
  const { theme } = useTheme();
  const [stamp,setStamp]=useState('Fetching market quotes…');
  const [stocks, setStocks] = useState<StockQuote[]>([]);

  useEffect(() => {
    const loadStocks = () => {
      fetch('/api/market', { cache: 'no-store' })
        .then((res) => res.json())
        .then((data) => {
          if (data?.stocks?.length) {
            setStamp((data.source==='CACHE_FALLBACK'?'Cached · ':'Updated ')+new Date(data.fetchedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST');
            const mapped = data.stocks.map((s: any) => ({
              symbol: s.shortLabel || s.symbol || s.name.split(' ')[0],
              name: s.name,
              currentValue: s.currentValue,
              change: s.change,
              percentChange: s.percentChange,
            }));
            setStocks(mapped);
          } else {setStocks([]);setStamp('Quotes unavailable');}
        })
        .catch(() => {setStocks([]);setStamp('Quotes unavailable');});
    };

    loadStocks();
    const timer = setInterval(loadStocks, 60_000);
    return () => clearInterval(timer);
  }, []);

  const marqueeStocks = stocks.length ? [...stocks, ...stocks] : [];

  const hiddenPages = theme?.hiddenPages || [];
  const showRealtyStocks = !hiddenPages.includes('/realty-stocks');

  if (theme?.sections && theme.sections.ticker === false) {
    return null;
  }

  return (
    <div className="bg-softBg border-b border-editorialBorder py-2 px-3 sm:px-6 lg:px-8 text-xs relative overflow-hidden select-none">
      <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-2 sm:gap-3 relative min-w-0">
        {/* Pinned Left Label */}
        <div className="z-10 bg-softBg pr-2 sm:pr-3 flex items-center space-x-2 flex-shrink-0">
          <div className="flex items-center space-x-1.5 text-editorialText-primary font-bold text-[11px] sm:text-xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <TrendingUp size={14} className="text-emerald-brand flex-shrink-0" />
            <span className="whitespace-nowrap tracking-tight font-serif text-[12px] sm:text-[13px]">
              Realty Stocks<span className="hidden xl:block text-[9px] font-sans font-normal">{stamp}</span>
            </span>
            <span className="text-editorialBorder font-normal ml-1 hidden xs:inline">|</span>
          </div>
        </div>

        {/* Center Marquee Infinite Moving Ribbon */}
        <div className="flex-1 overflow-hidden relative min-w-0">
          {marqueeStocks.length === 0 ? (
            <div className="flex items-center space-x-6 py-1 text-editorialText-muted font-mono text-[11px]">
              <span className="truncate">{stamp}</span>
            </div>
          ) : (
            <div className="animate-ticker-marquee flex items-center space-x-4 sm:space-x-6 py-0.5">
              {marqueeStocks.map((stk, idx) => {
                const isPositive = stk.percentChange >= 0;
                const inner = (
                  <>
                    <span className="font-bold text-editorialText-primary group-hover:text-emerald-brand transition">
                      {stk.symbol}
                    </span>
                    <span className="font-mono text-editorialText-secondary font-medium tabular-nums">
                      ₹{stk.currentValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span
                      className={`inline-flex items-center text-[10px] sm:text-[11px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                        isPositive ? 'text-emerald-brand bg-emerald-50' : 'text-red-600 bg-red-50'
                      }`}
                    >
                      {isPositive ? '▲ +' : '▼ '}
                      {Math.abs(stk.percentChange).toFixed(2)}%
                    </span>
                    <span className="text-editorialBorder ml-1 font-normal">|</span>
                  </>
                );
                if (!showRealtyStocks) {
                  return (
                    <div
                      key={`${stk.symbol}-${idx}`}
                      title={`${stk.name} (₹${stk.currentValue.toFixed(2)})`}
                      className="flex items-center space-x-1.5 font-sans whitespace-nowrap text-[11px] sm:text-xs px-2 py-1 rounded-lg border border-transparent"
                    >
                      {inner}
                    </div>
                  );
                }
                return (
                  <Link
                    key={`${stk.symbol}-${idx}`}
                    href="/realty-stocks"
                    title={`${stk.name} (₹${stk.currentValue.toFixed(2)})`}
                    className="flex items-center space-x-1.5 font-sans whitespace-nowrap text-[11px] sm:text-xs hover:bg-white px-2 py-1 rounded-lg border border-transparent hover:border-editorialBorder transition-all duration-200 cursor-pointer group"
                  >
                    {inner}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Pinned Right CTA */}
        <div className="z-10 bg-softBg pl-2 sm:pl-3 flex items-center space-x-2 flex-shrink-0">
          <span className="hidden lg:inline-flex items-center space-x-1 text-[9px] text-emerald-700 font-mono uppercase bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>NSE/BSE LIVE</span>
          </span>
          {showRealtyStocks && (
            <Link
              href="/realty-stocks"
              className="inline-flex items-center space-x-1 px-2.5 sm:px-3 py-1 rounded-full border border-emerald-brand/40 text-emerald-brand hover:bg-emerald-brand hover:text-white transition-all duration-200 text-[11px] sm:text-xs font-semibold whitespace-nowrap shadow-xs btn-press"
            >
              <span className="hidden xs:inline">View Market</span>
              <span className="xs:hidden">Market</span>
              <ArrowRight size={12} className="flex-shrink-0" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
