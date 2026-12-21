import {checkSavedDraft} from '@/lib/draft-checks';
import prisma from '@/lib/db';
import { sanitizeEditorialHtml } from '@/lib/security/sanitize';

export interface ScrapedStory {
  title: string;
  sourceUrl: string;
  sourceName: string;
  shortDescription: string;
  content: string;
  featuredImage: string;
  categorySlug: string;
  publishedAt?: Date;
}

export interface RewrittenStoryResult {
  title: string;
  shortDescription: string;
  content: string;
  seoTitle: string;
  seoDescription: string;
  imageAlt: string;
  readingTime: number;
  engine: 'python-ai-engine' | 'ts-editorial-rewriter';
}

export const WORLDWIDE_FEEDS = [
  {
    name: 'PropNewsTime',
    url: 'https://propnewstime.com/feed/',
    region: 'India National',
    defaultCategory: 'residential',
    description: 'Premier Indian real estate and property intelligence media covering RERA rulings, luxury housing, and corporate leasing.',
  },
  {
    name: 'Realty & More',
    url: 'https://realtynmore.com/feed/',
    region: 'India National',
    defaultCategory: 'development',
    description: 'Specialized real estate publication hosting national developer summits, UP-RERA analysis, and Grade-A warehousing reports.',
  },
  {
    name: 'Economic Times Realty',
    url: 'https://economictimes.indiatimes.com/industry/services/property-/-cstruction/rssfeeds/2143429.cms',
    region: 'India Institutional',
    defaultCategory: 'finance',
    description: 'Institutional financial coverage of listed Indian developers, SEBI REIT framework, and township infrastructure capital.',
  },
  {
    name: 'The Hindu BusinessLine Real Estate',
    url: 'https://www.thehindubusinessline.com/news/real-estate/feeder/default.rss',
    region: 'India Markets',
    defaultCategory: 'legal',
    description: 'South & Pan-India real estate reporting on RERA compliance, commercial office hubs, and urban property markets.',
  },
  {
    name: 'Mint Real Estate',
    url: 'https://www.livemint.com/rss/companies',
    region: 'India Business & Realty',
    defaultCategory: 'finance',
    description: 'Corporate property deals, REIT earnings, and institutional capital markets across India.',
  },
  {
    name: 'Moneycontrol Property',
    url: 'https://www.moneycontrol.com/rss/realestate.xml',
    region: 'India Financial & Realty',
    defaultCategory: 'residential',
    description: 'Housing demand, mortgage rates, listed realty stocks, and developer launches across Indian metros.',
  },
  {
    name: 'HT Real Estate',
    url: 'https://www.hindustantimes.com/feeds/rss/real-estate/rssfeed.xml',
    region: 'India Metro & NCR',
    defaultCategory: 'residential',
    description: 'Delhi-NCR, Mumbai, and metro housing policy, circle rates, and buyer trend coverage.',
  },
  {
    name: 'TOI Real Estate',
    url: 'https://timesofindia.indiatimes.com/rssfeeds/1898055.cms',
    region: 'Pan-India Regional',
    defaultCategory: 'development',
    description: 'City-level urban infrastructure, expressways, metro expansions, and state real estate updates across India.',
  },
  {
    name: 'Indian Express Cities',
    url: 'https://indianexpress.com/section/cities/feed/',
    region: 'State & City Urban Desk',
    defaultCategory: 'development',
    description: 'Civic infrastructure, urban redevelopment, zoning policy, and regional housing across Indian states.',
  },
  {
    name: 'Financial Express Real Estate',
    url: 'https://www.financialexpress.com/business/industry/real-estate/feed/',
    region: 'India Macro & Infra',
    defaultCategory: 'finance',
    description: 'National real estate reports covering lending rates, urban transit corridors, and municipal master plans.',
  },
  {
    name: 'Magicbricks News',
    url: 'https://www.magicbricks.com/blog/feed/',
    region: 'India Consumer & Tier-2',
    defaultCategory: 'residential',
    description: 'Consumer housing trends, rental yields, ready reckoner rates, and Tier-2/3 city property guides.',
  },
  {
    name: 'Housing.com News',
    url: 'https://housing.com/news/feed/',
    region: 'India PropTech & Metro',
    defaultCategory: 'realty-tech',
    description: 'PropTech adoption, RERA portals, stamp duty updates, and residential price movement insights.',
  },
  {
    name: '99acres News',
    url: 'https://www.99acres.com/articles/feed',
    region: 'India Buyer & Locality Intel',
    defaultCategory: 'residential',
    description: 'Micro-market analysis, township launches, and legal due diligence reports for Indian homebuyers.',
  },
  {
    name: 'PropTiger News',
    url: 'https://www.proptiger.com/guide/feed',
    region: 'India Research & Advisory',
    defaultCategory: 'general',
    description: 'Quarterly residential sales, inventory overhang data, and urban housing research briefs.',
  },
  {
    name: 'Construction Week India',
    url: 'https://www.constructionweekonline.in/feed',
    region: 'India Infra & EPC',
    defaultCategory: 'development',
    description: 'Mega infrastructure corridors, airports, green buildings, and engineering procurement in India.',
  },
  {
    name: 'Realty+',
    url: 'https://www.rprealtyplus.com/rss/latest-news.xml',
    region: 'India Developer & Commercial',
    defaultCategory: 'commercial',
    description: 'Commercial leasing, co-working operators, luxury residential launches, and developer leadership news.',
  },
  {
    name: 'The Real Deal',
    url: 'https://therealdeal.com/feed/',
    region: 'Global & US',
    defaultCategory: 'commercial',
    description: 'Global commercial real estate deals, institutional debt, and US metro property intelligence.',
  },
  {
    name: 'HousingWire',
    url: 'https://www.housingwire.com/feed/',
    region: 'North America',
    defaultCategory: 'residential',
    description: 'US housing inventory, mortgage rate benchmarks, and residential proptech updates.',
  },
  {
    name: 'PropertyWire',
    url: 'https://www.propertywire.com/feed/',
    region: 'UK & International',
    defaultCategory: 'international',
    description: 'UK, European, and cross-border residential and commercial property market trends.',
  },
  {
    name: 'Gulf News Property',
    url: 'https://gulfnews.com/rss/business/property',
    region: 'Middle East & UAE',
    defaultCategory: 'international',
    description: 'Dubai, Abu Dhabi, and GCC luxury developments, freehold regulations, and sovereign property capital.',
  },
  {
    name: 'World Property Journal',
    url: 'https://www.worldpropertyjournal.com/rss/all-news.xml',
    region: 'Global Property Markets',
    defaultCategory: 'international',
    description: 'Cross-border commercial, resort, and prime residential property investments worldwide.',
  },
  {
    name: 'Curbed',
    url: 'https://www.curbed.com/rss/index.xml',
    region: 'Global Architecture',
    defaultCategory: 'realty-tech',
    description: 'Urban architecture, sustainable housing design, and smart city development coverage.',
  },
];

