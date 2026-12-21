'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import Person from '@mui/icons-material/Person';
import Shield from '@mui/icons-material/Shield';
import Badge from '@mui/icons-material/Badge';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import CancelOutlined from '@mui/icons-material/CancelOutlined';
import CheckOutlined from '@mui/icons-material/CheckOutlined';
import {
  Avatar,
  Button,
  Card,
  DataTable,
  Drawer,
  FileAttachmentField,
  InfoBanner,
  InfoTip,
  Input,
  AppIcon,
  Meter,
  PeriodPicker,
  type PeriodValue,
  StatusChip,
  useToast,
  TextAction,
} from '@ds/components';
import { JustificationInset } from '@/components/product/requests/JustificationInset';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { applicationDescription } from '@/data/directory';
import { listBaselines } from '@/data/baselines';
import { catalogApps } from '@/data/seed';
import { countOf } from '@/components/product/certifications/accessReviewParts';
import { EntitlementNameWithInfo } from '@/components/product/sod/AccessDetails';
import {
  extensionNote,
  decideReviewRequest,
  formatRequestDate,
  formatRequestDateTime,
  getReviewRequest,
  slaElapsedPercent,
  timeRemainingDetail,
} from '@/data/access-requests';
import type { AccessRequest, AccessRequestType, CurrentAccess } from '@/data/access-request-types';
import { SeverityChip } from '@/components/product/sod/labels';
import {
  RequestStatusChip,
  recommendationIntent,
  recommendationTitle,
} from '@/components/product/review-requests/labels';

const LIST_HREF = '/iga/reviewer/review-requests';

const DAY = 86400000;

function itemSectionTitle(type: AccessRequestType, extension = false): string {
  if (extension) return type === 'entitlement' ? 'Entitlement to Extend' : 'Access to Extend';
  if (type === 'entitlement') return 'Requested Entitlement';
  if (type === 'application') return 'Requested Application';
  return 'Requested Technical Role';
}

/** Whole days from one date to another, ignoring the time of day. */
function daysBetween(from: string | number, to: string | number): number {
  const day = (t: string | number) => Math.floor(new Date(t).getTime() / DAY);
  return day(to) - day(from);
}

/** A span of days in the largest units that read naturally: "5 Months, 15 Days", "12 Days". */
function spanLabel(days: number): string {
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  if (days < 31) return plural(days, 'Day');
  const months = Math.floor(days / 30.44);
  const rest = Math.round(days - months * 30.44);
  if (months >= 12) {
    const years = Math.floor(months / 12);
    return months % 12 ? `${plural(years, 'Year')}, ${plural(months % 12, 'Month')}` : plural(years, 'Year');
  }
  return rest ? `${plural(months, 'Month')}, ${plural(rest, 'Day')}` : plural(months, 'Month');
}

/** How far away a date is, from today: "In 15 Days", "Today", "3 Days Ago". */
function relativeDays(at: string): string {
  const d = daysBetween(Date.now(), at);
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d === -1) return 'Yesterday';
  return d > 0 ? `In ${d} Days` : `${-d} Days Ago`;
}

function durationLabel(request: AccessRequest): string {
  if (request.currentAccess && request.accessDurationUntil) {
    // An extension reads as where it moves the end date to.
    return `Until ${formatRequestDate(request.accessDurationUntil)}`;
  }
  if (request.accessDurationKind === 'permanent') return 'Permanent';
  if (request.accessDurationUntil) return `Temporary (Until ${formatRequestDate(request.accessDurationUntil)})`;
  return 'Temporary';
}

/** A day `n` days from today, as the date picker writes it (`YYYY-MM-DD`). */
const daysFromToday = (n: number) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);

const AS_REQUESTED: PeriodValue = { preset: 'requested', from: '', to: '' };

/**
 * How long the reviewer grants the access for: as requested, or shorter. The same dropdown as a
 * report's scope, picking one day: a preset only shows when it ends before what was asked, and
 * Custom Date opens a calendar in the dropdown that stops at it, so a reviewer can cut the access
 * short but never extend it. For an extension, never to before the access already ends.
 */
