import React from 'react';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import RealtyStocksTicker from '@/components/home/RealtyStocksTicker';
import { getLiveMarketOverview } from '@/lib/market/live-market';
import Link from 'next/link';
import { TrendingUp, TrendingDown } from 'lucide-react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Live NSE Realty Stocks & Real Estate Equities | Nesture Journal',
  description:
    'Live NSE quotes for India listed real estate developers, NIFTY Realty Index constituents, and intraday movements.',
  alternates: { canonical: '/realty-stocks' },
};

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function RealtyStocksPage() {
  const overview = await getLiveMarketOverview('1mo');
  const stocks = [...overview.stocks].sort((a, b) => b.currentValue - a.currentValue);
  if (!stocks.length || !overview.index.dataPoints.length) return <><Header/><main className="p-10 mx-auto"><h1>Realty Equities & Listed Developers</h1><p>Market quotes temporarily unavailable. Please check again later.</p></main><Footer/></>;
  const idxUp = overview.index.percentChange >= 0;

  return (
    <>
      <Header />
      <RealtyStocksTicker />

      <main className="flex-1 max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 w-full space-y-6">
        <nav className="flex items-center space-x-2 text-xs text-gray-500">
          <Link href="/" className="hover:text-emerald-brand">
            Home
          </Link>
          <span>/</span>
          <span className="text-editorialText-primary font-medium">Realty Stocks</span>
        </nav>

        {/* Live Exchange Status Bar */}
        <div className="p-3.5 sm:p-4 bg-emerald-50/80 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-emerald-950 text-xs font-medium">
          <div className="flex items-center space-x-2.5">
            <span className="relative flex h-2.5 w-2.5 flex-shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600"></span>
            </span>
            <span>
              <strong>{overview.source==='CACHE_FALLBACK'?'Saved quotes':'NSE quotes · may be delayed'}</strong> · Last update{' '}
              {new Date(overview.fetchedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}) + ' IST'}.
            </span>
          </div>
          <div className="flex items-center space-x-2 font-mono font-bold">
            <span>{overview.index.name}:</span>
            <span>{overview.index.currentValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            <span className={idxUp ? 'text-emerald-700' : 'text-red-600'}>
              ({idxUp ? '+' : ''}
              {overview.index.percentChange.toFixed(2)}%)
            </span>
          </div>
        </div>

        <div className="border-b border-editorialBorder pb-5 sm:pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center space-x-3 mb-2">
              <div className="w-1.5 h-6 bg-emerald-brand rounded-full"></div>
              <h1 className="font-serif font-bold text-2xl sm:text-3xl text-editorialText-primary tracking-tight">
                Realty Equities &amp; Listed Developers
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-editorialText-secondary">
              Latest available NSE prices, intraday range, and daily movement across top Indian real estate developers.
            </p>
          </div>
          <Link
            href="/market-intelligence"
            className="text-xs font-semibold text-emerald-brand hover:underline inline-flex items-center space-x-1"
          >
            <TrendingUp size={14} />
            <span>View NIFTY Realty Chart →</span>
          </Link>
        </div>

        {/* Mobile Cards (< 640px) */}
        <div className="grid grid-cols-1 gap-3 sm:hidden">
          {stocks.map((stk) => {
            const isPositive = stk.percentChange >= 0;
            return (
              <div
                key={stk.symbol}
                className="bg-white rounded-xl border border-editorialBorder p-4 shadow-xs flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center space-x-2">
                    <span className="font-mono font-bold text-sm text-editorialText-primary">{stk.symbol}</span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-emerald-50 text-emerald-700">
                      {stk.exchange}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500 truncate mt-0.5">{stk.name}</div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="font-mono font-bold text-sm text-editorialText-primary">
                    ₹{stk.currentValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className={`font-mono text-xs font-bold ${isPositive ? 'text-emerald-brand' : 'text-red-600'}`}>
                    {isPositive ? '▲ +' : '▼ '}
                    {Math.abs(stk.percentChange).toFixed(2)}%
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Responsive Desktop & Tablet Table (>= 640px) */}
        <div className="hidden sm:block bg-white rounded-2xl border border-editorialBorder shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#FAFBFB] border-b border-editorialBorder text-xs text-editorialText-secondary uppercase">
                <tr>
                  <th className="py-3.5 px-4 lg:px-6 font-semibold">Symbol</th>
                  <th className="py-3.5 px-4 lg:px-6 font-semibold">Developer Name</th>
                  <th className="py-3.5 px-4 lg:px-6 font-semibold text-right">Price (INR)</th>
                  <th className="py-3.5 px-4 lg:px-6 font-semibold text-right hidden md:table-cell">Prev Close</th>
                  <th className="py-3.5 px-4 lg:px-6 font-semibold text-right">Day Change</th>
                  <th className="py-3.5 px-4 lg:px-6 font-semibold text-right">Movement (%)</th>
                  <th className="py-3.5 px-4 lg:px-6 font-semibold text-center">Feed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-editorialBorder">
                {stocks.map((stk) => {
                  const isPositive = stk.percentChange >= 0;
                  return (
                    <tr key={stk.symbol} className="hover:bg-softBg transition">
                      <td className="py-4 px-4 lg:px-6 font-mono font-bold text-editorialText-primary">
                        {stk.symbol}
                      </td>
                      <td className="py-4 px-4 lg:px-6 font-semibold text-editorialText-primary">
                        {stk.name}
                      </td>
                      <td className="py-4 px-4 lg:px-6 text-right font-mono font-bold text-editorialText-primary">
                        ₹{stk.currentValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-4 px-4 lg:px-6 text-right font-mono text-gray-500 hidden md:table-cell">
                        ₹{stk.previousClose.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td
                        className={`py-4 px-4 lg:px-6 text-right font-mono text-xs font-semibold ${
                          isPositive ? 'text-emerald-brand' : 'text-red-500'
                        }`}
                      >
                        {isPositive ? '+' : ''}
                        {stk.change.toFixed(2)}
                      </td>
                      <td
                        className={`py-4 px-4 lg:px-6 text-right font-mono font-bold ${
                          isPositive ? 'text-emerald-brand' : 'text-red-500'
                        }`}
                      >
                        <span className="inline-flex items-center space-x-1">
                          {isPositive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                          <span>
                            {isPositive ? '+' : ''}
                            {stk.percentChange.toFixed(2)}%
                          </span>
                        </span>
                      </td>
                      <td className="py-4 px-4 lg:px-6 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {stk.exchange}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
