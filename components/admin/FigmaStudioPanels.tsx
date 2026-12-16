'use client';

import React, { useState, useEffect } from 'react';
import {
  Eye,
  EyeOff,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Layers,
  Globe,
  FileText,
  Sliders,
  Sparkles,
  SquareDashedMousePointer,
  Megaphone,
  Upload,
  ExternalLink,
} from 'lucide-react';
import {
  AdSlotConfig,
  ArticleAdsConfig,
  CustomUiBlock,
  PageCustomization,
  ThemeConfig,
  WEBSITE_PAGES_CATALOG,
} from '@/lib/theme';

export interface ExtendedCustomUiBlock extends CustomUiBlock {
  placementTarget?: string;
  borderRadius?: string;
  paddingY?: string;
  align?: 'left' | 'center';
  minHeight?: string;
  maxWidth?: string;
}

export interface ElementCustomization {
  text?: string;
  color?: string;
  backgroundColor?: string;
  fontSize?: string;
  fontWeight?: string;
  padding?: string;
  borderRadius?: string;
  hidden?: boolean;
}

export interface ExtendedPageCustomization extends PageCustomization {
  backgroundColor?: string;
  surfaceColor?: string;
  softBgColor?: string;
  navyColor?: string;
  accentColor?: string;
  secondaryColor?: string;
}

export interface SectionCustomization {
  hidden?: boolean;
  order?: number;
  backgroundColor?: string;
  textColor?: string;
  accentColor?: string;
  paddingY?: string;
  minHeight?: string;
  borderRadius?: string;
}

