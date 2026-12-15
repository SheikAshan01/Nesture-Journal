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
  countryName: z.string().trim().max(120).nullable().optional(),
  stateName: z.string().trim().max(120).nullable().optional(),
  districtName: z.string().trim().max(120).nullable().optional(),
});

const XML_RSS_URL_RE = /(?:news\.google\.com\/rss|\/rss(?:\/|$|\?)|\.rss(?:\?|$)|\.xml(?:\?|$)|\/feed(?:\/|$|\?)|\/feeder(?:\/|$|\?))/i;

function isRawRssOrXmlUrl(url: string): boolean {
  return XML_RSS_URL_RE.test((url || '').trim());
}

function normalizeCanonicalDomain(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    return host || null;
  } catch {
    return null;
  }
}

const BASE_REAL_VERIFIED_SOURCES = [
  // India National & Institutional
  {
    name: 'PropNewsTime',
    url: 'https://propnewstime.com',
    category: 'India National • Residential, Commercial, RERA',
    description: 'Premier Indian real estate and property intelligence media covering RERA rulings, luxury housing, and corporate leasing.',
    isEnabled: true,
  },
  {
    name: 'Realty & More',
    url: 'https://realtynmore.com',
    category: 'India National • Policy, Infrastructure, Warehousing',
    description: 'Specialized real estate publication hosting national developer summits, UP-RERA analysis, and Grade-A warehousing reports.',
    isEnabled: true,
  },
  {
    name: 'Economic Times Realty',
    url: 'https://economictimes.indiatimes.com/industry/services/property-/-cstruction',
    category: 'India National • Finance, REITs, Institutional PE',
    description: 'Institutional financial coverage of listed Indian developers, SEBI REIT framework, and township infrastructure capital.',
    isEnabled: true,
  },
  {
    name: 'The Hindu BusinessLine Real Estate',
    url: 'https://www.thehindubusinessline.com/news/real-estate/',
    category: 'India National • Legal, RERA, Markets',
    description: 'Pan-India real estate reporting on RERA compliance, commercial office hubs, and urban property markets.',
    isEnabled: true,
  },
  {
    name: 'The Hindu Property',
    url: 'https://www.thehindu.com/real-estate/',
    category: 'India National • Architecture, Housing, Cities',
    description: 'National editorial coverage of residential design, sustainable townships, and civic infrastructure.',
    isEnabled: true,
  },
  {
    name: 'Mint Real Estate',
    url: 'https://www.livemint.com/companies',
    category: 'India National • Finance, Developers, Capital',
    description: 'Corporate property deals, REIT earnings, and institutional capital markets across India.',
    isEnabled: true,
  },
  {
    name: 'Moneycontrol Property',
    url: 'https://www.moneycontrol.com/news/business/real-estate/',
    category: 'India National • Residential, REITs, Home Loans',
    description: 'Housing demand, mortgage rates, listed realty stocks, and developer launches across Indian metros.',
    isEnabled: true,
  },
  {
    name: 'HT Real Estate',
    url: 'https://www.hindustantimes.com/real-estate',
    category: 'India National • Delhi-NCR, Metro Policy',
    description: 'Delhi-NCR, Mumbai, and metro housing policy, circle rates, and buyer trend coverage.',
    isEnabled: true,
  },
  {
    name: 'TOI Real Estate',
    url: 'https://timesofindia.indiatimes.com/business/india-business',
    category: 'India National • Pan-India Cities, Infra',
    description: 'City-level urban infrastructure, expressways, metro expansions, and state real estate updates across India.',
    isEnabled: true,
  },
  {
    name: 'Indian Express Cities',
    url: 'https://indianexpress.com/section/cities/',
    category: 'India National • Urban Civic, State Policy',
    description: 'Civic infrastructure, urban redevelopment, zoning policy, and regional housing across Indian states.',
    isEnabled: true,
  },
  {
    name: 'Financial Express Real Estate',
    url: 'https://www.financialexpress.com/business/industry/real-estate/',
    category: 'India National • Macro Economy, Home Loans',
    description: 'National real estate reports covering lending rates, urban transit corridors, and municipal master plans.',
    isEnabled: true,
  },
  {
    name: 'Business Standard Real Estate',
    url: 'https://www.business-standard.com/markets/real-estate',
    category: 'India National • Institutional Markets, Policy',
    description: 'In-depth corporate realty earnings, land monetization, and urban infrastructure policy.',
    isEnabled: true,
  },
  {
    name: 'Construction Week India',
    url: 'https://www.constructionweekonline.in/',
    category: 'India National • Expressways, Green Infra',
    description: 'Mega infrastructure corridors, airports, green buildings, and engineering procurement in India.',
    isEnabled: true,
  },
  {
    name: 'NDTV Profit Real Estate',
    url: 'https://www.ndtvprofit.com/real-estate',
    category: 'India National • Markets, Housing, REITs',
    description: 'Financial market reporting on real estate developers, home loan rates, and urban infra spending.',
    isEnabled: true,
  },
  {
    name: 'CNBC-TV18 Real Estate',
    url: 'https://www.cnbctv18.com/real-estate/',
    category: 'India National • Realty Stocks, Institutional',
    description: 'Live market coverage of listed realty firms, private equity inflows, and RBI policy impact.',
    isEnabled: true,
  },
  {
    name: 'Zee Business Real Estate',
    url: 'https://www.zeebiz.com/real-estate',
    category: 'India National • Housing, RERA, Taxation',
    description: 'Coverage of stamp duty reforms, affordable housing schemes, and property taxation.',
    isEnabled: true,
  },
  {
    name: 'LiveLaw Property & RERA',
    url: 'https://www.livelaw.in/',
    category: 'India National • Legal, Supreme Court, RERA',
    description: 'Supreme Court, High Court, and RERA tribunal rulings affecting homebuyers and developers.',
    isEnabled: true,
  },
  {
    name: 'Bar & Bench Legal',
    url: 'https://www.barandbench.com/',
    category: 'India National • Legal, Land & NCLT',
    description: 'Insolvency, NCLT real estate resolutions, land title disputes, and regulatory jurisprudence.',
    isEnabled: true,
  },
  {
    name: 'Forbes India Real Estate',
    url: 'https://www.forbesindia.com/',
    category: 'India National • Luxury, Proptech, Capital',
    description: 'Executive interviews, luxury residential trends, and institutional real estate capital.',
    isEnabled: true,
  },

  // Property Portals
  {
    name: 'Magicbricks News',
    url: 'https://www.magicbricks.com/blog/',
    category: 'Property Portal • Residential, Tier-2/3 Cities',
    description: 'Consumer housing trends, rental yields, ready reckoner rates, and Tier-2/3 city property guides.',
    isEnabled: true,
  },
  {
    name: 'Housing.com News',
    url: 'https://housing.com/news/',
    category: 'Property Portal • PropTech, RERA, Price Index',
    description: 'PropTech adoption, RERA portals, stamp duty updates, and residential price movement insights.',
    isEnabled: true,
  },
  {
    name: '99acres News',
    url: 'https://www.99acres.com/articles/',
    category: 'Property Portal • Townships, Locality Intel',
    description: 'Micro-market analysis, township launches, and legal due diligence reports for Indian homebuyers.',
    isEnabled: true,
  },
  {
    name: 'PropTiger News',
    url: 'https://www.proptiger.com/guide/',
    category: 'Property Portal • Research, Supply & Demand',
    description: 'Quarterly residential sales, inventory overhang data, and urban housing research briefs.',
    isEnabled: true,
  },
  {
    name: 'Realty+',
    url: 'https://www.rprealtyplus.com/',
    category: 'Property Portal • Commercial, Co-working, Luxury',
    description: 'Commercial leasing, co-working operators, luxury residential launches, and developer leadership news.',
    isEnabled: true,
  },
  {
    name: 'Square Yards Insights',
    url: 'https://www.squareyards.com/blog/',
    category: 'Property Portal • Mortgages, NRI Realty',
    description: 'Pan-India residential project intelligence, NRI property investment, and mortgage trends.',
    isEnabled: true,
  },
  {
    name: 'NoBroker Times',
    url: 'https://www.nobroker.in/blog/',
    category: 'Property Portal • Rentals, Urban Living',
    description: 'Metro rental market analytics, society management, and tenant-landlord regulations.',
    isEnabled: true,
  },

  // India Regional Desks
  {
    name: 'Deccan Herald Business',
    url: 'https://www.deccanherald.com/business',
    category: 'India Regional • Karnataka & Bengaluru',
    description: 'Bengaluru tech corridor leasing, Karnataka urban planning, and South India infrastructure.',
    isEnabled: true,
  },
  {
    name: 'The Tribune India',
    url: 'https://www.tribuneindia.com/news/nation',
    category: 'India Regional • Punjab, Haryana & Chandigarh',
    description: 'Chandigarh Tricity, Punjab, Haryana, and Himachal Pradesh real estate & urban infra reporting.',
    isEnabled: true,
  },
  {
    name: 'The Telegraph India',
    url: 'https://www.telegraphindia.com/business',
    category: 'India Regional • West Bengal & East India',
    description: 'Kolkata, New Town, Siliguri, and Eastern India commercial & residential market coverage.',
    isEnabled: true,
  },
  {
    name: 'Onmanorama Business',
    url: 'https://www.onmanorama.com/news/business.html',
    category: 'India Regional • Kerala & Kochi',
    description: 'Kochi, Thiruvananthapuram, and Kerala NRI housing, IT parks, and port infrastructure.',
    isEnabled: true,
  },
  {
    name: 'Greater Kashmir',
    url: 'https://www.greaterkashmir.com/',
    category: 'India Regional • Jammu & Kashmir',
    description: 'Srinagar, Jammu, and Himalayan smart city, highway, and urban housing developments.',
    isEnabled: true,
  },
  {
    name: 'The Sentinel Assam',
    url: 'https://www.sentinelassam.com/',
    category: 'India Regional • Assam & Northeast India',
    description: 'Guwahati and Northeast India urban infrastructure, expressways, and regional real estate.',
    isEnabled: true,
  },
  {
    name: 'Deccan Chronicle',
    url: 'https://www.deccanchronicle.com/',
    category: 'India Regional • Telangana & Andhra Pradesh',
    description: 'Hyderabad IT corridor, Amaravati, Visakhapatnam, and Southern metro urban developments.',
    isEnabled: true,
  },
  {
    name: 'Mid-Day Mumbai',
    url: 'https://www.mid-day.com/mumbai/mumbai-news',
    category: 'India Regional • Maharashtra & MMR',
    description: 'Mumbai Metropolitan Region redevelopment, MHADA housing, and coastal road infrastructure.',
    isEnabled: true,
  },
  {
    name: 'Free Press Journal',
    url: 'https://www.freepressjournal.in/mumbai',
    category: 'India Regional • Maharashtra & Madhya Pradesh',
    description: 'Mumbai, Pune, Indore, and Bhopal civic infrastructure and real estate regulation updates.',
    isEnabled: true,
  },
  {
    name: 'Mathrubhumi Business',
    url: 'https://english.mathrubhumi.com/news/money',
    category: 'India Regional • Kerala Markets',
    description: 'Kerala property market, NRI remittances, and coastal urban infrastructure coverage.',
    isEnabled: true,
  },
  {
    name: 'OdishaTV News',
    url: 'https://odishatv.in/',
    category: 'India Regional • Odisha & Bhubaneswar',
    description: 'Bhubaneswar, Cuttack, Rourkela industrial corridors, and Odisha urban housing news.',
    isEnabled: true,
  },
  {
    name: 'Ahmedabad Mirror',
    url: 'https://www.ahmedabadmirror.com/',
    category: 'India Regional • Gujarat, GIFT City & Dholera',
    description: 'Ahmedabad, Surat, GIFT City IFSC, and Dholera SIR urban real estate coverage.',
    isEnabled: true,
  },

  // Global / Overseas Publishers
  {
    name: 'The Real Deal',
    url: 'https://therealdeal.com/',
    category: 'Global / Overseas • US & Commercial CRE',
    description: 'Premier US and global commercial real estate deals, institutional debt, and metro property intelligence.',
    isEnabled: true,
  },
  {
    name: 'HousingWire',
    url: 'https://www.housingwire.com/',
    category: 'Global / Overseas • North America Mortgages',
    description: 'US housing inventory, mortgage rate benchmarks, and residential proptech updates.',
    isEnabled: true,
  },
  {
    name: 'PropertyWire',
    url: 'https://www.propertywire.com/',
    category: 'Global / Overseas • UK & Europe',
    description: 'UK, European, and cross-border residential and commercial property market trends.',
    isEnabled: true,
  },
  {
    name: 'Bisnow',
    url: 'https://www.bisnow.com/',
    category: 'Global / Overseas • North America & UK CRE',
    description: 'Commercial real estate news, office leasing, industrial logistics, and capital markets.',
    isEnabled: true,
  },
  {
    name: 'Commercial Observer',
    url: 'https://commercialobserver.com/',
    category: 'Global / Overseas • Institutional CRE Finance',
    description: 'Institutional commercial real estate financing, leasing, and urban development news.',
    isEnabled: true,
  },
  {
    name: 'World Property Journal',
    url: 'https://www.worldpropertyjournal.com/',
    category: 'Global / Overseas • International Markets',
    description: 'Cross-border commercial, resort, and prime residential property investments worldwide.',
    isEnabled: true,
  },
  {
    name: 'Global Property Guide',
    url: 'https://www.globalpropertyguide.com/',
    category: 'Global / Overseas • Global Yields & Tax',
    description: 'Global residential rental yields, property taxation, and cross-border housing price indices.',
    isEnabled: true,
  },
  {
    name: 'Construction Dive',
    url: 'https://www.constructiondive.com/',
    category: 'Global / Overseas • Construction & Infra',
    description: 'Commercial construction, infrastructure funding, and building technology insights.',
    isEnabled: true,
  },
  {
    name: 'Urban Land Institute',
    url: 'https://urbanland.uli.org/',
    category: 'Global / Overseas • Urban Planning',
    description: 'Global urban land use, transit-oriented development, and sustainable real estate research.',
    isEnabled: true,
  },
  {
    name: 'RICS Property Journal',
    url: 'https://www.rics.org/news-insights',
    category: 'Global / Overseas • Valuation & Surveying',
    description: 'Global property valuation standards, commercial market sentiment, and surveying intelligence.',
    isEnabled: true,
  },
  {
    name: 'Gulf News Property',
    url: 'https://gulfnews.com/business/property',
    category: 'Global / Overseas • Dubai & UAE',
    description: 'Dubai, Abu Dhabi, and GCC luxury developments, freehold regulations, and sovereign property capital.',
    isEnabled: true,
  },
  {
    name: 'Khaleej Times Real Estate',
    url: 'https://www.khaleejtimes.com/business/real-estate',
    category: 'Global / Overseas • UAE & Middle East',
    description: 'UAE off-plan launches, Dubai Land Department transactions, and Gulf property policy.',
    isEnabled: true,
  },
  {
    name: 'Arabian Business Real Estate',
    url: 'https://www.arabianbusiness.com/industries/real-estate',
    category: 'Global / Overseas • GCC & Saudi Giga-Projects',
    description: 'Middle East mega-developments, Riyadh Vision 2030, and Gulf commercial real estate.',
    isEnabled: true,
  },
  {
    name: 'Reuters Global Real Estate',
    url: 'https://www.reuters.com/business/real-estate/',
    category: 'Global / Overseas • Cross-Border Capital',
    description: 'Global commercial real estate market benchmarks, sovereign wealth fund allocations, and international trends.',
    isEnabled: true,
  },
  {
    name: 'South China Morning Post Property',
    url: 'https://www.scmp.com/business/property',
    category: 'Global / Overseas • Hong Kong & APAC',
    description: 'Hong Kong, Greater Bay Area, and Asia-Pacific residential and commercial property markets.',
    isEnabled: true,
  },
  {
    name: 'Domain Australia News',
    url: 'https://www.domain.com.au/news/',
    category: 'Global / Overseas • Australia & Oceania',
    description: 'Sydney, Melbourne, and Brisbane housing auctions, RBA rate impacts, and urban development.',
    isEnabled: true,
  },
  {
    name: 'PropertyGuru Singapore',
    url: 'https://www.propertyguru.com.sg/property-guides',
    category: 'Global / Overseas • Singapore & ASEAN',
    description: 'Singapore HDB, private condo cooling measures, and Southeast Asia property market guides.',
    isEnabled: true,
  },
  {
    name: 'EdgeProp Singapore',
    url: 'https://www.edgeprop.sg/property-news',
    category: 'Global / Overseas • Singapore & ASEAN',
    description: 'Singapore commercial en-bloc deals, REITs, and residential launch analytics.',
    isEnabled: true,
  },
  {
    name: 'Mansion Global',
    url: 'https://www.mansionglobal.com/',
    category: 'Global / Overseas • Global Luxury Homes',
    description: 'Prime luxury residential markets across London, New York, Dubai, Tokyo, and Monaco.',
    isEnabled: true,
  },
  {
    name: 'CoStar News',
    url: 'https://www.costar.com/news',
    category: 'Global / Overseas • Commercial Analytics',
    description: 'Global commercial office, multifamily, hospitality, and industrial real estate data news.',
    isEnabled: true,
  },
  {
    name: 'Estates Gazette (EG)',
    url: 'https://www.egi.co.uk/',
    category: 'Global / Overseas • UK Commercial Property',
    description: 'UK commercial property transactions, urban regeneration, and London real estate intelligence.',
    isEnabled: true,
  },
  {
    name: 'Curbed',
    url: 'https://www.curbed.com/',
    category: 'Global / Overseas • Urban Architecture & PropTech',
    description: 'Urban architecture, sustainable housing design, and smart city development coverage.',
    isEnabled: true,
  },
  {
    name: 'Zawya Real Estate',
    url: 'https://www.zawya.com/en/business/real-estate',
    category: 'Global / Overseas • MENA Markets',
    description: 'Middle East and North Africa institutional real estate, sovereign developments, and REITs.',
    isEnabled: true,
  },
  {
    name: 'Nikkei Asia Property',
    url: 'https://asia.nikkei.com/Business/Property',
    category: 'Global / Overseas • Japan & Asia',
    description: 'Tokyo, Singapore, and Asian commercial real estate, logistics, and data center investments.',
    isEnabled: true,
  },
  // Official Indian RERA Authorities & Urban Development Portals
  {
    name: 'MahaRERA (Maharashtra)',
    url: 'https://maharera.maharashtra.gov.in/',
    category: 'India Regional • Maharashtra RERA & Registry',
    description: 'Official Maharashtra Real Estate Regulatory Authority portal for project registrations, orders, and compliance.',
    isEnabled: true,
  },
  {
    name: 'Karnataka RERA (K-RERA)',
    url: 'https://rera.karnataka.gov.in/',
    category: 'India Regional • Karnataka RERA & Registry',
    description: 'Official Karnataka RERA authority portal tracking Bengaluru and state-wide housing compliance.',
    isEnabled: true,
  },
  {
    name: 'Tamil Nadu RERA (TNRERA)',
    url: 'https://rera.tn.gov.in/',
    category: 'India Regional • Tamil Nadu RERA & Registry',
    description: 'Official Tamil Nadu Real Estate Regulatory Authority for Chennai, Coimbatore, and state projects.',
    isEnabled: true,
  },
  {
    name: 'UP RERA (Uttar Pradesh)',
    url: 'https://www.up-rera.in/',
    category: 'India Regional • Uttar Pradesh RERA & Registry',
    description: 'Official Uttar Pradesh RERA portal covering Noida, Greater Noida, Lucknow, and Ghaziabad projects.',
    isEnabled: true,
  },
  {
    name: 'GujRERA (Gujarat)',
    url: 'https://gujrera.gujarat.gov.in/',
    category: 'India Regional • Gujarat RERA & Registry',
    description: 'Official Gujarat RERA regulatory portal for Ahmedabad, Surat, Vadodara, and GIFT City developments.',
    isEnabled: true,
  },
  {
    name: 'Haryana RERA (HARERA)',
    url: 'https://haryanarera.gov.in/',
    category: 'India Regional • Haryana RERA & Registry',
    description: 'Official Haryana RERA portal covering Gurugram, Faridabad, Panchkula, and Sohna corridors.',
    isEnabled: true,
  },
  {
    name: 'Delhi RERA',
    url: 'https://rera.delhi.gov.in/',
    category: 'India Regional • Delhi NCR RERA & Registry',
    description: 'Official Real Estate Regulatory Authority portal for National Capital Territory of Delhi.',
    isEnabled: true,
  },
  {
    name: 'Rajasthan RERA',
    url: 'https://rera.rajasthan.gov.in/',
    category: 'India Regional • Rajasthan RERA & Registry',
    description: 'Official Rajasthan RERA portal tracking Jaipur, Udaipur, Jodhpur, and Ajmer real estate projects.',
    isEnabled: true,
  },
  {
    name: 'Telangana RERA (TG-RERA)',
    url: 'https://rera.telangana.gov.in/',
    category: 'India Regional • Telangana RERA & Registry',
    description: 'Official Telangana RERA portal covering Hyderabad and regional urban townships.',
    isEnabled: true,
  },
  {
    name: 'Andhra Pradesh RERA (APRERA)',
    url: 'https://rera.ap.gov.in/',
    category: 'India Regional • Andhra Pradesh RERA & Registry',
    description: 'Official Andhra Pradesh RERA portal covering Amaravati, Visakhapatnam, Vijayawada, and Tirupati.',
    isEnabled: true,
  },
  {
    name: 'Kerala RERA (K-RERA)',
    url: 'https://rera.kerala.gov.in/',
    category: 'India Regional • Kerala RERA & Registry',
    description: 'Official Kerala RERA authority portal covering Kochi, Thiruvananthapuram, and Kozhikode.',
    isEnabled: true,
  },
  {
    name: 'Madhya Pradesh RERA',
    url: 'https://www.rera.mp.gov.in/',
    category: 'India Regional • Madhya Pradesh RERA & Registry',
    description: 'Official Madhya Pradesh RERA regulatory portal for Indore, Bhopal, Jabalpur, and Gwalior.',
    isEnabled: true,
  },
  {
    name: 'Bihar RERA',
    url: 'https://rera.bihar.gov.in/',
    category: 'India Regional • Bihar RERA & Registry',
    description: 'Official Bihar Real Estate Regulatory Authority portal for Patna and state housing developments.',
    isEnabled: true,
  },
  {
    name: 'Odisha RERA (ORERA)',
    url: 'https://rera.odisha.gov.in/',
    category: 'India Regional • Odisha RERA & Registry',
    description: 'Official Odisha RERA portal tracking Bhubaneswar, Cuttack, and Puri real estate projects.',
    isEnabled: true,
  },
  {
    name: 'Punjab RERA',
    url: 'https://rera.punjab.gov.in/',
    category: 'India Regional • Punjab RERA & Registry',
    description: 'Official Punjab RERA portal covering Mohali, Ludhiana, Amritsar, and Jalandhar.',
    isEnabled: true,
  },
  {
    name: 'West Bengal RERA (WBRERA)',
    url: 'https://rera.wb.gov.in/',
    category: 'India Regional • West Bengal RERA & Registry',
    description: 'Official West Bengal RERA portal covering Kolkata, New Town, Howrah, and Siliguri.',
    isEnabled: true,
  },
  {
    name: 'MoHUA (Ministry of Housing & Urban Affairs)',
    url: 'https://mohua.gov.in/',
    category: 'India National • Housing Policy, Smart Cities',
    description: 'Government of India Ministry of Housing and Urban Affairs official urban policy and PMAY portal.',
    isEnabled: true,
  },
  {
    name: 'Smart Cities Mission India',
    url: 'https://smartcities.gov.in/',
    category: 'India National • Smart Cities & Civic Infra',
    description: 'Official Government of India Smart Cities Mission urban transformation portal.',
    isEnabled: true,
  },
  {
    name: 'NHAI (National Highways Authority)',
    url: 'https://nhai.gov.in/',
    category: 'India National • Expressways & Logistics Corridors',
    description: 'Official National Highways Authority of India expressway and freight corridor updates.',
    isEnabled: true,
  },
  {
    name: 'PIB India (Press Information Bureau)',
    url: 'https://pib.gov.in/',
    category: 'India National • Official Policy & Cabinet Briefs',
    description: 'Official Press Information Bureau releases on cabinet infra approvals, metros, and housing schemes.',
    isEnabled: true,
  },
  {
    name: 'DDA (Delhi Development Authority)',
    url: 'https://dda.gov.in/',
    category: 'India Regional • Delhi Housing & Master Plan',
    description: 'Delhi Development Authority housing schemes, land pooling, and Master Plan 2041 updates.',
    isEnabled: true,
  },
  {
    name: 'MHADA (Maharashtra Housing Authority)',
    url: 'https://www.mhada.gov.in/',
    category: 'India Regional • Maharashtra Affordable Housing',
    description: 'Maharashtra Housing and Area Development Authority lottery, redevelopment, and housing updates.',
    isEnabled: true,
  },
  {
    name: 'CIDCO Maharashtra',
    url: 'https://cidco.maharashtra.gov.in/',
    category: 'India Regional • Navi Mumbai & NAINA Infra',
    description: 'City and Industrial Development Corporation updates on Navi Mumbai Airport and township planning.',
    isEnabled: true,
  },
  {
    name: 'HMDA (Hyderabad Metropolitan Authority)',
    url: 'https://www.hmda.gov.in/',
    category: 'India Regional • Hyderabad Urban Planning',
    description: 'Hyderabad Metropolitan Development Authority master plans, layouts, and land auctions.',
    isEnabled: true,
  },
  {
    name: 'CMDA (Chennai Metropolitan Authority)',
    url: 'https://www.cmdachennai.gov.in/',
    category: 'India Regional • Chennai Master Plan',
    description: 'Chennai Metropolitan Development Authority zoning regulations and Third Master Plan updates.',
    isEnabled: true,
  },
  {
    name: 'BDA (Bengaluru Development Authority)',
    url: 'https://eng.bdabangalore.org/',
    category: 'India Regional • Bengaluru Urban Planning',
    description: 'Bengaluru Development Authority peripheral ring road, layouts, and zoning notices.',
    isEnabled: true,
  },
  // Additional India National, Legal & Business Publications
  {
    name: 'Business Today Real Estate',
    url: 'https://www.businesstoday.in/personal-finance/real-estate',
    category: 'India National • Personal Finance & Housing',
    description: 'Homebuyer guides, capital gains tax rules, and housing market analysis.',
    isEnabled: true,
  },
  {
    name: 'Outlook Business',
    url: 'https://www.outlookbusiness.com/',
    category: 'India National • Corporate & Infra Markets',
    description: 'Deep-dive Indian corporate, infrastructure, and commercial real estate reporting.',
    isEnabled: true,
  },
  {
    name: 'Fortune India',
    url: 'https://www.fortuneindia.com/',
    category: 'India National • Institutional Developers & PE',
    description: 'Listed real estate enterprises, institutional capital flows, and developer leadership profiles.',
    isEnabled: true,
  },
  {
    name: 'The New Indian Express',
    url: 'https://www.newindianexpress.com/cities',
    category: 'India National • Southern & Eastern Cities',
    description: 'City civic infrastructure, metro rail, and municipal property reporting across India.',
    isEnabled: true,
  },
  {
    name: 'PTI News (Press Trust of India)',
    url: 'https://www.ptinews.com/',
    category: 'India National • National Wire & Policy',
    description: 'India premier national news agency covering infrastructure, courts, and housing announcements.',
    isEnabled: true,
  },
  {
    name: 'ANI News',
    url: 'https://www.aninews.in/',
    category: 'India National • Breaking Wire & State Updates',
    description: 'Real-time national and state-level policy, railway, airport, and civic project coverage.',
    isEnabled: true,
  },
  {
    name: 'Scroll.in Cities',
    url: 'https://scroll.in/',
    category: 'India National • Urban Policy & Civic Reports',
    description: 'Investigative urban governance, environmental clearances, and housing policy reporting.',
    isEnabled: true,
  },
  {
    name: 'ThePrint',
    url: 'https://theprint.in/',
    category: 'India National • Policy & Infrastructure',
    description: 'Policy, highways, smart cities, and governance coverage across Indian states.',
    isEnabled: true,
  },
  {
    name: 'SCC Online',
    url: 'https://www.scconline.com/blog/',
    category: 'India National • Supreme Court & Property Law',
    description: 'Supreme Court and High Court rulings on RERA, IBC real estate, and land acquisition.',
    isEnabled: true,
  },
  // India Regional State Newspapers & City Desks
  {
    name: 'Bangalore Mirror',
    url: 'https://bangaloremirror.indiatimes.com/',
    category: 'India Regional • Karnataka & Bengaluru',
    description: 'Bengaluru civic infrastructure, BBMP zoning, metro corridors, and local property news.',
    isEnabled: true,
  },
  {
    name: 'Pune Mirror',
    url: 'https://punemirror.com/',
    category: 'India Regional • Maharashtra & Pune',
    description: 'Pune PMRDA planning, Hinjewadi IT corridors, ring road, and local real estate updates.',
    isEnabled: true,
  },
  {
    name: 'Lokmat',
    url: 'https://www.lokmat.com/',
    category: 'India Regional • Maharashtra & Goa',
    description: 'Maharashtra regional urban development, Samruddhi Mahamarg, and district infrastructure coverage.',
    isEnabled: true,
  },
  {
    name: 'Sakal',
    url: 'https://www.esakal.com/',
    category: 'India Regional • Pune & Western Maharashtra',
    description: 'Western Maharashtra municipal planning, townships, and industrial belt updates.',
    isEnabled: true,
  },
  {
    name: 'Dinamalar',
    url: 'https://www.dinamalar.com/',
    category: 'India Regional • Tamil Nadu Districts',
    description: 'Tamil Nadu district-level civic, highway, SIPCOT industrial park, and housing news.',
    isEnabled: true,
  },
  {
    name: 'Daily Thanthi (DT Next)',
    url: 'https://www.dtnext.in/',
    category: 'India Regional • Chennai & Tamil Nadu',
    description: 'Chennai Metro Phase II, Parandur airport, and Tamil Nadu urban infrastructure reporting.',
    isEnabled: true,
  },
  {
    name: 'Eenadu',
    url: 'https://www.eenadu.net/',
    category: 'India Regional • Andhra & Telangana',
    description: 'District-level civic, irrigation, Amaravati, and Hyderabad metro corridor updates.',
    isEnabled: true,
  },
  {
    name: 'Sakshi',
    url: 'https://www.sakshi.com/',
    category: 'India Regional • Andhra & Telangana',
    description: 'Regional infrastructure, municipal development, and housing policy across Telugu states.',
    isEnabled: true,
  },
  {
    name: 'Prajavani',
    url: 'https://www.prajavani.net/',
    category: 'India Regional • Karnataka Districts',
    description: 'Karnataka district civic development, KIADB industrial parks, and urban transit reporting.',
    isEnabled: true,
  },
  {
    name: 'Vijay Karnataka',
    url: 'https://vijaykarnataka.com/',
    category: 'India Regional • Karnataka & Mysuru',
    description: 'Mysuru, Hubballi-Dharwad, Mangaluru, and Bengaluru urban growth coverage.',
    isEnabled: true,
  },
  {
    name: 'Gujarat Samachar',
    url: 'https://www.gujaratsamachar.com/',
    category: 'India Regional • Gujarat Districts',
    description: 'Gujarat industrial corridors, Dholera SIR, Surat Diamond Bourse, and civic infrastructure.',
    isEnabled: true,
  },
  {
    name: 'Divya Bhaskar',
    url: 'https://www.divyabhaskar.co.in/',
    category: 'India Regional • Gujarat Cities',
    description: 'Ahmedabad, Rajkot, Vadodara, and Surat urban development and realty news.',
    isEnabled: true,
  },
  {
    name: 'Dainik Bhaskar',
    url: 'https://www.bhaskar.com/',
    category: 'India Regional • MP, Rajasthan, Haryana, Bihar',
    description: 'Central and North India district infrastructure, smart cities, and municipal development.',
    isEnabled: true,
  },
  {
    name: 'Amar Ujala',
    url: 'https://www.amarujala.com/',
    category: 'India Regional • UP, Uttarakhand, Himachal',
    description: 'Uttar Pradesh, Noida, Lucknow, Dehradun, and Shimla civic and expressway updates.',
    isEnabled: true,
  },
  {
    name: 'Dainik Jagran',
    url: 'https://www.jagran.com/',
    category: 'India Regional • North & East India',
    description: 'North India district-by-district housing, RERA, and infrastructure coverage.',
    isEnabled: true,
  },
  {
    name: 'Rajasthan Patrika',
    url: 'https://www.patrika.com/',
    category: 'India Regional • Rajasthan & MP',
    description: 'Jaipur, Jodhpur, Kota, Udaipur, and Indore urban planning and civic projects.',
    isEnabled: true,
  },
  {
    name: 'Anandabazar Patrika',
    url: 'https://www.anandabazar.com/',
    category: 'India Regional • West Bengal',
    description: 'Kolkata, Salt Lake, New Town, Howrah, and North Bengal civic and realty reporting.',
    isEnabled: true,
  },
  {
    name: 'Sambad',
    url: 'https://sambad.in/',
    category: 'India Regional • Odisha Districts',
    description: 'Odisha smart city, coastal highway, and industrial corridor updates.',
    isEnabled: true,
  },
  {
    name: 'Prabhat Khabar',
    url: 'https://www.prabhatkhabar.com/',
    category: 'India Regional • Jharkhand & Bihar',
    description: 'Ranchi, Jamshedpur, Dhanbad, and Patna urban infrastructure coverage.',
    isEnabled: true,
  },
  {
    name: 'The Navhind Times',
    url: 'https://www.navhindtimes.in/',
    category: 'India Regional • Goa',
    description: 'Goa Mopa airport corridor, coastal zoning, and residential housing updates.',
    isEnabled: true,
  },
  {
    name: 'O Heraldo (Goa)',
    url: 'https://www.heraldgoa.in/',
    category: 'India Regional • Goa',
    description: 'Goa land use, TCP zoning, and infrastructure news.',
    isEnabled: true,
  },
  {
    name: 'The Morung Express',
    url: 'https://morungexpress.com/',
    category: 'India Regional • Nagaland & Northeast',
    description: 'Nagaland and Northeast civic development, highways, and urban governance.',
    isEnabled: true,
  },
  {
    name: 'The Shillong Times',
    url: 'https://theshillongtimes.com/',
    category: 'India Regional • Meghalaya & Shillong',
    description: 'Meghalaya New Shillong Township, civic infra, and regional development reporting.',
    isEnabled: true,
  },
  {
    name: 'The Arunachal Times',
    url: 'https://arunachaltimes.in/',
    category: 'India Regional • Arunachal Pradesh',
    description: 'Arunachal Pradesh frontier highways, Itanagar smart city, and infrastructure updates.',
    isEnabled: true,
  },
  {
    name: 'Daily Excelsior',
    url: 'https://www.dailyexcelsior.com/',
    category: 'India Regional • Jammu & Kashmir, Ladakh',
    description: 'Jammu, Srinagar, and Ladakh real estate, smart cities, and highway tunnels.',
    isEnabled: true,
  },
  {
    name: 'Sikkim Express',
    url: 'https://www.sikkimexpress.com/',
    category: 'India Regional • Sikkim',
    description: 'Gangtok and Sikkim urban development, rail connectivity, and civic news.',
    isEnabled: true,
  },
  // Institutional Advisories & Industry Bodies
  {
    name: 'CREDAI National',
    url: 'https://credai.org/',
    category: 'India National • Developer Association & Research',
    description: 'Confederation of Real Estate Developers Associations of India policy briefs and housing reports.',
    isEnabled: true,
  },
  {
    name: 'NAREDCO',
    url: 'https://www.naredco.in/',
    category: 'India National • National Real Estate Council',
    description: 'National Real Estate Development Council housing summits and regulatory updates.',
    isEnabled: true,
  },
  {
    name: 'CBRE India Research',
    url: 'https://www.cbre.co.in/insights',
    category: 'India National • Institutional Research & Leasing',
    description: 'Grade-A office absorption, retail, industrial warehousing, and data center reports.',
    isEnabled: true,
  },
  {
    name: 'JLL India Research',
    url: 'https://www.jll.co.in/en/trends-and-insights',
    category: 'India National • Commercial & Capital Markets',
    description: 'Commercial office leasing, REIT benchmarks, and residential city indices.',
    isEnabled: true,
  },
  {
    name: 'Knight Frank India',
    url: 'https://www.knightfrank.co.in/research',
    category: 'India National • Luxury, Office & Affordability',
    description: 'India Real Estate half-yearly market reports, luxury index, and warehousing studies.',
    isEnabled: true,
  },
  {
    name: 'ANAROCK Research',
    url: 'https://www.anarock.com/research-insights',
    category: 'India National • Housing Supply & Absorption',
    description: 'Top-7 Indian cities housing sales, launches, unsold inventory, and price trend reports.',
    isEnabled: true,
  },
  {
    name: 'Savills India',
    url: 'https://www.savills.in/insight-and-opinion/savills-news.aspx',
    category: 'India National • Global & Indian Advisory',
    description: 'Industrial, logistics, data center, and life-sciences real estate advisory reports.',
    isEnabled: true,
  },
  {
    name: 'Cushman & Wakefield India',
    url: 'https://www.cushmanwakefield.com/en/india/insights',
    category: 'India National • Office & Retail Benchmarks',
    description: 'Indian commercial office marketbeats, retail high-street yields, and cap rates.',
    isEnabled: true,
  },
  {
    name: 'Colliers India',
    url: 'https://www.colliers.com/en-in/research',
    category: 'India National • Institutional PE & Infra',
    description: 'Institutional real estate investment inflows, REITs, and green building certification data.',
    isEnabled: true,
  },
  // Additional Property Portals
  {
    name: 'CommonFloor',
    url: 'https://www.commonfloor.com/guide/',
    category: 'Property Portal • Buyer Guides & Localities',
    description: 'Locality guides, RERA project checklists, and city infrastructure insights.',
    isEnabled: true,
  },
  {
    name: 'RoofandFloor (The Hindu)',
    url: 'https://roofandfloor.thehindu.com/real-estate-news',
    category: 'Property Portal • South India Housing',
    description: 'Chennai, Bengaluru, Hyderabad, and Coimbatore homebuying and locality news.',
    isEnabled: true,
  },
  {
    name: 'MakaanIQ',
    url: 'https://www.makaan.com/iq',
    category: 'Property Portal • Legal, Vastu & Market Trends',
    description: 'Property law, stamp duty updates, home loans, and Indian housing market insights.',
    isEnabled: true,
  },
  {
    name: 'PropertyFinder UAE',
    url: 'https://www.propertyfinder.ae/blog/',
    category: 'Property Portal • Dubai & Abu Dhabi',
    description: 'UAE off-plan launches, rental yields, and Dubai Land Department transaction trends.',
    isEnabled: true,
  },
  {
    name: 'Rightmove UK',
    url: 'https://www.rightmove.co.uk/news/',
    category: 'Property Portal • UK House Price Index',
    description: 'UK asking prices, mortgage trends, and regional residential housing market news.',
    isEnabled: true,
  },
  {
    name: 'Zillow Research',
    url: 'https://www.zillow.com/research/',
    category: 'Property Portal • US Housing Economics',
    description: 'US home value indices, rent growth, inventory metrics, and metropolitan housing forecasts.',
    isEnabled: true,
  },
  {
    name: 'Redfin News',
    url: 'https://www.redfin.com/news/',
    category: 'Property Portal • US Housing Market Data',
    description: 'Weekly US housing market demand, mortgage rates, and metro migration reports.',
    isEnabled: true,
  },
  // Additional Global / Overseas Real Estate & Institutional Websites
  {
    name: 'Bloomberg Real Estate',
    url: 'https://www.bloomberg.com/industries/real-estate',
    category: 'Global / Overseas • Global Capital & REITs',
    description: 'Global commercial real estate debt, sovereign funds, and property market intelligence.',
    isEnabled: true,
  },
  {
    name: 'Financial Times Property',
    url: 'https://www.ft.com/property-sector',
    category: 'Global / Overseas • Global Markets & Europe',
    description: 'International property finance, European commercial real estate, and luxury residential news.',
    isEnabled: true,
  },
  {
    name: 'Wall Street Journal Real Estate',
    url: 'https://www.wsj.com/real-estate',
    category: 'Global / Overseas • US Commercial & Luxury',
    description: 'US commercial real estate, prime residential sales, and urban office market shifts.',
    isEnabled: true,
  },
  {
    name: 'CNBC Real Estate',
    url: 'https://www.cnbc.com/real-estate/',
    category: 'Global / Overseas • US Mortgages & Housing',
    description: 'Federal Reserve rate impacts, US mortgage demand, and commercial real estate news.',
    isEnabled: true,
  },
  {
    name: 'Forbes Real Estate',
    url: 'https://www.forbes.com/real-estate/',
    category: 'Global / Overseas • Global Wealth & PropTech',
    description: 'Global property investments, PropTech startups, and ultra-prime real estate.',
    isEnabled: true,
  },
  {
    name: 'Mingtiandi',
    url: 'https://www.mingtiandi.com/',
    category: 'Global / Overseas • Asia-Pacific Institutional',
    description: 'Asia-Pacific institutional real estate deals, logistics, data centers, and REITs.',
    isEnabled: true,
  },
  {
    name: 'PERE News',
    url: 'https://www.perenews.com/',
    category: 'Global / Overseas • Private Equity Real Estate',
    description: 'Global private real estate fundraises, LP allocations, and cross-border joint ventures.',
    isEnabled: true,
  },
  {
    name: 'IPE Real Assets',
    url: 'https://realassets.ipe.com/',
    category: 'Global / Overseas • Institutional & Infra Funds',
    description: 'European and global pension fund real estate and infrastructure allocations.',
    isEnabled: true,
  },
  {
    name: 'Nareit (REIT.com)',
    url: 'https://www.reit.com/news',
    category: 'Global / Overseas • Global REIT Benchmarks',
    description: 'Listed REIT performance, dividend yields, and sector research across global markets.',
    isEnabled: true,
  },
  {
    name: 'GlobeSt',
    url: 'https://www.globest.com/',
    category: 'Global / Overseas • US Commercial Property',
    description: 'US commercial real estate capital markets, multifamily, industrial, and retail sectors.',
    isEnabled: true,
  },
  {
    name: 'Multi-Housing News',
    url: 'https://www.multihousingnews.com/',
    category: 'Global / Overseas • Multifamily & Build-to-Rent',
    description: 'Global multifamily development, build-to-rent, and institutional residential investment.',
    isEnabled: true,
  },
  {
    name: 'Commercial Property Executive',
    url: 'https://www.commercialsearch.com/news/',
    category: 'Global / Overseas • Commercial & Logistics',
    description: 'Office, industrial logistics, and data center commercial real estate development news.',
    isEnabled: true,
  },
  {
    name: 'Propmodo',
    url: 'https://www.propmodo.com/',
    category: 'Global / Overseas • PropTech & Smart Buildings',
    description: 'Building automation, PropTech innovation, AI in real estate, and decarbonization.',
    isEnabled: true,
  },
  {
    name: 'Property Week UK',
    url: 'https://www.propertyweek.com/',
    category: 'Global / Overseas • UK & European Realty',
    description: 'UK commercial property investment, logistics parks, and London development news.',
    isEnabled: true,
  },
  {
    name: 'The National UAE Business',
    url: 'https://www.thenationalnews.com/business/property/',
    category: 'Global / Overseas • Abu Dhabi & GCC',
    description: 'Abu Dhabi, Dubai, and Saudi giga-project property market coverage.',
    isEnabled: true,
  },
  {
    name: 'RENX (Real Estate News Exchange)',
    url: 'https://renx.ca/',
    category: 'Global / Overseas • Canada Commercial & Housing',
    description: 'Toronto, Vancouver, Montreal, and Calgary commercial and residential real estate news.',
    isEnabled: true,
  },
  {
    name: 'Storeys',
    url: 'https://storeys.com/',
    category: 'Global / Overseas • Canada Urban Housing',
    description: 'Canadian housing policy, pre-construction developments, and urban planning.',
    isEnabled: true,
  },
  {
    name: 'RealEstate.com.au News',
    url: 'https://www.realestate.com.au/news/',
    category: 'Global / Overseas • Australia Housing',
    description: 'Sydney, Melbourne, Brisbane, and Perth residential property market coverage.',
    isEnabled: true,
  },
  {
    name: 'ArchDaily',
    url: 'https://www.archdaily.com/',
    category: 'Global / Overseas • Global Architecture & Urbanism',
    description: 'Global landmark architecture, sustainable urban masterplans, and green building design.',
    isEnabled: true,
  },
  {
    name: 'Dezeen Architecture',
    url: 'https://www.dezeen.com/architecture/',
    category: 'Global / Overseas • Design & Sustainable Cities',
    description: 'Global urban architecture, timber towers, and smart city infrastructure design.',
    isEnabled: true,
  },
  {
    name: 'Bangkok Post Property',
    url: 'https://www.bangkokpost.com/property',
    category: 'Global / Overseas • Thailand & ASEAN',
    description: 'Bangkok condominium, industrial estate, and Southeast Asian property market trends.',
    isEnabled: true,
  },
  {
    name: 'The Straits Times Property',
    url: 'https://www.straitstimes.com/business/property',
    category: 'Global / Overseas • Singapore & ASEAN',
    description: 'Singapore HDB, private condo launches, cooling measures, and S-REIT updates.',
    isEnabled: true,
  },
  {
    name: 'Property24 South Africa',
    url: 'https://www.property24.com/articles',
    category: 'Global / Overseas • Africa Property',
    description: 'Cape Town, Johannesburg, and African residential and commercial property market news.',
    isEnabled: true,
  },
];

