import prisma from '@/lib/db';

export type MarketRange = '1mo' | '3mo' | '6mo' | '1y';

export interface IndexSeriesPoint {
  timestamp: number;
  label: string;
  fullDate: string;
  value: number;
}

export interface LiveStockQuote {
  symbol: string;
  ticker: string;
  shortLabel: string;
  name: string;
  currentValue: number;
  previousClose: number;
  change: number;
  percentChange: number;
  dayHigh: number | null;
  dayLow: number | null;
  currency: string;
  exchange: string;
}

export interface LiveMarketKpi {
  key: string;
  label: string;
  value: string;
  sublabel: string;
  isPositive: boolean;
}

export interface LiveMarketOverview {
  source: 'NSE_LIVE' | 'CACHE_FALLBACK';
  fetchedAt: string;
  range: MarketRange;
  index: {
    symbol: string;
    name: string;
    subtitle: string;
    currentValue: number;
    previousClose: number;
    change: number;
    percentChange: number;
    periodChangePercent: number;
    periodHigh: number;
    periodLow: number;
    dataPoints: IndexSeriesPoint[];
  };
  stocks: LiveStockQuote[];
  kpis: LiveMarketKpi[];
  editorial: {
    publishedCount: number;
    draftCount: number;
    statesCovered: number;
    districtsCovered: number;
    countriesTotal: number;
  };
}

const EQUITY_UNIVERSE = [
  { ticker: 'DLF.NS', symbol: 'DLF', shortLabel: 'DLF', name: 'DLF Limited', sector: 'RESIDENTIAL' },
  { ticker: 'LODHA.NS', symbol: 'LODHA', shortLabel: 'Macrotech', name: 'Macrotech Developers (Lodha)', sector: 'RESIDENTIAL' },
  { ticker: 'GODREJPROP.NS', symbol: 'GODREJPROP', shortLabel: 'Godrej Prop', name: 'Godrej Properties Ltd', sector: 'RESIDENTIAL' },
  { ticker: 'PRESTIGE.NS', symbol: 'PRESTIGE', shortLabel: 'Prestige', name: 'Prestige Estates Projects', sector: 'COMMERCIAL' },
  { ticker: 'OBEROIRLTY.NS', symbol: 'OBEROIRLTY', shortLabel: 'Oberoi', name: 'Oberoi Realty Ltd', sector: 'RESIDENTIAL' },
  { ticker: 'PHOENIXLTD.NS', symbol: 'PHOENIXLTD', shortLabel: 'Phoenix Mills', name: 'The Phoenix Mills Ltd', sector: 'COMMERCIAL' },
  { ticker: 'BRIGADE.NS', symbol: 'BRIGADE', shortLabel: 'Brigade', name: 'Brigade Enterprises Ltd', sector: 'COMMERCIAL' },
  { ticker: 'SOBHA.NS', symbol: 'SOBHA', shortLabel: 'Sobha', name: 'Sobha Limited', sector: 'RESIDENTIAL' },
] as const;

const CACHE_TTL_MS = 60_000;
const overviewCache = new Map<MarketRange, { expiresAt: number; payload: LiveMarketOverview }>();

