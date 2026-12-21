'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Zap, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';

interface HeadlineItem {
  title: string;
  slug: string;
  category?: string;
  location?: string;
}

const DEFAULT_HEADLINES: HeadlineItem[] = [
  {
    title: 'UP RERA Cracks Down on Unregistered Housing Projects and Illegal Pre-Launch Bookings',
    slug: 'up-rera-cracks-down-on-unregistered-housing-projects',
    category: 'Legal',
    location: 'Uttar Pradesh',
  },
  {
    title: 'Affordable Housing Gains Momentum Across Tier-2 Cities',
    slug: 'affordable-housing-gains-momentum-across-tier-2-cities',
    category: 'Residential',
    location: 'Pan-India',
  },
  {
    title: 'REITs show strong quarterly growth across commercial office segments',
    slug: 'real-estate-investment-key-trends-and-opportunities',
    category: 'Finance',
    location: 'India',
  },
  {
    title: "India's commercial real estate demand rises in 2026",
    slug: 'indias-office-market-set-for-a-stronger-2026',
    category: 'Commercial',
    location: 'India',
  },
];

export default function BreakingNewsBanner() {
  const [headlines, setHeadlines] = useState<HeadlineItem[]>(DEFAULT_HEADLINES);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    fetch('/api/articles?breaking=true&status=PUBLISHED&limit=8', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.articles && data.articles.length > 0) {
          setHeadlines(
            data.articles.map((a: any) => ({
              title: a.title,
              slug: a.slug,
              category: a.category?.name,
              location: [a.districtName, a.stateName].filter(Boolean).join(', ') || (a.countryCode === 'IN' ? 'India' : a.countryCode || ''),
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (paused || headlines.length <= 1) return;
    // Keep the studio canvas still while editors measure and position sections.
    if (window.self !== window.top && (new URLSearchParams(location.search).get('customize') === '1' ||
      sessionStorage.getItem('nj_studio_preview') === '1')) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev === headlines.length - 1 ? 0 : prev + 1));
    }, 6000);
    return () => clearInterval(timer);
  }, [paused, headlines.length]);

  const prev = () => {
    setCurrentIndex((prev) => (prev === 0 ? headlines.length - 1 : prev - 1));
  };

  const next = () => {
    setCurrentIndex((prev) => (prev === headlines.length - 1 ? 0 : prev + 1));
  };

  const currentItem = headlines[currentIndex] || headlines[0];

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-2 overflow-hidden">
      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="flex items-center justify-between bg-softBg border border-editorialBorder rounded-xl p-1.5 sm:p-2 overflow-hidden gap-2 shadow-2xs"
      >
        {/* Left Badge & Rotating Headline */}
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1">
          <div className="bg-emerald-deep text-white px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-bold uppercase tracking-wider flex items-center space-x-1.5 flex-shrink-0 shadow-xs">
            <Zap size={12} className="fill-white flex-shrink-0" />
            <span className="whitespace-nowrap">BREAKING</span>
            <span className="hidden xs:inline whitespace-nowrap">NEWS</span>
          </div>

          {currentItem.category && (
            <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded bg-white border border-editorialBorder text-[10px] font-mono font-semibold text-emerald-brand flex-shrink-0">
              {currentItem.category}
            </span>
          )}

          {currentItem.location && (
            <span className="hidden lg:inline-flex items-center gap-1 text-[10px] font-mono text-editorialText-secondary flex-shrink-0">
              <MapPin size={10} className="text-emerald-brand" />
              <span>{currentItem.location}</span>
            </span>
          )}

          <span className="text-editorialBorder hidden md:inline flex-shrink-0">|</span>

          {/* Rotating Headline */}
          <div className="truncate text-[11px] sm:text-xs font-semibold text-editorialText-primary flex-1 min-w-0">
            <Link
              key={currentItem.slug}
              href={`/articles/${currentItem.slug}`}
              className="hover:text-emerald-brand transition truncate block animate-fade-in"
            >
              {currentItem.title}
            </Link>
          </div>
        </div>

        {/* Counter + Carousel Buttons */}
        <div className="flex items-center space-x-1.5 flex-shrink-0">
          <span className="hidden sm:inline text-[10px] font-mono text-editorialText-muted px-1.5">
            {currentIndex + 1}/{headlines.length}
          </span>
          <button
            type="button"
            onClick={prev}
            aria-label="Previous Headline"
            className="w-7 h-7 rounded-lg border border-editorialBorder bg-white hover:bg-emerald-light hover:text-emerald-deep flex items-center justify-center text-editorialText-secondary transition"
          >
            <ChevronLeft size={13} />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next Headline"
            className="w-7 h-7 rounded-lg border border-editorialBorder bg-white hover:bg-emerald-light hover:text-emerald-deep flex items-center justify-center text-editorialText-secondary transition"
          >
            <ChevronRight size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
