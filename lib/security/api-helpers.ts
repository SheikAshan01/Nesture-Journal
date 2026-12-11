import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';

/**
 * Constant-time string comparison using SHA-256 digests so timing attacks
 * cannot infer secret length or prefix bytes.
 */
export function timingSafeEqualStr(a: string, b: string): boolean {
  if (!a || !b) return false;
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Enforce single-admin session authentication on protected API routes.
 * Returns 401 when unauthenticated. Accepts unused optional options so callers
 * remain compatible without enforcing multi-role RBAC checks.
 */
export async function requireApiAuth(_options?: {
  permission?: string | string[];
  roles?: string[];
}): Promise<{ user: any; errorResponse?: never } | { user?: never; errorResponse: NextResponse }> {
  const user = await getCurrentUser();
  if (!user || !user.isActive) {
    return {
      errorResponse: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }

  return { user };
}

/** Returns a safe generic 500 JSON response without leaking DB or stack internals. */
export function safeServerError(message = 'An internal server error occurred.'): NextResponse {
  return NextResponse.json({ error: message }, { status: 500 });
}
