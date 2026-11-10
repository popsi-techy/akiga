'use client';

import * as React from 'react';
import BusinessOutlined from '@mui/icons-material/BusinessOutlined';
import LaptopOutlined from '@mui/icons-material/LaptopOutlined';
import { AppIcon, StatusChip, type StatusIntent } from '@ds/components';
import type { Severity, ReviewerStatus, AccessType } from '@/data/sod-types';
import { DATE_TIME_SEP, MONTH_ABBR } from '@/lib/datetime';

/** The DS union rather than a local copy — a duplicate silently misses new intents
 *  (it had no `caution`, so severity could not reach the orange step). */
type Intent = StatusIntent;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const ACCESS_TYPE_LABEL: Record<AccessType, string> = {
  entitlement: 'Entitlement',
  technicalRole: 'Technical Role',
  businessRole: 'Business Role',
};
export const isRole = (t: AccessType) => t !== 'entitlement';
/** Same one-hue-per-level ramp as `RiskScoreChip` — blue → yellow → orange → red —
 *  so a policy's severity and an access's risk score read on one scale. */
const SEV_INTENT: Record<Severity, Intent> = {
  critical: 'danger', // red
  high: 'caution', // orange
  medium: 'warning', // yellow
  low: 'info', // blue
};

export function SeverityChip({ severity, score }: { severity: Severity; score?: number }) {
  return <StatusChip intent={SEV_INTENT[severity]} dot={false} label={score != null ? `${cap(severity)} (${score})` : cap(severity)} />;
}

export const REVIEWER_STATUS_META: Record<ReviewerStatus, { label: string; intent: Intent }> = {
  notStarted: { label: 'Not Started', intent: 'neutral' },
  inProgress: { label: 'In Progress', intent: 'warning' },
  completed: { label: 'Completed', intent: 'success' },
  revising: { label: 'Revising', intent: 'info' },
};
/**
 * V3 list + workspace — open reviews read as Pending, not Not Started.
 *
 * Three states, three hues: Pending amber (untouched, waiting on the reviewer),
 * In Progress blue (started — work in hand, nothing outstanding to prompt), Completed
 * green. In Progress was amber too, which made the two open states indistinguishable
 * at a glance in the Status column.
 *
 * `revising` keeps the same blue but nothing renders it — V3 reports only the three
 * states above, and a resolution being amended stays Completed.
 */
export const REVIEWER_STATUS_META_V3: Record<ReviewerStatus, { label: string; intent: Intent }> = {
  notStarted: { label: 'Pending', intent: 'warning' },
  inProgress: { label: 'In Progress', intent: 'info' },
  completed: { label: 'Completed', intent: 'success' },
  revising: { label: 'Revising', intent: 'info' },
};
export function ReviewerStatusPill({ status }: { status: ReviewerStatus }) {
  const m = REVIEWER_STATUS_META[status];
  return <StatusChip intent={m.intent} label={m.label} />;
}
export function ReviewerStatusPillV3({ status }: { status: ReviewerStatus }) {
  const m = REVIEWER_STATUS_META_V3[status];
  return <StatusChip intent={m.intent} label={m.label} />;
}

/** Access conflicts column — tab-aware count pill for the SoD Resolution list. */
export function AccessConflictPill({
  tab,
  pendingCount,
  acceptedRiskCount,
}: {
  tab: 'active' | 'acceptedRisk' | 'history';
  pendingCount: number;
  acceptedRiskCount: number;
}) {
  if (tab === 'acceptedRisk') {
    return (
      <StatusChip dot={false} intent="danger" label={`${acceptedRiskCount} accepted risk`} />
    );
  }
  const n = tab === 'history' ? 0 : pendingCount;
  return <StatusChip dot={false} intent={n === 0 ? 'success' : 'warning'} label={`${n} pending`} />;
}

/**
 * App mark, muted app name, emphasised access name — the SoD access pill.
 *
 * `children` is the trailing affordance (the info tip on SoD chips). Preview
 * and other summaries omit it. `danger` tints the names when that access is
 * staged for removal, same as the resolution chips.
 */
/**
 * The leading mark for one access in a row or chip. An entitlement belongs to one
 * application, so it shows that app's logo; a role (technical or business) is NOT tied to one
 * application — it can bundle access from several — so it shows the role's own mark, never an
 * app logo. Pair with `accessAppName`, which is null for a role.
 */
export function AccessLead({
  access,
  size = 20,
  tile = 'subtle',
}: {
  access: { appName: string; type: AccessType };
  size?: number;
  /**
   * The tile's fill, the opposite of what it sits on so it always reads as a tile: `subtle`
   * (grey, the default) on a white row, `surface` (white) inside a grey chip.
   */
  tile?: 'subtle' | 'surface';
}) {
  if (isRole(access.type)) {
    const Icon = access.type === 'businessRole' ? BusinessOutlined : LaptopOutlined;
    return (
      <span
        aria-hidden
        className={`inline-flex shrink-0 items-center justify-center rounded-md text-icon ${tile === 'surface' ? 'bg-surface' : 'bg-subtle'}`}
        style={{ width: size, height: size }}
      >
        <Icon sx={{ fontSize: Math.round(size * 0.68) }} />
      </span>
    );
  }
  return <AppBadge app={access.appName} size={size} variant={tile} appearance="logo" />;
}

