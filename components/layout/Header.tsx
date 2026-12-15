'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/components/common/ThemeProvider';
import {
  Search,
  ChevronDown,
  Menu,
  X,
  ArrowRight,
  Globe,
  TrendingUp,
  Flame,
  BarChart2,
} from 'lucide-react';

interface CategoryItem {
  name: string;
  slug: string;
  subcategories?: { name: string; slug: string }[];
}

const NAV_CATEGORIES: CategoryItem[] = [
  {
    name: 'Residential',
    slug: 'residential',
    subcategories: [
      { name: 'Affordable Housing', slug: 'affordable-housing' },
      { name: 'Luxury Living', slug: 'luxury-living' },
      { name: 'Rental Markets', slug: 'rental-markets' },
      { name: 'Townships', slug: 'townships' },
    ],
  },
  {
    name: 'Commercial',
    slug: 'commercial',
    subcategories: [
      { name: 'Office Spaces', slug: 'office-spaces' },
      { name: 'Retail Parks', slug: 'retail-parks' },
      { name: 'Warehousing & Logistics', slug: 'warehousing-logistics' },
      { name: 'Co-working', slug: 'co-working' },
    ],
  },
  {
    name: 'International',
    slug: 'international',
    subcategories: [
      { name: 'Dubai & Gulf', slug: 'dubai-gulf' },
      { name: 'UK & Europe', slug: 'uk-europe' },
      { name: 'US Realty', slug: 'us-realty' },
      { name: 'Cross-Border Capital', slug: 'cross-border-capital' },
    ],
  },
  {
    name: 'Finance',
    slug: 'finance',
    subcategories: [
      { name: 'REITs', slug: 'reits' },
      { name: 'Home Loans & Rates', slug: 'home-loans-rates' },
      { name: 'Private Equity', slug: 'private-equity' },
      { name: 'Distressed Assets', slug: 'distressed-assets' },
    ],
  },
  {
    name: 'Legal',
    slug: 'legal',
    subcategories: [
      { name: 'RERA Compliance', slug: 'rera-compliance' },
      { name: 'Land Titles', slug: 'land-titles' },
      { name: 'Taxation & GST', slug: 'taxation-gst' },
      { name: 'Dispute Resolution', slug: 'dispute-resolution' },
    ],
  },
  {
    name: 'Realty Tech',
    slug: 'realty-tech',
    subcategories: [
      { name: 'Smart Cities', slug: 'smart-cities' },
      { name: 'Construction Tech', slug: 'construction-tech' },
      { name: 'Property Portals', slug: 'property-portals' },
      { name: 'Virtual Reality', slug: 'virtual-reality' },
    ],
  },
  {
    name: 'Development',
    slug: 'development',
    subcategories: [
      { name: 'Metro Corridors', slug: 'metro-corridors' },
      { name: 'Urban Redevelopment', slug: 'urban-redevelopment' },
      { name: 'Green Buildings', slug: 'green-buildings' },
      { name: 'Expressways', slug: 'expressways' },
    ],
  },
  {
    name: 'General',
    slug: 'general',
    subcategories: [
      { name: 'Macro Economy', slug: 'macro-economy' },
      { name: 'Policy Briefs', slug: 'policy-briefs' },
      { name: 'Market Sentiment', slug: 'market-sentiment' },
      { name: 'Interviews', slug: 'interviews' },
    ],
  },
];

