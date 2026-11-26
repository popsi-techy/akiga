'use client';

import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import VpnKeyOutlined from '@mui/icons-material/VpnKeyOutlined';
import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlineOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import ReportOutlined from '@mui/icons-material/ReportOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import DoNotDisturbOnOutlined from '@mui/icons-material/DoNotDisturbOnOutlined';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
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
    <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-center sm:gap-x-6">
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
  pill,
  ariaLabel,
  children,
  footer,
}: {
  title: string;
  icon: ReactNode;
  status?: { intent: StatusIntent; label: string };
  /** A custom right-hand mark (a deadline pill) when a status chip is not the right one. */
  pill?: ReactNode;
  ariaLabel: string;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section
      className="overflow-hidden rounded-md bg-surface ring-1 ring-border"
      aria-label={ariaLabel}
    >
      {/* Grey header band: shipped to development (Oct 2026), so it stays. */}
      <div className="flex items-center justify-between gap-3 border-b border-border-subtle bg-subtle px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid shrink-0 place-items-center text-icon" aria-hidden>
            {icon}
          </span>
          <p className="text-body-sm-strong text-text-primary">{title}</p>
        </div>
        {status ? <StatusChip intent={status.intent} label={status.label} dot /> : pill ?? null}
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
          className="text-text-link underline-offset-2 hover:underline"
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

/** The error, in its own red box. `title` names what failed; it defaults to the generic label. */
export function ErrorMessageAlert({ message, title = 'Error Message' }: { message: string; title?: string }) {
  return (
    <div
      className="rounded-md px-3 py-3 ring-1 ring-[var(--ds-color-status-danger-border)] sm:px-4"
      style={{ backgroundColor: 'var(--ds-color-status-danger-subtle)' }}
      role="alert"
    >
      <div className="flex items-center gap-2">
        <ErrorOutlineOutlined
          sx={{ fontSize: 16, color: 'var(--ds-color-status-danger-fg)', flexShrink: 0 }}
          aria-hidden
        />
        <p className="text-caption-medium text-[var(--ds-color-status-danger-fg)]">{title}</p>
      </div>
      <p className="mt-1 break-words pl-6 text-body-sm text-text-primary">{message}</p>
    </div>
  );
}

/**
 * A link inside a sentence. Descriptive text, never the bare URL. Colour marks it;
 * the underline appears on hover so the line stays quiet at rest.
 */
export function EmailTextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="text-body-sm-medium text-text-link underline-offset-2 hover:underline"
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
  // One rhythm across every template: 24px between blocks.
  return <div className="flex flex-col gap-6">{children}</div>;
}

export type NoticeImpactLevel = 'none' | 'limited' | 'brief' | 'outage' | 'resolved';

/** Severity to tone and mark: what the reader feels before reading a word. */
const IMPACT: Record<NoticeImpactLevel, { tone: 'success' | 'info' | 'warning' | 'danger'; Icon: typeof InfoOutlined }> = {
  none: { tone: 'success', Icon: CheckCircleOutlineOutlined },
  resolved: { tone: 'success', Icon: TaskAltOutlined },
  limited: { tone: 'info', Icon: InfoOutlined },
  brief: { tone: 'warning', Icon: WarningAmberOutlined },
  outage: { tone: 'danger', Icon: ReportOutlined },
};

/**
 * NoticeCallout — one verdict in a tinted, outlined box: the icon on the left, the headline and
 * its detail stacked on the right.
 * One headline, no label above it: the headline is the answer ("A Brief Interruption May
 * Occur"), so a "Expected Impact" caption would only add a tier to read past.
 */
function NoticeCallout({
  tone,
  Icon,
  headline,
  ariaLabel,
  children,
}: {
  tone: 'success' | 'info' | 'warning' | 'danger' | 'neutral';
  Icon: typeof InfoOutlined;
  headline: string;
  ariaLabel: string;
  children?: ReactNode;
}) {
  const neutral = tone === 'neutral';
  return (
    <section
      aria-label={ariaLabel}
      className="overflow-hidden rounded-md ring-1"
      style={{
        backgroundColor: neutral ? 'var(--ds-color-background-subtle)' : `var(--ds-color-status-${tone}-subtle)`,
        ['--tw-ring-color' as string]: neutral ? 'var(--ds-color-border-default)' : `var(--ds-color-status-${tone}-border)`,
      }}
    >
      {/* Icon on the left; the headline and its description stacked on the right. */}
      <div className="flex items-start gap-2.5 px-4 py-3">
        <Icon
          sx={{ fontSize: 18, flexShrink: 0, color: neutral ? 'var(--ds-color-icon-default)' : `var(--ds-color-status-${tone}-fg)` }}
          aria-hidden
        />
        <div className="min-w-0">
          <p className="text-body-sm-strong text-text-primary">{headline}</p>
          {children ? <p className="mt-0.5 text-body-sm text-text-secondary">{children}</p> : null}
        </div>
      </div>
    </section>
  );
}

function ServiceName({ name }: { name: string }) {
  return <span className="font-emphasis text-text-primary">{name}</span>;
}

