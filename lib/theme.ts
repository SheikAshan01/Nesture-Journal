export interface FontOption {
  id: string;
  label: string;
  stack: string;
  category: 'Serif' | 'Sans' | 'Slab' | 'Mono' | 'System';
  note: string;
}

export interface FontStylePreset {
  id: string;
  name: string;
  badge: string;
  tagline: string;
  headingFont: string;
  bodyFont: string;
  monoFont: string;
  fontScale: string;
  headingWeight: string;
  headingStyle: 'normal' | 'italic';
  lineHeightPreset: 'tight' | 'balanced' | 'relaxed' | 'editorial';
  letterSpacingPreset: 'tight' | 'normal' | 'wide' | 'editorial';
}

export const FONT_HEADING_OPTIONS: FontOption[] = [
  {
    id: 'Playfair Display',
    label: 'Playfair Display',
    stack: '"Playfair Display", Georgia, Cambria, "Times New Roman", Times, serif',
    category: 'Serif',
    note: 'High-contrast editorial flagship serif',
  },
  {
    id: 'Merriweather',
    label: 'Merriweather',
    stack: '"Merriweather", Georgia, Cambria, "Times New Roman", Times, serif',
    category: 'Serif',
    note: 'Authoritative broadsheet newspaper serif',
  },
  {
    id: 'Lora',
    label: 'Lora',
    stack: '"Lora", Georgia, Cambria, "Times New Roman", Times, serif',
    category: 'Serif',
    note: 'Warm contemporary literary serif',
  },
  {
    id: 'DM Serif Display',
    label: 'DM Serif Display',
    stack: '"DM Serif Display", Georgia, Cambria, "Times New Roman", Times, serif',
    category: 'Serif',
    note: 'Crisp high-impact magazine headline',
  },
  {
    id: 'Libre Baskerville',
    label: 'Libre Baskerville',
    stack: '"Libre Baskerville", Georgia, Cambria, "Times New Roman", Times, serif',
    category: 'Serif',
    note: 'Classic financial & legal broadsheet',
  },
  {
    id: 'Cormorant Garamond',
    label: 'Cormorant Garamond',
    stack: '"Cormorant Garamond", Georgia, Cambria, "Times New Roman", Times, serif',
    category: 'Serif',
    note: 'Refined luxury architectural display',
  },
  {
    id: 'Plus Jakarta Sans',
    label: 'Plus Jakarta Sans',
    stack: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    category: 'Sans',
    note: 'Modern geometric proptech display',
  },
  {
    id: 'Inter',
    label: 'Inter',
    stack: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    category: 'Sans',
    note: 'Swiss neutral high-legibility sans',
  },
  {
    id: 'Poppins',
    label: 'Poppins',
    stack: '"Poppins", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    category: 'Sans',
    note: 'Friendly rounded geometric headline',
  },
  {
    id: 'Outfit',
    label: 'Outfit',
    stack: '"Outfit", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    category: 'Sans',
    note: 'Sleek futuristic smart-city sans',
  },
  {
    id: 'Montserrat',
    label: 'Montserrat',
    stack: '"Montserrat", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    category: 'Sans',
    note: 'Bold urban poster sans-serif',
  },
  {
    id: 'Roboto Slab',
    label: 'Roboto Slab',
    stack: '"Roboto Slab", Georgia, Cambria, "Times New Roman", Times, serif',
    category: 'Slab',
    note: 'Structured industrial & infra slab',
  },
  {
    id: 'Noto Serif',
    label: 'Noto Serif',
    stack: '"Noto Serif", Georgia, Cambria, "Times New Roman", Times, serif',
    category: 'Serif',
    note: 'Pan-India multilingual balanced serif',
  },
  {
    id: 'System Serif',
    label: 'System Serif',
    stack: 'Georgia, Cambria, "Times New Roman", Times, serif',
    category: 'System',
    note: 'Zero-latency OS native serif stack',
  },
];

