import { NextRequest, NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/security/api-helpers';

export const dynamic = 'force-dynamic';

const PYTHON_AI_ENGINE_URL = process.env.PYTHON_AI_ENGINE_URL || 'http://127.0.0.1:8000';
const AI_ENGINE_API_KEY = process.env.AI_ENGINE_API_KEY || '';

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: ['settings:manage', 'settings.edit'] });
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => null);
    const action = body?.action;

    let endpoint = '';
    const fetchInit: RequestInit = {
      method: 'POST',
      headers: {
        'x-api-key': AI_ENGINE_API_KEY,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    };

    if (action === 'retry_failed_sources') {
      endpoint = `${PYTHON_AI_ENGINE_URL}/api/v1/sources/retry-failed`;
    } else if (action === 'retry_failed_districts') {
      endpoint = `${PYTHON_AI_ENGINE_URL}/api/v1/districts/retry-failed`;
    } else if (action === 'scan_india_batch') {
      const limit = Math.min(50, Math.max(1, Number(body?.batchLimit || 25)));
      endpoint = `${PYTHON_AI_ENGINE_URL}/api/v1/scrape/run?run_type=NATIONWIDE_BATCH&district_batch_limit=${limit}`;
    } else if (action === 'retry_state') {
      const stateName = String(body?.stateName || '').trim();
      if (!stateName) {
        return NextResponse.json({ error: 'stateName is required' }, { status: 400 });
      }
      endpoint = `${PYTHON_AI_ENGINE_URL}/api/v1/states/${encodeURIComponent(stateName)}/retry`;
    } else if (action === 'toggle_collection') {
      endpoint = `${PYTHON_AI_ENGINE_URL}/api/v1/collection/toggle`;
      fetchInit.body = JSON.stringify({ paused: Boolean(body?.paused) });
    } else if (action === 'toggle_source') {
      const sourceId = String(body?.sourceId || '').trim();
      if (!sourceId) {
        return NextResponse.json({ error: 'sourceId is required' }, { status: 400 });
      }
      endpoint = `${PYTHON_AI_ENGINE_URL}/api/v1/sources/${encodeURIComponent(sourceId)}/toggle`;
      fetchInit.body = JSON.stringify({ enabled: Boolean(body?.enabled) });
    } else if (action === 'retry_source') {
      const sourceId = String(body?.sourceId || '').trim();
      if (!sourceId) {
        return NextResponse.json({ error: 'sourceId is required' }, { status: 400 });
      }
      endpoint = `${PYTHON_AI_ENGINE_URL}/api/v1/sources/${encodeURIComponent(sourceId)}/retry`;
    } else if (action === 'sync_mappings') {
      endpoint = `${PYTHON_AI_ENGINE_URL}/api/v1/districts/sync-mappings`;
    } else if (action === 'sync_worldwide') {
      endpoint = `${PYTHON_AI_ENGINE_URL}/api/v1/geography/sync-worldwide`;
    } else if (action === 'validate_worldwide') {
      const ingest = body?.ingestDrafts ? 'true' : 'false';
      endpoint = `${PYTHON_AI_ENGINE_URL}/api/v1/scrape/worldwide-validate?max_sources=60&ingest_drafts=${ingest}`;
    } else if (action === 'audit_india_sources') {
      endpoint = `${PYTHON_AI_ENGINE_URL}/api/v1/sources/audit-india?max_sources=150`;
    } else if (action === 'sync_lgd') {
      endpoint = `${PYTHON_AI_ENGINE_URL}/api/v1/geography/sync`;
    } else if (action === 'map_district_source') {
      const districtId = String(body?.districtId || '').trim();
      const sourceId = String(body?.sourceId || '').trim();
      const scope = String(body?.scope || 'DISTRICT').trim();
      if (!districtId || !sourceId) {
        return NextResponse.json({ error: 'districtId and sourceId are required' }, { status: 400 });
      }
      endpoint = `${PYTHON_AI_ENGINE_URL}/api/v1/districts/${encodeURIComponent(districtId)}/map-source`;
      fetchInit.body = JSON.stringify({ sourceId, scope });
    } else {
      return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
    }

    const res = await fetch(endpoint, fetchInit);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json({ error: data.detail || data.error || 'Action failed' }, { status: res.status });
    }
    return NextResponse.json({ success: true, result: data });
  } catch (error) {
    console.error('AI news actions error:', error);
    return NextResponse.json({ error: 'Python AI Engine unreachable' }, { status: 502 });
  }
}
