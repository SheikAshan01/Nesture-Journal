'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTheme } from '@/components/common/ThemeProvider';
import { ExternalLink, Megaphone, Trash2, MoveDiagonal2 } from 'lucide-react';

const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|ogv|ogg|mkv|avi)(?:\?.*)?$/i;

function resolveVideoEmbedUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (host.includes('youtube.com')) {
      const vid = parsed.searchParams.get('v');
      if (vid && /^[a-zA-Z0-9_-]{6,20}$/.test(vid)) {
        return `https://www.youtube.com/embed/${vid}?autoplay=1&mute=1&controls=0&loop=1&playlist=${vid}`;
      }
    }
    if (host === 'youtu.be') {
      const vid = parsed.pathname.replace('/', '').trim();
      if (vid && /^[a-zA-Z0-9_-]{6,20}$/.test(vid)) {
        return `https://www.youtube.com/embed/${vid}?autoplay=1&mute=1&controls=0&loop=1&playlist=${vid}`;
      }
    }
    if (host.includes('vimeo.com')) {
      const vid = parsed.pathname.split('/').filter(Boolean).pop();
      if (vid && /^\d+$/.test(vid)) {
        return `https://player.vimeo.com/video/${vid}?autoplay=1&muted=1&loop=1`;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function isSafeHttpOrLocalUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  if (rawUrl.startsWith('/uploads/') || rawUrl.startsWith('/images/')) return true;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function postToStudio(payload: Record<string, any>) {
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(payload, window.location.origin);
    }
  } catch {}
  try {
    const bc = new BroadcastChannel('nesture_theme_channel');
    bc.postMessage(payload);
    bc.close();
  } catch {}
}

export function ArticleSideAdAside({
  slotKey,
  children,
}: {
  slotKey: 'left' | 'right';
  children: React.ReactNode;
}) {
  const { theme } = useTheme();
  const slot = theme.articleAds?.[slotKey];
  if (!slot || !slot.enabled) return null;
  const w = Math.max(140, Math.min(440, Number(slot.widthPx) || 240));

  return (
    <aside
      style={{ width: `${w}px` }}
      className="hidden lg:block flex-shrink-0 self-start lg:sticky lg:top-24 transition-[width] duration-75"
    >
      {children}
    </aside>
  );
}

