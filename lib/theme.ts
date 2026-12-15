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

export interface WebsitePageEntry {
  path: string;
  label: string;
  group: 'Core' | 'Markets' | 'Editorial' | 'Company';
  description: string;
  canHide: boolean;
}

export const WEBSITE_PAGES_CATALOG: WebsitePageEntry[] = [
  { path: '/', label: 'Homepage', group: 'Core', description: 'Main newsroom landing page', canHide: false },
  { path: '/articles', label: 'Locations & News Directory', group: 'Core', description: 'Hides the "Locations" button & /articles directory', canHide: true },
  { path: '/search', label: 'Search News', group: 'Core', description: 'Hides the Header search icon & /search page', canHide: true },
  { path: '/trending', label: 'Trending Stories', group: 'Editorial', description: 'Hides "Trending" link & /trending page', canHide: true },
  { path: '/market-intelligence', label: 'Market Intelligence & Charts', group: 'Markets', description: 'Hides "Market Intelligence" buttons & page', canHide: true },
  { path: '/realty-stocks', label: 'Realty Stocks & Ticker', group: 'Markets', description: 'Hides "Realty Stocks" buttons & ticker link', canHide: true },
  { path: '/category/residential', label: 'Residential Real Estate', group: 'Editorial', description: 'Hides Residential category feed & links', canHide: true },
  { path: '/category/commercial', label: 'Commercial Real Estate', group: 'Editorial', description: 'Hides Commercial category feed & links', canHide: true },
  { path: '/category/finance', label: 'Real Estate Finance', group: 'Markets', description: 'Hides Finance category feed & links', canHide: true },
  { path: '/category/legal', label: 'Legal & RERA Updates', group: 'Editorial', description: 'Hides Legal & RERA category feed & links', canHide: true },
  { path: '/category/realty-tech', label: 'Realty Tech & PropTech', group: 'Editorial', description: 'Hides Realty Tech category feed & links', canHide: true },
  { path: '/category/development', label: 'Urban Development & Infra', group: 'Editorial', description: 'Hides Development category feed & links', canHide: true },
  { path: '/category/international', label: 'Global & Overseas Markets', group: 'Markets', description: 'Hides International category feed & links', canHide: true },
  { path: '/about', label: 'About Us', group: 'Company', description: 'Hides "About Us" footer link & page', canHide: true },
  { path: '/contact', label: 'Contact Us', group: 'Company', description: 'Hides "Contact Us" footer link & page', canHide: true },
  { path: '/editorial-policy', label: 'Editorial Policy', group: 'Company', description: 'Hides "Editorial Policy" footer link & page', canHide: true },
  { path: '/privacy-policy', label: 'Privacy Policy', group: 'Company', description: 'Hides "Privacy Policy" footer link & page', canHide: true },
  { path: '/terms', label: 'Terms of Use', group: 'Company', description: 'Hides "Terms of Use" footer link & page', canHide: true },
];