function GrantDuration({ request, value, onChange }: { request: AccessRequest; value: PeriodValue; onChange: (v: PeriodValue) => void }) {
  const requestedUntil = request.accessDurationKind === 'permanent' ? undefined : request.accessDurationUntil?.slice(0, 10);
  const currentEnd = request.currentAccess?.endsAt.slice(0, 10);
  const tomorrow = daysFromToday(1);
  const earliest = currentEnd && currentEnd >= tomorrow ? new Date(Date.parse(currentEnd) + DAY).toISOString().slice(0, 10) : tomorrow;
  // Nothing shorter fits: it already ends on the earliest day it could.
  if (requestedUntil && requestedUntil <= earliest) return null;
  const presets = [30, 90]
    .map((n) => ({ value: String(n), label: `${n} Days`, day: daysFromToday(n) }))
    .filter((p) => p.day >= earliest && (!requestedUntil || p.day < requestedUntil))
    .map((p) => ({ value: p.value, label: p.label, from: p.day, to: p.day }));
  return (
    <div className="flex flex-col gap-1.5">
      <span className="inline-flex items-center gap-1 text-caption-strong uppercase tracking-wide text-text-secondary">
        Grant Access For
        <InfoTip label="About Grant Access For" content="Shorten the access when the full duration is not needed. It can end sooner than requested, never later." />
      </span>
      <PeriodPicker
        variant="dropdown"
        pick="day"
        scopeLabel=""
        label="Grant Access For"
        fullWidth
        presets={[{ value: 'requested', label: 'As Requested', from: '', to: '' }, ...presets]}
        value={value}
        onChange={onChange}
        min={earliest}
        max={requestedUntil}
      />
    </div>
  );
}

