'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, Filter, MapPin, RotateCcw } from 'lucide-react';

export interface FilterHierarchyNode {
  iso2: string;
  name: string;
  publishedCount: number;
  states: Array<{
    name: string;
    publishedCount: number;
    districts: Array<{
      name: string;
      publishedCount: number;
    }>;
  }>;
}

interface LocationExplorerFiltersProps {
  countries: FilterHierarchyNode[];
  categories?: Array<{ id: string; name: string; slug: string }>;
  basePath?: string;
  hideCategorySelect?: boolean;
  initialCountry: string;
  initialState: string;
  initialDistrict: string;
  initialCategory?: string;
  initialQ: string;
}

export default function LocationExplorerFilters({
  countries,
  categories = [],
  basePath = '/articles',
  hideCategorySelect = false,
  initialCountry,
  initialState,
  initialDistrict,
  initialCategory = '',
  initialQ,
}: LocationExplorerFiltersProps) {
  const router = useRouter();
  const [country, setCountry] = useState(initialCountry);
  const [stateName, setStateName] = useState(initialState);
  const [districtName, setDistrictName] = useState(initialDistrict);
  const [category, setCategory] = useState(initialCategory);
  const [q, setQ] = useState(initialQ);

  useEffect(() => {
    setCountry(initialCountry);
    setStateName(initialState);
    setDistrictName(initialDistrict);
    setCategory(initialCategory);
    setQ(initialQ);
  }, [initialCountry, initialState, initialDistrict, initialCategory, initialQ]);

  const availableStates = useMemo(() => {
    if (!country) {
      const merged = new Map<string, { name: string; publishedCount: number; districts: Array<{ name: string; publishedCount: number }> }>();
      for (const c of countries) {
        for (const s of c.states) {
          if (!merged.has(s.name)) {
            merged.set(s.name, s);
          }
        }
      }
      return Array.from(merged.values()).sort((a, b) => a.name.localeCompare(b.name));
    }
    return countries.find((c) => c.iso2 === country.toUpperCase())?.states || [];
  }, [countries, country]);

  const availableDistricts = useMemo(() => {
    if (!stateName) {
      return [];
    }
    const stObj = availableStates.find((s) => s.name === stateName);
    return stObj?.districts || [];
  }, [availableStates, stateName]);

  const applyFilters = (e?: React.FormEvent, overrides?: Partial<{ country: string; stateName: string; districtName: string; category: string; q: string }>) => {
    if (e) e.preventDefault();
    const nextCountry = overrides?.country !== undefined ? overrides.country : country;
    const nextState = overrides?.stateName !== undefined ? overrides.stateName : stateName;
    const nextDist = overrides?.districtName !== undefined ? overrides.districtName : districtName;
    const nextCat = overrides?.category !== undefined ? overrides.category : category;
    const nextQ = overrides?.q !== undefined ? overrides.q : q;

    const sp = new URLSearchParams();
    const old=new URLSearchParams(window.location.search);
    for(const key of ['lang','sort','period']) if(old.get(key)) sp.set(key,old.get(key)!);
    if (nextQ.trim()) sp.set('q', nextQ.trim());
    if (nextCountry) sp.set('country', nextCountry);
    if (nextState) sp.set('state', nextState);
    if (nextDist) sp.set('district', nextDist);
    if (!hideCategorySelect && nextCat) sp.set('category', nextCat);
    const qs = sp.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  };

  const hasFilters = Boolean(country || stateName || districtName || (!hideCategorySelect && category) || q);
  const activeGeoCount = [country, stateName, districtName].filter(Boolean).length;

  const getControlClass = (isActive: boolean, extra = '') =>
    `w-full min-w-0 px-2.5 py-2 text-xs rounded-lg transition-all focus:outline-none ${
      isActive
        ? 'bg-emerald-50/90 border-2 border-emerald-brand ring-2 ring-emerald-500/25 text-emerald-950 font-bold shadow-xs focus:ring-emerald-500/35'
        : 'bg-white/95 border border-emerald-200/90 hover:border-emerald-400 text-editorialText-primary font-semibold shadow-xs focus:border-emerald-brand focus:ring-2 focus:ring-emerald-500/20'
    } ${extra}`.trim();

  return (
    <form
      onSubmit={applyFilters}
      data-testid="location-explorer-filters"
      className="bg-gradient-to-r from-emerald-50/95 via-white to-amber-50/85 p-4 sm:p-5 rounded-2xl border-2 border-emerald-400/70 shadow-[0_6px_20px_-6px_rgba(0,143,90,0.16)] ring-2 ring-emerald-500/10 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-navy-900 text-white text-[11px] font-bold uppercase tracking-wider shadow-xs">
          <MapPin size={13} className="text-amber-300 shrink-0" />
          <span>FILTER BY LOCATION</span>
        </span>
        {activeGeoCount > 0 && (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-100/90 text-emerald-900 border border-emerald-300 text-[11px] font-bold">
            {activeGeoCount} Location {activeGeoCount === 1 ? 'Filter' : 'Filters'} Active
          </span>
        )}
      </div>

      <div className={`grid grid-cols-1 sm:grid-cols-2 ${hideCategorySelect ? 'lg:grid-cols-5' : 'lg:grid-cols-6'} gap-3 items-end min-w-0`}>
        <div className="min-w-0">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-emerald-900/80 mb-1">
            Keyword / City
          </label>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-2.5 text-emerald-700/60 pointer-events-none" />
            <input
              type="text"
              name="q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search title, city..."
              className={getControlClass(Boolean(q.trim()), 'pl-8 pr-2.5')}
            />
          </div>
        </div>

        <div className="min-w-0">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-emerald-900/80 mb-1">
            Country (India / Overseas)
          </label>
          <select
            name="country"
            value={country}
            onChange={(e) => {
              const val = e.target.value;
              setCountry(val);
              setStateName('');
              setDistrictName('');
              applyFilters(undefined, { country: val, stateName: '', districtName: '' });
            }}
            className={getControlClass(Boolean(country))}
          >
            <option value="">All Countries</option>
            {countries.map((c) => (
              <option key={c.iso2} value={c.iso2}>
                {c.name} ({c.publishedCount})
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-emerald-900/80 mb-1">
            State / UT / Province
          </label>
          <select
            name="state"
            value={stateName}
            onChange={(e) => {
              const val = e.target.value;
              setStateName(val);
              setDistrictName('');
              applyFilters(undefined, { stateName: val, districtName: '' });
            }}
            className={getControlClass(Boolean(stateName))}
          >
            <option value="">All States / Regions</option>
            {availableStates.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name} ({s.publishedCount})
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-emerald-900/80 mb-1">
            District / City
          </label>
          <select
            name="district"
            value={districtName}
            disabled={!stateName}
            onChange={(e) => {
              const val = e.target.value;
              setDistrictName(val);
              applyFilters(undefined, { districtName: val });
            }}
            className={getControlClass(
              Boolean(districtName),
              'disabled:opacity-55 disabled:bg-gray-50/80 disabled:border-gray-200 disabled:cursor-not-allowed'
            )}
          >
            <option value="">{stateName ? 'All Districts / Cities' : 'Select State First'}</option>
            {availableDistricts.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name} ({d.publishedCount})
              </option>
            ))}
          </select>
        </div>

        {!hideCategorySelect && (
          <div className="min-w-0">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-emerald-900/80 mb-1">
              Sector
            </label>
            <select
              name="category"
              value={category}
              onChange={(e) => {
                const val = e.target.value;
                setCategory(val);
                applyFilters(undefined, { category: val });
              }}
              className={getControlClass(Boolean(category))}
            >
              <option value="">All Sectors</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex items-center gap-2 min-w-0">
          <button
            type="submit"
            className="flex-1 inline-flex items-center justify-center space-x-1.5 px-3 py-2 bg-emerald-brand hover:bg-emerald-deep text-white text-xs font-bold rounded-lg shadow-xs transition"
          >
            <Filter size={13} />
            <span>Filter</span>
          </button>
          {hasFilters && (
            <Link
              href={basePath}
              onClick={() => {
                setCountry('');
                setStateName('');
                setDistrictName('');
                setCategory('');
                setQ('');
              }}
              className="inline-flex items-center gap-1 px-3 py-2 bg-rose-50/90 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-lg shadow-xs transition whitespace-nowrap"
            >
              <RotateCcw size={12} />
              <span>Reset</span>
            </Link>
          )}
        </div>
      </div>
    </form>
  );
}