export const FONT_BODY_OPTIONS: FontOption[] = [
  {
    id: 'Inter',
    label: 'Inter',
    stack: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    category: 'Sans',
    note: 'Precision UI & long-form reading sans',
  },
  {
    id: 'Plus Jakarta Sans',
    label: 'Plus Jakarta Sans',
    stack: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    category: 'Sans',
    note: 'Fresh clean digital editorial copy',
  },
  {
    id: 'Source Sans 3',
    label: 'Source Sans 3',
    stack: '"Source Sans 3", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    category: 'Sans',
    note: 'Journalistic multi-column readability',
  },
  {
    id: 'DM Sans',
    label: 'DM Sans',
    stack: '"DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    category: 'Sans',
    note: 'Low-contrast geometric body text',
  },
  {
    id: 'Work Sans',
    label: 'Work Sans',
    stack: '"Work Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    category: 'Sans',
    note: 'Clean Swiss-inspired body copy',
  },
  {
    id: 'Lato',
    label: 'Lato',
    stack: '"Lato", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    category: 'Sans',
    note: 'Warm corporate & financial prose',
  },
  {
    id: 'Open Sans',
    label: 'Open Sans',
    stack: '"Open Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    category: 'Sans',
    note: 'Neutral ultra-clear newsroom text',
  },
  {
    id: 'Nunito Sans',
    label: 'Nunito Sans',
    stack: '"Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    category: 'Sans',
    note: 'Approachable balanced proportions',
  },
  {
    id: 'Poppins',
    label: 'Poppins',
    stack: '"Poppins", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    category: 'Sans',
    note: 'Modern lifestyle & luxury reading',
  },
  {
    id: 'Roboto',
    label: 'Roboto',
    stack: '"Roboto", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    category: 'Sans',
    note: 'Crisp Android & web native standard',
  },
  {
    id: 'Noto Sans',
    label: 'Noto Sans',
    stack: '"Noto Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    category: 'Sans',
    note: 'Consistent Pan-India script harmony',
  },
  {
    id: 'System Sans',
    label: 'System Sans',
    stack: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    category: 'System',
    note: 'Zero-latency OS native sans stack',
  },
];

export const FONT_MONO_OPTIONS: FontOption[] = [
  {
    id: 'JetBrains Mono',
    label: 'JetBrains Mono',
    stack: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    category: 'Mono',
    note: 'Sharp tabular ticker & badge monospace',
  },
  {
    id: 'IBM Plex Mono',
    label: 'IBM Plex Mono',
    stack: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    category: 'Mono',
    note: 'Institutional financial terminal mono',
  },
  {
    id: 'Fira Code',
    label: 'Fira Code',
    stack: '"Fira Code", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    category: 'Mono',
    note: 'Technical PropTech & telemetry mono',
  },
  {
    id: 'Source Code Pro',
    label: 'Source Code Pro',
    stack: '"Source Code Pro", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    category: 'Mono',
    note: 'Clean editorial metadata monospace',
  },
  {
    id: 'System Mono',
    label: 'System Mono',
    stack: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
    category: 'System',
    note: 'Zero-latency OS native monospace',
  },
];

export const FONT_SCALE_OPTIONS = [
  { id: '0.94', label: 'Compact', scale: '0.94', badge: '0.94x' },
  { id: '1', label: 'Standard', scale: '1', badge: '1.0x' },
  { id: '1.06', label: 'Comfortable', scale: '1.06', badge: '1.06x' },
  { id: '1.12', label: 'Large', scale: '1.12', badge: '1.12x' },
] as const;

export const HEADING_WEIGHT_OPTIONS = [
  { id: '600', label: 'SemiBold', value: '600' },
  { id: '700', label: 'Bold', value: '700' },
  { id: '800', label: 'ExtraBold', value: '800' },
] as const;

export const HEADING_STYLE_OPTIONS = [
  { id: 'normal', label: 'Normal', value: 'normal' },
  { id: 'italic', label: 'Italic', value: 'italic' },
] as const;