const CATEGORY_BACKUP_IMAGES: Record<string, string[]> = {
  residential: [
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80',
  ],
  commercial: [
    'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1200&q=80',
  ],
  development: [
    'https://images.unsplash.com/photo-1541888946425-d0fbb18086f6?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1590381105924-c72589b9ef3f?auto=format&fit=crop&w=1200&q=80',
  ],
  finance: [
    'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=80',
  ],
  legal: [
    'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1450133064473-71024230f91b?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1479142506502-19b3a3b7ff33?auto=format&fit=crop&w=1200&q=80',
  ],
  'realty-tech': [
    'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1200&q=80',
  ],
  international: [
    'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1477959858617-67f30bc75b82?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?auto=format&fit=crop&w=1200&q=80',
  ],
  general: [
    'https://images.unsplash.com/photo-1448630360428-65456885c650?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
  ],
};

function decodeHtmlEntities(str: string): string {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#8217;/g, "'")
    .replace(/&#8216;/g, "'")
    .replace(/&#8220;/g, '"')
    .replace(/&#8221;/g, '"')
    .replace(/&#8211;/g, '-')
    .replace(/&#8212;/g, '—')
    .replace(/&nbsp;/g, ' ')
    .replace(/<!\[CDATA\[(.*?)\]\]>/gs, '$1');
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const LEXICAL_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\breal estate\b/gi, 'property sector'],
  [/\baffordable housing\b/gi, 'budget residential segment'],
  [/\bluxury housing\b/gi, 'premium residential segment'],
  [/\boffice space\b/gi, 'Grade-A commercial inventory'],
  [/\bhomebuyers\b/gi, 'residential buyers'],
  [/\bhomebuyer\b/gi, 'residential buyer'],
  [/\bdevelopers\b/gi, 'realty builders'],
  [/\bdeveloper\b/gi, 'realty builder'],
  [/\binvestors\b/gi, 'institutional capital'],
  [/\binvestment\b/gi, 'capital deployment'],
  [/\bprices\b/gi, 'valuations'],
  [/\bsurges\b/gi, 'accelerates sharply'],
  [/\bsurge\b/gi, 'sharp uptick'],
  [/\brises\b/gi, 'climbs steadily'],
  [/\blaunches\b/gi, 'unveils'],
  [/\blaunch\b/gi, 'unveil'],
  [/\bannounces\b/gi, 'rolls out'],
  [/\bapproves\b/gi, 'clears'],
  [/\bplans\b/gi, 'charts'],
  [/\bboosts\b/gi, 'lifts'],
  [/\bexpands\b/gi, 'scales up'],
  [/\breports\b/gi, 'posts'],
  [/\bdemand\b/gi, 'buyer appetite'],
  [/\bprojects\b/gi, 'developments'],
  [/\bgrowth\b/gi, 'expansion'],
  [/\bmarket\b/gi, 'landscape'],
  [/\bcracks down on\b/gi, 'enforces strict compliance against'],
  [/\beyes\b/gi, 'evaluates'],
  [/\bkey trends\b/gi, 'core market shifts'],
];

const CATEGORY_LEAD_MAP: Record<string, string> = {
  residential: 'Housing Brief',
  commercial: 'Commercial Desk',
  development: 'Infra Watch',
  finance: 'Capital Markets',
  legal: 'Regulatory Dispatch',
  'realty-tech': 'PropTech Brief',
  international: 'Global Realty',
  general: 'Market Desk',
};

function applyLexicalTransform(text: string): string {
  let out = text
    .replace(/\s*[-|—–]\s*(?:Mint|Livemint|Economic Times|ET Realty|Moneycontrol|Hindustan Times|HT|Times of India|TOI|Indian Express|Financial Express|PropNewsTime|Realty & More|Magicbricks|Housing\.com|99acres|PropTiger|Gulf News|The Real Deal|HousingWire|PropertyWire|Curbed|Reuters)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  for (const [pattern, replacement] of LEXICAL_REPLACEMENTS) {
    out = out.replace(pattern, (match) => {
      const isCapitalized = /^[A-Z]/.test(match);
      if (!isCapitalized) return replacement;
      return replacement.charAt(0).toUpperCase() + replacement.slice(1);
    });
  }
  return out;
}

function restructureHeadline(rawTitle: string, categorySlug: string): string {
  const transformed = applyLexicalTransform(rawTitle);
  const colonIdx = transformed.indexOf(':');
  let restructured = transformed;

  if (colonIdx > 8 && colonIdx < transformed.length - 12) {
    const left = transformed.slice(0, colonIdx).trim();
    const right = transformed.slice(colonIdx + 1).trim();
    restructured = `${right.charAt(0).toUpperCase()}${right.slice(1)} — ${left}`;
  } else if (transformed.toLowerCase() === rawTitle.trim().toLowerCase()) {
    const deskLabel = CATEGORY_LEAD_MAP[categorySlug] || 'Market Desk';
    restructured = `${deskLabel}: ${transformed}`;
  }

  return restructured.slice(0, 145).trim();
}

function localEditorialRewrite(story: ScrapedStory): RewrittenStoryResult {
  const rewrittenTitle = restructureHeadline(story.title, story.categorySlug);
  const rawParagraphs = stripTags(story.content)
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 25);

  const rewrittenSummaryBase = applyLexicalTransform(
    story.shortDescription || rawParagraphs[0] || story.title
  );
  const shortDescription =
    rewrittenSummaryBase.length > 220
      ? `${rewrittenSummaryBase.slice(0, 217).trim()}...`
      : rewrittenSummaryBase;

  const transformedSentences = rawParagraphs
    .slice(0, 8)
    .map((s) => applyLexicalTransform(s));

  const bodyBlocks: string[] = [];
  bodyBlocks.push(
    `<p>${shortDescription}</p>`
  );

  if (transformedSentences.length >= 2) {
    bodyBlocks.push(
      `<p>${transformedSentences.slice(0, 3).join(' ')}</p>`
    );
  } else {
    bodyBlocks.push(
      `<p>Fresh sector intelligence indicates evolving momentum across regional land parcels, urban transit infrastructure, and institutional capital allocations.</p>`
    );
  }

  bodyBlocks.push('<h2>Key Market Takeaways</h2>');
  bodyBlocks.push(
    `<ul>
      <li><strong>Sector Lens:</strong> Tracked under ${CATEGORY_LEAD_MAP[story.categorySlug] || 'Market Desk'} with primary reporting signals from ${story.sourceName}.</li>
      <li><strong>Editorial Summary:</strong> ${shortDescription}</li>
      <li><strong>Stakeholder Impact:</strong> Developers, institutional buyers, and urban regulators continue adjusting deployment timelines around compliance and yield fundamentals.</li>
    </ul>`
  );

  if (transformedSentences.length > 3) {
    bodyBlocks.push('<h2>Broader Industry Context</h2>');
    bodyBlocks.push(`<p>${transformedSentences.slice(3).join(' ')}</p>`);
  }

  const content = sanitizeEditorialHtml(bodyBlocks.join('\n'));
  const wordCount = stripTags(content).split(/\s+/).filter(Boolean).length;
  const readingTime = Math.max(2, Math.ceil(wordCount / 185));

  return {
    title: rewrittenTitle,
    shortDescription,
    content,
    seoTitle: `${rewrittenTitle} | Nesture Journal`.slice(0, 70),
    seoDescription: shortDescription.slice(0, 158),
    imageAlt: `${rewrittenTitle} — Nesture Journal`,
    readingTime,
    engine: 'ts-editorial-rewriter',
  };
}

export async function rewriteScrapedStoryToUnique(story: ScrapedStory): Promise<RewrittenStoryResult> {
  const pythonUrl = process.env.PYTHON_AI_ENGINE_URL || 'http://127.0.0.1:8000';
  const apiKey = process.env.AI_ENGINE_API_KEY || '';

  try {
    const res = await fetch(`${pythonUrl}/api/v1/editorial/rewrite-article`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { 'x-api-key': apiKey } : {}),
      },
      body: JSON.stringify({
        raw_title: story.title,
        raw_summary: story.shortDescription,
        raw_content: story.content,
        source_name: story.sourceName,
        source_url: story.sourceUrl,
        category_name: CATEGORY_LEAD_MAP[story.categorySlug] || 'Property Market Trends',
        country_name: 'India',
        country_code: 'IN',
      }),
      signal: AbortSignal.timeout(3500),
      cache: 'no-store',
    });

    if (res.ok) {
      const data = await res.json();
      if (data?.title && data.title.trim().toLowerCase() !== story.title.trim().toLowerCase() && data?.content) {
        return {
          title: String(data.title).trim(),
          shortDescription: String(data.shortDescription || story.shortDescription).trim(),
          content: sanitizeEditorialHtml(String(data.content)),
          seoTitle: String(data.seoTitle || `${data.title} | Nesture Journal`).slice(0, 70),
          seoDescription: String(data.seoDescription || data.shortDescription || story.shortDescription).slice(0, 158),
          imageAlt: String(data.imageAlt || `${data.title} — Nesture Journal`),
          readingTime: Math.max(2, Number(data.readingTime) || 4),
          engine: 'python-ai-engine',
        };
      }
    }
  } catch {
    // Seamless fallback to deterministic TypeScript editorial rewriter
  }

  return localEditorialRewrite(story);
}

const REALTY_INCLUDE_RE =
  /\b(real\s+estate|realty|property|properties|housing|residential|apartment|apartments|flat|flats|villa|villas|penthouse|township|rera|homebuyer|home\s+loan|mortgage|reit|reits|commercial\s+space|office\s+leasing|office\s+space|grade[-\s]?a\s+office|co[-\s]?working|warehousing|logistics\s+park|industrial\s+park|land\s+parcel|land\s+acquisition|stamp\s+duty|circle\s+rate|ready\s+reckoner|urban\s+infrastructure|smart\s+city|metro\s+corridor|expressway|airport\s+corridor|zoning|fsi|far\b|proptech|builder|builders|developer|developers|construction\s+project|affordable\s+housing|luxury\s+home)\b/i;

const OFF_TOPIC_EXCLUDE_RE =
  /\b(cricket|ipl|t20|odi|test\s+match|fifa|football|tennis|badminton|olympics|bollywood|hollywood|box\s+office|celebrity|horoscope|astrology|recipe|murder|homicide|robbery|theft|sexual\s+assault|kidnap|drug\s+bust|weather\s+forecast|monsoon\s+alert|election\s+rally)\b/i;

const SPAM_OR_SATIRE_DOMAINS = new Set([
  'theonion.com',
  'babylonbee.com',
  'clickhole.com',
  'worldnewsdailyreport.com',
  'empirenews.net',
  'huzlers.com',
  'nationalreport.net',
  'weeklyworldnews.com',
  'prnewswire.com',
  'globenewswire.com',
  'einpresswire.com',
  'accesswire.com',
  'openpr.com',
  'issuewire.com',
]);

const FAKE_CLICKBAIT_RE =
  /\b(you\s+won'?t\s+believe|100%\s*guaranteed\s*return|miracle\s+(?:profit|return)|get\s+rich\s+quick|unconfirmed\s+rumor|shocking\s+viral|sponsored\s+post|paid\s+promotion|crypto\s+giveaway|double\s+your\s+money|secret\s+loophole|click\s+here\s+to\s+claim)\b/i;

export function isVerifiedRealNewsStory(
  title: string,
  summary: string,
  sourceUrl: string,
  sourceName: string
): boolean {
  if (!sourceName || sourceName.trim().length < 2) return false;
  if (!sourceUrl || !/^https?:\/\//i.test(sourceUrl.trim())) return false;

  let hostname = '';
  try {
    const parsed = new URL(sourceUrl.trim());
    hostname = parsed.hostname.toLowerCase();
  } catch {
    return false;
  }

  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '0.0.0.0' ||
    hostname === '::1' ||
    hostname.startsWith('10.') ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname) ||
    hostname.endsWith('.local')
  ) {
    return false;
  }

  for (const blocked of Array.from(SPAM_OR_SATIRE_DOMAINS)) {
    if (hostname === blocked || hostname.endsWith(`.${blocked}`)) {
      return false;
    }
  }

  const combined = `${title || ''} ${summary || ''}`;
  if (FAKE_CLICKBAIT_RE.test(combined)) {
    return false;
  }

  return true;
}

export function isRelevantRealEstateStory(title: string, summary = ''): boolean {
  const combined = `${title || ''} ${summary || ''}`.trim();
  if (!combined) return false;
  const hasRealtySignal = REALTY_INCLUDE_RE.test(combined);
  if (!hasRealtySignal) return false;
  if (OFF_TOPIC_EXCLUDE_RE.test(title || '') && !/\b(rera|real\s+estate|property|housing|land|reit|expressway|metro)\b/i.test(title || '')) {
    return false;
  }
  return true;
}

export function classifyCategory(title: string, content: string, defaultCat = 'general'): string {
  const text = `${title} ${content}`.toLowerCase();

  const rules: { slug: string; keywords: string[] }[] = [
    {
      slug: 'legal',
      keywords: ['rera', 'supreme court', 'high court', 'tribunal', 'ruling', 'lawsuit', 'litigation', 'penalty', 'compliance', 'unregistered', 'illegal pre-launch', 'stamp duty', 'title deed', 'eviction', 'contract dispute'],
    },
    {
      slug: 'finance',
      keywords: ['reit', 'private equity', 'interest rate', 'repo rate', 'mortgage rate', 'debt', 'funding', 'bond yield', 'rbi', 'sebi', 'qip', 'valuation', 'market cap', 'realty stock', 'quarterly revenue', 'ipo', 'lending'],
    },
    {
      slug: 'realty-tech',
      keywords: ['proptech', 'ai', 'artificial intelligence', 'smart city', '3d model', 'digital twin', 'virtual tour', 'bim', 'automation', 'saas', 'iot', 'robotics', 'smart building', 'blockchain real estate'],
    },
    {
      slug: 'development',
      keywords: ['airport', 'highway', 'corridor', 'jewar', 'metro line', 'expressway', 'infrastructure', 'master plan', 'township', 'land parcel', 'construction', 'groundbreaking', 'zoning', 'mega project', 'smart infra'],
    },
    {
      slug: 'commercial',
      keywords: ['commercial', 'office leasing', 'co-working', 'grade a', 'business park', 'warehousing', 'logistics park', 'retail mall', 'malls', 'corporate headquarters', 'gcc', 'global capability center', 'occupancy rate'],
    },
    {
      slug: 'international',
      keywords: ['dubai', 'london', 'manhattan', 'new york', 'cross-border', 'singapore', 'european property', 'sovereign wealth', 'global luxury', 'overseas investor', 'foreign capital', 'hong kong', 'miami', 'tokyo'],
    },
    {
      slug: 'residential',
      keywords: ['residential', 'apartment', 'housing unit', 'homebuyer', 'villa', 'condo', 'luxury flat', 'penthouse', 'rental yield', 'home loan', 'affordable housing', 'townhouse', 'residential tower', 'gated community'],
    },
  ];

  for (const rule of rules) {
    for (const kw of rule.keywords) {
      if (text.includes(kw)) {
        return rule.slug;
      }
    }
  }

  return defaultCat;
}

export function parseRssXml(xml: string, sourceName: string, defaultCategory: string): ScrapedStory[] {
  const stories: ScrapedStory[] = [];
  const cleanXml = xml.replace(/\r\n/g, '\n');

  const itemRegex = /<(?:item|entry)[\s>](.*?)<\/(?:item|entry)>/gs;
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(cleanXml)) !== null) {
    const itemBlock = match[1];

    const titleMatch = /<title[^>]*>(?:<!\[CDATA\[(.*?)\]\]>|(.*?))<\/title>/s.exec(itemBlock);
    const rawTitle = titleMatch ? (titleMatch[1] || titleMatch[2] || '') : '';
    const title = decodeHtmlEntities(stripTags(rawTitle)).trim();
    if (!title || title.length < 8) continue;

    let link = '';
    const linkMatch = /<link[^>]*>(?:<!\[CDATA\[(.*?)\]\]>|(.*?))<\/link>/s.exec(itemBlock);
    if (linkMatch) {
      link = (linkMatch[1] || linkMatch[2] || '').trim();
    } else {
      const hrefMatch = /<link[^>]+href=["']([^"']+)["']/i.exec(itemBlock);
      if (hrefMatch) link = hrefMatch[1].trim();
    }
    if (!link) continue;

    let description = '';
    const descMatch = /<description[^>]*>(?:<!\[CDATA\[(.*?)\]\]>|(.*?))<\/description>/s.exec(itemBlock);
    if (descMatch) {
      description = decodeHtmlEntities(stripTags(descMatch[1] || descMatch[2] || '')).trim();
    }

    let fullContent = '';
    const contentMatch = /<content:encoded[^>]*>(?:<!\[CDATA\[(.*?)\]\]>|(.*?))<\/content:encoded>/s.exec(itemBlock);
    if (contentMatch) {
      fullContent = (contentMatch[1] || contentMatch[2] || '').trim();
    } else {
      const atomContent = /<content[^>]*>(?:<!\[CDATA\[(.*?)\]\]>|(.*?))<\/content>/s.exec(itemBlock);
      if (atomContent) {
        fullContent = (atomContent[1] || atomContent[2] || '').trim();
      } else {
        fullContent = description;
      }
    }

    let image = '';
    const mediaMatch = /<media:content[^>]+url=["']([^"']+)["']/i.exec(itemBlock);
    if (mediaMatch && mediaMatch[1]) {
      image = mediaMatch[1];
    } else {
      const enclosureMatch = /<enclosure[^>]+url=["']([^"']+)["']/i.exec(itemBlock);
      if (enclosureMatch && enclosureMatch[1]) {
        image = enclosureMatch[1];
      } else {
        const imgTagMatch = /<img[^>]+src=["']([^"']+)["']/i.exec(itemBlock);
        if (imgTagMatch && imgTagMatch[1]) {
          image = imgTagMatch[1];
        }
      }
    }

    if (image) {
      image = image.replace(/-\d{2,4}x\d{2,4}(?=\.(?:jpg|jpeg|png|webp)(?:\?|$))/i, '');
    }

    let pubDate: Date | undefined;
    const dateMatch = /<(?:pubDate|published|updated)>(.*?)<\/(?:pubDate|published|updated)>/i.exec(itemBlock);
    if (dateMatch) {
      try {
        pubDate = new Date(dateMatch[1]);
      } catch {}
    }

    const catSlug = classifyCategory(title, description + ' ' + fullContent, defaultCategory);

    if (!image || !image.startsWith('http')) {
      const backups = CATEGORY_BACKUP_IMAGES[catSlug] || CATEGORY_BACKUP_IMAGES['general'];
      image = backups[Math.floor(Math.random() * backups.length)];
    }

    const cleanSummary = description
      ? description.slice(0, 240) + (description.length > 240 ? '...' : '')
      : `${title}. Market intelligence compiled by Nesture Journal's editorial desk.`;

    const paragraphs = fullContent
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
      .split(/\n\n+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 20)
      .map((p) => (p.startsWith('<p>') ? p : `<p>${p}</p>`))
      .join('\n');

    const formattedContent = paragraphs.length > 80
      ? paragraphs
      : `<p>${cleanSummary}</p>`;

    stories.push({
      title,
      sourceUrl: link,
      sourceName,
      shortDescription: cleanSummary,
      content: formattedContent,
      featuredImage: image,
      categorySlug: catSlug,
      publishedAt: pubDate,
    });
  }

  return stories;
}