export interface CustomUiBlock {
  id: string;
  pagePath: string; // e.g. '/', '/about', or '*' for all pages
  position: 'top' | 'bottom';
  placementTarget?: string; // e.g. 'top' | 'bottom' | 'before:<sectionKey>' | 'after:<sectionKey>'
  placementMode?: 'slot' | 'free';
  xPct?: number;
  yPx?: number;
  widthPx?: number;
  heightPx?: number;
  type: 'banner' | 'callout' | 'stats' | 'divider' | 'image-card' | 'image-banner' | 'news-feed' | 'ad-slot';
  visible: boolean;
  title: string;
  subtitle?: string;
  badge?: string;
  buttonText?: string;
  buttonHref?: string;
  imageUrl?: string;
  adMediaType?: 'auto' | 'image' | 'video';
  imagePosition?: 'left' | 'right' | 'top' | 'background';
  imageFit?: 'cover' | 'contain';
  imageHeight?: string;
  feedCategory?: string;
  feedSource?: string;
  feedCount?: number;
  feedColumns?: '2' | '3' | '4';
  bgColor?: string;
  textColor?: string;
  borderRadius?: string;
  paddingY?: string;
  minHeight?: string;
  maxWidth?: string;
  align?: 'left' | 'center';
  stats?: Array<{ label: string; value: string }>;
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

export interface AdSlotConfig {
  enabled: boolean;
  mediaType: 'auto' | 'image' | 'video';
  mediaUrl: string;
  clickUrl: string;
  title: string;
  sponsorLabel: string;
  heightPx: number;
  widthPx: number;
  objectFit: 'cover' | 'contain';
  bgColor: string;
  placementMode?: 'slot' | 'free';
  xPct?: number;
  yPx?: number;
}

export interface ArticleAdsConfig {
  top: AdSlotConfig;
  left: AdSlotConfig;
  right: AdSlotConfig;
}

export interface PageCustomization {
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
  maxWidth?: string;
  borderRadius?: string;
}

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
  studioBackdrop: 'daylight-ivory' as StudioBackdropId,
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
  insightsWidthPct: 58, // 35 to 100 (% width on desktop)
  categoryWidthPct: 100, // 45 to 100 (% width)
  sectorWidthPct: 100, // 45 to 100 (% width)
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
  // Advanced Figma-style design tokens, page visibility, per-page overrides & no-code UI blocks
  cardShadow: 'soft' as 'none' | 'soft' | 'medium' | 'elevated',
  sectionSpacing: 'balanced' as 'compact' | 'balanced' | 'airy',
  containerMaxWidth: '1440px' as '1280px' | '1440px' | '1600px',
  hiddenPages: [] as string[],
  pageOverrides: {} as Record<string, PageCustomization>,
  sectionOverrides: {} as Record<string, SectionCustomization>,
  elementOverrides: {} as Record<string, ElementCustomization>,
  customBlocks: [] as CustomUiBlock[],
  articleAds: {
    top: {
      enabled: false,
      mediaType: 'auto' as 'auto' | 'image' | 'video',
      mediaUrl: '',
      clickUrl: '',
      title: 'Top Leaderboard Ad',
      sponsorLabel: '',
      heightPx: 140,
      widthPx: 0,
      objectFit: 'cover' as 'cover' | 'contain',
      bgColor: '#F8FAFC',
      placementMode: 'slot' as 'slot' | 'free',
    },
    left: {
      enabled: false,
      mediaType: 'auto' as 'auto' | 'image' | 'video',
      mediaUrl: '',
      clickUrl: '',
      title: 'Left Sidebar Ad',
      sponsorLabel: '',
      heightPx: 460,
      widthPx: 240,
      objectFit: 'contain' as 'cover' | 'contain',
      bgColor: '#F8FAFC',
      placementMode: 'slot' as 'slot' | 'free',
    },
    right: {
      enabled: false,
      mediaType: 'auto' as 'auto' | 'image' | 'video',
      mediaUrl: '',
      clickUrl: '',
      title: 'Right Sidebar Ad',
      sponsorLabel: '',
      heightPx: 460,
      widthPx: 240,
      objectFit: 'contain' as 'cover' | 'contain',
      bgColor: '#F8FAFC',
      placementMode: 'slot' as 'slot' | 'free',
    },
  } as ArticleAdsConfig,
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
  const validShadow = (['none', 'soft', 'medium', 'elevated'] as const).includes(
    input.cardShadow as any
  )
    ? (input.cardShadow as ThemeConfig['cardShadow'])
    : DEFAULT_THEME.cardShadow;
  const validSpacing = (['compact', 'balanced', 'airy'] as const).includes(
    input.sectionSpacing as any
  )
    ? (input.sectionSpacing as ThemeConfig['sectionSpacing'])
    : DEFAULT_THEME.sectionSpacing;
  const validMaxWidth = (['1280px', '1440px', '1600px'] as const).includes(
    input.containerMaxWidth as any
  )
    ? (input.containerMaxWidth as ThemeConfig['containerMaxWidth'])
    : DEFAULT_THEME.containerMaxWidth;
  const safeHiddenPages = Array.isArray(input.hiddenPages)
    ? Array.from(
        new Set(
          input.hiddenPages.filter(
            (p): p is string => typeof p === 'string' && p.startsWith('/') && p !== '/'
          )
        )
      )
    : [];
  const safeCustomBlocks: CustomUiBlock[] = Array.isArray(input.customBlocks)
    ? input.customBlocks.filter((b): b is CustomUiBlock => Boolean(b && typeof b.id === 'string' && typeof b.title === 'string'))
    : [];
  const safePageOverrides: Record<string, PageCustomization> =
    input.pageOverrides && typeof input.pageOverrides === 'object' ? input.pageOverrides : {};
  const safeSectionOverrides: Record<string, SectionCustomization> =
    input.sectionOverrides && typeof input.sectionOverrides === 'object' ? input.sectionOverrides : {};
  const safeElementOverrides: Record<string, ElementCustomization> =
    input.elementOverrides && typeof input.elementOverrides === 'object' ? input.elementOverrides : {};

