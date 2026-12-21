import ReaderTools from '@/components/articles/ReaderTools';
import React from 'react';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import RealtyStocksTicker from '@/components/home/RealtyStocksTicker';
import prisma from '@/lib/db';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Clock,
  Calendar,
  Share2,
  Bookmark,
  ArrowLeft,
  ArrowRight,
  User,
  Tag,
  Globe,
  ExternalLink,
  MapPin,
} from 'lucide-react';
import type { Metadata } from 'next';
import { getSiteUrl } from '@/lib/seo/site-url';
import { sanitizeEditorialHtml, sanitizeSafeHrefOrSrc } from '@/lib/security/sanitize';
import ArticleAdSlot, { ArticleSideAdAside } from '@/components/article/ArticleAdSlot';

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const article = await prisma.article.findUnique({
    where: { slug: (await params).slug, status: 'PUBLISHED', isDeleted: false, OR:[{publicationDate:null},{publicationDate:{lte:new Date()}}] },
    include: { category: true, author: true, tags: { include: { tag: true } } },
  });

  if (!article) {
    return { title: 'Story Not Found | Nesture Journal', robots: { index: false, follow: false } };
  }

  const siteUrl = getSiteUrl();
  const canonicalUrl = article.canonicalUrl || `${siteUrl}/articles/${article.slug}`;
  const isIndexable = article.status === 'PUBLISHED' && !article.isDeleted;
  const tagNames = article.tags.map((t) => t.tag.name);
  const geoParts = [article.districtName, article.stateName, article.countryCode].filter(Boolean);
  const keywords = Array.from(
    new Set([
      article.category?.name,
      article.districtName,
      article.stateName,
      article.countryCode === 'IN' ? 'India Real Estate' : article.countryCode,
      ...tagNames,
    ].filter(Boolean) as string[])
  );

  return {
    title: article.seoTitle || `${article.title} | Nesture Journal`,
    description: article.seoDescription || article.shortDescription,
    keywords,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: {
      index: isIndexable,
      follow: true,
      googleBot: {
        index: isIndexable,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    openGraph: {
      title: article.seoTitle || article.title,
      description: article.seoDescription || article.shortDescription,
      url: canonicalUrl,
      siteName: 'Nesture Journal',
      locale: 'en_IN',
      type: 'article',
      publishedTime: article.publicationDate?.toISOString(),
      modifiedTime: article.updatedDate?.toISOString(),
      section: article.category?.name,
      tags: tagNames,
      authors: [article.author.name],
      images: article.featuredImage
        ? [{ url: article.featuredImage, alt: article.imageAlt || article.title }]
        : [],
    },
    twitter: {
      card: 'summary_large_image',
      title: article.seoTitle || article.title,
      description: article.seoDescription || article.shortDescription,
      images: article.featuredImage ? [article.featuredImage] : [],
    },
    ...(geoParts.length > 0
      ? {
          other: {
            ...(article.countryCode ? { 'geo.region': article.countryCode } : {}),
            ...(geoParts.length > 0 ? { 'geo.placename': geoParts.join(', ') } : {}),
          },
        }
      : {}),
  };
}

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function ArticleDetailPage({ params }: ArticlePageProps) {
  const article = await prisma.article.findUnique({
    where: { slug: (await params).slug, status: 'PUBLISHED', isDeleted: false, OR:[{publicationDate:null},{publicationDate:{lte:new Date()}}] },
    include: {
      category: true,
      subcategory: true,
      author: true,
      tags: { include: { tag: true } },
    },
  });

  if (!article) {
    notFound();
  }

  // Increment view count asynchronously
  prisma.article.update({
    where: { id: article.id },
    data: { viewCount: { increment: 1 } },
  }).catch(() => {});

  // Fetch related articles from same category
  const relatedArticles = await prisma.article.findMany({
    where: {
      OR:[{categoryId:article.categoryId},...(article.districtName?[{districtName:article.districtName}]:[])],
      id: { not: article.id },
      status: 'PUBLISHED', isDeleted: false,
    },
    take: 15,
    orderBy: { publicationDate: 'desc' },
  });

  const siteUrl = getSiteUrl();
  const rank=(other:typeof relatedArticles[number])=>
    Number(other.originalLanguage===article.originalLanguage)*4+
    Number(!!article.districtName && other.districtName===article.districtName)*2+
    Number(other.categoryId===article.categoryId);
  relatedArticles.sort((a,b)=>rank(b)-rank(a)).splice(3);
  const articleUrl = `${siteUrl}/articles/${article.slug}`;
  const locationObj =
    article.countryCode || article.stateName || article.districtName
      ? {
          '@type': 'Place',
          name: [article.districtName, article.stateName, article.countryCode].filter(Boolean).join(', '),
          address: {
            '@type': 'PostalAddress',
            ...(article.districtName ? { addressLocality: article.districtName } : {}),
            ...(article.stateName ? { addressRegion: article.stateName } : {}),
            ...(article.countryCode ? { addressCountry: article.countryCode } : {}),
          },
        }
      : undefined;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      headline: article.seoTitle || article.title,
      description: article.seoDescription || article.shortDescription,
      image: article.featuredImage ? [article.featuredImage] : [],
      inLanguage: article.originalLanguage,
      datePublished: article.publicationDate?.toISOString(),
      dateModified: article.updatedDate.toISOString(),
      articleSection: article.category.name,
      keywords: article.tags.map((t) => t.tag.name).join(', '),
      ...(locationObj ? { contentLocation: locationObj, spatialCoverage: locationObj } : {}),
      author: [
        {
          '@type': 'Person',
          name: article.author.name,
        },
      ],
      publisher: {
        '@type': 'NewsMediaOrganization',
        name: 'Nesture Journal',
        url: siteUrl,
        logo: {
          '@type': 'ImageObject',
          url: `${siteUrl}/images/logo.png`,
        },
      },
      mainEntityOfPage: articleUrl,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
        {
          '@type': 'ListItem',
          position: 2,
          name: article.category.name,
          item: `${siteUrl}/category/${article.category.slug}`,
        },
        { '@type': 'ListItem', position: 3, name: article.title, item: articleUrl },
      ],
    },
  ];

  const safeJsonLd = JSON.stringify(jsonLd).replace(/</g, '\\u003c');
  const safeHtmlContent = article.content.includes('<') ? sanitizeEditorialHtml(article.content) : '';
  const safeFeaturedImage = article.featuredImage ? sanitizeSafeHrefOrSrc(article.featuredImage) : null;
  const safeSourceUrl = article.sourceUrl ? sanitizeSafeHrefOrSrc(article.sourceUrl) : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd }}
      />

      <Header />
      <RealtyStocksTicker />

      <main className="relative flex-1 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 w-full overflow-x-clip">
        {/* Top Leaderboard Ad Slot */}
        <React.Suspense fallback={null}>
          <div className="mb-6">
            <ArticleAdSlot slotKey="top" />
          </div>
        </React.Suspense>

        <div className="flex flex-col lg:flex-row justify-center items-start gap-6 lg:gap-8">
          {/* Left Side Ad Slot (Desktop Sticky, Dynamic Mouse Width) */}
          <React.Suspense fallback={null}>
            <ArticleSideAdAside slotKey="left">
              <ArticleAdSlot slotKey="left" />
            </ArticleSideAdAside>
          </React.Suspense>

          <div className="w-full max-w-[960px] mx-auto min-w-0 flex-1">
            {/* Breadcrumb */}
            <nav className="flex items-center space-x-2 text-xs text-gray-500 mb-6">
          <Link href="/" className="hover:text-emerald-brand">
            Home
          </Link>
          <span>/</span>
          <Link href={`/category/${article.category.slug}`} className="hover:text-emerald-brand">
            {article.category.name}
          </Link>
          <span>/</span>
          <span className="text-gray-400 truncate max-w-[280px]">{article.title}</span>
        </nav>

        {/* Article Header */}
        <header className="space-y-4 mb-8">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/category/${article.category.slug}`}
              className="px-3 py-1 bg-emerald-50 text-emerald-deep border border-emerald-200/80 rounded-full text-xs font-semibold tracking-wide"
            >
              {article.category.name}
            </Link>
            {article.subcategory && (
              <span className="text-xs text-gray-400 font-medium">
                &gt; {article.subcategory.name}
              </span>
            )}
            {(article.countryCode || article.stateName || article.districtName) && (
              <div className="inline-flex items-center flex-wrap gap-1 px-2.5 py-1 rounded-full bg-softBg border border-editorialBorder text-[11px] font-medium text-gray-600">
                <MapPin size={11} className="text-emerald-brand" />
                {article.countryCode && (
                  <Link href={`/articles?country=${article.countryCode.toUpperCase()}`} className="hover:text-emerald-brand font-semibold">
                    {article.countryCode.toUpperCase() === 'IN' ? 'India' : article.countryCode.toUpperCase()}
                  </Link>
                )}
                {article.stateName && (
                  <>
                    <span className="text-gray-400">&rsaquo;</span>
                    <Link
                      href={`/articles?${new URLSearchParams({
                        ...(article.countryCode ? { country: article.countryCode.toUpperCase() } : {}),
                        state: article.stateName,
                      }).toString()}`}
                      className="hover:text-emerald-brand"
                    >
                      {article.stateName}
                    </Link>
                  </>
                )}
                {article.districtName && (
                  <>
                    <span className="text-gray-400">&rsaquo;</span>
                    <Link
                      href={`/articles?${new URLSearchParams({
                        ...(article.countryCode ? { country: article.countryCode.toUpperCase() } : {}),
                        ...(article.stateName ? { state: article.stateName } : {}),
                        district: article.districtName,
                      }).toString()}`}
                      className="text-emerald-deep font-semibold hover:underline"
                    >
                      {article.districtName}
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>

          <ReaderTools article={{slug:article.slug,title:article.title}}/>
          <h1 lang={article.originalLanguage} className="font-serif font-bold text-3xl sm:text-4xl md:text-5xl text-editorialText-primary leading-tight tracking-tight">
            {article.title}
          </h1>

          <p className="text-base sm:text-lg text-editorialText-secondary font-sans leading-relaxed">
            {article.shortDescription}
          </p>

          {/* Author Byline & Meta */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-b border-editorialBorder py-3">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-full bg-navy-800 text-white font-serif font-bold flex items-center justify-center text-sm">
                {article.author.name.charAt(0)}
              </div>
              <div>
                <div className="font-semibold text-xs text-editorialText-primary">
                  {article.author.name}
                </div>
                <div className="text-[11px] text-gray-400">
                  {article.author.roleTitle || 'Editorial Staff'}
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-4 text-xs text-gray-500 font-mono">
              <div className="flex items-center space-x-1.5">
                <Calendar size={13} />
                <span>
                  {article.publicationDate
                    ? new Date(article.publicationDate).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : 'Recent'}
                </span>
              </div>
              <div className="flex items-center space-x-1.5">
                <Clock size={13} />
                <span>{article.readingTime} min read</span>
              </div>
            </div>
          </div>
        </header>

        {/* Featured Image (Crisp, unstretched, never crops portraits) */}
        {safeFeaturedImage && (
          <div className="mb-10 rounded-2xl overflow-hidden shadow-sm border border-editorialBorder bg-slate-100/80">
            <div className="w-full flex items-center justify-center bg-slate-900/5 p-2 sm:p-4">
              <img
                src={safeFeaturedImage}
                alt={article.imageAlt || article.title}
                referrerPolicy="no-referrer"
                className="max-h-[460px] w-auto max-w-full object-contain rounded-xl shadow-xs"
              />
            </div>
            {article.imageAlt && (
              <div className="px-4 py-2 bg-softBg text-[11px] text-gray-500 italic border-t border-editorialBorder/60">
                Photo: {article.imageAlt}
              </div>
            )}
          </div>
        )}

        {/* Article Body Content */}
        <div id="story-body" lang={article.originalLanguage || "en"} className="prose prose-lg max-w-none text-editorialText-primary font-sans leading-relaxed space-y-6">
          {article.content.includes('<') ? (
            <div
              className="article-rich-html-content space-y-4 text-base sm:text-[17px] leading-relaxed"
              dangerouslySetInnerHTML={{ __html: safeHtmlContent }}
            />
          ) : (
            article.content.split('\n\n').map((paragraph, idx) => {
              if (paragraph.startsWith('### ')) {
                return (
                  <h3 key={idx} className="font-serif font-bold text-xl sm:text-2xl text-editorialText-primary pt-4">
                    {paragraph.replace('### ', '')}
                  </h3>
                );
              }
              if (paragraph.startsWith('## ')) {
                return (
                  <h2 key={idx} className="font-serif font-bold text-2xl sm:text-3xl text-editorialText-primary pt-6 border-b border-gray-100 pb-2">
                    {paragraph.replace('## ', '')}
                  </h2>
                );
              }
              return (
                <p key={idx} className="text-base sm:text-[17px] text-editorialText-primary/90 leading-relaxed">
                  {paragraph}
                </p>
              );
            })
          )}
        </div>

        {/* Source Attribution Box matching user's requirement */}
        {(article.sourceName || article.sourceUrl) && (
          <div className="mt-8 p-4 bg-emerald-50/70 border border-emerald-brand/30 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-brand/10 text-emerald-deep flex items-center justify-center font-bold">
                <Globe size={16} />
              </div>
              <div>
                <span className="font-semibold text-editorialText-primary block">
                  Original Source Attribution: {article.sourceName || 'Real Estate News Intelligence'}
                </span>
                <span className="text-editorialText-secondary text-[11px]">
                  Verified real-time editorial reference from accredited real estate portal.
                </span>
              </div>
            </div>
            {safeSourceUrl && (
              <a
                href={safeSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-brand hover:bg-emerald-hover text-white font-semibold rounded-lg shadow-xs transition"
              >
                <span>Read on {article.sourceName || 'Source'}</span>
                <ExternalLink size={12} />
              </a>
            )}
          </div>
        )}

        {/* Tags */}
        {article.tags.length > 0 && (
          <div className="mt-10 pt-6 border-t border-editorialBorder flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-gray-400 flex items-center space-x-1 mr-2">
              <Tag size={13} />
              <span>Filed under:</span>
            </span>
            {article.tags.map((t) => (
              <Link
                key={t.tag.id}
                href={`/search?tag=${t.tag.slug}`}
                className="px-2.5 py-1 bg-softBg hover:bg-emerald-50 text-editorialText-secondary hover:text-emerald-brand rounded text-xs border border-editorialBorder transition"
              >
                #{t.tag.name}
              </Link>
            ))}
          </div>
        )}

        {/* Author Bio Box */}
        <div className="mt-10 p-6 bg-softBg rounded-xl border border-editorialBorder flex items-start space-x-4">
          <div className="w-12 h-12 rounded-full bg-navy-900 text-white font-serif font-bold flex items-center justify-center text-lg flex-shrink-0">
            {article.author.name.charAt(0)}
          </div>
          <div>
            <h4 className="font-serif font-bold text-base text-editorialText-primary">
              About {article.author.name}
            </h4>
            <div className="text-xs text-emerald-brand font-medium mt-0.5">
              {article.author.roleTitle}
            </div>
            <p className="text-xs text-editorialText-secondary mt-2 leading-relaxed">
              {article.author.bio || 'Contributing senior correspondent for Nesture Journal.'}
            </p>
          </div>
        </div>

        {/* Related Stories */}
        {relatedArticles.length > 0 && (
          <div className="mt-14 pt-8 border-t border-editorialBorder">
            <h3 className="font-serif font-bold text-xl text-editorialText-primary mb-6">
              Related Editorial Intelligence
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {relatedArticles.map((rel) => (
                <div
                  key={rel.id}
                  className="bg-white rounded-xl border border-editorialBorder p-4 flex flex-col justify-between hover:border-emerald-brand/40 transition"
                >
                  <div>
                    {rel.featuredImage && (
                      <div className="aspect-[16/10] bg-gray-100 rounded-lg overflow-hidden mb-3">
                        <img
                          src={rel.featuredImage}
                          alt={rel.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <h4 className="font-serif font-bold text-xs sm:text-sm text-editorialText-primary line-clamp-2 hover:text-emerald-brand transition">
                      <Link href={`/articles/${rel.slug}`}>{rel.title}</Link>
                    </h4>
                  </div>
                  <Link
                    href={`/articles/${rel.slug}`}
                    className="text-xs font-semibold text-emerald-brand hover:underline mt-3 flex items-center space-x-1"
                  >
                    <span>Read Story</span>
                    <ArrowRight size={12} />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}
          </div>

          {/* Right Side Ad Slot (Desktop Sticky, Dynamic Mouse Width) */}
          <React.Suspense fallback={null}>
            <ArticleSideAdAside slotKey="right">
              <ArticleAdSlot slotKey="right" />
            </ArticleSideAdAside>
          </React.Suspense>
        </div>

        {/* Mobile & Tablet Side Ads Stack */}
        <React.Suspense fallback={null}>
          <div className="lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
            <ArticleAdSlot slotKey="left" />
            <ArticleAdSlot slotKey="right" />
          </div>
        </React.Suspense>
      </main>

      <Footer />
    </>
  );
}
