import React from 'react';
import type { Metadata } from 'next';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import RealtyStocksTicker from '@/components/home/RealtyStocksTicker';
import BreakingNewsBanner from '@/components/home/BreakingNewsBanner';
import HeroSection from '@/components/home/HeroSection';
import CategoryRibbon from '@/components/home/CategoryRibbon';
import SectorSpotlight from '@/components/home/SectorSpotlight';
import LatestInsightsSection from '@/components/home/LatestInsightsSection';
import { getSiteUrl } from '@/lib/seo/site-url';

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: 'Nesture Journal | Pan-India & Global Real Estate News & Market Intelligence',
  description:
    'Live real estate news, RERA policy updates, NIFTY Realty benchmarks, and property intelligence across 36 Indian States/UTs, 802 districts, and 243 countries.',
  alternates: { canonical: `${siteUrl}/` },
  openGraph: {
    title: 'Nesture Journal | Real Estate News & Market Intelligence',
    description:
      'Live real estate news, infrastructure updates, and market intelligence across India and global property markets.',
    url: `${siteUrl}/`,
    siteName: 'Nesture Journal',
    locale: 'en_IN',
    type: 'website',
  },
};

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default function HomePage() {
  return (
    <>
      {/* 1. Header Navigation */}
      <Header />

      <main className="flex-1 pb-12 overflow-x-clip">
        {/* 2. Realty Stocks Ticker */}
        <RealtyStocksTicker />

        {/* 3. Breaking News Flash Banner */}
        <BreakingNewsBanner />

        {/* 4. Hero Section (Slider + 3 Stacked Cards) */}
        <HeroSection />

        {/* 5. Category Navigation Ribbon (8 Cards with Live Sector Counts) */}
        <CategoryRibbon />

        {/* 6. Sector Spotlight & Multi-Category Intelligence Hub */}
        <SectorSpotlight />

        {/* 7. Latest Insights & Market Intelligence Grid */}
        <LatestInsightsSection />
      </main>

      {/* 8. Footer */}
      <Footer />
    </>
  );
}