export const LINE_HEIGHT_OPTIONS = [
  { id: 'tight', label: 'Tight', heading: '1.15', body: '1.45', hint: '1.15 / 1.45' },
  { id: 'balanced', label: 'Balanced', heading: '1.22', body: '1.6', hint: '1.22 / 1.60' },
  { id: 'relaxed', label: 'Relaxed', heading: '1.28', body: '1.75', hint: '1.28 / 1.75' },
  { id: 'editorial', label: 'Editorial', heading: '1.34', body: '1.88', hint: '1.34 / 1.88' },
] as const;

export const LETTER_SPACING_OPTIONS = [
  { id: 'tight', label: 'Tight', heading: '-0.025em', body: '-0.01em', hint: '-0.025em' },
  { id: 'normal', label: 'Normal', heading: '-0.01em', body: '0em', hint: '0em' },
  { id: 'wide', label: 'Wide', heading: '0.015em', body: '0.01em', hint: '+0.015em' },
  { id: 'editorial', label: 'Editorial', heading: '0.03em', body: '0.015em', hint: '+0.03em' },
] as const;

export const FONT_STYLE_PRESETS: FontStylePreset[] = [
  {
    id: 'editorial-serif',
    name: 'Editorial Serif',
    badge: 'CLASSIC JOURNAL',
    tagline: 'Flagship Playfair headlines paired with crisp Inter body and JetBrains data.',
    headingFont: 'Playfair Display',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
    fontScale: '1',
    headingWeight: '700',
    headingStyle: 'normal',
    lineHeightPreset: 'balanced',
    letterSpacingPreset: 'normal',
  },
  {
    id: 'modern-clean',
    name: 'Modern Clean',
    badge: 'PROPTECH SAAS',
    tagline: 'Geometric Plus Jakarta Sans titles with clean Inter body for modern digital hubs.',
    headingFont: 'Plus Jakarta Sans',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
    fontScale: '1',
    headingWeight: '700',
    headingStyle: 'normal',
    lineHeightPreset: 'balanced',
    letterSpacingPreset: 'tight',
  },
  {
    id: 'executive-newspaper',
    name: 'Executive Newspaper',
    badge: 'BROADSHEET',
    tagline: 'Authoritative Merriweather headlines and Source Sans 3 columns for deep reading.',
    headingFont: 'Merriweather',
    bodyFont: 'Source Sans 3',
    monoFont: 'IBM Plex Mono',
    fontScale: '1.06',
    headingWeight: '700',
    headingStyle: 'normal',
    lineHeightPreset: 'relaxed',
    letterSpacingPreset: 'normal',
  },
  {
    id: 'geometric-tech',
    name: 'Geometric Tech',
    badge: 'SMART CITIES',
    tagline: 'Forward-looking Outfit display with DM Sans copy and Fira Code telemetry.',
    headingFont: 'Outfit',
    bodyFont: 'DM Sans',
    monoFont: 'Fira Code',
    fontScale: '1',
    headingWeight: '700',
    headingStyle: 'normal',
    lineHeightPreset: 'balanced',
    letterSpacingPreset: 'tight',
  },
  {
    id: 'swiss-sans',
    name: 'Swiss Sans',
    badge: 'GRID PRECISION',
    tagline: 'High-density Inter ExtraBold headings with tight Work Sans typography.',
    headingFont: 'Inter',
    bodyFont: 'Work Sans',
    monoFont: 'IBM Plex Mono',
    fontScale: '0.94',
    headingWeight: '800',
    headingStyle: 'normal',
    lineHeightPreset: 'tight',
    letterSpacingPreset: 'tight',
  },
  {
    id: 'financial-broadsheet',
    name: 'Financial Broadsheet',
    badge: 'MARKETS & REITS',
    tagline: 'Libre Baskerville authority paired with warm Lato prose and Source Code Pro.',
    headingFont: 'Libre Baskerville',
    bodyFont: 'Lato',
    monoFont: 'Source Code Pro',
    fontScale: '1',
    headingWeight: '700',
    headingStyle: 'normal',
    lineHeightPreset: 'relaxed',
    letterSpacingPreset: 'normal',
  },
  {
    id: 'pan-india-multilingual',
    name: 'Pan-India Multilingual Clean',
    badge: 'REGIONAL CLARITY',
    tagline: 'Harmonized Noto Serif & Noto Sans crafted for crisp pan-India readability.',
    headingFont: 'Noto Serif',
    bodyFont: 'Noto Sans',
    monoFont: 'JetBrains Mono',
    fontScale: '1.06',
    headingWeight: '700',
    headingStyle: 'normal',
    lineHeightPreset: 'editorial',
    letterSpacingPreset: 'normal',
  },
  {
    id: 'luxury-magazine',
    name: 'Luxury Magazine',
    badge: 'PENTHOUSE EDITION',
    tagline: 'Italicized Cormorant Garamond editorial display with airy Poppins copy.',
    headingFont: 'Cormorant Garamond',
    bodyFont: 'Poppins',
    monoFont: 'Source Code Pro',
    fontScale: '1.06',
    headingWeight: '600',
    headingStyle: 'italic',
    lineHeightPreset: 'editorial',
    letterSpacingPreset: 'wide',
  },
];