  const normalizeAdSlot = (rawSlot: any, fallback: AdSlotConfig): AdSlotConfig => {
    const s = rawSlot && typeof rawSlot === 'object' ? rawSlot : {};
    const validType = (['auto', 'image', 'video'] as const).includes(s.mediaType)
      ? (s.mediaType as 'auto' | 'image' | 'video')
      : fallback.mediaType;
    const rawH = Number(s.heightPx);
    const heightPx = Number.isFinite(rawH) ? Math.min(800, Math.max(60, Math.round(rawH))) : fallback.heightPx;
    const rawW = Number(s.widthPx);
    const widthPx =
      Number.isFinite(rawW) && rawW > 0
        ? Math.min(1400, Math.max(120, Math.round(rawW)))
        : rawW === 0
        ? 0
        : fallback.widthPx;
    const objectFit: 'cover' | 'contain' = s.objectFit === 'cover' ? 'cover' : 'contain';
    const placementMode: 'slot' | 'free' = s.placementMode === 'free' ? 'free' : 'slot';
    const xPct = typeof s.xPct === 'number' && Number.isFinite(s.xPct) ? Math.max(0, Math.min(92, s.xPct)) : undefined;
    const yPx = typeof s.yPx === 'number' && Number.isFinite(s.yPx) ? Math.max(0, Math.round(s.yPx)) : undefined;
    return {
      enabled: typeof s.enabled === 'boolean' ? s.enabled : fallback.enabled,
      mediaType: validType,
      mediaUrl: typeof s.mediaUrl === 'string' ? s.mediaUrl.trim().slice(0, 2048) : fallback.mediaUrl,
      clickUrl: typeof s.clickUrl === 'string' ? s.clickUrl.trim().slice(0, 2048) : fallback.clickUrl,
      title: typeof s.title === 'string' && s.title.trim() ? s.title.trim().slice(0, 120) : fallback.title,
      sponsorLabel:
        typeof s.sponsorLabel === 'string' ? s.sponsorLabel.trim().slice(0, 40) : fallback.sponsorLabel,
      heightPx,
      widthPx,
      objectFit,
      bgColor: sanitizeHex(s.bgColor, fallback.bgColor),
      placementMode,
      ...(xPct !== undefined ? { xPct } : {}),
      ...(yPx !== undefined ? { yPx } : {}),
    };
  };

  const safeArticleAds: ArticleAdsConfig = {
    top: normalizeAdSlot(input.articleAds?.top, DEFAULT_THEME.articleAds.top),
    left: normalizeAdSlot(input.articleAds?.left, DEFAULT_THEME.articleAds.left),
    right: normalizeAdSlot(input.articleAds?.right, DEFAULT_THEME.articleAds.right),
  };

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
    cardShadow: validShadow,
    sectionSpacing: validSpacing,
    containerMaxWidth: validMaxWidth,
    hiddenPages: safeHiddenPages,
    customBlocks: safeCustomBlocks,
    pageOverrides: safePageOverrides,
    sectionOverrides: safeSectionOverrides,
    elementOverrides: safeElementOverrides,
    articleAds: safeArticleAds,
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
  const shadowMap: Record<ThemeConfig['cardShadow'], string> = {
    none: 'none',
    soft: '0 1px 3px rgba(15, 23, 42, 0.06)',
    medium: '0 8px 24px -4px rgba(15, 23, 42, 0.1)',
    elevated: '0 18px 38px -8px rgba(15, 23, 42, 0.16)',
  };
  const spacingMap: Record<ThemeConfig['sectionSpacing'], string> = {
    compact: '1.5rem',
    balanced: '2.5rem',
    airy: '3.75rem',
  };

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
    '--nj-card-shadow': shadowMap[t.cardShadow] || shadowMap.soft,
    '--nj-section-gap': spacingMap[t.sectionSpacing] || spacingMap.balanced,
    '--nj-container-max-width': t.containerMaxWidth || '1440px',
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
