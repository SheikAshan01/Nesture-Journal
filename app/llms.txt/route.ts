import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getSiteUrl } from '@/lib/seo/site-url';

export const dynamic = 'force-dynamic';

export async function GET() {
  const baseUrl = getSiteUrl();
  try {
    const [categories, latestArticles, sourceCount] = await Promise.all([
      prisma.category.findMany({ select: { name: true, slug: true, description: true } }),
      prisma.article.findMany({
        where: { status: 'PUBLISHED', isDeleted: false },
        orderBy: { publicationDate: 'desc' },
        take: 15,
        select: { title: true, slug: true, stateName: true, districtName: true, countryCode: true },
      }),
      prisma.contentSource.count(),
    ]);

    const lines = [
      '# Nesture Journal',
      '',
      '> Pan-India (36 States/UTs & 802 Districts) and Global (243 Countries) Real Estate, Urban Infrastructure, RERA Policy, and Market Intelligence Publication.',
      '',
      `- Website: ${baseUrl}`,
      `- XML Sitemap: ${baseUrl}/sitemap.xml`,
      `- RSS Feed: ${baseUrl}/feed.xml`,
      `- Verified Publisher Sources Indexed: ${sourceCount.toLocaleString('en-US')}`,
      '',
      '## Core Sections',
      `- [All News & Regional Explorer](${baseUrl}/articles)`,
      `- [Market Intelligence & NIFTY Realty](${baseUrl}/market-intelligence)`,
      `- [Realty Stocks](${baseUrl}/realty-stocks)`,
      `- [Trending Stories](${baseUrl}/trending)`,
      ...categories.map((c) => `- [${c.name}](${baseUrl}/category/${c.slug}): ${c.description || c.name}`),
      '',
      '## Latest Published Reports',
      ...latestArticles.map((a) => {
        const loc = [a.districtName, a.stateName, a.countryCode].filter(Boolean).join(', ');
        return `- [${a.title}](${baseUrl}/articles/${a.slug})${loc ? ` (${loc})` : ''}`;
      }),
    ];

    return new NextResponse(lines.join('\n'), {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=60',
      },
    });
  } catch {
    return new NextResponse(`# Nesture Journal\n\nWebsite: ${baseUrl}\nSitemap: ${baseUrl}/sitemap.xml\n`, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}