export const GOOGLE_FONTS_STYLESHEET_URL =
  'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600;1,700&family=DM+Sans:ital,opsz,wght@0,9..40,400..800;1,9..40,400..700&family=DM+Serif+Display:ital@0;1&family=Fira+Code:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&family=Lato:ital,wght@0,400;0,700;1,400&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Lora:ital,wght@0,400..700;1,400..700&family=Merriweather:ital,wght@0,400;0,700;0,900;1,400;1,700&family=Montserrat:ital,wght@0,400..800;1,400..800&family=Noto+Sans:wght@400;500;600;700&family=Noto+Serif:ital,wght@0,400..800;1,400..800&family=Nunito+Sans:opsz,wght@6..12,400..800&family=Open+Sans:wght@400..800&family=Outfit:wght@400..800&family=Playfair+Display:ital,wght@0,400..800;1,400..800&family=Plus+Jakarta+Sans:ital,wght@0,400..800;1,400..800&family=Poppins:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,600;1,700&family=Roboto+Slab:wght@400..800&family=Roboto:wght@400;500;700&family=Source+Code+Pro:wght@400;500;600;700&family=Source+Sans+3:ital,wght@0,400..800;1,400..700&family=Work+Sans:ital,wght@0,400..800;1,400..700&display=swap';

export type StudioBackdropId = 'slate-dusk' | 'daylight-ivory' | 'ocean-slate' | 'graphite-pro';

export const STUDIO_BACKDROP_IDS: StudioBackdropId[] = [
  'slate-dusk',
  'daylight-ivory',
  'ocean-slate',
  'graphite-pro',
];

export const DEFAULT_THEME = {
  colorPack: 'emerald', // emerald, luxury_midnight, crimson, proptech, indigo, monochrome
  primaryColor: '#008F5A',
  secondaryColor: '#006B45',
  navyColor: '#071B2B',
  accentColor: '#059669',
  backgroundColor: '#FFFFFF',
  surfaceColor: '#FFFFFF',
  softBgColor: '#F5F7F6',
  studioBackdrop: 'slate-dusk' as StudioBackdropId,
  textColor: '#14202A',
  borderRadius: '14px',
  // Typography & Font Studio Controls
  fontPreset: 'editorial-serif',
  headingFont: 'Playfair Display',
  bodyFont: 'Inter',
  monoFont: 'JetBrains Mono',
  fontScale: '1', // '0.94' | '1' | '1.06' | '1.12'
  headingWeight: '700', // '600' | '700' | '800'
  headingStyle: 'normal' as 'normal' | 'italic',
  lineHeightPreset: 'balanced' as 'tight' | 'balanced' | 'relaxed' | 'editorial',
  letterSpacingPreset: 'normal' as 'tight' | 'normal' | 'wide' | 'editorial',
  // Individual Content Sizing Controls
  heroWidth: 'split', // 'split' (8-col) or 'full' (12-col)
  heroHeight: '460px', // e.g. 460px (280px to 650px)
  heroTitleSize: '28px', // 20px to 40px
  sideCardHeight: '85px', // 60px to 120px
  sideCardThumbnailWidth: '96px', // 60px to 140px
  insightsCardColumns: '2', // 1, 2, or 3
  insightsCardImageHeight: '180px', // 120px to 260px
  insightsCardPadding: '16px', // 10px to 24px
  marketWidgetHeight: '404px', // 320px to 500px
  categoryOrder: [
    'residential',
    'commercial',
    'international',
    'finance',
    'legal',
    'realty-tech',
    'development',
    'general',
  ],
  categoryColors: {
    residential: '#008F5A',
    commercial: '#0284C7',
    development: '#008F5A',
    finance: '#008F5A',
    legal: '#D97706',
    realtyTech: '#2563EB',
    international: '#0284C7',
    general: '#4B5563',
  },
  sections: {
    ticker: true,
    hero: true,
    latestInsights: true,
    marketIntelligence: true,
    sectorSpotlight: true,
  },
};

