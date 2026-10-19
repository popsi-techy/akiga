import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth/session';

/**
 * The login gate. Runs on the server before every page and API request: without a valid
 * signed session cookie, pages redirect to /login and API calls get 401 — the app's code
 * and data are never sent to a visitor who has not signed in.
 */
const PUBLIC_PATHS = ['/login', '/api/auth/login'];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const signedIn = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);

  if (PUBLIC_PATHS.includes(pathname)) {
    // Already signed in: the login page has nothing to offer.
    if (signedIn && pathname === '/login') return NextResponse.redirect(new URL('/', req.url));
    return NextResponse.next();
  }

  if (signedIn) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const login = new URL('/login', req.url);
  login.searchParams.set('next', pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  // Everything except Next's build assets and the two files the login page itself shows
  // (an uploaded monogram is a data URI, so only the default one needs to be public).
  matcher: ['/((?!_next/static|_next/image|favicon.ico|login-illustration.svg|brand/monogram.svg).*)'],
};
