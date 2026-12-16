import type { Metadata, Viewport } from 'next';
import './globals.css';
import ThemeProvider from '@/components/common/ThemeProvider';
import prisma from '@/lib/db';
import { getSiteUrl } from '@/lib/seo/site-url';
import {
  DEFAULT_THEME,
  FONT_BODY_OPTIONS,
  FONT_HEADING_OPTIONS,
  FONT_MONO_OPTIONS,
  GOOGLE_FONTS_STYLESHEET_URL,
  LETTER_SPACING_OPTIONS,
  LINE_HEIGHT_OPTIONS,
  normalizeTheme,
  resolveSurfaceThemeVars,
  resolveTypographyCSSVars,
} from '@/lib/theme';

export const viewport: Viewport = {
  themeColor: '#071B2B',
  width: 'device-width',
  initialScale: 1,
};

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: 'Nesture Journal | Real Estate News, Insights, Research & Market Intelligence',
  description:
    'In-depth real estate news, market trends, policy updates and expert insights across 36 Indian States/UTs, 802 districts, and 243 countries.',
  keywords: [
    'Real Estate News',
    'India Real Estate',
    'Commercial Real Estate',
    'Residential Housing',
    'REITs',
    'PropTech',
    'RERA Compliance',
    'Urban Infrastructure',
    'Market Intelligence',
  ],
  authors: [{ name: 'Nesture Journal Editorial Board' }],
  metadataBase: new URL(siteUrl),
  alternates: {
    canonical: '/',
    types: {
      'application/rss+xml': `${siteUrl}/feed.xml`,
    },
  },
  openGraph: {
    title: 'Nesture Journal | Real Estate News & Market Intelligence',
    description:
      'In-depth real estate news, market trends, policy updates and expert insights from India and around the world.',
    url: siteUrl,
    siteName: 'Nesture Journal',
    locale: 'en_IN',
    type: 'website',
    images: [{ url: `${siteUrl}/images/logo.png`, width: 512, height: 512, alt: 'Nesture Journal' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nesture Journal | Real Estate Intelligence',
    description: 'In-depth real estate news, infrastructure tracking, and market analysis.',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let initialTheme = DEFAULT_THEME;
  try {
    const settings = await prisma.siteSettings.findUnique({
      where: { id: 'default' },
      select: { themeConfig: true },
    });
    if (settings?.themeConfig) {
      initialTheme = normalizeTheme(JSON.parse(settings.themeConfig));
    }
  } catch {}

  const typographyVars = resolveTypographyCSSVars(initialTheme);
  const surfaceVars = resolveSurfaceThemeVars(initialTheme);
  const allRootCssLines = Object.entries({ ...surfaceVars, ...typographyVars })
    .map(([k, v]) => `${k}: ${v};`)
    .join('\n                ');

  const clientFontLookup = {
    h: Object.fromEntries(FONT_HEADING_OPTIONS.map((f) => [f.id, f.stack])),
    b: Object.fromEntries(FONT_BODY_OPTIONS.map((f) => [f.id, f.stack])),
    m: Object.fromEntries(FONT_MONO_OPTIONS.map((f) => [f.id, f.stack])),
    lh: Object.fromEntries(LINE_HEIGHT_OPTIONS.map((l) => [l.id, [l.heading, l.body]])),
    ls: Object.fromEntries(LETTER_SPACING_OPTIONS.map((l) => [l.id, [l.heading, l.body]])),
  };

  const jsonLdOrg = {
    '@context': 'https://schema.org',
    '@type': 'NewsMediaOrganization',
    name: 'Nesture Journal',
    url: siteUrl,
    logo: {
      '@type': 'ImageObject',
      url: `${siteUrl}/images/logo.png`,
    },
    description:
      'Pan-India & Global Real Estate News, Infrastructure Tracking, Research & Market Intelligence Platform.',
    areaServed: [
      { '@type': 'Country', name: 'India' },
      { '@type': 'Place', name: 'Global' },
    ],
  };

  const jsonLdWebSite = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Nesture Journal',
    url: siteUrl,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${siteUrl}/search?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link id="nj-google-fonts" rel="stylesheet" href={GOOGLE_FONTS_STYLESHEET_URL} />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              :root {
                --card-radius: ${initialTheme.borderRadius || '14px'};
                --hero-height: ${initialTheme.heroHeight || '460px'};
                --side-card-height: ${initialTheme.sideCardHeight || '85px'};
                --insights-img-height: ${initialTheme.insightsCardImageHeight || '180px'};
                --market-widget-height: ${initialTheme.marketWidgetHeight || '404px'};
                ${allRootCssLines}
                ${Object.entries(initialTheme.categoryColors || {})
                  .map(([c, val]) => `--cat-${c.toLowerCase()}: ${val};`)
                  .join('\n                ')}
              }
              body[data-route-scope="storefront"] {
                background-color: var(--bg-page, #FFFFFF);
              }
            `,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var isAdmin = window.location.pathname.indexOf('/admin') === 0;
                  var scope = isAdmin ? 'admin' : 'storefront';
                  var r = document.documentElement;
                  r.dataset.routeScope = scope;
                  var hexNorm = function(h) {
                    if (!h || typeof h !== 'string') return null;
                    h = h.trim();
                    if (!/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(h)) return null;
                    if (h.length === 4) return '#' + h[1]+h[1]+h[2]+h[2]+h[3]+h[3];
                    return h.toUpperCase();
                  };
                  var hexMix = function(h1, h2, w) {
                    var a = hexNorm(h1), b = hexNorm(h2);
                    if (!a || !b) return null;
                    var p = function(s, i) { return parseInt(s.slice(i, i+2), 16); };
                    var m = function(x, y) { return Math.round(x + (y - x) * w); };
                    var r1 = p(a,1), g1 = p(a,3), b1 = p(a,5);
                    var r2 = p(b,1), g2 = p(b,3), b2 = p(b,5);
                    var hx = function(n) { return n.toString(16).padStart(2, '0'); };
                    return '#' + hx(m(r1,r2)) + hx(m(g1,g2)) + hx(m(b1,b2));
                  };
                  var hexRgb = function(h) {
                    var a = hexNorm(h);
                    if (!a) return null;
                    return parseInt(a.slice(1,3),16) + ' ' + parseInt(a.slice(3,5),16) + ' ' + parseInt(a.slice(5,7),16);
                  };
                  var raw = localStorage.getItem('nesture_theme');
                  if (raw) {
                    var t = JSON.parse(raw);
                    var f = ${JSON.stringify(clientFontLookup)};
                    if (t.primaryColor) r.style.setProperty('--emerald-brand', t.primaryColor);
                    if (t.secondaryColor) {
                      r.style.setProperty('--emerald-hover', t.secondaryColor);
                      r.style.setProperty('--deep-green', t.secondaryColor);
                    }
                    if (t.accentColor) r.style.setProperty('--accent-color', t.accentColor);
                    if (t.navyColor) {
                      var nBase = hexNorm(t.navyColor) || t.navyColor;
                      var nSec = hexMix(nBase, '#FFFFFF', 0.1) || nBase;
                      var nDeep = hexMix(nBase, '#000000', 0.28) || nBase;
                      var nBorder = hexMix(nBase, '#FFFFFF', 0.16) || nBase;
                      r.style.setProperty('--primary-navy', nBase);
                      r.style.setProperty('--secondary-navy', nSec);
                      r.style.setProperty('--navy-deep', nDeep);
                      r.style.setProperty('--navy-border', nBorder);
                      if (hexRgb(nBase)) r.style.setProperty('--primary-navy-rgb', hexRgb(nBase));
                      if (hexRgb(nSec)) r.style.setProperty('--secondary-navy-rgb', hexRgb(nSec));
                      if (hexRgb(nDeep)) r.style.setProperty('--navy-deep-rgb', hexRgb(nDeep));
                      if (hexRgb(nBorder)) r.style.setProperty('--navy-border-rgb', hexRgb(nBorder));
                    }
                    if (t.borderRadius) r.style.setProperty('--card-radius', t.borderRadius);
                    if (t.heroHeight) r.style.setProperty('--hero-height', t.heroHeight);
                    if (t.backgroundColor) r.style.setProperty('--bg-page', t.backgroundColor);
                    if (t.surfaceColor) r.style.setProperty('--surface-color', t.surfaceColor);
                    if (t.softBgColor) r.style.setProperty('--soft-background', t.softBgColor);
                    if (t.headingFont && f.h[t.headingFont]) {
                      r.style.setProperty('--nj-font-heading', f.h[t.headingFont]);
                      r.style.setProperty('--font-playfair', f.h[t.headingFont]);
                    }
                    if (t.bodyFont && f.b[t.bodyFont]) {
                      r.style.setProperty('--nj-font-body', f.b[t.bodyFont]);
                      r.style.setProperty('--font-inter', f.b[t.bodyFont]);
                    }
                    if (t.monoFont && f.m[t.monoFont]) {
                      r.style.setProperty('--nj-font-mono', f.m[t.monoFont]);
                      r.style.setProperty('--font-mono', f.m[t.monoFont]);
                    }
                    if (t.fontScale) r.style.setProperty('--nj-font-scale', String(t.fontScale));
                    if (t.headingWeight) r.style.setProperty('--nj-heading-weight', String(t.headingWeight));
                    if (t.headingStyle) r.style.setProperty('--nj-heading-style', t.headingStyle);
                    if (t.lineHeightPreset && f.lh[t.lineHeightPreset]) {
                      r.style.setProperty('--nj-heading-line-height', f.lh[t.lineHeightPreset][0]);
                      r.style.setProperty('--nj-body-line-height', f.lh[t.lineHeightPreset][1]);
                    }
                    if (t.letterSpacingPreset && f.ls[t.letterSpacingPreset]) {
                      r.style.setProperty('--nj-heading-letter-spacing', f.ls[t.letterSpacingPreset][0]);
                      r.style.setProperty('--nj-body-letter-spacing', f.ls[t.letterSpacingPreset][1]);
                    }
                  }
                } catch(e) {}
              })();
            `,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdOrg) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdWebSite) }}
        />
      </head>
      <body
        className="min-h-screen flex flex-col text-editorialText-primary font-sans"
        style={{ backgroundColor: 'var(--bg-page, #FFFFFF)' }}
      >
        <ThemeProvider initialTheme={initialTheme}>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
