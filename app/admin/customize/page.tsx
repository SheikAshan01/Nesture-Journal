'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import {
  Palette,
  Sliders,
  Sparkles,
  Save,
  CheckCircle,
  RotateCcw,
  Monitor,
  Tablet,
  Smartphone,
  ExternalLink,
  RefreshCw,
  Layers,
  Bookmark,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Trash2,
  Check,
  AlertTriangle,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Split,
  ArrowLeft,
  Plus,
  Type,
  Globe,
  Eye,
  EyeOff,
  LayoutGrid,
  MousePointer,
  X,
  Pencil,
  SquareDashedMousePointer,
  Megaphone,
  Undo2,
  Redo2,
} from 'lucide-react';
import {
  DEFAULT_THEME,
  BUILTIN_PRESETS,
  ThemePreset,
  StudioBackdropId,
  WEBSITE_PAGES_CATALOG,
  CustomUiBlock,
  ArticleAdsConfig,
  PageCustomization,
  getCategoryColor,
  FONT_HEADING_OPTIONS,
  FONT_BODY_OPTIONS,
  FONT_MONO_OPTIONS,
  FONT_SCALE_OPTIONS,
  HEADING_WEIGHT_OPTIONS,
  HEADING_STYLE_OPTIONS,
  LINE_HEIGHT_OPTIONS,
  LETTER_SPACING_OPTIONS,
  FONT_STYLE_PRESETS,
  FontStylePreset,
  getFontStack,
  normalizeTheme,
} from '@/lib/theme';
import { applyThemeToDOM } from '@/components/common/ThemeProvider';
import {
  FigmaBlocksBuilderTab,
  FigmaPagesAndVisibilityTab,
  FigmaAdsManagerTab,
  ExtendedCustomUiBlock,
  ExtendedPageCustomization,
  SectionCustomization,
  ElementCustomization,
} from '@/components/admin/FigmaStudioPanels';

interface ColorPack {
  id: string;
  name: string;
  description: string;
  primary: string;
  secondary: string;
  navy: string;
  accent: string;
  background: string;
  surface: string;
  softBg: string;
  tag: string;
}

const COLOR_PACKS: ColorPack[] = [
  {
    id: 'emerald',
    name: 'Emerald Editorial Ivory',
    description: 'Authoritative real estate editorial styling on warm gallery ivory.',
    primary: '#008F5A',
    secondary: '#006B45',
    navy: '#071B2B',
    accent: '#059669',
    background: '#FBFBF8',
    surface: '#FFFFFF',
    softBg: '#EFF5F2',
    tag: 'DEFAULT EDITORIAL',
  },
  {
    id: 'luxury_midnight',
    name: 'Midnight Luxury',
    description: 'Ultra-luxury properties & global penthouses with warm champagne tint.',
    primary: '#D97706',
    secondary: '#B45309',
    navy: '#0B132B',
    accent: '#F59E0B',
    background: '#F6F4EF',
    surface: '#FFFEFA',
    softBg: '#EDE9DF',
    tag: 'ULTRA LUXURY',
  },
  {
    id: 'crimson',
    name: 'Crimson Broadsheet',
    description: 'Dynamic markets, REIT investments & breaking financial scoops.',
    primary: '#DC2626',
    secondary: '#991B1B',
    navy: '#18181B',
    accent: '#EF4444',
    background: '#FAF8F6',
    surface: '#FFFFFF',
    softBg: '#F3EEEE',
    tag: 'FINANCIAL SCOOPS',
  },
  {
    id: 'proptech',
    name: 'Ocean PropTech',
    description: 'Smart cities, AI proptech & architectural technology on cool mist.',
    primary: '#0284C7',
    secondary: '#0369A1',
    navy: '#0F172A',
    accent: '#38BDF8',
    background: '#F1F6FA',
    surface: '#FFFFFF',
    softBg: '#E4EEF6',
    tag: 'PROPTECH & AI',
  },
  {
    id: 'indigo',
    name: 'Indigo Research',
    description: 'Institutional research, macroeconomic policy & data.',
    primary: '#4F46E5',
    secondary: '#3730A3',
    navy: '#1E1B4B',
    accent: '#6366F1',
    background: '#F4F5FA',
    surface: '#FFFFFF',
    softBg: '#E9EBF6',
    tag: 'INSTITUTIONAL',
  },
  {
    id: 'monochrome',
    name: 'Swiss Crisp Slate',
    description: 'Timeless Swiss typographic layout on crisp gallery slate.',
    primary: '#18181B',
    secondary: '#27272A',
    navy: '#09090B',
    accent: '#52525B',
    background: '#F3F4F6',
    surface: '#FFFFFF',
    softBg: '#E5E7EB',
    tag: 'SWISS MONOCHROME',
  },
];

const QUICK_BG_MOODS: Array<{
  id: string;
  label: string;
  backgroundColor: string;
  surfaceColor: string;
  softBgColor: string;
  navyColor: string;
  swatch: string;
}> = [
  {
    id: 'crisp-white',
    label: 'Crisp White',
    backgroundColor: '#FFFFFF',
    surfaceColor: '#FFFFFF',
    softBgColor: '#F5F7F6',
    navyColor: '#071B2B',
    swatch: '#FFFFFF',
  },
  {
    id: 'warm-ivory',
    label: 'Warm Ivory',
    backgroundColor: '#FAF7F2',
    surfaceColor: '#FFFFFF',
    softBgColor: '#F2ECE1',
    navyColor: '#1E293B',
    swatch: '#FAF7F2',
  },
  {
    id: 'cool-mist',
    label: 'Cool Mist',
    backgroundColor: '#EFF5FB',
    surfaceColor: '#FFFFFF',
    softBgColor: '#E2ECF5',
    navyColor: '#0F172A',
    swatch: '#EFF5FB',
  },
  {
    id: 'sage-paper',
    label: 'Sage Paper',
    backgroundColor: '#F2F7F4',
    surfaceColor: '#FFFFFF',
    softBgColor: '#E4EFE9',
    navyColor: '#0B2820',
    swatch: '#F2F7F4',
  },
  {
    id: 'dusk-slate',
    label: 'Dusk Slate',
    backgroundColor: '#1E293B',
    surfaceColor: '#F8FAFC',
    softBgColor: '#334155',
    navyColor: '#0F172A',
    swatch: '#1E293B',
  },
];

const STUDIO_BACKDROPS: Record<
  StudioBackdropId,
  {
    label: string;
    dot: string;
    isLight: boolean;
    shell: string;
    header: string;
    mirrorSection: string;
    mirrorBar: string;
    mirrorCanvas: string;
  }
> = {
  'daylight-ivory': {
    label: 'Daylight',
    dot: '#F8FAFC',
    isLight: true,
    shell: 'bg-[#EEF2F7] text-slate-900',
    header: 'bg-white/95 border-slate-200 text-slate-900',
    mirrorSection: 'bg-[#E2E8F0] border-slate-300/90',
    mirrorBar: 'border-slate-300/80 text-slate-700',
    mirrorCanvas: 'bg-[#CBD5E1]/70 border-slate-300',
  },
  'slate-dusk': {
    label: 'Slate',
    dot: '#3B4D7A',
    isLight: false,
    shell: 'bg-[#161E31] text-slate-100',
    header: 'bg-[#1D2740]/95 border-slate-700/80 text-slate-100',
    mirrorSection: 'bg-[#1F2A44] border-slate-700/80',
    mirrorBar: 'border-slate-700/80 text-slate-300',
    mirrorCanvas: 'bg-[#12192B] border-slate-700/60',
  },
  'graphite-pro': {
    label: 'Midnight',
    dot: '#1E293B',
    isLight: false,
    shell: 'bg-[#12151C] text-slate-100',
    header: 'bg-[#191D27]/95 border-slate-700/80 text-slate-100',
    mirrorSection: 'bg-[#1D222D] border-slate-700/80',
    mirrorBar: 'border-slate-700/80 text-slate-300',
    mirrorCanvas: 'bg-[#0F1218] border-slate-800/70',
  },
  'ocean-slate': {
    label: 'Teal',
    dot: '#0F766E',
    isLight: false,
    shell: 'bg-[#0E222B] text-slate-100',
    header: 'bg-[#132E3A]/95 border-teal-800/70 text-slate-100',
    mirrorSection: 'bg-[#153442] border-teal-800/70',
    mirrorBar: 'border-teal-800/70 text-slate-200',
    mirrorCanvas: 'bg-[#0B1B22] border-teal-900/60',
  },
};

const CATEGORY_NAMES: Record<string, string> = {
  residential: 'Residential Housing',
  commercial: 'Commercial Real Estate',
  international: 'Global Markets & Penthouses',
  finance: 'Finance & Mortgage Rates',
  legal: 'Legal & RERA Regulations',
  'realty-tech': 'RealtyTech & PropTech AI',
  development: 'Infrastructure & Development',
  general: 'General Editorial Intelligence',
};

