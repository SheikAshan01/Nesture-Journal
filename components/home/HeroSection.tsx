'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useTheme } from '@/components/common/ThemeProvider';
import { getCategoryBadgeStyle } from '@/lib/theme';
import { OVERSEAS_GEO_HIERARCHY } from '@/lib/geo/overseas-hierarchy';
import CustomizerSectionHandles, { broadcastCustomizerResize } from '@/components/common/CustomizerSectionHandles';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Calendar,
  MapPin,
  ShieldCheck,
  Pause,
  Play,
} from 'lucide-react';

interface HeroStory {
  title: string;
  slug: string;
  category: string;
  categoryTag: string;
  date: string;
  description: string;
  image: string;
  highlightBadge?: string;
  sourceName: string;
  readingTime: number;
  locationLabel: string;
}

interface HeroSideCard {
  title: string;
  slug: string;
  category: string;
  date: string;
  image: string;
  badge: string;
  badgeColor: string;
  sourceName: string;
  readingTime: number;
  locationLabel: string;
}

function resolveCountryLabel(countryCode?: string | null): string {
  const cc = (countryCode || 'IN').toUpperCase();
  if (cc === 'IN') return 'India';
  if (cc === 'GL') return 'Global';
  if (OVERSEAS_GEO_HIERARCHY[cc]?.name) return OVERSEAS_GEO_HIERARCHY[cc].name;
  try {
    const dn = new Intl.DisplayNames(['en'], { type: 'region' });
    return dn.of(cc) || cc;
  } catch {
    return cc;
  }
}

function formatLocationBadge(
  countryCode?: string | null,
  stateName?: string | null,
  districtName?: string | null
): string {
  const country = resolveCountryLabel(countryCode);
  const parts: string[] = [];
  if (districtName && districtName.trim()) {
    parts.push(districtName.trim());
  }
  if (stateName && stateName.trim() && stateName.trim().toLowerCase() !== (districtName || '').trim().toLowerCase()) {
    parts.push(stateName.trim());
  }
  if (parts.length > 0) {
    return `${parts.join(', ')} • ${country}`;
  }
  return country;
}

const DEFAULT_SLIDES: HeroStory[] = [
  {
    title: 'The Future of Real Estate, Clearly Told',
    slug: 'the-future-of-real-estate-clearly-told',
    category: 'Development',
    categoryTag: 'Real Estate Development',
    date: 'Nov 24, 2026',
    description:
      'In-depth news, market trends, policy updates and expert insights from India and around the world — all in one place.',
    image:
      'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1400&q=80',
    highlightBadge: 'FLAGSHIP EDITORIAL',
    sourceName: 'Nesture Editorial',
    readingTime: 5,
    locationLabel: 'Pan-India • India',
  },
  {
    title: 'Bengaluru Tech Corridor Office Absorption Crosses 18 Million Sq Ft Led by Global Capability Centers',
    slug: 'bengaluru-gcc-office-absorption-crosses-18-million-sq-ft',
    category: 'Commercial',
    categoryTag: 'Commercial Leasing',
    date: 'Nov 24, 2026',
    description:
      'Global Capability Centers in BFSI and technology sectors drove over 65 percent of prime Grade-A office leases along Outer Ring Road and Whitefield.',
    image:
      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1400&q=80',
    highlightBadge: 'MARKET RECORD',
    sourceName: 'Nesture Research',
    readingTime: 6,
    locationLabel: 'Bengaluru Urban, Karnataka • India',
  },
  {
    title: 'Noida International Airport at Jewar Triggers 40% Surge in Surrounding Land Parcel Inquiries',
    slug: 'noida-international-airport-jewar-triggers-land-surge',
    category: 'Development',
    categoryTag: 'Urban Infrastructure',
    date: 'Nov 24, 2026',
    description:
      'Phase-1 trial landings at Jewar Airport have accelerated institutional land transactions and township master-plans along the Yamuna Expressway.',
    image:
      'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1400&q=80',
    highlightBadge: 'INFRASTRUCTURE SURGE',
    sourceName: 'Nesture Infrastructure Desk',
    readingTime: 4,
    locationLabel: 'Gautam Buddha Nagar, Uttar Pradesh • India',
  },
];

