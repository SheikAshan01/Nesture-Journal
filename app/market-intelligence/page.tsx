import React from 'react';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import RealtyStocksTicker from '@/components/home/RealtyStocksTicker';
import MarketIntelligenceDashboard from '@/components/market/MarketIntelligenceDashboard';
import { getLiveMarketOverview } from '@/lib/market/live-market';
import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Live Real Estate Market Intelligence & NSE Realty Index | Nesture Journal',
  description:
    'Live NSE NIFTY REALTY benchmark charts, listed property developer equities, and real-time Nesture district & global editorial coverage.',
  alternates: { canonical: '/market-intelligence' },
};

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function MarketIntelligencePage() {
  const overview = await getLiveMarketOverview('6mo');

  return (
    <>
      <Header />
      <RealtyStocksTicker />

      <main className="flex-1 max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 w-full space-y-6 sm:space-y-8">
        {/* Breadcrumb */}
        <nav className="flex items-center space-x-2 text-xs text-gray-500">
          <Link href="/" className="hover:text-emerald-brand">
            Home
          </Link>
          <span>/</span>
          <span className="text-editorialText-primary font-medium">Market Intelligence</span>
        </nav>

        {/* Title */}
        <div className="border-b border-editorialBorder pb-5 sm:pb-6">
          <div className="flex items-center space-x-3 mb-2">
            <div className="w-1.5 h-6 bg-emerald-brand rounded-full"></div>
            <h1 className="font-serif font-bold text-2xl sm:text-3xl text-editorialText-primary tracking-tight">
              Real Estate Market Intelligence
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-editorialText-secondary max-w-2xl">
            Live NSE NIFTY Realty benchmark trends, listed developer performance, and pan-India district coverage analytics.
          </p>
        </div>

        <MarketIntelligenceDashboard initialData={overview} />
      </main>

      <Footer />
    </>
  );
}
