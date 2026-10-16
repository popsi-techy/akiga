import { NextResponse } from 'next/server';
import { SESSION_COOKIE } from '@/lib/auth/session';

/** Ends the session: clears the cookie, so the next request goes to the login page. */
export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}