/** "Access requests, Access reviews and Provisioning" — names carry the emphasis. */
function listPhrase(items: string[]): ReactNode {
  if (items.length === 1) return <ServiceName name={items[0]} />;
  if (items.length === 2) {
    return (
      <>
        <ServiceName name={items[0]} /> and <ServiceName name={items[1]} />
      </>
    );
  }
  return (
    <>
      {items.slice(0, -1).map((item, i) => (
        <Fragment key={item}>
          {i > 0 ? ', ' : null}
          <ServiceName name={item} />
        </Fragment>
      ))}{' '}
      and <ServiceName name={items[items.length - 1]} />
    </>
  );
}

/**
 * Named services stay in the description. One name or three, it is still a
 * sentence — not a second list under the callout.
 */
function serviceDescription(affected?: string[], available?: string[]): ReactNode {
  const sentences: ReactNode[] = [];
  if (affected?.length) {
    sentences.push(
      <Fragment key="down">
        {listPhrase(affected)} {affected.length === 1 ? 'is unavailable' : 'are unavailable'}.
      </Fragment>,
    );
  }
  if (available?.length) {
    sentences.push(
      <Fragment key="up">
        {listPhrase(available)} {available.length === 1 ? 'remains available' : 'remain available'}.
      </Fragment>,
    );
  }
  if (sentences.length === 0) return null;
  return sentences.map((sentence, i) => (
    <Fragment key={i}>
      {i > 0 ? ' ' : null}
      {sentence}
    </Fragment>
  ));
}

/**
 * NoticeImpact — "will my users notice?".
 *
 * A tinted callout: the verdict, then its description. When the notice names
 * services, those names go in the description — what is unavailable, then what
 * remains available — so two or three failures stay in the same format as one.
 */
export function NoticeImpact({
  title,
  level,
  headline,
  children,
  affected,
  available,
}: {
  title: string;
  level: NoticeImpactLevel;
  headline: string;
  children?: ReactNode;
  affected?: string[];
  available?: string[];
}) {
  const { tone, Icon } = IMPACT[level];
  const services = serviceDescription(affected, available);
  const note = typeof children === 'string' ? children : children ?? null;
  return (
    <NoticeCallout tone={tone} Icon={Icon} headline={headline} ariaLabel={title}>
      {services ? (
        <>
          {services}
          {note ? <> {note}</> : null}
        </>
      ) : (
        children
      )}
    </NoticeCallout>
  );
}

/**
 * NoticeAction — "do I have to do anything?".
 *
 * Nothing to do: a neutral callout, so the reader can stop. Something to do: the same card as
 * the window card above it, the action as its title and the deadline as its pill, the steps as
 * ruled rows with a quiet number, ready to paste into a ticket. A "do not" (caution) takes the
 * stop mark in amber.
 */
export function NoticeAction({
  headline,
  text,
  steps,
  due,
  caution = false,
}: {
  headline: string;
  text?: string;
  steps?: string[];
  due?: string;
  caution?: boolean;
}) {
  if (!steps?.length && !due && !caution) {
    // Nothing to do is said in one grey row: the mark, the heading, and any note on the same line.
    return (
      <section aria-label="What you need to do" className="flex items-center gap-2 rounded-md bg-subtle px-4 py-3 ring-1 ring-border">
        <CheckCircleOutlineOutlined sx={{ fontSize: 18, flexShrink: 0, color: 'var(--ds-color-icon-default)' }} aria-hidden />
        <p className="text-body-sm text-text-secondary">
          <span className="text-body-sm-strong text-text-primary">{headline}</span>
          {text ? <span>. {text}</span> : null}
        </p>
      </section>
    );
  }
  return (
    <EmailCardShell
      title={headline}
      icon={
        caution ? (
          <DoNotDisturbOnOutlined sx={{ fontSize: 18, color: 'var(--ds-color-status-warning-fg)' }} />
        ) : (
          <AssignmentOutlined sx={{ fontSize: 18 }} />
        )
      }
      pill={
        due ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--ds-color-status-warning-subtle)] px-2.5 py-0.5 text-caption text-[var(--ds-color-status-warning-fg)] ring-1 ring-[var(--ds-color-status-warning-border)]">
            <AccessTimeOutlined sx={{ fontSize: 14 }} aria-hidden />
            {due}
          </span>
        ) : undefined
      }
      ariaLabel="What you need to do"
    >
      {/* The body follows the number of steps: one is a sentence, not a one-item list;
          several are a numbered checklist. A note rides with them, never as a fake extra step. */}
      <div className="bg-surface px-4 sm:px-5">
        {steps && steps.length > 1 ? (
          <ol className="divide-y divide-border-subtle">
            {steps.map((step, i) => (
              <li key={step} className="flex items-baseline gap-3 py-3 text-body-sm text-text-primary">
                <span className="w-4 shrink-0 text-right tabular-nums text-text-tertiary">{i + 1}.</span>
                <span className="min-w-0">{step}</span>
              </li>
            ))}
            {text ? <li className="py-3 text-body-sm text-text-secondary">{text}</li> : null}
          </ol>
        ) : (
          <div className="py-3">
            {steps?.length === 1 ? <p className="text-body-sm text-text-primary">{steps[0]}</p> : null}
            {text ? (
              <p className={['text-body-sm text-text-secondary', steps?.length === 1 ? 'mt-1' : ''].join(' ')}>{text}</p>
            ) : null}
          </div>
        )}
      </div>
    </EmailCardShell>
  );
}
