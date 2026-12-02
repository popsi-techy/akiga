'use client';

import * as React from 'react';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import { Button, InfoBanner, Input } from '@ds/components';
import { Monogram, useBranding } from '@/components/product/BrandMark';
import { applyFavicon, faviconSrc } from '@/data/branding';
import { ForgotPasswordFlow } from '@/components/product/auth/ForgotPasswordFlow';

/**
 * Sign in — the gate in front of the whole app.
 *
 * Half illustration, half form. The form only posts to /api/auth/login; the ID and password
 * are checked on the server and never reach this page, so there is nothing to find in
 * DevTools. On small screens the illustration drops and the form takes the width.
 *
 * The tenant's own brand leads the form: the monogram and product name from System settings ›
 * Branding (and its favicon on the tab), so users meet the same marks they will see inside.
 */
export default function LoginPage() {
  const [id, setId] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [show, setShow] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  // Forgot password swaps in for the form, in the same column.
  const [forgot, setForgot] = React.useState(false);
  const branding = useBranding();
  const name = branding.productName.trim() || 'IGA';
  React.useEffect(() => applyFavicon(faviconSrc(branding)), [branding]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id.trim() || !password || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, password }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setError(body.error ?? 'Sign in failed. Try again.');
        setBusy(false);
        return;
      }
      // Back to the page that sent them here — same-site paths only, never another origin.
      const next = new URLSearchParams(window.location.search).get('next');
      window.location.replace(next && next.startsWith('/') && !next.startsWith('//') ? next : '/');
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
      setBusy(false);
    }
  };

  return (
    <main className="grid min-h-screen bg-surface lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-subtle lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element -- a local SVG, no optimisation to gain */}
        <img src="/login-illustration.svg" alt="" className="absolute inset-0 h-full w-full object-cover" />
      </div>

      {/* Relative: the forgot-password steps pin Back to Sign In to this panel's top-left corner. */}
      <div className="relative flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[400px]">
          {forgot ? (
            <ForgotPasswordFlow initialEmail={id} onDone={() => setForgot(false)} />
          ) : (
          <>
          <div className="text-center">
            <div className="flex justify-center">
              <Monogram branding={branding} size={48} />
            </div>
            <h1 className="mt-6 text-h3 text-text-primary">Sign in to {name}</h1>
            <p className="mt-2 text-body text-text-secondary">Enter the ID and password provided to you.</p>
          </div>

          <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
            {error && <InfoBanner tone="danger" title="Sign in Failed" description={error} />}
            <Input
              label="ID"
              required
              autoFocus
              autoComplete="username"
              placeholder="Enter your ID"
              value={id}
              onChange={(e) => setId(e.target.value)}
            />
            {/* The password and its rescue link as one group: the link sits right under the field. */}
            <div>
            <Input
              label="Password"
              required
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              endAdornment={
                <button
                  type="button"
                  aria-label={show ? 'Hide Password' : 'Show Password'}
                  onClick={() => setShow((s) => !s)}
                  className="grid h-7 w-7 place-items-center rounded-md text-icon hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                >
                  {show ? <VisibilityOffOutlined sx={{ fontSize: 18 }} /> : <VisibilityOutlined sx={{ fontSize: 18 }} />}
                </button>
              }
            />
            <div className="mt-1.5 flex justify-end">
              <button
                type="button"
                onClick={() => setForgot(true)}
                className="rounded-sm text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
              >
                Forgot Password?
              </button>
            </div>
            </div>
            <Button type="submit" fullWidth loading={busy} disabled={!id.trim() || !password}>
              {busy ? 'Signing in…' : 'Sign In'}
            </Button>
          </form>
          </>
          )}
        </div>
      </div>
    </main>
  );
}
