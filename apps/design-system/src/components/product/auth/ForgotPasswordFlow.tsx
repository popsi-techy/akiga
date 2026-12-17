'use client';

/**
 * Forgot password, for the sign-in page. A demo flow: nothing is sent and no password changes.
 * Every step is real UI so the journey can be reviewed end to end:
 *
 * 1. Forgot: the reader enters their email and asks for a reset link.
 * 2. Sent: the link is "on its way". In a real tenant the reader opens it from their inbox; here,
 *    clicking the "Check Your Email" title stands in for that click. It is a presenter's shortcut,
 *    so it deliberately shows no sign of being clickable. Resend Link waits
 *    RESEND_WAIT seconds after each send, so the inbox gets a chance first.
 * 3. Reset: a new password, checked live against the rules, typed twice.
 * 4. Done: back to sign in.
 *
 * The submit buttons are always active: pressing one with something missing or wrong says so under
 * the field and moves focus to the first one.
 *
 * The "sent" message never says whether the email has an account: a reset page that confirms
 * which emails exist is a way to list the tenant's users.
 */
import * as React from 'react';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import ArrowBack from '@mui/icons-material/ArrowBack';
import CheckCircle from '@mui/icons-material/CheckCircle';
import MailOutlined from '@mui/icons-material/MailOutlined';
import RadioButtonUnchecked from '@mui/icons-material/RadioButtonUnchecked';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import { Button, Input, TextAction, useToast } from '@ds/components';
import { Monogram, useBranding } from '@/components/product/BrandMark';

type Step = 'forgot' | 'sent' | 'reset' | 'done';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Seconds before the link can be sent again. */
const RESEND_WAIT = 30;