export default function Header() {
  const router = useRouter();
  const { theme } = useTheme();
  const hiddenPages = theme.hiddenPages || [];
  const isPageVisible = (p: string) => !hiddenPages.includes(p);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [editionDate, setEditionDate] = useState('');
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setEditionDate(
      new Date().toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    );
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setActiveDropdown(null);
        setMobileMenuOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchOpen(false);
    setMobileMenuOpen(false);
    router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  return (
    <header
      data-nj-section="site-header"
      data-nj-section-label="Site Header"
      style={{
        backgroundColor: 'var(--primary-navy, #071B2B)',
        borderColor: 'var(--navy-border, #183B54)',
      }}
      className="bg-navy-900 text-white border-b sticky top-0 z-50 shadow-md transition-colors duration-200"
    >
      {/* Top Editorial Utility Bar (Desktop & Tablet) */}
      <div
        style={{
          backgroundColor: 'var(--navy-deep, #040e17)',
          borderColor: 'var(--navy-border, #183B54)',
        }}
        className="hidden sm:block bg-navy-950 border-b transition-colors duration-200"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-7 flex items-center justify-between text-[10px] font-mono text-gray-200">
          <div className="flex items-center space-x-3 min-w-0">
            <span className="inline-flex items-center space-x-1.5 text-white font-semibold">
              <span
                style={{ backgroundColor: 'var(--emerald-brand, #008F5A)' }}
                className="w-1.5 h-1.5 rounded-full animate-pulse"
              />
              <span>PAN-INDIA &amp; GLOBAL REALTY DESK</span>
            </span>
            {editionDate && (
              <>
                <span className="text-white/25">|</span>
                <span className="text-gray-300 truncate">{editionDate}</span>
              </>
            )}
          </div>

          <div className="flex items-center space-x-4 flex-shrink-0">
            {isPageVisible('/market-intelligence') && (
              <Link href="/market-intelligence" className="text-gray-200 hover:text-white transition inline-flex items-center gap-1">
                <BarChart2 size={10} style={{ color: 'var(--emerald-brand, #008F5A)' }} />
                <span>Market Intelligence</span>
              </Link>
            )}
            {isPageVisible('/realty-stocks') && (
              <Link href="/realty-stocks" className="text-gray-200 hover:text-white transition inline-flex items-center gap-1">
                <TrendingUp size={10} style={{ color: 'var(--emerald-brand, #008F5A)' }} />
                <span>Realty Stocks</span>
              </Link>
            )}
            {isPageVisible('/trending') && (
              <Link href="/trending" className="text-gray-200 hover:text-white transition inline-flex items-center gap-1">
                <Flame size={10} className="text-amber-400" />
                <span>Trending</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-[74px] gap-2">
          {/* Logo */}
          <Link href="/" className="flex items-center space-x-2 sm:space-x-3 group min-w-0 flex-shrink">
            <div className="w-9 h-9 sm:w-11 sm:h-11 flex-shrink-0 flex items-center justify-center bg-white/95 rounded-xl p-1 shadow-xs">
              <img
                src="/images/nesture-official-logo.png"
                alt="Nesture Journal"
                className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
              />
            </div>

            <div className="flex flex-col min-w-0">
              <div className="flex items-baseline space-x-1 sm:space-x-1.5 truncate">
                <span className="font-serif font-extrabold text-lg sm:text-2xl tracking-tight text-white">
                  NESTURE
                </span>
                <span className="font-serif font-extrabold text-lg sm:text-2xl tracking-tight text-emerald-brand">
                  JOURNAL
                </span>
              </div>
              <div className="text-[7px] xs:text-[8px] sm:text-[9px] font-sans tracking-[0.14em] sm:tracking-[0.22em] text-gray-200 uppercase font-medium truncate">
                REAL ESTATE &nbsp;|&nbsp; NEWS &nbsp;|&nbsp; INSIGHTS &nbsp;|&nbsp; MARKETS
              </div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          {isPageVisible('/category/residential') && (
          <nav className="hidden xl:flex items-center space-x-1 lg:space-x-2" aria-label="Main Categories">
            {NAV_CATEGORIES.map((cat) => (
              <div
                key={cat.slug}
                className="relative"
                onMouseEnter={() => setActiveDropdown(cat.slug)}
                onMouseLeave={() => setActiveDropdown(null)}
              >
                <Link
                  href={`/category/${cat.slug}`}
                  className={`px-2 py-2 text-[13px] font-medium flex items-center space-x-1 transition rounded-lg ${
                    activeDropdown === cat.slug
                      ? 'text-white bg-white/15'
                      : 'text-gray-100 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span>{cat.name}</span>
                  <ChevronDown
                    size={13}
                    className={`text-gray-300 mt-0.5 transition-transform duration-200 ${
                      activeDropdown === cat.slug ? 'rotate-180 text-white' : ''
                    }`}
                  />
                </Link>

                {/* Subcategory Dropdown Menu */}
                {activeDropdown === cat.slug && cat.subcategories && (
                  <div className="absolute left-0 top-full pt-1.5 w-56 z-50">
                    <div
                      style={{
                        backgroundColor: 'var(--navy-deep, #040e17)',
                        borderColor: 'var(--navy-border, #183B54)',
                      }}
                      className="bg-navy-950 border rounded-xl shadow-2xl p-2 divide-y divide-white/10"
                    >
                      <div className="pb-1.5 px-2">
                        <Link
                          href={`/category/${cat.slug}`}
                          className="text-xs font-semibold text-emerald-brand hover:underline block"
                        >
                          All in {cat.name} &rarr;
                        </Link>
                      </div>
                      <div className="pt-1.5 space-y-0.5">
                        {cat.subcategories.map((sub) => (
                          <Link
                            key={sub.slug}
                            href={`/category/${cat.slug}/${sub.slug}`}
                            className="block px-2.5 py-1.5 text-xs text-gray-200 hover:text-white hover:bg-white/10 rounded-lg transition"
                          >
                            {sub.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </nav>
          )}

          {/* Right Header: Regions Shortcut, Search & Mobile Menu Button */}
          <div className="flex items-center space-x-1.5 sm:space-x-3 flex-shrink-0">
            {isPageVisible('/articles') && (
              <Link
                href="/articles"
                style={{
                  backgroundColor: 'var(--secondary-navy, #102B3D)',
                  borderColor: 'var(--navy-border, #183B54)',
                }}
                className="hidden sm:inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg hover:bg-emerald-brand text-xs font-semibold text-white transition border shadow-xs"
                title="Browse by Country, State & District"
              >
                <Globe size={13} className="text-emerald-300" />
                <span>Locations</span>
              </Link>
            )}
            <div
              style={{ backgroundColor: 'var(--navy-border, #183B54)' }}
              className="hidden xl:block h-6 w-px"
            />

            {/* Search Trigger */}
            {isPageVisible('/search') && (
            <div className="relative" ref={searchContainerRef}>
              <button
                type="button"
                onClick={() => setSearchOpen(!searchOpen)}
                aria-label="Search Nesture Journal"
                aria-expanded={searchOpen}
                className="p-2 text-gray-200 hover:text-white hover:bg-white/10 rounded-full transition"
              >
                <Search size={18} />
              </button>

              {/* Responsive Search Popover */}
              {searchOpen && (
                <div
                  style={{
                    backgroundColor: 'var(--navy-deep, #040e17)',
                    borderColor: 'var(--navy-border, #183B54)',
                  }}
                  className="bg-navy-950 border absolute right-0 top-full mt-2 w-[calc(100vw-1.5rem)] max-w-sm sm:w-80 rounded-xl shadow-2xl p-3 z-50"
                >
                  <form onSubmit={handleSearchSubmit} className="flex items-center space-x-2">
                    <input
                      type="text"
                      autoFocus
                      placeholder="Search news, stocks, RERA, cities..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      style={{
                        backgroundColor: 'var(--primary-navy, #071B2B)',
                        borderColor: 'var(--navy-border, #183B54)',
                      }}
                      className="w-full min-w-0 px-3 py-2 border rounded-lg text-xs text-white placeholder-gray-300 focus:outline-none focus:border-emerald-brand"
                    />
                    <button
                      type="submit"
                      aria-label="Submit search"
                      className="p-2 bg-emerald-brand hover:bg-emerald-hover text-white rounded-lg transition flex-shrink-0"
                    >
                      <Search size={15} />
                    </button>
                  </form>
                </div>
              )}
            </div>
            )}

            {/* Mobile Menu Toggle Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle Navigation"
              aria-expanded={mobileMenuOpen}
              className="xl:hidden w-10 h-10 flex items-center justify-center text-gray-200 hover:text-white hover:bg-white/10 rounded-lg transition"
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div
          style={{
            backgroundColor: 'var(--navy-deep, #040e17)',
            borderColor: 'var(--navy-border, #183B54)',
          }}
          className="xl:hidden bg-navy-950 border-b px-4 pt-3 pb-6 space-y-4 max-h-[85vh] overflow-y-auto"
        >
          {isPageVisible('/search') && (
          <form onSubmit={handleSearchSubmit} className="flex items-center space-x-2 pb-3 border-b border-white/10">
            <input
              type="text"
              placeholder="Search news, stocks, policy..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                backgroundColor: 'var(--primary-navy, #071B2B)',
                borderColor: 'var(--navy-border, #183B54)',
              }}
              className="w-full min-w-0 px-3.5 py-2.5 border rounded-lg text-xs text-white placeholder-gray-300 focus:outline-none focus:border-emerald-brand"
            />
            <button
              type="submit"
              className="px-4 py-2.5 bg-emerald-brand hover:bg-emerald-hover text-white rounded-lg text-xs font-semibold flex-shrink-0"
            >
              Search
            </button>
          </form>
          )}

          {isPageVisible('/category/residential') && (
          <div>
            <div className="text-[10px] font-semibold text-gray-300 uppercase tracking-wider mb-2">
              Editorial Sections
            </div>
            <div className="grid grid-cols-2 gap-2">
              {NAV_CATEGORIES.map((cat) => (
                <Link
                  key={cat.slug}
                  href={`/category/${cat.slug}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2.5 text-xs font-medium text-gray-100 hover:text-white hover:bg-white/10 rounded-lg transition flex items-center justify-between"
                >
                  <span className="truncate">{cat.name}</span>
                  <ArrowRight size={12} className="text-gray-400 flex-shrink-0" />
                </Link>
              ))}
            </div>
          </div>
          )}

          <div className="pt-3 border-t border-white/10 flex flex-wrap gap-x-4 gap-y-2 text-xs text-gray-300 font-medium">
            {isPageVisible('/market-intelligence') && (
              <Link href="/market-intelligence" onClick={() => setMobileMenuOpen(false)} className="hover:text-white">
                Market Intelligence
              </Link>
            )}
            {isPageVisible('/realty-stocks') && (
              <Link href="/realty-stocks" onClick={() => setMobileMenuOpen(false)} className="hover:text-white">
                Realty Stocks
              </Link>
            )}
            {isPageVisible('/trending') && (
              <Link href="/trending" onClick={() => setMobileMenuOpen(false)} className="hover:text-white">
                Trending
              </Link>
            )}
            {isPageVisible('/articles') && (
              <Link href="/articles" onClick={() => setMobileMenuOpen(false)} className="hover:text-white">
                Locations (States &amp; Overseas)
              </Link>
            )}
            <Link href="/admin/login" onClick={() => setMobileMenuOpen(false)} className="text-emerald-brand hover:underline">
              Staff Portal
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
