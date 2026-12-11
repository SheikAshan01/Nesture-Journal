'use client';

import React, { useState, useEffect } from 'react';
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
  Split,
  ArrowLeft,
  Plus,
  Type,
} from 'lucide-react';
import {
  DEFAULT_THEME,
  BUILTIN_PRESETS,
  ThemePreset,
  StudioBackdropId,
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
  const [activeTab, setActiveTab] = useState<'packs' | 'fonts' | 'palette' | 'categories' | 'presets'>('packs');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [iframeKey, setIframeKey] = useState(1);


  // Presets State
  const [presets, setPresets] = useState<ThemePreset[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('nesture_custom_presets');
        if (saved) {
          const parsed = JSON.parse(saved);
          return [...BUILTIN_PRESETS, ...parsed];
        }
      } catch {}
    }
    return BUILTIN_PRESETS;
  });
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

  // Load existing theme + listen for live resize messages from the preview iframe
  useEffect(() => {
    fetch('/api/theme', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data.theme) {
          const normalized = normalizeTheme(data.theme);
          setTheme(normalized);
          applyThemeToDOM(normalized);
        }
      })
      .catch((err) => console.error(err));

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'NESTURE_CUSTOMIZER_RESIZE' && event.data?.partial) {
        setTheme((prev) => {
          const next = { ...prev, ...event.data.partial };
          applyThemeToDOM(next);
          try {
            localStorage.setItem('nesture_theme', JSON.stringify(next));
          } catch {}
          return next;
        });
        setHasChanges(true);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Broadcast theme update to local DOM, localStorage, and BroadcastChannel
  const broadcastTheme = (newTheme: typeof DEFAULT_THEME) => {
    applyThemeToDOM(newTheme);
    try {
      localStorage.setItem('nesture_theme', JSON.stringify(newTheme));
      const channel = new BroadcastChannel('nesture_theme_channel');
      channel.postMessage({ type: 'THEME_UPDATE', theme: newTheme });
      channel.close();
    } catch {}
  };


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

  // Studio Backdrop Switcher
  const handleStudioBackdropChange = (backdrop: StudioBackdropId) => {
    const nextTheme = { ...theme, studioBackdrop: backdrop };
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
      broadcastTheme(theme);

      const res = await fetch('/api/theme', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme }),
      });

      if (res.ok) {
        setSaveSuccess(true);
        setHasChanges(false);
        setIframeKey((prev) => prev + 1);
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

  const currentOrder = theme.categoryOrder || DEFAULT_THEME.categoryOrder;
  const isFullWidth = theme.heroWidth === 'full';
  const heroBannerHeight = parseInt(theme.heroHeight || '460px', 10);
  const studio = STUDIO_BACKDROPS[theme.studioBackdrop || 'slate-dusk'] || STUDIO_BACKDROPS['slate-dusk'];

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
                Drag any section border on the live canvas to resize
              </span>
            </div>
          </div>
        </div>

        {/* Center: Live Telemetry Pill & Studio Theme Switcher */}
        <div className="hidden lg:flex items-center space-x-2">
          <div className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl border text-[11px] font-mono ${
            studio.isLight ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-slate-900/75 border-slate-700/80 text-slate-300'
          }`}>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>BG: <strong className="text-emerald-500">{theme.backgroundColor}</strong></span>
            <span className="opacity-40">|</span>
            <span>Nav: <strong className="text-sky-400">{theme.navyColor}</strong></span>
            <span className="opacity-40">|</span>
            <span>Layout: <strong className="text-amber-400">{isFullWidth ? '12-Col' : '8-Col'}</strong></span>
          </div>

          <div
            data-testid="studio-theme-switcher"
            className={`flex items-center space-x-1 p-1 rounded-xl border text-[10px] font-bold ${
              studio.isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900/75 border-slate-700/80'
            }`}
            title="Studio Workspace Theme"
          >
            {(['daylight-ivory', 'slate-dusk', 'graphite-pro', 'ocean-slate'] as StudioBackdropId[]).map((bid) => {
              const b = STUDIO_BACKDROPS[bid];
              const active = (theme.studioBackdrop || 'slate-dusk') === bid;
              return (
                <button
                  key={bid}
                  type="button"
                  onClick={() => handleStudioBackdropChange(bid)}
                  data-testid={`studio-backdrop-${bid}`}
                  className={`inline-flex items-center space-x-1 px-2 py-1 rounded-lg transition ${
                    active
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : studio.isLight
                      ? 'text-slate-600 hover:text-slate-900 hover:bg-white'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full border border-white/40" style={{ backgroundColor: b.dot }} />
                  <span>{b.label}</span>
                </button>
              );
            })}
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
        <div className="p-2.5 bg-emerald-950/90 border-b border-emerald-600/60 text-emerald-200 text-xs font-bold flex items-center justify-between px-6">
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
      {/* 2. MAIN WORKSPACE: EXPANSIVE LIVE MIRROR (LEFT) + STUDIO CONTROLS (RIGHT)  */}
      {/* ========================================================================= */}
      <main className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-3.5 p-3.5 min-h-0 overflow-hidden">
        {/* LEFT / CENTER: EXPANSIVE LIVE WEBSITE MIRROR */}
        <section className={`xl:col-span-9 flex flex-col rounded-2xl p-2.5 shadow-xl border min-h-0 flex-1 transition-colors duration-300 ${studio.mirrorSection}`}>
          {/* Mirror Window Chrome Bar */}
          <div className={`flex items-center justify-between pb-2 mb-2 px-1 border-b text-xs font-mono ${studio.mirrorBar}`}>
            <div className="flex items-center space-x-3">
              <div className="hidden sm:flex items-center space-x-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
              </div>
              <div className={`flex items-center space-x-1.5 px-3 py-1 rounded-lg border text-[11px] ${
                studio.isLight ? 'bg-white border-slate-300 text-slate-700' : 'bg-slate-900/80 border-slate-700/80 text-slate-200'
              }`}>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span>http://localhost:3000/</span>
                <span className="opacity-40">|</span>
                <span className="text-[10px] text-emerald-500 font-bold uppercase">Interactive Mirror</span>
              </div>
            </div>

            <div className="flex items-center space-x-1.5">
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
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                className={`p-1.5 rounded-lg transition ${
                  studio.isLight ? 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300' : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white'
                }`}
                title="Open Live Website in New Tab"
              >
                <ExternalLink size={13} />
              </a>
            </div>
          </div>

          {/* LIVE MIRROR CANVAS CONTAINER */}
          <div className={`flex-1 flex flex-col items-center justify-start overflow-hidden rounded-xl p-1.5 border relative min-h-0 transition-colors duration-300 ${studio.mirrorCanvas}`}>
            <div
              style={{
                maxWidth:
                  previewDevice === 'desktop'
                    ? '100%'
                    : previewDevice === 'tablet'
                    ? '768px'
                    : '375px',
                width: '100%',
                height: '100%',
                transition: 'max-width 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              className="rounded-xl overflow-hidden shadow-2xl bg-white border border-slate-700/50 flex flex-col relative flex-1"
            >
              {/* EMBEDDED REAL LIVE WEBSITE (IFRAME) */}
              <iframe
                key={iframeKey}
                src="/?customize=1"
                title="Live Website Mirror Preview"
                className="w-full h-full flex-1 border-0"
              />
            </div>
          </div>
        </section>

        {/* RIGHT: USER-FRIENDLY STUDIO CONTROLS DOCK (COLOR PACKS, FONTS, PALETTE, CATEGORIES, PRESETS) */}
        <aside className="xl:col-span-3 flex flex-col space-y-3 bg-white text-slate-900 rounded-2xl p-3.5 shadow-2xl border border-slate-200/90 overflow-y-auto min-h-0">
          {/* Studio Dock Navigation Tabs */}
          <div className="grid grid-cols-5 gap-0.5 p-1 bg-slate-100 rounded-xl border border-slate-200 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => setActiveTab('packs')}
              className={`py-1.5 px-1 rounded-lg transition flex flex-col items-center justify-center gap-0.5 ${
                activeTab === 'packs'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Palette size={13} />
              <span>Packs</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('fonts')}
              className={`py-1.5 px-1 rounded-lg transition flex flex-col items-center justify-center gap-0.5 ${
                activeTab === 'fonts'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Type size={13} />
              <span>Fonts</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('palette')}
              className={`py-1.5 px-1 rounded-lg transition flex flex-col items-center justify-center gap-0.5 ${
                activeTab === 'palette'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sliders size={13} />
              <span>Palette</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('categories')}
              className={`py-1.5 px-1 rounded-lg transition flex flex-col items-center justify-center gap-0.5 ${
                activeTab === 'categories'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers size={13} />
              <span>Order</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('presets')}
              className={`py-1.5 px-1 rounded-lg transition flex flex-col items-center justify-center gap-0.5 ${
                activeTab === 'presets'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Bookmark size={13} />
              <span>Presets</span>
            </button>
          </div>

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

          {/* TAB 2: GRANULAR CUSTOM PALETTE */}
          {activeTab === 'palette' && (
            <div className="space-y-4 flex-1" data-testid="palette-panel">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="font-serif font-bold text-sm text-slate-900">Fine-Tuned Palette Pickers</h3>
                <span className="text-[10px] font-mono font-bold text-emerald-700 uppercase">Hex Precision</span>
              </div>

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
          )}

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
                      className="p-2.5 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 flex items-center justify-between transition cursor-grab"
                    >
                      <div className="flex items-center space-x-2">
                        <GripVertical size={15} className="text-slate-400" />
                        <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
                        <span className="text-xs font-bold text-slate-800">
                          #{idx + 1}. {name}
                        </span>
                      </div>

                      <div className="flex items-center space-x-1">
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
