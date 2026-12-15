import { NextRequest, NextResponse } from 'next/server';

/**
 * Global Edge/Node Middleware for security headers and sensitive endpoint cache control.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/uploads/')) {
    const filePart = pathname.slice('/uploads/'.length);
    if (filePart && !filePart.includes('/') && !filePart.includes('..')) {
      const rewriteUrl = request.nextUrl.clone();
      rewriteUrl.pathname = `/api/media/file/${filePart}`;
      return NextResponse.rewrite(rewriteUrl);
    }
  }

  const response = NextResponse.next();

  // Baseline security headers on all matched responses (including dynamic API routes)
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), interest-cohort=()');
  response.headers.set('X-XSS-Protection', '1; mode=block');

  // Never allow caching on auth, user, or admin API endpoints
  if (
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/users') ||
    pathname.startsWith('/api/settings') ||
    pathname.startsWith('/api/ai-news')
  ) {
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    response.headers.set('Pragma', 'no-cache');
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except static files and image optimization internals.
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