export default function ReviewRequestDetailPage() {
  const router = useRouter();
  const toast = useToast();
  const params = useParams<{ id: string }>();
  const [request, setRequest] = React.useState<AccessRequest | null>(null);
  const [loaded, setLoaded] = React.useState(false);
  const [justification, setJustification] = React.useState('');
  const [grant, setGrant] = React.useState<PeriodValue>(AS_REQUESTED);

  React.useEffect(() => {
    setRequest(getReviewRequest(params.id));
    setLoaded(true);
  }, [params.id]);

  useSetBreadcrumbs([
    { label: 'Review Requests', href: LIST_HREF },
    { label: request?.reference ?? 'Access Request Details' },
  ]);

  const pending = request?.status === 'pending';

  const decide = (action: 'approved' | 'rejected') => {
    if (!request || !pending) return;
    if (justification.trim().length < 10) {
      toast.error('Provide a justification of at least 10 characters.');
      return;
    }
    const grantDay = grant.preset === 'requested' ? '' : grant.to;
    const updated = decideReviewRequest(
      request.id,
      action,
      justification.trim(),
      undefined,
      grantDay ? `${grantDay}T23:59:59.000Z` : undefined,
    );
    if (!updated) return;
    toast.success(
      action === 'rejected'
        ? 'Request rejected'
        : grantDay
          ? `Request approved until ${formatRequestDate(grantDay)}`
          : 'Request approved',
    );
    setRequest(updated);
  };

  if (!loaded) {
    return <div className="ds-bleed-x -my-6 h-[calc(100%+3rem)] bg-canvas" aria-busy="true" />;
  }

  if (request === null) {
    return (
      <div className="ds-bleed-x -my-6 grid h-[calc(100%+3rem)] place-items-center bg-canvas">
        <div className="text-center">
          <div className="text-h5 text-text-primary">Request Not Found</div>
          <div className="mt-4">
            <Button variant="secondary" onClick={() => router.push(LIST_HREF)}>
              Back to Review Requests
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const slaPct = slaElapsedPercent(request.submittedAt, request.dueAt);
  const recIntent = recommendationIntent(request.recommendation);

  return (
    <div className="ds-bleed-x -my-6 flex h-[calc(100%+3rem)] flex-col bg-canvas">
      {/* Header — SoD Resolution V3 pattern */}
      <div className="ds-gutter-x-tight flex shrink-0 items-center justify-between gap-4 border-b border-border bg-canvas py-4">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <Avatar name={request.reference} initials={request.reference.replace(/\D/g, '').slice(0, 2) || 'AR'} size="sm" />
          <span className="text-h5 text-text-primary">{request.reference}</span>
          <RequestStatusChip status={request.status} />
          {request.currentAccess && <StatusChip intent="caution" dot={false} label="Extension" />}
          <StatusChip intent="neutral" label={request.approvalStage ?? 'Manager Approval Stage'} />
        </div>
        {pending && (
          <div className="flex shrink-0 flex-col items-end gap-2">
            <span className="text-body-sm-strong text-text-primary">
              {timeRemainingDetail(request.dueAt)} Remaining
            </span>
            <div className="w-[140px]">
              <Meter
                value={slaPct}
                size="sm"
                tone={slaPct >= 85 ? 'warning' : 'success'}
              />
            </div>
          </div>
        )}
      </div>

      {/* GitHub-style: the request and the decision panel sit side by side in the page column
          (1600px max, centred, ADR-0039) with a fixed 24px gap. The panel's grey runs on to the
          frame's right edge, so the whole right side reads as one docked surface, while its
          contents stay inside the column. */}
      <div className="flex min-h-0 flex-1">
        {/* Main column: starts where the header starts, ends 24px before the panel. */}
        <div className="ds-scroll min-w-0 flex-1 overflow-y-auto py-6 pl-[calc(var(--ds-page-gutter,2rem)-0.75rem)] pr-6">
          <div className="flex flex-col gap-6">
            <RequestedForSection request={request} />
            <RequestedItemSection request={request} />
            {request.decision && <DecisionSummary request={request} />}
          </div>
        </div>

        {/* Review panel, docked full height. The decision buttons sit at its foot, and what feeds
            the decision (the reason, how long to grant) scrolls above them. */}
        <aside className="ds-scroll flex w-[calc(385px+var(--ds-page-gutter,2rem)-2rem)] shrink-0 flex-col gap-4 overflow-y-auto border-l border-border bg-subtle py-4 pl-4 pr-[calc(var(--ds-page-gutter,2rem)-1rem)]">
          <RecommendationCard request={request} recIntent={recIntent} />

          {pending ? (
            <>
              <GrantDuration request={request} value={grant} onChange={setGrant} />
              <div className="flex flex-col gap-1.5">
                <span className="text-caption-strong uppercase tracking-wide text-text-secondary">
                  Provide Justification*
                </span>
                <Input
                  multiline
                  minRows={6}
                  value={justification}
                  onChange={(e) => setJustification(e.target.value)}
                  placeholder="Describe your reason e.g. Still needs Salesforce admin for the Q4 migration"
                />
              </div>
              <div className="mt-auto flex shrink-0 gap-3">
                <Button variant="success" startIcon={<CheckCircleOutline />} className="!flex-1" onClick={() => decide('approved')}>
                  Approve
                </Button>
                <Button variant="danger" startIcon={<CancelOutlined />} className="!flex-1" onClick={() => decide('rejected')}>
                  Reject
                </Button>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-border bg-surface p-4 text-body-sm text-text-secondary">
              This request is closed. Review the decision summary on the left or return to the queue.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

/**
 * A titled section: one header line, then one bordered panel.
 *
 * Not `Card`. `Card` paints a grey tray around a white inner panel, and each of these
 * sections already needs a bordered panel of its own to hold a two-tone body — so the
 * page was rendering two nested frames per section, a grey one around a white one around
 * a white one. The reference has a single frame, which is also the honest count: there is
 * one object here, not two.
 *
 * Section marks are filled. Outlined is the product default at 16–20px, but these
 * headings sit next to a card title and the filled glyph is the one that reads as a
 * mark rather than a caption.
 */
function DetailSection({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-2 px-1">
        <span className="grid h-[18px] w-[18px] shrink-0 place-items-center text-icon" aria-hidden>
          {icon}
        </span>
        <h2 className="text-card-title text-text-primary">{title}</h2>
      </div>
      <div className="overflow-hidden rounded-xl border border-border-subtle bg-surface">{children}</div>
    </section>
  );
}

/**
 * A 1px hairline, 6px dash / 2px gap.
 *
 * A filled 1px strip with a repeating gradient smears to ~2px on fractional
 * device ratios (this screen is 1.25). An SVG stroke at y=0.5 stays one pixel.
 * Subtle, not default: these sit on the card, whose own edge is `border-subtle`.
 */
function SectionDash({ edge }: { edge: 'top' | 'bottom' }) {
  return (
    <svg
      aria-hidden
      className={`pointer-events-none absolute inset-x-0 h-px w-full ${edge === 'top' ? 'top-0' : 'bottom-0'}`}
      preserveAspectRatio="none"
    >
      <line
        x1="0"
        y1="0.5"
        x2="100%"
        y2="0.5"
        stroke="var(--ds-color-border-subtle)"
        strokeWidth="1"
        strokeDasharray="6 2"
        shapeRendering="crispEdges"
      />
    </svg>
  );
}

function RequestedForSection({ request }: { request: AccessRequest }) {
  return (
    <DetailSection title="Requested For" icon={<Person sx={{ fontSize: 18 }} />}>
      <div className="flex items-center gap-3 p-4">
        <Avatar name={request.requestedForName} initials={request.requestedForName.charAt(0)} size="md" kind="person" />
        <div className="min-w-0 flex-1">
          {/* 16px, not 14: the subject of the whole page reads a step above the fields
              describing it. */}
          <div className="truncate text-h5 text-text-primary">{request.requestedForName}</div>
          <div className="truncate text-body-sm text-text-secondary">{request.requestedForEmail}</div>
        </div>
        <TextAction icon={<InfoOutlined />}>User Details</TextAction>
      </div>
      <div className="relative flex flex-wrap items-center gap-2 bg-subtle px-4 py-3">
        <SectionDash edge="top" />
        <span className="text-body-sm text-text-secondary">Requested By:</span>
        {/* The mark and the name are one fact — a person — so they keep their own tighter
            gap than the row's, which is what groups them without a container. */}
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Avatar name={request.requestedByName} initials={request.requestedByName.charAt(0)} size="xs" kind="person" />
          <span className="truncate text-body-sm-medium text-text-primary">{request.requestedByName}</span>
        </span>
        {request.requestedByTitle && (
          <>
            <span aria-hidden className="h-1 w-1 shrink-0 rounded-pill bg-[var(--ds-color-text-tertiary)]" />
            <span className="min-w-0 truncate text-body-sm text-text-secondary">{request.requestedByTitle}</span>
          </>
        )}
      </div>
    </DetailSection>
  );
}

function RequestedItemSection({ request }: { request: AccessRequest }) {
  const sectionIcon =
    request.type === 'role' ? <Badge sx={{ fontSize: 18 }} /> : <Shield sx={{ fontSize: 18 }} />;
  const riskLabel = request.type === 'entitlement' ? 'Entitlement Risk:' : 'Access Risk:';
  const appDescription = applicationDescription(request.appId, request.appName);

  return (
    <DetailSection title={itemSectionTitle(request.type, Boolean(request.currentAccess))} icon={sectionIcon}>
      {request.type === 'entitlement' && request.appName && (
        /* The application's own description, from the Directory — not `itemDescription`,
           which is the entitlement and already sits on the row below. */
        <div className="relative flex items-center gap-3 bg-subtle p-4">
          <SectionDash edge="bottom" />
          <AppIcon app={request.appName} size={40} variant="outlined" />
          <div className="min-w-0">
            <div className="truncate text-h5 text-text-primary">{request.appName}</div>
            {appDescription && (
              <p className="mt-0.5 truncate text-body-sm text-text-secondary">{appDescription}</p>
            )}
          </div>
        </div>
      )}

      <div className="p-4">
        {/* Its blocks on a single 16px rhythm rather than a stack of hand-picked margins.
            No inner frame: the section card is already the outline. */}
        <div className="flex flex-col gap-4">
          <ItemPrimaryRow request={request} />

          {/* `items-stretch`, so the two chips match height when one wraps to two lines. */}
          <div className="grid items-stretch gap-4 sm:grid-cols-2">
            {request.itemRiskScore != null && request.itemRiskSeverity && (
              <MetaInset label={riskLabel}>
                <SeverityChip severity={request.itemRiskSeverity} score={request.itemRiskScore} />
              </MetaInset>
            )}
            <MetaInset label={request.currentAccess ? 'Extend To:' : 'Access Duration:'}>
              <span className="inline-flex items-center gap-1 text-body-medium text-text-primary">
                <ScheduleOutlined sx={{ fontSize: 18 }} className="shrink-0 text-icon" />
                {durationLabel(request)}
              </span>
            </MetaInset>
          </div>

          {request.currentAccess && <CurrentAccessInset request={request} access={request.currentAccess} />}
          <JustificationInset text={request.businessJustification} reason={request.justificationReason} />
          {(request.attachments?.length ?? 0) > 0 && (
            <FileAttachmentField label="Attachments" files={request.attachments ?? []} readOnly itemVariant="outlined" />
          )}
          {request.createsAccount && <NewAccountNote request={request} />}
        </div>
      </div>
    </DetailSection>
  );
}

/**
 * The person has no account on the application yet: approving creates one, and the account comes
 * with the application's default Baseline Access too, so the reviewer sees all of what they approve.
 */
function NewAccountNote({ request }: { request: AccessRequest }) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const app = catalogApps.find((a) => a.id === request.appId);
  const baseline = listBaselines(request.appId ?? '').find((b) => b.isDefault);
  // The requested entitlement is approved either way, so only what comes with the account is listed.
  const extra = (baseline?.entitlementIds ?? [])
    .filter((id) => id !== request.entitlementCode)
    .flatMap((id) => app?.entitlements.find((e) => e.id === id) ?? []);
  const appName = request.appName ?? 'the application';
  return (
    <>
      <InfoBanner
        tone="info"
        layout="stacked"
        title="Approving Creates a New Account"
        description={
          extra.length
            ? `${request.requestedForName} has no ${appName} account yet. The new account also gets ${appName}'s Baseline Access, ${countOf(extra.length, 'entitlement')} in all, on top of ${request.itemName}.`
            : `${request.requestedForName} has no ${appName} account yet. Approving creates one with only ${request.itemName}.`
        }
        actionLabel={extra.length ? 'View Baseline Access' : undefined}
        onAction={extra.length ? () => setOpen(true) : undefined}
      />
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        width={560}
        icon={<ShieldOutlined />}
        title="Baseline Access"
        subtitle={`What every new ${appName} account gets, on top of ${request.itemName}.`}
      >
        <Input
          size="sm"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search entitlements e.g. Contributor"
          aria-label="Search Baseline Access"
          startAdornment={<SearchOutlined sx={{ fontSize: 18 }} className="text-icon-subtle" />}
        />
        {/* Entitlements as everywhere else: the name, with its description and Risk Score one hover away. */}
        <DataTable<(typeof extra)[number]>
          columns={[
            {
              id: 'name',
              header: 'Entitlement',
              sortable: true,
              value: (e) => e.name,
              render: (e) => (
                <EntitlementNameWithInfo id={e.id} name={e.name} appId={request.appId} appName={appName} description={e.description} risk={e.risk} />
              ),
            },
          ]}
          rows={extra.filter((e) => !query.trim() || e.name.toLowerCase().includes(query.trim().toLowerCase()))}
          emptyTitle={query.trim() ? 'No Matching Entitlements' : 'No Baseline Access'}
          emptyMessage={query.trim() ? 'Try a different name.' : `${appName} gives new accounts nothing beyond what is requested.`}
        />
      </Drawer>
    </>
  );
}


function ItemPrimaryRow({ request }: { request: AccessRequest }) {
  if (request.type === 'application' && request.appName) {
    return (
      <div className="flex items-start gap-3">
        <AppIcon app={request.appName} size={40} variant="outlined" />
        <div className="min-w-0">
          <div className="text-h5 text-text-primary">{request.itemName}</div>
          {request.itemDescription && (
            <p className="mt-1 text-body-sm text-text-secondary">{request.itemDescription}</p>
          )}
        </div>
      </div>
    );
  }

  const extension = request.currentAccess ? undefined : extensionNote(request);
  const Icon = request.type === 'role' ? BadgeOutlined : ShieldOutlined;
  const tileClass =
    request.type === 'role'
      ? 'bg-[var(--ds-color-status-warning-subtle)] text-[var(--ds-color-status-warning-fg)]'
      : 'bg-brand-subtle text-brand';

  return (
    <div className="flex items-start gap-3">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-md ${tileClass}`}>
        <Icon sx={{ fontSize: 18 }} />
      </span>
      <div className="min-w-0">
        <div className="text-h5 text-text-primary">{request.itemName}</div>
        {request.itemDescription && (
          <p className="mt-0.5 text-body-sm text-text-secondary">{request.itemDescription}</p>
        )}
        {extension && <p className="mt-0.5 text-body-sm-medium text-text-primary">{extension}</p>}
      </div>
    </div>
  );
}

/** The access the person already holds, for an extension: how long they have had it, and when it ends. */
function CurrentAccessInset({ request, access }: { request: AccessRequest; access: CurrentAccess }) {
  const first = request.requestedForName.split(' ')[0];
  const held = Math.max(0, daysBetween(access.grantedAt, Date.now()));
  const added = request.accessDurationUntil ? daysBetween(access.endsAt, request.accessDurationUntil) : 0;
  const where = request.appName ? ` in ${request.appName}` : '';
  return (
    <InfoBanner
      tone="info"
      layout="stacked"
      title={`${first} Already Has This Access`}
      description={
        <>
          {first} has had {request.itemName}
          {where} since <strong className="font-emphasis">{formatRequestDate(access.grantedAt)}</strong>, about{' '}
          {spanLabel(held).split(',')[0].toLowerCase()}, and it is set to end on{' '}
          <strong className="font-emphasis">{formatRequestDate(access.endsAt)}</strong>.{' '}
          {added && request.accessDurationUntil ? (
            <>
              This request asks to keep it {added} more days, until{' '}
              <strong className="font-emphasis">{formatRequestDate(request.accessDurationUntil)}</strong>.
            </>
          ) : (
            'This request asks to keep it longer.'
          )}
        </>
      }
    />
  );
}

function MetaInset({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border border-border-faint bg-subtle px-2.5 py-2">
      <span className="text-body-sm text-text-secondary">{label}</span>
      {children}
    </div>
  );
}

function RecommendationCard({
  request,
  recIntent,
}: {
  request: AccessRequest;
  recIntent: ReturnType<typeof recommendationIntent>;
}) {
  const borderTone =
    recIntent === 'success'
      ? 'border-[var(--ds-color-status-success-border)]'
      : recIntent === 'danger'
        ? 'border-[var(--ds-color-status-danger-border)]'
        : 'border-[var(--ds-color-status-warning-border)]';

  const iconBg =
    recIntent === 'success'
      ? 'bg-[var(--ds-color-status-success-fg)]'
      : recIntent === 'danger'
        ? 'bg-[var(--ds-color-status-danger-fg)]'
        : 'bg-[var(--ds-color-status-warning-fg)]';

  return (
    <div className={`rounded-xl border bg-surface p-3 ${borderTone}`}>
      <div className="flex items-start gap-3">
        <span className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full text-white ${iconBg}`}>
          <CheckOutlined sx={{ fontSize: 12 }} />
        </span>
        <div className="min-w-0">
          <div className="text-body-strong text-text-primary">{recommendationTitle(request.recommendation)}</div>
          <p className="mt-1 text-body-sm leading-relaxed text-text-secondary">{request.recommendationSummary}</p>
        </div>
      </div>
    </div>
  );
}

function DecisionSummary({ request }: { request: AccessRequest }) {
  if (!request.decision) return null;
  return (
    <Card title="Decision" padding="none">
      <div className="space-y-2 px-4 py-4 text-body-sm">
        <div className="flex items-center gap-2">
          <span className="text-text-secondary">Outcome</span>
          <RequestStatusChip status={request.status} />
        </div>
        <div>
          <span className="text-text-secondary">Decided By </span>
          <span className="font-emphasis text-text-primary">{request.decision.decidedBy}</span>
          <span className="text-text-secondary"> on {formatRequestDateTime(request.decision.decidedAt)}</span>
        </div>
        <p className="leading-relaxed text-text-primary">{request.decision.justification}</p>
      </div>
    </Card>
  );
}
