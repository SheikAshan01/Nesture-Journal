import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getSiteUrl } from '@/lib/seo/site-url';

export const dynamic = 'force-dynamic';

function escapeXml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  try {
    const [articles, categories, subcategories] = await Promise.all([
      prisma.article.findMany({
        where: { status: 'PUBLISHED', isDeleted: false, OR:[{publicationDate:null},{publicationDate:{lte:new Date()}}] },
        select: { slug: true, title: true, featuredImage: true, updatedDate: true, publicationDate: true },
        orderBy: { publicationDate: 'desc' },
        take: 5000,
      }),
      prisma.category.findMany({
        select: { slug: true, updatedAt: true },
      }),
      prisma.subcategory.findMany({
        select: { slug: true, updatedAt: true, category: { select: { slug: true } } },
      }),
    ]);

    const baseUrl = getSiteUrl();

    const staticUrls = [
      ...['en','ta','hi'].map(lang=>({loc:`${baseUrl}/guides/${lang}`,priority:'0.6',changefreq:'monthly'})),
      { loc: `${baseUrl}/`, priority: '1.0', changefreq: 'hourly' },
      { loc: `${baseUrl}/articles`, priority: '0.9', changefreq: 'hourly' },
      { loc: `${baseUrl}/market-intelligence`, priority: '0.8', changefreq: 'daily' },
      { loc: `${baseUrl}/realty-stocks`, priority: '0.8', changefreq: 'daily' },
      { loc: `${baseUrl}/trending`, priority: '0.8', changefreq: 'daily' },
      { loc: `${baseUrl}/about`, priority: '0.5', changefreq: 'monthly' },
      { loc: `${baseUrl}/contact`, priority: '0.5', changefreq: 'monthly' },
      { loc: `${baseUrl}/editorial-policy`, priority: '0.5', changefreq: 'monthly' },
      { loc: `${baseUrl}/sitemap-html`, priority: '0.4', changefreq: 'daily' },
      { loc: `${baseUrl}/privacy-policy`, priority: '0.3', changefreq: 'monthly' },
      { loc: `${baseUrl}/terms`, priority: '0.3', changefreq: 'monthly' },
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  ${staticUrls
    .map(
      (u) => `
    <url>
      <loc>${escapeXml(u.loc)}</loc>
      <changefreq>${u.changefreq}</changefreq>
      <priority>${u.priority}</priority>
    </url>`
    )
    .join('')}
  ${categories
    .map(
      (c) => `
    <url>
      <loc>${escapeXml(`${baseUrl}/category/${c.slug}`)}</loc>
      <lastmod>${c.updatedAt.toISOString().split('T')[0]}</lastmod>
      <changefreq>daily</changefreq>
      <priority>0.85</priority>
    </url>`
    )
    .join('')}
  ${subcategories
    .map(
      (s) => `
    <url>
      <loc>${escapeXml(`${baseUrl}/category/${s.category.slug}/${s.slug}`)}</loc>
      <lastmod>${s.updatedAt.toISOString().split('T')[0]}</lastmod>
      <changefreq>daily</changefreq>
      <priority>0.75</priority>
    </url>`
    )
    .join('')}
  ${articles
    .map((a) => {
      const imgUrl = a.featuredImage?.startsWith('http')
        ? a.featuredImage
        : a.featuredImage?.startsWith('/')
        ? `${baseUrl}${a.featuredImage}`
        : '';
      return `
    <url>
      <loc>${escapeXml(`${baseUrl}/articles/${a.slug}`)}</loc>
      <lastmod>${(a.updatedDate || a.publicationDate || new Date()).toISOString().split('T')[0]}</lastmod>
      <changefreq>weekly</changefreq>
      <priority>0.8</priority>${
        imgUrl
          ? `
      <image:image>
        <image:loc>${escapeXml(imgUrl)}</image:loc>
        <image:title>${escapeXml(a.title)}</image:title>
      </image:image>`
          : ''
      }
    </url>`;
    })
    .join('')}
</urlset>`;

    return new NextResponse(xml, {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=60',
      },
    });
  } catch (err) {
    console.error('Sitemap generation error:', err);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}
