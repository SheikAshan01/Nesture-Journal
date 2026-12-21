'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Sparkles,
  Palette,
  Plus,
  ArrowUp,
  ArrowDown,
  EyeOff,
  Eye,
  MoveVertical,
  MoveHorizontal,
  Trash2,
  Pencil,
} from 'lucide-react';
import {
  CustomUiBlock,
  ThemeConfig,
  normalizeTheme,
  resolveSurfaceThemeVars,
} from '@/lib/theme';
import { useTheme } from '@/components/common/ThemeProvider';

function safeHref(url?: string): string {
  if (!url || typeof url !== 'string') return '/';
  const trimmed = url.trim();
  if (trimmed.startsWith('/') || trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '/';
}

export function isRouteHidden(pathname: string | null, hiddenPages?: string[]): boolean {
  if (!pathname || !hiddenPages || hiddenPages.length === 0) return false;
  if (pathname === '/' || pathname.startsWith('/admin')) return false;
  if (hiddenPages.includes(pathname)) return true;
  if (pathname.startsWith('/category/') && hiddenPages.includes('/category/residential')) {
    return true;
  }
  return false;
}

function postStudioEvent(payload: Record<string, any>) {
  if (typeof window === 'undefined') return;
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(payload, window.location.origin);
      return;
    }
  } catch {}
  try {
    const bc = new BroadcastChannel('nesture_theme_channel');
    bc.postMessage(payload);
    bc.close();
  } catch {}
}

function applySectionHeight(el: HTMLElement, value: string) {
  el.style.minHeight = value;
  if (el.matches('footer[data-nj-section]')) {
    el.toggleAttribute('data-sized', Boolean(value));
    if (value) el.style.setProperty('--footer-target', value);
    else el.style.removeProperty('--footer-target');
  }
}

function deriveSectionLabel(el: HTMLElement, key: string, idx: number): string {
  const explicit = el.getAttribute('data-nj-section-label');
  if (explicit) return explicit;
  const heading = el.querySelector('h1, h2, h3');
  if (heading?.textContent) {
    const clean = heading.textContent.replace(/\s+/g, ' ').trim();
    if (clean.length > 2) return clean.slice(0, 36);
  }
  if (el.id) return el.id.replace(/[-_]+/g, ' ');
  return `Section ${idx + 1} (${key})`;
}

function isSafeTextLeaf(el: HTMLElement): boolean {
  return el.querySelector('a, button, img, svg, input, select, textarea') === null;
}