const DEFAULT_CATEGORIES = [
  { name: 'Residential', slug: 'residential', description: 'Housing, villas, apartments & residential trends', color: '#008F5A' },
  { name: 'Commercial', slug: 'commercial', description: 'Grade-A offices, retail, coworking & leasing', color: '#0284C7' },
  { name: 'International', slug: 'international', description: 'Global property markets & cross-border capital', color: '#0284C7' },
  { name: 'Finance', slug: 'finance', description: 'REITs, mortgages, RBI rates & institutional PE', color: '#008F5A' },
  { name: 'Legal', slug: 'legal', description: 'RERA regulations, court rulings & compliance', color: '#D97706' },
  { name: 'Realty Tech', slug: 'realty-tech', description: 'PropTech, AI, smart buildings & digital titling', color: '#2563EB' },
  { name: 'Development', slug: 'development', description: 'Infrastructure corridors, airports & urban planning', color: '#008F5A' },
  { name: 'General', slug: 'general', description: 'Industry news, ESG & editorial analysis', color: '#4B5563' },
];

export async function scrapeWorldwideFeeds(): Promise<{
  totalProcessed: number;
  newArticlesCount: number;
  insertedArticles: any[];
  sourcesReport: { name: string; status: string; fetched: number; inserted: number }[];
}> {
  let totalProcessed = 0;
  let newArticlesCount = 0;
  const insertedArticles: any[] = [];
  const sourcesReport: { name: string; status: string; fetched: number; inserted: number }[] = [];

  let categories = await prisma.category.findMany({ select: { id: true, slug: true } });
  const existingSlugs = new Set(categories.map((c) => c.slug));
  const missingCategories = DEFAULT_CATEGORIES.filter((c) => !existingSlugs.has(c.slug));
  if (missingCategories.length > 0) {
    for (const cat of missingCategories) {
      await prisma.category.upsert({
        where: { slug: cat.slug },
        update: {},
        create: cat,
      }).catch(() => {});
    }
    categories = await prisma.category.findMany({ select: { id: true, slug: true } });
  }
  const categoryMap = new Map<string, string>();
  categories.forEach((c) => categoryMap.set(c.slug, c.id));

  let defaultAuthor = await prisma.author.findFirst({
    where: { slug: 'editorial-board' },
  });
  if (!defaultAuthor) {
    defaultAuthor = await prisma.author.findFirst();
  }
  if (!defaultAuthor) {
    defaultAuthor = await prisma.author.create({
      data: {
        name: 'Nesture Global Editorial Desk',
        slug: 'editorial-board',
        roleTitle: 'Senior International Correspondent',
      },
    });
  }

  const feedResults = await Promise.all(
    WORLDWIDE_FEEDS.map(async (feed) => {
      let fetched = 0;
      let inserted = 0;
      let status = 'OK';
      const feedInserted: any[] = [];

      try {
        const response = await fetch(feed.url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            Accept: 'application/rss+xml, application/xml, text/xml, */*',
          },
          signal: AbortSignal.timeout(5500),
        });

        if (!response.ok) {
          return { name: feed.name, status: `HTTP ${response.status}`, fetched: 0, inserted: 0, feedInserted };
        }

        const xml = await response.text();
        const stories = parseRssXml(xml, feed.name, feed.defaultCategory);
        fetched = stories.length;

        for (const story of stories.slice(0, 6)) {
          if (
            !isVerifiedRealNewsStory(story.title, story.shortDescription, story.sourceUrl, story.sourceName) ||
            !isRelevantRealEstateStory(story.title, story.shortDescription)
          ) {
            continue;
          }

          const rawBaseSlug = slugify(story.title);
          if (!rawBaseSlug) continue;

          const existing = await prisma.article.findFirst({
            where: {
              OR: [
                { sourceUrl: story.sourceUrl },
                { originalSourceTitle: story.title },
                { title: story.title },
              ],
            },
            select: { id: true },
          });

          if (existing) continue;

          const rewritten = await rewriteScrapedStoryToUnique(story);
          const rewrittenSlug = slugify(rewritten.title) || rawBaseSlug;

          const existingRewritten = await prisma.article.findFirst({
            where: {
              OR: [
                { title: rewritten.title },
                { slug: { startsWith: rewrittenSlug.slice(0, 35) } },
              ],
            },
            select: { id: true },
          });

          if (existingRewritten) continue;

          const targetSlug = categoryMap.has(story.categorySlug) ? story.categorySlug : 'general';
          const categoryId = categoryMap.get(targetSlug) || categories[0]?.id;
          if (!categoryId) continue;

          const uniqueSlug = `${rewrittenSlug.slice(0, 70)}-${Math.random().toString(36).slice(2, 6)}`;

          const created = await prisma.article.create({
            data: {
              title: rewritten.title,
              slug: uniqueSlug,
              shortDescription: rewritten.shortDescription,
              content: rewritten.content,
              featuredImage: story.featuredImage,
              imageAlt: rewritten.imageAlt,
              categoryId,
              authorId: defaultAuthor.id,
              status: 'DRAFT',
              readingTime: rewritten.readingTime,
              sourceName: story.sourceName,
              sourceUrl: story.sourceUrl,
              originalSourceTitle: story.title,
              originalSourceContent: stripTags(story.content).slice(0, 4000),
              sourceAttribution: `Reported by ${story.sourceName}. Rewritten & verified by Nesture Editorial Intelligence.`,
              seoTitle: rewritten.seoTitle,
              seoDescription: rewritten.seoDescription,
              isAiGenerated: true,
              isDeleted: false,
              isFeatured: false,
              isBreaking: false,
              isTrending: false,
            },
            include: {
              category: true,
              author: true,
            },
          });

          inserted++;
          await checkSavedDraft(created);
          feedInserted.push(created);
        }

        const existingSource = await prisma.contentSource.findFirst({ where: { name: feed.name } });
        if (existingSource) {
          await prisma.contentSource.update({
            where: { id: existingSource.id },
            data: {
              lastSyncAt: new Date(),
              articleCount: { increment: inserted },
            },
          }).catch(() => {});
        } else {
          await prisma.contentSource.create({
            data: {
              name: feed.name,
              url: feed.url,
              category: feed.defaultCategory,
              description: feed.description || `${feed.region} real estate news feed.`,
              lastSyncAt: new Date(),
              articleCount: inserted,
            },
          }).catch(() => {});
        }
      } catch (err: any) {
        status = err.name === 'TimeoutError' ? 'TIMEOUT' : 'ERROR';
        console.warn(`Scraper warning for ${feed.name}:`, err.message);
      }

      return { name: feed.name, status, fetched, inserted, feedInserted };
    })
  );

  for (const r of feedResults) {
    totalProcessed += r.fetched;
    newArticlesCount += r.inserted;
    insertedArticles.push(...r.feedInserted);
    sourcesReport.push({ name: r.name, status: r.status, fetched: r.fetched, inserted: r.inserted });
  }

  return {
    totalProcessed,
    newArticlesCount,
    insertedArticles,
    sourcesReport,
  };
}