// Compact verified tuples: [name, url, category, description]
const EXTRA_VERIFIED_SOURCE_TUPLES: Array<[string, string, string, string]> = [
  // Indian Municipal, Metro Rail, Urban Infra & Additional State RERA Portals
  ['Chhattisgarh RERA', 'https://rera.cgstate.gov.in/', 'India Regional • Chhattisgarh RERA', 'Official Chhattisgarh RERA portal for Raipur, Bilaspur, and Durg projects.'],
  ['Jharkhand RERA (JHARERA)', 'https://jharera.jharkhand.gov.in/', 'India Regional • Jharkhand RERA', 'Official Jharkhand RERA portal covering Ranchi, Jamshedpur, and Dhanbad.'],
  ['Uttarakhand RERA', 'https://www.uhuda.org.in/', 'India Regional • Uttarakhand RERA', 'Official Uttarakhand real estate regulatory authority for Dehradun and Haridwar.'],
  ['Himachal Pradesh RERA', 'https://hprera.nic.in/', 'India Regional • Himachal RERA', 'Official Himachal Pradesh RERA portal for Shimla, Solan, and Kangra.'],
  ['Goa RERA', 'https://rera.goa.gov.in/', 'India Regional • Goa RERA', 'Official Goa RERA regulatory portal for North and South Goa projects.'],
  ['Assam RERA', 'https://rera.assam.gov.in/', 'India Regional • Assam RERA', 'Official Assam RERA portal covering Guwahati and state housing projects.'],
  ['Chandigarh RERA', 'https://rera.chd.gov.in/', 'India Regional • Chandigarh RERA', 'Official Chandigarh UT Real Estate Regulatory Authority portal.'],
  ['Jammu & Kashmir RERA', 'https://rera.jk.gov.in/', 'India Regional • J&K RERA', 'Official Jammu and Kashmir RERA portal for Srinagar and Jammu projects.'],
  ['MMRDA (Mumbai Metropolitan Authority)', 'https://mmrda.maharashtra.gov.in/', 'India Regional • Mumbai Infra & Metro', 'Mumbai Metropolitan Region Development Authority metro lines, MTHL, and regional master plans.'],
  ['BMC (Brihanmumbai Municipal Corp)', 'https://portal.mcgm.gov.in/', 'India Regional • Mumbai Civic & Building', 'Mumbai building approvals, property tax, and civic infrastructure updates.'],
  ['BBMP (Bruhat Bengaluru Mahanagara Palike)', 'https://bbmp.gov.in/', 'India Regional • Bengaluru Civic & Khata', 'Bengaluru municipal corporation e-Khata, property tax, and urban roads.'],
  ['GHMC (Greater Hyderabad Municipal Corp)', 'https://www.ghmc.gov.in/', 'India Regional • Hyderabad Civic & Infra', 'Hyderabad municipal building permissions, flyovers, and property tax portal.'],
  ['Greater Chennai Corporation', 'https://www.chennaicorporation.gov.in/', 'India Regional • Chennai Civic & Infra', 'Chennai municipal zoning, stormwater drains, and urban property services.'],
  ['MCD (Municipal Corporation of Delhi)', 'https://mcdonline.nic.in/', 'India Regional • Delhi Municipal & Tax', 'Delhi municipal property tax, building plans, and civic infrastructure.'],
  ['PMC (Pune Municipal Corporation)', 'https://www.pmc.gov.in/', 'India Regional • Pune Civic & DP', 'Pune Municipal Corporation development plan, metro feeder, and property updates.'],
  ['PMRDA (Pune Metropolitan Authority)', 'https://www.pmrda.gov.in/', 'India Regional • Pune Ring Road & Townships', 'Pune Metropolitan Region Development Authority ring road and TP schemes.'],
  ['AMC (Ahmedabad Municipal Corp)', 'https://ahmedabadcity.gov.in/', 'India Regional • Ahmedabad Civic & Town Planning', 'Ahmedabad urban planning, Sabarmati riverfront, and civic works.'],
  ['SMC (Surat Municipal Corporation)', 'https://www.suratmunicipal.gov.in/', 'India Regional • Surat Smart City & Infra', 'Surat metro, outer ring road, and urban development corporation.'],
  ['Noida Authority', 'https://noidaauthorityonline.in/', 'India Regional • Noida Land & Group Housing', 'New Okhla Industrial Development Authority plot allotments and group housing dues.'],
  ['Greater Noida Authority', 'https://www.greaternoidaauthority.in/', 'India Regional • Greater Noida & Jewar Belt', 'Greater Noida industrial, residential, and data center land allotments.'],
  ['YEIDA (Yamuna Expressway Authority)', 'https://www.yamunaexpresswayauthority.com/', 'India Regional • Jewar Airport & Film City', 'Yamuna Expressway Industrial Development Authority Jewar airport corridor updates.'],
  ['GMADA (Greater Mohali Authority)', 'https://gmada.gov.in/', 'India Regional • Mohali & Aerotropolis', 'Greater Mohali Area Development Authority Aerotropolis and township schemes.'],
  ['DMRC (Delhi Metro Rail Corp)', 'https://www.delhimetrorail.com/', 'India National • Metro Transit Corridors', 'Delhi NCR metro Phase IV corridors and transit-oriented development.'],
  ['BMRCL (Namma Metro Bengaluru)', 'https://english.bmrc.co.in/', 'India Regional • Bengaluru Metro Corridors', 'Bengaluru Metro rail expansions impacting Whitefield, Electronics City, and Airport corridors.'],
  ['CMRL (Chennai Metro Rail)', 'https://chennaimetrorail.org/', 'India Regional • Chennai Metro Phase II', 'Chennai Metro Phase II lines and transit-oriented real estate corridors.'],
  ['HMRL (Hyderabad Metro Rail)', 'https://hmrl.co.in/', 'India Regional • Hyderabad Metro Expansion', 'Hyderabad Airport Express and Old City metro corridor announcements.'],
  ['GIFT City Gujarat', 'https://www.giftgujarat.in/', 'India Regional • GIFT City IFSC Towers', 'Gujarat International Finance Tec-City commercial towers and IFSC realty updates.'],
  ['NBCC (India) Limited', 'https://www.nbccindia.in/', 'India National • PSU Redevelopment & Infra', 'Government redevelopment projects, Amrapali completion, and PSU land monetization.'],
  ['HUDCO', 'https://www.hudco.org.in/', 'India National • Housing & Urban Finance', 'Housing and Urban Development Corporation infrastructure and affordable housing finance.'],
  ['National Housing Bank (NHB)', 'https://nhb.org.in/', 'India National • Housing Finance & RESIDEX', 'NHB RESIDEX housing price index and housing finance company regulation.'],
  ['RBI (Reserve Bank of India)', 'https://www.rbi.org.in/', 'India National • Repo Rate & Home Loans', 'Monetary policy, repo rate decisions, and housing loan regulatory circulars.'],
  ['SEBI', 'https://www.sebi.gov.in/', 'India National • REITs, SM REITs & InvITs', 'Securities and Exchange Board of India REIT, SM REIT, and InvIT regulations.'],
  ['IBBI (Insolvency & Bankruptcy Board)', 'https://ibbi.gov.in/', 'India National • Real Estate IBC & Resolution', 'Real estate insolvency resolution frameworks and stalled project regulations.'],
  ['Ministry of Road Transport (MoRTH)', 'https://morth.nic.in/', 'India National • Bharatmala & Expressways', 'National highway and expressway corridors driving regional land appreciation.'],
  ['Invest India Real Estate', 'https://www.investindia.gov.in/sector/real-estate', 'India National • FDI & Industrial Parks', 'National investment promotion agency tracking real estate FDI and industrial corridors.'],
  ['India Brand Equity Foundation (IBEF)', 'https://www.ibef.org/industry/real-estate-india', 'India National • Sector Research & Data', 'Indian real estate market size, institutional inflows, and urban growth data.'],
  // Indian Business, Legal, Regional & Property News Websites
  ['Mid-Day Mumbai', 'https://www.mid-day.com/mumbai/mumbai-news', 'India Regional • Mumbai Realty & Redevelopment', 'Mumbai SRA redevelopment, coastal road, and local housing news.'],
  ['Free Press Journal', 'https://www.freepressjournal.in/mumbai', 'India Regional • Mumbai & Indore Realty', 'Mumbai, Pune, and Indore civic infrastructure and property updates.'],
  ['Deccan Chronicle', 'https://www.deccanchronicle.com/', 'India Regional • Hyderabad, Chennai, Bengaluru', 'South India metropolitan infrastructure, lakes, zoning, and housing news.'],
  ['OdishaTV', 'https://odishatv.in/', 'India Regional • Bhubaneswar & Odisha', 'Bhubaneswar metro, Puri corridor, and Odisha industrial park updates.'],
  ['Ahmedabad Mirror', 'https://www.ahmedabadmirror.com/', 'India Regional • Ahmedabad & Gandhinagar', 'Ahmedabad civic planning, AUDA zoning, and real estate developments.'],
  ['Mumbai Mirror', 'https://mumbaimirror.indiatimes.com/', 'India Regional • Mumbai Civic & Housing', 'Mumbai housing societies, MHADA, and metro infrastructure reporting.'],
  ['Maharashtra Times', 'https://maharashtratimes.com/', 'India Regional • Maharashtra & MMR', 'Mumbai, Thane, Navi Mumbai, and Nashik urban development news.'],
  ['Navbharat Times', 'https://navbharattimes.indiatimes.com/', 'India Regional • Delhi NCR & UP', 'Noida, Ghaziabad, Gurugram, and Delhi housing and circle rate coverage.'],
  ['Mathrubhumi', 'https://english.mathrubhumi.com/', 'India Regional • Kerala Cities & Infra', 'Kochi, Thiruvananthapuram, and Kozhikode civic and Vizhinjam port corridor news.'],
  ['Onmanorama', 'https://www.onmanorama.com/news/business.html', 'India Regional • Kerala Business & Realty', 'Kerala commercial complexes, IT parks, and NRI housing investment trends.'],
  ['Greater Kashmir', 'https://www.greaterkashmir.com/', 'India Regional • Srinagar & Kashmir', 'Srinagar smart city, ring road, and Kashmir urban infrastructure reporting.'],
  ['The Sentinel Assam', 'https://www.sentinelassam.com/', 'India Regional • Assam & Northeast', 'Guwahati metro region, Northeast highways, and Assam housing updates.'],
  ['Assam Tribune', 'https://assamtribune.com/', 'India Regional • Assam & Northeast', 'Assam regional development, industrial corridors, and Guwahati civic planning.'],
  ['The Telegraph India', 'https://www.telegraphindia.com/business', 'India National • Eastern India & Kolkata', 'Kolkata, New Town, and Eastern India commercial and industrial real estate.'],
  ['The Tribune India', 'https://www.tribuneindia.com/news/nation', 'India Regional • Punjab, Haryana, Chandigarh', 'Chandigarh Tricity, Mohali, New Chandigarh, and Haryana urban policy.'],
  ['Deccan Herald', 'https://www.deccanherald.com/business', 'India Regional • Karnataka & Bengaluru', 'Bengaluru tech corridors, K-RERA rulings, and Karnataka infrastructure.'],
  ['The Statesman', 'https://www.thestatesman.com/', 'India National • Delhi & Kolkata', 'National urban policy, heritage conservation, and metro city governance.'],
  ['The Pioneer', 'https://www.dailypioneer.com/', 'India National • Policy & State Capitals', 'National capital, UP, Chhattisgarh, and Odisha infrastructure updates.'],
  ['The Asian Age', 'https://www.asianage.com/', 'India National • Metros & Civic Policy', 'Metro urban governance, property tax, and real estate policy briefs.'],
  ['The Wire', 'https://thewire.in/', 'India National • Urban Policy & Land Rights', 'Land acquisition, urban housing rights, and environmental clearance analysis.'],
  ['LiveLaw', 'https://www.livelaw.in/', 'India National • RERA & Property Courts', 'Supreme Court and High Court judgments on RERA, stamp duty, and property law.'],
  ['Bar and Bench', 'https://www.barandbench.com/', 'India National • Legal & NCLT Real Estate', 'NCLT insolvency, RERA appeals, and commercial lease dispute coverage.'],
  ['CNBC-TV18 Real Estate', 'https://www.cnbctv18.com/real-estate/', 'India National • Markets & Developer Earnings', 'Listed developer quarterly earnings, luxury launches, and REIT yields.'],
  ['Zee Business Real Estate', 'https://www.zeebiz.com/real-estate', 'India National • Home Loans & Property', 'Homebuyer tax benefits, circle rates, and NCR/MMR property launches.'],
  ['Forbes India', 'https://www.forbesindia.com/', 'India National • Wealth, Founders & Realty', 'Indian real estate tycoons, institutional funds, and luxury market trends.'],
  ['Realty+', 'https://www.rprealtyplus.com/', 'Property Portal • Indian Realty Media', 'Developer interviews, architecture, retail malls, and Indian realty awards.'],
  ['Magicbricks News', 'https://www.magicbricks.com/blog/', 'Property Portal • Locality & Price Trends', 'City price trends, stamp duty guides, and RERA homebuyer advisories.'],
  ['Housing.com News', 'https://housing.com/news/', 'Property Portal • India Housing Guides', 'Indian real estate news, state land records, and municipal portals.'],
  ['99acres News', 'https://www.99acres.com/articles/', 'Property Portal • Market & Infra Research', 'Locality reviews, metro impact reports, and quarterly Insite price indices.'],
  ['PropTiger News', 'https://www.proptiger.com/guide/', 'Property Portal • Residential Analytics', 'Primary residential sales, launches, and city inventory analysis.'],
  ['Square Yards Insights', 'https://www.squareyards.com/blog/', 'Property Portal • Urban & NRI Realty', 'India and Dubai residential project insights and mortgage guides.'],
  ['NoBroker Times', 'https://www.nobroker.in/blog/', 'Property Portal • Rental & Society Tech', 'Metro rental yields, tenant laws, and gated community trends.'],
  ['PropGuide', 'https://www.propguide.in/', 'Property Portal • Indian Property News', 'Indian residential launches, commercial hubs, and buyer checklists.'],
  ['Track2Realty', 'https://track2realty.com/', 'India National • Consumer & Brand Realty', 'Indian real estate consumer sentiment, brand rankings, and RERA tracking.'],
  ['RealtyNXT', 'https://realtynxt.com/', 'India National • PropTech & Smart Cities', 'Indian proptech startups, construction tech, and digital land records.'],
  ['Construction World India', 'https://www.constructionworld.in/', 'India National • Construction & Infra', 'EPC contracts, smart cities, cement/steel demand, and highway projects.'],
  ['Infrastructure Today', 'https://www.infrastructuretoday.co.in/', 'India National • Ports, Airports & Rail', 'Indian airports, logistics parks, industrial corridors, and PPP projects.'],
  ['Indian Infrastructure', 'https://indianinfrastructure.com/', 'India National • Core Infra & Urban Transit', 'Metro rail, water infrastructure, power, and urban transport policy.'],
  ['Projects Today', 'https://www.projectstoday.com/', 'India National • Capex & Project Tracking', 'New Indian township, industrial park, and commercial capex announcements.'],
  ['Embassy Office Parks REIT', 'https://www.embassyofficeparks.com/', 'India National • Listed Office REIT', 'Grade-A commercial office parks across Bengaluru, Mumbai, Pune, and NCR.'],
  ['Mindspace Business Parks REIT', 'https://www.mindspacereit.com/', 'India National • Listed Office REIT', 'Institutional commercial office leasing across Hyderabad, Mumbai, Pune, and Chennai.'],
  ['Brookfield India REIT', 'https://www.brookfieldindiareit.in/', 'India National • Listed Office REIT', 'Institutional Grade-A office campuses across Gurugram, Noida, Mumbai, and Kolkata.'],
  ['Nexus Select Trust', 'https://www.nexusselecttrust.com/', 'India National • Listed Retail REIT', 'India urban retail malls and consumption center performance.'],
  ['Liases Foras', 'https://www.liasesforas.com/', 'India National • Non-Broking Realty Research', 'Indian real estate valuation, unsold stock, and mortgage data analytics.'],
  ['Dinamani', 'https://www.dinamani.com/', 'India Regional • Tamil Nadu & Puducherry', 'Tamil Nadu district municipal projects, highways, and regional news.'],
  ['Vikatan', 'https://www.vikatan.com/', 'India Regional • Tamil Nadu Civic & Realty', 'Chennai and Tamil Nadu urban planning, land, and civic features.'],
  ['Andhrajyothy', 'https://www.andhrajyothy.com/', 'India Regional • Andhra & Telangana', 'Amaravati, Visakhapatnam, and Hyderabad infrastructure reporting.'],
  ['Namasthe Telangana', 'https://www.ntnews.com/', 'India Regional • Telangana Districts', 'Telangana regional development, HMDA, and industrial corridors.'],
  ['Kannada Prabha', 'https://www.kannadaprabha.com/', 'India Regional • Karnataka Districts', 'Karnataka state highways, industrial estates, and Bengaluru metro news.'],
  ['Udayavani', 'https://www.udayavani.com/', 'India Regional • Coastal Karnataka', 'Mangaluru, Udupi, and coastal Karnataka infrastructure and port news.'],
  ['Sandesh', 'https://sandesh.com/', 'India Regional • Gujarat Districts', 'Gujarat smart cities, DMIC corridor, and district urban growth.'],
  ['NaiDunia', 'https://www.naidunia.com/', 'India Regional • Madhya Pradesh & CG', 'Indore, Bhopal, Gwalior, and Raipur municipal and metro updates.'],
  ['Punjab Kesari', 'https://www.punjabkesari.in/', 'India Regional • Punjab, Haryana, HP', 'North Indian housing boards, highways, and municipal developments.'],
  ['Bartaman Patrika', 'https://bartamanpatrika.com/', 'India Regional • West Bengal Districts', 'West Bengal district civic infrastructure and urban development.'],
  ['Sangbad Pratidin', 'https://www.sangbadpratidin.in/', 'India Regional • Kolkata & Bengal', 'Kolkata metro expansions, Rajarhat New Town, and realty news.'],
  ['Live Hindustan', 'https://www.livehindustan.com/', 'India Regional • UP, Bihar, Jharkhand, UK', 'Hindi belt smart cities, expressways, and district development news.'],
  ['Tarun Bharat', 'https://www.tarunbharat.com/', 'India Regional • Maharashtra & Belagavi', 'Kolhapur, Belagavi, Konkan, and Western Maharashtra land & infra news.'],
  ['Pudhari', 'https://pudhari.news/', 'India Regional • Western & Southern Maharashtra', 'Kolhapur, Sangli, Satara, and Pune urban infrastructure updates.'],
  ['Imphal Free Press', 'https://www.ifp.co.in/', 'India Regional • Manipur', 'Imphal smart city, northeast rail links, and state infrastructure.'],
  ['Eastern Mirror Nagaland', 'https://easternmirrornagaland.com/', 'India Regional • Nagaland', 'Kohima, Dimapur urban development and highway connectivity.'],
  ['Kashmir Monitor', 'https://www.thekashmirmonitor.net/', 'India Regional • Jammu & Kashmir', 'Kashmir civic planning, housing, and highway infrastructure news.'],
  ['TaxGuru Property & GST', 'https://taxguru.in/', 'India National • Property Tax & GST', 'Real estate GST rulings, capital gains exemptions, and stamp duty law.'],
  // North America Real Estate, REITs, Mortgage & Commercial Publications
  ['National Association of Realtors', 'https://www.nar.realtor/newsroom', 'Global / Overseas • US Housing Data', 'US existing-home sales, pending home sales, and commercial real estate reports.'],
  ['Inman News', 'https://www.inman.com/', 'Global / Overseas • US Residential Brokerage', 'US residential brokerage, MLS policy, PropTech, and housing market news.'],
  ['Mortgage News Daily', 'https://www.mortgagenewsdaily.com/', 'Global / Overseas • US Mortgage Rates', 'Daily US 30-year fixed mortgage rates, MBS yields, and Fed rate analysis.'],
  ['National Mortgage News', 'https://www.nationalmortgagenews.com/', 'Global / Overseas • US Mortgage Finance', 'US residential lending, servicing, and housing finance policy.'],
  ['Scotsman Guide', 'https://www.scotsmanguide.com/news/', 'Global / Overseas • US Commercial & Residential Lending', 'US residential and commercial mortgage origination trends.'],
  ['Realtor.com News', 'https://www.realtor.com/news/', 'Property Portal • US Housing Insights', 'US housing inventory, median listing prices, and market forecasts.'],
  ['RealTrends', 'https://www.realtrends.com/', 'Global / Overseas • US Brokerage Analytics', 'US residential brokerage rankings, M&A, and market share reports.'],
  ['CoreLogic Insights', 'https://www.corelogic.com/intelligence/', 'Global / Overseas • US Property Analytics', 'US home price index, climate risk, and mortgage delinquency analytics.'],
  ['Green Street News', 'https://www.greenstreet.com/insights', 'Global / Overseas • Global REIT & Commercial Research', 'Institutional REIT pricing, cap rates, and commercial property sector research.'],
  ['TreppTalk', 'https://www.trepp.com/trepptalk', 'Global / Overseas • CMBS & Commercial Debt', 'US and European CMBS delinquency rates, office valuations, and CRE debt.'],
  ['LoopNet Insights', 'https://www.loopnet.com/learn/', 'Global / Overseas • US Commercial Leasing', 'Commercial real estate leasing guides, cap rates, and asset classes.'],
  ['CoStar News', 'https://www.costar.com/article', 'Global / Overseas • Global Commercial Data', 'Global office, industrial, retail, and hospitality commercial transactions.'],
  ['Mansion Global', 'https://www.mansionglobal.com/', 'Global / Overseas • Ultra-Prime Luxury', 'Global prime luxury residential sales across New York, London, Dubai, and Hong Kong.'],
  ['UrbanTurf', 'https://dc.urbanturf.com/', 'Global / Overseas • Washington DC Realty', 'Washington DC metropolitan residential development and zoning news.'],
  ['Crain\'s New York Real Estate', 'https://www.crainsnewyork.com/real-estate', 'Global / Overseas • NYC Commercial & Residential', 'Manhattan and outer-borough commercial leasing, zoning, and office conversions.'],
  ['Crain\'s Chicago Business', 'https://www.chicagobusiness.com/commercial-real-estate', 'Global / Overseas • Chicago Commercial', 'Chicago Loop office, industrial logistics, and multifamily developments.'],
  ['Los Angeles Times Real Estate', 'https://www.latimes.com/business/real-estate', 'Global / Overseas • California Housing', 'Southern California housing supply, mansion tax, and prime sales.'],
  ['Boston Globe Real Estate', 'https://www.bostonglobe.com/business/real-estate/', 'Global / Overseas • Boston & Life Sciences', 'Greater Boston life-sciences labs, housing, and commercial development.'],
  ['Miami Herald Real Estate', 'https://www.miamiherald.com/news/business/real-estate-news/', 'Global / Overseas • South Florida Luxury', 'Miami luxury condos, international buyers, and Brickell office towers.'],
  ['Architectural Digest', 'https://www.architecturaldigest.com/', 'Global / Overseas • Architecture & Design', 'Global residential architecture, interior design, and landmark buildings.'],
  ['Architizer Journal', 'https://architizer.com/blog/', 'Global / Overseas • Architecture & Building Tech', 'Global architectural firms, sustainable materials, and urban design.'],
  ['Metropolis Magazine', 'https://metropolismag.com/', 'Global / Overseas • Sustainable Interiors & Cities', 'Net-zero commercial buildings, adaptive reuse, and urban design.'],
  ['The Architect\'s Newspaper', 'https://www.archpaper.com/', 'Global / Overseas • North America Architecture', 'Urban planning, tall buildings, civic architecture, and zoning.'],
  ['Engineering News-Record (ENR)', 'https://www.enr.com/', 'Global / Overseas • Global Construction & EPC', 'Global megaprojects, engineering contractors, and construction costs.'],
  ['BiggerPockets News', 'https://www.biggerpockets.com/blog', 'Global / Overseas • US Rental & Multifamily', 'US residential rental yields, BRRRR strategies, and housing economics.'],
  ['The Globe and Mail Real Estate', 'https://www.theglobeandmail.com/real-estate/', 'Global / Overseas • Canada National Housing', 'Canadian mortgage rules, Toronto/Vancouver housing, and foreign buyer bans.'],
  ['Toronto Star Real Estate', 'https://www.thestar.com/real-estate.html', 'Global / Overseas • Greater Toronto Realty', 'Toronto condo market, transit-oriented housing, and rent control news.'],
  ['Vancouver Sun Real Estate', 'https://vancouversun.com/category/homes/', 'Global / Overseas • Vancouver & BC Realty', 'Metro Vancouver housing density, land values, and commercial towers.'],
  ['Fannie Mae Research', 'https://www.fanniemae.com/research-and-insights', 'Global / Overseas • US Housing Forecast', 'US mortgage originations, home price outlook, and housing sentiment index.'],
  ['Freddie Mac Research', 'https://www.freddiemac.com/research', 'Global / Overseas • US Mortgage Market', 'Primary mortgage market survey and multifamily market outlook.'],
  ['CBRE Global Research', 'https://www.cbre.com/insights', 'Global / Overseas • Global Commercial Advisory', 'Global office occupancy, data centers, logistics, and capital markets.'],
  ['JLL Global Research', 'https://www.jll.com/en/trends-and-insights', 'Global / Overseas • Global Real Estate Research', 'Global transparent real estate index, AI in buildings, and leasing trends.'],
  ['Knight Frank Global', 'https://www.knightfrank.com/research', 'Global / Overseas • The Wealth Report', 'Global prime international residential index and ultra-high-net-worth flows.'],
  ['Savills Global', 'https://www.savills.com/insight-and-opinion/savills-news.aspx', 'Global / Overseas • Global Savills Research', 'Cross-border commercial capital, prime residential, and logistics hubs.'],
  ['Colliers Global', 'https://www.colliers.com/en/research', 'Global / Overseas • Global Capital Markets', 'Global commercial property cap rates, industrial, and retail trends.'],
  ['Cushman & Wakefield Global', 'https://www.cushmanwakefield.com/en/insights', 'Global / Overseas • Global MarketBeats', 'Global office, industrial, and retail vacancy and rent benchmarks.'],
  ['Walker & Dunlop', 'https://www.walkerdunlop.com/insights', 'Global / Overseas • US Multifamily Debt', 'US multifamily financing, agency lending, and commercial capital markets.'],
  ['Marcus & Millichap', 'https://www.marcusmillichap.com/research', 'Global / Overseas • US Investment Sales', 'North American commercial investment sales and sector research briefs.'],
  // UK & Europe Real Estate Publications
  ['Zoopla News', 'https://www.zoopla.co.uk/discover/property-news/', 'Global / Overseas • UK Housing Market', 'UK house price index, buyer demand, and regional rental trends.'],
  ['OnTheMarket News', 'https://www.onthemarket.com/content/', 'Global / Overseas • UK Residential', 'UK property sentiment index and regional residential market reports.'],
  ['British Property Federation', 'https://bpf.org.uk/our-work/news/', 'Global / Overseas • UK Commercial Policy', 'UK build-to-rent, commercial lease reform, and regeneration policy.'],
  ['React News', 'https://reactnews.com/', 'Global / Overseas • UK & European CRE', 'European commercial real estate deals, private equity, and debt news.'],
  ['Place North West', 'https://www.placenorthwest.co.uk/', 'Global / Overseas • Manchester & UK North', 'Manchester, Liverpool, and Northern UK regeneration and office towers.'],
  ['Construction Enquirer', 'https://www.constructionenquirer.com/', 'Global / Overseas • UK Construction', 'UK contractor awards, infrastructure pipelines, and building safety.'],
  ['Building UK', 'https://www.building.co.uk/', 'Global / Overseas • UK Building & Infra', 'UK housing targets, planning reform, and commercial construction.'],
  ['Architects\' Journal', 'https://www.architectsjournal.co.uk/', 'Global / Overseas • UK Architecture', 'UK urban design, net-zero retrofits, and RIBA awards.'],
  ['RIBA Journal', 'https://www.ribaj.com/', 'Global / Overseas • Royal Institute of British Architects', 'Architectural practice, building regulations, and urban housing design.'],
  ['Evening Standard Homes & Property', 'https://www.standard.co.uk/homesandproperty', 'Global / Overseas • London Residential', 'London prime boroughs, new developments, and commuter belt housing.'],
  ['The Guardian Property', 'https://www.theguardian.com/money/property', 'Global / Overseas • UK Housing & Policy', 'UK housing affordability, leasehold reform, and mortgage market news.'],
  ['The Telegraph Property', 'https://www.telegraph.co.uk/property/', 'Global / Overseas • UK Prime & Country', 'UK prime residential, stamp duty, and commercial property trends.'],
  ['City A.M. Property', 'https://www.cityam.com/category/property/', 'Global / Overseas • London Commercial & City', 'City of London skyscrapers, Canary Wharf, and UK REITs.'],
  ['Irish Times Property', 'https://www.irishtimes.com/property/', 'Global / Overseas • Ireland Commercial & Housing', 'Dublin office market, Irish residential supply, and planning news.'],
  ['Daft.ie Property News', 'https://www.daft.ie/blog', 'Global / Overseas • Ireland House Price Reports', 'Quarterly Irish rental and house price indices across Dublin and regions.'],
  ['Immobilien Zeitung', 'https://www.iz.de/', 'Global / Overseas • Germany Real Estate', 'German commercial and residential real estate transactions and funds.'],
  ['Handelsblatt Real Estate', 'https://www.handelsblatt.com/finanzen/immobilien/', 'Global / Overseas • Germany Markets', 'Berlin, Munich, Frankfurt commercial property and European rate impacts.'],
  ['Business Immo', 'https://www.businessimmo.com/', 'Global / Overseas • France Commercial Realty', 'Paris La Défense, Greater Paris Express, and French institutional deals.'],
  ['SeLoger Edito', 'https://edito.seloger.com/', 'Global / Overseas • France Residential', 'French residential prices, energy performance rules, and mortgage rates.'],
  ['Idealista News Spain', 'https://www.idealista.com/news/', 'Global / Overseas • Spain Property & Tourism', 'Madrid, Barcelona, Malaga housing prices, Golden Visa, and rental laws.'],
  ['Idealista News Italy', 'https://www.idealista.it/news/', 'Global / Overseas • Italy Property', 'Milan, Rome, and Italian residential and hospitality real estate.'],
  ['Idealista News Portugal', 'https://www.idealista.pt/news/', 'Global / Overseas • Portugal Property', 'Lisbon, Porto, and Algarve real estate market trends and regulations.'],
  ['PropertyEU', 'https://propertyeu.info/', 'Global / Overseas • Pan-European CRE', 'Cross-border European real estate investment, logistics, and offices.'],
  ['Real Estate Capital Europe', 'https://www.recapitalnews.com/', 'Global / Overseas • European CRE Debt', 'European real estate lending, bank financing, and debt funds.'],
  ['Nordic Property News', 'https://www.nordicpropertynews.com/', 'Global / Overseas • Stockholm, Oslo, Copenhagen', 'Nordic commercial real estate deals, logistics, and listed property firms.'],
  ['Property Forum', 'https://www.property-forum.eu/', 'Global / Overseas • Central & Eastern Europe', 'Warsaw, Prague, Budapest, and Bucharest industrial and office markets.'],
  ['DutchNews Property', 'https://www.dutchnews.nl/news/category/housing/', 'Global / Overseas • Amsterdam & Netherlands', 'Dutch housing policy, Amsterdam office market, and rent regulation.'],
  // Middle East & Africa Real Estate & Mega-Projects
  ['Dubai Land Department (DLD)', 'https://dubailand.gov.ae/', 'Global / Overseas • Dubai Registry', 'Official Dubai real estate regulatory and transaction benchmark portal.'],
  ['Emaar Properties News', 'https://properties.emaar.com/en/news/', 'Global / Overseas • Dubai Master Developments', 'Downtown Dubai, Dubai Creek Harbour, and UAE master-planned communities.'],
  ['Aldar Properties', 'https://www.aldar.com/en/news-and-media', 'Global / Overseas • Abu Dhabi Real Estate', 'Abu Dhabi Yas Island, Saadiyat Island, and commercial investments.'],
  ['Construction Week Middle East', 'https://www.constructionweekonline.com/', 'Global / Overseas • GCC Giga-Projects', 'NEOM, Saudi Vision 2030, UAE rail, and Middle East mega-developments.'],
  ['MEED (Middle East Economic Digest)', 'https://www.meed.com/', 'Global / Overseas • MENA Infrastructure & Projects', 'GCC sovereign infrastructure, urban transit, and construction tenders.'],
  ['Arab News Business', 'https://www.arabnews.com/economy', 'Global / Overseas • Saudi Arabia & GCC', 'Riyadh housing, Diriyah, Red Sea Global, and Saudi real estate reform.'],
  ['Saudi Gazette Business', 'https://saudigazette.com.sa/Business', 'Global / Overseas • Saudi Arabia Markets', 'Saudi foreign ownership rules, Riyadh Expo 2030, and giga-projects.'],
  ['Bayut (MyBayut)', 'https://www.bayut.com/mybayut/', 'Global / Overseas • UAE Market Reports', 'Dubai and Abu Dhabi quarterly sales, rental yield, and community guides.'],
  ['The Peninsula Qatar', 'https://thepeninsulaqatar.com/business', 'Global / Overseas • Doha & Qatar Realty', 'Lusail City, The Pearl, and Qatar commercial real estate updates.'],
  ['Gulf Times Business', 'https://www.gulf-times.com/business', 'Global / Overseas • Qatar & GCC', 'Qatar infrastructure, hospitality, and commercial property market news.'],
  ['Times of Oman Business', 'https://timesofoman.com/business', 'Global / Overseas • Muscat & Oman Realty', 'Oman Integrated Tourism Complexes and Sultan Haitham City updates.'],
  ['Ahram Online Business', 'https://english.ahram.org.eg/News/Business/3.aspx', 'Global / Overseas • Cairo & Egypt Infra', 'Egypt New Administrative Capital, Ras El-Hekma, and Red Sea projects.'],
  ['BusinessDay South Africa', 'https://www.businesslive.co.za/bd/companies/property/', 'Global / Overseas • South Africa REITs', 'Johannesburg, Cape Town, and JSE-listed South African REIT coverage.'],
  ['Private Property South Africa', 'https://www.privateproperty.co.za/advice/news', 'Global / Overseas • South Africa Housing', 'Western Cape semigration, prime rates, and residential developments.'],
  ['Business Daily Africa', 'https://www.businessdailyafrica.com/bd/corporate/companies', 'Global / Overseas • Nairobi & East Africa', 'Kenya affordable housing, Nairobi commercial towers, and infra bonds.'],
  ['Nairametrics Real Estate', 'https://nairametrics.com/category/real-estate/', 'Global / Overseas • Lagos & West Africa', 'Lagos Eko Atlantic, Lekki corridor, and Nigerian housing finance.'],
  // Asia-Pacific (Singapore, HK, Japan, Korea, Australia, NZ, ASEAN)
  ['EdgeProp Singapore', 'https://www.edgeprop.sg/property-news', 'Global / Overseas • Singapore Property', 'Singapore GLS land tenders, en-bloc sales, condo launches, and HDB resale.'],
  ['EdgeProp Malaysia', 'https://www.edgeprop.my/news', 'Global / Overseas • Kuala Lumpur & Johor', 'Kuala Lumpur, Penang, and Johor-Singapore SEZ property developments.'],
  ['The Business Times Singapore', 'https://www.businesstimes.com.sg/property', 'Global / Overseas • Singapore & S-REITs', 'S-REIT capital raising, prime Good Class Bungalows, and APAC offices.'],
  ['CNA Business Property', 'https://www.channelnewsasia.com/business', 'Global / Overseas • Singapore & Asia', 'Singapore housing policy, cooling measures, and regional urban infra.'],
  ['99.co Singapore', 'https://www.99.co/singapore/insider', 'Property Portal • Singapore Insider', 'Singapore HDB BTO launches, condo price trends, and mortgage guides.'],
  ['URA Singapore', 'https://www.ura.gov.sg/Corporate/Media-Room', 'Global / Overseas • Singapore Master Plan', 'Urban Redevelopment Authority Singapore land sales and quarterly price index.'],
  ['The Star Property Malaysia', 'https://www.thestar.com.my/business/property', 'Global / Overseas • Malaysia Realty', 'Malaysian listed developers, RTS Link Johor, and affordable housing.'],
  ['New Straits Times Property', 'https://www.nst.com.my/property', 'Global / Overseas • Malaysia Property', 'Klang Valley commercial towers, industrial parks, and Penang infra.'],
  ['Hong Kong Economic Journal', 'https://www.hkej.com/', 'Global / Overseas • Hong Kong Property', 'Hong Kong residential land auctions, Central offices, and REITs.'],
  ['The Standard HK Property', 'https://www.thestandard.com.hk/sections-news-list/finance/', 'Global / Overseas • Hong Kong & Greater Bay', 'Hong Kong private housing launches and Northern Metropolis plans.'],
  ['Japan Property Central', 'https://japanpropertycentral.com/', 'Global / Overseas • Tokyo & Japan Realty', 'Tokyo condominium prices, Osaka Expo corridors, and foreign buyer guides.'],
  ['Korea Herald Business', 'https://www.koreaherald.com/Business', 'Global / Overseas • Seoul & Korea Realty', 'Seoul Gangnam housing, jeonse market, and Korean data center deals.'],
  ['Korea Times Economy', 'https://www.koreatimes.co.kr/www/biz/biz_list.html', 'Global / Overseas • South Korea Economy', 'Korean construction firms, project financing, and urban redevelopment.'],
  ['Pulse by Maeil Business', 'https://pulsenews.co.kr/', 'Global / Overseas • Korea Capital & Infra', 'Korean institutional real estate funds and overseas REIT investments.'],
  ['Jakarta Post Business', 'https://www.thejakartapost.com/business', 'Global / Overseas • Indonesia & Nusantara', 'Jakarta commercial towers, Nusantara capital construction, and industrial estates.'],
  ['VnExpress Real Estate', 'https://e.vnexpress.net/news/business/property', 'Global / Overseas • Ho Chi Minh & Hanoi', 'Vietnam Land Law reform, industrial parks, and urban condo markets.'],
  ['Vietnam Investment Review', 'https://vir.com.vn/real-estate/', 'Global / Overseas • Vietnam Industrial & FDI', 'Vietnam industrial real estate, resorts, and FDI manufacturing zones.'],
  ['BusinessWorld Philippines', 'https://www.bworldonline.com/property/', 'Global / Overseas • Manila & Philippines', 'Metro Manila BPO offices, POGO transitions, and Philippine REITs.'],
  ['Australian Financial Review Property', 'https://www.afr.com/property', 'Global / Overseas • Australia Commercial & REITs', 'Sydney and Melbourne commercial towers, A-REITs, and build-to-rent.'],
  ['The Urban Developer', 'https://www.theurbandeveloper.com/', 'Global / Overseas • Australia & NZ Development', 'Australian and New Zealand urban infill, rezoning, and construction news.'],
  ['Sydney Morning Herald Property', 'https://www.smh.com.au/property', 'Global / Overseas • Sydney & NSW Housing', 'Sydney auction clearance rates, RBA rates, and NSW housing targets.'],
  ['OneRoof New Zealand', 'https://www.oneroof.co.nz/news', 'Global / Overseas • Auckland & NZ Housing', 'Auckland and Wellington house values, OCR rates, and zoning rules.'],
  ['Interest.co.nz Property', 'https://www.interest.co.nz/property', 'Global / Overseas • New Zealand Mortgages', 'New Zealand mortgage rates, building consents, and housing affordability.'],
  // Indian Industrial Corridors, Housing Boards, Smart Cities & Regional Outlets
  ['MIDC Maharashtra', 'https://www.midcindia.org/', 'India Regional • Maharashtra Industrial Parks', 'Maharashtra Industrial Development Corporation land allotments and data center parks.'],
  ['KIADB Karnataka', 'https://kiadb.karnataka.gov.in/', 'India Regional • Karnataka Industrial Areas', 'Karnataka Industrial Areas Development Board aerospace, IT, and manufacturing parks.'],
  ['SIPCOT Tamil Nadu', 'https://www.sipcot.tn.gov.in/', 'India Regional • Tamil Nadu Industrial Parks', 'State Industries Promotion Corporation of Tamil Nadu industrial corridors and plots.'],
  ['TIDCO Tamil Nadu', 'https://tidco.com/', 'India Regional • Tamil Nadu Infra & FinTech City', 'Tamil Nadu Industrial Development Corporation corridors and Chennai FinTech City.'],
  ['GIDC Gujarat', 'https://gidc.gujarat.gov.in/', 'India Regional • Gujarat Industrial Estates', 'Gujarat Industrial Development Corporation PCPIR, Dholera, and bulk drug parks.'],
  ['RIICO Rajasthan', 'https://riico.co.in/', 'India Regional • Rajasthan Industrial & DMIC', 'Rajasthan State Industrial Development and Investment Corporation industrial zones.'],
  ['UPSIDA Uttar Pradesh', 'https://www.onlineupsidc.com/', 'India Regional • UP Industrial Corridors', 'Uttar Pradesh State Industrial Development Authority logistics and manufacturing hubs.'],
  ['APIIC Andhra Pradesh', 'https://www.apiic.in/', 'India Regional • Andhra Industrial Parks', 'Andhra Pradesh Industrial Infrastructure Corporation ports, SEZs, and industrial nodes.'],
  ['TGIIC Telangana', 'https://tgiic.telangana.gov.in/', 'India Regional • Telangana Pharma & IT Parks', 'Telangana Industrial Infrastructure Corporation Pharma City and industrial clusters.'],
  ['IDCO Odisha', 'https://idco.in/', 'India Regional • Odisha Industrial Land', 'Odisha Industrial Infrastructure Development Corporation Paradip and Kalinganagar parks.'],
  ['WBIDC West Bengal', 'https://www.wbidc.com/', 'India Regional • Bengal Industrial Parks', 'West Bengal Industrial Development Corporation Silicon Valley Hub and logistics parks.'],
  ['KINFRA Kerala', 'https://kinfra.org/', 'India Regional • Kerala Industrial Parks', 'Kerala Industrial Infrastructure Development Corporation Hi-Tech and food parks.'],
  ['MPIDC Madhya Pradesh', 'https://invest.mp.gov.in/', 'India Regional • MP Industrial Corridors', 'Madhya Pradesh Industrial Development Corporation Pithampur and Ujjain parks.'],
  ['HSVP Haryana (HUDA)', 'https://hsvphry.org.in/', 'India Regional • Haryana Urban Estates', 'Haryana Shahari Vikas Pradhikaran residential plots, e-auctions, and sector planning.'],
  ['PUDA Punjab', 'https://puda.gov.in/', 'India Regional • Punjab Urban Development', 'Punjab Urban Planning and Development Authority Mohali, Ludhiana, and Patiala estates.'],
  ['GDA Ghaziabad', 'https://gdaghaziabad.in/', 'India Regional • Ghaziabad Master Plan & RRTS', 'Ghaziabad Development Authority Master Plan 2031, Indirapuram, and RRTS corridor.'],
  ['LDA Lucknow', 'https://www.ldaonline.co.in/', 'India Regional • Lucknow Townships & Green Corridor', 'Lucknow Development Authority Gomti Nagar, IT City, and residential schemes.'],
  ['JDA Jaipur', 'https://jda.rajasthan.gov.in/', 'India Regional • Jaipur Ring Road & Zoning', 'Jaipur Development Authority residential schemes, ring road, and urban planning.'],
  ['AUDA Ahmedabad', 'https://www.auda.org.in/', 'India Regional • Ahmedabad Urban Ring Road', 'Ahmedabad Urban Development Authority TP schemes and Sardar Patel Ring Road.'],
  ['SUDA Surat', 'https://www.sudaonline.org/', 'India Regional • Surat Urban Development', 'Surat Urban Development Authority DREAM City and outer ring road planning.'],
  ['VMRDA Visakhapatnam', 'https://vmrda.gov.in/', 'India Regional • Visakhapatnam Metro Region', 'Visakhapatnam Metropolitan Region Development Authority coastal corridor and layouts.'],
  ['CRDA Amaravati', 'https://crda.ap.gov.in/', 'India Regional • Amaravati Capital Region', 'Andhra Pradesh Capital Region Development Authority Amaravati masterplan and infra.'],
  ['KMDA Kolkata', 'https://kmda.wb.gov.in/', 'India Regional • Kolkata Metro Region', 'Kolkata Metropolitan Development Authority flyovers, water supply, and urban renewal.'],
  ['HIDCO West Bengal', 'https://www.wbhidcoltd.com/', 'India Regional • New Town Kolkata & Smart City', 'West Bengal Housing Infrastructure Development Corporation New Town and Bengal Silicon Valley.'],
  ['NIT Nagpur', 'https://www.nitnagpur.org/', 'India Regional • Nagpur Metro Region & MIHAN', 'Nagpur Improvement Trust urban planning and Samruddhi corridor infrastructure.'],
  ['NMRDA Nagpur', 'https://nmrda.org/', 'India Regional • Nagpur Metropolitan Authority', 'Nagpur Metropolitan Region Development Authority outer ring road and growth centers.'],
  ['TNHB Tamil Nadu Housing Board', 'https://tnhb.tn.gov.in/', 'India Regional • Tamil Nadu Housing Schemes', 'Tamil Nadu Housing Board affordable housing, MIG/LIG flats, and plot allotments.'],
  ['KHB Karnataka Housing Board', 'https://khb.karnataka.gov.in/', 'India Regional • Karnataka Housing Schemes', 'Karnataka Housing Board Suryanagar and district residential layouts.'],
  ['RHB Rajasthan Housing Board', 'https://rhb.rajasthan.gov.in/', 'India Regional • Rajasthan Housing Schemes', 'Rajasthan Housing Board Jaipur, Jodhpur, and Kota affordable housing projects.'],
  ['MPHB Madhya Pradesh Housing Board', 'https://mphousing.in/', 'India Regional • MP Housing & Infra Board', 'Madhya Pradesh Housing and Infrastructure Development Board residential projects.'],
  ['UP Awas Vikas Parishad', 'https://upavp.in/', 'India Regional • UP Housing & Development', 'Uttar Pradesh Housing and Development Board Lucknow, Agra, and Meerut schemes.'],
  ['CGHB Chhattisgarh Housing Board', 'https://cghb.gov.in/', 'India Regional • Chhattisgarh Housing', 'Chhattisgarh Housing Board Nava Raipur Atal Nagar and state housing projects.'],
  ['Kochi Metro Rail (KMRL)', 'https://kochimetro.org/', 'India Regional • Kochi Metro & Water Metro', 'Kochi Metro Kakkanad InfoPark extension and Water Metro transit corridors.'],
  ['MahaMetro (Pune & Nagpur)', 'https://www.punemetrorail.org/', 'India Regional • Pune & Nagpur Metro', 'Maharashtra Metro Rail Corporation Pune and Nagpur metro extensions.'],
  ['GMRC (Gujarat Metro Rail)', 'https://www.gujaratmetrorail.com/', 'India Regional • Ahmedabad & Surat Metro', 'Gujarat Metro Rail Corporation Ahmedabad-Gandhinagar and Surat metro lines.'],
  ['NCRTC (Namo Bharat RRTS)', 'https://ncrtc.in/', 'India National • Delhi-Meerut RRTS Corridor', 'National Capital Region Transport Corporation high-speed RRTS transit hubs.'],
  ['DFCCIL (Dedicated Freight Corridor)', 'https://dfccil.com/', 'India National • Industrial & Logistics Infra', 'Eastern and Western Dedicated Freight Corridors driving warehousing growth.'],
  ['AAI (Airports Authority of India)', 'https://www.aai.aero/', 'India National • Airport Cities & Regional Hubs', 'Greenfield and brownfield airport expansions boosting tier-2 city realty.'],
  ['Sagarmala (Ports & Coastal Infra)', 'https://sagarmala.gov.in/', 'India National • Port-Led Logistics Parks', 'Ministry of Ports Sagarmala coastal economic zones and maritime logistics.'],
  ['Gati Shakti National Master Plan', 'https://pmgatishakti.gov.in/', 'India National • Multimodal Infrastructure', 'PM Gati Shakti integrated rail, highway, logistics, and industrial park master plan.'],
  // Major Indian Listed Real Estate Developers & Corporate Announcements
  ['DLF Limited', 'https://www.dlf.in/', 'India National • Listed Realty & Luxury', 'DLF residential, Cyber City commercial offices, and Gurugram/NCR launches.'],
  ['Godrej Properties', 'https://www.godrejproperties.com/', 'India National • Listed Realty & Sustainable Homes', 'Godrej Properties residential launches across MMR, NCR, Bengaluru, and Pune.'],
  ['Prestige Group', 'https://www.prestigeconstructions.com/', 'India National • South & MMR Listed Realty', 'Prestige Estates residential townships, Forum malls, and commercial tech parks.'],
  ['Brigade Group', 'https://www.brigadegroup.com/', 'India National • Bengaluru & South Realty', 'Brigade Enterprises residential, World Trade Centers, and hospitality assets.'],
  ['Sobha Limited', 'https://www.sobha.com/', 'India National • Backward-Integrated Realty', 'Sobha residential developments across Bengaluru, NCR, Kerala, and Pune.'],
  ['Lodha (Macrotech Developers)', 'https://www.lodhagroup.in/', 'India National • MMR & UK Listed Realty', 'Macrotech Developers Palava City, luxury South Mumbai towers, and warehousing.'],
  ['Oberoi Realty', 'https://www.oberoirealty.com/', 'India National • Mumbai Luxury & Commercial', 'Oberoi Realty Goregaon, Worli, and Thane residential and office developments.'],
  ['Mahindra Lifespaces', 'https://www.mahindralifespaces.com/', 'India National • Net-Zero & World Cities', 'Mahindra World City industrial parks and net-zero residential developments.'],
  ['Puravankara Limited', 'https://www.puravankara.com/', 'India National • Pan-India Listed Realty', 'Puravankara and Provident Housing residential developments across major cities.'],
  ['Tata Realty & Infrastructure', 'https://www.tatarealty.in/', 'India National • Intellion IT Parks & Housing', 'Tata Realty commercial Intellion parks, urban transit, and housing projects.'],
  ['L&T Realty', 'https://www.lntrealty.com/', 'India National • Transit-Oriented Developments', 'Larsen & Toubro Realty Seawoods, Powai, Bengaluru, and Chennai developments.'],
  ['Shapoorji Pallonji Real Estate', 'https://www.shapoorjipallonji.com/', 'India National • EPC & Heritage Realty', 'Shapoorji Pallonji residential, Joyville affordable housing, and mega EPC projects.'],
  ['K Raheja Corp', 'https://www.krahejacorp.com/', 'India National • Mindspace & Commercial Realty', 'K Raheja Corp commercial IT parks, Inorbit malls, and luxury residences.'],
  ['Kolte-Patil Developers', 'https://www.koltepatil.com/', 'India National • Pune & MMR Realty', 'Kolte-Patil Pune, Mumbai, and Bengaluru township developments.'],
  ['Sunteck Realty', 'https://www.sunteckindia.com/', 'India National • BKC & MMR Luxury Realty', 'Sunteck Realty BKC, Goregaon, and Vasai-Naigaon residential projects.'],
  ['Signature Global', 'https://www.signatureglobal.in/', 'India National • Gurugram & NCR Housing', 'Signature Global Dwarka Expressway, Sohna, and Gurugram housing launches.'],
  ['Ashiana Housing', 'https://www.ashianahousing.com/', 'India National • Senior Living & Kid-Centric Homes', 'Ashiana Housing senior living communities across NCR, Jaipur, Pune, and Chennai.'],
  ['Max Estates', 'https://www.maxestates.in/', 'India National • Delhi-NCR Grade-A & Senior Living', 'Max Estates Noida, Gurugram commercial towers, and residential developments.'],
  ['Panchshil Realty', 'https://www.panchshil.com/', 'India National • Pune Luxury & Data Centers', 'Panchshil Realty EON IT Park, Trump Towers Pune, and data centers.'],
  ['Hiranandani Group', 'https://www.hiranandani.com/', 'India National • Powai, Thane & Data Centers', 'Hiranandani integrated townships, Panvel, Chennai, and Yotta data centers.'],
  ['Sattva Group', 'https://www.sattvagroup.in/', 'India National • Bengaluru & Hyderabad IT Parks', 'Sattva Knowledge City, tech parks, and residential developments.'],
  ['RMZ Corp', 'https://www.rmzcorp.com/', 'India National • Institutional Commercial & Data Centers', 'RMZ institutional office portfolios, Ecoworld, and logistics assets.'],
  ['Bagmane Group', 'https://bagmanegroup.com/', 'India Regional • Bengaluru Tech Campuses', 'Bagmane Tech Park, Constellation Business Park, and Outer Ring Road campuses.'],
  ['Casagrand', 'https://www.casagrand.co.in/', 'India Regional • Chennai, Bengaluru & Hyderabad', 'Casagrand South India residential villas and apartment communities.'],
  ['Aparna Constructions', 'https://www.aparnaconstructions.com/', 'India Regional • Hyderabad & South India', 'Aparna gated communities and commercial projects in Hyderabad and Bengaluru.'],
  ['My Home Group', 'https://www.myhomeconstructions.com/', 'India Regional • Hyderabad High-Rise Townships', 'My Home residential skyscrapers and commercial hubs in West Hyderabad.'],
  ['Phoenix Mills', 'https://www.thephoenixmills.com/', 'India National • Retail Malls & Mixed-Use', 'Phoenix Palladium, MarketCity malls, and retail-led mixed-use developments.'],
  ['Awfis Space Solutions', 'https://www.awfis.com/', 'India National • Listed Flex & Co-Working', 'Listed Indian flexible workspace and managed office network across 16+ cities.'],
  ['IndiQube', 'https://www.indiqube.com/', 'India National • Managed Enterprise Offices', 'Enterprise managed office campuses across Bengaluru, Pune, Hyderabad, and NCR.'],
  ['Smartworks', 'https://www.smartworksoffice.com/', 'India National • Enterprise Flex Workspaces', 'Large-format managed office campuses across Indian commercial hubs.'],
  // Additional Global Business, City, Architecture, PropTech & Real Estate Publishers
  ['Bisnow New York', 'https://www.bisnow.com/new-york', 'Global / Overseas • NYC Commercial Realty', 'Manhattan, Brooklyn, and Tri-State commercial real estate deals and events.'],
  ['Bisnow London', 'https://www.bisnow.com/london', 'Global / Overseas • London Commercial Realty', 'London commercial offices, build-to-rent, and UK life-sciences properties.'],
  ['Bisnow Dallas-Fort Worth', 'https://www.bisnow.com/dallas-ft-worth', 'Global / Overseas • Texas Commercial Realty', 'Dallas-Fort Worth industrial, corporate relocations, and multifamily news.'],
  ['The Real Deal New York', 'https://therealdeal.com/new-york/', 'Global / Overseas • NYC Property Deals', 'New York City investment sales, commercial leases, and residential towers.'],
  ['The Real Deal South Florida', 'https://therealdeal.com/miami/', 'Global / Overseas • Miami & Palm Beach', 'Miami luxury condos, Brickell offices, and South Florida real estate news.'],
  ['The Real Deal Los Angeles', 'https://therealdeal.com/la/', 'Global / Overseas • Los Angeles & SoCal', 'Beverly Hills luxury homes, Hollywood studios, and LA commercial deals.'],
  ['The Real Deal Chicago', 'https://therealdeal.com/chicago/', 'Global / Overseas • Chicago & Midwest', 'Chicago Fulton Market, Loop offices, and industrial logistics news.'],
  ['The Real Deal Texas', 'https://therealdeal.com/texas/', 'Global / Overseas • Austin, Dallas, Houston', 'Texas high-growth housing, semiconductor corridors, and commercial builds.'],
  ['Dallas Morning News Real Estate', 'https://www.dallasnews.com/business/real-estate/', 'Global / Overseas • Dallas-Fort Worth Realty', 'North Texas master-planned communities, corporate campuses, and zoning.'],
  ['Houston Chronicle Real Estate', 'https://www.houstonchronicle.com/business/real-estate/', 'Global / Overseas • Houston Realty', 'Houston energy corridor offices, industrial ports, and suburban growth.'],
  ['Seattle Times Real Estate', 'https://www.seattletimes.com/business/real-estate/', 'Global / Overseas • Pacific Northwest', 'Seattle tech office leasing, Bellevue towers, and Puget Sound housing.'],
  ['SFGate Real Estate', 'https://www.sfgate.com/realestate/', 'Global / Overseas • San Francisco Bay Area', 'Bay Area housing supply, Silicon Valley offices, and California zoning laws.'],
  ['Denver Post Real Estate', 'https://www.denverpost.com/business/real-estate/', 'Global / Overseas • Denver & Colorado', 'Denver metro housing inventory, commercial conversions, and Front Range growth.'],
  ['Atlanta Journal-Constitution Business', 'https://www.ajc.com/business/', 'Global / Overseas • Atlanta & Sunbelt', 'Atlanta BeltLine developments, logistics hubs, and Sunbelt housing trends.'],
  ['Austin American-Statesman Business', 'https://www.statesman.com/business/', 'Global / Overseas • Austin Tech & Housing', 'Austin downtown towers, housing prices, and Central Texas growth.'],
  ['Minneapolis Star Tribune Business', 'https://www.startribune.com/business/', 'Global / Overseas • Twin Cities & Midwest', 'Minneapolis-St. Paul commercial redevelopment and regional housing.'],
  ['Philadelphia Inquirer Business', 'https://www.inquirer.com/business/', 'Global / Overseas • Philadelphia & Mid-Atlantic', 'Philadelphia life-sciences labs, Navy Yard, and regional housing news.'],
  ['San Diego Union-Tribune Business', 'https://www.sandiegouniontribune.com/business/', 'Global / Overseas • San Diego Biotech & Housing', 'San Diego biotech campuses, coastal housing, and cross-border logistics.'],
  ['Connect CRE', 'https://www.connectcre.com/', 'Global / Overseas • US Regional Commercial', 'Regional US commercial real estate news across 12 metropolitan markets.'],
  ['Commercial Observer', 'https://commercialobserver.com/', 'Global / Overseas • CRE Finance & Leasing', 'Institutional CRE lending, New York/LA/Miami/DC commercial leasing and debt.'],
  ['REBusinessOnline', 'https://rebusinessonline.com/', 'Global / Overseas • US Commercial Sectors', 'US retail, industrial, healthcare, seniors housing, and student housing news.'],
  ['WealthManagement Real Estate', 'https://www.wealthmanagement.com/real-estate', 'Global / Overseas • Institutional & NNN', 'Institutional CRE allocations, 1031 exchanges, REITs, and private funds.'],
  ['PERE Real Estate', 'https://www.perenews.com/news/', 'Global / Overseas • Global Private Equity', 'Global institutional real estate fundraises, dry powder, and JV deals.'],
  ['BNN Bloomberg Real Estate', 'https://www.bnnbloomberg.ca/real-estate', 'Global / Overseas • Canada Financial & Realty', 'Canadian interest rates, REIT earnings, and housing affordability.'],
  ['CMHC Canada Housing', 'https://www.cmhc-schl.gc.ca/en/professionals/housing-markets-data-and-research', 'Global / Overseas • Canada Housing Agency', 'Canada Mortgage and Housing Corporation starts, vacancy, and rental reports.'],
  ['CREA (Canadian Real Estate Assoc)', 'https://www.crea.ca/housing-market-stats/', 'Global / Overseas • Canada MLS Stats', 'Canadian national MLS home sales and benchmark price statistics.'],
  ['Prologis Research', 'https://www.prologis.com/what-we-do/resources', 'Global / Overseas • Global Logistics & Warehousing', 'Global industrial warehouse demand, e-commerce supply chains, and rents.'],
  ['Data Center Dynamics', 'https://www.datacenterdynamics.com/', 'Global / Overseas • Global Data Center Realty', 'Hyperscale data center real estate, power availability, and land acquisitions.'],
  ['Data Center Frontier', 'https://www.datacenterfrontier.com/', 'Global / Overseas • Data Center Infrastructure', 'AI data center campuses, liquid cooling facilities, and real estate hubs.'],
  ['U.S. Green Building Council (USGBC)', 'https://www.usgbc.org/articles', 'Global / Overseas • LEED & Green Buildings', 'LEED certifications, net-zero buildings, and sustainable real estate standards.'],
  ['IGBC (Indian Green Building Council)', 'https://igbc.in/', 'India National • Green Building Standards', 'CII Indian Green Building Council net-zero and green township certifications.'],
  ['RICS News & Insights', 'https://www.rics.org/news-insights', 'Global / Overseas • Global Valuation Standards', 'Royal Institution of Chartered Surveyors global commercial & construction surveys.'],
  ['Urban Land Institute (ULI)', 'https://urbanland.uli.org/', 'Global / Overseas • Global Urban Planning', 'Global city redevelopment, transit-oriented development, and emerging trends.'],
  ['CityLab (Bloomberg)', 'https://www.bloomberg.com/citylab', 'Global / Overseas • Global Cities & Transit', 'Global urban policy, housing density, mass transit, and climate-resilient cities.'],
  ['Planetizen', 'https://www.planetizen.com/news', 'Global / Overseas • Urban Planning & Zoning', 'Urban planning, zoning reform, ADUs, and transit-oriented development news.'],
  ['Next City', 'https://nextcity.org/', 'Global / Overseas • Equitable Urban Development', 'Urban housing solutions, municipal land trusts, and sustainable infrastructure.'],
  ['Strong Towns', 'https://www.strongtowns.org/journal', 'Global / Overseas • Municipal Finance & Zoning', 'Civic infrastructure finance, incremental development, and walkable cities.'],
  ['World Bank Urban Development', 'https://www.worldbank.org/en/topic/urbandevelopment', 'Global / Overseas • Global Urban Infra Policy', 'Global urbanization, affordable housing finance, and resilient cities research.'],
  ['UN-Habitat', 'https://unhabitat.org/news', 'Global / Overseas • Global Sustainable Cities', 'United Nations Human Settlements Programme housing and urban planning updates.'],
  ['IMF Housing & Macro', 'https://www.imf.org/en/Topics/housing', 'Global / Overseas • Global Housing & Rates', 'Global house price indices, mortgage transmission, and financial stability.'],
  ['BIS Property Price Statistics', 'https://www.bis.org/statistics/pp.htm', 'Global / Overseas • Central Bank Property Indices', 'Bank for International Settlements residential property price data across 60+ countries.'],
  ['Eurostat Housing & Construction', 'https://ec.europa.eu/eurostat/web/housing-price-statistics', 'Global / Overseas • EU House Price Index', 'Official European Union quarterly house price and rent statistics.'],
  ['UK Land Registry (HM Land Registry)', 'https://www.gov.uk/government/organisations/land-registry', 'Global / Overseas • UK Official House Prices', 'Official UK House Price Index and property transaction data.'],
  ['Nationwide House Price Index', 'https://www.nationwidehousepriceindex.co.uk/', 'Global / Overseas • UK Mortgage Benchmark', 'Monthly UK house price index and regional affordability reports.'],
  ['Halifax House Price Index', 'https://www.halifax.co.uk/media-centre/house-price-index.html', 'Global / Overseas • UK Housing Index', 'UK longest-running monthly house price and mortgage market report.'],
  ['Savills World Research', 'https://www.savills.com/research/world-research.aspx', 'Global / Overseas • World Cities Prime Index', 'World Cities Prime Residential Index, global tech cities, and farmland.'],
  ['Knight Frank Prime Global Cities', 'https://www.knightfrank.com/research/prime-global-cities-index', 'Global / Overseas • Prime Global Cities', 'Tracking prime luxury residential prices across 45+ global gateway cities.'],
  ['CoreLogic Australia (Cotality)', 'https://www.corelogic.com.au/news-research', 'Global / Overseas • Australia Home Value Index', 'Daily Australian capital city home value indices, rentals, and auctions.'],
  ['SQM Research Australia', 'https://sqmresearch.com.au/', 'Global / Overseas • Australia Vacancy & Listings', 'Australian residential vacancy rates, asking prices, and distress listings.'],
  ['Real Estate Institute of NZ (REINZ)', 'https://www.reinz.co.nz/', 'Global / Overseas • New Zealand Market Stats', 'Official New Zealand median house prices, sales volumes, and days to sell.'],
  ['HDB Singapore InfoWEB', 'https://www.hdb.gov.sg/cs/infoweb/about-us/news-and-publications/press-releases', 'Global / Overseas • Singapore Public Housing', 'Singapore Housing & Development Board BTO launches and resale price indices.'],
  ['Rating & Valuation Dept Hong Kong', 'https://www.rvd.gov.hk/en/publications/pro_review.html', 'Global / Overseas • Hong Kong Property Data', 'Official Hong Kong private domestic and office price/rental indices.'],
  ['MLIT Japan Real Estate', 'https://www.mlit.go.jp/en/', 'Global / Overseas • Japan Land & Infra', 'Japan Ministry of Land, Infrastructure, Transport and Tourism land price surveys.'],
  ['CBRE Japan Insights', 'https://www.cbre.co.jp/en/insights', 'Global / Overseas • Tokyo & Osaka CRE', 'Tokyo Grade-A office, logistics, and hospitality real estate marketbeats.'],
  ['Savills Vietnam', 'https://www.savills.com.vn/insight-and-opinion/savills-news.aspx', 'Global / Overseas • Vietnam Property Research', 'Ho Chi Minh City, Hanoi, and Danang residential, office, and industrial reports.'],
  ['CBRE Thailand', 'https://www.cbre.co.th/insights', 'Global / Overseas • Bangkok & EEC Realty', 'Bangkok luxury condos, Eastern Economic Corridor, and Phuket resorts.'],
  ['Colliers Philippines', 'https://www.colliers.com/en-ph/research', 'Global / Overseas • Metro Manila & Cebu', 'Metro Manila office, residential, retail, and provincial industrial hubs.'],
  ['Colliers Indonesia', 'https://www.colliers.com/en-id/research', 'Global / Overseas • Jakarta & Bali Realty', 'Jakarta CBD office, industrial estates, and Bali hospitality investment.'],
  ['JLL MENA Research', 'https://www.jll-mena.com/en/trends-and-insights', 'Global / Overseas • Dubai, Abu Dhabi & Riyadh', 'UAE and Saudi Arabia residential, office, retail, and hospitality benchmarks.'],
  ['CBRE Middle East', 'https://www.cbre.ae/insights', 'Global / Overseas • GCC Real Estate Market', 'Dubai, Abu Dhabi, Riyadh, and Doha commercial and residential reports.'],
  ['Knight Frank Middle East', 'https://www.knightfrank.ae/research', 'Global / Overseas • Destination Saudi & Dubai', 'Saudi giga-projects, Dubai prime beachfront, and GCC wealth inflows.'],
  ['Cavendish Maxwell', 'https://cavendishmaxwell.com/insights/', 'Global / Overseas • UAE & Oman Valuations', 'Dubai, Abu Dhabi, and Muscat real estate market performance and valuations.'],
  ['ValuStrat', 'https://valustrat.com/insights', 'Global / Overseas • Dubai VPI & MENA Valuations', 'ValuStrat Price Index tracking Dubai, Abu Dhabi, and Saudi property values.'],
  ['Global Property Guide', 'https://www.globalpropertyguide.com/news', 'Global / Overseas • Global Rental Yields & Tax', 'Cross-country rental yields, landlord-tenant laws, and property taxes worldwide.'],
  ['International Living Real Estate', 'https://internationalliving.com/countries/', 'Global / Overseas • Global Expat Property', 'Cross-border retirement, residency-by-investment, and overseas housing markets.'],
  ['Henley & Partners Real Estate', 'https://www.henleyglobal.com/real-estate', 'Global / Overseas • Global Investment Migration', 'Global residency-by-investment real estate programs across Europe, UAE, and Caribbean.'],
  ['La Nación Propiedades', 'https://www.lanacion.com.ar/propiedades/', 'Global / Overseas • Buenos Aires & LatAm', 'Argentina and South America residential, commercial, and construction trends.'],
  ['El Economista Inmobiliario', 'https://www.eleconomista.com.mx/sectorfinanciero/', 'Global / Overseas • Mexico City & Nearshoring', 'Mexico industrial nearshoring parks, FIBRAs (REITs), and Mexico City housing.'],
  ['InfoCasas / Metroscubicos', 'https://www.metroscubicos.com/', 'Global / Overseas • Mexico & LatAm Portals', 'Mexico City, Monterrey, and Guadalajara residential and commercial trends.'],
  ['O Globo Imóveis', 'https://oglobo.globo.com/economia/imoveis/', 'Global / Overseas • Brazil Real Estate', 'São Paulo and Rio de Janeiro residential, FIIs (REITs), and construction news.'],
  ['Exame Invest Real Estate', 'https://exame.com/mercado-imobiliario/', 'Global / Overseas • Brazil FIIs & Property', 'Brazilian real estate investment funds, Selic rate impacts, and urban hubs.'],
  ['Swissinfo Economy & Housing', 'https://www.swissinfo.ch/eng/business', 'Global / Overseas • Zurich, Geneva & Switzerland', 'Swiss mortgage rates, urban housing supply, and commercial real estate.'],
  ['Der Standard Immobilien', 'https://www.derstandard.at/immobilien', 'Global / Overseas • Vienna & Austria Realty', 'Vienna social and private housing, Alpine property, and DACH regulations.'],
  ['Il Sole 24 Ore Casa', 'https://www.ilsole24ore.com/sez/casa', 'Global / Overseas • Milan, Rome & Italy', 'Italian real estate taxes, urban regeneration, and Milan commercial hubs.'],
  ['Expansión Inmobiliario', 'https://www.expansion.com/inmobiliario.html', 'Global / Overseas • Madrid & Spanish SOCIMIs', 'Spanish SOCIMIs (REITs), Madrid Nuevo Norte, and build-to-rent funds.'],
  ['Cinco Días Inmobiliario', 'https://cincodias.elpais.com/tag/sector_inmobiliario/', 'Global / Overseas • Spain Corporate Realty', 'Spanish institutional real estate, logistics parks, and mortgage trends.'],
  ['Les Echos Immobilier', 'https://www.lesechos.fr/patrimoine/immobilier', 'Global / Overseas • Paris & French Property', 'French housing prices, SCPI property funds, and Greater Paris infrastructure.'],
  ['L\'Echo Immobilier Belgium', 'https://www.lecho.be/mon-argent/immobilier.html', 'Global / Overseas • Brussels & Belgium Realty', 'Brussels EU-quarter offices, Belgian residential prices, and REITs.'],
  ['PropertyInvestorToday UK', 'https://www.propertyinvestortoday.co.uk/', 'Global / Overseas • UK Buy-to-Let & Yields', 'UK rental yields, landlord regulations, and regional regeneration towns.'],
  ['Landlord Today UK', 'https://www.landlordtoday.co.uk/', 'Global / Overseas • UK Private Rental Sector', 'UK Renters Rights legislation, HMO yields, and buy-to-let mortgages.'],
  ['Estate Agent Today UK', 'https://www.estateagenttoday.co.uk/', 'Global / Overseas • UK Residential Agency', 'UK residential sales volumes, conveyancing reform, and PropTech tools.'],
  ['Scottish Construction Now', 'https://www.scottishconstructionnow.com/', 'Global / Overseas • Edinburgh & Glasgow Infra', 'Scotland housing developments, Edinburgh offices, and green infrastructure.'],
  ['Irish Independent Property', 'https://www.independent.ie/business/commercial-property/', 'Global / Overseas • Dublin Commercial Realty', 'Dublin docklands offices, Irish logistics, and residential build-to-rent.'],
  ['Kathimerini Property Greece', 'https://www.ekathimerini.com/economy/', 'Global / Overseas • Athens, Ellinikon & Greece', 'Athens Ellinikon project, Greek Golden Visa, and Mediterranean hospitality.'],
  ['Daily Sabah Real Estate', 'https://www.dailysabah.com/business/real-estate', 'Global / Overseas • Istanbul & Turkey Realty', 'Istanbul commercial towers, Canal Istanbul, and Turkish housing sales.'],
  ['Globes Israel Real Estate', 'https://en.globes.co.il/en/real-estate.tag', 'Global / Overseas • Tel Aviv & Tech Campuses', 'Tel Aviv commercial towers, urban renewal, and housing affordability.'],
];

