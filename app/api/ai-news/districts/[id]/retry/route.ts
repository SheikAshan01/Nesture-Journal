import { NextRequest, NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/security/api-helpers';

export const dynamic = 'force-dynamic';

const PYTHON_AI_ENGINE_URL = process.env.PYTHON_AI_ENGINE_URL || 'http://127.0.0.1:8000';
const AI_ENGINE_API_KEY = process.env.AI_ENGINE_API_KEY || '';

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiAuth({ permission: ['settings:manage', 'article:create'] });
    if (auth.errorResponse) return auth.errorResponse;

    const districtId = String((await context.params).id || '').trim();
    if (!districtId || districtId.length > 100) {
      return NextResponse.json({ error: 'Invalid district ID' }, { status: 400 });
    }

    const res = await fetch(`${PYTHON_AI_ENGINE_URL}/api/v1/districts/${encodeURIComponent(districtId)}/retry`, {
      method: 'POST',
      headers: {
        'x-api-key': AI_ENGINE_API_KEY,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json(
        { error: data.detail || data.error || 'Failed to retry district scan' },
        { status: res.status }
      );
    }

    return NextResponse.json({ success: true, result: data });
  } catch (error) {
    console.error('District retry error:', error);
    return NextResponse.json(
      { error: 'Python AI Engine is unreachable' },
      { status: 502 }
    );
  }
}
