'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTheme } from '@/components/common/ThemeProvider';
import { getCategoryColor } from '@/lib/theme';
import CustomizerSectionHandles, { broadcastCustomizerResize } from '@/components/common/CustomizerSectionHandles';
import {
  Home,
  Building2,
  Globe,
  Coins,
  Scale,
  Laptop,
  Construction,
  LayoutGrid,
  ArrowUpRight,
} from 'lucide-react';

const CATEGORIES = [
  {
    name: 'Residential',
    slug: 'residential',
    subtext: 'Homes, Projects & Trends',
    icon: Home,
  },
  {
    name: 'Commercial',
    slug: 'commercial',
    subtext: 'Offices, Retail & Spaces',
    icon: Building2,
  },
  {
    name: 'International',
    slug: 'international',
    subtext: 'Global Markets & Insights',
    icon: Globe,
  },
  {
    name: 'Finance',
    slug: 'finance',
    subtext: 'Funding, Rates & Investment',
    icon: Coins,
  },
  {
    name: 'Legal',
    slug: 'legal',
    subtext: 'Regulations & Compliance',
    icon: Scale,
  },
  {
    name: 'Realty Tech',
    slug: 'realty-tech',
    subtext: 'PropTech, AI & Innovation',
    icon: Laptop,
  },
  {
    name: 'Development',
    slug: 'development',
    subtext: 'Projects, Infra & Corridors',
    icon: Construction,
  },
  {
    name: 'General',
    slug: 'general',
    subtext: 'Industry News & Analysis',
    icon: LayoutGrid,
  },
];

export default function CategoryRibbon() {
  const { theme } = useTheme();
  const dragBaseRef = useRef({ height: 96, widthPct: 100 });
  const [sectorCounts, setSectorCounts] = useState<Record<string, number>>({});
  const [countsLoaded, setCountsLoaded] = useState(false);

  useEffect(() => {
    fetch('/api/articles?status=PUBLISHED&limit=1000', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data?.articles)) {
          const counts: Record<string, number> = {};
          for (const art of data.articles) {
            const slug = (art?.category?.slug || 'general').toLowerCase();
            counts[slug] = (counts[slug] || 0) + 1;
          }
          setSectorCounts(counts);
        }
      })
      .catch(() => {})
      .finally(() => setCountsLoaded(true));
  }, []);

  const hiddenPages = theme?.hiddenPages || [];
  const categoriesHidden = hiddenPages.includes('/category/residential');

  const orderedCategories = React.useMemo(() => {
    const visible = CATEGORIES.filter((cat) => !hiddenPages.includes(`/category/${cat.slug}`));
    if (!theme?.categoryOrder || !Array.isArray(theme.categoryOrder)) return visible;
    const orderMap = new Map(theme.categoryOrder.map((slug, idx) => [slug.toLowerCase(), idx]));
    return [...visible].sort((a, b) => {
      const idxA = orderMap.has(a.slug.toLowerCase()) ? (orderMap.get(a.slug.toLowerCase()) as number) : 999;
      const idxB = orderMap.has(b.slug.toLowerCase()) ? (orderMap.get(b.slug.toLowerCase()) as number) : 999;
      return idxA - idxB;
    });
  }, [theme?.categoryOrder, hiddenPages]);

  if (categoriesHidden || orderedCategories.length === 0) {
    return null;
  }

  const cardHeightNum = parseInt((theme as any)?.categoryCardHeight || '96px', 10) || 96;
  const catCols = (theme as any)?.categoryColumns || '8';
  const catWidthPct = Math.max(45, Math.min(100, Number((theme as any)?.categoryWidthPct) || 100));
  const colGridClass =
    catCols === '4'
      ? 'grid-cols-2 sm:grid-cols-4'
      : catCols === '6'
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
      : 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-8';

  return (
    <section className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-4">
      <div
        style={{ maxWidth: `${catWidthPct}%` }}
        className={`mx-auto relative rounded-2xl grid ${colGridClass} gap-2 sm:gap-3`}
      >
        <CustomizerSectionHandles
          badgeText={`Categories: ${catCols}-Cols • ${catWidthPct}% × ${cardHeightNum}px`}
          bottomLabel={`Resize Category Cards (${cardHeightNum}px)`}
          sideLabel={`Width ${catWidthPct}% • ${catCols}-Cols`}
          onDragStart={() => {
            dragBaseRef.current.height = cardHeightNum;
            dragBaseRef.current.widthPct = catWidthPct;
          }}
          onVerticalDrag={(deltaY) => {
            const nextH = Math.max(64, Math.min(180, dragBaseRef.current.height + Math.round(deltaY / 2)));
            broadcastCustomizerResize({ categoryCardHeight: `${nextH}px` } as any);
          }}
          onHorizontalDrag={(deltaX) => {
            const nextW = Math.max(45, Math.min(100, dragBaseRef.current.widthPct + Math.round(deltaX / 10)));
            if (nextW !== catWidthPct) {
              broadcastCustomizerResize({ categoryWidthPct: nextW } as any);
            }
          }}
          onHorizontalClick={() => {
            const nextCols = catCols === '8' ? '4' : catCols === '4' ? '6' : '8';
            broadcastCustomizerResize({ categoryColumns: nextCols } as any);
          }}
        />
        {orderedCategories.map((cat) => {
          const Icon = cat.icon;
          const catColor = getCategoryColor(cat.slug, theme?.categoryColors);
          const count = sectorCounts[cat.slug.toLowerCase()] ?? 0;

          return (
            <Link
              key={cat.slug}
              href={`/category/${cat.slug}`}
              style={{
                borderRadius: theme?.borderRadius || '12px',
                minHeight: `${cardHeightNum}px`,
              }}
              className="group bg-white hover:bg-softBg border border-editorialBorder hover:border-emerald-brand/50 p-2.5 sm:p-3 transition-all duration-300 flex flex-col justify-between shadow-xs card-hover-modern min-w-0"
            >
              {/* Top Row: Tinted Icon Badge + Live Published Article Count */}
              <div className="flex items-center justify-between gap-1.5 mb-2 min-w-0">
                <div
                  style={{
                    color: catColor,
                    backgroundColor: `${catColor}14`,
                    borderColor: `${catColor}30`,
                  }}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-105"
                >
                  <Icon size={15} className="sm:w-4 sm:h-4 stroke-[1.85]" />
                </div>

                <span
                  title={`${count} published articles in ${cat.name}`}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-softBg border border-editorialBorder text-[9px] sm:text-[10px] font-mono font-bold text-editorialText-primary tabular-nums flex-shrink-0 group-hover:border-emerald-brand/40 group-hover:bg-emerald-light/60 transition"
                >
                  <span
                    style={{ backgroundColor: catColor }}
                    className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                  />
                  <span>{countsLoaded ? count : '·'}</span>
                  <span className="text-[8px] font-sans font-medium text-editorialText-secondary hidden xl:inline">
                    {count === 1 ? 'story' : 'live'}
                  </span>
                </span>
              </div>

              {/* Bottom Row: Title + Micro-Summary */}
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-1 min-w-0">
                  <h4 className="font-serif font-bold text-xs sm:text-[13px] text-editorialText-primary group-hover:text-emerald-brand transition leading-tight truncate">
                    {cat.name}
                  </h4>
                  <ArrowUpRight
                    size={12}
                    className="text-emerald-brand opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                  />
                </div>
                <p className="text-[9px] sm:text-[10px] text-editorialText-secondary mt-0.5 line-clamp-1 leading-snug">
                  {cat.subtext}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
