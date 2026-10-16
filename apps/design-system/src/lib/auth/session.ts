/**
 * Session cookie — SERVER ONLY (middleware + route handlers).
 *
 * The cookie is `<expiry>.<signature>`: an expiry timestamp and an HMAC-SHA256 of it with
 * SESSION_SECRET. Without the secret nobody can mint a valid one, so a cookie hand-made in
 * DevTools is rejected. It is HttpOnly, so page scripts cannot read it either.
 *
 * Web Crypto only, so the same code runs in the edge middleware and in Node route handlers.
 */
import { SESSION_SECRET } from './credentials';

export const SESSION_COOKIE = 'akiga_session';
/** A session lasts seven days, then the login page asks again. */
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

const enc = new TextEncoder();

async function hmac(value: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(value));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Compares two strings without leaking, through timing, how much of them matched. */
export function safeEqual(a: string, b: string): boolean {
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export async function createSessionToken(): Promise<string> {
  const exp = String(Math.floor(Date.now() / 1000) + SESSION_MAX_AGE);
  return `${exp}.${await hmac(exp)}`;
}

export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const [exp, sig] = token.split('.');
  if (!exp || !sig || !/^\d+$/.test(exp)) return false;
  if (Number(exp) < Math.floor(Date.now() / 1000)) return false;
  return safeEqual(sig, await hmac(exp));
}
