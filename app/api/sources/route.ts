import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireApiAuth, safeServerError } from '@/lib/security/api-helpers';
import { validateExternalHttpUrl } from '@/lib/security/ssrf';
import { sanitizePlainText } from '@/lib/security/sanitize';
import { logAuditEvent } from '@/lib/auth/audit';
import { getClientIp } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const CreateSourceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  url: z.string().trim().min(8).max(2048),
  category: z.string().trim().max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
});

const DEFAULT_SOURCES = [
  {
    name: 'PropNewsTime',
    url: 'https://propnewstime.com',
    category: 'Residential, Commercial, RERA Policy',
    description: 'Premier Indian real estate and property intelligence media covering RERA rulings, luxury housing, and corporate leasing.',
    isEnabled: true,
  },
  {
    name: 'Realty & More',
    url: 'https://realtynmore.com',
    category: 'Development, Policy, Warehousing',
    description: 'Specialized real estate publication hosting national developer summits, UP-RERA analysis, and Grade-A warehousing reports.',
    isEnabled: true,
  },
  {
    name: 'Economic Times Realty',
    url: 'https://economictimes.indiatimes.com/industry/services/property-/-cstruction',
    category: 'Finance, REITs, Institutional PE',
    description: 'Institutional financial coverage of listed Indian developers, SEBI REIT framework, and township infrastructure capital.',
    isEnabled: true,
  },
  {
    name: 'The Hindu BusinessLine Real Estate',
    url: 'https://www.thehindubusinessline.com/news/real-estate/',
    category: 'Legal, RERA, South India Markets',
    description: 'South & Pan-India real estate reporting on RERA compliance, commercial office hubs, and urban property markets.',
    isEnabled: true,
  },
  {
    name: 'Mint Real Estate',
    url: 'https://www.livemint.com/companies',
    category: 'Finance, Developers, Capital Markets',
    description: 'Corporate property deals, REIT earnings, and institutional capital markets across India.',
    isEnabled: true,
  },
  {
    name: 'Moneycontrol Property',
    url: 'https://www.moneycontrol.com/news/business/real-estate/',
    category: 'Residential, REITs, Home Loans',
    description: 'Housing demand, mortgage rates, listed realty stocks, and developer launches across Indian metros.',
    isEnabled: true,
  },
  {
    name: 'HT Real Estate',
    url: 'https://www.hindustantimes.com/real-estate',
    category: 'Residential, Delhi-NCR, Metro Policy',
    description: 'Delhi-NCR, Mumbai, and metro housing policy, circle rates, and buyer trend coverage.',
    isEnabled: true,
  },
  {
    name: 'TOI Real Estate',
    url: 'https://timesofindia.indiatimes.com/business/india-business/real-estate',
    category: 'Development, Pan-India Cities, Infra',
    description: 'City-level urban infrastructure, expressways, metro expansions, and state real estate updates across India.',
    isEnabled: true,
  },
  {
    name: 'Indian Express Cities',
    url: 'https://indianexpress.com/section/cities/',
    category: 'Development, Urban Civic, State Policy',
    description: 'Civic infrastructure, urban redevelopment, zoning policy, and regional housing across Indian states.',
    isEnabled: true,
  },
  {
    name: 'Financial Express Real Estate',
    url: 'https://www.financialexpress.com/business/industry/real-estate',
    category: 'Macro Economy, Home Loans, Urban Infra',
    description: 'National real estate reports covering lending rates, urban transit corridors, and municipal master plans.',
    isEnabled: true,
  },
  {
    name: 'Magicbricks News',
    url: 'https://www.magicbricks.com/blog/',
    category: 'Residential, Tier-2/3 Cities, Rental',
    description: 'Consumer housing trends, rental yields, ready reckoner rates, and Tier-2/3 city property guides.',
    isEnabled: true,
  },
  {
    name: 'Housing.com News',
    url: 'https://housing.com/news/',
    category: 'Realty Tech, RERA, Price Index',
    description: 'PropTech adoption, RERA portals, stamp duty updates, and residential price movement insights.',
    isEnabled: true,
  },
  {
    name: '99acres News',
    url: 'https://www.99acres.com/articles',
    category: 'Residential, Townships, Locality Intel',
    description: 'Micro-market analysis, township launches, and legal due diligence reports for Indian homebuyers.',
    isEnabled: true,
  },
  {
    name: 'PropTiger News',
    url: 'https://www.proptiger.com/guide',
    category: 'General, Research, Supply & Demand',
    description: 'Quarterly residential sales, inventory overhang data, and urban housing research briefs.',
    isEnabled: true,
  },
  {
    name: 'Construction Week India',
    url: 'https://www.constructionweekonline.in',
    category: 'Development, Expressways, Green Infra',
    description: 'Mega infrastructure corridors, airports, green buildings, and engineering procurement in India.',
    isEnabled: true,
  },
  {
    name: 'Realty+',
    url: 'https://www.rprealtyplus.com',
    category: 'Commercial, Co-working, Luxury',
    description: 'Commercial leasing, co-working operators, luxury residential launches, and developer leadership news.',
    isEnabled: true,
  },
  {
    name: 'The Real Deal',
    url: 'https://therealdeal.com',
    category: 'Commercial, US & Global Capital',
    description: 'Global commercial real estate deals, institutional debt, and US metro property intelligence.',
    isEnabled: true,
  },
  {
    name: 'HousingWire',
    url: 'https://www.housingwire.com',
    category: 'Residential, North America Mortgages',
    description: 'US housing inventory, mortgage rate benchmarks, and residential proptech updates.',
    isEnabled: true,
  },
  {
    name: 'PropertyWire',
    url: 'https://www.propertywire.com',
    category: 'International, UK & Europe',
    description: 'UK, European, and cross-border residential and commercial property market trends.',
    isEnabled: true,
  },
  {
    name: 'Gulf News Property',
    url: 'https://gulfnews.com/business/property',
    category: 'International, Dubai & GCC',
    description: 'Dubai, Abu Dhabi, and GCC luxury developments, freehold regulations, and sovereign property capital.',
    isEnabled: true,
  },
  {
    name: 'World Property Journal',
    url: 'https://www.worldpropertyjournal.com',
    category: 'International, Global Property Markets',
    description: 'Cross-border commercial, resort, and prime residential property investments worldwide.',
    isEnabled: true,
  },
  {
    name: 'Curbed',
    url: 'https://www.curbed.com',
    category: 'Realty Tech, Global Architecture',
    description: 'Urban architecture, sustainable housing design, and smart city development coverage.',
    isEnabled: true,
  },
  {
    name: 'Reuters Global Real Estate',
    url: 'https://www.reuters.com/business/real-estate/',
    category: 'International, Cross-Border Capital, Commercial',
    description: 'Global commercial real estate market benchmarks, sovereign wealth fund allocations, and international real estate trends.',
    isEnabled: true,
  },
];