export type ThemeConfig = typeof DEFAULT_THEME;

export interface ThemePreset {
  id: string;
  name: string;
  tagline: string;
  badge: string;
  primaryColor: string;
  navyColor: string;
  theme: Partial<typeof DEFAULT_THEME>;
}

export const BUILTIN_PRESETS: ThemePreset[] = [
  {
    id: 'split-editorial-classic',
    name: 'Classic Editorial Split (8-Col)',
    tagline: 'Standard 8-column hero banner with 3 stacked side stories.',
    badge: 'SPLIT 8-COL',
    primaryColor: '#008F5A',
    navyColor: '#071B2B',
    theme: {
      heroWidth: 'split',
      heroHeight: '460px',
      borderRadius: '14px',
    },
  },
  {
    id: 'full-width-showcase',
    name: 'Full-Width Immersive Showcase (12-Col)',
    tagline: '12-column full width banner with side stories reflowed below.',
    badge: '12-COL FULL',
    primaryColor: '#D97706',
    navyColor: '#0B132B',
    theme: {
      heroWidth: 'full',
      heroHeight: '540px',
      borderRadius: '22px',
    },
  },
  {
    id: 'compact-dense-news',
    name: 'High-Density Newsroom Grid',
    tagline: 'Compact 380px banner with tight card padding for rapid scanning.',
    badge: 'COMPACT',
    primaryColor: '#DC2626',
    navyColor: '#111827',
    theme: {
      heroWidth: 'split',
      heroHeight: '380px',
      borderRadius: '8px',
    },
  },
  {
    id: 'minimalist-swiss-broadside',
    name: 'Minimalist Swiss Broadside',
    tagline: 'Sharp rectangular corners with pure monochrome high-contrast styling.',
    badge: 'SHARP BROADSIDE',
    primaryColor: '#18181B',
    navyColor: '#09090B',
    theme: {
      borderRadius: '0px',
      heroWidth: 'full',
      heroHeight: '420px',
    },
  },
];

const HEADING_STACK_MAP = Object.fromEntries(FONT_HEADING_OPTIONS.map((f) => [f.id, f.stack]));
const BODY_STACK_MAP = Object.fromEntries(FONT_BODY_OPTIONS.map((f) => [f.id, f.stack]));
const MONO_STACK_MAP = Object.fromEntries(FONT_MONO_OPTIONS.map((f) => [f.id, f.stack]));

export function getFontStack(
  kind: 'heading' | 'body' | 'mono',
  fontId?: string
): string {
  if (kind === 'heading') {
    return (fontId && HEADING_STACK_MAP[fontId]) || HEADING_STACK_MAP[DEFAULT_THEME.headingFont];
  }
  if (kind === 'mono') {
    return (fontId && MONO_STACK_MAP[fontId]) || MONO_STACK_MAP[DEFAULT_THEME.monoFont];
  }
  return (fontId && BODY_STACK_MAP[fontId]) || BODY_STACK_MAP[DEFAULT_THEME.bodyFont];
}

