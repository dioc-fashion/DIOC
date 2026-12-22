import { NextRequest, NextResponse } from 'next/server';

function applySecurityHeaders(response: NextResponse) {
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  return response;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === '/api/admin' || pathname.startsWith('/api/admin/')) {
    return applySecurityHeaders(NextResponse.json(
      { error: 'The cloud admin API has been retired. Use DIOC Local Administration.' },
      { status: 410 },
    ));
  }
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return applySecurityHeaders(NextResponse.redirect(new URL('/local-admin', request.url)));
  }
  const response = NextResponse.next();
  applySecurityHeaders(response);
  response.headers.set(
    'Cache-Control',
    pathname === '/api/catalog' ? 'no-store, no-cache, must-revalidate' : 'public, max-age=0, must-revalidate',
  );
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
