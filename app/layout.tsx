import type { Metadata, Viewport } from 'next';
import './globals.css';
import ThemeProvider from '@/components/common/ThemeProvider';
import prisma from '@/lib/db';
import { getSiteUrl } from '@/lib/seo/site-url';
import {
  DEFAULT_THEME,
  GOOGLE_FONTS_STYLESHEET_URL,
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