/**
 * Revoked access as one line of copy: "entitlements Data Export (Salesforce) and Read Access
 * (Google Workspace)". The type leads when every item shares it and goes on each item when they
 * differ; only an entitlement names its application — a role spans applications. Used by the
 * Review Timeline ("Revoked …") and Preview & Submit ("… will be revoked"), so they match.
 */
export function revokedAccessPhrase(accesses: Array<{ name: string; appName: string; type: AccessType }>): string {
  if (accesses.length === 0) return 'access';
  const types = [...new Set(accesses.map((a) => ACCESS_TYPE_LABEL[a.type].toLowerCase()))];
  const lead = types.length === 1 ? `${types[0]}${accesses.length > 1 ? 's' : ''} ` : '';
  const items = accesses.map(
    (a) =>
      `${types.length === 1 ? '' : `${ACCESS_TYPE_LABEL[a.type].toLowerCase()} `}${a.name}${isRole(a.type) ? '' : ` (${a.appName})`}`,
  );
  const list = items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items[0];
  return `${lead}${list}`;
}

/** The application an access belongs to — null for a role, which spans applications. */
export const accessAppName = (access: { appName: string; type: AccessType }) =>
  isRole(access.type) ? null : access.appName;

export function AccessChip({
  appName,
  name,
  type,
  danger = false,
  children,
}: {
  appName: string;
  name: string;
  /**
   * A role is not tied to one application: it can bundle access from several. Given a role
   * type, the pill shows the role's mark (the same icons the Roles nav uses) and drops the
   * app name, instead of tagging the role with one app's logo.
   */
  type?: AccessType;
  danger?: boolean;
  children?: React.ReactNode;
}) {
  const role = type === 'businessRole' || type === 'technicalRole';
  if (role) {
    const Icon = type === 'businessRole' ? BusinessOutlined : LaptopOutlined;
    return (
      <span
        className={[
          'inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-pill bg-subtle py-1 pl-1.5 pr-2 text-caption',
          danger ? 'text-[var(--ds-color-status-danger-fg)]' : '',
        ].join(' ')}
        title={name}
      >
        <span
          aria-hidden
          className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md bg-surface text-icon"
        >
          <Icon sx={{ fontSize: 13 }} />
        </span>
        <span className={['min-w-0 truncate font-emphasis', danger ? '' : 'text-text-primary'].join(' ')}>
          {name}
        </span>
        {children}
      </span>
    );
  }
  return (
    <span
      className={[
        // max-w-full + min-w-0: the pill never outgrows its cell — the access name truncates.
        'inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-pill bg-subtle py-1 pl-1.5 pr-2 text-caption',
        danger ? 'text-[var(--ds-color-status-danger-fg)]' : '',
      ].join(' ')}
      title={`${appName} ${name}`}
    >
      <AppBadge app={appName} size={18} variant="surface" appearance="logo" />
      <span className={danger ? 'shrink-0' : 'shrink-0 text-text-tertiary'}>{appName}</span>
      <span className={['min-w-0 truncate font-emphasis', danger ? '' : 'text-text-primary'].join(' ')}>
        {name}
      </span>
      {children}
    </span>
  );
}

/** Compact app marker.
 *  - `appearance="initial"` (default) — letter tile for dense lists elsewhere.
 *  - `appearance="logo"` — Design System AppIcon with real brand marks when known.
 *  `variant` picks the tile fill: `subtle` on canvas/surface, or `surface` inside tinted chips. */
export function AppBadge({
  app,
  logoFrom,
  size = 22,
  variant = 'subtle',
  appearance = 'initial',
}: {
  app: string;
  /** Catalog key when `app` is a custom instance name — typically the app type. */
  logoFrom?: string;
  size?: number;
  variant?: 'subtle' | 'surface';
  appearance?: 'initial' | 'logo';
}) {
  if (appearance === 'logo') {
    return <AppIcon app={app} logoFrom={logoFrom} size={size} variant={variant} />;
  }
  return (
    <span
      className={[
        'inline-flex shrink-0 items-center justify-center rounded-md text-caption-strong text-text-secondary',
        variant === 'surface' ? 'bg-surface' : 'bg-subtle',
      ].join(' ')}
      style={{ width: size, height: size }}
      title={app}
    >
      {app?.charAt(0).toUpperCase() || '?'}
    </span>
  );
}

const MONTHS = MONTH_ABBR;

// Re-exported rather than reimplemented: these are the house formats, and the copy that
// used to live here is what let SoD drift a separator away from everywhere else.
export { formatDate, formatDateTime } from '@/lib/datetime';
/**
 * Risk-acceptance expiry, e.g. "Nov 4, 2026 · 9:30 AM".
 *
 * `AcceptedRisk.untilAt` is a local wall-clock `YYYY-MM-DDTHH:MM`, so this parses
 * the parts directly rather than going through `Date` — no timezone shift, and the
 * output matches exactly what the reviewer typed.
 */
export function formatUntil(untilAt?: string): string {
  if (!untilAt) return '—';
  const [date, time] = untilAt.split('T');
  const [y, m, d] = (date ?? '').split('-').map(Number);
  const [hhRaw, mm] = (time ?? '').split(':');
  if (!y || !m || !d || hhRaw === undefined) return '—';
  const hh = Number(hhRaw);
  const ampm = hh >= 12 ? 'PM' : 'AM';
  return `${MONTHS[m - 1]} ${d}, ${y}${DATE_TIME_SEP}${hh % 12 || 12}:${mm ?? '00'} ${ampm}`;
}

