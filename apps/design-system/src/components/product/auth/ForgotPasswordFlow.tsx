'use client';

/**
 * Forgot password, for the sign-in page. A demo flow: nothing is sent and no password changes.
 * Every step is real UI so the journey can be reviewed end to end:
 *
 * 1. Forgot: the reader enters their email and asks for a reset link.
 * 2. Sent: the link is "on its way". In a real tenant the reader opens it from their inbox; here,
 *    Open Reset Link stands in for that click.
 * 3. Reset: a new password, checked live against the rules, typed twice.
 * 4. Done: back to sign in.
 *
 * The "sent" message never says whether the email has an account: a reset page that confirms
 * which emails exist is a way to list the tenant's users.
 */
import * as React from 'react';
import ArrowBack from '@mui/icons-material/ArrowBack';
import CheckCircle from '@mui/icons-material/CheckCircle';
import LockResetOutlined from '@mui/icons-material/LockResetOutlined';
import MarkEmailReadOutlined from '@mui/icons-material/MarkEmailReadOutlined';
import RadioButtonUnchecked from '@mui/icons-material/RadioButtonUnchecked';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import { Button, IconTile, InfoBanner, Input } from '@ds/components';

type Step = 'forgot' | 'sent' | 'reset' | 'done';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const RULES: { label: string; test: (p: string) => boolean }[] = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'An uppercase and a lowercase letter', test: (p) => /[A-Z]/.test(p) && /[a-z]/.test(p) },
  { label: 'A number', test: (p) => /\d/.test(p) },
  { label: 'A symbol, e.g. ! @ # $', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

function Heading({ icon, title, text }: { icon: React.ReactNode; title: string; text: React.ReactNode }) {
  return (
    <div className="text-center">
      <div className="flex justify-center">
        <IconTile icon={icon} size="lg" />
      </div>
      <h1 className="mt-6 text-h3 text-text-primary">{title}</h1>
      <p className="mt-2 text-body text-text-secondary">{text}</p>
    </div>
  );
}

/** Top-left of the form panel on every step but the last, so the way out is always in one place. */
export function BackToSignIn({ onClick }: { onClick: () => void }) {
  return (
    <div className="absolute left-6 top-6 sm:left-8 sm:top-8">
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-1.5 rounded-sm text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        <ArrowBack sx={{ fontSize: 16 }} aria-hidden />
        Back to Sign In
      </button>
    </div>
  );
}

function PasswordInput({
  label,
  value,
  onChange,
  error,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  autoFocus?: boolean;
}) {
  const [show, setShow] = React.useState(false);
  return (
    <Input
      label={label}
      required
      autoFocus={autoFocus}
      type={show ? 'text' : 'password'}
      autoComplete="new-password"
      placeholder={label === 'New Password' ? 'Enter a new password' : 'Enter the new password again'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      error={error}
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
  );
}

export function ForgotPasswordFlow({ initialEmail = '', onDone }: { initialEmail?: string; onDone: () => void }) {
  const [step, setStep] = React.useState<Step>('forgot');
  const [email, setEmail] = React.useState(EMAIL.test(initialEmail) ? initialEmail : '');
  const [touched, setTouched] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [resent, setResent] = React.useState(false);
  const [pw, setPw] = React.useState('');
  const [confirm, setConfirm] = React.useState('');

  const emailValid = EMAIL.test(email.trim());
  // A pause like a real request, so the button's loading state is seen.
  const fake = (then: () => void) => {
    setBusy(true);
    window.setTimeout(() => {
      setBusy(false);
      then();
    }, 700);
  };

  if (step === 'forgot') {
    return (
      <>
        <BackToSignIn onClick={onDone} />
        <Heading
          icon={<LockResetOutlined />}
          title="Forgot Your Password?"
          text="Enter the email of your account and we will send you a link to reset your password."
        />
        <form
          className="mt-8 space-y-5"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (emailValid && !busy) fake(() => setStep('sent'));
          }}
        >
          <Input
            label="Email"
            required
            autoFocus
            type="email"
            autoComplete="email"
            placeholder="Enter your email e.g. amelia.ford@acme.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setTouched(true)}
            error={touched && email.trim() !== '' && !emailValid ? 'Enter a valid email, e.g. amelia.ford@acme.com.' : undefined}
          />
          <Button type="submit" fullWidth loading={busy} disabled={!emailValid}>
            {busy ? 'Sending…' : 'Send Reset Link'}
          </Button>
        </form>
      </>
    );
  }

  if (step === 'sent') {
    return (
      <>
        <BackToSignIn onClick={onDone} />
        <Heading
          icon={<MarkEmailReadOutlined />}
          title="Check Your Email"
          text={
            <>
              If an account exists for <span className="text-body-strong text-text-primary">{email.trim()}</span>, a link to reset the
              password is on its way. The link expires in 30 minutes.
            </>
          }
        />
        <div className="mt-8 space-y-3">
          <InfoBanner description="Demo: no email is sent. Open the reset link here to continue." />
          <Button fullWidth onClick={() => setStep('reset')}>
            Open Reset Link
          </Button>
          <Button
            variant="secondary"
            fullWidth
            loading={busy}
            onClick={() =>
              fake(() => {
                setResent(true);
              })
            }
          >
            {busy ? 'Sending…' : 'Resend Link'}
          </Button>
          {resent && !busy && <p className="text-center text-body-sm text-text-secondary">A new link was sent. Earlier links no longer work.</p>}
        </div>
      </>
    );
  }

  if (step === 'reset') {
    const passes = RULES.map((r) => r.test(pw));
    const strong = passes.every(Boolean);
    const mismatch = confirm !== '' && confirm !== pw;
    return (
      <>
        <BackToSignIn onClick={onDone} />
        <Heading icon={<LockResetOutlined />} title="Set a New Password" text={<>For {email.trim()}. Choose one you have not used here before.</>} />
        <form
          className="mt-8 space-y-5"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (strong && confirm === pw && !busy) fake(() => setStep('done'));
          }}
        >
          <PasswordInput label="New Password" value={pw} onChange={setPw} autoFocus />
          {/* The rules tick off as they are met, so the reader never submits to find out. */}
          <ul className="-mt-2 space-y-1.5" aria-label="Password requirements">
            {RULES.map((r, i) => (
              <li key={r.label} className={['flex items-center gap-2 text-body-sm', passes[i] ? 'text-text-primary' : 'text-text-secondary'].join(' ')}>
                {passes[i] ? (
                  <CheckCircle sx={{ fontSize: 16 }} className="shrink-0 text-[var(--ds-color-status-success-fg)]" aria-hidden />
                ) : (
                  <RadioButtonUnchecked sx={{ fontSize: 16 }} className="shrink-0 text-icon-subtle" aria-hidden />
                )}
                {r.label}
                <span className="sr-only">{passes[i] ? '(met)' : '(not met)'}</span>
              </li>
            ))}
          </ul>
          <PasswordInput label="Confirm Password" value={confirm} onChange={setConfirm} error={mismatch ? 'The passwords do not match.' : undefined} />
          <Button type="submit" fullWidth loading={busy} disabled={!strong || confirm !== pw}>
            {busy ? 'Resetting…' : 'Reset Password'}
          </Button>
        </form>
      </>
    );
  }

  return (
    <>
      <Heading icon={<TaskAltOutlined />} title="Password Reset" text="Your password has been changed. Sign in with your new password." />
      <div className="mt-8">
        <Button fullWidth onClick={onDone}>
          Back to Sign In
        </Button>
      </div>
    </>
  );
}
