import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqualStr } from '@/lib/security/api-helpers';
import { runJobs } from '@/lib/jobs';
export const dynamic = 'force-dynamic';
export async function GET(req: NextRequest) {
  const key = process.env.CRON_SECRET;
  if (!key || !timingSafeEqualStr(req.headers.get('authorization') || '', 'Bearer ' + key))
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json(await runJobs(), { headers: { 'Cache-Control': 'no-store' } });
}