const DEFAULT_RIGHT_CARDS: HeroSideCard[] = [
  {
    title: 'Affordable Housing Gains Momentum Across Tier-2 Cities',
    slug: 'affordable-housing-gains-momentum-across-tier-2-cities',
    category: 'Residential',
    date: 'Nov 24, 2026',
    image:
      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=400&q=80',
    badge: 'HOT TOPIC',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    sourceName: 'Nesture Housing',
    readingTime: 4,
    locationLabel: 'Jaipur, Rajasthan • India',
  },
  {
    title: "Office Space Demand Remains Strong in India's Major Markets",
    slug: 'office-space-demand-remains-strong-in-indias-major-markets',
    category: 'Commercial',
    date: 'Nov 24, 2026',
    image:
      'https://images.unsplash.com/photo-1577495508048-b635879837f1?auto=format&fit=crop&w=400&q=80',
    badge: 'EXCLUSIVE',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    sourceName: 'Nesture Commercial',
    readingTime: 5,
    locationLabel: 'Mumbai Suburban, Maharashtra • India',
  },
  {
    title: "Global Investors Eye India's Real Estate Growth Story",
    slug: 'global-investors-eye-indias-real-estate-growth-story',
    category: 'International',
    date: 'Nov 23, 2026',
    image:
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=400&q=80',
    badge: 'GLOBAL CAPITAL',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    sourceName: 'Nesture Global',
    readingTime: 6,
    locationLabel: 'Global Capital • India',
  },
];

