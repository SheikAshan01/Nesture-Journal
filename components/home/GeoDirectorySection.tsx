'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Globe, MapPin, ChevronRight, Search, ArrowRight, Clock, Layers } from 'lucide-react';
import { getCategoryBadgeStyle } from '@/lib/theme';

interface DistrictNode {
  name: string;
  publishedCount: number;
  draftCount: number;
  totalCount: number;
}

interface StateNode {
  name: string;
  stateCode?: string;
  publishedCount: number;
  draftCount: number;
  totalCount: number;
  districts: DistrictNode[];
}

interface CountryNode {
  iso2: string;
  name: string;
  continent: string;
  isPrimary: boolean;
  publishedCount: number;
  draftCount: number;
  totalCount: number;
  states: StateNode[];
}

interface ArticleCardItem {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  featuredImage: string | null;
  countryCode: string | null;
  stateName: string | null;
  districtName: string | null;
  publicationDate: string | null;
  readingTime: number;
  sourceName: string | null;
  category?: { name: string; slug: string; color: string | null };
}

export default function GeoDirectorySection() {
  const [countries, setCountries] = useState<CountryNode[]>([]);
  const [mode, setMode] = useState<'INDIA' | 'OVERSEAS'>('INDIA');
  const [selectedCountryIso, setSelectedCountryIso] = useState('IN');
  const [selectedState, setSelectedState] = useState('Tamil Nadu');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [stateSearch, setStateSearch] = useState('');
  const [districtSearch, setDistrictSearch] = useState('');
  const [onlyWithLive, setOnlyWithLive] = useState(false);

  const [articles, setArticles] = useState<ArticleCardItem[]>([]);
  const [loadingGeo, setLoadingGeo] = useState(true);
  const [loadingNews, setLoadingNews] = useState(true);

  useEffect(() => {
    fetch('/api/geo/hierarchy?scope=all', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        const list: CountryNode[] = data?.countries || [];
        setCountries(list);
        const india = list.find((c) => c.iso2 === 'IN');
        if (india?.states?.length) {
          const tn = india.states.find((s) => s.name === 'Tamil Nadu');
          const firstWithPub = india.states.find((s) => s.publishedCount > 0);
          setSelectedState((tn || firstWithPub || india.states[0]).name);
        }
        setLoadingGeo(false);
      })
      .catch(() => setLoadingGeo(false));
  }, []);

  const overseasCountries = useMemo(
    () =>
      countries
        .filter((c) => c.iso2 !== 'IN')
        .sort((a, b) => {
          if (b.publishedCount !== a.publishedCount) return b.publishedCount - a.publishedCount;
          if (b.totalCount !== a.totalCount) return b.totalCount - a.totalCount;
          return a.name.localeCompare(b.name);
        }),
    [countries]
  );

  const activeCountry = useMemo(
    () => countries.find((c) => c.iso2 === selectedCountryIso) || countries.find((c) => c.iso2 === 'IN'),
    [countries, selectedCountryIso]
  );

  const visibleStates = useMemo(() => {
    const raw = activeCountry?.states || [];
    return raw.filter((s) => {
      if (onlyWithLive && s.publishedCount === 0) return false;
      if (stateSearch.trim()) {
        return s.name.toLowerCase().includes(stateSearch.trim().toLowerCase());
      }
      return true;
    });
  }, [activeCountry, stateSearch, onlyWithLive]);

  const activeStateObj = useMemo(
    () => activeCountry?.states?.find((s) => s.name === selectedState),
    [activeCountry, selectedState]
  );

  const visibleDistricts = useMemo(() => {
    const raw = activeStateObj?.districts || [];
    return raw.filter((d) => {
      if (onlyWithLive && d.publishedCount === 0) return false;
      if (districtSearch.trim()) {
        return d.name.toLowerCase().includes(districtSearch.trim().toLowerCase());
      }
      return true;
    });
  }, [activeStateObj, districtSearch, onlyWithLive]);

  const selectedDistrictObj = useMemo(
    () => activeStateObj?.districts?.find((d) => d.name === selectedDistrict),
    [activeStateObj, selectedDistrict]
  );

  useEffect(() => {
    if (!selectedCountryIso) return;
    setLoadingNews(true);
    const sp = new URLSearchParams();
    sp.set('status', 'PUBLISHED');
    sp.set('limit', '6');
    sp.set('country', selectedCountryIso);
    if (selectedState) sp.set('state', selectedState);
    if (selectedDistrict) sp.set('district', selectedDistrict);

    fetch(`/api/articles?${sp.toString()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        setArticles(data?.articles || []);
        setLoadingNews(false);
      })
      .catch(() => setLoadingNews(false));
  }, [selectedCountryIso, selectedState, selectedDistrict]);

  const switchMode = (nextMode: 'INDIA' | 'OVERSEAS') => {
    setMode(nextMode);
    setStateSearch('');
    setDistrictSearch('');
    if (nextMode === 'INDIA') {
      const india = countries.find((c) => c.iso2 === 'IN');
      setSelectedCountryIso('IN');
      const tn = india?.states?.find((s) => s.name === 'Tamil Nadu');
      setSelectedState((tn || india?.states?.[0])?.name || '');
      setSelectedDistrict('');
    } else {
      const firstOv = overseasCountries.find((c) => c.publishedCount > 0) || overseasCountries[0];
      if (firstOv) {
        setSelectedCountryIso(firstOv.iso2);
        const firstSt = firstOv.states?.find((s) => s.publishedCount > 0) || firstOv.states?.[0];
        setSelectedState(firstSt?.name || '');
        setSelectedDistrict('');
      }
    }
  };

  const handleSelectCountry = (iso2: string) => {
    const cObj = countries.find((c) => c.iso2 === iso2);
    setSelectedCountryIso(iso2);
    const st = cObj?.states?.find((s) => s.publishedCount > 0) || cObj?.states?.[0];
    setSelectedState(st?.name || '');
    setSelectedDistrict('');
    setDistrictSearch('');
  };

  const handleSelectState = (stName: string) => {
    setSelectedState(stName);
    setSelectedDistrict('');
    setDistrictSearch('');
  };

  const archiveHref = (() => {
    const sp = new URLSearchParams();
    if (selectedCountryIso) sp.set('country', selectedCountryIso);
    if (selectedState) sp.set('state', selectedState);
    if (selectedDistrict) sp.set('district', selectedDistrict);
    return `/articles?${sp.toString()}`;
  })();

  return (
    <section
      id="regional-explorer"
      className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-8 border-t border-editorialBorder/80"
    >
      {/* Header & Mode Switch */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-1.5 h-6 bg-emerald-brand rounded-full"></span>
            <h2 className="font-serif font-bold text-2xl text-editorialText-primary tracking-tight">
              India &amp; Overseas Regional Explorer
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-editorialText-secondary mt-1">
            Browse organized real estate news by Country &rarr; State / Region &rarr; District / City (e.g. India &rarr; Tamil Nadu &rarr; Dindigul, or Overseas hubs).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 bg-softBg border border-editorialBorder rounded-xl">
            <button
              type="button"
              onClick={() => switchMode('INDIA')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                mode === 'INDIA' ? 'bg-navy-900 text-white shadow-xs' : 'text-editorialText-secondary hover:text-navy-900'
              }`}
            >
              <MapPin size={13} className={mode === 'INDIA' ? 'text-emerald-light' : ''} />
              <span>India (States &amp; Districts)</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('OVERSEAS')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                mode === 'OVERSEAS' ? 'bg-navy-900 text-white shadow-xs' : 'text-editorialText-secondary hover:text-navy-900'
              }`}
            >
              <Globe size={13} className={mode === 'OVERSEAS' ? 'text-emerald-light' : ''} />
              <span>Overseas ({overseasCountries.filter((c) => c.totalCount > 0).length} Markets)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setOnlyWithLive((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border transition ${
              onlyWithLive
                ? 'bg-emerald-50 border-emerald-300 text-emerald-deep'
                : 'bg-white border-editorialBorder text-editorialText-secondary hover:bg-softBg'
            }`}
          >
            {onlyWithLive ? 'Showing Live Stories Only' : 'Show All Locations'}
          </button>
        </div>
      </div>

      {/* Interactive 3-Column Ordered Explorer Card */}
      <div className="bg-white rounded-2xl border border-editorialBorder shadow-xs overflow-hidden">
        {/* Overseas Country Strip (when Overseas active) */}
        {mode === 'OVERSEAS' && (
          <div className="p-4 border-b border-editorialBorder bg-softBg/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center space-x-1.5">
                <Globe size={13} className="text-emerald-brand" />
                <span>1. Select Overseas Country</span>
              </span>
              <span className="text-[11px] font-mono text-gray-500">
                {overseasCountries.length} Countries
              </span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {overseasCountries
                .filter((c) => !onlyWithLive || c.publishedCount > 0)
                .slice(0, 30)
                .map((c) => {
                  const isAct = c.iso2 === selectedCountryIso;
                  return (
                    <button
                      key={c.iso2}
                      type="button"
                      onClick={() => handleSelectCountry(c.iso2)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition flex items-center space-x-1.5 ${
                        isAct
                          ? 'bg-emerald-brand text-white border-emerald-brand shadow-xs'
                          : 'bg-white text-editorialText-primary border-editorialBorder hover:border-emerald-brand/50'
                      }`}
                    >
                      <span>{c.name}</span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                          isAct ? 'bg-white/20 text-white' : 'bg-softBg text-gray-500'
                        }`}
                      >
                        {c.publishedCount}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        {/* Dual Pane: State / Province List + District / City List */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-editorialBorder">
          {/* Left: State / Region Column */}
          <div className="lg:col-span-5 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                {mode === 'INDIA' ? '1. Select Indian State / UT' : `2. State / Region (${activeCountry?.name || ''})`}
              </span>
              <span className="text-[11px] font-mono text-emerald-deep font-semibold">
                {visibleStates.length} regions
              </span>
            </div>

            <div className="relative">
              <Search size={13} className="absolute left-3 top-2.5 text-gray-400" />
              <input
                type="text"
                value={stateSearch}
                onChange={(e) => setStateSearch(e.target.value)}
                placeholder={mode === 'INDIA' ? 'Find state (e.g. Tamil Nadu, Maharashtra)...' : 'Find state or region...'}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-softBg border border-editorialBorder rounded-lg focus:outline-none focus:border-emerald-brand"
              />
            </div>

            {loadingGeo ? (
              <div className="h-44 bg-softBg rounded-xl animate-pulse" />
            ) : (
              <div className="max-h-56 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {visibleStates.map((st) => {
                  const isAct = st.name === selectedState;
                  return (
                    <button
                      key={st.name}
                      type="button"
                      onClick={() => handleSelectState(st.name)}
                      className={`px-3 py-2 rounded-lg text-left text-xs font-medium border transition flex items-center justify-between gap-2 ${
                        isAct
                          ? 'bg-navy-900 text-white border-navy-900 shadow-xs'
                          : 'bg-softBg/50 text-editorialText-primary border-transparent hover:bg-softBg hover:border-editorialBorder'
                      }`}
                    >
                      <span className="truncate">{st.name}</span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded flex-shrink-0 ${
                          isAct
                            ? 'bg-emerald-brand text-white'
                            : st.publishedCount > 0
                            ? 'bg-emerald-50 text-emerald-deep'
                            : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        {st.publishedCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: District / City Column inside Selected State */}
          <div className="lg:col-span-7 p-4 sm:p-5 space-y-3 bg-softBg/20">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                {mode === 'INDIA' ? '2. Select District in ' : '3. Select City / District in '}
                <strong className="text-navy-900">{selectedState || 'Selected State'}</strong>
              </span>
              <div className="flex items-center space-x-2">
                {selectedDistrict && (
                  <button
                    type="button"
                    onClick={() => setSelectedDistrict('')}
                    className="text-[11px] font-semibold text-emerald-brand hover:underline"
                  >
                    Show All in {selectedState}
                  </button>
                )}
                <span className="text-[11px] font-mono text-gray-500">
                  {visibleDistricts.length} locations
                </span>
              </div>
            </div>

            <div className="relative">
              <Search size={13} className="absolute left-3 top-2.5 text-gray-400" />
              <input
                type="text"
                value={districtSearch}
                onChange={(e) => setDistrictSearch(e.target.value)}
                placeholder={selectedState ? `Filter districts/cities in ${selectedState} (e.g. Dindigul)...` : 'Filter districts...'}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-editorialBorder rounded-lg focus:outline-none focus:border-emerald-brand"
              />
            </div>

            <div className="max-h-56 overflow-y-auto pr-1 flex flex-wrap gap-1.5 content-start">
              <button
                type="button"
                onClick={() => setSelectedDistrict('')}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  !selectedDistrict
                    ? 'bg-emerald-brand text-white border-emerald-brand shadow-2xs'
                    : 'bg-white text-editorialText-secondary border-editorialBorder hover:border-emerald-brand/50'
                }`}
              >
                All {selectedState || 'Region'} ({activeStateObj?.publishedCount || 0})
              </button>
              {visibleDistricts.map((d) => {
                const isAct = d.name === selectedDistrict;
                return (
                  <button
                    key={d.name}
                    type="button"
                    onClick={() => setSelectedDistrict(d.name)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition inline-flex items-center space-x-1.5 ${
                      isAct
                        ? 'bg-navy-900 text-white border-navy-900 shadow-xs'
                        : 'bg-white text-editorialText-primary border-editorialBorder hover:border-emerald-brand/50'
                    }`}
                  >
                    <span>{d.name}</span>
                    {d.publishedCount > 0 && (
                      <span
                        className={`text-[10px] font-mono px-1.5 rounded-full ${
                          isAct ? 'bg-emerald-brand text-white' : 'bg-emerald-50 text-emerald-deep'
                        }`}
                      >
                        {d.publishedCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Ordered Breadcrumb & Live Story Preview Strip */}
        <div className="border-t border-editorialBorder p-4 sm:p-5 bg-softBg/40 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center flex-wrap gap-1.5 text-xs font-semibold text-editorialText-primary">
              <Layers size={14} className="text-emerald-brand" />
              <span>{activeCountry?.name || selectedCountryIso}</span>
              {selectedState && (
                <>
                  <ChevronRight size={13} className="text-gray-400" />
                  <span>{selectedState}</span>
                </>
              )}
              {selectedDistrict && (
                <>
                  <ChevronRight size={13} className="text-gray-400" />
                  <span className="text-emerald-deep font-bold">{selectedDistrict}</span>
                </>
              )}
            </div>

            <Link
              href={archiveHref}
              className="inline-flex items-center space-x-1 text-xs font-bold text-emerald-brand hover:underline"
            >
              <span>Open Full Directory Archive</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          {loadingNews ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-32 bg-white rounded-xl border border-editorialBorder animate-pulse" />
              ))}
            </div>
          ) : articles.length === 0 ? (
            <div className="bg-white rounded-xl border border-editorialBorder p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="text-xs text-editorialText-secondary">
                No published articles yet in <strong className="text-editorialText-primary">{selectedDistrict || selectedState || activeCountry?.name}</strong>
                {selectedDistrictObj?.draftCount ? ` (${selectedDistrictObj.draftCount} draft(s) ready in Editorial Queue)` : ''}.
              </div>
              {selectedDistrict && (
                <button
                  type="button"
                  onClick={() => setSelectedDistrict('')}
                  className="px-3.5 py-1.5 bg-navy-900 hover:bg-navy-800 text-white text-xs font-bold rounded-lg transition self-start sm:self-auto"
                >
                  View All in {selectedState}
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {articles.map((art) => (
                <Link
                  key={art.id}
                  href={`/articles/${art.slug}`}
                  className="bg-white rounded-xl border border-editorialBorder hover:border-emerald-brand/50 p-4 flex flex-col justify-between gap-3 transition shadow-2xs hover:shadow-sm group"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      {art.category && (
                        <span
                          style={getCategoryBadgeStyle(art.category.name)}
                          className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border"
                        >
                          {art.category.name}
                        </span>
                      )}
                      <span className="inline-flex items-center space-x-1 text-[10px] font-mono text-gray-500">
                        <MapPin size={10} className="text-emerald-brand" />
                        <span className="truncate max-w-[160px]">
                          {[art.districtName, art.stateName].filter(Boolean).join(', ') || activeCountry?.name}
                        </span>
                      </span>
                    </div>
                    <h3 className="font-serif font-bold text-sm text-editorialText-primary group-hover:text-emerald-brand transition line-clamp-2 leading-snug">
                      {art.title}
                    </h3>
                    <p className="text-xs text-editorialText-secondary line-clamp-2">{art.shortDescription}</p>
                  </div>

                  <div className="pt-2 border-t border-editorialBorder/60 flex items-center justify-between text-[11px] text-gray-500">
                    <span className="inline-flex items-center space-x-1">
                      <Clock size={11} />
                      <span>{art.readingTime} min read</span>
                    </span>
                    <span className="text-emerald-brand font-semibold inline-flex items-center space-x-1">
                      <span>Read</span>
                      <ArrowRight size={11} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
