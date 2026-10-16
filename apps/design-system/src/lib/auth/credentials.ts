/**
 * The one fixed login for this deployment — SERVER ONLY.
 *
 * Imported by the middleware and the /api/auth route handlers, both of which run on the
 * server (Vercel edge / Node). Never import this from a client component ('use client'):
 * that would put these values into the browser bundle, where DevTools can read them.
 *
 * To change the login, edit these values and redeploy. Changing SESSION_SECRET also signs
 * every existing session out.
 */
export const LOGIN_ID = 'akiga-admin';
export const LOGIN_PASSWORD = 'qF5Zlfr2Hp36F0';

/** Signs the session cookie so it cannot be forged in DevTools. */
export const SESSION_SECRET = 'd0f11f61439835679fcf420f600eaa5a8fd24f7cbb86d13c041f66b6b6461828';
