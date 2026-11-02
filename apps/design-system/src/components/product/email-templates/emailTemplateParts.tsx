'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import VpnKeyOutlined from '@mui/icons-material/VpnKeyOutlined';
import { Button, StatusChip, type StatusIntent } from '@ds/components';

export function DetailField({
  icon,
  label,
  value,
  valueClassName,
}: {
  icon?: ReactNode;
  label: string;
  value: ReactNode;
  valueClassName?: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-1 py-3.5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-center sm:gap-x-6">
      <dt className="flex min-w-0 items-center gap-2 text-caption text-text-secondary">
        {icon ? (
          <span className="grid h-5 w-5 shrink-0 place-items-center text-icon" aria-hidden>
            {icon}
          </span>
        ) : null}
        <span>{label}</span>
      </dt>
      <dd
        className={['min-w-0 text-body-sm-strong text-text-primary', valueClassName].filter(Boolean).join(' ')}
      >
        {value}
      </dd>
    </div>
  );
}

function EmailCardShell({
  title,
  icon,
  status,
  ariaLabel,
  children,
  footer,
}: {
  title: string;
  icon: ReactNode;
  status?: { intent: StatusIntent; label: string };
  ariaLabel: string;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section
      className="overflow-hidden rounded-xl bg-surface ring-1 ring-border-subtle"
      aria-label={ariaLabel}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border-subtle bg-subtle px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid shrink-0 place-items-center text-icon" aria-hidden>
            {icon}
          </span>
          <p className="text-body-sm-strong text-text-primary">{title}</p>
        </div>
        {status ? <StatusChip intent={status.intent} label={status.label} dot /> : null}
      </div>
      {children}
      {footer}
    </section>
  );
}

export function EmailDetailCard({
  title,
  icon,
  status,
  ariaLabel,
  children,
  footer,
}: {
  title: string;
  icon: ReactNode;
  status?: { intent: StatusIntent; label: string };
  ariaLabel: string;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <EmailCardShell title={title} icon={icon} status={status} ariaLabel={ariaLabel} footer={footer}>
      {children ? (
        <dl className="divide-y divide-border-subtle bg-surface px-4 sm:px-5">{children}</dl>
      ) : null}
    </EmailCardShell>
  );
}

export function PrimaryCtaButton({ label }: { label: string }) {
  return (
    <div className="w-full sm:w-fit">
      <Button
        variant="primary"
        size="md"
        className="!w-full sm:!w-auto"
        tabIndex={-1}
        onClick={(e) => e.preventDefault()}
      >
        {label}
      </Button>
    </div>
  );
}

/** The one wording for a button's fallback link, in every template. */
export const FALLBACK_LINK_LABEL = 'If the button does not work, copy and paste this link into your browser:';

export function FallbackLinkBlock({ url }: { url: string }) {
  return (
    <div className="rounded-md bg-subtle px-3 py-2.5 ring-1 ring-border-subtle">
      <p className="text-caption text-text-secondary">
        {FALLBACK_LINK_LABEL}
      </p>
      <p className="mt-1 break-all text-body-sm">
        <a
          href={url}
          className="text-text-link underline underline-offset-2"
          tabIndex={-1}
          onClick={(e) => e.preventDefault()}
        >
          {url}
        </a>
      </p>
    </div>
  );
}

export function CtaWithFallback({ buttonLabel, url }: { buttonLabel: string; url: string }) {
  return (
    <>
      <PrimaryCtaButton label={buttonLabel} />
      <FallbackLinkBlock url={url} />
    </>
  );
}

export function ErrorMessageAlert({ message }: { message: string }) {
  return (
    <div
      className="rounded-lg px-3 py-3 ring-1 ring-[var(--ds-color-status-danger-border)] sm:px-4"
      style={{ backgroundColor: 'var(--ds-color-status-danger-subtle)' }}
      role="alert"
    >
      <div className="flex items-center gap-2">
        <ErrorOutlineOutlined
          sx={{ fontSize: 16, color: 'var(--ds-color-status-danger-fg)', flexShrink: 0 }}
          aria-hidden
        />
        <p className="text-caption-medium text-[var(--ds-color-status-danger-fg)]">Error Message</p>
      </div>
      <p className="mt-1 break-words pl-6 text-body-sm text-text-primary">{message}</p>
    </div>
  );
}

