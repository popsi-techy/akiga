'use client';

import * as React from 'react';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import { Button, InfoBanner, Input, TextAction } from '@ds/components';
import { Monogram, useBranding } from '@/components/product/BrandMark';
import { applyFavicon, faviconSrc } from '@/data/branding';
import { ForgotPasswordFlow } from '@/components/product/auth/ForgotPasswordFlow';
import { LanguageMenu } from '@/components/product/auth/LanguageMenu';

/**
 * Sign in — the gate in front of the whole app.
 *
 * Half illustration, half form. The form only posts to /api/auth/login; the email and password
 * are checked on the server and never reach this page, so there is nothing to find in
 * DevTools. On small screens the illustration drops and the form takes the width.
 *
 * Sign In is always active: pressing it with something missing says so under that field and moves
 * focus there. Wrong details show under Password, worded for both, so the page never says which
 * one was wrong. Only a failure that is no field's fault (server, connection) uses the banner.
 *
 * The tenant's own brand leads the form: the monogram from System settings ›
 * Branding (and its favicon on the tab), so users meet the same marks they will see inside.
 */
export default function LoginPage() {
  const [id, setId] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [show, setShow] = React.useState(false);
  const [errors, setErrors] = React.useState<{ id?: string; password?: string; form?: string }>({});
  const idRef = React.useRef<HTMLInputElement>(null);
  const passwordRef = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  // Forgot password swaps in for the form, in the same column.
  const [forgot, setForgot] = React.useState(false);
  const branding = useBranding();
  React.useEffect(() => applyFavicon(faviconSrc(branding)), [branding]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    // Presence only: the sign-in ID is not always an email, so its format is not checked here.
    const missing = {
      id: id.trim() ? undefined : 'Enter your email.',
      password: password ? undefined : 'Enter your password.',
    };
    setErrors(missing);
    if (missing.id || missing.password) {
      (missing.id ? idRef : passwordRef).current?.focus();
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, password }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (res.status === 401) {
          setErrors({ password: body.error ?? 'Invalid email or password.' });
          passwordRef.current?.focus();
        } else {
          setErrors({ form: body.error ?? 'Something went wrong. Try again.' });
        }
        setBusy(false);
        return;
      }
      // Back to the page that sent them here — same-site paths only, never another origin.
      const next = new URLSearchParams(window.location.search).get('next');
      window.location.replace(next && next.startsWith('/') && !next.startsWith('//') ? next : '/');
    } catch {
      setErrors({ form: 'Could not reach the server. Check your connection and try again.' });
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
      {/* More room above than below, so a tall step's logo stays clear of the two top controls. */}
      <div className="relative flex items-center justify-center px-6 pb-12 pt-24">
        {/* Top-right on every step, opposite Back to Sign In. */}
        <div className="absolute right-6 top-6 sm:right-8 sm:top-8">
          <LanguageMenu />
        </div>
        <div className="w-full max-w-[400px]">
          {forgot ? (
            <ForgotPasswordFlow initialEmail={id} onDone={() => setForgot(false)} />
          ) : (
          <>
          <div className="text-center">
            <div className="flex justify-center">
              <Monogram branding={branding} size={48} />
            </div>
            <h1 className="mt-6 text-h2 text-text-primary">Sign In</h1>
            <p className="mt-2 text-body text-text-secondary">Enter your email and password to continue.</p>
          </div>

          <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
            {errors.form && <InfoBanner tone="danger" title="Sign In Failed" description={errors.form} />}
            <Input
              label="Email"
              type="email"
              required
              autoFocus
              autoComplete="username"
              placeholder="Enter your email"
              value={id}
              onChange={(e) => {
                setId(e.target.value);
                // Wrong details may have been the email, so editing it clears that message too.
                setErrors({});
              }}
              inputRef={idRef}
              error={errors.id}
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
              onChange={(e) => {
                setPassword(e.target.value);
                setErrors((prev) => ({ id: prev.id }));
              }}
              inputRef={passwordRef}
              error={errors.password}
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
              <TextAction onClick={() => setForgot(true)}>Forgot Password?</TextAction>
            </div>
            </div>
            <div className="pt-2">
            <Button type="submit" fullWidth loading={busy}>
              {busy ? 'Signing in…' : 'Sign In'}
            </Button>
            </div>
          </form>
          </>
          )}
        </div>
      </div>
    </main>
  );
}
