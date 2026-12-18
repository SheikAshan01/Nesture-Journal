import { NextRequest, NextResponse } from 'next/server';
import { getLiveMarketOverview } from '@/lib/market/live-market';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const range = req.nextUrl.searchParams.get('range');
    const overview = await getLiveMarketOverview(range);

    return NextResponse.json(overview, {
      headers: {
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
      },
    });
  } catch (error: any) {
    console.error('Live market data fetch error:', error);
    return NextResponse.json({ error: 'Failed to retrieve live market data' }, { status: 500 });
  }
}