async function fetchYahooChart(symbol: string, range: string, interval: string) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}`;
  const request = (host:string) => fetch(host, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Accept: 'application/json',
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(4000),
  });
  const first=await request(url).catch(()=>null);
  const res=first?.ok ? first : await request(url.replace('query1.', 'query2.'));
  if (!res.ok) {
    throw new Error(`Market feed HTTP ${res.status} for ${symbol}`);
  }
  const json = await res.json();
  const result = json?.chart?.result?.[0];
  if (!result) {
    throw new Error(`Empty chart payload for ${symbol}`);
  }
  return result;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function formatAxisLabel(tsSec: number, range: MarketRange): string {
  const d = new Date(tsSec * 1000);
  if (range === '1mo') {
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  }
  return d.toLocaleDateString('en-IN', { month: 'short', year: range === '1y' ? '2-digit' : undefined });
}

function formatFullDate(tsSec: number): string {
  return new Date(tsSec * 1000).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export async function getLiveMarketOverview(rawRange?: string | null): Promise<LiveMarketOverview> {
  const range: MarketRange =
    rawRange === '1mo' || rawRange === '3mo' || rawRange === '6mo' || rawRange === '1y'
      ? rawRange
      : '6mo';

  const cached = overviewCache.get(range);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.payload;
  }

  const saved=await prisma.marketSnapshot.findUnique({where:{range}});
  const previous=saved?.payload as unknown as LiveMarketOverview | undefined;
  if(previous && saved && Date.now()-saved.updatedAt.getTime()<CACHE_TTL_MS) return previous;
  const interval = range === '1mo' ? '1d' : range === '3mo' ? '1d' : '1wk';

  const [indexRes, stockResults, dbStats] = await Promise.all([
    fetchYahooChart('^CNXREALTY', range, interval).catch(() => null),
    Promise.allSettled(EQUITY_UNIVERSE.map((eq) => fetchYahooChart(eq.ticker, '5d', '1d'))),
    Promise.all([
      prisma.article.count({ where: { status: 'PUBLISHED', isDeleted: false } }),
      prisma.article.count({ where: { status: 'DRAFT', isDeleted: false } }),
      prisma.article.count({
        where: {
          isDeleted: false,
          category: { slug: { in: ['residential', 'housing'] } },
        },
      }),
      prisma.article.count({
        where: {
          isDeleted: false,
          category: { slug: { in: ['commercial', 'development'] } },
        },
      }),
      prisma.geoState.count({ where: { isActive: true } }),
      prisma.geoDistrict.count({ where: { isActive: true, discoveryOutcome: 'NEWS_FOUND' } }),
      prisma.geoDistrict.count({ where: { isActive: true } }),
      prisma.geoCountry.count({ where: { isActive: true } }),
    ]),
  ]);

  const [
    publishedCount,
    draftCount,
    residentialArticles,
    commercialArticles,
    statesCovered,
    districtsCovered,
    districtsTotal,
    countriesTotal,
  ] = dbStats;

  // 1. Parse NIFTY REALTY Live Index & Historical Series
  let dataPoints: IndexSeriesPoint[] = [];
  let idxCurrent = 0;
  let idxPrev = 0;

  if (indexRes) {
    const meta = indexRes.meta || {};
    const timestamps: number[] = indexRes.timestamp || [];
    const closes: Array<number | null> = indexRes.indicators?.quote?.[0]?.close || [];
    for (let i = 0; i < timestamps.length; i++) {
      const c = closes[i];
      if (typeof c === 'number' && Number.isFinite(c) && c > 0) {
        dataPoints.push({
          timestamp: timestamps[i],
          label: formatAxisLabel(timestamps[i], range),
          fullDate: formatFullDate(timestamps[i]),
          value: round2(c),
        });
      }
    }
    const lastVal = dataPoints[dataPoints.length - 1]?.value || 0;
    idxCurrent = round2(Number(meta.regularMarketPrice || lastVal || 0));
    idxPrev = round2(
      Number(
        meta.previousClose ||
          meta.regularMarketPreviousClose ||
          (dataPoints.length >= 2 ? dataPoints[dataPoints.length - 2].value : idxCurrent)
      )
    );
  }

  // Fallback only to last cached live response if network temporarily fails


  const periodFirst = dataPoints[0]?.value || idxCurrent;
  const periodChangePercent = periodFirst > 0 ? round2(((idxCurrent - periodFirst) / periodFirst) * 100) : 0;
  const idxChange = round2(idxCurrent - idxPrev);
  const idxPct = idxPrev > 0 ? round2((idxChange / idxPrev) * 100) : 0;
  const values = dataPoints.map((d) => d.value);
  const periodHigh = values.length ? Math.max(...values) : idxCurrent;
  const periodLow = values.length ? Math.min(...values) : idxCurrent;

  // 2. Parse Live Listed NSE Realty Equities
  const stocks: LiveStockQuote[] = [];
  stockResults.forEach((res, idx) => {
    const eq = EQUITY_UNIVERSE[idx];
    if (res.status !== 'fulfilled' || !res.value) return;
    const meta = res.value.meta || {};
    const closes: Array<number | null> = res.value.indicators?.quote?.[0]?.close || [];
    const validCloses = closes.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const current = round2(Number(meta.regularMarketPrice || validCloses[validCloses.length - 1] || 0));
    const prev = round2(
      Number(
        meta.previousClose ||
          meta.chartPreviousClose ||
          (validCloses.length >= 2 ? validCloses[validCloses.length - 2] : current)
      )
    );
    if (current <= 0) return;
    const chg = round2(current - prev);
    const pct = prev > 0 ? round2((chg / prev) * 100) : 0;
    stocks.push({
      symbol: eq.symbol,
      ticker: eq.ticker,
      shortLabel: eq.shortLabel,
      name: eq.name,
      currentValue: current,
      previousClose: prev,
      change: chg,
      percentChange: pct,
      dayHigh: typeof meta.regularMarketDayHigh === 'number' ? round2(meta.regularMarketDayHigh) : null,
      dayLow: typeof meta.regularMarketDayLow === 'number' ? round2(meta.regularMarketDayLow) : null,
      currency: meta.currency || 'INR',
      exchange: 'NSE',
    });
  });

  // 3. Real Computed KPI Cards (Live Equities Avg Move + Live PostgreSQL Coverage)
  const avgMove = (sector: 'RESIDENTIAL' | 'COMMERCIAL'): number => {
    const matching = stocks.filter((_, idx) => EQUITY_UNIVERSE[idx]?.sector === sector);
    if (!matching.length) return idxPct;
    return round2(matching.reduce((acc, s) => acc + s.percentChange, 0) / matching.length);
  };

  const resAvg = avgMove('RESIDENTIAL');
  const comAvg = avgMove('COMMERCIAL');

  const kpis: LiveMarketKpi[] = [
    {
      key: 'residential_index',
      label: 'Housing Developers',
      value: `${resAvg >= 0 ? '+' : ''}${resAvg.toFixed(2)}% NSE`,
      sublabel: `${residentialArticles.toLocaleString('en-IN')} live residential stories`,
      isPositive: resAvg >= 0,
    },
    {
      key: 'commercial_index',
      label: 'Commercial & Infra',
      value: `${comAvg >= 0 ? '+' : ''}${comAvg.toFixed(2)}% NSE`,
      sublabel: `${commercialArticles.toLocaleString('en-IN')} commercial & infra reports`,
      isPositive: comAvg >= 0,
    },
    {
      key: 'coverage_pulse',
      label: 'Coverage Network',
      value: `${districtsCovered}/${districtsTotal} Districts`,
      sublabel: `${statesCovered} States • ${countriesTotal} Countries • ${publishedCount} Live`,
      isPositive: true,
    },
  ];

  const payload: LiveMarketOverview = {
    source: stocks.length > 0 && dataPoints.length > 0 ? 'NSE_LIVE' : 'CACHE_FALLBACK',
    fetchedAt: new Date(indexRes?.meta?.regularMarketTime ? indexRes.meta.regularMarketTime*1000 : Date.now()).toISOString(),
    range,
    index: {
      symbol: '^CNXREALTY',
      name: 'NIFTY Realty Index',
      subtitle: `NSE BENCHMARK • ${range.toUpperCase()} SERIES`,
      currentValue: idxCurrent,
      previousClose: idxPrev,
      change: idxChange,
      percentChange: idxPct,
      periodChangePercent,
      periodHigh,
      periodLow,
      dataPoints,
    },
    stocks,
    kpis,
    editorial: {
      publishedCount,
      draftCount,
      statesCovered,
      districtsCovered,
      countriesTotal,
    },
  };

  if (!dataPoints.length || !stocks.length) {
    const fallback=previous || cached?.payload;
    if (fallback) return {...fallback,source:'CACHE_FALLBACK'};
  } else {
    const snapshot=JSON.parse(JSON.stringify(payload));
    await prisma.marketSnapshot.upsert({where:{range},create:{range,payload:snapshot},update:{payload:snapshot}});
    overviewCache.set(range, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      payload,
    });
  }

  return payload;
}
