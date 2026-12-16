import { NextResponse } from 'next/server';
import { LOGIN_ID, LOGIN_PASSWORD } from '@/lib/auth/credentials';
import { SESSION_COOKIE, SESSION_MAX_AGE, createSessionToken, safeEqual } from '@/lib/auth/session';

/** Checks the ID and password on the server and, when they match, sets the session cookie. */
export async function POST(req: Request) {
  let id = '';
  let password = '';
  try {
    const body = (await req.json()) as { id?: unknown; password?: unknown };
    id = typeof body.id === 'string' ? body.id.trim() : '';
    password = typeof body.password === 'string' ? body.password : '';
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  // Both compared every time, so a wrong ID and a wrong password take the same time.
  const idOk = safeEqual(id, LOGIN_ID);
  const passwordOk = safeEqual(password, LOGIN_PASSWORD);
  if (!(idOk && passwordOk)) {
    // A short pause slows down guessing.
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