const REAL_VERIFIED_SOURCES = [
  ...BASE_REAL_VERIFIED_SOURCES,
  ...EXTRA_VERIFIED_SOURCE_TUPLES.map(([name, url, category, description]) => ({
    name,
    url,
    category,
    description,
    isEnabled: true,
  })),
];

const PORTAL_NAMES = [
  'Magicbricks News',
  'Housing.com News',
  '99acres News',
  'PropTiger News',
  'Realty+',
  'Square Yards Insights',
  'NoBroker Times',
  'CommonFloor',
  'RoofandFloor (The Hindu)',
  'MakaanIQ',
  'PropertyFinder UAE',
  'Rightmove UK',
  'Zillow Research',
  'Redfin News',
];

function buildRegionWhere(region: string): any {
  if (region === 'india-regional') {
    return { category: { startsWith: 'India Regional' } };
  }
  if (region === 'portals') {
    return {
      OR: [
        { name: { in: PORTAL_NAMES } },
        { category: { startsWith: 'Property Portal' } },
      ],
    };
  }
  if (region === 'global') {
    return {
      OR: [
        { category: { startsWith: 'Global' } },
        { category: { contains: 'International' } },
        { category: { contains: 'Overseas' } },
      ],
    };
  }
  if (region === 'india-national') {
    return {
      AND: [
        { name: { notIn: PORTAL_NAMES } },
        { NOT: { category: { startsWith: 'India Regional' } } },
        { NOT: { category: { startsWith: 'Property Portal' } } },
        { NOT: { category: { startsWith: 'Global' } } },
        { NOT: { category: { contains: 'International' } } },
        { NOT: { category: { contains: 'Overseas' } } },
      ],
    };
  }
  return {};
}

function extractCleanOriginUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.includes('news.google.com') ||
      host.endsWith('.local')
    ) {
      return null;
    }
    return `${parsed.protocol}//${parsed.hostname}`;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth({ roles: ['SUPER_ADMIN', 'EDITOR', 'ADMIN'] });
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(request.url);
    const returnAll = searchParams.get('all') === '1';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(searchParams.get('limit') || '48', 10) || 48));
    const q = (searchParams.get('q') || searchParams.get('search') || '').trim();
    const region = (searchParams.get('region') || 'all').trim();
    const country = (searchParams.get('country') || '').trim();
    const state = (searchParams.get('state') || '').trim();
    const district = (searchParams.get('district') || '').trim();

    // 1. Purge any raw XML/RSS/Google News RSS entries from ContentSource
    await prisma.contentSource.deleteMany({
      where: {
        OR: [
          { url: { contains: 'news.google.com/rss', mode: 'insensitive' } },
          { url: { contains: '/rss', mode: 'insensitive' } },
          { url: { contains: '.rss', mode: 'insensitive' } },
          { url: { contains: '.xml', mode: 'insensitive' } },
          { url: { contains: '/feed', mode: 'insensitive' } },
          { url: { contains: '/feeder', mode: 'insensitive' } },
        ],
      },
    }).catch(() => {});

    // 2. Deduplicate existing ContentSource rows by canonical domain + ensure REAL_VERIFIED_SOURCES & Article publishers
    const existingRows = await prisma.contentSource.findMany({
      select: { id: true, name: true, url: true, articleCount: true },
      orderBy: [{ articleCount: 'desc' }, { createdAt: 'asc' }],
    });

    const existingNames = new Set<string>();
    const existingDomains = new Set<string>();
    const duplicateIdsToDelete: string[] = [];

    for (const row of existingRows) {
      const dom = normalizeCanonicalDomain(row.url);
      if (dom) {
        if (existingDomains.has(dom)) {
          duplicateIdsToDelete.push(row.id);
          continue;
        }
        existingDomains.add(dom);
      }
      existingNames.add(row.name.trim().toLowerCase());
    }

    if (duplicateIdsToDelete.length > 0) {
      for (let i = 0; i < duplicateIdsToDelete.length; i += 250) {
        await prisma.contentSource.deleteMany({
          where: { id: { in: duplicateIdsToDelete.slice(i, i + 250) } },
        }).catch(() => {});
      }
    }

    const toCreate: Array<{
      name: string;
      url: string;
      sourceType: string;
      category: string;
      description: string;
      countryName: string;
      isEnabled: boolean;
    }> = [];

    for (const src of REAL_VERIFIED_SOURCES) {
      const key = src.name.trim().toLowerCase();
      const dom = normalizeCanonicalDomain(src.url);
      if (
        !existingNames.has(key) &&
        (!dom || !existingDomains.has(dom)) &&
        !isRawRssOrXmlUrl(src.url)
      ) {
        existingNames.add(key);
        if (dom) existingDomains.add(dom);
        toCreate.push({
          name: src.name,
          url: src.url,
          sourceType: 'NEWS_PORTAL',
          category: src.category,
          description: src.description,
          countryName: src.category.toLowerCase().includes('global') ? 'Global / International' : 'India',
          isEnabled: src.isEnabled,
        });
      }
    }

    // Auto-discover real publisher websites from collected non-Google Article sourceUrls
    const articlePublishers = await prisma.article.findMany({
      where: {
        isDeleted: false,
        sourceName: { not: null },
        sourceUrl: { not: null },
      },
      select: {
        sourceName: true,
        sourceUrl: true,
        countryCode: true,
      },
      distinct: ['sourceName'],
      take: 500,
    });

    for (const art of articlePublishers) {
      const sName = (art.sourceName || '').trim();
      const sUrl = (art.sourceUrl || '').trim();
      if (!sName || sName.length < 2 || !sUrl || isRawRssOrXmlUrl(sUrl)) continue;
      if (existingNames.has(sName.toLowerCase())) continue;

      const originUrl = extractCleanOriginUrl(sUrl);
      if (!originUrl) continue;
      const dom = normalizeCanonicalDomain(originUrl);
      if (!dom || existingDomains.has(dom)) continue;

      existingNames.add(sName.toLowerCase());
      existingDomains.add(dom);
      const isIndia = !art.countryCode || art.countryCode.toUpperCase() === 'IN';
      toCreate.push({
        name: sName,
        url: originUrl,
        sourceType: 'NEWS_PORTAL',
        category: isIndia ? 'India National • Verified Publisher' : 'Global / Overseas • Verified Publisher',
        description: `Verified real estate & infrastructure news publisher (${dom}).`,
        countryName: isIndia ? 'India' : 'Global / International',
        isEnabled: true,
      });
    }

    if (toCreate.length > 0) {
      await prisma.contentSource.createMany({
        data: toCreate,
        skipDuplicates: true,
      }).catch(() => {});
    }

    // 3. Query filtered & count live articles
    const regionWhere = buildRegionWhere(region);
    const searchWhere = q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' as const } },
            { category: { contains: q, mode: 'insensitive' as const } },
            { description: { contains: q, mode: 'insensitive' as const } },
            { url: { contains: q, mode: 'insensitive' as const } },
            { countryName: { contains: q, mode: 'insensitive' as const } },
            { stateName: { contains: q, mode: 'insensitive' as const } },
            { districtName: { contains: q, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const geoClauses: Array<Record<string, unknown>> = [];
    if (country) {
      geoClauses.push({ countryName: { equals: country, mode: 'insensitive' as const } });
    }
    if (state) {
      geoClauses.push({ stateName: { equals: state, mode: 'insensitive' as const } });
    }
    if (district) {
      geoClauses.push({ districtName: { equals: district, mode: 'insensitive' as const } });
    }

    const andClauses: Array<Record<string, unknown>> = [];
    if (Object.keys(regionWhere).length > 0) andClauses.push(regionWhere);
    if (Object.keys(searchWhere).length > 0) andClauses.push(searchWhere);
    for (const gc of geoClauses) andClauses.push(gc);

    const where =
      andClauses.length > 1 ? { AND: andClauses } : andClauses.length === 1 ? andClauses[0] : {};

    const stateFacetWhere: Record<string, unknown> = { stateName: { not: null } };
    if (country) stateFacetWhere.countryName = { equals: country, mode: 'insensitive' as const };

    const districtFacetWhere: Record<string, unknown> = { districtName: { not: null } };
    if (country) districtFacetWhere.countryName = { equals: country, mode: 'insensitive' as const };
    if (state) districtFacetWhere.stateName = { equals: state, mode: 'insensitive' as const };

    const [
      totalSources,
      enabledSources,
      indiaRegionalCount,
      portalsCount,
      globalCount,
      allMatchingSources,
      rawCountries,
      rawStates,
      rawDistricts,
      groupedCounts,
      articlesWithSources,
    ] = await Promise.all([
      prisma.contentSource.count(),
      prisma.contentSource.count({ where: { isEnabled: true } }),
      prisma.contentSource.count({ where: buildRegionWhere('india-regional') }),
      prisma.contentSource.count({ where: buildRegionWhere('portals') }),
      prisma.contentSource.count({ where: buildRegionWhere('global') }),
      prisma.contentSource.findMany({ where }),
      prisma.contentSource.findMany({
        where: { countryName: { not: null } },
        select: { countryName: true },
        distinct: ['countryName'],
      }),
      prisma.contentSource.findMany({
        where: stateFacetWhere,
        select: { stateName: true },
        distinct: ['stateName'],
      }),
      prisma.contentSource.findMany({
        where: districtFacetWhere,
        select: { districtName: true },
        distinct: ['districtName'],
      }),
      prisma.article.groupBy({
        by: ['sourceName'],
        where: { sourceName: { not: null }, isDeleted: false },
        _count: { id: true },
      }),
      prisma.article.findMany({
        where: { sourceName: { not: null }, isDeleted: false },
        select: {
          id: true,
          title: true,
          slug: true,
          sourceName: true,
          sourceUrl: true,
          publicationDate: true,
          category: { select: { name: true } },
        },
        orderBy: { publicationDate: 'desc' },
        take: 50,
      }),
    ]);

    const countBySource = new Map<string, number>();
    for (const row of groupedCounts) {
      if (row.sourceName) {
        countBySource.set(row.sourceName.trim().toLowerCase(), row._count.id);
      }
    }

    const seenResponseDomains = new Set<string>();
    const enrichedAll = allMatchingSources
      .map((src) => ({
        ...src,
        articleCount: countBySource.get(src.name.trim().toLowerCase()) ?? src.articleCount ?? 0,
      }))
      .sort((a, b) => b.articleCount - a.articleCount || a.name.localeCompare(b.name))
      .filter((src) => {
        const dom = normalizeCanonicalDomain(src.url);
        if (!dom) return true;
        if (seenResponseDomains.has(dom)) return false;
        seenResponseDomains.add(dom);
        return true;
      });

    const filteredTotal = enrichedAll.length;
    const totalPages = returnAll ? 1 : Math.max(1, Math.ceil(filteredTotal / limit));
    const safePage = Math.min(page, totalPages);
    const paginatedSources = returnAll
      ? enrichedAll
      : enrichedAll.slice((safePage - 1) * limit, safePage * limit);

    const indiaNationalCount = Math.max(
      0,
      totalSources - indiaRegionalCount - portalsCount - globalCount
    );

    const countries = rawCountries
      .map((r) => (r.countryName || '').trim())
      .filter(Boolean)
      .sort((a, b) => {
        if (a === 'India') return -1;
        if (b === 'India') return 1;
        if (a === 'Global / International') return 1;
        if (b === 'Global / International') return -1;
        return a.localeCompare(b);
      });

    const states = rawStates
      .map((r) => (r.stateName || '').trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));

    const districts = rawDistricts
      .map((r) => (r.districtName || '').trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));

    return NextResponse.json({
      sources: paginatedSources,
      totalSources,
      filteredTotal,
      enabledSources,
      page: safePage,
      limit: returnAll ? filteredTotal : limit,
      totalPages,
      regionCounts: {
        all: totalSources,
        indiaNational: indiaNationalCount,
        indiaRegional: indiaRegionalCount,
        portals: portalsCount,
        global: globalCount,
      },
      geoFacets: {
        countries,
        states,
        districts,
      },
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

    if (isRawRssOrXmlUrl(urlCheck.url!)) {
      return NextResponse.json(
        { error: 'Raw RSS/XML links are not allowed here. Please enter the publisher\'s real website URL.' },
        { status: 400 }
      );
    }

    const newDomain = normalizeCanonicalDomain(urlCheck.url!);
    if (newDomain) {
      const existingSameDomain = await prisma.contentSource.findMany({
        where: { url: { contains: newDomain, mode: 'insensitive' } },
        select: { url: true },
      });
      if (existingSameDomain.some((r) => normalizeCanonicalDomain(r.url) === newDomain)) {
        return NextResponse.json(
          { error: `A verified source for domain "${newDomain}" already exists.` },
          { status: 409 }
        );
      }
    }

    const source = await prisma.contentSource.create({
      data: {
        name: sanitizePlainText(parsed.data.name, 120),
        url: urlCheck.url!,
        sourceType: 'NEWS_PORTAL',
        category: sanitizePlainText(parsed.data.category || 'India National • Verified Publisher', 120),
        description: parsed.data.description ? sanitizePlainText(parsed.data.description, 500) : null,
        countryName: parsed.data.countryName ? sanitizePlainText(parsed.data.countryName, 120) : 'India',
        stateName: parsed.data.stateName ? sanitizePlainText(parsed.data.stateName, 120) : null,
        districtName: parsed.data.districtName ? sanitizePlainText(parsed.data.districtName, 120) : null,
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