export async function GET() {
  try {
    const auth = await requireApiAuth({ roles: ['SUPER_ADMIN', 'EDITOR', 'ADMIN'] });
    if (auth.errorResponse) return auth.errorResponse;

    let sources = await prisma.contentSource.findMany({
      orderBy: { createdAt: 'asc' },
    });

    const existingNames = new Set(sources.map((s) => s.name.trim().toLowerCase()));
    const missingDefaults = DEFAULT_SOURCES.filter(
      (src) => !existingNames.has(src.name.trim().toLowerCase())
    );

    if (missingDefaults.length > 0) {
      for (const src of missingDefaults) {
        await prisma.contentSource.create({ data: src }).catch(() => {});
      }
      sources = await prisma.contentSource.findMany({ orderBy: { createdAt: 'asc' } });
    }

    const articlesWithSources = await prisma.article.findMany({
      where: {
        sourceName: { not: null },
        isDeleted: false,
      },
      select: {
        id: true,
        title: true,
        slug: true,
        sourceName: true,
        sourceUrl: true,
        publicationDate: true,
        category: {
          select: { name: true },
        },
      },
      orderBy: { publicationDate: 'desc' },
      take: 50,
    });

    const sourcesWithLiveCounts = await Promise.all(
      sources.map(async (src) => {
        const count = await prisma.article.count({
          where: {
            sourceName: src.name,
            isDeleted: false,
          },
        });
        return {
          ...src,
          articleCount: count,
        };
      })
    );

    return NextResponse.json({
      sources: sourcesWithLiveCounts,
      articles: articlesWithSources,
    });
  } catch (error) {
    console.error('Error fetching sources:', error);
    return safeServerError('Failed to fetch content sources.');
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: 'settings:manage' });
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json().catch(() => null);
    const parsed = CreateSourceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid source name and URL are required.' }, { status: 400 });
    }

    const urlCheck = validateExternalHttpUrl(parsed.data.url);
    if (!urlCheck.valid) {
      return NextResponse.json({ error: `Invalid source URL: ${urlCheck.reason}` }, { status: 400 });
    }

    const source = await prisma.contentSource.create({
      data: {
        name: sanitizePlainText(parsed.data.name, 120),
        url: urlCheck.url!,
        category: sanitizePlainText(parsed.data.category || 'General Real Estate', 120),
        description: parsed.data.description ? sanitizePlainText(parsed.data.description, 500) : null,
        isEnabled: true,
      },
    });

    await logAuditEvent({
      userId: auth.user.id,
      action: 'SOURCE_CREATE',
      entityType: 'ContentSource',
      entityId: source.id,
      details: { name: source.name, url: source.url },
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({ success: true, source }, { status: 201 });
  } catch (error) {
    console.error('Error adding content source:', error);
    return safeServerError('Failed to create content source.');
  }
}
