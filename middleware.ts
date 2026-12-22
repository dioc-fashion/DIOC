import { NextRequest, NextResponse } from 'next/server';

export function middleware(request: NextRequest) {
  const hostname = request.headers.get('host')?.split(':')[0].toLowerCase();
  const { pathname } = request.nextUrl;
  if (pathname === '/api/admin' || pathname.startsWith('/api/admin/')) {
    return NextResponse.json({ error: 'The cloud admin API has been retired. Use DIOC Local Administration.' }, { status: 410 });
  }
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return NextResponse.redirect(new URL('/local-admin', request.url));
  }
  const response = NextResponse.next();
  response.headers.set(
    'Cache-Control',
    pathname === '/api/catalog' ? 'no-store, no-cache, must-revalidate' : 'public, max-age=0, must-revalidate',
  );
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