export default function VisualCustomizerStudio() {
  const [theme, setTheme] = useState(DEFAULT_THEME);
  const [activeTab, setActiveTab] = useState<
    'packs' | 'fonts' | 'palette' | 'blocks' | 'ads' | 'pages' | 'categories' | 'presets'
  >('packs');
  const [activePagePath, setActivePagePath] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search).get('page');
      if (p && p.startsWith('/')) return p;
    }
    return '/';
  });
  const [canvasZoom, setCanvasZoom] = useState<'fit' | '50' | '65' | '75' | '85' | '100'>('fit');
  const [isFullscreenPreview, setIsFullscreenPreview] = useState(false);
  const [showInspectorDock, setShowInspectorDock] = useState(true);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const [canvasBoxSize, setCanvasBoxSize] = useState<{ w: number; h: number }>({ w: 960, h: 700 });
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [iframeKey, setIframeKey] = useState(1);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [paletteScope, setPaletteScope] = useState<'global' | 'page'>('global');
  const [selectedSectionKey, setSelectedSectionKey] = useState<string | null>(null);
  const [draftPlacementTarget, setDraftPlacementTarget] = useState<string>('top');
  const [draftPreviewBlock, setDraftPreviewBlock] = useState<ExtendedCustomUiBlock | null>(null);
  const [discoveredSections, setDiscoveredSections] = useState<Array<{ key: string; label: string }>>([]);
  const [studioMode, setStudioMode] = useState<'section' | 'element' | 'draw-box'>('section');
  const [selectedElement, setSelectedElement] = useState<{
    pagePath: string;
    elementKey: string;
    tagName: string;
    label: string;
    currentText: string;
    sectionKey?: string;
  } | null>(null);
  const [draftDimensions, setDraftDimensions] = useState<{
    placementMode?: 'slot' | 'free';
    xPct?: number;
    yPx?: number;
    widthPx?: number;
    heightPx?: number;
    minHeight?: string;
    maxWidth?: string;
  } | null>(null);
  const historyPastRef = useRef<typeof DEFAULT_THEME[]>([]);
  const historyFutureRef = useRef<typeof DEFAULT_THEME[]>([]);
  const lastCommittedJsonRef = useRef<string>('');
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);


  // Presets State (load custom presets after mount to avoid SSR hydration mismatch #425/#422)
  const [presets, setPresets] = useState<ThemePreset[]>(BUILTIN_PRESETS);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('nesture_custom_presets');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setPresets([...BUILTIN_PRESETS, ...parsed]);
        }
      }
    } catch {}
  }, []);
  const [newPresetName, setNewPresetName] = useState('');
  const [showSavePresetModal, setShowSavePresetModal] = useState(false);

  // Confirmation Modal State
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  // Drag-and-drop state for categories
  const [draggedCatIdx, setDraggedCatIdx] = useState<number | null>(null);

  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const syncSize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (w && h) setCanvasBoxSize(prev => prev.w === w && prev.h === h ? prev : {w,h});
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [showInspectorDock, isFullscreenPreview]);

  const commitSectionResize = useRef<(key: string, patch: Partial<SectionCustomization>) => void>(() => {});

  // Load existing theme + listen for live resize messages from the preview iframe
  useEffect(() => {
    fetch('/api/theme', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data.theme) {
          const normalized = normalizeTheme(data.theme);
          lastCommittedJsonRef.current = JSON.stringify(normalized);
          setTheme(normalized);
          applyThemeToDOM(normalized);
        }
      })
      .catch((err) => console.error(err));

    const postToMirror = (payload: unknown) => {
      try {
        iframeRef.current?.contentWindow?.postMessage(payload, '*');
      } catch {}
      try {
        const channel = new BroadcastChannel('nesture_theme_channel');
        channel.postMessage(payload);
        channel.close();
      } catch {}
    };

    const handleStudioPayload = (data: any) => {
      if (!data || typeof data !== 'object') return;
      if (data.type === 'NESTURE_CUSTOMIZER_RESIZE' && data.partial) {
        setTheme((prev) => {
          const next = normalizeTheme({ ...prev, ...data.partial });
          applyThemeToDOM(next);
          try {
            localStorage.setItem('nesture_theme', JSON.stringify(next));
          } catch {}
          postToMirror({ type: 'THEME_UPDATE', theme: next });
          return next;
        });
        setHasChanges(true);
      } else if (data.type === 'STUDIO_SECTIONS_DISCOVERED' && Array.isArray(data.sections)) {
        setDiscoveredSections(
          data.sections
            .filter((s: any) => s && typeof s.key === 'string')
            .map((s: any) => ({ key: s.key, label: typeof s.label === 'string' && s.label ? s.label : s.key }))
        );
      } else if (data.type === 'STUDIO_SELECT_SECTION' && typeof data.sectionKey === 'string') {
        setSelectedSectionKey(data.sectionKey);
        setSelectedElement(null);
      } else if (data.type === 'STUDIO_SELECT_ELEMENT' && typeof data.elementKey === 'string') {
        setSelectedElement({
          pagePath: typeof data.pagePath === 'string' && data.pagePath ? data.pagePath : '/',
          elementKey: data.elementKey,
          tagName: typeof data.tagName === 'string' ? data.tagName : 'element',
          label: typeof data.label === 'string' && data.label ? data.label : data.elementKey,
          currentText: typeof data.currentText === 'string' ? data.currentText : '',
          sectionKey: typeof data.sectionKey === 'string' ? data.sectionKey : undefined,
        });
        setSelectedSectionKey(null);
      } else if (data.type === 'STUDIO_DRAW_BOX_COMPLETE') {
        const isFree = data.placementMode === 'free';
        if (isFree) {
          setDraftPlacementTarget('free');
        } else if (typeof data.placementTarget === 'string' && data.placementTarget) {
          setDraftPlacementTarget(data.placementTarget);
        }
        setDraftDimensions({
          placementMode: isFree ? 'free' : 'slot',
          xPct: typeof data.xPct === 'number' ? data.xPct : undefined,
          yPx: typeof data.yPx === 'number' ? data.yPx : undefined,
          widthPx: typeof data.widthPx === 'number' ? data.widthPx : undefined,
          heightPx: typeof data.heightPx === 'number' ? data.heightPx : undefined,
          minHeight: typeof data.heightPx === 'number' && data.heightPx > 20 ? `${Math.round(data.heightPx)}px` : undefined,
          maxWidth: typeof data.widthPx === 'number' && data.widthPx > 40 ? `${Math.round(data.widthPx)}px` : undefined,
        });
        setActiveTab('blocks');
        setStudioMode('section');
      } else if (data.type === 'STUDIO_MOVE_BLOCK') {
        if (data.isDraft) {
          setDraftPreviewBlock((prev) =>
            prev
              ? {
                  ...prev,
                  xPct: typeof data.xPct === 'number' ? data.xPct : prev.xPct,
                  yPx: typeof data.yPx === 'number' ? data.yPx : prev.yPx,
                }
              : prev
          );
          setDraftDimensions((prev) =>
            prev
              ? {
                  ...prev,
                  xPct: typeof data.xPct === 'number' ? data.xPct : prev.xPct,
                  yPx: typeof data.yPx === 'number' ? data.yPx : prev.yPx,
                }
              : prev
          );
        } else if (typeof data.blockId === 'string') {
          setTheme((prev) => {
            const nextBlocks = (prev.customBlocks || []).map((b) =>
              b.id === data.blockId
                ? {
                    ...b,
                    xPct: typeof data.xPct === 'number' ? data.xPct : b.xPct,
                    yPx: typeof data.yPx === 'number' ? data.yPx : b.yPx,
                  }
                : b
            );
            const next = normalizeTheme({ ...prev, customBlocks: nextBlocks });
            postToMirror({ type: 'THEME_UPDATE', theme: next });
            return next;
          });
          setHasChanges(true);
        }
      } else if (data.type === 'STUDIO_RESIZE_BLOCK') {
        if (data.isDraft) {
          setDraftPreviewBlock((prev) =>
            prev
              ? {
                  ...prev,
                  widthPx: typeof data.widthPx === 'number' ? data.widthPx : prev.widthPx,
                  heightPx: typeof data.heightPx === 'number' ? data.heightPx : prev.heightPx,
                  minHeight: typeof data.heightPx === 'number' ? `${Math.round(data.heightPx)}px` : prev.minHeight,
                  maxWidth: typeof data.widthPx === 'number' ? `${Math.round(data.widthPx)}px` : prev.maxWidth,
                }
              : prev
          );
          setDraftDimensions((prev) =>
            prev
              ? {
                  ...prev,
                  widthPx: typeof data.widthPx === 'number' ? data.widthPx : prev.widthPx,
                  heightPx: typeof data.heightPx === 'number' ? data.heightPx : prev.heightPx,
                  minHeight: typeof data.heightPx === 'number' ? `${Math.round(data.heightPx)}px` : prev.minHeight,
                  maxWidth: typeof data.widthPx === 'number' ? `${Math.round(data.widthPx)}px` : prev.maxWidth,
                }
              : prev
          );
        } else if (typeof data.blockId === 'string') {
          setTheme((prev) => {
            const nextBlocks = (prev.customBlocks || []).map((b) =>
              b.id === data.blockId
                ? {
                    ...b,
                    widthPx: typeof data.widthPx === 'number' ? data.widthPx : b.widthPx,
                    heightPx: typeof data.heightPx === 'number' ? data.heightPx : b.heightPx,
                    minHeight: typeof data.heightPx === 'number' ? `${Math.round(data.heightPx)}px` : b.minHeight,
                    maxWidth: typeof data.widthPx === 'number' ? `${Math.round(data.widthPx)}px` : b.maxWidth,
                  }
                : b
            );
            const next = normalizeTheme({ ...prev, customBlocks: nextBlocks });
            postToMirror({ type: 'THEME_UPDATE', theme: next });
            return next;
          });
          setHasChanges(true);
        }
      } else if (data.type === 'STUDIO_KEY_UNDO') {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
      } else if (data.type === 'STUDIO_KEY_REDO') {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true }));
      } else if (data.type === 'STUDIO_ROUTE_CHANGED' && typeof data.pathname === 'string' && data.pathname.startsWith('/')) {
        setActivePagePath(data.pathname);
        setSelectedSectionKey(null);
        setSelectedElement(null);
      } else if (data.type === 'STUDIO_INSERT_BLOCK_AT' && typeof data.placementTarget === 'string') {
        setDraftPlacementTarget(data.placementTarget);
        setActiveTab('blocks');
      } else if (data.type === 'STUDIO_RESIZE_SECTION' && typeof data.sectionKey === 'string') {
        commitSectionResize.current(data.sectionKey, {
          ...(typeof data.minHeight === 'string' ? { minHeight: data.minHeight } : {}),
          ...(typeof data.maxWidth === 'string' ? { maxWidth: data.maxWidth } : {}),
          ...(typeof data.paddingY === 'string' ? { paddingY: data.paddingY } : {}),
        });
      } else if (data.type === 'STUDIO_SECTION_ACTION' && typeof data.sectionKey === 'string') {
        const key = data.sectionKey as string;
        const action = data.action as 'hide' | 'show' | 'up' | 'down';
        setTheme((prev) => {
          const prevOverrides = ((prev as any).sectionOverrides || {}) as Record<string, SectionCustomization>;
          const current = prevOverrides[key] || {};
          let patch: Partial<SectionCustomization> = {};
          if (action === 'hide' || action === 'show') {
            patch = { hidden: action === 'hide' };
          } else if (action === 'up' || action === 'down') {
            const curOrder = typeof current.order === 'number' ? current.order : 0;
            patch = { order: action === 'up' ? curOrder - 1 : curOrder + 1 };
          }
          const nextOverrides: Record<string, SectionCustomization> = {
            ...prevOverrides,
            [key]: { ...current, ...patch },
          };
          const next = normalizeTheme({ ...prev, sectionOverrides: nextOverrides } as any);
          applyThemeToDOM(next);
          try {
            localStorage.setItem('nesture_theme', JSON.stringify(next));
          } catch {}
          postToMirror({ type: 'THEME_UPDATE', theme: next });
          return next;
        });
        setHasChanges(true);
      } else if (data.type === 'STUDIO_RESIZE_AD' && ['top', 'left', 'right'].includes(data.slotKey)) {
        const slotKey = data.slotKey as 'top' | 'left' | 'right';
        setTheme((prev) => {
          const prevAds = prev.articleAds || DEFAULT_THEME.articleAds;
          const curSlot = prevAds[slotKey];
          const next = normalizeTheme({
            ...prev,
            articleAds: {
              ...prevAds,
              [slotKey]: {
                ...curSlot,
                widthPx: typeof data.widthPx === 'number' ? data.widthPx : curSlot.widthPx,
                heightPx: typeof data.heightPx === 'number' ? data.heightPx : curSlot.heightPx,
              },
            },
          });
          applyThemeToDOM(next);
          try {
            localStorage.setItem('nesture_theme', JSON.stringify(next));
          } catch {}
          postToMirror({ type: 'THEME_UPDATE', theme: next });
          return next;
        });
        setHasChanges(true);
      } else if (data.type === 'STUDIO_DELETE_AD' && ['top', 'left', 'right'].includes(data.slotKey)) {
        const slotKey = data.slotKey as 'top' | 'left' | 'right';
        setTheme((prev) => {
          const prevAds = prev.articleAds || DEFAULT_THEME.articleAds;
          const curSlot = prevAds[slotKey];
          const next = normalizeTheme({
            ...prev,
            articleAds: {
              ...prevAds,
              [slotKey]: {
                ...curSlot,
                enabled: false,
                mediaUrl: '',
                clickUrl: '',
              },
            },
          });
          applyThemeToDOM(next);
          try {
            localStorage.setItem('nesture_theme', JSON.stringify(next));
          } catch {}
          postToMirror({ type: 'THEME_UPDATE', theme: next });
          return next;
        });
        setHasChanges(true);
      } else if (data.type === 'STUDIO_MOVE_AD' && ['top', 'left', 'right'].includes(data.slotKey)) {
        const slotKey = data.slotKey as 'top' | 'left' | 'right';
        setTheme((prev) => {
          const prevAds = prev.articleAds || DEFAULT_THEME.articleAds;
          const curSlot = prevAds[slotKey];
          const next = normalizeTheme({
            ...prev,
            articleAds: {
              ...prevAds,
              [slotKey]: {
                ...curSlot,
                placementMode: 'free',
                xPct: typeof data.xPct === 'number' ? data.xPct : curSlot.xPct,
                yPx: typeof data.yPx === 'number' ? data.yPx : curSlot.yPx,
                widthPx: typeof data.widthPx === 'number' ? data.widthPx : curSlot.widthPx,
              },
            },
          });
          applyThemeToDOM(next);
          try {
            localStorage.setItem('nesture_theme', JSON.stringify(next));
          } catch {}
          postToMirror({ type: 'THEME_UPDATE', theme: next });
          return next;
        });
        setHasChanges(true);
      } else if (data.type === 'STUDIO_DELETE_BLOCK') {
        if (data.isDraft) {
          setDraftPreviewBlock(null);
          setDraftDimensions(null);
          setDraftPlacementTarget('bottom');
          postToMirror({ type: 'STUDIO_DRAFT_BLOCK', draftBlock: null });
        } else if (typeof data.blockId === 'string') {
          setTheme((prev) => {
            const nextBlocks = (prev.customBlocks || []).filter((b) => b.id !== data.blockId);
            const next = normalizeTheme({ ...prev, customBlocks: nextBlocks });
            applyThemeToDOM(next);
            try {
              localStorage.setItem('nesture_theme', JSON.stringify(next));
            } catch {}
            postToMirror({ type: 'THEME_UPDATE', theme: next });
            return next;
          });
          setHasChanges(true);
        }
      } else if (data.type === 'STUDIO_EDIT_BLOCK') {
        setActiveTab('blocks');
      } else if (data.type === 'STUDIO_RESIZE_AD' && ['top', 'left', 'right'].includes(data.slotKey)) {
        const slotKey = data.slotKey as 'top' | 'left' | 'right';
        setTheme((prev) => {
          const prevAds = prev.articleAds || DEFAULT_THEME.articleAds;
          const curSlot = prevAds[slotKey];
          const next = normalizeTheme({
            ...prev,
            articleAds: {
              ...prevAds,
              [slotKey]: {
                ...curSlot,
                widthPx: typeof data.widthPx === 'number' ? data.widthPx : curSlot.widthPx,
                heightPx: typeof data.heightPx === 'number' ? data.heightPx : curSlot.heightPx,
              },
            },
          });
          applyThemeToDOM(next);
          try {
            localStorage.setItem('nesture_theme', JSON.stringify(next));
          } catch {}
          postToMirror({ type: 'THEME_UPDATE', theme: next });
          return next;
        });
        setHasChanges(true);
      } else if (data.type === 'STUDIO_DELETE_AD' && ['top', 'left', 'right'].includes(data.slotKey)) {
        const slotKey = data.slotKey as 'top' | 'left' | 'right';
        setTheme((prev) => {
          const prevAds = prev.articleAds || DEFAULT_THEME.articleAds;
          const curSlot = prevAds[slotKey];
          const next = normalizeTheme({
            ...prev,
            articleAds: {
              ...prevAds,
              [slotKey]: {
                ...curSlot,
                enabled: false,
                mediaUrl: '',
                clickUrl: '',
              },
            },
          });
          applyThemeToDOM(next);
          try {
            localStorage.setItem('nesture_theme', JSON.stringify(next));
          } catch {}
          postToMirror({ type: 'THEME_UPDATE', theme: next });
          return next;
        });
        setHasChanges(true);
      } else if (data.type === 'STUDIO_MOVE_AD' && ['top', 'left', 'right'].includes(data.slotKey)) {
        const slotKey = data.slotKey as 'top' | 'left' | 'right';
        setTheme((prev) => {
          const prevAds = prev.articleAds || DEFAULT_THEME.articleAds;
          const curSlot = prevAds[slotKey];
          const next = normalizeTheme({
            ...prev,
            articleAds: {
              ...prevAds,
              [slotKey]: {
                ...curSlot,
                placementMode: 'free',
                xPct: typeof data.xPct === 'number' ? data.xPct : curSlot.xPct,
                yPx: typeof data.yPx === 'number' ? data.yPx : curSlot.yPx,
                widthPx: typeof data.widthPx === 'number' ? data.widthPx : curSlot.widthPx,
              },
            },
          });
          applyThemeToDOM(next);
          try {
            localStorage.setItem('nesture_theme', JSON.stringify(next));
          } catch {}
          postToMirror({ type: 'THEME_UPDATE', theme: next });
          return next;
        });
        setHasChanges(true);
      } else if (data.type === 'STUDIO_DELETE_BLOCK') {
        if (data.isDraft) {
          setDraftPreviewBlock(null);
          setDraftDimensions(null);
          setDraftPlacementTarget('bottom');
          postToMirror({ type: 'STUDIO_DRAFT_BLOCK', draftBlock: null });
        } else if (typeof data.blockId === 'string') {
          setTheme((prev) => {
            const nextBlocks = (prev.customBlocks || []).filter((b) => b.id !== data.blockId);
            const next = normalizeTheme({ ...prev, customBlocks: nextBlocks });
            applyThemeToDOM(next);
            try {
              localStorage.setItem('nesture_theme', JSON.stringify(next));
            } catch {}
            postToMirror({ type: 'THEME_UPDATE', theme: next });
            return next;
          });
          setHasChanges(true);
        }
      } else if (data.type === 'STUDIO_EDIT_BLOCK') {
        setActiveTab('blocks');
      }
    };

    const handleMessage = (event: MessageEvent) => {
      if (event.origin === location.origin && event.source === iframeRef.current?.contentWindow) {
        handleStudioPayload(event.data);
      }
    };

    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('nesture_theme_channel');
      channel.onmessage = (event) => handleStudioPayload(event.data);
    } catch {}

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      try {
        channel?.close();
      } catch {}
    };
  }, []);

  // Broadcast live draft block & selected section to mirror iframe
  useEffect(() => {
    const payload = {
      type: 'STUDIO_DRAFT_BLOCK',
      draftBlock: draftPreviewBlock,
      selectedSectionKey,
    };
    try {
      iframeRef.current?.contentWindow?.postMessage(payload, '*');
    } catch {}
    try {
      const channel = new BroadcastChannel('nesture_theme_channel');
      channel.postMessage(payload);
      channel.close();
    } catch {}
  }, [draftPreviewBlock, selectedSectionKey]);

  // Broadcast active studio mode & selected element to mirror iframe
  useEffect(() => {
    const modePayload = { type: 'STUDIO_SET_MODE', mode: studioMode };
    const elPayload = { type: 'STUDIO_SELECT_ELEMENT', elementKey: selectedElement?.elementKey || null };
    try {
      iframeRef.current?.contentWindow?.postMessage(modePayload, '*');
      iframeRef.current?.contentWindow?.postMessage(elPayload, '*');
    } catch {}
    try {
      const channel = new BroadcastChannel('nesture_theme_channel');
      channel.postMessage(modePayload);
      channel.postMessage(elPayload);
      channel.close();
    } catch {}
  }, [studioMode, selectedElement]);

  // Clear selected section & element when switching page path
  useEffect(() => {
    setSelectedSectionKey(null);
    setSelectedElement(null);
    setDiscoveredSections([]);
  }, [activePagePath]);

  // Broadcast theme update to local DOM, iframe, localStorage, and BroadcastChannel
  const broadcastTheme = useCallback(
    (newTheme: typeof DEFAULT_THEME, options?: { skipHistory?: boolean }) => {
      if (!options?.skipHistory) {
        const nextJson = JSON.stringify(newTheme);
        if (lastCommittedJsonRef.current && lastCommittedJsonRef.current !== nextJson) {
          try {
            const prevSnapshot = JSON.parse(lastCommittedJsonRef.current) as typeof DEFAULT_THEME;
            historyPastRef.current = [...historyPastRef.current.slice(-39), prevSnapshot];
            historyFutureRef.current = [];
            setCanUndo(true);
            setCanRedo(false);
          } catch {}
        }
        lastCommittedJsonRef.current = nextJson;
      }

      applyThemeToDOM(newTheme);
      try {
        iframeRef.current?.contentWindow?.postMessage({ type: 'THEME_UPDATE', theme: newTheme }, '*');
      } catch {}
      try {
        localStorage.setItem('nesture_theme', JSON.stringify(newTheme));
        const channel = new BroadcastChannel('nesture_theme_channel');
        channel.postMessage({ type: 'THEME_UPDATE', theme: newTheme });
        channel.close();
      } catch {}
    },
    []
  );

  const handleUndo = useCallback(() => {
    const past = historyPastRef.current;
    if (past.length === 0) return;
    const prevSnapshot = past[past.length - 1];
    historyPastRef.current = past.slice(0, -1);
    historyFutureRef.current = [theme, ...historyFutureRef.current.slice(0, 39)];
    lastCommittedJsonRef.current = JSON.stringify(prevSnapshot);
    setTheme(prevSnapshot);
    broadcastTheme(prevSnapshot, { skipHistory: true });
    setCanUndo(historyPastRef.current.length > 0);
    setCanRedo(true);
    setHasChanges(true);
  }, [theme, broadcastTheme]);

  const handleRedo = useCallback(() => {
    const future = historyFutureRef.current;
    if (future.length === 0) return;
    const nextSnapshot = future[0];
    historyFutureRef.current = future.slice(1);
    historyPastRef.current = [...historyPastRef.current.slice(-39), theme];
    lastCommittedJsonRef.current = JSON.stringify(nextSnapshot);
    setTheme(nextSnapshot);
    broadcastTheme(nextSnapshot, { skipHistory: true });
    setCanUndo(true);
    setCanRedo(historyFutureRef.current.length > 0);
    setHasChanges(true);
  }, [theme, broadcastTheme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (isTextInput) return;

      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'z' && !e.shiftKey) {
          e.preventDefault();
          handleUndo();
        } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const handleDraftBlockChange = useCallback((draft: ExtendedCustomUiBlock | null) => {
    setDraftPreviewBlock(draft);
  }, []);


  // Color Pack Selector
  const handlePackSelect = (pack: ColorPack) => {
    const nextTheme = normalizeTheme({
      ...theme,
      colorPack: pack.id,
      primaryColor: pack.primary,
      secondaryColor: pack.secondary,
      navyColor: pack.navy,
      accentColor: pack.accent,
      backgroundColor: pack.background,
      surfaceColor: pack.surface,
      softBgColor: pack.softBg,
    });
    setTheme(nextTheme);
    broadcastTheme(nextTheme);
    setHasChanges(true);
  };

  // Quick Background Mood Selector
  const handleBackgroundMoodSelect = (mood: (typeof QUICK_BG_MOODS)[number]) => {
    const nextTheme = normalizeTheme({
      ...theme,
      colorPack: 'custom',
      backgroundColor: mood.backgroundColor,
      surfaceColor: mood.surfaceColor,
      softBgColor: mood.softBgColor,
      navyColor: mood.navyColor,
    });
    setTheme(nextTheme);
    broadcastTheme(nextTheme);
    setHasChanges(true);
  };

  // Color Change Handler
  const handleColorChange = (key: string, value: string) => {
    const nextTheme = { ...theme, [key]: value, colorPack: 'custom' };
    setTheme(nextTheme);
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim())) {
      broadcastTheme(nextTheme);
    }
    setHasChanges(true);
  };

  // Apply 1-Click Font Style Preset
  const handleFontPresetSelect = (preset: FontStylePreset) => {
    const nextTheme = normalizeTheme({
      ...theme,
      fontPreset: preset.id,
      headingFont: preset.headingFont,
      bodyFont: preset.bodyFont,
      monoFont: preset.monoFont,
      fontScale: preset.fontScale,
      headingWeight: preset.headingWeight,
      headingStyle: preset.headingStyle,
      lineHeightPreset: preset.lineHeightPreset,
      letterSpacingPreset: preset.letterSpacingPreset,
    });
    setTheme(nextTheme);
    broadcastTheme(nextTheme);
    setHasChanges(true);
  };

  // Update Individual Typography Field
  const handleTypographyChange = (
    key:
      | 'headingFont'
      | 'bodyFont'
      | 'monoFont'
      | 'fontScale'
      | 'headingWeight'
      | 'headingStyle'
      | 'lineHeightPreset'
      | 'letterSpacingPreset',
    value: string
  ) => {
    const nextTheme = normalizeTheme({
      ...theme,
      fontPreset: 'custom',
      [key]: value,
    });
    setTheme(nextTheme);
    broadcastTheme(nextTheme);
    setHasChanges(true);
  };

  const handleResetTypography = () => {
    const nextTheme = normalizeTheme({
      ...theme,
      fontPreset: DEFAULT_THEME.fontPreset,
      headingFont: DEFAULT_THEME.headingFont,
      bodyFont: DEFAULT_THEME.bodyFont,
      monoFont: DEFAULT_THEME.monoFont,
      fontScale: DEFAULT_THEME.fontScale,
      headingWeight: DEFAULT_THEME.headingWeight,
      headingStyle: DEFAULT_THEME.headingStyle,
      lineHeightPreset: DEFAULT_THEME.lineHeightPreset,
      letterSpacingPreset: DEFAULT_THEME.letterSpacingPreset,
    });
    setTheme(nextTheme);
    broadcastTheme(nextTheme);
    setHasChanges(true);
  };

  // Category Color Change
  const handleCategoryColorChange = (catSlug: string, color: string) => {
    const nextTheme = {
      ...theme,
      categoryColors: {
        ...theme.categoryColors,
        [catSlug]: color,
      },
    };
    setTheme(nextTheme);
    broadcastTheme(nextTheme);
    setHasChanges(true);
  };

  // Category Reorder Handler (Move Up/Down)
  const handleMoveCategory = (index: number, direction: 'up' | 'down') => {
    const currentOrder = [...(theme.categoryOrder || DEFAULT_THEME.categoryOrder)];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= currentOrder.length) return;

    const temp = currentOrder[index];
    currentOrder[index] = currentOrder[targetIndex];
    currentOrder[targetIndex] = temp;

    const nextTheme = {
      ...theme,
      categoryOrder: currentOrder,
    };
    setTheme(nextTheme);
    broadcastTheme(nextTheme);
    setHasChanges(true);
  };

  // Save Current as New Preset
  const handleSavePresetSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newPresetName.trim()) return;

    const newPreset: ThemePreset = {
      id: `custom-${Date.now()}`,
      name: newPresetName.trim(),
      tagline: 'Custom user-saved layout & color configuration.',
      badge: 'CUSTOM',
      primaryColor: theme.primaryColor,
      navyColor: theme.navyColor,
      theme: { ...theme },
    };

    const updatedPresets = [...presets, newPreset];
    setPresets(updatedPresets);

    if (typeof window !== 'undefined') {
      const customOnly = updatedPresets.filter((p) => p.id.startsWith('custom-'));
      localStorage.setItem('nesture_custom_presets', JSON.stringify(customOnly));
    }

    setNewPresetName('');
    setShowSavePresetModal(false);
    alert(`Preset "${newPreset.name}" successfully saved to your template library!`);
  };

  // Delete Custom Preset
  const handleDeletePreset = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete preset "${name}"?`)) {
      const updated = presets.filter((p) => p.id !== id);
      setPresets(updated);
      if (typeof window !== 'undefined') {
        const customOnly = updated.filter((p) => p.id.startsWith('custom-'));
        localStorage.setItem('nesture_custom_presets', JSON.stringify(customOnly));
      }
    }
  };

  // Apply Preset with Confirmation Modal
  const handleApplyPresetClick = (preset: ThemePreset) => {
    setConfirmModal({
      open: true,
      title: `Apply "${preset.name}" Design Template?`,
      message: `Are you sure you want to apply the "${preset.name}" design template? All colors, banner sizing, and category order will update immediately.`,
      onConfirm: () => {
        const nextTheme = {
          ...theme,
          ...preset.theme,
        };
        setTheme(nextTheme);
        broadcastTheme(nextTheme);
        setHasChanges(true);
        setConfirmModal(null);
      },
    });
  };

  // Reset Confirmation
  const handleResetDefaultsClick = () => {
    setConfirmModal({
      open: true,
      title: 'Reset to Factory Default Template?',
      message:
        'Are you sure you want to restore the factory default Emerald Journal editorial theme? All unsaved customizations will be reset.',
      onConfirm: () => {
        setTheme(DEFAULT_THEME);
        broadcastTheme(DEFAULT_THEME);
        setHasChanges(true);
        setConfirmModal(null);
      },
    });
  };

  // Publish changes to database and live website
  const handlePublish = async () => {
    setSaving(true);
    setSaveSuccess(false);

    try {
      let themeToPublish = theme;
      if (
        draftPreviewBlock &&
        (draftPreviewBlock.title?.trim() || draftPreviewBlock.imageUrl?.trim() || draftPreviewBlock.type === 'divider')
      ) {
        const committedDraft: CustomUiBlock = {
          ...(draftPreviewBlock as CustomUiBlock),
          id: `blk_${Date.now()}`,
          visible: true,
          title: draftPreviewBlock.title?.trim() || (draftPreviewBlock.type === 'divider' ? 'Section Divider' : 'Custom Block'),
        };
        themeToPublish = normalizeTheme({
          ...theme,
          customBlocks: [...(theme.customBlocks || []), committedDraft],
        });
        setTheme(themeToPublish);
        setDraftPreviewBlock(null);
        setDraftDimensions(null);
      }

      broadcastTheme(themeToPublish);

      const res = await fetch('/api/theme', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme: themeToPublish }),
      });

      if (res.ok) {
        setSaveSuccess(true);
        setHasChanges(false);
        // The iframe already has this draft. Keep the editor selection and scroll position.
        setTimeout(() => setSaveSuccess(false), 4000);
      } else {
        alert('Failed to publish changes to live site.');
      }
    } catch {
      alert('Network error while publishing theme.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePageHidden = (path: string) => {
    if (path === '/') return;
    const prevHidden = theme.hiddenPages || [];
    const nextHidden = prevHidden.includes(path)
      ? prevHidden.filter((p) => p !== path)
      : [...prevHidden, path];
    const updated = normalizeTheme({ ...theme, hiddenPages: nextHidden });
    setTheme(updated);
    setHasChanges(true);
    broadcastTheme(updated);
  };

  const handleUpdateCustomBlocks = (blocks: CustomUiBlock[]) => {
    const updated = normalizeTheme({ ...theme, customBlocks: blocks });
    setTheme(updated);
    setHasChanges(true);
    broadcastTheme(updated);
  };

  const handleToggleBlockVisible = (id: string) => {
    const nextBlocks = (theme.customBlocks || []).map((b) =>
      b.id === id ? { ...b, visible: !b.visible } : b
    );
    handleUpdateCustomBlocks(nextBlocks);
  };

  const handleUpdatePageOverride = (path: string, patch: Partial<ExtendedPageCustomization>) => {
    const prevOverrides = (theme.pageOverrides || {}) as Record<string, ExtendedPageCustomization>;
    const updated = normalizeTheme({
      ...theme,
      pageOverrides: {
        ...prevOverrides,
        [path]: { ...(prevOverrides[path] || {}), ...patch },
      },
    } as any);
    setTheme(updated);
    setHasChanges(true);
    broadcastTheme(updated);
  };

  const handleResetPageColors = (path: string) => {
    const prevOverrides = (theme.pageOverrides || {}) as Record<string, ExtendedPageCustomization>;
    const current = { ...(prevOverrides[path] || {}) };
    delete current.backgroundColor;
    delete current.surfaceColor;
    delete current.softBgColor;
    delete current.navyColor;
    delete current.accentColor;
    const updated = normalizeTheme({
      ...theme,
      pageOverrides: {
        ...prevOverrides,
        [path]: current,
      },
    } as any);
    setTheme(updated);
    setHasChanges(true);
    broadcastTheme(updated);
  };

  const handleUpdateSectionOverride = (sectionKey: string, patch: Partial<SectionCustomization>) => {
    const prevOverrides = ((theme as any).sectionOverrides || {}) as Record<string, SectionCustomization>;
    const updated = normalizeTheme({
      ...theme,
      sectionOverrides: {
        ...prevOverrides,
        [sectionKey]: { ...(prevOverrides[sectionKey] || {}), ...patch },
      },
    } as any);
    setTheme(updated);
    setHasChanges(true);
    broadcastTheme(updated);
  };

  useEffect(() => {
    commitSectionResize.current = handleUpdateSectionOverride;
  });

  const handleResetSectionOverride = (sectionKey: string) => {
    const prevOverrides = { ...(((theme as any).sectionOverrides || {}) as Record<string, SectionCustomization>) };
    delete prevOverrides[sectionKey];
    const updated = normalizeTheme({
      ...theme,
      sectionOverrides: prevOverrides,
    } as any);
    setTheme(updated);
    setHasChanges(true);
    broadcastTheme(updated);
  };

  const handleUpdateElementOverride = (overrideKey: string, patch: Partial<ElementCustomization>) => {
    const prevOverrides = ((theme as any).elementOverrides || {}) as Record<string, ElementCustomization>;
    const updated = normalizeTheme({
      ...theme,
      elementOverrides: {
        ...prevOverrides,
        [overrideKey]: { ...(prevOverrides[overrideKey] || {}), ...patch },
      },
    } as any);
    setTheme(updated);
    setHasChanges(true);
    broadcastTheme(updated);
  };

  const handleResetElementOverride = (overrideKey: string) => {
    const prevOverrides = { ...(((theme as any).elementOverrides || {}) as Record<string, ElementCustomization>) };
    delete prevOverrides[overrideKey];
    const updated = normalizeTheme({
      ...theme,
      elementOverrides: prevOverrides,
    } as any);
    setTheme(updated);
    setHasChanges(true);
    broadcastTheme(updated);
  };

  const currentOrder = theme.categoryOrder || DEFAULT_THEME.categoryOrder;
  const isFullWidth = theme.heroWidth === 'full';
  const heroBannerHeight = parseInt(theme.heroHeight || '460px', 10);
  const studio = STUDIO_BACKDROPS['daylight-ivory'];

  return (
    <div className={`h-screen flex flex-col overflow-hidden transition-colors duration-300 ${studio.shell}`}>
      {/* ========================================================================= */}
      {/* 1. TOP HEADER TOOLBAR: NO SIDEBAR, FULL-WINDOW IMMERSIVE STUDIO           */}
      {/* ========================================================================= */}
      <header className={`backdrop-blur-md border-b px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-40 shadow-lg transition-colors duration-300 ${studio.header}`}>
        {/* Left: Back / Exit & Studio Title */}
        <div className="flex items-center space-x-3">
          <Link
            href="/admin"
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              studio.isLight
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border-slate-700/80'
            }`}
            title="Exit to Admin Dashboard"
          >
            <ArrowLeft size={14} />
            <span className="hidden sm:inline">Exit Studio</span>
          </Link>

          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-500 font-bold shadow-inner">
              <Sparkles size={15} />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className={`font-serif font-bold text-sm sm:text-base tracking-tight leading-none ${studio.isLight ? 'text-slate-900' : 'text-white'}`}>
                  Nesture Visual Studio
                </h1>
                {hasChanges && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-500 text-[10px] font-mono font-bold">
                    Unsaved
                  </span>
                )}
              </div>
              <span className={`text-[10px] font-mono block mt-0.5 ${studio.isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {studioMode === 'draw-box'
                  ? 'Drag anywhere on the website to draw a box at that exact spot'
                  : 'Hover or click any section on the live canvas to style, reorder, or resize'}
              </span>
            </div>
          </div>
        </div>

        {/* Center: 2-Mode Mouse Toolbar (Sections | Draw Box) + Undo / Redo */}
        <div className="flex items-center gap-2">
          <div
            data-testid="studio-mode-switcher"
            className={`flex items-center gap-1 p-1 rounded-xl border ${
              studio.isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900/90 border-slate-700'
            }`}
          >
            <button
              type="button"
              data-testid="mode-section"
              onClick={() => setStudioMode('section')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition ${
                studioMode === 'section'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : studio.isLight
                  ? 'text-slate-700 hover:bg-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <MousePointer size={12} />
              <span>Sections</span>
            </button>
            <button
              type="button"
              data-testid="mode-draw-box"
              onClick={() => {
                setStudioMode('draw-box');
                setActiveTab('blocks');
              }}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition ${
                studioMode === 'draw-box'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : studio.isLight
                  ? 'text-slate-700 hover:bg-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <SquareDashedMousePointer size={12} />
              <span>Draw Box</span>
            </button>
          </div>

          <div
            className={`flex items-center gap-1 p-1 rounded-xl border ${
              studio.isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900/90 border-slate-700'
            }`}
          >
            <button
              type="button"
              data-testid="studio-undo-btn"
              onClick={handleUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              className={`px-2 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition disabled:opacity-35 ${
                studio.isLight
                  ? 'text-slate-700 hover:bg-white'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Undo2 size={13} />
              <span className="hidden sm:inline">Undo</span>
            </button>
            <button
              type="button"
              data-testid="studio-redo-btn"
              onClick={handleRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
              className={`px-2 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition disabled:opacity-35 ${
                studio.isLight
                  ? 'text-slate-700 hover:bg-white'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Redo2 size={13} />
              <span className="hidden sm:inline">Redo</span>
            </button>
          </div>
        </div>

        {/* Right: Viewports & Action Buttons */}
        <div className="flex items-center space-x-2">
          {/* Device Viewport Switcher */}
          <div className={`hidden md:flex items-center space-x-1 p-1 rounded-xl border ${
            studio.isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900/80 border-slate-700/80'
          }`}>
            <button
              type="button"
              onClick={() => setPreviewDevice('desktop')}
              className={`p-1.5 rounded-lg transition ${
                previewDevice === 'desktop' ? 'bg-emerald-600 text-white shadow-xs' : studio.isLight ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-white'
              }`}
              title="Desktop View (100%)"
            >
              <Monitor size={14} />
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice('tablet')}
              className={`p-1.5 rounded-lg transition ${
                previewDevice === 'tablet' ? 'bg-emerald-600 text-white shadow-xs' : studio.isLight ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-white'
              }`}
              title="Tablet View (768px)"
            >
              <Tablet size={14} />
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice('mobile')}
              className={`p-1.5 rounded-lg transition ${
                previewDevice === 'mobile' ? 'bg-emerald-600 text-white shadow-xs' : studio.isLight ? 'text-slate-500 hover:text-slate-900' : 'text-slate-400 hover:text-white'
              }`}
              title="Mobile View (375px)"
            >
              <Smartphone size={14} />
            </button>
          </div>

          {/* Save as Preset Header Button */}
          <button
            type="button"
            onClick={() => setShowSavePresetModal(true)}
            className={`inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold border rounded-xl transition shadow-xs ${
              studio.isLight
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                : 'text-slate-200 hover:text-white bg-slate-800/90 hover:bg-slate-700 border-slate-700'
            }`}
            title="Save current styling as a new named preset"
          >
            <Bookmark size={13} className="text-amber-400" />
            <span className="hidden sm:inline">Save as Preset</span>
          </button>

          {/* Reset Button */}
          <button
            type="button"
            onClick={handleResetDefaultsClick}
            className={`inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-bold border rounded-xl transition ${
              studio.isLight
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                : 'text-slate-300 hover:text-white bg-slate-800/90 hover:bg-slate-700 border-slate-700'
            }`}
            title="Reset to factory default theme"
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>

          {/* Publish to Live Website */}
          <button
            type="button"
            onClick={handlePublish}
            disabled={saving}
            className="inline-flex items-center space-x-1.5 px-4 py-1.5 text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 rounded-xl shadow-lg shadow-emerald-950/50 transition disabled:opacity-50"
          >
            <Save size={14} />
            <span>{saving ? 'Publishing...' : 'Publish to Live Website'}</span>
          </button>
        </div>
      </header>


      {/* Success Notification Alert */}
      {saveSuccess && (
        <div role="status" className="fixed z-[80] bottom-4 inset-x-4 sm:inset-x-auto sm:right-6 gap-5 rounded-xl shadow-xl p-2.5 bg-emerald-950/90 border-b border-emerald-600/60 text-emerald-200 text-xs font-bold flex items-center justify-between px-6">
          <div className="flex items-center space-x-2">
            <CheckCircle size={15} className="text-emerald-400" />
            <span>All visual and layout adjustments published live! Live site is updated.</span>
          </div>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-emerald-300 hover:text-white font-mono text-[11px]"
          >
            View Live Site &rarr;
          </a>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. MAIN WORKSPACE: FIGMA 3-PANE STUDIO (LAYERS | LIVE CANVAS | INSPECTOR) */}
      {/* ========================================================================= */}
      <main className="flex-1 grid grid-cols-1 auto-rows-fr xl:grid-cols-12 gap-3 p-3 min-h-0 overflow-hidden">
        {/* CENTER: EXPANSIVE LIVE WEBSITE MIRROR (9 COLS OR FULL) */}
        <section
          className={`${
            isFullscreenPreview
              ? 'fixed inset-3 z-50 flex flex-col rounded-2xl p-2.5 shadow-2xl border transition-colors duration-300'
              : `${showInspectorDock ? 'xl:col-span-9' : 'xl:col-span-12'} flex flex-col rounded-2xl p-2.5 shadow-xl border min-h-0 flex-1 transition-colors duration-300`
          } ${studio.mirrorSection}`}
        >
          {/* Mirror Window Chrome Bar */}
          <div className={`flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 px-1 border-b text-xs font-mono ${studio.mirrorBar}`}>
            <div className="flex items-center space-x-2 min-w-0">
              <div className="hidden sm:flex items-center space-x-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
              </div>
              <select
                aria-label="Select Website Page to Customize"
                data-testid="studio-page-selector"
                value={activePagePath}
                onChange={(e) => {
                  setActivePagePath(e.target.value);
                  setIframeKey((k) => k + 1);
                }}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono focus:outline-none ${
                  studio.isLight
                    ? 'bg-white border-slate-300 text-slate-800'
                    : 'bg-slate-900/90 border-slate-700/80 text-slate-100'
                }`}
              >
                {WEBSITE_PAGES_CATALOG.map((pg) => (
                  <option key={pg.path} value={pg.path}>
                    {pg.label} ({pg.path})
                  </option>
                ))}
              </select>
              <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-[10px] text-emerald-700 font-bold">
                Editing: {activePagePath}
              </span>
            </div>

            <div className="flex items-center space-x-1.5">
              <select
                aria-label="Canvas Zoom"
                value={canvasZoom}
                onChange={(e) => setCanvasZoom(e.target.value as 'fit' | '50' | '65' | '75' | '85' | '100')}
                className={`px-2 py-1 rounded-lg border text-[10px] font-mono ${
                  studio.isLight
                    ? 'bg-white border-slate-300 text-slate-700'
                    : 'bg-slate-800/80 border-slate-700 text-slate-200'
                }`}
              >
                <option value="fit">Fit Full Site</option>
                <option value="100">100%</option>
                <option value="85">85%</option>
                <option value="75">75%</option>
                <option value="65">65%</option>
                <option value="50">50%</option>
              </select>
              <button
                type="button"
                data-testid="toggle-inspector-dock"
                onClick={() => setShowInspectorDock((v) => !v)}
                className={`hidden xl:inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition ${
                  studio.isLight ? 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300' : 'bg-slate-800/80 hover:bg-slate-700 text-slate-200'
                }`}
                title={showInspectorDock ? 'Expand Preview Width' : 'Show Controls Panel'}
              >
                {showInspectorDock ? <PanelRightClose size={13} /> : <PanelRightOpen size={13} />}
                <span>{showInspectorDock ? 'Wide' : 'Controls'}</span>
              </button>
              <button
                type="button"
                data-testid="toggle-fullscreen-preview"
                onClick={() => setIsFullscreenPreview((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition ${
                  isFullscreenPreview
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : studio.isLight
                    ? 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300'
                    : 'bg-slate-800/80 hover:bg-slate-700 text-slate-200'
                }`}
                title={isFullscreenPreview ? 'Exit Full View' : 'Full Screen Website Preview'}
              >
                {isFullscreenPreview ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                <span className="hidden sm:inline">{isFullscreenPreview ? 'Exit Full' : 'Full View'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIframeKey((k) => k + 1)}
                className={`p-1.5 rounded-lg transition ${
                  studio.isLight ? 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300' : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white'
                }`}
                title="Reload Live Preview"
              >
                <RefreshCw size={13} />
              </button>
              <a
                href={activePagePath}
                target="_blank"
                rel="noopener noreferrer"
                className={`p-1.5 rounded-lg transition ${
                  studio.isLight ? 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300' : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white'
                }`}
                title="Open Selected Page in New Tab"
              >
                <ExternalLink size={13} />
              </a>
            </div>
          </div>

          {/* LIVE MIRROR CANVAS CONTAINER */}
          <div
            ref={canvasWrapRef}
            className={`flex-1 flex flex-col items-center justify-start overflow-auto min-w-0 [overflow-anchor:none] rounded-xl p-2 border relative min-h-0 transition-colors duration-300 ${studio.mirrorCanvas}`}
          >
            {(() => {
              const targetW =
                previewDevice === 'desktop' ? 1440 : previewDevice === 'tablet' ? 768 : 375;
              const availW = Math.max(1, canvasBoxSize.w - 16);
              const availH = Math.max(1, canvasBoxSize.h - 16);
              const scale =
                canvasZoom === 'fit'
                  ? Math.min(1, availW / targetW)
                  : Number(canvasZoom) / 100;
              const isNative100 = canvasZoom === '100';
              const outerW = isNative100
                ? previewDevice === 'desktop'
                  ? '100%'
                  : `${targetW}px`
                : `${Math.round(targetW * scale)}px`;
              const outerH = isNative100 ? '100%' : `${availH}px`;

              return (
                <div
                  style={{
                    width: outerW,
                    maxWidth: isNative100 && previewDevice === 'desktop' ? '100%' : undefined,
                    height: outerH,
                    minHeight: isNative100 ? '100%' : undefined,
                    boxSizing: 'border-box',
                  }}
                  className="rounded-xl overflow-hidden shadow-2xl bg-white ring-1 ring-slate-700/50 relative flex-shrink-0"
                >
                  <div
                    style={
                      isNative100
                        ? { width: '100%', height: '100%' }
                        : {
                            width: `${targetW}px`,
                            height: `${Math.round(availH / scale)}px`,
                            transform: `scale(${scale})`,
                            transformOrigin: 'top left',
                          }
                    }
                    className="flex flex-col"
                  >
                    {/* EMBEDDED REAL LIVE WEBSITE (IFRAME) */}
                    <iframe
                      ref={iframeRef}
                      key={`${activePagePath}-${iframeKey}`}
                      src={`${activePagePath}?customize=1`}
                      onLoad={() => broadcastTheme(theme)}
                      title="Live Website Mirror Preview"
                      className="w-full h-full flex-1 border-0"
                    />
                  </div>
                </div>
              );
            })()}
          </div>
        </section>

        {/* RIGHT: USER-FRIENDLY STUDIO CONTROLS DOCK */}
        {showInspectorDock && !isFullscreenPreview && (
        <aside className="xl:col-span-3 min-w-0 [scrollbar-gutter:stable] flex flex-col space-y-3 bg-white text-slate-900 rounded-2xl p-3.5 shadow-2xl border border-slate-200/90 overflow-y-auto min-h-0">
          {/* Studio Dock Navigation Tabs (Color-Coded & Easy to Identify) */}
          <div className="grid grid-cols-4 gap-1.5 p-1.5 bg-slate-100/90 rounded-xl border border-slate-200/90 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => setActiveTab('packs')}
              className={`py-2 px-1.5 rounded-lg transition-all duration-200 active:scale-[0.97] flex items-center justify-center gap-1 ${
                activeTab === 'packs'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25 ring-1 ring-emerald-500'
                  : 'bg-white/80 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
              }`}
            >
              <Palette size={12} />
              <span>Packs</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('fonts')}
              className={`py-2 px-1.5 rounded-lg transition-all duration-200 active:scale-[0.97] flex items-center justify-center gap-1 ${
                activeTab === 'fonts'
                  ? 'bg-violet-600 text-white shadow-md shadow-violet-600/25 ring-1 ring-violet-500'
                  : 'bg-white/80 text-slate-700 hover:bg-violet-50 hover:text-violet-800'
              }`}
            >
              <Type size={12} />
              <span>Fonts</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('palette')}
              className={`py-2 px-1.5 rounded-lg transition-all duration-200 active:scale-[0.97] flex items-center justify-center gap-1 ${
                activeTab === 'palette'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25 ring-1 ring-blue-500'
                  : 'bg-white/80 text-slate-700 hover:bg-blue-50 hover:text-blue-800'
              }`}
            >
              <Sliders size={12} />
              <span>Style</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('blocks')}
              data-testid="tab-blocks"
              className={`py-2 px-1.5 rounded-lg transition-all duration-200 active:scale-[0.97] flex items-center justify-center gap-1 ${
                activeTab === 'blocks'
                  ? 'bg-amber-600 text-white shadow-md shadow-amber-600/25 ring-1 ring-amber-500'
                  : 'bg-white/80 text-slate-700 hover:bg-amber-50 hover:text-amber-800'
              }`}
            >
              <LayoutGrid size={12} />
              <span>Blocks</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ads')}
              data-testid="tab-ads"
              className={`py-2 px-1.5 rounded-lg transition-all duration-200 active:scale-[0.97] flex items-center justify-center gap-1 ${
                activeTab === 'ads'
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-600/25 ring-1 ring-rose-500'
                  : 'bg-white/80 text-slate-700 hover:bg-rose-50 hover:text-rose-800'
              }`}
            >
              <Megaphone size={12} />
              <span>Ads</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pages')}
              data-testid="tab-pages"
              className={`py-2 px-1.5 rounded-lg transition-all duration-200 active:scale-[0.97] flex items-center justify-center gap-1 ${
                activeTab === 'pages'
                  ? 'bg-teal-600 text-white shadow-md shadow-teal-600/25 ring-1 ring-teal-500'
                  : 'bg-white/80 text-slate-700 hover:bg-teal-50 hover:text-teal-800'
              }`}
            >
              <Eye size={12} />
              <span>Pages</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('categories')}
              className={`py-2 px-1.5 rounded-lg transition-all duration-200 active:scale-[0.97] flex items-center justify-center gap-1 ${
                activeTab === 'categories'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25 ring-1 ring-indigo-500'
                  : 'bg-white/80 text-slate-700 hover:bg-indigo-50 hover:text-indigo-800'
              }`}
            >
              <Layers size={12} />
              <span>Order</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('presets')}
              className={`py-2 px-1.5 rounded-lg transition-all duration-200 active:scale-[0.97] flex items-center justify-center gap-1 ${
                activeTab === 'presets'
                  ? 'bg-cyan-700 text-white shadow-md shadow-cyan-700/25 ring-1 ring-cyan-600'
                  : 'bg-white/80 text-slate-700 hover:bg-cyan-50 hover:text-cyan-900'
              }`}
            >
              <Bookmark size={12} />
              <span>Presets</span>
            </button>
          </div>

          {/* Highlighted Active Section Guide Banner (User-Friendly Identification) */}
          {(() => {
            const tabMeta: Record<string, { title: string; desc: string; cls: string; badgeCls: string }> = {
              packs: {
                title: '1. Color Themes (Packs)',
                desc: 'Apply a complete editorial color palette across the whole website in 1 click.',
                cls: 'bg-emerald-50/90 border-emerald-200 text-emerald-950',
                badgeCls: 'bg-emerald-600 text-white',
              },
              fonts: {
                title: '2. Typography (Fonts)',
                desc: 'Pick headline, body & mono fonts, font sizes, and spacing for easy reading.',
                cls: 'bg-violet-50/90 border-violet-200 text-violet-950',
                badgeCls: 'bg-violet-600 text-white',
              },
              palette: {
                title: '3. Colors & Spacing (Style)',
                desc: 'Customize background, cards, and accent colors globally or for one page.',
                cls: 'bg-blue-50/90 border-blue-200 text-blue-950',
                badgeCls: 'bg-blue-600 text-white',
              },
              blocks: {
                title: '4. Content Blocks (Blocks)',
                desc: 'Add live news feeds, custom images, banners, and callouts anywhere on a page.',
                cls: 'bg-amber-50/90 border-amber-200 text-amber-950',
                badgeCls: 'bg-amber-600 text-white',
              },
              ads: {
                title: '5. Article Ads (Ads)',
                desc: 'Upload image or video ads for Top, Left, and Right slots on story pages.',
                cls: 'bg-rose-50/90 border-rose-200 text-rose-950',
                badgeCls: 'bg-rose-600 text-white',
              },
              pages: {
                title: '6. Page Visibility (Pages)',
                desc: 'Switch any public page On or Off and jump directly to customize it.',
                cls: 'bg-teal-50/90 border-teal-200 text-teal-950',
                badgeCls: 'bg-teal-600 text-white',
              },
              categories: {
                title: '7. Category Order (Order)',
                desc: 'Drag or click arrows to reorder news categories in the menu and ribbon.',
                cls: 'bg-indigo-50/90 border-indigo-200 text-indigo-950',
                badgeCls: 'bg-indigo-600 text-white',
              },
              presets: {
                title: '8. Saved Layouts (Presets)',
                desc: 'Save your current design or switch between full-site layout templates.',
                cls: 'bg-cyan-50/90 border-cyan-200 text-cyan-950',
                badgeCls: 'bg-cyan-700 text-white',
              },
            };
            const m = tabMeta[activeTab] || tabMeta.packs;
            return (
              <div
                key={`guide-${activeTab}`}
                data-testid="active-tab-guide"
                className={`animate-studio-panel p-2.5 rounded-xl border ${m.cls} flex items-start gap-2.5`}
              >
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider shrink-0 mt-0.5 ${m.badgeCls}`}>
                  Active
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold leading-tight">{m.title}</div>
                  <div className="text-[11px] opacity-80 leading-snug mt-0.5">{m.desc}</div>
                </div>
              </div>
            );
          })()}

          {/* MOUSE-DRIVEN SECTION INSPECTOR (APPEARS WHEN A SECTION IS CLICKED IN MIRROR) */}
          {selectedSectionKey && (() => {
            const sectionOverrides = ((theme as any).sectionOverrides || {}) as Record<string, SectionCustomization>;
            const sec = sectionOverrides[selectedSectionKey] || {};
            const secIdx = discoveredSections.findIndex((s) => s.key === selectedSectionKey);
            const secNum = secIdx >= 0 ? `#${String(secIdx + 1).padStart(2, '0')}` : null;
            const secLabel =
              discoveredSections.find((s) => s.key === selectedSectionKey)?.label ||
              selectedSectionKey.replace(/[-_]/g, ' ');
            return (
              <div
                className="p-3 rounded-xl border-2 border-emerald-500 ring-2 ring-emerald-500/25 bg-emerald-50/70 space-y-3 shadow-sm"
                data-testid="section-inspector-panel"
              >
                <div className="flex items-start justify-between gap-2 pb-2 border-b border-emerald-200/80">
                  <div className="flex items-start gap-2 min-w-0">
                    <MousePointer size={14} className="text-emerald-700 mt-0.5 flex-shrink-0" />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {secNum && (
                          <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                            {secNum}
                          </span>
                        )}
                        <span
                          className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded ${
                            sec.hidden
                              ? 'bg-amber-600 text-white'
                              : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          }`}
                        >
                          {sec.hidden ? 'HIDDEN' : 'ACTIVE • VISIBLE'}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 line-clamp-2 capitalize leading-snug">
                        {secLabel}
                      </h4>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedSectionKey(null)}
                    className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white/80 shrink-0"
                    title="Close Section Inspector"
                  >
                    <X size={13} />
                  </button>
                </div>

                {/* 1. Position & Visibility */}
                <div className="space-y-1.5">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-600 block">
                    1. Position &amp; Visibility
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateSectionOverride(selectedSectionKey, {
                          order: (typeof sec.order === 'number' ? sec.order : 0) - 1,
                        })
                      }
                      className="px-2 py-1 text-[10px] font-bold bg-white border border-slate-200 rounded-lg hover:bg-slate-100 flex items-center gap-1"
                    >
                      <ArrowUp size={11} />
                      <span>Move Up</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateSectionOverride(selectedSectionKey, {
                          order: (typeof sec.order === 'number' ? sec.order : 0) + 1,
                        })
                      }
                      className="px-2 py-1 text-[10px] font-bold bg-white border border-slate-200 rounded-lg hover:bg-slate-100 flex items-center gap-1"
                    >
                      <ArrowDown size={11} />
                      <span>Move Down</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateSectionOverride(selectedSectionKey, { hidden: !sec.hidden })}
                      className={`px-2 py-1 text-[10px] font-bold rounded-lg border flex items-center gap-1 ${
                        sec.hidden
                          ? 'bg-amber-600 border-amber-700 text-white'
                          : 'bg-emerald-100 border-emerald-300 text-emerald-800 hover:bg-emerald-200'
                      }`}
                    >
                      {sec.hidden ? <EyeOff size={11} /> : <Eye size={11} />}
                      <span>{sec.hidden ? 'Hidden' : 'Visible'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResetSectionOverride(selectedSectionKey)}
                      className="ml-auto px-2 py-1 text-[10px] font-bold text-slate-600 hover:text-rose-700 bg-white border border-slate-200 rounded-lg"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                {selectedSectionKey === 'site-footer' && (
                  <div className="space-y-2 text-xs text-slate-700">
                    <div className="grid grid-cols-2 gap-2">
                      {(['minHeight', 'maxWidth'] as const).map((field) => (
                        <label key={field}>
                          {field === 'minHeight' ? 'Min height (px)' : 'Max width (px)'}
                          <input
                            key={sec[field] || 'auto'}
                            type="number" min={field === 'minHeight' ? 60 : 320} max={3000}
                            placeholder="Auto" defaultValue={parseInt(sec[field] || '', 10) || ''}
                            className="mt-1 w-full rounded-md border border-slate-300 bg-white p-2"
                            onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                            onBlur={e => {
                              const input = e.currentTarget;
                              const value = input.value ? Math.max(Number(input.min), Math.min(3000, Math.round(input.valueAsNumber))) + 'px' : undefined;
                              input.value = value ? String(parseInt(value, 10)) : '';
                              if (value !== sec[field]) handleUpdateSectionOverride(selectedSectionKey, { [field]: value });
                            }}
                          />
                        </label>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="w-full rounded-lg border border-slate-200 bg-white py-2 font-semibold text-slate-700 hover:bg-slate-50 disabled:text-slate-400"
                      disabled={!sec.minHeight && !sec.maxWidth && !sec.paddingY}
                      onClick={() => handleUpdateSectionOverride(selectedSectionKey, {
                        minHeight: undefined, maxWidth: undefined, paddingY: undefined,
                      })}
                    >
                      Fit content &amp; use full width
                    </button>
                    <p className="text-[11px]">Auto fits the footer to its content. A larger minimum height adds space below the links.</p>
                  </div>
                )}

                {/* 2. Colors */}
                <div className="space-y-1.5">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-600 block">
                    2. Colors
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-1.5 bg-white rounded-lg border border-slate-200">
                      <label className="text-[9px] font-bold text-slate-600 block mb-1">Section BG</label>
                      <div className="flex items-center gap-1">
                        <input
                          type="color"
                          value={/^#([0-9a-fA-F]{6})$/.test(sec.backgroundColor || '') ? sec.backgroundColor! : '#FFFFFF'}
                          onChange={(e) =>
                            handleUpdateSectionOverride(selectedSectionKey, { backgroundColor: e.target.value })
                          }
                          className="w-5 h-5 rounded border border-slate-300 cursor-pointer flex-shrink-0"
                        />
                        <input
                          type="text"
                          value={sec.backgroundColor || ''}
                          placeholder="Inherit"
                          onChange={(e) =>
                            handleUpdateSectionOverride(selectedSectionKey, { backgroundColor: e.target.value })
                          }
                          className="w-full text-[10px] font-mono uppercase bg-slate-50 border border-slate-200 px-1 py-0.5 rounded"
                        />
                      </div>
                    </div>
                    <div className="p-1.5 bg-white rounded-lg border border-slate-200">
                      <label className="text-[9px] font-bold text-slate-600 block mb-1">Text Color</label>
                      <div className="flex items-center gap-1">
                        <input
                          type="color"
                          value={/^#([0-9a-fA-F]{6})$/.test(sec.textColor || '') ? sec.textColor! : '#0F172A'}
                          onChange={(e) => handleUpdateSectionOverride(selectedSectionKey, { textColor: e.target.value })}
                          className="w-5 h-5 rounded border border-slate-300 cursor-pointer flex-shrink-0"
                        />
                        <input
                          type="text"
                          value={sec.textColor || ''}
                          placeholder="Inherit"
                          onChange={(e) => handleUpdateSectionOverride(selectedSectionKey, { textColor: e.target.value })}
                          className="w-full text-[10px] font-mono uppercase bg-slate-50 border border-slate-200 px-1 py-0.5 rounded"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Insert New Block */}
                <div className="space-y-1.5 pt-1 border-t border-emerald-200/80">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-600 block">
                    3. Insert New Block
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftPlacementTarget(`before:${selectedSectionKey}`);
                        setActiveTab('blocks');
                      }}
                      className="py-1.5 px-2 text-[10px] font-bold bg-white hover:bg-emerald-600 hover:text-white text-emerald-800 border border-emerald-300 rounded-lg transition"
                    >
                      + Insert Block Before
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftPlacementTarget(`after:${selectedSectionKey}`);
                        setActiveTab('blocks');
                      }}
                      className="py-1.5 px-2 text-[10px] font-bold bg-white hover:bg-emerald-600 hover:text-white text-emerald-800 border border-emerald-300 rounded-lg transition"
                    >
                      + Insert Block After
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* INDIVIDUAL CONTENT / ELEMENT INSPECTOR (APPEARS WHEN CLICKED IN 'EDIT CONTENT' MODE) */}
          {selectedElement && (() => {
            const elementOverrides = ((theme as any).elementOverrides || {}) as Record<string, ElementCustomization>;
            const overrideKey = `${selectedElement.pagePath}::${selectedElement.elementKey}`;
            const el = elementOverrides[overrideKey] || {};
            const currentTextVal = el.text !== undefined ? el.text : selectedElement.currentText;
            return (
              <div
                className="p-3 rounded-xl border-2 border-emerald-500 ring-2 ring-emerald-500/25 bg-emerald-50/70 space-y-3 shadow-sm"
                data-testid="element-inspector-panel"
              >
                <div className="flex items-start justify-between gap-2 pb-2 border-b border-emerald-200/80">
                  <div className="flex items-start gap-2 min-w-0">
                    <Pencil size={14} className="text-emerald-700 mt-0.5 flex-shrink-0" />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                          Selected Content Element
                        </span>
                        <span
                          className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded ${
                            el.hidden
                              ? 'bg-amber-600 text-white'
                              : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          }`}
                        >
                          {el.hidden ? 'HIDDEN' : 'VISIBLE'}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-600 truncate">
                        Page: <span className="font-semibold text-slate-800">{selectedElement.pagePath}</span> •{' '}
                        <span className="uppercase font-semibold">{selectedElement.tagName}</span>
                      </p>
                      <h4 className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug">
                        {selectedElement.label}
                      </h4>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedElement(null)}
                    className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white/80 shrink-0"
                    title="Close Element Inspector"
                  >
                    <X size={13} />
                  </button>
                </div>

                {/* 1. Edit Text */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-700 block">
                    1. Edit Text (Live)
                  </label>
                  <textarea
                    rows={2}
                    data-testid="element-edit-text-input"
                    value={currentTextVal}
                    onChange={(e) => handleUpdateElementOverride(overrideKey, { text: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-emerald-600"
                  />
                </div>

                {/* 2. Colors */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-1.5 bg-white rounded-lg border border-slate-200">
                    <label className="text-[9px] font-bold text-slate-600 block mb-1">Text Color</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="color"
                        value={/^#([0-9a-fA-F]{6})$/.test(el.color || '') ? el.color! : '#0F172A'}
                        onChange={(e) => handleUpdateElementOverride(overrideKey, { color: e.target.value })}
                        className="w-5 h-5 rounded border border-slate-300 cursor-pointer flex-shrink-0"
                      />
                      <input
                        type="text"
                        value={el.color || ''}
                        placeholder="Inherit"
                        onChange={(e) => handleUpdateElementOverride(overrideKey, { color: e.target.value })}
                        className="w-full text-[10px] font-mono uppercase bg-slate-50 border border-slate-200 px-1 py-0.5 rounded"
                      />
                    </div>
                  </div>
                  <div className="p-1.5 bg-white rounded-lg border border-slate-200">
                    <label className="text-[9px] font-bold text-slate-600 block mb-1">Background</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="color"
                        value={/^#([0-9a-fA-F]{6})$/.test(el.backgroundColor || '') ? el.backgroundColor! : '#FFFFFF'}
                        onChange={(e) => handleUpdateElementOverride(overrideKey, { backgroundColor: e.target.value })}
                        className="w-5 h-5 rounded border border-slate-300 cursor-pointer flex-shrink-0"
                      />
                      <input
                        type="text"
                        value={el.backgroundColor || ''}
                        placeholder="Inherit"
                        onChange={(e) => handleUpdateElementOverride(overrideKey, { backgroundColor: e.target.value })}
                        className="w-full text-[10px] font-mono uppercase bg-slate-50 border border-slate-200 px-1 py-0.5 rounded"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Typography & Spacing */}
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="text-[9px] font-bold text-slate-600 block mb-0.5">Font Size</label>
                    <select
                      value={el.fontSize || ''}
                      onChange={(e) =>
                        handleUpdateElementOverride(overrideKey, { fontSize: e.target.value || undefined })
                      }
                      className="w-full px-1.5 py-1 text-[10px] bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="">Default</option>
                      <option value="12px">12px (Small)</option>
                      <option value="14px">14px (Body)</option>
                      <option value="18px">18px (Subhead)</option>
                      <option value="24px">24px (Title)</option>
                      <option value="32px">32px (Hero)</option>
                      <option value="42px">42px (Display)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-slate-600 block mb-0.5">Font Weight</label>
                    <select
                      value={el.fontWeight || ''}
                      onChange={(e) =>
                        handleUpdateElementOverride(overrideKey, { fontWeight: e.target.value || undefined })
                      }
                      className="w-full px-1.5 py-1 text-[10px] bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="">Default</option>
                      <option value="400">Regular (400)</option>
                      <option value="600">SemiBold (600)</option>
                      <option value="700">Bold (700)</option>
                      <option value="800">ExtraBold (800)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-slate-600 block mb-0.5">Padding</label>
                    <select
                      value={el.padding || ''}
                      onChange={(e) =>
                        handleUpdateElementOverride(overrideKey, { padding: e.target.value || undefined })
                      }
                      className="w-full px-1.5 py-1 text-[10px] bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="">Default</option>
                      <option value="4px 8px">Compact</option>
                      <option value="8px 14px">Normal</option>
                      <option value="14px 20px">Spacious</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-slate-600 block mb-0.5">Corner Radius</label>
                    <select
                      value={el.borderRadius || ''}
                      onChange={(e) =>
                        handleUpdateElementOverride(overrideKey, { borderRadius: e.target.value || undefined })
                      }
                      className="w-full px-1.5 py-1 text-[10px] bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="">Default</option>
                      <option value="0px">0px</option>
                      <option value="8px">8px</option>
                      <option value="14px">14px</option>
                      <option value="9999px">Pill</option>
                    </select>
                  </div>
                </div>

                {/* 4. Visibility & Reset */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-emerald-200/80">
                  <button
                    type="button"
                    onClick={() => handleUpdateElementOverride(overrideKey, { hidden: !el.hidden })}
                    className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border flex items-center gap-1 ${
                      el.hidden
                        ? 'bg-amber-600 border-amber-700 text-white'
                        : 'bg-emerald-100 border-emerald-300 text-emerald-800 hover:bg-emerald-200'
                    }`}
                  >
                    {el.hidden ? <EyeOff size={11} /> : <Eye size={11} />}
                    <span>{el.hidden ? 'Hidden' : 'Visible'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResetElementOverride(overrideKey)}
                    className="px-2.5 py-1 text-[10px] font-bold text-slate-600 hover:text-rose-700 bg-white border border-slate-200 rounded-lg"
                  >
                    Reset Element
                  </button>
                </div>
              </div>
            );
          })()}

          <div key={activeTab} className="animate-studio-panel flex-1 flex flex-col">
          {activeTab === 'blocks' && (
            <FigmaBlocksBuilderTab
              theme={theme}
              activePagePath={activePagePath}
              onUpdateBlocks={handleUpdateCustomBlocks}
              draftPlacementTarget={draftPlacementTarget}
              onChangePlacementTarget={setDraftPlacementTarget}
              onDraftBlockChange={handleDraftBlockChange}
              availableSections={discoveredSections}
              draftDimensions={draftDimensions}
              studioMode={studioMode}
              onStartDrawBox={() => {
                setStudioMode('draw-box');
                setActiveTab('blocks');
              }}
            />
          )}

          {activeTab === 'ads' && (
            <FigmaAdsManagerTab
              theme={theme}
              onUpdateArticleAds={(nextAds: ArticleAdsConfig) => {
                const updated = normalizeTheme({ ...theme, articleAds: nextAds });
                setTheme(updated);
                setHasChanges(true);
                broadcastTheme(updated);
              }}
              onPreviewArticlePage={async () => {
                try {
                  const res = await fetch('/api/articles?status=PUBLISHED&limit=1', { cache: 'no-store' });
                  const data = await res.json();
                  const slug = data?.articles?.[0]?.slug;
                  if (slug) {
                    setActivePagePath(`/articles/${slug}`);
                    setIframeKey((k) => k + 1);
                  }
                } catch {}
              }}
            />
          )}

          {activeTab === 'pages' && (
            <FigmaPagesAndVisibilityTab
              theme={theme}
              activePagePath={activePagePath}
              onSelectPage={(path) => {
                setActivePagePath(path);
                setIframeKey((k) => k + 1);
              }}
              onTogglePageHidden={handleTogglePageHidden}
              onToggleBlockVisible={handleToggleBlockVisible}
              onOpenStyleForPage={() => {
                setPaletteScope('page');
                setActiveTab('palette');
              }}
              onOpenBlocksForPage={() => {
                setActiveTab('blocks');
              }}
            />
          )}

          {/* TAB 2: FONT CUSTOMIZATION STUDIO */}
          {activeTab === 'fonts' && (() => {
            const activeLineHeight =
              LINE_HEIGHT_OPTIONS.find((l) => l.id === theme.lineHeightPreset) || LINE_HEIGHT_OPTIONS[1];
            const activeLetterSpacing =
              LETTER_SPACING_OPTIONS.find((l) => l.id === theme.letterSpacingPreset) || LETTER_SPACING_OPTIONS[1];
            const scaleNum = parseFloat(theme.fontScale || '1') || 1;

            return (
              <div className="space-y-4 flex-1" data-testid="font-studio-panel">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div>
                    <h3 className="font-serif font-bold text-sm text-slate-900">Font Customization Studio</h3>
                    <span className="text-[10px] font-mono font-bold text-emerald-700 uppercase">
                      Global Site Typography
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetTypography}
                    className="px-2 py-1 text-[10px] font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 transition"
                    title="Reset fonts & spacing to editorial defaults"
                  >
                    Reset Fonts
                  </button>
                </div>

                {/* LIVE PREVIEW CARD */}
                <div
                  data-testid="font-live-preview-card"
                  className="p-3.5 rounded-xl border border-emerald-200 bg-gradient-to-br from-slate-50 via-white to-emerald-50/40 shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 uppercase"
                      style={{ fontFamily: getFontStack('mono', theme.monoFont) }}
                    >
                      LIVE PREVIEW • Q4 +14.2%
                    </span>
                    <span
                      className="text-[9px] text-slate-500 truncate"
                      style={{ fontFamily: getFontStack('mono', theme.monoFont) }}
                    >
                      {theme.fontScale}x · W{theme.headingWeight}
                    </span>
                  </div>

                  <div
                    role="heading"
                    aria-level={4}
                    className="text-slate-900"
                    style={{
                      fontFamily: getFontStack('heading', theme.headingFont),
                      fontWeight: Number(theme.headingWeight || 700),
                      fontStyle: theme.headingStyle || 'normal',
                      fontSize: `${(18 * scaleNum).toFixed(1)}px`,
                      lineHeight: activeLineHeight.heading,
                      letterSpacing: activeLetterSpacing.heading,
                    }}
                  >
                    Bengaluru &amp; Mumbai Prime Office Leasing Hits Record Absorption
                  </div>

                  <p
                    className="text-slate-600"
                    style={{
                      fontFamily: getFontStack('body', theme.bodyFont),
                      fontSize: `${(12 * scaleNum).toFixed(1)}px`,
                      lineHeight: activeLineHeight.body,
                      letterSpacing: activeLetterSpacing.body,
                    }}
                  >
                    Institutional REIT inflows and metro corridor expansions continue to reshape urban real estate yields across India.
                  </p>

                  <div
                    className="pt-1.5 border-t border-slate-200/80 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500"
                    style={{ fontFamily: getFontStack('mono', theme.monoFont) }}
                  >
                    <span className="bg-white px-1.5 py-0.5 rounded border border-slate-200">H: {theme.headingFont}</span>
                    <span className="bg-white px-1.5 py-0.5 rounded border border-slate-200">B: {theme.bodyFont}</span>
                    <span className="bg-white px-1.5 py-0.5 rounded border border-slate-200">M: {theme.monoFont}</span>
                  </div>
                </div>

                {/* 1. PREBUILT FONT STYLE PRESETS (8 CURATED PRESETS) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Font Style Presets
                    </h4>
                    <span className="text-[10px] font-mono text-emerald-700 font-bold">1-Click Pairing</span>
                  </div>

                  <div className="space-y-2">
                    {FONT_STYLE_PRESETS.map((preset) => {
                      const isSelected =
                        theme.fontPreset === preset.id ||
                        (theme.headingFont === preset.headingFont &&
                          theme.bodyFont === preset.bodyFont &&
                          theme.monoFont === preset.monoFont &&
                          theme.headingWeight === preset.headingWeight &&
                          theme.headingStyle === preset.headingStyle &&
                          theme.fontScale === preset.fontScale);

                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleFontPresetSelect(preset)}
                          data-testid={`font-preset-${preset.id}`}
                          className={`w-full text-left p-2.5 rounded-xl border-2 transition relative ${
                            isSelected
                              ? 'border-emerald-500 bg-emerald-50/50 shadow-xs ring-2 ring-emerald-400/20'
                              : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50/60'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center flex-wrap gap-1.5">
                                <span
                                  className="text-sm text-slate-900 leading-snug"
                                  style={{
                                    fontFamily: getFontStack('heading', preset.headingFont),
                                    fontWeight: Number(preset.headingWeight),
                                    fontStyle: preset.headingStyle,
                                  }}
                                >
                                  {preset.name}
                                </span>
                                <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded">
                                  {preset.badge}
                                </span>
                              </div>
                              <p
                                className="text-[11px] text-slate-500 mt-0.5 leading-snug"
                                style={{ fontFamily: getFontStack('body', preset.bodyFont) }}
                              >
                                {preset.tagline}
                              </p>
                            </div>
                            {isSelected && (
                              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center flex-shrink-0">
                                <Check size={12} />
                              </span>
                            )}
                          </div>
                          <div
                            className="mt-1.5 pt-1.5 border-t border-slate-100 flex flex-wrap gap-1 text-[9px] text-slate-500"
                            style={{ fontFamily: getFontStack('mono', preset.monoFont) }}
                          >
                            <span>{preset.headingFont}</span>
                            <span>/</span>
                            <span>{preset.bodyFont}</span>
                            <span>/</span>
                            <span>{preset.monoFont}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. INDIVIDUAL FONT SELECTORS */}
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Individual Font Families
                    </h4>
                    <span className="text-[10px] font-mono text-slate-400">Custom Mix</span>
                  </div>

                  {/* Heading / Display Font */}
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <label
                      htmlFor="heading-font-select"
                      className="text-[11px] font-bold text-slate-700 flex items-center justify-between"
                    >
                      <span>Heading / Display Font</span>
                      <span className="text-[10px] font-mono text-emerald-700">{FONT_HEADING_OPTIONS.length} fonts</span>
                    </label>
                    <select
                      id="heading-font-select"
                      aria-label="Heading / Display Font"
                      value={theme.headingFont}
                      onChange={(e) => handleTypographyChange('headingFont', e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-emerald-600"
                    >
                      {FONT_HEADING_OPTIONS.map((font) => (
                        <option key={font.id} value={font.id}>
                          {font.label} ({font.category})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Body / Reading Font */}
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <label
                      htmlFor="body-font-select"
                      className="text-[11px] font-bold text-slate-700 flex items-center justify-between"
                    >
                      <span>Body / Reading Font</span>
                      <span className="text-[10px] font-mono text-emerald-700">{FONT_BODY_OPTIONS.length} fonts</span>
                    </label>
                    <select
                      id="body-font-select"
                      aria-label="Body / Reading Font"
                      value={theme.bodyFont}
                      onChange={(e) => handleTypographyChange('bodyFont', e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-emerald-600"
                    >
                      {FONT_BODY_OPTIONS.map((font) => (
                        <option key={font.id} value={font.id}>
                          {font.label} ({font.category})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Monospace / Data Font */}
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <label
                      htmlFor="mono-font-select"
                      className="text-[11px] font-bold text-slate-700 flex items-center justify-between"
                    >
                      <span>Monospace / Data Font</span>
                      <span className="text-[10px] font-mono text-emerald-700">{FONT_MONO_OPTIONS.length} fonts</span>
                    </label>
                    <select
                      id="mono-font-select"
                      aria-label="Monospace / Data Font"
                      value={theme.monoFont}
                      onChange={(e) => handleTypographyChange('monoFont', e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-emerald-600"
                    >
                      {FONT_MONO_OPTIONS.map((font) => (
                        <option key={font.id} value={font.id}>
                          {font.label} ({font.category})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* 3. INDIVIDUAL TYPOGRAPHY STYLE CONTROLS */}
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Typography Scale &amp; Rhythm
                  </h4>

                  {/* Font Size Scale */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-700 block">Font Size Scale</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {FONT_SCALE_OPTIONS.map((opt) => {
                        const active = String(theme.fontScale) === opt.scale;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleTypographyChange('fontScale', opt.scale)}
                            data-testid={`font-scale-${opt.scale}`}
                            className={`px-2.5 py-1.5 rounded-lg border text-left transition flex items-center justify-between ${
                              active
                                ? 'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="text-[11px]">{opt.label}</span>
                            <span className="text-[10px] font-mono text-slate-500">{opt.badge}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Heading Weight & Heading Style */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-bold text-slate-700 block">Heading Weight</span>
                      <div className="grid grid-cols-3 gap-1">
                        {HEADING_WEIGHT_OPTIONS.map((w) => {
                          const active = String(theme.headingWeight) === w.value;
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() => handleTypographyChange('headingWeight', w.value)}
                              data-testid={`heading-weight-${w.value}`}
                              className={`py-1.5 px-1 rounded-lg border text-[11px] font-mono transition ${
                                active
                                  ? 'border-emerald-600 bg-emerald-600 text-white font-bold'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                              title={w.label}
                            >
                              {w.value}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[11px] font-bold text-slate-700 block">Heading Style</span>
                      <div className="grid grid-cols-2 gap-1">
                        {HEADING_STYLE_OPTIONS.map((st) => {
                          const active = theme.headingStyle === st.value;
                          return (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => handleTypographyChange('headingStyle', st.value)}
                              data-testid={`heading-style-${st.value}`}
                              className={`py-1.5 px-2 rounded-lg border text-[11px] transition ${
                                st.value === 'italic' ? 'italic' : ''
                              } ${
                                active
                                  ? 'border-emerald-600 bg-emerald-600 text-white font-bold'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {st.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Line Height Presets */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-700 block">Line Height</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {LINE_HEIGHT_OPTIONS.map((lh) => {
                        const active = theme.lineHeightPreset === lh.id;
                        return (
                          <button
                            key={lh.id}
                            type="button"
                            onClick={() => handleTypographyChange('lineHeightPreset', lh.id)}
                            data-testid={`line-height-${lh.id}`}
                            className={`px-2.5 py-1.5 rounded-lg border text-left transition flex items-center justify-between ${
                              active
                                ? 'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="text-[11px]">{lh.label}</span>
                            <span className="text-[9px] font-mono text-slate-500">{lh.hint}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Letter Spacing Presets */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-700 block">Letter Spacing</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {LETTER_SPACING_OPTIONS.map((ls) => {
                        const active = theme.letterSpacingPreset === ls.id;
                        return (
                          <button
                            key={ls.id}
                            type="button"
                            onClick={() => handleTypographyChange('letterSpacingPreset', ls.id)}
                            data-testid={`letter-spacing-${ls.id}`}
                            className={`px-2.5 py-1.5 rounded-lg border text-left transition flex items-center justify-between ${
                              active
                                ? 'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="text-[11px]">{ls.label}</span>
                            <span className="text-[9px] font-mono text-slate-500">{ls.hint}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* TAB 1: CURATED COLOR PACKS */}
          {activeTab === 'packs' && (
            <div className="space-y-3 flex-1">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-serif font-bold text-sm text-slate-900">Curated Editorial Color Packs</h3>
                <span className="text-[10px] font-mono font-bold text-emerald-700 uppercase">1-Click Apply</span>
              </div>
              <p className="text-xs text-slate-500">
                Select an editorial color pack to instantly update headers, cards, buttons, charts, and badges.
              </p>

              <div className="space-y-2.5">
                {COLOR_PACKS.map((pack) => {
                  const isSelected = theme.colorPack === pack.id;
                  return (
                    <div
                      key={pack.id}
                      onClick={() => handlePackSelect(pack)}
                      className={`p-3.5 rounded-xl border-2 transition cursor-pointer relative group ${
                        isSelected
                          ? 'border-emerald-500 bg-emerald-50/40 shadow-sm ring-2 ring-emerald-400/20'
                          : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50/50'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-serif font-bold text-sm text-slate-900">{pack.name}</span>
                            <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded">
                              {pack.tag}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">{pack.description}</p>
                        </div>
                        {isSelected && (
                          <div className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs shadow-xs">
                            <Check size={12} />
                          </div>
                        )}
                      </div>

                      {/* Swatches */}
                      <div className="flex items-center space-x-2 mt-2.5 pt-2.5 border-t border-slate-100">
                        <span className="text-[10px] font-mono text-slate-400">Swatches:</span>
                        <div className="flex items-center space-x-1.5">
                          <span
                            title="Primary Brand"
                            className="w-4 h-4 rounded-full border border-slate-300 shadow-2xs"
                            style={{ backgroundColor: pack.primary }}
                          />
                          <span
                            title="Header & Footer"
                            className="w-4 h-4 rounded-full border border-slate-300 shadow-2xs"
                            style={{ backgroundColor: pack.navy }}
                          />
                          <span
                            title="Page Background"
                            className="w-4 h-4 rounded-full border border-slate-300 shadow-2xs"
                            style={{ backgroundColor: pack.background }}
                          />
                          <span
                            title="Soft Section BG"
                            className="w-4 h-4 rounded-full border border-slate-300 shadow-2xs"
                            style={{ backgroundColor: pack.softBg }}
                          />
                          <span
                            title="Card Surface"
                            className="w-4 h-4 rounded-full border border-slate-300 shadow-2xs"
                            style={{ backgroundColor: pack.surface }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: GRANULAR CUSTOM PALETTE (GLOBAL + PER-PAGE) */}
          {activeTab === 'palette' && (() => {
            const pageOverride = ((theme.pageOverrides || {})[activePagePath] || {}) as ExtendedPageCustomization;
            const isPageScope = paletteScope === 'page';

            return (
            <div className="space-y-4 flex-1" data-testid="palette-panel">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-serif font-bold text-sm text-slate-900">Fine-Tuned Palette Pickers</h3>
                <span className="text-[10px] font-mono font-bold text-emerald-700 uppercase">
                  {isPageScope ? `Page: ${activePagePath}` : 'Global Default'}
                </span>
              </div>

              {/* Scope Toggle: Global Default vs This Page */}
              <div className="p-1 bg-slate-100 rounded-xl border border-slate-200 grid grid-cols-2 gap-1" data-testid="palette-scope-toggle">
                <button
                  type="button"
                  onClick={() => setPaletteScope('global')}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition ${
                    !isPageScope
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Global Default
                </button>
                <button
                  type="button"
                  onClick={() => setPaletteScope('page')}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition truncate ${
                    isPageScope
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title={`Customize colors only for ${activePagePath}`}
                >
                  This Page ({activePagePath})
                </button>
              </div>

              {isPageScope ? (
                <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-3" data-testid="per-page-palette-card">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <label className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
                        Target Page
                      </label>
                      <select
                        value={activePagePath}
                        onChange={(e) => {
                          setActivePagePath(e.target.value);
                          setIframeKey((k) => k + 1);
                        }}
                        className="w-full px-2 py-1.5 text-xs font-bold bg-white border border-slate-200 rounded-lg"
                      >
                        {WEBSITE_PAGES_CATALOG.map((p) => (
                          <option key={p.path} value={p.path}>
                            {p.label} ({p.path})
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResetPageColors(activePagePath)}
                      className="mt-4 px-2.5 py-1.5 text-[10px] font-bold text-rose-700 bg-white hover:bg-rose-50 border border-rose-200 rounded-lg transition flex-shrink-0"
                    >
                      Reset Page Colors
                    </button>
                  </div>

                  {/* 1-Click Quick Moods for This Page */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                      1-Click Page Palette Moods
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_BG_MOODS.map((mood) => {
                        const active =
                          (pageOverride.backgroundColor || '').toUpperCase() === mood.backgroundColor.toUpperCase() &&
                          (pageOverride.surfaceColor || '').toUpperCase() === mood.surfaceColor.toUpperCase();
                        return (
                          <button
                            key={mood.id}
                            type="button"
                            onClick={() =>
                              handleUpdatePageOverride(activePagePath, {
                                backgroundColor: mood.backgroundColor,
                                surfaceColor: mood.surfaceColor,
                                softBgColor: mood.softBgColor,
                              })
                            }
                            className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition ${
                              active
                                ? 'border-emerald-600 bg-emerald-100 text-emerald-900 shadow-2xs'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-full border border-slate-300 flex-shrink-0"
                              style={{ backgroundColor: mood.swatch }}
                            />
                            <span>{mood.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 5 Individual Per-Page Color Pickers */}
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      {
                        label: 'Page Background',
                        key: 'backgroundColor' as const,
                        val: pageOverride.backgroundColor || theme.backgroundColor || '#FFFFFF',
                        isCustom: Boolean(pageOverride.backgroundColor),
                      },
                      {
                        label: 'Card Surface BG',
                        key: 'surfaceColor' as const,
                        val: pageOverride.surfaceColor || theme.surfaceColor || '#FFFFFF',
                        isCustom: Boolean(pageOverride.surfaceColor),
                      },
                      {
                        label: 'Soft Section BG',
                        key: 'softBgColor' as const,
                        val: pageOverride.softBgColor || theme.softBgColor || '#F5F7F6',
                        isCustom: Boolean(pageOverride.softBgColor),
                      },
                      {
                        label: 'Header & Footer BG',
                        key: 'navyColor' as const,
                        val: pageOverride.navyColor || theme.navyColor || '#071B2B',
                        isCustom: Boolean(pageOverride.navyColor),
                      },
                      {
                        label: 'Primary Accent',
                        key: 'accentColor' as const,
                        val: pageOverride.accentColor || theme.accentColor || '#008F5A',
                        isCustom: Boolean(pageOverride.accentColor),
                      },
                    ].map((item) => (
                      <div key={item.key} className="p-2 bg-white rounded-xl border border-slate-200">
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <label className="text-[10px] font-bold text-slate-700 truncate" title={item.label}>
                            {item.label}
                          </label>
                          <span
                            className={`text-[8px] font-mono px-1 rounded ${
                              item.isCustom ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {item.isCustom ? 'Custom' : 'Global'}
                          </span>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <input
                            type="color"
                            aria-label={`${activePagePath} ${item.label}`}
                            value={/^#([0-9a-fA-F]{6})$/.test(item.val) ? item.val : '#FFFFFF'}
                            onChange={(e) => handleUpdatePageOverride(activePagePath, { [item.key]: e.target.value })}
                            className="w-6 h-6 rounded border border-slate-300 cursor-pointer flex-shrink-0"
                          />
                          <input
                            type="text"
                            aria-label={`${activePagePath} ${item.label} Hex`}
                            value={item.val}
                            onChange={(e) => handleUpdatePageOverride(activePagePath, { [item.key]: e.target.value })}
                            className="w-full text-[11px] font-mono uppercase bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <>
              {/* Surface & Background Colors Card */}
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3" data-testid="surface-background-card">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Surface &amp; Background Colors
                  </h4>
                  <span className="text-[10px] font-mono text-emerald-700 font-bold">Live Canvas</span>
                </div>

                {/* 1-Click Quick Background Themes */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    Quick Background Themes
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_BG_MOODS.map((mood) => {
                      const active =
                        theme.backgroundColor?.toUpperCase() === mood.backgroundColor.toUpperCase() &&
                        theme.surfaceColor?.toUpperCase() === mood.surfaceColor.toUpperCase();
                      return (
                        <button
                          key={mood.id}
                          type="button"
                          onClick={() => handleBackgroundMoodSelect(mood)}
                          data-testid={`bg-mood-${mood.id}`}
                          className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition ${
                            active
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-2xs'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-slate-300 flex-shrink-0"
                            style={{ backgroundColor: mood.swatch }}
                          />
                          <span>{mood.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4 Surface & Background Color Pickers */}
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Page Background', key: 'backgroundColor', val: theme.backgroundColor || '#FFFFFF' },
                    { label: 'Card Surface BG', key: 'surfaceColor', val: theme.surfaceColor || '#FFFFFF' },
                    { label: 'Soft Section BG', key: 'softBgColor', val: theme.softBgColor || '#F5F7F6' },
                    { label: 'Header & Footer BG', key: 'navyColor', val: theme.navyColor || '#071B2B' },
                  ].map((item) => (
                    <div key={item.key} className="p-2 bg-white rounded-xl border border-slate-200">
                      <label className="text-[10px] font-bold text-slate-700 block mb-1 truncate" title={item.label}>
                        {item.label}
                      </label>
                      <div className="flex items-center space-x-1.5">
                        <input
                          type="color"
                          aria-label={item.label}
                          value={/^#([0-9a-fA-F]{6})$/.test(item.val) ? item.val : '#FFFFFF'}
                          onChange={(e) => handleColorChange(item.key, e.target.value)}
                          className="w-6 h-6 rounded border border-slate-300 cursor-pointer flex-shrink-0"
                        />
                        <input
                          type="text"
                          aria-label={`${item.label} Hex`}
                          value={item.val}
                          onChange={(e) => handleColorChange(item.key, e.target.value)}
                          className="w-full text-[11px] font-mono uppercase bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Core Brand Colors */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Core Brand Colors</h4>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Primary Brand', key: 'primaryColor', val: theme.primaryColor },
                    { label: 'Secondary Dark', key: 'secondaryColor', val: theme.secondaryColor },
                    { label: 'Accent Highlight', key: 'accentColor', val: theme.accentColor },
                  ].map((item) => (
                    <div key={item.key} className="p-2 bg-slate-50 rounded-xl border border-slate-200">
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">{item.label}</label>
                      <div className="flex items-center space-x-1.5">
                        <input
                          type="color"
                          value={/^#([0-9a-fA-F]{6})$/.test(item.val) ? item.val : '#008F5A'}
                          onChange={(e) => handleColorChange(item.key, e.target.value)}
                          className="w-6 h-6 rounded border border-slate-300 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={item.val}
                          onChange={(e) => handleColorChange(item.key, e.target.value)}
                          className="w-full text-xs font-mono uppercase bg-white border border-slate-200 px-1.5 py-0.5 rounded"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
                </>
              )}

              {/* Figma Design Tokens: Elevation, Spacing & Radius */}
              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Layout &amp; Design Tokens
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block mb-1">Card Radius</label>
                    <select
                      value={theme.borderRadius || '14px'}
                      onChange={(e) => {
                        const updated = normalizeTheme({ ...theme, borderRadius: e.target.value });
                        setTheme(updated);
                        setHasChanges(true);
                        broadcastTheme(updated);
                      }}
                      className="w-full px-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <option value="0px">Sharp (0px)</option>
                      <option value="8px">Compact (8px)</option>
                      <option value="14px">Editorial (14px)</option>
                      <option value="22px">Rounded (22px)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block mb-1">Card Shadow</label>
                    <select
                      value={theme.cardShadow || 'soft'}
                      onChange={(e) => {
                        const updated = normalizeTheme({ ...theme, cardShadow: e.target.value as any });
                        setTheme(updated);
                        setHasChanges(true);
                        broadcastTheme(updated);
                      }}
                      className="w-full px-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <option value="none">Flat (None)</option>
                      <option value="soft">Soft</option>
                      <option value="medium">Medium</option>
                      <option value="elevated">Elevated</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Category Accent Colors */}
              <div className="pt-2 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Individual Category Accents
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(CATEGORY_NAMES).map(([slug, name]) => {
                    const color = getCategoryColor(slug, theme.categoryColors);
                    return (
                      <div key={slug} className="p-2 bg-slate-50 rounded-xl border border-slate-200">
                        <label className="text-[10px] font-bold text-slate-700 block mb-1 truncate" title={name}>
                          {name}
                        </label>
                        <div className="flex items-center space-x-1.5">
                          <input
                            type="color"
                            value={color}
                            onChange={(e) => handleCategoryColorChange(slug, e.target.value)}
                            className="w-6 h-6 rounded border border-slate-300 cursor-pointer"
                          />
                          <input
                            type="text"
                            value={color}
                            onChange={(e) => handleCategoryColorChange(slug, e.target.value)}
                            className="w-full text-[11px] font-mono uppercase bg-white border border-slate-200 px-1.5 py-0.5 rounded"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            );
          })()}

          {/* TAB 3: CATEGORY DRAG & DROP REORDERING */}
          {activeTab === 'categories' && (
            <div className="space-y-3 flex-1">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-serif font-bold text-sm text-slate-900">Rearrange Category Order</h3>
                <span className="text-[10px] font-mono font-bold text-emerald-700 uppercase">Drag or Click &uarr;&darr;</span>
              </div>
              <p className="text-xs text-slate-500">
                Reorder categories with mouse drag or Up/Down arrows. Live ribbon and header update automatically.
              </p>

              <div className="space-y-2">
                {currentOrder.map((slug, idx) => {
                  const name = CATEGORY_NAMES[slug] || slug;
                  const color = getCategoryColor(slug, theme.categoryColors);
                  const num = String(idx + 1).padStart(2, '0');
                  const isActiveDrag = draggedCatIdx === idx;
                  return (
                    <div
                      key={slug}
                      draggable
                      onDragStart={() => setDraggedCatIdx(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (draggedCatIdx === null || draggedCatIdx === idx) return;
                        const newOrder = [...currentOrder];
                        const [removed] = newOrder.splice(draggedCatIdx, 1);
                        newOrder.splice(idx, 0, removed);
                        const next = { ...theme, categoryOrder: newOrder };
                        setTheme(next);
                        broadcastTheme(next);
                        setHasChanges(true);
                        setDraggedCatIdx(null);
                      }}
                      className={`p-2.5 rounded-xl border flex items-center justify-between transition-all duration-150 cursor-grab ${
                        isActiveDrag
                          ? 'border-indigo-500 bg-indigo-50/80 ring-1 ring-indigo-500/30 shadow-sm scale-[1.01]'
                          : 'bg-white hover:bg-indigo-50/35 hover:border-indigo-300 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center space-x-2 min-w-0">
                        <GripVertical size={15} className="text-indigo-400 shrink-0" />
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200/80 shrink-0">
                          #{num}
                        </span>
                        <span className="w-2.5 h-2.5 rounded-full flex-shrink-0 ring-1 ring-black/10" style={{ backgroundColor: color }} />
                        <span className="text-xs font-bold text-slate-800 truncate">
                          {name}
                        </span>
                      </div>

                      <div className="flex items-center space-x-1 shrink-0">
                        <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 mr-1">
                          Active
                        </span>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveCategory(idx, 'up')}
                          className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 rounded hover:bg-slate-200"
                          title="Move Category Up"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === currentOrder.length - 1}
                          onClick={() => handleMoveCategory(idx, 'down')}
                          className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 rounded hover:bg-slate-200"
                          title="Move Category Down"
                        >
                          <ArrowDown size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: PRESETS (NO DUPLICATE COLOR PACKS - DISTINCT SAVED LAYOUTS) */}
          {activeTab === 'presets' && (
            <div className="space-y-4 flex-1">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-serif font-bold text-sm text-slate-900">Design Presets & Templates</h3>
                <span className="text-[10px] font-mono font-bold text-emerald-700 uppercase">Layout Presets</span>
              </div>
              <p className="text-xs text-slate-500">
                Full-site layout configurations and user-saved presets. Distinct from individual color packs.
              </p>

              {/* Save Current as New Preset Form */}
              <form onSubmit={handleSavePresetSubmit} className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <label className="text-xs font-bold text-slate-700 block">Save Current Design as Preset</label>
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={newPresetName}
                    onChange={(e) => setNewPresetName(e.target.value)}
                    placeholder="e.g. Festival 2026 Edition"
                    className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-emerald-600"
                  />
                  <button
                    type="submit"
                    disabled={!newPresetName.trim()}
                    className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 transition disabled:opacity-50"
                  >
                    Save Preset
                  </button>
                </div>
              </form>

              {/* Preset Cards */}
              <div className="space-y-2.5">
                {presets.map((preset) => (
                  <div
                    key={preset.id}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50/60 transition flex flex-col justify-between space-y-2 shadow-2xs"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-serif font-bold text-sm text-slate-900">{preset.name}</span>
                          <span
                            className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                              preset.badge === 'CUSTOM'
                                ? 'bg-purple-50 text-purple-700 border-purple-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            {preset.badge}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{preset.tagline}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div className="flex items-center space-x-1.5">
                        <span
                          title="Brand Accent"
                          className="w-3.5 h-3.5 rounded-full border border-slate-300"
                          style={{ backgroundColor: preset.primaryColor }}
                        />
                        <span
                          title="Header & Footer"
                          className="w-3.5 h-3.5 rounded-full border border-slate-300"
                          style={{ backgroundColor: preset.navyColor }}
                        />
                        {preset.theme?.backgroundColor && (
                          <span
                            title="Page Background"
                            className="w-3.5 h-3.5 rounded-full border border-slate-300"
                            style={{ backgroundColor: preset.theme.backgroundColor }}
                          />
                        )}
                      </div>

                      <div className="flex items-center space-x-2">
                        {preset.id.startsWith('custom-') && (
                          <button
                            type="button"
                            onClick={() => handleDeletePreset(preset.id, preset.name)}
                            className="text-rose-500 hover:text-rose-700 p-1 rounded-lg hover:bg-rose-50 transition"
                            title="Delete custom preset"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleApplyPresetClick(preset)}
                          className="px-3 py-1 bg-slate-900 hover:bg-emerald-600 text-white text-xs font-bold rounded-xl transition"
                        >
                          Apply Template
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          </div>

          {/* ========================================================================= */}
          {/* BOTTOM DOCK ACTIONS: SAVE AS PRESET & PUBLISH (ALWAYS PROMINENT AT BOTTOM) */}
          {/* ========================================================================= */}
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <button
              type="button"
              onClick={() => setShowSavePresetModal(true)}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl border border-slate-300 transition flex items-center justify-center space-x-2 shadow-xs"
            >
              <Bookmark size={14} className="text-amber-500" />
              <span>Save Current Design as Preset</span>
            </button>

            <button
              type="button"
              onClick={handlePublish}
              disabled={saving}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-md transition flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              <Save size={14} />
              <span>{saving ? 'Publishing Live...' : 'Publish to Live Website'}</span>
            </button>
          </div>
        </aside>
        )}
      </main>

      {/* ========================================================================= */}
      {/* MODAL: SAVE AS PRESET DIALOG POPUP                                        */}
      {/* ========================================================================= */}
      {showSavePresetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-fade-in text-slate-900">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center space-x-2 text-slate-900">
              <Bookmark size={20} className="text-emerald-600" />
              <h3 className="font-serif font-bold text-lg">Save Configuration as Preset</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Save your current combination of layout (split/full width), hero banner height, corner radius, color
              pack, and category order as a reusable preset template.
            </p>

            <form onSubmit={handleSavePresetSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Preset Template Name</label>
                <input
                  type="text"
                  autoFocus
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  placeholder="e.g. Festival 2026 Edition"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-emerald-600"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSavePresetModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newPresetName.trim()}
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs disabled:opacity-50"
                >
                  Save Preset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* UNIVERSAL CONFIRMATION MODAL                                              */}
      {/* ========================================================================= */}
      {confirmModal && confirmModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-fade-in text-slate-900">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center space-x-3 text-amber-600">
              <AlertTriangle size={24} />
              <h3 className="font-serif font-bold text-lg text-slate-900">{confirmModal.title}</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{confirmModal.message}</p>
            <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmModal.onConfirm}
                className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs"
              >
                Confirm & Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