function LiveNewsFeedBlock({
  block,
  isDraftPreview,
  previewRing,
  previewBadge,
}: {
  block: CustomUiBlock;
  isDraftPreview?: boolean;
  previewRing: string;
  previewBadge: React.ReactNode;
}) {
  const [stories, setStories] = useState<
    Array<{
      id: string;
      title: string;
      slug: string;
      summary?: string | null;
      featuredImage?: string | null;
      sourceName?: string | null;
      publishedAt?: string | null;
      createdAt?: string | null;
      category?: { name: string; slug: string } | null;
    }>
  >([]);
  const [loading, setLoading] = useState(true);

  const count = Math.max(2, Math.min(8, Number(block.feedCount) || 4));
  const cols = block.feedColumns || '4';
  const cat = (block.feedCategory || '').trim();
  const src = (block.feedSource || '').trim();

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ status: 'PUBLISHED', limit: String(count) });
    if (cat && cat !== 'all') params.set('category', cat);
    if (src) params.set('source', src);

    fetch(`/api/articles?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data?.articles) ? data.articles : Array.isArray(data?.data) ? data.data : [];
        setStories(list.slice(0, count));
      })
      .catch(() => {
        if (active) setStories([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [count, cat, src]);

  const bg = block.bgColor || '#FFFFFF';
  const fg = block.textColor || '#0F172A';
  const radius = block.borderRadius || 'var(--card-radius, 14px)';
  const py = block.paddingY || undefined;
  const maxW = block.maxWidth || undefined;
  const gridClass =
    cols === '2'
      ? 'grid-cols-1 sm:grid-cols-2'
      : cols === '3'
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
  const imgH = block.imageHeight || '160px';

  return (
    <section
      data-nj-rendered-block={block.id}
      className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4"
    >
      <div
        style={{
          backgroundColor: bg,
          color: fg,
          borderRadius: radius,
          ...(py ? { paddingTop: py, paddingBottom: py } : {}),
          ...(maxW ? { maxWidth: maxW, marginLeft: 'auto', marginRight: 'auto' } : {}),
        }}
        className={`p-4 sm:p-6 border border-slate-200/80 shadow-xs ${previewRing}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            {previewBadge}
            {block.badge && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-600 text-white">
                {block.badge}
              </span>
            )}
            <h3 className="font-serif font-bold text-lg sm:text-xl">
              {block.title || (src ? `${src} — Latest News` : 'Live News Feed')}
            </h3>
            {block.subtitle && <span className="text-xs opacity-75">{block.subtitle}</span>}
          </div>
          {block.buttonText && (
            <Link
              href={safeHref(block.buttonHref)}
              className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:underline"
            >
              <span>{block.buttonText}</span>
              <ArrowRight size={12} />
            </Link>
          )}
        </div>

        {loading ? (
          <div className={`grid ${gridClass} gap-4`}>
            {Array.from({ length: Math.min(4, count) }).map((_, i) => (
              <div key={i} className="rounded-xl border border-slate-200/70 overflow-hidden animate-pulse bg-slate-100/60">
                <div style={{ height: imgH }} className="bg-slate-200/70" />
                <div className="p-3 space-y-2">
                  <div className="h-3 w-20 bg-slate-200 rounded" />
                  <div className="h-4 w-full bg-slate-200 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : stories.length === 0 ? (
          <div className="p-6 rounded-xl border border-dashed border-slate-300 text-center text-xs opacity-75">
            {isDraftPreview
              ? 'No published stories matched this source/category filter yet — clear the source filter or pick another category.'
              : 'No stories available right now.'}
          </div>
        ) : (
          <div className={`grid ${gridClass} gap-4`}>
            {stories.map((st) => {
              const imgSrc =
                st.featuredImage && st.featuredImage.trim()
                  ? st.featuredImage
                  : '/images/realty-placeholder.jpg';
              return (
                <Link
                  key={st.id}
                  href={`/articles/${st.slug}`}
                  className="group rounded-xl border border-slate-200/80 bg-white text-slate-900 overflow-hidden shadow-2xs hover:shadow-md hover:border-emerald-400 transition flex flex-col"
                >
                  <div style={{ height: imgH }} className="relative w-full overflow-hidden bg-slate-100 shrink-0">
                    <img
                      src={imgSrc}
                      alt={st.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                    {st.sourceName && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/80 text-white text-[10px] font-semibold backdrop-blur-xs">
                        {st.sourceName}
                      </span>
                    )}
                  </div>
                  <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                    <div className="space-y-1">
                      {st.category?.name && (
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                          {st.category.name}
                        </span>
                      )}
                      <h4 className="font-serif font-bold text-sm leading-snug line-clamp-2 group-hover:text-emerald-700 transition">
                        {st.title}
                      </h4>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                      Read Story <ArrowRight size={11} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function CustomBlockRenderer({
  block,
  isDraftPreview = false,
}: {
  block: CustomUiBlock;
  isDraftPreview?: boolean;
}) {
  const bg = block.bgColor || '#071B2B';
  const fg = block.textColor || '#FFFFFF';
  const radius = block.borderRadius || 'var(--card-radius, 14px)';
  const py = block.paddingY || undefined;
  const minH = block.minHeight || undefined;
  const maxW = block.maxWidth || undefined;
  const isCentered = block.align === 'center';
  const isFreeMode = block.placementMode === 'free';
  const wrapCls = isFreeMode ? 'w-full h-full' : 'max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4';
  const compactPad = isFreeMode && ((block.widthPx ?? 999) < 480 || (block.heightPx ?? 999) < 200);

  const previewRing = isDraftPreview
    ? 'ring-2 ring-emerald-400 ring-offset-2 relative'
    : '';

  const previewBadge = isDraftPreview ? (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[9px] font-mono font-bold uppercase tracking-wider shadow-xs">
      LIVE DRAFT PREVIEW
    </span>
  ) : null;

  if (block.type === 'divider') {
    return (
      <div
        data-nj-rendered-block={block.id}
        style={maxW ? { maxWidth: maxW } : undefined}
        className={`max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-3 ${previewRing}`}
      >
        <div className="border-t border-slate-200 flex items-center justify-center gap-2">
          {previewBadge}
          {block.title && (
            <span className="-mt-2.5 px-3 bg-white text-[10px] font-mono uppercase tracking-widest text-slate-500">
              {block.title}
            </span>
          )}
        </div>
      </div>
    );
  }

  if (block.type === 'banner') {
    return (
      <div
        data-nj-rendered-block={block.id}
        style={{
          backgroundColor: bg,
          color: fg,
          ...(py ? { paddingTop: py, paddingBottom: py } : {}),
          ...(minH ? { minHeight: minH } : {}),
          ...(maxW ? { maxWidth: maxW, marginLeft: 'auto', marginRight: 'auto', borderRadius: radius } : {}),
        }}
        className={`w-full py-2.5 px-4 border-b border-white/10 ${previewRing}`}
      >
        <div
          className={`max-w-[1440px] mx-auto flex flex-wrap items-center gap-3 text-xs sm:text-sm ${
            isCentered ? 'justify-center text-center' : 'justify-between'
          }`}
        >
          <div className={`flex items-center gap-2.5 min-w-0 ${isCentered ? 'justify-center' : ''}`}>
            {previewBadge}
            {block.badge && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/15 shrink-0">
                {block.badge}
              </span>
            )}
            <span className="font-bold truncate">{block.title || 'New Announcement Banner'}</span>
            {block.subtitle && (
              <span className="opacity-85 hidden md:inline truncate">— {block.subtitle}</span>
            )}
          </div>
          {block.buttonText && (
            <Link
              href={safeHref(block.buttonHref)}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white text-slate-900 text-xs font-bold hover:opacity-90 transition shrink-0"
            >
              <span>{block.buttonText}</span>
              <ArrowRight size={12} />
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (block.type === 'stats') {
    const items =
      block.stats && block.stats.length > 0
        ? block.stats
        : [
            { label: 'Coverage', value: '802 Districts' },
            { label: 'States & UTs', value: '36 Regions' },
            { label: 'Global Markets', value: '240+ Countries' },
            { label: 'Update Cycle', value: 'Real-Time' },
          ];
    return (
      <section
        data-nj-rendered-block={block.id}
        className={wrapCls}
      >
        <div
          style={{
            backgroundColor: bg,
            color: fg,
            borderRadius: radius,
            ...(py && !isFreeMode ? { paddingTop: py, paddingBottom: py } : {}),
            ...(minH && !isFreeMode ? { minHeight: minH } : {}),
            ...(isFreeMode ? { height: '100%', overflow: 'auto' } : {}),
            ...(maxW && !isFreeMode ? { maxWidth: maxW, marginLeft: 'auto', marginRight: 'auto' } : {}),
          }}
          className={`${compactPad ? 'p-3' : 'p-5 sm:p-6'} shadow-sm border border-white/10 ${previewRing}`}
        >
          {(block.title || isDraftPreview) && (
            <div
              className={`flex items-center gap-2 mb-4 ${
                isCentered ? 'flex-col text-center justify-center' : 'justify-between'
              }`}
            >
              <div>
                <div className={`flex items-center gap-2 mb-0.5 ${isCentered ? 'justify-center' : ''}`}>
                  {previewBadge}
                  {block.badge && (
                    <span className="text-[10px] font-mono uppercase tracking-wider opacity-75">
                      {block.badge}
                    </span>
                  )}
                </div>
                <h3 className="font-serif font-bold text-lg sm:text-xl">
                  {block.title || 'Market Coverage Snapshot'}
                </h3>
              </div>
              {block.buttonText && (
                <Link
                  href={safeHref(block.buttonHref)}
                  className="text-xs font-bold underline underline-offset-4 hover:opacity-80"
                >
                  {block.buttonText}
                </Link>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {items.map((st, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-white/10 border border-white/10">
                <div className="text-[11px] opacity-80 uppercase tracking-wider font-semibold">
                  {st.label}
                </div>
                <div className="text-lg sm:text-xl font-extrabold mt-0.5">{st.value}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (block.type === 'ad-slot') {
    const mediaUrl = (block.imageUrl || '').trim();
    const isVideo =
      block.adMediaType === 'video' ||
      /\.(mp4|webm|mov|m4v|ogv|ogg|mkv|avi)(?:\?.*)?$/i.test(mediaUrl);
    let embedUrl: string | null = null;
    try {
      const parsed = new URL(mediaUrl);
      const host = parsed.hostname.toLowerCase();
      if (host.includes('youtube.com') && parsed.searchParams.get('v')) {
        const vid = parsed.searchParams.get('v');
        embedUrl = `https://www.youtube.com/embed/${vid}?autoplay=1&mute=1&controls=0&loop=1&playlist=${vid}`;
      } else if (host === 'youtu.be') {
        const vid = parsed.pathname.replace('/', '').trim();
        if (vid) embedUrl = `https://www.youtube.com/embed/${vid}?autoplay=1&mute=1&controls=0&loop=1&playlist=${vid}`;
      } else if (host.includes('vimeo.com')) {
        const vid = parsed.pathname.split('/').filter(Boolean).pop();
        if (vid && /^\d+$/.test(vid)) embedUrl = `https://player.vimeo.com/video/${vid}?autoplay=1&muted=1&loop=1`;
      }
    } catch {}

    const adH = isFreeMode ? '100%' : minH || block.imageHeight || '220px';
    const fitCls = block.imageFit === 'contain' ? 'object-contain' : 'object-cover';
    const adBody = (
      <div
        style={{
          borderRadius: radius,
          height: adH,
          ...(maxW && !isFreeMode ? { maxWidth: maxW, marginLeft: 'auto', marginRight: 'auto' } : {}),
        }}
        className={`relative w-full overflow-hidden bg-transparent border-0 shadow-none ${previewRing}`}
      >
        {(block.badge || isDraftPreview) && (
          <div className="absolute top-2 left-2 z-20 flex items-center gap-1.5">
            {previewBadge}
            {block.badge && (
              <span className="px-2 py-0.5 rounded-md bg-slate-900/75 text-white text-[10px] font-bold uppercase tracking-wider">
                {block.badge}
              </span>
            )}
          </div>
        )}
        {!mediaUrl ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 border-2 border-dashed border-rose-300 bg-rose-50/40 text-slate-600 text-xs rounded-xl">
            <span className="font-bold text-slate-800">Ad / Sponsor Block</span>
            <span className="text-[11px] opacity-80">Upload an image or video in the Blocks panel</span>
          </div>
        ) : embedUrl ? (
          <iframe
            src={embedUrl}
            title={block.title || 'Ad Video'}
            className="w-full h-full border-0"
            allow="autoplay; encrypted-media; picture-in-picture"
          />
        ) : isVideo ? (
          <video
            src={mediaUrl}
            autoPlay
            muted
            loop
            playsInline
            disablePictureInPicture
            onLoadedMetadata={(e) => {
              e.currentTarget.muted = true;
              e.currentTarget.defaultMuted = true;
              e.currentTarget.volume = 0;
            }}
            onVolumeChange={(e) => {
              if (!e.currentTarget.muted || e.currentTarget.volume !== 0) {
                e.currentTarget.muted = true;
                e.currentTarget.volume = 0;
              }
            }}
            className={`w-full h-full ${fitCls}`}
          />
        ) : (
          <img src={mediaUrl} alt={block.title || 'Sponsored Ad'} className={`w-full h-full ${fitCls}`} />
        )}
      </div>
    );

    return (
      <section data-nj-rendered-block={block.id} className={wrapCls}>
        {block.buttonHref && !isDraftPreview && !isVideo && !embedUrl ? (
          <Link href={safeHref(block.buttonHref)} target="_blank" rel="noopener noreferrer sponsored" className="block h-full">
            {adBody}
          </Link>
        ) : (
          adBody
        )}
      </section>
    );
  }

  if (block.type === 'news-feed') {
    return (
      <LiveNewsFeedBlock
        block={block}
        isDraftPreview={isDraftPreview}
        previewRing={previewRing}
        previewBadge={previewBadge}
      />
    );
  }

  if (block.type === 'image-banner') {
    const imgSrc = block.imageUrl?.trim();
    const imgH = isFreeMode ? '100%' : minH || block.imageHeight || '220px';
    const fitCls = block.imageFit === 'contain' ? 'object-contain' : 'object-cover';
    const bannerInner = (
      <div
        style={{
          backgroundColor: bg,
          color: fg,
          borderRadius: radius,
          height: imgH,
          ...(maxW && !isFreeMode ? { maxWidth: maxW, marginLeft: 'auto', marginRight: 'auto' } : {}),
        }}
        className={`relative w-full overflow-hidden shadow-sm border border-slate-200/50 ${previewRing}`}
      >
        {imgSrc ? (
          <img src={imgSrc} alt={block.title || 'Custom Banner'} className={`w-full h-full ${fitCls}`} />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs opacity-75">
            Upload or paste an image URL to display this banner
          </div>
        )}
        {(block.title || block.badge || isDraftPreview) && (
          <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/40 to-transparent ${compactPad ? 'p-2.5' : 'p-4'} text-white flex flex-wrap items-end justify-between gap-2`}>
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-1.5">
                {previewBadge}
                {block.badge && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500 text-white">
                    {block.badge}
                  </span>
                )}
              </div>
              {block.title && <div className={`font-serif font-bold ${compactPad ? 'text-sm truncate' : 'text-base sm:text-lg'}`}>{block.title}</div>}
              {block.subtitle && !compactPad && <div className="text-xs opacity-90">{block.subtitle}</div>}
            </div>
            {block.buttonText && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-slate-900 text-[11px] font-bold shrink-0">
                {block.buttonText} <ArrowRight size={11} />
              </span>
            )}
          </div>
        )}
      </div>
    );
    return (
      <section data-nj-rendered-block={block.id} className={wrapCls}>
        {block.buttonHref && !isDraftPreview ? (
          <Link href={safeHref(block.buttonHref)} className="block h-full">
            {bannerInner}
          </Link>
        ) : (
          bannerInner
        )}
      </section>
    );
  }

  if (block.type === 'image-card') {
    const imgSrc = block.imageUrl?.trim();
    const imgPos = block.imagePosition || 'left';
    const fitCls = block.imageFit === 'contain' ? 'object-contain bg-black/10' : 'object-cover';
    const imgH = isFreeMode ? '100%' : block.imageHeight || '240px';
    return (
      <section data-nj-rendered-block={block.id} className={wrapCls}>
        <div
          style={{
            backgroundColor: bg,
            color: fg,
            borderRadius: radius,
            ...(py && !isFreeMode ? { paddingTop: py, paddingBottom: py } : {}),
            ...(minH && !isFreeMode ? { minHeight: minH } : {}),
            ...(isFreeMode ? { height: '100%' } : {}),
            ...(maxW && !isFreeMode ? { maxWidth: maxW, marginLeft: 'auto', marginRight: 'auto' } : {}),
          }}
          className={`relative overflow-hidden shadow-md border border-white/10 ${previewRing} ${
            imgPos === 'top'
              ? 'flex flex-col'
              : imgPos === 'background'
              ? compactPad ? 'p-3.5' : 'p-6 sm:p-8'
              : 'grid grid-cols-1 md:grid-cols-12 items-stretch'
          }`}
        >
          {imgPos === 'background' && imgSrc && (
            <>
              <img src={imgSrc} alt={block.title || 'Background'} className="absolute inset-0 w-full h-full object-cover opacity-30" />
              <div className="absolute inset-0 bg-gradient-to-r from-slate-950/75 to-slate-950/40" />
            </>
          )}
          {imgSrc && imgPos !== 'background' && (
            <div
              style={{ height: imgH }}
              className={`${
                imgPos === 'top'
                  ? 'w-full'
                  : imgPos === 'right'
                  ? 'md:col-span-5 md:order-2 w-full'
                  : 'md:col-span-5 w-full'
              } overflow-hidden bg-black/10`}
            >
              <img src={imgSrc} alt={block.title || 'Block Image'} className={`w-full h-full ${fitCls}`} />
            </div>
          )}
          <div
            className={`relative z-10 ${compactPad ? 'p-3 space-y-1.5' : 'p-5 sm:p-7 space-y-2.5'} flex flex-col justify-center ${
              imgPos === 'background' || imgPos === 'top' || !imgSrc ? 'w-full' : 'md:col-span-7'
            } ${isCentered ? 'text-center items-center' : ''}`}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {previewBadge}
              {block.badge && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/15">
                  <Sparkles size={10} />
                  <span>{block.badge}</span>
                </span>
              )}
            </div>
            <h3 className={`font-serif font-extrabold leading-snug ${compactPad ? 'text-sm sm:text-base line-clamp-2' : 'text-xl sm:text-2xl'}`}>
              {block.title || 'Custom Image Showcase'}
            </h3>
            {block.subtitle && (
              <p className={`opacity-90 leading-relaxed ${compactPad ? 'text-[11px] line-clamp-2' : 'text-xs sm:text-sm'}`}>
                {block.subtitle}
              </p>
            )}
            {block.buttonText && (
              <div className="pt-0.5">
                <Link
                  href={safeHref(block.buttonHref)}
                  className={`inline-flex items-center gap-1.5 rounded-xl bg-white text-slate-900 font-bold hover:opacity-90 transition shadow-sm ${
                    compactPad ? 'px-3 py-1.5 text-[11px]' : 'px-5 py-2.5 text-xs sm:text-sm'
                  }`}
                >
                  <span>{block.buttonText}</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  // Default: 'callout'
  return (
    <section
      data-nj-rendered-block={block.id}
      className={wrapCls}
    >
      <div
        style={{
          backgroundColor: bg,
          color: fg,
          borderRadius: radius,
          ...(py && !isFreeMode ? { paddingTop: py, paddingBottom: py } : {}),
          ...(minH && !isFreeMode ? { minHeight: minH } : {}),
          ...(isFreeMode ? { height: '100%', overflow: 'auto' } : {}),
          ...(maxW && !isFreeMode ? { maxWidth: maxW, marginLeft: 'auto', marginRight: 'auto' } : {}),
        }}
        className={`${compactPad ? 'p-3.5 gap-3' : 'p-6 sm:p-8 gap-6'} shadow-md border border-white/10 flex flex-col ${
          isCentered ? 'items-center text-center' : 'md:flex-row items-start md:items-center justify-between'
        } ${previewRing}`}
      >
        <div className={`space-y-2 max-w-2xl ${isCentered ? 'flex flex-col items-center' : ''}`}>
          <div className="flex flex-wrap items-center gap-2">
            {previewBadge}
            {block.badge && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/15">
                <Sparkles size={11} />
                <span>{block.badge}</span>
              </span>
            )}
          </div>
          <h3 className="font-serif font-extrabold text-xl sm:text-2xl leading-snug">
            {block.title || 'New Editorial Callout'}
          </h3>
          {block.subtitle && (
            <p className="text-xs sm:text-sm opacity-90 leading-relaxed">{block.subtitle}</p>
          )}
        </div>
        {block.buttonText && (
          <Link
            href={safeHref(block.buttonHref)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-slate-900 font-bold text-xs sm:text-sm hover:opacity-90 transition shrink-0 shadow-sm"
          >
            <span>{block.buttonText}</span>
            <ArrowRight size={15} />
          </Link>
        )}
      </div>
    </section>
  );
}

interface HoveredSectionInfo {
  key: string;
  label: string;
  rect: { top: number; left: number; width: number; height: number };
}

interface HoveredElementInfo {
  key: string;
  sectionKey: string;
  tagName: string;
  label: string;
  rect: { top: number; left: number; width: number; height: number };
}

interface DrawRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export default function StorefrontRuntime({
  theme,
  children,
}: {
  theme: ThemeConfig;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const searchParams = useSearchParams();
  const { draftBlock, selectedSectionKey, selectedElementKey, studioMode } = useTheme();
  const isAdmin = pathname.startsWith('/admin');
  const [persistedIframePreview, setPersistedIframePreview] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let inIframe = false;
    try {
      inIframe = window.self !== window.top;
    } catch {
      inIframe = true;
    }
    if (!inIframe) {
      setPersistedIframePreview(false);
      return;
    }
    if (searchParams?.get('customize') === '1') {
      try {
        sessionStorage.setItem('nj_studio_preview', '1');
      } catch {}
      setPersistedIframePreview(true);
    } else {
      try {
        setPersistedIframePreview(sessionStorage.getItem('nj_studio_preview') === '1');
      } catch {}
    }
  }, [searchParams, pathname]);

  const isPreview = searchParams?.get('customize') === '1' || persistedIframePreview;

  useEffect(() => {
    if (!isPreview || isAdmin) return;
    const root = document.documentElement;
    root.setAttribute('data-studio-preview', '');
    return () => { root.removeAttribute('data-studio-preview'); };
  }, [isPreview, isAdmin]);

  const pageOverride = theme.pageOverrides?.[pathname];
  const hidden = !isAdmin && isRouteHidden(pathname, theme.hiddenPages);

  const [slotMap, setSlotMap] = useState<Record<string, HTMLElement>>({});
  const [hoveredSection, setHoveredSection] = useState<HoveredSectionInfo | null>(null);
  const [selectedSectionRect, setSelectedSectionRect] = useState<HoveredSectionInfo | null>(null);
  const [selectedFreeBlockId, setSelectedFreeBlockId] = useState<string | null>(null);
  const [hoveredElement, setHoveredElement] = useState<HoveredElementInfo | null>(null);
  const [drawBox, setDrawBox] = useState<DrawRect | null>(null);

  const sectionElementsRef = useRef<Map<string, HTMLElement>>(new Map());
  const drawStartRef = useRef<{ x: number; y: number } | null>(null);
  const resizeDragRef = useRef<{ sectionKey: string } | null>(null);

  useEffect(() => {
    if (hidden && !isPreview) {
      router.replace('/');
    }
  }, [hidden, isPreview, router]);

  // Subpage Route Sync in ?customize=1
  useEffect(() => {
    if (!isAdmin && isPreview) {
      postStudioEvent({
        type: 'STUDIO_ROUTE_CHANGED',
        pathname,
      });
      setHoveredSection(null);
      setHoveredElement(null);
    }
  }, [isAdmin, isPreview, pathname]);

  // Compute effective theme with per-page palette overrides
  const effectiveTheme = useMemo(() => {
    if (!pageOverride) return theme;
    return normalizeTheme({
      ...theme,
      ...(pageOverride.backgroundColor ? { backgroundColor: pageOverride.backgroundColor } : {}),
      ...(pageOverride.surfaceColor ? { surfaceColor: pageOverride.surfaceColor } : {}),
      ...(pageOverride.softBgColor ? { softBgColor: pageOverride.softBgColor } : {}),
      ...(pageOverride.navyColor ? { navyColor: pageOverride.navyColor } : {}),
      ...(pageOverride.accentColor
        ? { primaryColor: pageOverride.accentColor, accentColor: pageOverride.accentColor }
        : {}),
      ...(pageOverride.secondaryColor ? { secondaryColor: pageOverride.secondaryColor } : {}),
    });
  }, [theme, pageOverride]);

  // Apply per-page palette vars dynamically and restore global vars on other routes
  useEffect(() => {
    if (isAdmin || typeof document === 'undefined') return;
    const root = document.documentElement;
    const surfaceVars = resolveSurfaceThemeVars(effectiveTheme);
    Object.entries(surfaceVars).forEach(([k, v]) => {
      root.style.setProperty(k, v);
    });
    if (document.body) {
      document.body.style.backgroundColor = effectiveTheme.backgroundColor;
    }
  }, [isAdmin, pathname, effectiveTheme]);

  // Discover sections + individual elements, apply sectionOverrides & elementOverrides, create portal slots
  useEffect(() => {
    if (isAdmin || typeof document === 'undefined') return;

    const syncSectionsElementsAndSlots = () => {
      const mainEl = document.querySelector('main');
      if (!mainEl) return;

      const discovered: Array<{ el: HTMLElement; key: string; label: string }> = [];
      let idx = 0;

      Array.from(mainEl.children).forEach((child) => {
        if (!(child instanceof HTMLElement)) return;
        if (child.hasAttribute('data-nj-block-slot')) return;
        const key =
          child.getAttribute('data-nj-section-key') ||
          child.getAttribute('data-section') ||
          child.id ||
          `section-${idx}`;
        child.setAttribute('data-nj-section-key', key);
        const label = deriveSectionLabel(child, key, idx);
        child.setAttribute('data-nj-section-label', label);
        discovered.push({ el: child, key, label });
        idx += 1;
      });

      const taggedExternals = document.querySelectorAll<HTMLElement>(
        'header[data-nj-section], footer[data-nj-section]'
      );
      taggedExternals.forEach((ext) => {
        const key = ext.getAttribute('data-nj-section') || ext.tagName.toLowerCase();
        ext.setAttribute('data-nj-section-key', key);
        const label = ext.getAttribute('data-nj-section-label') || key;
        discovered.push({ el: ext, key, label });
      });

      const nextMap = new Map<string, HTMLElement>();
      let hasOrderOverride = false;

      discovered.forEach(({ el, key }) => {
        nextMap.set(key, el);
        const compositeKey = `${pathname}::${key}`;
        const ov = theme.sectionOverrides?.[compositeKey] || theme.sectionOverrides?.[key];

        if (ov) {
          el.style.display = ov.hidden ? (isPreview ? '' : 'none') : '';
          el.style.opacity = ov.hidden && isPreview ? '0.35' : '';
          el.style.backgroundColor = ov.backgroundColor || '';
          el.style.color = ov.textColor || '';
          if (ov.paddingY) {
            el.style.paddingTop = ov.paddingY;
            el.style.paddingBottom = ov.paddingY;
          } else {
            el.style.paddingTop = '';
            el.style.paddingBottom = '';
          }
          applySectionHeight(el, ov.minHeight || '');
          el.style.maxWidth = ov.maxWidth || '';
          if (ov.maxWidth) {
            el.style.marginLeft = 'auto';
            el.style.marginRight = 'auto';
          } else {
            el.style.marginLeft = '';
            el.style.marginRight = '';
          }
          el.style.borderRadius = ov.borderRadius || '';
          if (typeof ov.order === 'number') {
            el.style.order = String(ov.order);
            hasOrderOverride = true;
          } else {
            el.style.order = '';
          }
        } else {
          el.style.display = '';
          el.style.opacity = '';
          el.style.backgroundColor = '';
          el.style.color = '';
          el.style.paddingTop = '';
          el.style.paddingBottom = '';
          applySectionHeight(el, '');
          el.style.maxWidth = '';
          el.style.marginLeft = '';
          el.style.marginRight = '';
          el.style.borderRadius = '';
          el.style.order = '';
        }
      });

      if (mainEl instanceof HTMLElement) {
        if (hasOrderOverride) {
          mainEl.style.display = 'flex';
          mainEl.style.flexDirection = 'column';
        } else {
          mainEl.style.display = '';
          mainEl.style.flexDirection = '';
        }
      }

      sectionElementsRef.current = nextMap;

      // Discover individual content elements inside <main> and apply elementOverrides
      const elCandidates = mainEl.querySelectorAll<HTMLElement>(
        'h1, h2, h3, h4, p, a, button, [data-card], article'
      );
      let elIdx = 0;
      elCandidates.forEach((el) => {
        if (el.closest('[data-nj-block-slot]')) return;
        const parentSec = el.closest('[data-nj-section-key]') as HTMLElement | null;
        const secKey = parentSec?.getAttribute('data-nj-section-key') || 'main';
        const tag = el.tagName.toLowerCase();
        const existingKey = el.getAttribute('data-nj-el-key');
        const elKey = existingKey || `${secKey}__${tag}-${elIdx}`;
        if (!existingKey) {
          el.setAttribute('data-nj-el-key', elKey);
        }
        const rawText = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!el.getAttribute('data-nj-el-label')) {
          el.setAttribute(
            'data-nj-el-label',
            rawText ? rawText.slice(0, 32) : `${tag.toUpperCase()} #${elIdx + 1}`
          );
        }
        elIdx += 1;

        const elOv =
          theme.elementOverrides?.[`${pathname}::${elKey}`] ||
          theme.elementOverrides?.[`*::${elKey}`];

        if (elOv) {
          if (typeof elOv.text === 'string' && isSafeTextLeaf(el)) {
            if (!el.hasAttribute('data-nj-orig-text')) {
              el.setAttribute('data-nj-orig-text', el.textContent || '');
            }
            el.textContent = elOv.text;
          } else if (elOv.text === undefined && el.hasAttribute('data-nj-orig-text')) {
            el.textContent = el.getAttribute('data-nj-orig-text') || '';
            el.removeAttribute('data-nj-orig-text');
          }

          el.style.color = elOv.color || '';
          el.style.backgroundColor = elOv.backgroundColor || '';
          el.style.fontSize = elOv.fontSize || '';
          el.style.fontWeight = elOv.fontWeight || '';
          el.style.padding = elOv.padding || '';
          el.style.borderRadius = elOv.borderRadius || '';
          if (elOv.hidden) {
            el.style.display = isPreview ? '' : 'none';
            el.style.opacity = isPreview ? '0.3' : '';
          } else {
            el.style.display = '';
            el.style.opacity = '';
          }
        } else {
          if (el.hasAttribute('data-nj-orig-text')) {
            el.textContent = el.getAttribute('data-nj-orig-text') || '';
            el.removeAttribute('data-nj-orig-text');
          }
          el.style.color = '';
          el.style.backgroundColor = '';
          el.style.fontSize = '';
          el.style.fontWeight = '';
          el.style.padding = '';
          el.style.borderRadius = '';
          el.style.display = '';
          el.style.opacity = '';
        }
      });

      // Ensure adjacent portal slot containers exist for targeted blocks
      const activeBlocks: CustomUiBlock[] = [
        ...(theme.customBlocks || []).filter(
          (b) => b.visible && (b.pagePath === '*' || b.pagePath === pathname)
        ),
        ...(isPreview &&
        draftBlock &&
        (draftBlock.pagePath === '*' || draftBlock.pagePath === pathname)
          ? [draftBlock]
          : []),
      ];

      const neededSlots = new Set<string>();
      for (const blk of activeBlocks) {
        const target = blk.placementTarget || blk.position || 'bottom';
        if (target.startsWith('before:') || target.startsWith('after:')) {
          neededSlots.add(target);
        }
      }

      const nextSlots: Record<string, HTMLElement> = {};
      neededSlots.forEach((slotKey) => {
        const colonIdx = slotKey.indexOf(':');
        const dir = slotKey.slice(0, colonIdx);
        const secKey = slotKey.slice(colonIdx + 1);
        const targetEl = nextMap.get(secKey);
        if (!targetEl || !targetEl.parentElement) return;

        let slotEl = targetEl.parentElement.querySelector<HTMLElement>(
          `[data-nj-block-slot="${slotKey}"]`
        );
        if (!slotEl) {
          slotEl = document.createElement('div');
          slotEl.setAttribute('data-nj-block-slot', slotKey);
          slotEl.style.width = '100%';
          if (dir === 'before') {
            targetEl.parentElement.insertBefore(slotEl, targetEl);
          } else {
            targetEl.parentElement.insertBefore(slotEl, targetEl.nextSibling);
          }
        }
        nextSlots[slotKey] = slotEl;
      });

      mainEl.querySelectorAll<HTMLElement>('[data-nj-block-slot]').forEach((el) => {
        const k = el.getAttribute('data-nj-block-slot') || '';
        if (!neededSlots.has(k)) {
          el.remove();
        }
      });

      setSlotMap(nextSlots);

      if (isPreview) {
        postStudioEvent({
          type: 'STUDIO_SECTIONS_DISCOVERED',
          pagePath: pathname,
          sections: discovered.map((d) => ({ key: d.key, label: d.label })),
        });
      }
    };

    syncSectionsElementsAndSlots();
    const timer = setTimeout(syncSectionsElementsAndSlots, 250);
    return () => clearTimeout(timer);
  }, [
    isAdmin,
    isPreview,
    pathname,
    theme.sectionOverrides,
    theme.elementOverrides,
    theme.customBlocks,
    draftBlock,
  ]);

  // Mouse-driven hover & click selection for 'section' and 'element' modes in ?customize=1
  useEffect(() => {
    if (isAdmin || !isPreview || studioMode === 'draw-box' || typeof document === 'undefined') {
      setHoveredSection(null);
      setHoveredElement(null);
      return;
    }

    const updateSectionRect = (el: HTMLElement, key: string, label: string) => {
      const r = el.getBoundingClientRect();
      setHoveredSection({
        key,
        label,
        rect: { top: r.top, left: r.left, width: r.width, height: r.height },
      });
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (resizeDragRef.current) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-nj-section-toolbar]') || target.closest('[data-nj-element-toolbar]')) return;

      if (studioMode === 'element') {
        setHoveredSection(null);
        const elMatch = target.closest('[data-nj-el-key]') as HTMLElement | null;
        if (!elMatch) {
          setHoveredElement(null);
          return;
        }
        const key = elMatch.getAttribute('data-nj-el-key') || '';
        const label = elMatch.getAttribute('data-nj-el-label') || elMatch.tagName.toLowerCase();
        const secEl = elMatch.closest('[data-nj-section-key]') as HTMLElement | null;
        const sectionKey = secEl?.getAttribute('data-nj-section-key') || 'main';
        const r = elMatch.getBoundingClientRect();
        setHoveredElement({
          key,
          sectionKey,
          tagName: elMatch.tagName.toLowerCase(),
          label,
          rect: { top: r.top, left: r.left, width: r.width, height: r.height },
        });
        return;
      }

      setHoveredElement(null);
      if (target.closest('[data-ad-slot], [data-nj-free-block]')) {
        setHoveredSection(null);
        return;
      }
      const secEl = target.closest('[data-nj-section-key]') as HTMLElement | null;
      if (!secEl) return;
      const key = secEl.getAttribute('data-nj-section-key') || '';
      const label = secEl.getAttribute('data-nj-section-label') || key;
      if (!key) return;
      updateSectionRect(secEl, key, label);
    };

    const handleScroll = () => {
      if (studioMode === 'section' && hoveredSection) {
        const el = sectionElementsRef.current.get(hoveredSection.key);
        if (el) {
          updateSectionRect(el, hoveredSection.key, hoveredSection.label);
        }
      }
    };

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        !target ||
        target.closest('[data-nj-section-toolbar]') ||
        target.closest('[data-nj-element-toolbar]') ||
        target.closest('[data-ad-slot]') ||
        target.closest('[data-nj-free-block]')
      ) {
        return;
      }

      if (studioMode === 'element') {
        const elMatch = target.closest('[data-nj-el-key]') as HTMLElement | null;
        if (!elMatch) return;
        e.preventDefault();
        e.stopPropagation();
        const elementKey = elMatch.getAttribute('data-nj-el-key') || '';
        const label = elMatch.getAttribute('data-nj-el-label') || elementKey;
        const secEl = elMatch.closest('[data-nj-section-key]') as HTMLElement | null;
        const sectionKey = secEl?.getAttribute('data-nj-section-key') || 'main';
        const currentText = isSafeTextLeaf(elMatch)
          ? (elMatch.textContent || '').replace(/\s+/g, ' ').trim()
          : '';
        postStudioEvent({
          type: 'STUDIO_SELECT_ELEMENT',
          pagePath: pathname,
          elementKey,
          sectionKey,
          tagName: elMatch.tagName.toLowerCase(),
          label,
          currentText,
        });
        return;
      }

      const secEl = target.closest('[data-nj-section-key]') as HTMLElement | null;
      if (!secEl) return;
      const key = secEl.getAttribute('data-nj-section-key') || '';
      const label = secEl.getAttribute('data-nj-section-label') || key;
      if (key) {
        postStudioEvent({
          type: 'STUDIO_SELECT_SECTION',
          sectionKey: key,
          label,
          pagePath: pathname,
        });
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'z' && !e.shiftKey) {
          e.preventDefault();
          postStudioEvent({ type: 'STUDIO_KEY_UNDO' });
        } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
          e.preventDefault();
          postStudioEvent({ type: 'STUDIO_KEY_REDO' });
        }
      }
    };

    document.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('click', handleClick, true);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('click', handleClick, true);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAdmin, isPreview, studioMode, pathname, hoveredSection?.key]);

  // Keep clicked section rect updated when selectedSectionKey changes or page scrolls
  useEffect(() => {
    if (!isPreview || !selectedSectionKey) {
      setSelectedSectionRect(null);
      return;
    }
    const syncSelectedRect = () => {
      const el = sectionElementsRef.current.get(selectedSectionKey);
      if (!el) return;
      const r = el.getBoundingClientRect();
      const label = el.getAttribute('data-nj-section-label') || selectedSectionKey;
      setSelectedSectionRect({
        key: selectedSectionKey,
        label,
        rect: { top: r.top, left: r.left, width: r.width, height: r.height },
      });
    };
    syncSelectedRect();
    const observer = new ResizeObserver(syncSelectedRect);
    const selected = sectionElementsRef.current.get(selectedSectionKey);
    if (selected) observer.observe(selected);
    observer.observe(document.body);
    window.addEventListener('scroll', syncSelectedRect, { passive: true });
    window.addEventListener('resize', syncSelectedRect);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', syncSelectedRect);
      window.removeEventListener('resize', syncSelectedRect);
    };
  }, [isPreview, selectedSectionKey, theme, pathname]);

  if (isAdmin) {
    return <>{children}</>;
  }

  if (hidden && !isPreview) {
    return null;
  }

  const allBlocks: Array<{ block: CustomUiBlock; isDraft: boolean }> = [
    ...(theme.customBlocks || [])
      .filter((b) => b.visible && (b.pagePath === '*' || b.pagePath === pathname))
      .map((block) => ({ block, isDraft: false })),
    ...(isPreview &&
    draftBlock &&
    (draftBlock.pagePath === '*' || draftBlock.pagePath === pathname)
      ? [{ block: draftBlock, isDraft: true }]
      : []),
  ];

  const freeBlocks = allBlocks.filter(({ block }) => block.placementMode === 'free');
  const flowBlocks = allBlocks.filter(({ block }) => block.placementMode !== 'free');

  const topBlocks = flowBlocks.filter(({ block }) => {
    const target = block.placementTarget || block.position || 'bottom';
    return target === 'top';
  });

  const slottedBlocks = new Map<string, Array<{ block: CustomUiBlock; isDraft: boolean }>>();
  const bottomBlocks: Array<{ block: CustomUiBlock; isDraft: boolean }> = [];

  for (const item of flowBlocks) {
    const target = item.block.placementTarget || item.block.position || 'bottom';
    if (target === 'top') continue;
    if ((target.startsWith('before:') || target.startsWith('after:')) && slotMap[target]) {
      const list = slottedBlocks.get(target) || [];
      list.push(item);
      slottedBlocks.set(target, list);
    } else {
      bottomBlocks.push(item);
    }
  }

  const activeOverlaySection = studioMode === 'section' ? selectedSectionRect : null;
  const activeCompositeKey = activeOverlaySection ? `${pathname}::${activeOverlaySection.key}` : '';
  const activeOv = activeOverlaySection
    ? theme.sectionOverrides?.[activeCompositeKey] || theme.sectionOverrides?.[activeOverlaySection.key]
    : undefined;
  const isSelected = Boolean(
    activeOverlaySection && selectedSectionKey === activeOverlaySection.key
  );

  // Keep drag feedback local to the iframe. Commit one history entry on release.
  const startSectionResize = (e: React.PointerEvent<HTMLDivElement>, vertical: boolean) => {
    if (!activeOverlaySection || !e.isPrimary || e.button !== 0 || resizeDragRef.current) return;
    const sectionKey = activeOverlaySection.key;
    const el = sectionElementsRef.current.get(sectionKey);
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    const handle = e.currentTarget;
    const id = e.pointerId;
    const start = el.getBoundingClientRect();
    const origin = vertical ? e.clientY : e.clientX;
    const oldStyle = el.style.cssText;
    const wasSized = el.hasAttribute('data-sized');
    const oldSelection = document.body.style.userSelect;
    const oldCursor = document.body.style.cursor;
    const space = document.querySelector<HTMLElement>('[data-studio-resize-space]');
    const oldSpace = space?.offsetHeight || 0;
    const oldHeight = document.documentElement.scrollHeight;
    const oldScroll = window.scrollY;
    let value = '';
    resizeDragRef.current = { sectionKey };
    handle.setPointerCapture(id);
    document.body.style.userSelect = 'none';
    document.body.style.cursor = vertical ? 'ns-resize' : 'ew-resize';

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      const delta = (vertical ? ev.clientY : ev.clientX) - origin;
      if (!delta && !value) return;
      if (vertical) {
        value = Math.round(Math.max(60, Math.min(3000, start.height + delta))) + 'px';
        applySectionHeight(el, value);
      } else {
        // Both margins change when resizing a centered section.
        value = Math.round(Math.max(320, Math.min(document.documentElement.clientWidth, start.width + 2 * delta))) + 'px';
        el.style.maxWidth = value;
        el.style.marginLeft = el.style.marginRight = 'auto';
      }
      if (space) {
        // Fractional zoom rounds scrollHeight and viewport dimensions differently.
        const available = oldHeight - oldScroll - window.innerHeight;
        const shrink = start.height - el.getBoundingClientRect().height;
        space.style.height = Math.max(0, oldSpace + shrink - available + 8) + 'px';
        if (window.scrollY !== oldScroll) window.scrollTo(0, oldScroll);
      }
    };
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      handle.removeEventListener('lostpointercapture', end);
      resizeDragRef.current = null;
      document.body.style.userSelect = oldSelection;
      document.body.style.cursor = oldCursor;
      if (ev.type !== 'pointerup') {
        el.style.cssText = oldStyle;
        el.toggleAttribute('data-sized', wasSized);
        if (space) space.style.height = oldSpace + 'px';
        return;
      }
      if (value) postStudioEvent({
        type: 'STUDIO_RESIZE_SECTION', sectionKey, pagePath: pathname,
        ...(vertical ? {minHeight: value} : {maxWidth: value}),
      });
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
    handle.addEventListener('lostpointercapture', end);
  };

  // Free-placed block drag-to-move & corner-resize handlers
  const startFreeBlockDrag = (e: React.MouseEvent, block: CustomUiBlock, isDraft: boolean) => {
    if (!isPreview) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const origXPct = block.xPct ?? 10;
    const origYPx = block.yPx ?? 160;
    const vw = Math.max(1, window.innerWidth);
    document.body.style.userSelect = 'none';

    const onMove = (mv: MouseEvent) => {
      const dxPct = ((mv.clientX - startX) / vw) * 100;
      const dyPx = mv.clientY - startY;
      const nextXPct = Number(Math.max(0, Math.min(92, origXPct + dxPct)).toFixed(2));
      const nextYPx = Math.max(0, Math.round(origYPx + dyPx));
      postStudioEvent({
        type: 'STUDIO_MOVE_BLOCK',
        blockId: block.id,
        isDraft,
        xPct: nextXPct,
        yPx: nextYPx,
      });
    };

    const onUp = () => {
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startBlockAxisResize = (
    e: React.MouseEvent,
    block: CustomUiBlock,
    isDraft: boolean,
    axis: 'width' | 'height' | 'both'
  ) => {
    if (!isPreview) return;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const targetEl = (e.currentTarget as HTMLElement).parentElement;
    const rect = targetEl?.getBoundingClientRect();
    const origW = block.widthPx ?? (parseInt(block.maxWidth || '', 10) || Math.round(rect?.width || 720));
    const origH = block.heightPx ?? (parseInt(block.minHeight || '', 10) || Math.round(rect?.height || 180));
    document.body.style.userSelect = 'none';
    document.body.style.cursor = axis === 'width' ? 'ew-resize' : axis === 'height' ? 'ns-resize' : 'nwse-resize';

    const onMove = (mv: MouseEvent) => {
      const nextW =
        axis === 'width' || axis === 'both'
          ? Math.max(180, Math.min(1440, Math.round(origW + (mv.clientX - startX))))
          : origW;
      const nextH =
        axis === 'height' || axis === 'both'
          ? Math.max(60, Math.min(900, Math.round(origH + (mv.clientY - startY))))
          : origH;
      postStudioEvent({
        type: 'STUDIO_RESIZE_BLOCK',
        blockId: block.id,
        isDraft,
        ...(axis === 'width' || axis === 'both' ? { widthPx: nextW } : {}),
        ...(axis === 'height' || axis === 'both' ? { heightPx: nextH } : {}),
      });
    };

    const onUp = () => {
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const renderInteractiveBlock = (block: CustomUiBlock, isDraft: boolean) => {
    if (!isPreview) {
      return (
        <CustomBlockRenderer
          key={`${block.id}-${isDraft ? 'draft' : 'saved'}`}
          block={block}
          isDraftPreview={isDraft}
        />
      );
    }
    const isBlockActive = selectedFreeBlockId === block.id || isDraft;
    const wLabel = block.maxWidth || (block.widthPx ? `${block.widthPx}px` : 'Full');
    const hLabel = block.minHeight || (block.heightPx ? `${block.heightPx}px` : 'Auto');
    return (
      <div
        key={`${block.id}-${isDraft ? 'draft' : 'saved'}`}
        data-nj-slot-block={block.id}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedFreeBlockId(block.id);
        }}
        className={`relative group cursor-pointer ${
          isBlockActive ? 'ring-2 ring-emerald-500 rounded-xl' : 'hover:ring-1 hover:ring-emerald-400/60 rounded-xl'
        }`}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`absolute top-1.5 right-3 z-30 inline-flex items-center gap-1.5 bg-slate-900/95 text-white text-[10px] font-mono font-bold rounded-lg shadow-lg border border-white/15 px-2 py-1 select-none transition-opacity ${
            isBlockActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          <span className="text-emerald-300">{wLabel} × {hLabel}</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              postStudioEvent({ type: 'STUDIO_EDIT_BLOCK', blockId: block.id, isDraft });
            }}
            title="Customize this block in dock"
            className="p-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            <Pencil size={10} />
          </button>
          <button
            type="button"
            data-testid={`slot-block-delete-${block.id}`}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedFreeBlockId(null);
              postStudioEvent({ type: 'STUDIO_DELETE_BLOCK', blockId: block.id, isDraft });
            }}
            title="Delete this block"
            className="p-1 rounded bg-rose-600 hover:bg-rose-700 text-white"
          >
            <Trash2 size={10} />
          </button>
        </div>

        <div className="[&_a]:pointer-events-none">
          <CustomBlockRenderer block={block} isDraftPreview={isDraft} />
        </div>

        {isBlockActive && (
          <>
            <div
              data-testid={`block-drag-width-${block.id}`}
              onMouseDown={(e) => startBlockAxisResize(e, block, isDraft, 'width')}
              title="Drag horizontally to resize block width"
              className="absolute top-4 bottom-4 right-0 w-3 z-30 cursor-ew-resize flex items-center justify-center"
            >
              <div className="h-10 w-1.5 rounded-full bg-emerald-500 shadow-sm" />
            </div>
            <div
              data-testid={`block-drag-height-${block.id}`}
              onMouseDown={(e) => startBlockAxisResize(e, block, isDraft, 'height')}
              title="Drag vertically to resize block height"
              className="absolute bottom-0 left-6 right-6 h-3 z-30 cursor-ns-resize flex items-center justify-center"
            >
              <div className="w-12 h-1.5 rounded-full bg-emerald-500 shadow-sm" />
            </div>
          </>
        )}
      </div>
    );
  };

  // Draw-Box handlers: capture EXACT coordinates (xPct, yPx, widthPx, heightPx)
  const handleDrawMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    drawStartRef.current = { x: e.clientX, y: e.clientY };
    setDrawBox({ left: e.clientX, top: e.clientY, width: 0, height: 0 });
  };

  const handleDrawMouseMove = (e: React.MouseEvent) => {
    if (!drawStartRef.current) return;
    const sx = drawStartRef.current.x;
    const sy = drawStartRef.current.y;
    setDrawBox({
      left: Math.min(sx, e.clientX),
      top: Math.min(sy, e.clientY),
      width: Math.abs(e.clientX - sx),
      height: Math.abs(e.clientY - sy),
    });
  };

  const handleDrawMouseUp = () => {
    if (!drawStartRef.current || !drawBox) {
      drawStartRef.current = null;
      setDrawBox(null);
      return;
    }
    const finalBox = { ...drawBox };
    drawStartRef.current = null;
    setDrawBox(null);

    if (finalBox.width < 24 || finalBox.height < 24) return;

    const vw = Math.max(1, window.innerWidth);
    const xPct = Number(Math.max(0, Math.min(90, (finalBox.left / vw) * 100)).toFixed(2));
    const yPx = Math.max(0, Math.round(finalBox.top + window.scrollY));
    const widthPx = Math.round(finalBox.width);
    const heightPx = Math.round(finalBox.height);

    postStudioEvent({
      type: 'STUDIO_DRAW_BOX_COMPLETE',
      pagePath: pathname,
      placementMode: 'free',
      xPct,
      yPx,
      widthPx,
      heightPx,
    });
  };

  return (
    <>
      {hidden && isPreview && (
        <div className="bg-amber-500 text-slate-950 text-[11px] font-bold text-center py-1 px-3 sticky top-0 z-[60]">
          PREVIEW MODE: This page is currently HIDDEN on the live website
        </div>
      )}

      {topBlocks.map(({ block, isDraft }) => renderInteractiveBlock(block, isDraft))}

      {children}

      {Array.from(slottedBlocks.entries()).map(([slotKey, items]) => {
        const container = slotMap[slotKey];
        if (!container) return null;
        return createPortal(
          <>
            {items.map(({ block, isDraft }) => renderInteractiveBlock(block, isDraft))}
          </>,
          container
        );
      })}

      {bottomBlocks.map(({ block, isDraft }) => renderInteractiveBlock(block, isDraft))}

      {isPreview && selectedSectionKey && <div key={selectedSectionKey} data-studio-resize-space aria-hidden="true" />}

      {/* Free-Placed Mouse-Drawn Blocks (Exact X/Y Position & Size — controls show on click) */}
      {freeBlocks.map(({ block, isDraft }) => {
        const isBlockActive = isPreview && (selectedFreeBlockId === block.id || isDraft);
        return (
          <div
            key={`free-${block.id}-${isDraft ? 'draft' : 'saved'}`}
            data-nj-free-block={block.id}
            onClick={(e) => {
              if (!isPreview) return;
              e.stopPropagation();
              setSelectedFreeBlockId(block.id);
            }}
            style={{
              position: 'absolute',
              left: `${Math.max(0, Math.min(92, block.xPct ?? 5))}%`,
              top: `${Math.max(0, block.yPx ?? 160)}px`,
              width: `min(${block.widthPx ?? 360}px, calc(100vw - 24px))`,
              height: `${block.heightPx ?? 140}px`,
              zIndex: isDraft ? 60 : 40,
            }}
            className={`group ${isPreview ? 'cursor-pointer' : ''} ${
              isBlockActive ? 'ring-2 ring-emerald-500 rounded-xl' : isPreview ? 'hover:ring-1 hover:ring-emerald-400/60 rounded-xl' : ''
            }`}
          >
            {isPreview && (
              <div
                onClick={(e) => e.stopPropagation()}
                className={`absolute top-1.5 right-1.5 z-30 inline-flex items-center gap-1 bg-slate-900/95 text-white text-[10px] font-mono font-bold rounded-lg shadow-lg border border-white/15 px-1.5 py-1 select-none transition-opacity ${
                  isBlockActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                }`}
              >
                <span
                  onMouseDown={(e) => startFreeBlockDrag(e, block, isDraft)}
                  title="Drag to move this box anywhere on the page"
                  className="cursor-move px-1 py-0.5 hover:text-emerald-300"
                >
                  ✥ {Math.round(block.widthPx ?? 360)}×{Math.round(block.heightPx ?? 140)}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    postStudioEvent({
                      type: 'STUDIO_EDIT_BLOCK',
                      blockId: block.id,
                      isDraft,
                    });
                  }}
                  title="Customize this block in dock"
                  className="p-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white"
                >
                  <Pencil size={10} />
                </button>
                <button
                  type="button"
                  data-testid={`free-block-delete-${block.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFreeBlockId(null);
                    postStudioEvent({
                      type: 'STUDIO_DELETE_BLOCK',
                      blockId: block.id,
                      isDraft,
                    });
                  }}
                  title="Delete this block"
                  className="p-1 rounded bg-rose-600 hover:bg-rose-700 text-white"
                >
                  <Trash2 size={10} />
                </button>
              </div>
            )}

            <div className={`w-full h-full overflow-hidden rounded-xl ${isPreview ? '[&_a]:pointer-events-none' : ''}`}>
              <CustomBlockRenderer block={block} isDraftPreview={isDraft} />
            </div>

            {isBlockActive && (
              <>
                <div
                  data-testid={`block-drag-width-${block.id}`}
                  onMouseDown={(e) => startBlockAxisResize(e, block, isDraft, 'width')}
                  title="Drag horizontally to resize block width"
                  className="absolute top-3 bottom-4 right-0 w-2.5 z-20 cursor-ew-resize flex items-center justify-center"
                >
                  <div className="h-8 w-1 rounded-full bg-emerald-500 shadow-xs" />
                </div>
                <div
                  data-testid={`block-drag-height-${block.id}`}
                  onMouseDown={(e) => startBlockAxisResize(e, block, isDraft, 'height')}
                  title="Drag vertically to resize block height"
                  className="absolute bottom-0 left-3 right-5 h-2.5 z-20 cursor-ns-resize flex items-center justify-center"
                >
                  <div className="w-8 h-1 rounded-full bg-emerald-500 shadow-xs" />
                </div>
                <div
                  onMouseDown={(e) => startBlockAxisResize(e, block, isDraft, 'both')}
                  title="Drag corner to resize box"
                  className="absolute -bottom-1.5 -right-1.5 w-4 h-4 rounded-full bg-emerald-600 border-2 border-white shadow-md cursor-nwse-resize z-20"
                />
              </>
            )}
          </div>
        );
      })}

      {/* Subtle Hover Guide Only (NO toolbar/resize until clicked!) */}
      {isPreview &&
        studioMode === 'section' &&
        hoveredSection &&
        hoveredSection.key !== selectedSectionKey &&
        hoveredSection.rect.height > 20 && (
          <div
            style={{
              position: 'fixed',
              top: Math.max(4, hoveredSection.rect.top),
              left: Math.max(4, hoveredSection.rect.left),
              width: Math.max(120, hoveredSection.rect.width - 8),
              height: Math.max(40, hoveredSection.rect.height),
              zIndex: 9985,
              pointerEvents: 'none',
            }}
            className="rounded-xl border border-dashed border-indigo-400/70"
          />
        )}

      {/* Mode 1: Clicked Section Customizer Overlay Toolbar (?customize=1 & section mode) */}
      {isPreview && activeOverlaySection && activeOverlaySection.rect.height > 20 && (
        <div
          data-nj-section-toolbar
          style={{
            position: 'fixed',
            top: activeOverlaySection.rect.top,
            left: Math.max(4, activeOverlaySection.rect.left),
            width: Math.max(120, activeOverlaySection.rect.width - 8),
            height: Math.max(40, activeOverlaySection.rect.height),
            zIndex: 9990,
            pointerEvents: 'none',
          }}
          className={`rounded-xl border-2 transition-colors ${
            isSelected
              ? 'border-emerald-500 shadow-[0_0_0_2px_rgba(16,185,129,0.28)]'
              : 'border-indigo-500/80'
          }`}
        >
          <div
            style={{ pointerEvents: 'auto' }}
            className="absolute top-2 left-2 right-2 flex flex-wrap items-center justify-between gap-1.5"
          >
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/95 text-white text-[10px] font-mono font-bold shadow-lg border border-white/15">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="truncate max-w-[160px]">{activeOverlaySection.label}</span>
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 bg-slate-900/95 p-1 rounded-lg shadow-xl border border-white/15 text-[10px] font-semibold text-white">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  postStudioEvent({
                    type: 'STUDIO_SELECT_SECTION',
                    sectionKey: activeOverlaySection.key,
                    label: activeOverlaySection.label,
                    pagePath: pathname,
                  });
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-500 transition"
              >
                <Palette size={11} />
                <span>Style</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  postStudioEvent({
                    type: 'STUDIO_INSERT_BLOCK_AT',
                    placementTarget: `before:${activeOverlaySection.key}`,
                    sectionKey: activeOverlaySection.key,
                    pagePath: pathname,
                  });
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 transition"
              >
                <Plus size={11} />
                <span>+ Block Above</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  postStudioEvent({
                    type: 'STUDIO_INSERT_BLOCK_AT',
                    placementTarget: `after:${activeOverlaySection.key}`,
                    sectionKey: activeOverlaySection.key,
                    pagePath: pathname,
                  });
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 transition"
              >
                <Plus size={11} />
                <span>+ Block Below</span>
              </button>
              <button
                type="button"
                title="Move Section Up"
                onClick={(e) => {
                  e.stopPropagation();
                  postStudioEvent({
                    type: 'STUDIO_SECTION_ACTION',
                    action: 'move-up',
                    sectionKey: activeOverlaySection.key,
                    pagePath: pathname,
                  });
                }}
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 transition"
              >
                <ArrowUp size={11} />
              </button>
              <button
                type="button"
                title="Move Section Down"
                onClick={(e) => {
                  e.stopPropagation();
                  postStudioEvent({
                    type: 'STUDIO_SECTION_ACTION',
                    action: 'move-down',
                    sectionKey: activeOverlaySection.key,
                    pagePath: pathname,
                  });
                }}
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 transition"
              >
                <ArrowDown size={11} />
              </button>
              <button
                type="button"
                title={activeOv?.hidden ? 'Show Section' : 'Hide Section'}
                onClick={(e) => {
                  e.stopPropagation();
                  postStudioEvent({
                    type: 'STUDIO_SECTION_ACTION',
                    action: 'toggle-hide',
                    sectionKey: activeOverlaySection.key,
                    pagePath: pathname,
                  });
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-rose-600 transition"
              >
                {activeOv?.hidden ? <Eye size={11} /> : <EyeOff size={11} />}
                <span>{activeOv?.hidden ? 'Show' : 'Hide'}</span>
              </button>
            </div>
          </div>

          <div
            style={{ pointerEvents: 'auto' }}
            onPointerDown={(e) => startSectionResize(e, true)}
            title="Drag vertically to resize section height"
            className="absolute touch-none bottom-0 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-mono font-bold shadow-lg border border-indigo-200 cursor-ns-resize inline-flex items-center gap-1 select-none"
          >
            <MoveVertical size={11} />
            <span>Resize ({Math.round(activeOverlaySection.rect.height)}px)</span>
          </div>

          <div
            style={{ pointerEvents: 'auto' }}
            onPointerDown={(e) => startSectionResize(e, false)}
            title="Drag horizontally to resize section width"
            className="absolute touch-none top-1/2 right-0 -translate-y-1/2 px-2.5 py-1 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-mono font-bold shadow-lg border border-indigo-200 cursor-ew-resize inline-flex items-center gap-1 select-none whitespace-nowrap"
          >
            <MoveHorizontal size={11} />
            <span>{Math.round(activeOverlaySection.rect.width)}px</span>
          </div>
        </div>
      )}

      {/* Mode 2: Individual Element Hover Highlight (?customize=1 & element mode) */}
      {isPreview && studioMode === 'element' && hoveredElement && (
        <div
          data-nj-element-toolbar
          style={{
            position: 'fixed',
            top: Math.max(2, hoveredElement.rect.top - 2),
            left: Math.max(2, hoveredElement.rect.left - 2),
            width: Math.max(24, hoveredElement.rect.width + 4),
            height: Math.max(20, hoveredElement.rect.height + 4),
            zIndex: 9992,
            pointerEvents: 'none',
          }}
          className={`rounded-lg border-2 border-dashed ${
            selectedElementKey === hoveredElement.key
              ? 'border-emerald-500 bg-emerald-500/10'
              : 'border-violet-500 bg-violet-500/10'
          }`}
        >
          <div className="absolute -top-6 left-0 px-2 py-0.5 rounded bg-violet-700 text-white text-[9px] font-mono font-bold shadow-md whitespace-nowrap flex items-center gap-1">
            <span className="uppercase">{hoveredElement.tagName}</span>
            <span className="opacity-75">•</span>
            <span className="max-w-[160px] truncate">{hoveredElement.label}</span>
          </div>
        </div>
      )}

      {/* Mode 3: Mouse Drag-to-Draw Box Canvas (?customize=1 & draw-box mode) */}
      {isPreview && studioMode === 'draw-box' && (
        <div
          data-nj-draw-overlay
          onMouseDown={handleDrawMouseDown}
          onMouseMove={handleDrawMouseMove}
          onMouseUp={handleDrawMouseUp}
          className="fixed inset-0 z-[9995] cursor-crosshair bg-emerald-500/5 select-none"
        >
          <div className="fixed top-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-slate-900/95 text-white text-[11px] font-mono font-bold shadow-lg border border-emerald-400/50 pointer-events-none">
            Drag anywhere on the page to draw a new UI block
          </div>

          {drawBox && drawBox.width > 4 && drawBox.height > 4 && (
            <div
              style={{
                position: 'fixed',
                left: drawBox.left,
                top: drawBox.top,
                width: drawBox.width,
                height: drawBox.height,
              }}
              className="border-2 border-dashed border-emerald-500 bg-emerald-500/15 rounded-xl pointer-events-none"
            >
              <span className="absolute -top-6 left-0 px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-mono font-bold shadow">
                {Math.round(drawBox.width)} × {Math.round(drawBox.height)} px
              </span>
            </div>
          )}
        </div>
      )}
    </>
  );
}