export default function ArticleAdSlot({
  slotKey,
  className = '',
}: {
  slotKey: 'top' | 'left' | 'right';
  className?: string;
}) {
  const { theme } = useTheme();
  const searchParams = useSearchParams();
  const [inIframePreview, setInIframePreview] = useState(false);

  useEffect(() => {
    try {
      const inFrame = window.self !== window.top;
      if (inFrame && (searchParams?.get('customize') === '1' || sessionStorage.getItem('nj_studio_preview') === '1')) {
        setInIframePreview(true);
      }
    } catch {}
  }, [searchParams]);

  const isPreview = searchParams?.get('customize') === '1' || inIframePreview;

  const slot = theme.articleAds?.[slotKey];
  const [dragSize, setDragSize] = useState<{ w?: number; h?: number } | null>(null);
  const [dragPos, setDragPos] = useState<{ xPct: number; yPx: number } | null>(null);
  const [adSelected, setAdSelected] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isPreview || !adSelected) return;
    const onDocDown = (ev: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(ev.target as Node)) {
        setAdSelected(false);
      }
    };
    window.addEventListener('mousedown', onDocDown);
    return () => window.removeEventListener('mousedown', onDocDown);
  }, [isPreview, adSelected]);

  if (!slot || !slot.enabled) return null;

  const mediaUrl = (slot.mediaUrl || '').trim();
  const hasValidMedia = isSafeHttpOrLocalUrl(mediaUrl);

  if (!hasValidMedia && !isPreview) {
    return null;
  }

  const embedUrl = hasValidMedia ? resolveVideoEmbedUrl(mediaUrl) : null;
  const isVideo =
    hasValidMedia &&
    !embedUrl &&
    (slot.mediaType === 'video' || VIDEO_EXT_RE.test(mediaUrl));

  const safeClickUrl =
    slot.clickUrl && isSafeHttpOrLocalUrl(slot.clickUrl) ? slot.clickUrl : '';

  const baseHeight = Math.max(60, Math.min(1200, Number(slot.heightPx) || (slotKey === 'top' ? 140 : 460)));
  const baseWidth = Number(slot.widthPx) || (slotKey === 'top' ? 0 : 240);

  const effectiveHeight = dragSize?.h ?? baseHeight;
  const effectiveWidth = dragSize?.w ?? baseWidth;

  const sponsorLabel = (slot.sponsorLabel || '').trim();
  const fitClass = slotKey === 'top' ? 'object-cover' : slot.objectFit === 'cover' ? 'object-cover' : 'object-contain';

  const startMoveAd = (e: React.MouseEvent) => {
    if (!isPreview) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = boxRef.current?.getBoundingClientRect();
    const mainRect = boxRef.current?.closest('main')?.getBoundingClientRect();
    const containerW = Math.max(1, mainRect?.width || window.innerWidth);
    const containerLeft = mainRect?.left ?? 0;
    const containerTop = mainRect?.top ?? 0;
    const initialXPct =
      slot.placementMode === 'free' && typeof slot.xPct === 'number'
        ? slot.xPct
        : rect
        ? Number((((rect.left - containerLeft) / containerW) * 100).toFixed(2))
        : 2;
    const initialYPx =
      slot.placementMode === 'free' && typeof slot.yPx === 'number'
        ? slot.yPx
        : rect
        ? Math.max(0, Math.round(rect.top - containerTop))
        : 160;
    const startX = e.clientX;
    const startY = e.clientY;
    let latestX = initialXPct;
    let latestY = initialYPx;
    document.body.style.userSelect = 'none';

    const onMove = (ev: MouseEvent) => {
      latestX = Number(Math.max(0, Math.min(82, initialXPct + ((ev.clientX - startX) / containerW) * 100)).toFixed(2));
      latestY = Math.max(0, Math.round(initialYPx + (ev.clientY - startY)));
      setDragPos({ xPct: latestX, yPx: latestY });
      postToStudio({
        type: 'STUDIO_MOVE_AD',
        slotKey,
        xPct: latestX,
        yPx: latestY,
        widthPx: effectiveWidth > 0 ? effectiveWidth : Math.round(rect?.width || 240),
      });
    };

    const onUp = () => {
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      setDragPos(null);
      postToStudio({
        type: 'STUDIO_MOVE_AD',
        slotKey,
        xPct: latestX,
        yPx: latestY,
        widthPx: effectiveWidth > 0 ? effectiveWidth : Math.round(rect?.width || 240),
      });
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startDrag = (mode: 'height' | 'width' | 'corner', e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const startX = e.clientX;
    const startY = e.clientY;
    const rect = boxRef.current?.getBoundingClientRect();
    const initialW = effectiveWidth > 0 ? effectiveWidth : Math.round(rect?.width || 900);
    const initialH = effectiveHeight;

    let latestW = effectiveWidth;
    let latestH = initialH;

    const onMove = (ev: MouseEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      if (mode === 'height' || mode === 'corner') {
        latestH = Math.max(60, Math.min(1200, Math.round(initialH + dy)));
      }
      if (mode === 'width' || mode === 'corner') {
        const deltaW = slotKey === 'right' ? -dx : dx;
        const maxW = slotKey === 'top' ? 1400 : 440;
        const minW = slotKey === 'top' ? 280 : 140;
        latestW = Math.max(minW, Math.min(maxW, Math.round(initialW + deltaW)));
      }

      setDragSize({ w: latestW, h: latestH });
      postToStudio({
        type: 'STUDIO_RESIZE_AD',
        slotKey,
        widthPx: latestW,
        heightPx: latestH,
      });
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      setDragSize(null);
      postToStudio({
        type: 'STUDIO_RESIZE_AD',
        slotKey,
        widthPx: latestW,
        heightPx: latestH,
      });
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const isFreeAd = slot.placementMode === 'free' || dragPos !== null;
  const freeXPct = dragPos?.xPct ?? slot.xPct ?? (slotKey === 'right' ? 80 : 2);
  const freeYPx = dragPos?.yPx ?? slot.yPx ?? 0;

  const isSideAd = slotKey !== 'top';
  const isAutoHeightSide = isSideAd && hasValidMedia && !embedUrl && dragSize === null && slot.objectFit !== 'cover';
  const clampedYPx = isSideAd && isFreeAd ? Math.max(0, Math.min(1200, Math.round(freeYPx))) : 0;
  const rawDx =
    slotKey === 'left'
      ? Math.max(-48, Math.min(0, Math.round((freeXPct - 4) * 6)))
      : Math.max(0, Math.min(48, Math.round((freeXPct - 76) * 6)));

  const containerStyle: React.CSSProperties = {
    ...(slotKey === 'top'
      ? ({ '--ad-h': `${effectiveHeight}px` } as React.CSSProperties)
      : { height: isAutoHeightSide ? 'auto' : `${effectiveHeight}px` }),
    backgroundColor: isSideAd && hasValidMedia ? 'transparent' : slot.bgColor || '#F8FAFC',
    ...(isSideAd && isFreeAd
      ? ({
          '--ad-y': `${clampedYPx}px`,
          '--ad-dx': `${rawDx}px`,
        } as React.CSSProperties)
      : {}),
  };

  const freeResponsiveClass =
    isSideAd && isFreeAd
      ? 'lg:mt-[var(--ad-y)] lg:translate-x-[var(--ad-dx)] transition-[margin,transform] duration-75'
      : '';
  const topResponsiveHeightClass =
    slotKey === 'top' ? 'h-[max(76px,min(var(--ad-h),38vw))] sm:h-[var(--ad-h)]' : '';

  const frameChromeClass =
    isSideAd && hasValidMedia
      ? 'border-0 shadow-none bg-transparent'
      : 'border border-slate-200/90 shadow-xs';

  const innerContent = (
    <div
      ref={boxRef}
      style={containerStyle}
      data-ad-slot={slotKey}
      onMouseDown={(e) => {
        if (!isPreview || !adSelected || !isSideAd) return;
        const targetEl = e.target as HTMLElement | null;
        if (targetEl?.closest('button, [data-testid^="ad-drag-"]')) return;
        startMoveAd(e);
      }}
      onClick={(e) => {
        if (!isPreview) return;
        e.preventDefault();
        e.stopPropagation();
        setAdSelected(true);
      }}
      className={`relative w-full rounded-2xl overflow-hidden ${frameChromeClass} ${freeResponsiveClass} ${topResponsiveHeightClass} group ${
        isPreview && adSelected ? 'ring-2 ring-emerald-500 shadow-lg cursor-move' : isPreview ? 'cursor-pointer hover:ring-1 hover:ring-emerald-400/60' : ''
      } ${className}`}
    >
      {/* Sponsored Tag (Only renders when sponsorLabel is non-empty!) */}
      {sponsorLabel.length > 0 && (
        <span
          data-testid={`ad-badge-${slotKey}`}
          className="absolute top-2 left-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900/75 text-white text-[10px] font-bold uppercase tracking-wider backdrop-blur-xs"
        >
          <Megaphone size={10} />
          <span>{sponsorLabel}</span>
        </span>
      )}

      {safeClickUrl && !isPreview && (
        <span className="absolute top-2 right-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/90 text-slate-800 text-[10px] font-bold shadow-xs opacity-90 group-hover:opacity-100 transition">
          <span>Visit</span>
          <ExternalLink size={10} />
        </span>
      )}

      {/* Studio Mouse Controls: ONLY shown when clicked! */}
      {isPreview && adSelected && (
        <>
          <div className="absolute bottom-3 left-2 right-2 z-30 flex flex-wrap items-center justify-between gap-1">
            {isSideAd && (
              <button
                type="button"
                data-testid={`ad-move-${slotKey}`}
                onMouseDown={startMoveAd}
                className="px-2 py-1 rounded-md bg-slate-900/90 text-white text-[10px] font-mono font-bold cursor-move shadow-sm border border-white/15"
                title="Drag to move this Ad vertically or outward"
              >
                ✥ Move
              </button>
            )}
            <div className="flex items-center gap-1 ml-auto">
              <span className="px-2 py-0.5 rounded-md bg-slate-900/85 text-emerald-300 text-[10px] font-mono font-bold shadow-sm">
                {effectiveWidth > 0 ? `${effectiveWidth}px` : 'Full'} × {effectiveHeight}px
              </span>
              <button
                type="button"
                data-testid={`ad-canvas-delete-${slotKey}`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  postToStudio({ type: 'STUDIO_DELETE_AD', slotKey });
                }}
                className="p-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition"
                title="Delete this Ad"
              >
                <Trash2 size={11} />
              </button>
            </div>
          </div>

          {/* Bottom Height Drag Handle */}
          <div
            data-testid={`ad-drag-height-${slotKey}`}
            onMouseDown={(e) => startDrag('height', e)}
            title="Drag vertically with mouse to resize ad height"
            className="absolute bottom-0 left-3 right-6 h-2.5 z-30 cursor-ns-resize flex items-center justify-center group/h"
          >
            <div className="w-12 h-1 rounded-full bg-emerald-500/75 group-hover/h:bg-emerald-400 shadow-xs" />
          </div>

          {/* Side Width & Corner Drag Handles (Left & Right Sidebar Ads Only; Top stays full-width) */}
          {slotKey !== 'top' && (
            <>
              <div
                data-testid={`ad-drag-width-${slotKey}`}
                onMouseDown={(e) => startDrag('width', e)}
                title="Drag horizontally with mouse to resize ad width"
                className={`absolute top-8 bottom-6 ${
                  slotKey === 'right' ? 'left-0' : 'right-0'
                } w-2.5 z-30 cursor-ew-resize flex items-center justify-center group/w`}
              >
                <div className="h-12 w-1 rounded-full bg-emerald-500/75 group-hover/w:bg-emerald-400 shadow-xs" />
              </div>

              <button
                type="button"
                data-testid={`ad-drag-corner-${slotKey}`}
                onMouseDown={(e) => startDrag('corner', e)}
                title="Drag corner with mouse to resize width & height"
                className="absolute bottom-1 right-1 z-30 w-5 h-5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center cursor-nwse-resize shadow-md"
              >
                <MoveDiagonal2 size={11} />
              </button>
            </>
          )}
        </>
      )}

      {!hasValidMedia ? (
        <div className="w-full h-full flex flex-col items-center justify-center text-center p-4 border-2 border-dashed border-emerald-400/60 bg-emerald-50/40 text-slate-600">
          <Megaphone size={20} className="text-emerald-600 mb-1.5" />
          <div className="text-xs font-bold text-slate-800">
            {slotKey === 'top'
              ? 'Top Banner Ad Slot'
              : slotKey === 'left'
              ? 'Left Sidebar Ad Slot'
              : 'Right Sidebar Ad Slot'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Upload an image or video in the Ads tab to run here
          </div>
        </div>
      ) : embedUrl ? (
        <iframe
          src={embedUrl}
          title={slot.title || 'Sponsored Video'}
          className="w-full h-full border-0"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      ) : isVideo ? (
        <div className="relative w-full h-full overflow-hidden">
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
            onPlay={(e) => {
              e.currentTarget.muted = true;
              e.currentTarget.volume = 0;
            }}
            onVolumeChange={(e) => {
              if (!e.currentTarget.muted || e.currentTarget.volume !== 0) {
                e.currentTarget.muted = true;
                e.currentTarget.volume = 0;
              }
            }}
            className={`${isAutoHeightSide ? 'w-full h-auto block' : `w-full h-full ${fitClass}`} scale-[1.06] origin-center`}
          />
        </div>
      ) : (
        <img
          src={mediaUrl}
          alt={slot.title || 'Sponsored Advertisement'}
          className={isAutoHeightSide ? 'w-full h-auto block' : `w-full h-full ${fitClass}`}
        />
      )}
    </div>
  );

  if (safeClickUrl && !isVideo && !embedUrl && !isPreview) {
    return (
      <a
        href={safeClickUrl}
        target="_blank"
        rel="noopener noreferrer sponsored"
        className="block w-full"
        aria-label={slot.title || 'Sponsored Ad'}
      >
        {innerContent}
      </a>
    );
  }

  return innerContent;
}