const RULES: { label: string; test: (p: string) => boolean }[] = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'An uppercase and a lowercase letter', test: (p) => /[A-Z]/.test(p) && /[a-z]/.test(p) },
  { label: 'A number', test: (p) => /\d/.test(p) },
  { label: 'A symbol, e.g. ! @ # $', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

function Heading({ title, text, onTitleClick }: { title: string; text: React.ReactNode; onTitleClick?: () => void }) {
  const branding = useBranding();
  return (
    <div className="text-center">
      <div className="flex justify-center">
        <Monogram branding={branding} size={48} />
      </div>
      <h1 className="mt-6 text-h2 text-text-primary" onClick={onTitleClick}>
        {title}
      </h1>
      <p className="mt-2 text-body text-text-secondary [text-wrap:balance]">{text}</p>
    </div>
  );
}

/** Top-left of the form panel on every step but the last, so the way out is always in one place. */
export function BackToSignIn({ onClick }: { onClick: () => void }) {
  return (
    // As tall as the language menu's button opposite, so the two sit on one line.
    <div className="absolute left-6 top-6 flex h-9 items-center sm:left-8 sm:top-8">
      <TextAction icon={<ArrowBack />} onClick={onClick}>
        Back to Sign In
      </TextAction>
    </div>
  );
}

function PasswordInput({
  label,
  value,
  onChange,
  error,
  autoFocus,
  inputRef,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  autoFocus?: boolean;
  inputRef?: React.Ref<HTMLInputElement>;
}) {
  const [show, setShow] = React.useState(false);
  return (
    <Input
      label={label}
      required
      autoFocus={autoFocus}
      inputRef={inputRef}
      type={show ? 'text' : 'password'}
      autoComplete="new-password"
      placeholder={label === 'New Password' ? 'Enter your new password' : 'Confirm your new password'}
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
  const toast = useToast();
  const [wait, setWait] = React.useState(0);
  React.useEffect(() => {
    if (wait <= 0) return;
    const t = window.setTimeout(() => setWait((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);
  const [pw, setPw] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  // Set by pressing a submit button: from then on an empty field is an error too.
  const [triedSend, setTriedSend] = React.useState(false);
  const [triedReset, setTriedReset] = React.useState(false);
  const emailRef = React.useRef<HTMLInputElement>(null);
  const pwRef = React.useRef<HTMLInputElement>(null);
  const confirmRef = React.useRef<HTMLInputElement>(null);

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
    const emailError =
      email.trim() === ''
        ? triedSend
          ? 'Enter your email.'
          : undefined
        : touched && !emailValid
          ? 'Enter a valid email, e.g. amelia.ford@acme.com.'
          : undefined;
    return (
      <>
        <BackToSignIn onClick={onDone} />
        <Heading
          title="Forgot Your Password?"
          text="Enter your email to get a password reset link."
        />
        <form
          className="mt-8 space-y-5"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (busy) return;
            setTouched(true);
            setTriedSend(true);
            if (emailValid) {
              fake(() => {
                setStep('sent');
                setWait(RESEND_WAIT);
              });
            } else emailRef.current?.focus();
          }}
        >
          <Input
            label="Email"
            required
            autoFocus
            type="email"
            autoComplete="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setTouched(true)}
            inputRef={emailRef}
            error={emailError}
          />
          <div className="pt-2">
            <Button type="submit" fullWidth loading={busy}>
              {busy ? 'Sending…' : 'Send Reset Link'}
            </Button>
          </div>
        </form>
      </>
    );
  }

  if (step === 'sent') {
    return (
      <>
        <BackToSignIn onClick={onDone} />
        <Heading
          title="Check Your Email"
          onTitleClick={() => setStep('reset')}
          text={
            <>
              If an account exists for <span className="text-body-strong text-text-primary">{email.trim()}</span>, a password reset link is on
              its way.
            </>
          }
        />
        <ul className="mt-6 flex flex-col gap-3 rounded-lg bg-subtle px-4 py-3.5 text-body-sm text-text-secondary">
          <li className="flex items-start gap-2.5">
            <AccessTimeOutlined sx={{ fontSize: 18 }} className="mt-px shrink-0 text-icon" aria-hidden />
            The password reset link expires in 30 minutes.
          </li>
          <li className="flex items-start gap-2.5">
            <MailOutlined sx={{ fontSize: 18 }} className="mt-px shrink-0 text-icon" aria-hidden />
            If you do not see the email, check your spam folder.
          </li>
        </ul>
        <div className="mt-6">
          <Button
            variant="secondary"
            fullWidth
            loading={busy}
            disabled={wait > 0}
            onClick={() =>
              fake(() => {
                toast.success('A new link was sent. Earlier links no longer work.');
                setWait(RESEND_WAIT);
              })
            }
          >
            {busy ? (
              'Sending…'
            ) : wait > 0 ? (
              <span className="tabular-nums">Resend Link in {wait}s</span>
            ) : (
              'Resend Link'
            )}
          </Button>
        </div>
      </>
    );
  }

  if (step === 'reset') {
    const passes = RULES.map((r) => r.test(pw));
    const strong = passes.every(Boolean);
    const pwError = !triedReset || strong ? undefined : pw ? 'The password does not meet every requirement below.' : 'Enter your new password.';
    const confirmError =
      confirm === '' ? (triedReset ? 'Confirm your new password.' : undefined) : confirm !== pw ? 'The passwords do not match.' : undefined;
    return (
      <>
        <BackToSignIn onClick={onDone} />
        <Heading
          title="Set a New Password"
          text={
            <>
              Create a new password for{' '}
              <span className="break-words text-body-strong text-text-primary">{email.trim()}</span>.
            </>
          }
        />
        <form
          className="mt-8 space-y-5"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (busy) return;
            setTriedReset(true);
            if (!strong) pwRef.current?.focus();
            else if (confirm !== pw) confirmRef.current?.focus();
            else fake(() => setStep('done'));
          }}
        >
          {/* The field and its rules as one group: 12 between them, 20 to the next field. */}
          <div>
          <PasswordInput label="New Password" value={pw} onChange={setPw} autoFocus inputRef={pwRef} error={pwError} />
          {/* The rules tick off as they are met, so the reader never submits to find out. */}
          <ul className="mt-3 space-y-1.5" aria-label="Password requirements">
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
          </div>
          <PasswordInput label="Confirm Password" value={confirm} onChange={setConfirm} inputRef={confirmRef} error={confirmError} />
          <div className="pt-2">
            <Button type="submit" fullWidth loading={busy}>
              {busy ? 'Resetting…' : 'Reset Password'}
            </Button>
          </div>
        </form>
      </>
    );
  }

  return (
    <>
      <Heading title="Password Reset" text="Your password has been changed. Sign in with your new password." />
      <div className="mt-8">
        <Button fullWidth onClick={onDone}>
          Back to Sign In
        </Button>
      </div>
    </>
  );
}