export default function HeroSection() {
  const { theme } = useTheme();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [slides, setSlides] = useState<HeroStory[]>(DEFAULT_SLIDES);
  const [cards, setCards] = useState<HeroSideCard[]>(DEFAULT_RIGHT_CARDS);
  const [isPaused, setIsPaused] = useState(false);
  const [manualPaused, setManualPaused] = useState(false);
  const dragBaseRef = useRef({ heroHeight: 460, heroWidthPct: 66, sideHeight: 85, thumbWidth: 96 });

  useEffect(() => {
    fetch('/api/articles?status=PUBLISHED&limit=24', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.articles && data.articles.length >= 4) {
          const futureStory = data.articles.find((a: any) =>
            a.title.includes('Future of Real Estate')
          );
          const otherFeatured = data.articles.filter(
            (a: any) => a.id !== futureStory?.id && a.isFeatured
          );
          const nonFeatured = data.articles.filter(
            (a: any) => a.id !== futureStory?.id && !a.isFeatured
          );

          const mapToHero = (art: any, highlightBadge: string): HeroStory => ({
            title: art.title,
            slug: art.slug,
            category: art.category?.name || 'Development',
            categoryTag: `Real Estate ${art.category?.name || 'Development'}`,
            date: new Date(art.publicationDate || Date.now()).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            }),
            description: art.shortDescription,
            image: art.featuredImage || DEFAULT_SLIDES[0].image,
            highlightBadge,
            sourceName: art.sourceName || 'Nesture Editorial',
            readingTime: art.readingTime || 5,
            locationLabel: formatLocationBadge(art.countryCode, art.stateName, art.districtName),
          });

          const heroList: HeroStory[] = [];
          if (futureStory) {
            heroList.push(mapToHero(futureStory, 'FLAGSHIP EDITORIAL'));
          }

          const featuredPool = [...otherFeatured, ...nonFeatured];
          const slideBadges = ['MARKET RECORD', 'INFRASTRUCTURE SURGE', 'FEATURED BRIEF'];
          const maxExtra = futureStory ? 2 : 3;
          featuredPool.slice(0, maxExtra).forEach((art: any, i: number) => {
            heroList.push(mapToHero(art, slideBadges[i] || 'FEATURED BRIEF'));
          });

          if (heroList.length > 0) {
            setSlides(heroList);
          }

          const usedSlugs = new Set(heroList.map((s) => s.slug));
          const availableForSide = data.articles.filter((a: any) => !usedSlugs.has(a.slug));
          const badges = [
            { text: 'HOT TOPIC', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
            { text: 'EXCLUSIVE', color: 'bg-blue-50 text-blue-700 border-blue-200' },
            { text: 'GLOBAL CAPITAL', color: 'bg-amber-50 text-amber-700 border-amber-200' },
          ];

          const sideCards: HeroSideCard[] = availableForSide.slice(0, 3).map((a: any, idx: number) => ({
            title: a.title,
            slug: a.slug,
            category: a.category?.name || 'Residential',
            date: new Date(a.publicationDate || Date.now()).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            }),
            image: a.featuredImage || DEFAULT_RIGHT_CARDS[idx % 3].image,
            badge: badges[idx]?.text || 'TRENDING',
            badgeColor: badges[idx]?.color || 'bg-gray-100 text-gray-700 border-gray-200',
            sourceName: a.sourceName || 'Nesture Desk',
            readingTime: a.readingTime || 4,
            locationLabel: formatLocationBadge(a.countryCode, a.stateName, a.districtName),
          }));

          if (sideCards.length > 0) {
            setCards(sideCards);
          }
        }
      })
      .catch(() => {});
  }, []);

  // Smooth Auto-sliding Animation every 5.5s
  useEffect(() => {
    if (isPaused || manualPaused || slides.length <= 1) return;
    // Keep the studio canvas still while editors measure and position sections.
    if (window.self !== window.top && (new URLSearchParams(location.search).get('customize') === '1' ||
      sessionStorage.getItem('nj_studio_preview') === '1')) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [isPaused, manualPaused, slides.length]);

  const activeSlide = slides[currentSlide] || DEFAULT_SLIDES[0];

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentSlide((prev) => (prev === 0 ? slides.length - 1 : prev - 1));
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  };

  if (theme?.sections && theme.sections.hero === false) {
    return null;
  }

  const customWidthPct = (theme as any)?.heroWidthPct as number | undefined;
  const isFullWidth = customWidthPct !== undefined ? customWidthPct >= 92 : theme?.heroWidth === 'full';
  const effectiveWidthPct = customWidthPct ?? (isFullWidth ? 100 : 66);
  const bannerMinHeight = theme?.heroHeight || '460px';
  const bannerHeightNum = parseInt(bannerMinHeight, 10) || 460;
  const sideCardHeightNum = parseInt(theme?.sideCardHeight || '85px', 10) || 85;
  const sideThumbWidthNum = parseInt(theme?.sideCardThumbnailWidth || '96px', 10) || 96;

  return (
    <section className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-3">
      <div className="flex flex-col lg:flex-row lg:flex-wrap gap-4 lg:gap-5 items-stretch">
        {/* Left Hero Big Banner Card - Freeform Width & Height */}
        <div
          style={{
            minHeight: bannerMinHeight,
            borderRadius: theme?.borderRadius || '14px',
            flexBasis: isFullWidth ? '100%' : `calc(${effectiveWidthPct}% - 10px)`,
            maxWidth: '100%',
          }}
          className="w-full lg:w-auto flex-shrink-0 relative"
        >
          <CustomizerSectionHandles
            badgeText={`Banner: ${bannerHeightNum}px × ${effectiveWidthPct}%`}
            bottomLabel={`Drag with mouse to resize (${bannerHeightNum}px)`}
            sideLabel={`${effectiveWidthPct}%`}
            onDragStart={() => {
              dragBaseRef.current.heroHeight = bannerHeightNum;
              dragBaseRef.current.heroWidthPct = effectiveWidthPct;
            }}
            onVerticalDrag={(deltaY) => {
              const nextH = Math.max(180, Math.min(900, dragBaseRef.current.heroHeight + deltaY));
              broadcastCustomizerResize({ heroHeight: `${nextH}px` });
            }}
            onHorizontalDrag={(deltaX) => {
              const deltaPct = Math.round(deltaX / 8);
              const nextPct = Math.max(40, Math.min(100, dragBaseRef.current.heroWidthPct + deltaPct));
              broadcastCustomizerResize({
                heroWidthPct: nextPct,
                heroWidth: nextPct >= 92 ? 'full' : 'split',
              } as any);
            }}
            onHorizontalClick={() => {
              const nextPct = isFullWidth ? 66 : 100;
              broadcastCustomizerResize({
                heroWidthPct: nextPct,
                heroWidth: nextPct >= 92 ? 'full' : 'split',
              } as any);
            }}
          />
          <div
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            style={{ minHeight: bannerMinHeight, borderRadius: theme?.borderRadius || '14px' }}
            className="w-full h-full bg-navy-900 rounded-2xl overflow-hidden relative shadow-xl flex flex-col justify-end group border border-navy-800/80"
          >
            {/* Background image with cross-fade animation and deep gradient */}
            <div className="absolute inset-0 z-0 overflow-hidden bg-navy-950">
              <img
                key={activeSlide.image}
                src={activeSlide.image}
                alt={activeSlide.title}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src =
                    'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1400&q=80';
                }}
                className="w-full h-full object-cover object-center animate-fade-in transition-transform duration-700 group-hover:scale-105"
              />
              {/* Editorial contrast overlay: keep image vivid on left/top while preserving text readability on right/bottom */}
              <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/45 to-transparent md:bg-gradient-to-r md:from-transparent md:via-navy-950/50 md:to-navy-950/90" />
            </div>

            {/* Top Floating Highlight Badge & Verified Source */}
            <div className="absolute top-3.5 left-3.5 right-24 sm:top-4 sm:left-4 z-20 flex flex-wrap items-center gap-1.5 sm:gap-2">
              <div className="inline-flex items-center space-x-1.5 px-2.5 sm:px-3 py-1 bg-emerald-brand text-white rounded-full text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-wider shadow-md">
                <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
                <span>{activeSlide.highlightBadge || 'EXCLUSIVE REPORT'}</span>
              </div>

              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] text-emerald-200 font-medium bg-navy-950/70 backdrop-blur-xs border border-white/15 px-2.5 py-0.5 rounded-full max-w-[170px] truncate">
                <ShieldCheck size={11} className="text-emerald-400 shrink-0" />
                <span className="truncate">{activeSlide.sourceName}</span>
              </span>

              <span className="hidden md:inline-block text-[10px] text-gray-300 font-mono bg-black/45 backdrop-blur-xs px-2.5 py-0.5 rounded-full border border-white/10">
                {currentSlide + 1} / {slides.length}
              </span>
            </div>

            {/* Prev/Next + Play/Pause Controls */}
            <div className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 z-20 flex items-center space-x-1.5">
              {slides.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setManualPaused((p) => !p);
                  }}
                  aria-label={manualPaused ? 'Resume slideshow' : 'Pause slideshow'}
                  title={manualPaused ? 'Resume slideshow' : 'Pause slideshow'}
                  className="hidden sm:flex p-1.5 bg-black/45 hover:bg-emerald-brand text-white rounded-full backdrop-blur-xs border border-white/20 transition-all duration-200 btn-press"
                >
                  {manualPaused ? <Play size={13} /> : <Pause size={13} />}
                </button>
              )}
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous Slide"
                className="p-1.5 sm:p-2 bg-black/45 hover:bg-emerald-brand text-white rounded-full backdrop-blur-xs border border-white/20 transition-all duration-200 btn-press"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next Slide"
                className="p-1.5 sm:p-2 bg-black/45 hover:bg-emerald-brand text-white rounded-full backdrop-blur-xs border border-white/20 transition-all duration-200 btn-press"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {/* Hero Content Area */}
            <div className="relative z-10 p-4 sm:p-7 md:p-9 lg:p-11 md:max-w-2xl md:ml-auto flex flex-col justify-between h-full pt-16 sm:pt-16">
              <div className="space-y-3 sm:space-y-3.5 animate-fade-in" key={activeSlide.slug}>
                {/* Category + Location Metadata Pills */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 sm:px-3 py-1 bg-emerald-brand/25 border border-emerald-brand/60 text-emerald-light rounded-full text-[10px] sm:text-xs font-semibold tracking-wide">
                    {activeSlide.categoryTag}
                  </span>

                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-white/10 border border-white/15 text-gray-100 rounded-full text-[10px] sm:text-[11px] font-medium backdrop-blur-xs max-w-full truncate">
                    <MapPin size={11} className="text-amber-300 shrink-0" />
                    <span className="truncate">{activeSlide.locationLabel}</span>
                  </span>
                </div>

                {/* Title */}
                <h1 className="font-serif font-bold text-xl sm:text-3xl lg:text-[34px] text-white tracking-tight leading-tight line-clamp-3 sm:line-clamp-none">
                  <Link href={`/articles/${activeSlide.slug}`} className="hover:text-emerald-light transition">
                    {activeSlide.title}
                  </Link>
                </h1>

                {/* Subtle Editorial Summary */}
                <p className="text-gray-200/90 text-xs sm:text-sm leading-relaxed font-sans font-normal line-clamp-2 sm:line-clamp-3 border-l-2 border-emerald-brand/70 pl-3">
                  {activeSlide.description}
                </p>

                {/* Metadata Strip (Date + Read Time) & Action Button */}
                <div className="pt-1.5 flex flex-wrap items-center gap-3 sm:gap-4">
                  <Link
                    href={`/articles/${activeSlide.slug}`}
                    className="inline-flex items-center space-x-2 px-4 py-2 sm:px-5 sm:py-2.5 bg-emerald-brand hover:bg-emerald-hover text-white rounded-full text-xs sm:text-sm font-semibold shadow-md transition-all duration-200 group/btn btn-press"
                  >
                    <span>Read Full Story</span>
                    <ArrowRight size={14} className="group-hover/btn:translate-x-1 transition duration-200" />
                  </Link>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-300 font-mono">
                    <span className="inline-flex items-center gap-1">
                      <Calendar size={12} className="text-emerald-400 shrink-0" />
                      <span>{activeSlide.date}</span>
                    </span>
                    <span className="text-white/25">•</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock size={12} className="text-emerald-400 shrink-0" />
                      <span>{activeSlide.readingTime} min read</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Slider Dots & Mini Deck Selector */}
              <div className="flex items-center justify-between gap-4 pt-5 sm:pt-6">
                <div className="flex items-center space-x-2">
                  {slides.map((s, idx) => (
                    <button
                      key={s.slug || idx}
                      type="button"
                      onClick={() => setCurrentSlide(idx)}
                      aria-label={`Go to slide ${idx + 1}: ${s.title}`}
                      className={`h-2 rounded-full transition-all duration-300 ${
                        currentSlide === idx
                          ? 'bg-emerald-brand w-7 sm:w-9 shadow-xs'
                          : 'bg-white/30 hover:bg-white/55 w-2'
                      }`}
                    />
                  ))}
                </div>

                <span className="text-[10px] font-mono text-gray-400 hidden sm:inline">
                  {manualPaused || isPaused ? 'PAUSED' : 'AUTO-BRIEFING'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Stacked Stories (flexes alongside banner or wraps below when >= 92%) */}
        <div
          id="hero-side-stories"
          className={`relative rounded-2xl ${
            isFullWidth
              ? 'w-full grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4'
              : 'w-full lg:flex-1 lg:min-w-[280px] flex flex-col justify-between gap-3 sm:gap-3.5'
          }`}
        >
          <CustomizerSectionHandles
            badgeText={`Side Cards: ${sideCardHeightNum}px × ${sideThumbWidthNum}px`}
            bottomLabel={`Resize Card Height (${sideCardHeightNum}px)`}
            sideLabel={`Thumb ${sideThumbWidthNum}px`}
            onDragStart={() => {
              dragBaseRef.current.sideHeight = sideCardHeightNum;
              dragBaseRef.current.thumbWidth = sideThumbWidthNum;
            }}
            onVerticalDrag={(deltaY) => {
              const nextH = Math.max(50, Math.min(260, dragBaseRef.current.sideHeight + Math.round(deltaY / 2)));
              broadcastCustomizerResize({ sideCardHeight: `${nextH}px` });
            }}
            onHorizontalDrag={(deltaX) => {
              const nextW = Math.max(48, Math.min(220, dragBaseRef.current.thumbWidth + Math.round(deltaX / 2)));
              broadcastCustomizerResize({ sideCardThumbnailWidth: `${nextW}px` });
            }}
          />
          {cards.map((card, idx) => (
            <Link
              key={card.slug || idx}
              href={`/articles/${card.slug}`}
              style={{
                minHeight: theme?.sideCardHeight || '85px',
                borderRadius: theme?.borderRadius || '14px',
              }}
              className="group bg-white border border-editorialBorder hover:border-emerald-brand hover:ring-2 hover:ring-emerald-500/20 p-2.5 sm:p-3.5 shadow-sm hover:shadow-md transition-all duration-300 flex items-stretch gap-3 min-w-0 card-hover-modern"
            >
              {/* Thumbnail */}
              <div
                style={{ width: `${sideThumbWidthNum}px` }}
                className="min-h-[84px] sm:min-h-[96px] rounded-lg overflow-hidden flex-shrink-0 bg-softBg relative"
              >
                <img
                  src={card.image}
                  alt={card.title}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src =
                      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=400&q=80';
                  }}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute bottom-1.5 left-1.5 bg-navy-950/80 backdrop-blur-xs text-white text-[8px] font-mono font-bold px-1.5 py-0.5 rounded">
                  0{idx + 1}
                </div>
              </div>

              {/* Details & Highlight Badge */}
              <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5 space-y-1.5">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        style={getCategoryBadgeStyle(card.badge, theme?.categoryColors)}
                        className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border whitespace-nowrap"
                      >
                        {card.badge}
                      </span>
                      <span className="text-[10px] font-semibold text-emerald-brand truncate">
                        {card.category}
                      </span>
                    </div>
                    <ArrowUpRight
                      size={15}
                      className="text-emerald-brand flex-shrink-0 opacity-75 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition"
                    />
                  </div>

                  <h3 className="font-serif font-bold text-xs sm:text-sm text-editorialText-primary group-hover:text-emerald-brand transition line-clamp-2 leading-snug">
                    {card.title}
                  </h3>
                </div>

                {/* Rich Micro-Metadata Footer: Location + Source + Read Time + Date */}
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-editorialText-secondary font-mono pt-1 border-t border-editorialBorder/60 min-w-0">
                  <span className="inline-flex items-center gap-1 min-w-0 max-w-full truncate text-editorialText-primary font-medium">
                    <MapPin size={10} className="text-emerald-brand shrink-0" />
                    <span className="truncate">{card.locationLabel}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <ShieldCheck size={10} className="text-emerald-brand shrink-0" />
                    <span className="truncate max-w-[90px]">{card.sourceName}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <Clock size={10} className="text-gray-400 shrink-0" />
                    <span>{card.readingTime}m</span>
                  </span>
                  <span className="text-gray-400 shrink-0 hidden xs:inline">{card.date}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