export function FigmaLayersSidebar({
  theme,
  activePagePath,
  onSelectPage,
  onTogglePageHidden,
  onToggleBlockVisible,
  isLight,
}: {
  theme: ThemeConfig;
  activePagePath: string;
  onSelectPage: (path: string) => void;
  onTogglePageHidden: (path: string) => void;
  onToggleBlockVisible: (id: string) => void;
  isLight: boolean;
}) {
  const hiddenPages = theme.hiddenPages || [];
  const pageBlocks = (theme.customBlocks || []).filter(
    (b) => b.pagePath === activePagePath || b.pagePath === '*'
  );

  return (
    <aside
      data-testid="figma-layers-sidebar"
      className={`hidden xl:flex xl:col-span-2 flex-col rounded-2xl border p-2.5 min-h-0 overflow-y-auto space-y-4 ${
        isLight
          ? 'bg-white border-slate-200 text-slate-800'
          : 'bg-slate-900/75 border-slate-700/80 text-slate-200'
      }`}
    >
      {/* Pages Tree */}
      <div>
        <div className="flex items-center justify-between px-1.5 pb-2 border-b border-current/10">
          <span className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 opacity-80">
            <Globe size={12} className="text-emerald-500" />
            <span>Website Pages ({WEBSITE_PAGES_CATALOG.length})</span>
          </span>
        </div>
        <div className="mt-2 space-y-1">
          {WEBSITE_PAGES_CATALOG.map((pg) => {
            const isSelected = activePagePath === pg.path;
            const isHidden = hiddenPages.includes(pg.path);
            return (
              <div
                key={pg.path}
                title={pg.description}
                className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-xl text-[11px] transition cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-600 text-white font-bold shadow-xs'
                    : isLight
                    ? 'hover:bg-slate-100 text-slate-700'
                    : 'hover:bg-slate-800/80 text-slate-300'
                }`}
                onClick={() => onSelectPage(pg.path)}
              >
                <div className="min-w-0 truncate flex items-center gap-1.5">
                  <FileText size={11} className="shrink-0 opacity-75" />
                  <span className={`truncate ${isHidden ? 'line-through opacity-60' : ''}`}>
                    {pg.label}
                  </span>
                </div>
                {pg.canHide && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onTogglePageHidden(pg.path);
                    }}
                    title={isHidden ? 'Show Page on Live Site' : 'Hide Page on Live Site'}
                    className={`p-1 rounded-md shrink-0 transition ${
                      isSelected
                        ? 'hover:bg-white/20'
                        : isHidden
                        ? 'text-amber-500 hover:bg-amber-500/15'
                        : 'opacity-60 hover:opacity-100'
                    }`}
                  >
                    {isHidden ? <EyeOff size={11} /> : <Eye size={11} />}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Page Layers */}
      <div>
        <div className="flex items-center justify-between px-1.5 pb-2 border-b border-current/10">
          <span className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 opacity-80">
            <Layers size={12} className="text-sky-400" />
            <span>Page Layers</span>
          </span>
          <span className="text-[10px] font-mono opacity-60">{pageBlocks.length}</span>
        </div>

        <div className="mt-2 space-y-1">
          {pageBlocks.length === 0 ? (
            <div className="text-[11px] opacity-60 px-2 py-2 leading-relaxed">
              No custom UI blocks on this page yet. Use the <strong>Blocks</strong> tab to add banners, callouts, or stats.
            </div>
          ) : (
            pageBlocks.map((b) => (
              <div
                key={b.id}
                className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-xl text-[11px] ${
                  isLight ? 'bg-slate-50 text-slate-700' : 'bg-slate-800/70 text-slate-200'
                }`}
              >
                <div className="min-w-0 truncate">
                  <span className="text-[9px] font-mono uppercase px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-400 mr-1.5">
                    {b.type}
                  </span>
                  <span className="truncate">{b.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleBlockVisible(b.id)}
                  className="p-1 rounded hover:bg-white/10 shrink-0"
                  title={b.visible ? 'Hide Block' : 'Show Block'}
                >
                  {b.visible ? <Eye size={11} /> : <EyeOff size={11} className="text-amber-400" />}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </aside>
  );
}

export function FigmaBlocksBuilderTab({
  theme,
  activePagePath,
  onUpdateBlocks,
  draftPlacementTarget,
  onChangePlacementTarget,
  onDraftBlockChange,
  availableSections = [],
  draftDimensions,
  onStartDrawBox,
  studioMode,
}: {
  theme: ThemeConfig;
  activePagePath: string;
  onUpdateBlocks: (blocks: CustomUiBlock[]) => void;
  draftPlacementTarget?: string;
  onChangePlacementTarget?: (target: string) => void;
  onDraftBlockChange?: (draft: ExtendedCustomUiBlock | null) => void;
  availableSections?: Array<{ key: string; label: string }>;
  draftDimensions?: {
    placementMode?: 'slot' | 'free';
    xPct?: number;
    yPx?: number;
    widthPx?: number;
    heightPx?: number;
    minHeight?: string;
    maxWidth?: string;
  } | null;
  onStartDrawBox?: () => void;
  studioMode?: 'section' | 'element' | 'draw-box';
}) {
  const blocks = (theme.customBlocks || []) as ExtendedCustomUiBlock[];
  const [newType, setNewType] = useState<CustomUiBlock['type']>('banner');
  const [placementTarget, setPlacementTarget] = useState<string>(draftPlacementTarget || 'top');
  const [newScope, setNewScope] = useState<'current' | 'all'>('current');
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newBadge, setNewBadge] = useState('NEW');
  const [newBtnText, setNewBtnText] = useState('Explore Now');
  const [newBtnHref, setNewBtnHref] = useState('/articles');
  const [newBgColor, setNewBgColor] = useState(theme.navyColor || '#071B2B');
  const [newTextColor, setNewTextColor] = useState('#FFFFFF');
  const [newAlign, setNewAlign] = useState<'left' | 'center'>('left');
  const [newPaddingY, setNewPaddingY] = useState('20px');
  const [newBorderRadius, setNewBorderRadius] = useState('14px');
  const [newMinHeight, setNewMinHeight] = useState('');
  const [newMaxWidth, setNewMaxWidth] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newImagePosition, setNewImagePosition] = useState<'left' | 'right' | 'top' | 'background'>('left');
  const [newImageFit, setNewImageFit] = useState<'cover' | 'contain'>('cover');
  const [newImageHeight, setNewImageHeight] = useState('220px');
  const [newFeedCategory, setNewFeedCategory] = useState('all');
  const [newFeedSource, setNewFeedSource] = useState('');
  const [newFeedCount, setNewFeedCount] = useState(4);
  const [newFeedColumns, setNewFeedColumns] = useState<'2' | '3' | '4'>('4');
  const [newAdMediaType, setNewAdMediaType] = useState<'auto' | 'image' | 'video'>('auto');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [sourceSuggestions, setSourceSuggestions] = useState<string[]>([]);

  useEffect(() => {
    fetch('/api/sources?limit=60')
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data?.sources) ? data.sources : Array.isArray(data?.data) ? data.data : [];
        const names = list.map((s: any) => s?.name).filter((n: any) => typeof n === 'string' && n.trim());
        setSourceSuggestions(Array.from(new Set(names)).slice(0, 50) as string[]);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (draftPlacementTarget) {
      setPlacementTarget(draftPlacementTarget);
    }
  }, [draftPlacementTarget]);

  useEffect(() => {
    if (draftDimensions) {
      if (draftDimensions.placementMode === 'free') {
        setPlacementTarget('free');
      }
      if (draftDimensions.minHeight) setNewMinHeight(draftDimensions.minHeight);
      if (draftDimensions.maxWidth) setNewMaxWidth(draftDimensions.maxWidth);
      if (!newTitle.trim()) {
        setNewTitle('Custom Drawn Block');
        setNewSubtitle('Drag to move or resize this box anywhere on the page.');
      }
    }
  }, [draftDimensions]);

  const applyBlockTemplate = (
    tplId: 'banner' | 'callout' | 'stats' | 'promo' | 'divider' | 'image-card' | 'image-banner' | 'news-feed' | 'ad-slot'
  ) => {
    const hasCustomHeight = Boolean(draftDimensions?.heightPx || newMinHeight.trim());
    if (tplId === 'ad-slot') {
      setNewType('ad-slot');
      setNewTitle('Sponsored Ad Block');
      setNewSubtitle('');
      setNewBadge('');
      setNewBtnText('');
      setNewBtnHref('');
      setNewImageFit('cover');
      setNewAdMediaType('auto');
      if (!hasCustomHeight) setNewImageHeight('220px');
    } else if (tplId === 'image-card') {
      setNewType('image-card');
      setNewTitle('Featured Realty Spotlight');
      setNewSubtitle('Upload your custom visual or promo graphic and pair it with an editorial callout.');
      setNewBadge('SHOWCASE');
      setNewBtnText('Explore Story');
      setNewBtnHref('/articles');
      setNewBgColor('#071B2B');
      setNewTextColor('#FFFFFF');
      setNewImagePosition('left');
      setNewImageFit('cover');
      if (!hasCustomHeight) setNewImageHeight('220px');
      if (!newImageUrl) setNewImageUrl('/images/realty-placeholder.jpg');
    } else if (tplId === 'image-banner') {
      setNewType('image-banner');
      setNewTitle('Custom Visual Banner');
      setNewSubtitle('Full-width promotional or editorial image banner');
      setNewBadge('FEATURED');
      setNewBtnText('View More');
      setNewBtnHref('/articles');
      setNewImageFit('cover');
      if (!hasCustomHeight) setNewImageHeight('200px');
      if (!newImageUrl) setNewImageUrl('/images/realty-placeholder.jpg');
    } else if (tplId === 'news-feed') {
      setNewType('news-feed');
      setNewTitle('Live Realty News Stream');
      setNewSubtitle('Auto-updating stories with news images from verified publishers');
      setNewBadge('LIVE FEED');
      setNewBtnText('All Stories');
      setNewBtnHref('/articles');
      setNewBgColor('#FFFFFF');
      setNewTextColor('#0F172A');
      setNewFeedCategory('all');
      setNewFeedCount(4);
      setNewFeedColumns('4');
      if (!hasCustomHeight) setNewImageHeight('160px');
    } else if (tplId === 'banner') {
      setNewType('banner');
      setNewTitle('Live Market Policy Alert');
      setNewSubtitle('Track verified RERA & stamp duty updates across major Indian metros.');
      setNewBadge('ALERT');
      setNewBtnText('Read Full Brief');
      setNewBtnHref('/market-intelligence');
      setNewBgColor('#071B2B');
      setNewTextColor('#FFFFFF');
    } else if (tplId === 'callout') {
      setNewType('callout');
      setNewTitle('Institutional Research Desk');
      setNewSubtitle('Weekly capital flows, REIT yields, and developer pipeline benchmarks.');
      setNewBadge('FEATURED');
      setNewBtnText('Explore Reports');
      setNewBtnHref('/articles');
      setNewBgColor('#064E3B');
      setNewTextColor('#FFFFFF');
    } else if (tplId === 'stats') {
      setNewType('stats');
      setNewTitle('Q4 Realty Pulse: ₹1.42L Cr Institutional Inflows • +18.4% YoY');
      setNewSubtitle('Residential Launches: +14% | Grade-A Office Absorption: 62.5M sq ft');
      setNewBadge('METRICS');
      setNewBtnText('View Data');
      setNewBtnHref('/realty-stocks');
      setNewBgColor('#0F172A');
      setNewTextColor('#F8FAFC');
    } else if (tplId === 'promo') {
      setNewType('callout');
      setNewTitle('Subscribe to Nesture Daily Briefing');
      setNewSubtitle('Curated Indian real estate & infrastructure intelligence every morning.');
      setNewBadge('BRIEFING');
      setNewBtnText('Subscribe Free');
      setNewBtnHref('/contact');
      setNewBgColor('#008F5A');
      setNewTextColor('#FFFFFF');
    } else {
      setNewType('divider');
      setNewTitle('Section Divider');
      setNewSubtitle('');
      setNewBadge('');
    }
  };

  // Stream live draft preview block to the mirror iframe on every keystroke/style change
  useEffect(() => {
    if (!onDraftBlockChange) return;
    if (!newTitle.trim() && !newImageUrl.trim() && newType !== 'divider' && newType !== 'news-feed' && newType !== 'ad-slot') {
      onDraftBlockChange(null);
      return;
    }
    const isFree = placementTarget === 'free' || draftDimensions?.placementMode === 'free';
    const position: 'top' | 'bottom' = placementTarget === 'bottom' ? 'bottom' : 'top';
    onDraftBlockChange({
      id: 'draft_live_preview',
      pagePath: newScope === 'all' ? '*' : activePagePath,
      position,
      placementTarget: isFree ? 'free' : placementTarget,
      placementMode: isFree ? 'free' : 'slot',
      ...(isFree
        ? {
            xPct: draftDimensions?.xPct ?? 10,
            yPx: draftDimensions?.yPx ?? 180,
            widthPx: parseInt(newMaxWidth, 10) || draftDimensions?.widthPx || 360,
            heightPx: parseInt(newMinHeight, 10) || draftDimensions?.heightPx || 140,
          }
        : {}),
      type: newType,
      visible: true,
      title: newTitle.trim() || 'Section Divider',
      subtitle: newSubtitle.trim() || undefined,
      badge: newBadge.trim() || undefined,
      buttonText: newBtnText.trim() || undefined,
      buttonHref: newBtnHref.trim() || '/',
      bgColor: newBgColor,
      textColor: newTextColor,
      borderRadius: newBorderRadius,
      paddingY: newPaddingY,
      align: newAlign,
      minHeight: newMinHeight.trim() || undefined,
      maxWidth: newMaxWidth.trim() || undefined,
      imageUrl: newImageUrl.trim() || undefined,
      imagePosition: newImagePosition,
      imageFit: newImageFit,
      imageHeight: newImageHeight,
      feedCategory: newFeedCategory,
      feedSource: newFeedSource.trim() || undefined,
      feedCount: newFeedCount,
      feedColumns: newFeedColumns,
      adMediaType: newAdMediaType,
    });
  }, [
    newTitle,
    newSubtitle,
    newBadge,
    newBtnText,
    newBtnHref,
    newBgColor,
    newTextColor,
    newType,
    placementTarget,
    newScope,
    activePagePath,
    newBorderRadius,
    newPaddingY,
    newAlign,
    newMinHeight,
    newMaxWidth,
    newImageUrl,
    newImagePosition,
    newImageFit,
    newImageHeight,
    newFeedCategory,
    newFeedSource,
    newFeedCount,
    newFeedColumns,
    newAdMediaType,
    draftDimensions,
    onDraftBlockChange,
  ]);

  // Clear live draft preview when leaving the Blocks tab
  useEffect(() => {
    return () => {
      if (onDraftBlockChange) onDraftBlockChange(null);
    };
  }, [onDraftBlockChange]);

  const handleAddBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() && !newImageUrl.trim() && newType !== 'divider' && newType !== 'news-feed') return;
    const isFree = placementTarget === 'free' || draftDimensions?.placementMode === 'free';
    const position: 'top' | 'bottom' = placementTarget === 'bottom' ? 'bottom' : 'top';
    const item: ExtendedCustomUiBlock = {
      id: `blk_${Date.now()}`,
      pagePath: newScope === 'all' ? '*' : activePagePath,
      position,
      placementTarget: isFree ? 'free' : placementTarget,
      placementMode: isFree ? 'free' : 'slot',
      ...(isFree
        ? {
            xPct: draftDimensions?.xPct ?? 10,
            yPx: draftDimensions?.yPx ?? 180,
            widthPx: parseInt(newMaxWidth, 10) || draftDimensions?.widthPx || 360,
            heightPx: parseInt(newMinHeight, 10) || draftDimensions?.heightPx || 140,
          }
        : {}),
      type: newType,
      visible: true,
      title: newTitle.trim() || 'Section Divider',
      subtitle: newSubtitle.trim() || undefined,
      badge: newBadge.trim() || undefined,
      buttonText: newBtnText.trim() || undefined,
      buttonHref: newBtnHref.trim() || '/',
      bgColor: newBgColor,
      textColor: newTextColor,
      borderRadius: newBorderRadius,
      paddingY: newPaddingY,
      align: newAlign,
      minHeight: newMinHeight.trim() || undefined,
      maxWidth: newMaxWidth.trim() || undefined,
      imageUrl: newImageUrl.trim() || undefined,
      imagePosition: newImagePosition,
      imageFit: newImageFit,
      imageHeight: newImageHeight,
      feedCategory: newFeedCategory,
      feedSource: newFeedSource.trim() || undefined,
      feedCount: newFeedCount,
      feedColumns: newFeedColumns,
      adMediaType: newAdMediaType,
    };
    onUpdateBlocks([...blocks, item] as CustomUiBlock[]);
    setNewTitle('');
    setNewSubtitle('');
    setNewMinHeight('');
    setNewMaxWidth('');
    setNewImageUrl('');
    if (onDraftBlockChange) onDraftBlockChange(null);
  };

  const handleUploadBlockImage = async (file: File) => {
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/media', { method: 'POST', body: fd });
      const data = await res.json();
      const uploadedUrl = data?.url || data?.media?.url || data?.filePath;
      if (uploadedUrl) {
        setNewImageUrl(uploadedUrl);
      }
    } catch {
      // ignore upload error silently
    } finally {
      setUploadingImage(false);
    }
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= blocks.length) return;
    const copy = [...blocks];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    onUpdateBlocks(copy as CustomUiBlock[]);
  };

  const toggleBlock = (id: string) => {
    onUpdateBlocks(blocks.map((b) => (b.id === id ? { ...b, visible: !b.visible } : b)) as CustomUiBlock[]);
  };

  const deleteBlock = (id: string) => {
    onUpdateBlocks(blocks.filter((b) => b.id !== id) as CustomUiBlock[]);
  };

  const sectionOptions = availableSections.length > 0
    ? availableSections
    : [
        { key: 'section-0', label: 'Section 1' },
        { key: 'section-1', label: 'Section 2' },
        { key: 'section-2', label: 'Section 3' },
        { key: 'section-3', label: 'Section 4' },
      ];

  return (
    <div className="space-y-4 flex-1" data-testid="figma-blocks-panel">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <h3 className="font-serif font-bold text-sm text-slate-900">Add UI Blocks (Live Preview)</h3>
        <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-emerald-700 uppercase">
          <Sparkles size={10} />
          <span>Instant</span>
        </span>
      </div>

      {/* 1-Click Draw Box on Site with Mouse + Quick Block Templates */}
      <div className="space-y-2">
        {onStartDrawBox && (
          <button
            type="button"
            onClick={onStartDrawBox}
            data-testid="draw-box-trigger-btn"
            className={`w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition ${
              studioMode === 'draw-box'
                ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
            }`}
          >
            <SquareDashedMousePointer size={14} />
            <span>
              {studioMode === 'draw-box'
                ? 'Drawing Mode Active — Drag on Website Canvas'
                : 'Draw Box on Site with Mouse'}
            </span>
          </button>
        )}

        <div>
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
            1-Click Block Templates
          </span>
          <div className="flex flex-wrap gap-1">
            {[
              { id: 'ad-slot' as const, label: 'Ad / Sponsor Block' },
              { id: 'news-feed' as const, label: 'Live Source News' },
              { id: 'image-card' as const, label: 'Image + Text Card' },
              { id: 'image-banner' as const, label: 'Full Image Banner' },
              { id: 'banner' as const, label: 'Announcement Banner' },
              { id: 'callout' as const, label: 'Feature Callout' },
              { id: 'stats' as const, label: 'KPI Metrics Row' },
              { id: 'divider' as const, label: 'Divider' },
            ].map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyBlockTemplate(tpl.id)}
                className="px-2 py-1 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-[10px] font-bold text-slate-700 hover:text-emerald-800 transition"
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <form onSubmit={handleAddBlock} className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] font-bold text-slate-600 block mb-1">Block Type</label>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as CustomUiBlock['type'])}
              className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-medium"
            >
              <option value="ad-slot">Ad / Sponsor Block (Image &amp; Video)</option>
              <option value="news-feed">Live News Feed (Auto Images)</option>
              <option value="image-card">Image + Text Showcase</option>
              <option value="image-banner">Full Image Banner</option>
              <option value="banner">Announcement Banner</option>
              <option value="callout">Hero Callout Card</option>
              <option value="stats">KPI Stats Strip</option>
              <option value="divider">Section Divider</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-600 block mb-1">Placement Slot</label>
            <select
              data-testid="block-placement-select"
              value={placementTarget}
              onChange={(e) => {
                setPlacementTarget(e.target.value);
                onChangePlacementTarget?.(e.target.value);
              }}
              className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-medium"
            >
              <option value="top">Top of Page</option>
              <option value="bottom">Bottom of Page</option>
              <option value="free">Exact Mouse Position (Free Place)</option>
              {sectionOptions.map((sec) => (
                <React.Fragment key={sec.key}>
                  <option value={`before:${sec.key}`}>Above {sec.label}</option>
                  <option value={`after:${sec.key}`}>Below {sec.label}</option>
                </React.Fragment>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="text-[10px] font-bold text-slate-600 block mb-1">Target Page</label>
          <select
            value={newScope}
            onChange={(e) => setNewScope(e.target.value as 'current' | 'all')}
            className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-medium"
          >
            <option value="current">Only Selected Page ({activePagePath})</option>
            <option value="all">All Public Pages (*)</option>
          </select>
        </div>

        <div>
          <label className="text-[10px] font-bold text-slate-600 block mb-1">
            Heading / Title <span className="text-emerald-700 font-normal">(streams live on page)</span>
          </label>
          <input
            type="text"
            required={newType !== 'divider' && newType !== 'ad-slot'}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            data-testid="block-title-input"
            placeholder="e.g. Q4 India Real Estate Outlook Live"
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-emerald-600"
          />
        </div>

        {newType !== 'divider' && (
          <>
            {(newType === 'image-card' || newType === 'image-banner' || newType === 'ad-slot') && (
              <div className={`p-2.5 rounded-lg bg-white border ${newType === 'ad-slot' ? 'border-rose-200' : 'border-emerald-200'} space-y-2`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${newType === 'ad-slot' ? 'text-rose-800' : 'text-emerald-800'}`}>
                    {newType === 'ad-slot' ? 'Ad Media (Image / Video)' : 'Custom Block Image'}
                  </span>
                  <label className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold cursor-pointer transition">
                    <Upload size={10} />
                    <span>{uploadingImage ? 'Uploading...' : newType === 'ad-slot' ? 'Upload Image/Video' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept={newType === 'ad-slot' ? 'image/*,video/*,.mp4,.webm,.mov' : 'image/*'}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadBlockImage(f);
                      }}
                    />
                  </label>
                </div>
                <input
                  type="text"
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  placeholder={newType === 'ad-slot' ? 'Image/Video URL, or YouTube/Vimeo link' : 'Or paste image URL (/uploads/... or https://...)'}
                  className="w-full px-2 py-1.5 text-[11px] font-mono bg-slate-50 border border-slate-200 rounded-lg"
                />
                <div className="grid grid-cols-3 gap-1.5">
                  {newType === 'ad-slot' && (
                    <div>
                      <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Media Type</label>
                      <select
                        value={newAdMediaType}
                        onChange={(e) => setNewAdMediaType(e.target.value as any)}
                        className="w-full px-1.5 py-1 text-[11px] bg-white border border-slate-200 rounded"
                      >
                        <option value="auto">Auto</option>
                        <option value="image">Image</option>
                        <option value="video">Video</option>
                      </select>
                    </div>
                  )}
                  {newType === 'image-card' && (
                    <div>
                      <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Position</label>
                      <select
                        value={newImagePosition}
                        onChange={(e) => setNewImagePosition(e.target.value as any)}
                        className="w-full px-1.5 py-1 text-[11px] bg-white border border-slate-200 rounded"
                      >
                        <option value="left">Left</option>
                        <option value="right">Right</option>
                        <option value="top">Top</option>
                        <option value="background">Background</option>
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Fit</label>
                    <select
                      value={newImageFit}
                      onChange={(e) => setNewImageFit(e.target.value as any)}
                      className="w-full px-1.5 py-1 text-[11px] bg-white border border-slate-200 rounded"
                    >
                      <option value="cover">Fill (Cover)</option>
                      <option value="contain">Fit (Contain)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Height</label>
                    <select
                      value={newImageHeight}
                      onChange={(e) => setNewImageHeight(e.target.value)}
                      className="w-full px-1.5 py-1 text-[11px] bg-white border border-slate-200 rounded"
                    >
                      <option value="160px">160px</option>
                      <option value="220px">220px</option>
                      <option value="280px">280px</option>
                      <option value="340px">340px</option>
                      <option value="420px">420px</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {newType === 'news-feed' && (
              <div className="p-2.5 rounded-lg bg-white border border-sky-200 space-y-2">
                <span className="text-[10px] font-bold text-sky-800 uppercase tracking-wider block">
                  Source &amp; Category News Stream (Auto Images)
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Category</label>
                    <select
                      value={newFeedCategory}
                      onChange={(e) => setNewFeedCategory(e.target.value)}
                      className="w-full px-1.5 py-1 text-[11px] bg-white border border-slate-200 rounded"
                    >
                      <option value="all">All Categories</option>
                      <option value="residential">Residential</option>
                      <option value="commercial">Commercial</option>
                      <option value="finance">Finance</option>
                      <option value="legal">Legal &amp; RERA</option>
                      <option value="realty-tech">Realty Tech</option>
                      <option value="development">Development</option>
                      <option value="international">International</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Publisher Source</label>
                    <input
                      type="text"
                      list="block-source-list"
                      value={newFeedSource}
                      onChange={(e) => setNewFeedSource(e.target.value)}
                      placeholder="All Sources (or type name)"
                      className="w-full px-1.5 py-1 text-[11px] bg-white border border-slate-200 rounded"
                    />
                    <datalist id="block-source-list">
                      {sourceSuggestions.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <div>
                    <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Stories</label>
                    <select
                      value={newFeedCount}
                      onChange={(e) => setNewFeedCount(Number(e.target.value))}
                      className="w-full px-1.5 py-1 text-[11px] bg-white border border-slate-200 rounded"
                    >
                      <option value={2}>2 Stories</option>
                      <option value={3}>3 Stories</option>
                      <option value={4}>4 Stories</option>
                      <option value={6}>6 Stories</option>
                      <option value={8}>8 Stories</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Columns</label>
                    <select
                      value={newFeedColumns}
                      onChange={(e) => setNewFeedColumns(e.target.value as any)}
                      className="w-full px-1.5 py-1 text-[11px] bg-white border border-slate-200 rounded"
                    >
                      <option value="2">2 Cols</option>
                      <option value="3">3 Cols</option>
                      <option value="4">4 Cols</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Img Height</label>
                    <select
                      value={newImageHeight}
                      onChange={(e) => setNewImageHeight(e.target.value)}
                      className="w-full px-1.5 py-1 text-[11px] bg-white border border-slate-200 rounded"
                    >
                      <option value="140px">140px</option>
                      <option value="160px">160px</option>
                      <option value="200px">200px</option>
                      <option value="240px">240px</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="text-[10px] font-bold text-slate-600 block mb-1">Subtitle (Optional)</label>
              <input
                type="text"
                value={newSubtitle}
                onChange={(e) => setNewSubtitle(e.target.value)}
                placeholder="Short description..."
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-1">Button Text</label>
                <input
                  type="text"
                  value={newBtnText}
                  onChange={(e) => setNewBtnText(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-1">Button Link</label>
                <input
                  type="text"
                  value={newBtnHref}
                  onChange={(e) => setNewBtnHref(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 items-center">
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-1">Badge</label>
                <input
                  type="text"
                  value={newBadge}
                  onChange={(e) => setNewBadge(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-1">Alignment</label>
                <select
                  value={newAlign}
                  onChange={(e) => setNewAlign(e.target.value as 'left' | 'center')}
                  className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  <option value="left">Left Aligned</option>
                  <option value="center">Centered</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 items-center">
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-1">Block BG Color</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={newBgColor}
                    onChange={(e) => setNewBgColor(e.target.value)}
                    className="w-7 h-7 rounded border border-slate-300 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={newBgColor}
                    onChange={(e) => setNewBgColor(e.target.value)}
                    className="w-full px-1.5 py-1 text-[11px] font-mono bg-white border border-slate-200 rounded"
                  />
                </div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-1">Text Color</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={newTextColor}
                    onChange={(e) => setNewTextColor(e.target.value)}
                    className="w-7 h-7 rounded border border-slate-300 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={newTextColor}
                    onChange={(e) => setNewTextColor(e.target.value)}
                    className="w-full px-1.5 py-1 text-[11px] font-mono bg-white border border-slate-200 rounded"
                  />
                </div>
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Block Size</span>
                <div className="flex items-center gap-1">
                  {[
                    { label: 'Compact', w: '380px', h: '140px' },
                    { label: 'Medium', w: '720px', h: '200px' },
                    { label: 'Wide', w: '1080px', h: '260px' },
                    { label: 'Full', w: '', h: '' },
                  ].map((sz) => (
                    <button
                      key={sz.label}
                      type="button"
                      onClick={() => {
                        setNewMaxWidth(sz.w);
                        setNewMinHeight(sz.h);
                      }}
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition ${
                        newMaxWidth === sz.w
                          ? 'bg-amber-500 text-white border-amber-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-amber-50'
                      }`}
                    >
                      {sz.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Width (px / %)</label>
                  <input
                    type="text"
                    value={newMaxWidth}
                    onChange={(e) => setNewMaxWidth(e.target.value)}
                    placeholder="Auto (e.g. 420px)"
                    className="w-full px-2 py-1 text-[11px] font-mono bg-slate-50 border border-slate-200 rounded"
                  />
                </div>
                <div>
                  <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Height (px)</label>
                  <input
                    type="text"
                    value={newMinHeight}
                    onChange={(e) => setNewMinHeight(e.target.value)}
                    placeholder="Auto (e.g. 160px)"
                    className="w-full px-2 py-1 text-[11px] font-mono bg-slate-50 border border-slate-200 rounded"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-1">Padding Y</label>
                <select
                  value={newPaddingY}
                  onChange={(e) => setNewPaddingY(e.target.value)}
                  className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  <option value="12px">Compact (12px)</option>
                  <option value="20px">Standard (20px)</option>
                  <option value="32px">Spacious (32px)</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-1">Corner Radius</label>
                <select
                  value={newBorderRadius}
                  onChange={(e) => setNewBorderRadius(e.target.value)}
                  className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  <option value="6px">Sharp (6px)</option>
                  <option value="14px">Modern (14px)</option>
                  <option value="22px">Rounded (22px)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-1">Min Height (opt)</label>
                <input
                  type="text"
                  value={newMinHeight}
                  onChange={(e) => setNewMinHeight(e.target.value)}
                  placeholder="auto (e.g. 180px)"
                  className="w-full px-2 py-1 text-[11px] font-mono bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-1">Max Width (opt)</label>
                <input
                  type="text"
                  value={newMaxWidth}
                  onChange={(e) => setNewMaxWidth(e.target.value)}
                  placeholder="100% (e.g. 720px)"
                  className="w-full px-2 py-1 text-[11px] font-mono bg-white border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </>
        )}

        <button
          type="submit"
          data-testid="add-custom-ui-block"
          className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition"
        >
          <Plus size={13} />
          <span>Add UI Block to Page</span>
        </button>
      </form>

      {/* Existing Blocks List */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
          Active Custom Blocks ({blocks.length})
        </div>
        {blocks.length === 0 ? (
          <div className="text-xs text-slate-400 py-3 text-center border border-dashed border-slate-200 rounded-xl">
            No custom UI blocks added yet.
          </div>
        ) : (
          blocks.map((b, idx) => (
            <div
              key={b.id}
              className={`p-2.5 rounded-xl border text-xs space-y-1.5 ${
                b.visible ? 'bg-white border-slate-200' : 'bg-slate-50 border-slate-200 opacity-65'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 bg-emerald-50 text-emerald-700 rounded mr-1.5">
                    {b.type}
                  </span>
                  <span className="text-[9px] font-mono text-slate-500">
                    {b.pagePath} • {b.placementTarget || b.position}
                  </span>
                  <div className="font-bold text-slate-900 truncate mt-0.5">{b.title}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveBlock(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30"
                  >
                    <ArrowUp size={11} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveBlock(idx, 1)}
                    disabled={idx === blocks.length - 1}
                    className="p-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30"
                  >
                    <ArrowDown size={11} />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleBlock(b.id)}
                    className="p-1 rounded bg-slate-100 hover:bg-slate-200"
                    title={b.visible ? 'Hide Block' : 'Show Block'}
                  >
                    {b.visible ? <Eye size={11} /> : <EyeOff size={11} className="text-amber-600" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteBlock(b.id)}
                    className="p-1 rounded bg-rose-50 text-rose-600 hover:bg-rose-100"
                    title="Delete Block"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-100">
                <label className="flex items-center gap-1 text-[10px] font-mono text-slate-500">
                  <span className="font-bold text-slate-600">W:</span>
                  <input
                    type="text"
                    value={b.maxWidth || (b.widthPx ? `${b.widthPx}px` : '')}
                    placeholder="Auto"
                    onChange={(e) => {
                      const val = e.target.value;
                      const num = parseInt(val, 10);
                      onUpdateBlocks(
                        blocks.map((item) =>
                          item.id === b.id
                            ? { ...item, maxWidth: val || undefined, ...(num > 0 ? { widthPx: num } : {}) }
                            : item
                        ) as CustomUiBlock[]
                      );
                    }}
                    className="w-full px-1.5 py-0.5 text-[10px] bg-slate-50 border border-slate-200 rounded"
                  />
                </label>
                <label className="flex items-center gap-1 text-[10px] font-mono text-slate-500">
                  <span className="font-bold text-slate-600">H:</span>
                  <input
                    type="text"
                    value={b.minHeight || (b.heightPx ? `${b.heightPx}px` : '')}
                    placeholder="Auto"
                    onChange={(e) => {
                      const val = e.target.value;
                      const num = parseInt(val, 10);
                      onUpdateBlocks(
                        blocks.map((item) =>
                          item.id === b.id
                            ? { ...item, minHeight: val || undefined, ...(num > 0 ? { heightPx: num } : {}) }
                            : item
                        ) as CustomUiBlock[]
                      );
                    }}
                    className="w-full px-1.5 py-0.5 text-[10px] bg-slate-50 border border-slate-200 rounded"
                  />
                </label>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function FigmaPagesAndVisibilityTab({
  theme,
  activePagePath,
  onSelectPage,
  onTogglePageHidden,
  onToggleBlockVisible,
  onOpenStyleForPage,
  onOpenBlocksForPage,
}: {
  theme: ThemeConfig;
  activePagePath: string;
  onSelectPage: (path: string) => void;
  onTogglePageHidden: (path: string) => void;
  onToggleBlockVisible?: (id: string) => void;
  onOpenStyleForPage?: () => void;
  onOpenBlocksForPage?: () => void;
}) {
  const hiddenPages = theme.hiddenPages || [];
  const pageBlocks = (theme.customBlocks || []).filter(
    (b) => b.pagePath === activePagePath || b.pagePath === '*'
  );

  return (
    <div className="space-y-4 flex-1" data-testid="figma-pages-panel">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <h3 className="font-serif font-bold text-sm text-slate-900">Pages &amp; Visibility</h3>
        <span className="text-[10px] font-mono font-bold text-emerald-700 uppercase">
          {WEBSITE_PAGES_CATALOG.length - hiddenPages.length}/{WEBSITE_PAGES_CATALOG.length} Live
        </span>
      </div>

      {/* Selected Page Quick Actions (No custom banner heading inputs) */}
      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
            <Sliders size={12} className="text-emerald-600" />
            <span>Selected Page: {activePagePath}</span>
          </span>
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          Hover or click any section on the canvas to style it, or customize this page&apos;s individual color palette and UI blocks.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {onOpenStyleForPage && (
            <button
              type="button"
              onClick={onOpenStyleForPage}
              className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-[11px] font-bold text-slate-700 hover:text-emerald-800 transition"
            >
              Page Colors →
            </button>
          )}
          {onOpenBlocksForPage && (
            <button
              type="button"
              onClick={onOpenBlocksForPage}
              className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-[11px] font-bold text-slate-700 hover:text-emerald-800 transition"
            >
              Add Blocks →
            </button>
          )}
        </div>
      </div>

      {/* All Website Pages Visibility Toggles */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
          Toggle Page Visibility
        </div>
        {WEBSITE_PAGES_CATALOG.map((pg, idx) => {
          const isHidden = hiddenPages.includes(pg.path);
          const isSelected = activePagePath === pg.path;
          const num = String(idx + 1).padStart(2, '0');
          return (
            <div
              key={pg.path}
              title={pg.description}
              className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs transition ${
                isSelected
                  ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/30 shadow-xs'
                  : isHidden
                  ? 'bg-amber-50/60 border-amber-300'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectPage(pg.path)}
                className="min-w-0 text-left flex-1 flex items-center gap-2"
              >
                <span
                  className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                    isSelected ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  #{num}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-slate-900 truncate">{pg.label}</div>
                  <div className="text-[10px] font-mono text-slate-500 truncate">{pg.path}</div>
                </div>
              </button>

              {pg.canHide ? (
                <button
                  type="button"
                  role="switch"
                  aria-checked={!isHidden}
                  aria-label={`Toggle ${pg.label} visibility`}
                  onClick={() => onTogglePageHidden(pg.path)}
                  title={isHidden ? `Show ${pg.label}` : `Hide ${pg.label}`}
                  className="inline-flex items-center gap-2 shrink-0 group cursor-pointer"
                >
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded border transition-colors duration-200 ${
                      isHidden
                        ? 'text-rose-700 bg-rose-50 border-rose-200'
                        : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                    }`}
                  >
                    {isHidden ? 'Off' : 'On'}
                  </span>
                  <span
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 ${
                      isHidden ? 'bg-slate-300 group-hover:bg-slate-400' : 'bg-emerald-600 group-hover:bg-emerald-500'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${
                        isHidden ? 'translate-x-[2px]' : 'translate-x-[18px]'
                      }`}
                    />
                  </span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-2 shrink-0" title="Core homepage is always visible">
                  <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded border text-emerald-700 bg-emerald-50 border-emerald-200">
                    On
                  </span>
                  <span className="relative inline-flex h-5 w-9 items-center rounded-full bg-emerald-500/85 opacity-85 cursor-not-allowed">
                    <span className="inline-block h-4 w-4 translate-x-[18px] rounded-full bg-white shadow-sm" />
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Active Page Layers */}
      <div className="pt-2 border-t border-slate-100 space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <Layers size={12} className="text-sky-500" />
            <span>Page Layers ({pageBlocks.length})</span>
          </span>
        </div>
        {pageBlocks.length === 0 ? (
          <p className="text-[11px] text-slate-400 leading-relaxed">
            No custom UI blocks on this page yet. Use the <strong>Blocks</strong> tab to add banners, callouts, or stats.
          </p>
        ) : (
          <div className="space-y-1.5">
            {pageBlocks.map((b, idx) => (
              <div
                key={b.id}
                className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-xs ${
                  b.visible
                    ? 'border-slate-200 bg-slate-50'
                    : 'border-amber-200 bg-amber-50/50'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 shrink-0">
                    #{String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className={`truncate font-medium ${!b.visible ? 'opacity-60 line-through' : 'text-slate-800'}`}>
                    {b.title}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                      b.visible ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-600 text-white'
                    }`}
                  >
                    {b.visible ? 'VISIBLE' : 'HIDDEN'}
                  </span>
                  {onToggleBlockVisible && (
                    <button
                      type="button"
                      onClick={() => onToggleBlockVisible(b.id)}
                      className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-white transition shrink-0"
                      title={b.visible ? 'Hide Block' : 'Show Block'}
                    >
                      {b.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const AD_SLOT_META: Array<{ key: 'top' | 'left' | 'right'; title: string; hint: string }> = [
  {
    key: 'top',
    title: '1. Top Banner Ad',
    hint: 'Runs across the top above every full story',
  },
  {
    key: 'left',
    title: '2. Left Sidebar Ad',
    hint: 'Sticky skyscraper ad on the left side of articles',
  },
  {
    key: 'right',
    title: '3. Right Sidebar Ad',
    hint: 'Sticky skyscraper ad on the right side of articles',
  },
];

export function FigmaAdsManagerTab({
  theme,
  onUpdateArticleAds,
  onPreviewArticlePage,
}: {
  theme: ThemeConfig;
  onUpdateArticleAds: (nextAds: ArticleAdsConfig) => void;
  onPreviewArticlePage?: () => void;
}) {
  const ads: ArticleAdsConfig = theme.articleAds || {
    top: {
      enabled: false,
      mediaType: 'auto',
      mediaUrl: '',
      clickUrl: '',
      title: 'Top Leaderboard Ad',
      sponsorLabel: '',
      heightPx: 120,
      widthPx: 0,
      objectFit: 'cover',
      bgColor: '#F8FAFC',
    },
    left: {
      enabled: false,
      mediaType: 'auto',
      mediaUrl: '',
      clickUrl: '',
      title: 'Left Sidebar Ad',
      sponsorLabel: '',
      heightPx: 420,
      widthPx: 240,
      objectFit: 'contain',
      bgColor: '#F8FAFC',
    },
    right: {
      enabled: false,
      mediaType: 'auto',
      mediaUrl: '',
      clickUrl: '',
      title: 'Right Sidebar Ad',
      sponsorLabel: '',
      heightPx: 420,
      widthPx: 240,
      objectFit: 'cover',
      bgColor: '#F8FAFC',
    },
  };

  const [uploadingSlot, setUploadingSlot] = useState<'top' | 'left' | 'right' | null>(null);
  const [uploadError, setUploadError] = useState('');

  const updateSlot = (key: 'top' | 'left' | 'right', patch: Partial<AdSlotConfig>) => {
    onUpdateArticleAds({
      ...ads,
      [key]: {
        ...ads[key],
        ...patch,
      },
    });
  };

  const deleteSlot = (key: 'top' | 'left' | 'right') => {
    updateSlot(key, {
      enabled: false,
      mediaUrl: '',
      clickUrl: '',
    });
  };

  const compressImageForUpload = async (file: File): Promise<File> => {
    if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml' || file.size <= 1.8 * 1024 * 1024) {
      return file;
    }
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('read_failed'));
        reader.readAsDataURL(file);
      });
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = () => reject(new Error('img_failed'));
        i.src = dataUrl;
      });
      const maxDim = 1920;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/webp', 0.84)
      );
      if (!blob || blob.size >= file.size) return file;
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'ad-media';
      return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
    } catch {
      return file;
    }
  };

  const handleFileUpload = async (key: 'top' | 'left' | 'right', file?: File | null) => {
    if (!file) return;
    setUploadingSlot(key);
    setUploadError('');
    try {
      const preparedFile = await compressImageForUpload(file);
      if (preparedFile.size > 4.2 * 1024 * 1024) {
        setUploadError(
          `File is ${(preparedFile.size / (1024 * 1024)).toFixed(1)} MB — exceeds Vercel's 4.5 MB limit. Use a smaller file or paste a YouTube / Vimeo / video URL below.`
        );
        return;
      }
      const formData = new FormData();
      formData.append('file', preparedFile);
      formData.append('alt', `${key} article ad`);
      const res = await fetch('/api/media', { method: 'POST', body: formData });
      if (res.status === 413) {
        setUploadError('File exceeds the 4.5 MB server upload limit. Please compress it or paste a direct URL.');
        return;
      }
      const rawText = await res.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }
      if (!res.ok || !data?.media?.url) {
        setUploadError(data?.error || `Upload failed (HTTP ${res.status}).`);
        return;
      }
      const isVid = String(data.media.mimeType || '').startsWith('video/');
      updateSlot(key, {
        enabled: true,
        mediaUrl: data.media.url,
        mediaType: isVid ? 'video' : 'image',
      });
    } catch {
      setUploadError('Network error while uploading ad media.');
    } finally {
      setUploadingSlot(null);
    }
  };

  return (
    <div className="space-y-4 flex-1" data-testid="figma-ads-panel">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <div>
          <h3 className="font-serif font-bold text-sm text-slate-900">Article Page Ads</h3>
          <p className="text-[11px] text-slate-500">Top, Left &amp; Right image/video slots on all stories</p>
        </div>
        <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded uppercase">
          All Formats
        </span>
      </div>

      {onPreviewArticlePage && (
        <button
          type="button"
          onClick={onPreviewArticlePage}
          data-testid="preview-article-ads-btn"
          className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition"
        >
          <ExternalLink size={13} />
          <span>Preview Live Story Page with Ads</span>
        </button>
      )}

      {uploadError && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium">
          {uploadError}
        </div>
      )}

      <div className="space-y-3">
        {AD_SLOT_META.map((meta) => {
          const slot = ads[meta.key];
          return (
            <div
              key={meta.key}
              data-testid={`ad-slot-card-${meta.key}`}
              className={`p-3 rounded-xl border-2 space-y-2.5 transition ${
                slot.enabled
                  ? 'border-emerald-500 bg-emerald-50/40 ring-1 ring-emerald-500/20'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Megaphone size={13} className={slot.enabled ? 'text-emerald-700' : 'text-slate-400'} />
                    <span className="text-xs font-bold text-slate-900">{meta.title}</span>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-0.5">{meta.hint}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateSlot(meta.key, { enabled: !slot.enabled })}
                    data-testid={`ad-toggle-${meta.key}`}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase transition ${
                      slot.enabled
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                    }`}
                  >
                    {slot.enabled ? 'Active' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSlot(meta.key)}
                    data-testid={`ad-delete-${meta.key}`}
                    title="Delete / Remove Ad"
                    className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              {/* Upload Image / Video (All Formats) */}
              <label className="w-full py-1.5 px-2.5 rounded-lg bg-white hover:bg-emerald-50 border border-dashed border-emerald-400 text-[11px] font-bold text-emerald-800 flex items-center justify-center gap-1.5 cursor-pointer transition">
                <Upload size={12} />
                <span>
                  {uploadingSlot === meta.key
                    ? 'Uploading Media...'
                    : 'Upload Image or Video (All Formats)'}
                </span>
                <input
                  type="file"
                  accept="image/*,video/*,.mp4,.webm,.mov,.m4v,.ogv,.ogg,.mkv,.avi,.heic,.heif,.avif,.webp,.gif,.bmp,.tiff,.svg"
                  className="hidden"
                  onChange={(e) => handleFileUpload(meta.key, e.target.files?.[0])}
                />
              </label>

              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-1">
                  Image / Video URL (or YouTube / Vimeo)
                </label>
                <input
                  type="text"
                  data-testid={`ad-url-${meta.key}`}
                  value={slot.mediaUrl || ''}
                  onChange={(e) => updateSlot(meta.key, { mediaUrl: e.target.value })}
                  placeholder="/uploads/... or https://..."
                  className="w-full px-2.5 py-1.5 text-[11px] font-mono bg-white border border-slate-200 rounded-lg"
                />
              </div>

              {meta.key === 'top' ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block mb-1">Media Type</label>
                    <select
                      value={slot.mediaType || 'auto'}
                      onChange={(e) =>
                        updateSlot(meta.key, { mediaType: e.target.value as 'auto' | 'image' | 'video' })
                      }
                      className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="auto">Auto Detect</option>
                      <option value="image">Image</option>
                      <option value="video">Video</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block mb-1">
                      Height ({slot.heightPx}px)
                    </label>
                    <input
                      type="range"
                      data-testid={`ad-height-${meta.key}`}
                      min={70}
                      max={340}
                      step={10}
                      value={slot.heightPx}
                      onChange={(e) => updateSlot(meta.key, { heightPx: Number(e.target.value) })}
                      className="w-full accent-emerald-600 mt-1"
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-1">Media Type</label>
                      <select
                        value={slot.mediaType || 'auto'}
                        onChange={(e) =>
                          updateSlot(meta.key, { mediaType: e.target.value as 'auto' | 'image' | 'video' })
                        }
                        className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-lg"
                      >
                        <option value="auto">Auto Detect</option>
                        <option value="image">Image</option>
                        <option value="video">Video</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-1">Image Fit</label>
                      <select
                        value={slot.objectFit || 'contain'}
                        onChange={(e) =>
                          updateSlot(meta.key, { objectFit: e.target.value as 'cover' | 'contain' })
                        }
                        className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-lg"
                      >
                        <option value="contain">Show Full Image (Fit)</option>
                        <option value="cover">Fill Box (Cover)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-1">
                        Width ({slot.widthPx > 0 ? `${slot.widthPx}px` : 'Full'})
                      </label>
                      <input
                        type="range"
                        data-testid={`ad-width-${meta.key}`}
                        min={140}
                        max={440}
                        step={10}
                        value={slot.widthPx ?? 240}
                        onChange={(e) => updateSlot(meta.key, { widthPx: Number(e.target.value) })}
                        className="w-full accent-emerald-600 mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-1">
                        Height ({slot.heightPx}px)
                      </label>
                      <input
                        type="range"
                        data-testid={`ad-height-${meta.key}`}
                        min={60}
                        max={1200}
                        step={10}
                        value={slot.heightPx}
                        onChange={(e) => updateSlot(meta.key, { heightPx: Number(e.target.value) })}
                        className="w-full accent-emerald-600 mt-1"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-2 items-end">
                <div>
                  <label className="text-[10px] font-bold text-slate-600 block mb-1">Click Link URL</label>
                  <input
                    type="text"
                    value={slot.clickUrl || ''}
                    onChange={(e) => updateSlot(meta.key, { clickUrl: e.target.value })}
                    placeholder="https://sponsor.com"
                    className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-600 block mb-1">Badge Label</label>
                  {(slot.sponsorLabel || '').trim().length === 0 ? (
                    <button
                      type="button"
                      data-testid={`ad-badge-enable-${meta.key}`}
                      onClick={() => updateSlot(meta.key, { sponsorLabel: 'Sponsored' })}
                      className="w-full px-2 py-1 text-[11px] font-semibold bg-white hover:bg-emerald-50 text-slate-600 hover:text-emerald-800 border border-slate-200 hover:border-emerald-300 rounded-lg transition text-left"
                    >
                      None (Click to add)
                    </button>
                  ) : (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        data-testid={`ad-badge-input-${meta.key}`}
                        value={slot.sponsorLabel || ''}
                        onChange={(e) => updateSlot(meta.key, { sponsorLabel: e.target.value })}
                        placeholder="Badge name"
                        className="w-full px-2 py-1 text-[11px] bg-white border border-emerald-300 rounded-lg"
                      />
                      <button
                        type="button"
                        data-testid={`ad-badge-clear-${meta.key}`}
                        onClick={() => updateSlot(meta.key, { sponsorLabel: '' })}
                        className="px-1.5 py-1 text-[10px] font-bold bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 rounded-lg shrink-0"
                        title="Set Badge to None"
                      >
                        None
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {slot.placementMode === 'free' && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] font-semibold text-emerald-700">
                    Free Position ({Math.round(slot.xPct ?? 0)}%, {Math.round(slot.yPx ?? 0)}px)
                  </span>
                  <button
                    type="button"
                    data-testid={`ad-reset-pos-${meta.key}`}
                    onClick={() =>
                      updateSlot(meta.key, {
                        placementMode: 'slot',
                        xPct: undefined,
                        yPx: undefined,
                      })
                    }
                    className="px-2 py-1 text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-200 transition"
                  >
                    Reset Position
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