const HEX_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function sanitizeHex(hex: string | undefined | null, fallback: string): string {
  if (!hex || typeof hex !== 'string') return fallback;
  const trimmed = hex.trim();
  if (!HEX_RE.test(trimmed)) return fallback;
  if (trimmed.length === 4) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return trimmed.toUpperCase();
}

export function hexToRgbTriplet(hex: string): string {
  const clean = sanitizeHex(hex, '#071B2B').slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

export function mixHex(hex: string, targetHex: string, weight: number): string {
  const c1 = sanitizeHex(hex, '#071B2B').slice(1);
  const c2 = sanitizeHex(targetHex, '#000000').slice(1);
  const w = Math.max(0, Math.min(1, weight));
  const r1 = parseInt(c1.slice(0, 2), 16);
  const g1 = parseInt(c1.slice(2, 4), 16);
  const b1 = parseInt(c1.slice(4, 6), 16);
  const r2 = parseInt(c2.slice(0, 2), 16);
  const g2 = parseInt(c2.slice(2, 4), 16);
  const b2 = parseInt(c2.slice(4, 6), 16);
  const r = Math.round(r1 + (r2 - r1) * w);
  const g = Math.round(g1 + (g2 - g1) * w);
  const b = Math.round(b1 + (b2 - b1) * w);
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function normalizeTheme(raw?: Partial<ThemeConfig> | null): ThemeConfig {
  const input = raw || {};
  const validHeading =
    input.headingFont && HEADING_STACK_MAP[input.headingFont]
      ? input.headingFont
      : DEFAULT_THEME.headingFont;
  const validBody =
    input.bodyFont && BODY_STACK_MAP[input.bodyFont]
      ? input.bodyFont
      : DEFAULT_THEME.bodyFont;
  const validMono =
    input.monoFont && MONO_STACK_MAP[input.monoFont]
      ? input.monoFont
      : DEFAULT_THEME.monoFont;
  const validScale = FONT_SCALE_OPTIONS.some((o) => o.scale === String(input.fontScale))
    ? String(input.fontScale)
    : DEFAULT_THEME.fontScale;
  const validWeight = HEADING_WEIGHT_OPTIONS.some((o) => o.value === String(input.headingWeight))
    ? String(input.headingWeight)
    : DEFAULT_THEME.headingWeight;
  const validStyle: 'normal' | 'italic' =
    input.headingStyle === 'italic' ? 'italic' : 'normal';
  const validLineHeight = LINE_HEIGHT_OPTIONS.some((o) => o.id === input.lineHeightPreset)
    ? (input.lineHeightPreset as ThemeConfig['lineHeightPreset'])
    : DEFAULT_THEME.lineHeightPreset;
  const validLetterSpacing = LETTER_SPACING_OPTIONS.some((o) => o.id === input.letterSpacingPreset)
    ? (input.letterSpacingPreset as ThemeConfig['letterSpacingPreset'])
    : DEFAULT_THEME.letterSpacingPreset;
  const validBackdrop: StudioBackdropId = STUDIO_BACKDROP_IDS.includes(
    input.studioBackdrop as StudioBackdropId
  )
    ? (input.studioBackdrop as StudioBackdropId)
    : DEFAULT_THEME.studioBackdrop;

  return {
    ...DEFAULT_THEME,
    ...input,
    primaryColor: sanitizeHex(input.primaryColor, DEFAULT_THEME.primaryColor),
    secondaryColor: sanitizeHex(input.secondaryColor, DEFAULT_THEME.secondaryColor),
    navyColor: sanitizeHex(input.navyColor, DEFAULT_THEME.navyColor),
    accentColor: sanitizeHex(input.accentColor, DEFAULT_THEME.accentColor),
    backgroundColor: sanitizeHex(input.backgroundColor, DEFAULT_THEME.backgroundColor),
    surfaceColor: sanitizeHex(input.surfaceColor, DEFAULT_THEME.surfaceColor),
    softBgColor: sanitizeHex(input.softBgColor, DEFAULT_THEME.softBgColor),
    studioBackdrop: validBackdrop,
    headingFont: validHeading,
    bodyFont: validBody,
    monoFont: validMono,
    fontScale: validScale,
    headingWeight: validWeight,
    headingStyle: validStyle,
    lineHeightPreset: validLineHeight,
    letterSpacingPreset: validLetterSpacing,
    categoryColors: {
      ...DEFAULT_THEME.categoryColors,
      ...(input.categoryColors || {}),
    },
    sections: {
      ...DEFAULT_THEME.sections,
      ...(input.sections || {}),
    },
  };
}

export function resolveSurfaceThemeVars(raw?: Partial<ThemeConfig> | null): Record<string, string> {
  const t = normalizeTheme(raw);
  const navyDeep = mixHex(t.navyColor, '#000000', 0.28);
  const secondaryNavy = mixHex(t.navyColor, '#FFFFFF', 0.1);
  const navyBorder = mixHex(t.navyColor, '#FFFFFF', 0.16);
  const surfaceTint = mixHex(t.surfaceColor, t.backgroundColor, 0.25);

  return {
    '--emerald-brand': t.primaryColor,
    '--emerald-hover': t.secondaryColor,
    '--deep-green': t.secondaryColor,
    '--primary-navy': t.navyColor,
    '--secondary-navy': secondaryNavy,
    '--navy-deep': navyDeep,
    '--navy-border': navyBorder,
    '--primary-navy-rgb': hexToRgbTriplet(t.navyColor),
    '--secondary-navy-rgb': hexToRgbTriplet(secondaryNavy),
    '--navy-deep-rgb': hexToRgbTriplet(navyDeep),
    '--navy-border-rgb': hexToRgbTriplet(navyBorder),
    '--accent-color': t.accentColor,
    '--bg-page': t.backgroundColor,
    '--surface-color': t.surfaceColor,
    '--soft-background': t.softBgColor,
    '--surface-tint': surfaceTint,
  };
}

export function resolveTypographyCSSVars(raw?: Partial<ThemeConfig> | null): Record<string, string> {
  const t = normalizeTheme(raw);
  const headingStack = getFontStack('heading', t.headingFont);
  const bodyStack = getFontStack('body', t.bodyFont);
  const monoStack = getFontStack('mono', t.monoFont);
  const lh =
    LINE_HEIGHT_OPTIONS.find((o) => o.id === t.lineHeightPreset) || LINE_HEIGHT_OPTIONS[1];
  const ls =
    LETTER_SPACING_OPTIONS.find((o) => o.id === t.letterSpacingPreset) || LETTER_SPACING_OPTIONS[1];

  return {
    '--nj-font-heading': headingStack,
    '--nj-font-body': bodyStack,
    '--nj-font-mono': monoStack,
    '--font-playfair': headingStack,
    '--font-inter': bodyStack,
    '--font-mono': monoStack,
    '--nj-font-scale': t.fontScale,
    '--nj-heading-weight': t.headingWeight,
    '--nj-heading-style': t.headingStyle,
    '--nj-heading-line-height': lh.heading,
    '--nj-body-line-height': lh.body,
    '--nj-heading-letter-spacing': ls.heading,
    '--nj-body-letter-spacing': ls.body,
  };
}

export function getCategoryColor(categoryNameOrSlug: string, categoryColors?: Record<string, string>): string {
  if (!categoryNameOrSlug) return '#008F5A';
  const clean = categoryNameOrSlug.toLowerCase().replace(/[^a-z]/g, '');
  const colors = categoryColors || DEFAULT_THEME.categoryColors;
  const match = Object.keys(colors).find((k) => k.toLowerCase() === clean);
  return (colors as any)[match || 'general'] || (colors as any).residential || '#008F5A';
}

export function getCategoryBadgeStyle(categoryNameOrSlug: string, categoryColors?: Record<string, string>) {
  const color = getCategoryColor(categoryNameOrSlug, categoryColors);
  return {
    color,
    backgroundColor: `${color}18`,
    borderColor: `${color}40`,
  };
}