/**
 * A link inside a sentence. Descriptive text, never the bare URL; blue and underlined, because
 * many mail clients drop colour and a link must not rely on colour alone. The real address is in
 * `href`, which the reader sees on hover before following it.
 */
export function EmailTextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="text-body-sm-medium text-text-link underline underline-offset-2"
      tabIndex={-1}
      onClick={(e) => e.preventDefault()}
    >
      {children}
    </a>
  );
}

export function ResourceListCard({
  title,
  icon,
  items,
  groups,
  ariaLabel,
}: {
  title: string;
  icon: ReactNode;
  /** A single untitled list. */
  items?: string[];
  /** Named groups, such as Application and Entitlement. */
  groups?: { label: string; items: string[] }[];
  ariaLabel: string;
}) {
  const sections = groups ?? [{ label: '', items: items ?? [] }];
  return (
    <EmailCardShell title={title} icon={icon} ariaLabel={ariaLabel}>
      <div>
        {sections.map((group, index) => (
          <div key={group.label || 'items'} className={index > 0 ? 'border-t border-border-subtle' : undefined}>
            {group.label ? (
              <p className="bg-subtle px-4 pb-1 pt-2.5 text-overline uppercase text-text-tertiary sm:px-5">
                {group.label}
              </p>
            ) : null}
            <ul className="divide-y divide-border-subtle bg-surface px-4 py-1 sm:px-5">
              {group.items.map((item) => (
                <li key={item} className="py-3 text-body-sm-strong text-text-primary">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </EmailCardShell>
  );
}

export function TempPasswordCard({
  password,
  applicationName,
  title = 'Login Credentials',
}: {
  password: string;
  applicationName: string;
  title?: string;
}) {
  return (
    <EmailDetailCard
      title={title}
      icon={<VpnKeyOutlined sx={{ fontSize: 18 }} />}
      ariaLabel="Login credentials"
    >
      <DetailField
        icon={<AppsOutlined sx={{ fontSize: 16 }} />}
        label="Application"
        value={applicationName}
      />
      <DetailField
        icon={<VpnKeyOutlined sx={{ fontSize: 16 }} />}
        label="Password"
        value={password}
        valueClassName="font-mono break-all"
      />
    </EmailDetailCard>
  );
}

export function ExpiryNote({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-1.5 text-body-sm text-warning">
      <AccessTimeOutlined sx={{ fontSize: 16 }} aria-hidden />
      <span>{label}</span>
    </div>
  );
}

/**
 * Names on one line: as many as fit, then "+n" for the rest (hover lists them). A value row
 * keeps one height, so a long list never pushes the card into a second line.
 */
export function FitList({ items }: { items: string[] }) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [count, setCount] = useState(items.length);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const measure = measureRef.current;
    if (!box || !measure) return;
    const fit = () => {
      // The "+n" pill is wider than its text; leave room for its padding.
      const width = box.clientWidth - 20;
      for (let k = items.length; k >= 1; k--) {
        const rest = items.length - k;
        measure.textContent = items.slice(0, k).join(', ') + (rest ? ` +${rest}` : '');
        if (measure.offsetWidth <= width) {
          setCount(k);
          return;
        }
      }
      setCount(1);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, [items]);

  const rest = items.slice(count);
  return (
    <span ref={boxRef} className="relative flex min-w-0 items-center gap-1.5">
      <span ref={measureRef} aria-hidden className="invisible absolute whitespace-nowrap" />
      <span className="min-w-0 truncate">{items.slice(0, count).join(', ')}</span>
      {rest.length > 0 && (
        <span
          className="shrink-0 rounded-pill bg-subtle px-1.5 text-caption-medium text-text-secondary"
          title={rest.join(', ')}
        >
          +{rest.length}
        </span>
      )}
    </span>
  );
}

export function EmailBodyStack({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4 sm:gap-5">{children}</div>;
}
