'use client';

/**
 * Campaign Outcome: what a completed campaign changed. Every item that was not simply kept, what
 * was done about it (removed, suspended, deleted, linked, ignored), and whether that went through.
 * The auditor's question after a review is "and then what happened?"; this page answers it.
 *
 * Decision is what the reviewer chose (Rejected, Deleted, Not Reviewed…), with one exception: a
 * rejected entitlement that a technical or business role still grants shows "Rejected · Retained by Role":
 * the decision first, then why the access did not go. ("Partially Rejected" would misstate the
 * decision, which was a full rejection; only its effect was partial.)
 * Only its direct assignment was removed and the access stays, so "Rejected" alone would read as
 * gone. Its ⓘ names the role, how long it lasts, and what to do next. A note above the table counts
 * these, and View filters to them. A change the connector refused shows Failed to Resolve in
 * Resolved At.
 */
import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Avatar, DataTable, IdentityCell, Button, FilterButton, FilterDrawer, InfoBanner, Input, Tooltip, countFilterSelection, type FilterGroup, type FilterSelection, StatusChip, type Column, type StatusIntent } from '@ds/components';
import { grantPathsOf, type GrantKind } from '@/data/access-grants';
import { DetailShell } from '@/components/product/directory';
import { ApplicationCell } from '@/components/product/directory/appResources';
import { INTERVAL_LABEL, TYPE_LABEL, type Certification, type OutcomeAction } from '@/data/certifications';
import { CertificationDetailsDrawer } from '@/components/product/reports/CertificationDetailsDrawer';
import { campaignDueOn, campaignItems, type CampaignItem } from '@/data/campaign-review';
import { entitlementItemId } from '@/data/user-manager-review';
import { CERT_STATUS_META, formatDate } from './certification-labels';
import { seedOf } from '@/lib/seed';

/** What the campaign's outcome rule did to the access, for the Remediation details. */
const EFFECT: Record<OutcomeAction, string> = { remove: 'Access removed', keep: 'Access kept', suspend: 'Access suspended' };

type Remediation = 'remediated' | 'partial' | 'failed' | 'none' | 'scheduled';

const REMEDIATION: Record<Remediation, { label: string; intent: StatusIntent }> = {
  remediated: { label: 'Remediated', intent: 'success' },
  partial: { label: 'Rejected · Retained by Role', intent: 'warning' },
  failed: { label: 'Failed', intent: 'danger' },
  none: { label: 'No Change', intent: 'neutral' },
  scheduled: { label: 'Removal Scheduled', intent: 'info' },
};

interface RetainedPath {
  name: string;
  kind: string;
  until?: string;
}

interface OutcomeRow extends CampaignItem {
  /** The reviewer's decision (Rejected, Deleted…), or Not Reviewed. */
  action: string;
  intent: StatusIntent;
  /** The chip's text when it says more than the decision, e.g. "Approved Until Mar 31, 2027". */
  chipLabel?: string;
  /** What the decision did to the access, e.g. "Access removed". */
  effect?: string;
  remediation: Remediation;
  resolvedAt?: string;
  /** The roles that still grant a partially remediated entitlement. */
  retained?: RetainedPath[];
}

const ROLE_KIND: Record<GrantKind, string> = { direct: 'Direct Assignment', 'technical-role': 'Technical Role', 'business-role': 'Business Role' };

/**
 * The roles that still grant a rejected entitlement when the outcome ran, or undefined when none
 * does (or the entitlement was not directly assigned, so there was nothing narrower to remove).
 */
function retainedBy(i: CampaignItem, at: number): RetainedPath[] | undefined {
  if (i.accessType !== 'Entitlement' || !i.identityId || !i.accountId || !i.entitlementId) return undefined;
  const paths = grantPathsOf(i.identityId, i.accountId, i.entitlementId, at);
  if (!paths.some((p) => p.kind === 'direct' && !p.ended)) return undefined;
  const live = paths.filter((p) => p.kind !== 'direct' && !p.ended);
  if (!live.length) return undefined;
  return live.map((p) => ({ name: p.sourceName, kind: ROLE_KIND[p.kind], until: p.validUntil }));
}


/** Demo: the changes a campaign's connector refused, pinned so Failed to Resolve always shows. */
const FAILS: Record<string, string[]> = {
  'cert-um-nov': [entitlementItemId('aa-catherine-aws', 'ent-aws-ro')],
};

/**
 * The remediation of each item. Prototype: whether a change went through is derived from the ids,
 * about one in ten fails (the connector refused it), and the rest resolve within a day of the due date.
 */
function outcomeRows(c: Certification): OutcomeRow[] {
  const due = Date.parse(campaignDueOn(c));
  return campaignItems(c).flatMap((i): OutcomeRow[] => {
    let action: string;
    let intent: StatusIntent;
    let effect: string | undefined;
    let changes = true;
    let retained: RetainedPath[] | undefined;
    if (!i.decision) {
      if (i.parentId) return [];
      action = 'Not Reviewed';
      intent = 'warning';
      effect = `${EFFECT[c.outcome.noReview]} (no response)`;
      changes = c.outcome.noReview !== 'keep';
    } else if (i.decision === 'reject') {
      action = 'Rejected';
      intent = 'danger';
      retained = c.outcome.rejection === 'remove' ? retainedBy(i, due) : undefined;
      effect = retained ? 'Direct assignment removed' : EFFECT[c.outcome.rejection];
      changes = c.outcome.rejection !== 'keep';
    } else if (i.decision === 'conditional' && i.validUntil) {
      // Kept until a date, then removed: resolved on that day once it has passed, scheduled until then.
      const ends = Date.parse(`${i.validUntil}T23:59:00`);
      const ended = ends <= Date.now();
      return [
        {
          ...i,
          action: 'Conditionally Approved',
          // The end date sits in the chip itself; filters and sorting still group by the decision.
          chipLabel: `Approved Until ${formatDate(`${i.validUntil}T23:59:00`)}`,
          intent: 'info',
          effect: ended ? 'Access removed at the end date' : `Access kept until ${formatDate(`${i.validUntil}T23:59:00`)}`,
          remediation: ended ? 'remediated' : 'scheduled',
          resolvedAt: ended ? new Date(ends).toISOString() : undefined,
        },
      ];
    } else if (i.decision === 'delete') {
      action = 'Deleted';
      intent = 'danger';
      effect = 'Account deleted';
    } else if (i.decision === 'link') {
      action = 'Linked';
      intent = 'success';
      effect = 'Account linked to a user identity';
    } else if (i.decision === 'ignore') {
      action = 'Ignored';
      intent = 'neutral';
      changes = false;
    } else return [];
    const h = seedOf(`${c.id}:${i.id}:outcome`);
    // A retained row is the case this page explains; it is never one of the sampled failures.
    const fails = FAILS[c.id]?.includes(i.id) ?? h % 10 === 0;
    const remediation: Remediation = !changes ? 'none' : retained ? 'partial' : fails ? 'failed' : 'remediated';
    const resolvedAt = remediation === 'failed' || remediation === 'none' ? undefined : new Date(due + ((h % 20) + 1) * 3600000).toISOString();
    if (remediation === 'partial') {
      action = REMEDIATION.partial.label;
      intent = REMEDIATION.partial.intent;
    }
    return [{ ...i, action, intent, effect, remediation, retained, resolvedAt }];
  });
}

/**
 * The ⓘ card beside Rejected · Retained by Role, in the product's hover-card form (as `AccountTip`):
 * a header naming the item, then what was removed, what still grants it, and what is next.
 */
function RemediationDetails({ row: r }: { row: OutcomeRow }) {
  return (
    <div className="w-[300px] text-left">
      <div className="px-3.5 pb-3 pt-3.5">
        <span className="block truncate text-h5 leading-tight text-text-primary">{r.accessName}</span>
        <span className="block truncate text-caption text-text-tertiary">
          {r.subjectName}
          {r.applicationName ? ` · ${r.applicationName}` : ''}
        </span>
      </div>
      <div className="space-y-2.5 border-t border-border-subtle px-3.5 py-3">
        <div>
          <p className="text-caption text-text-tertiary">Removed</p>
          <p className="mt-0.5 text-body-sm text-text-primary">Direct assignment</p>
        </div>
        <div>
          <p className="text-caption text-text-tertiary">Still Granted By</p>
          <ul className="mt-0.5 space-y-1">
            {(r.retained ?? []).map((p) => (
              <li key={p.name} className="text-body-sm">
                <span className="text-body-sm-strong text-text-primary">{p.name}</span>
                <span className="text-text-secondary">
                  {' '}
                  · {p.kind}
                  {p.until ? ` · Until ${formatDate(p.until)}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-border-subtle px-3.5 py-3">
        <p className="text-caption text-text-tertiary">Next Step</p>
        <p className="mt-0.5 text-body-sm text-text-secondary">
          Remove {r.subjectName} from the role, or remove {r.accessName} from it, to end the access.
        </p>
      </div>
    </div>
  );
}

export function CampaignOutcome({ campaign: c }: { campaign: Certification }) {
  const items = React.useMemo(() => campaignItems(c), [c]);
  const rows = React.useMemo(() => outcomeRows(c), [c]);
  const retained = rows.filter((r) => r.remediation === 'partial').length;
  const [search, setSearch] = React.useState('');
  // The note's View applies the Decision filter for Rejected · Retained by Role, so those rows are what is left.
  const [filters, setFilters] = React.useState<FilterSelection>({});
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const groups: FilterGroup[] = React.useMemo(() => {
    const options = (values: string[]) =>
      [...new Set(values)].sort().map((v) => ({ id: v, label: v }));
    return [
      { id: 'type', label: 'Access Type', options: options(rows.map((r) => r.accessType)) },
      { id: 'app', label: 'Application', options: options(rows.map((r) => r.applicationName ?? '').filter(Boolean)) },
      { id: 'decision', label: 'Decision', options: options(rows.map((r) => r.action)) },
    ];
  }, [rows]);
  const q = search.trim().toLowerCase();
  const pass = (group: string, value: string) => !filters[group]?.length || filters[group].includes(value);
  const shown = rows.filter(
    (r) =>
      pass('type', r.accessType) &&
      pass('app', r.applicationName ?? '') &&
      pass('decision', r.action) &&
      (!q || [r.subjectName, r.subjectEmail ?? '', r.accessName, r.applicationName ?? ''].some((v) => v.toLowerCase().includes(q))),
  );
  const partialLabel = REMEDIATION.partial.label;
  const viewingRetained = filters.decision?.length === 1 && filters.decision[0] === partialLabel;
  const orphan = c.type === 'orphan-account';

  const columns: Column<OutcomeRow>[] = [
    {
      id: 'subject',
      header: orphan ? 'Account' : 'User Identity',
      width: '21%',
      sortable: true,
      value: (r) => r.subjectName,
      render: (r) => <IdentityCell name={r.subjectName} email={r.subjectEmail} />,
    },
    { id: 'type', header: 'Access Type', width: '11%', sortable: true, value: (r) => r.accessType, render: (r) => <span className="block truncate text-text-secondary">{r.accessType}</span> },
    { id: 'access', header: 'Access Item', width: '16%', sortable: true, value: (r) => r.accessName, render: (r) => <span className="block truncate text-text-primary">{r.accessName}</span> },
    {
      id: 'app',
      header: 'Application',
      width: '13%',
      sortable: true,
      value: (r) => r.applicationName ?? '',
      render: (r) => (r.applicationId && r.applicationName ? <ApplicationCell id={r.applicationId} name={r.applicationName} /> : <span className="text-text-disabled">—</span>),
    },
    {
      id: 'action',
      header: 'Decision',
      width: '24%',
      sortable: true,
      value: (r) => r.action,
      render: (r) => (
        <span className="flex min-w-0 items-center">
          <StatusChip intent={r.intent} dot={false} label={r.chipLabel ?? r.action} />
          {r.remediation === 'partial' && (
            <Tooltip variant="card" placement="top" title={<RemediationDetails row={r} />}>
              {/* The product's hover-card trigger (as AccountTip): a quiet 14px ⓘ, not a button. */}
              <span
                tabIndex={0}
                aria-label="Why the access is retained"
                className="ml-1 inline-grid shrink-0 cursor-help place-items-center rounded-full text-icon-subtle transition-colors hover:text-icon focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
              >
                <InfoOutlined sx={{ fontSize: 14 }} />
              </span>
            </Tooltip>
          )}
        </span>
      ),
    },
    {
      id: 'resolved',
      header: 'Resolved At',
      width: '15%',
      sortable: true,
      value: (r) => r.resolvedAt ?? '',
      render: (r) =>
        r.remediation === 'failed' ? (
          <StatusChip intent="danger" label="Failed to Resolve" />
        ) : (
          <span className="whitespace-nowrap text-text-secondary">{r.resolvedAt ? formatDate(r.resolvedAt) : '—'}</span>
        ),
    },
  ];

  return (
    <DetailShell
      avatar={<Avatar name={c.name} size="md" kind="entity" />}
      title={c.name}
      chips={
        <>
          <StatusChip intent={CERT_STATUS_META[c.status].intent} label={CERT_STATUS_META[c.status].label} />
          <StatusChip intent="neutral" dot={false} label={TYPE_LABEL[c.type]} />
        </>
      }
      description={
        // The same fact line as the access certification report header: a quiet lead and its
        // value, dot-separated, with the certification's details at the end of the line.
        <span className="flex flex-wrap items-center gap-y-1 text-body-sm">
          {[
            { lead: 'Launched', value: formatDate(c.timeline.launchOn ?? c.createdOn) },
            { lead: 'Completed', value: formatDate(campaignDueOn(c)) },
            { lead: 'Recurrence', value: INTERVAL_LABEL[c.timeline.interval] },
            { lead: 'Items Reviewed', value: String(items.length) },
          ].map((f) => (
            <React.Fragment key={f.lead}>
              <span className="whitespace-nowrap">
                <span className="text-text-tertiary">{f.lead}</span> <span className="text-text-primary">{f.value}</span>
              </span>
              <span aria-hidden className="mx-2.5 h-1 w-1 shrink-0 rounded-full bg-icon-subtle" />
            </React.Fragment>
          ))}
          <button
            type="button"
            onClick={() => setDetailsOpen(true)}
            className="whitespace-nowrap rounded-sm text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            More Details
          </button>
        </span>
      }
    >
      {detailsOpen && <CertificationDetailsDrawer certification={c} state="completed" onClose={() => setDetailsOpen(false)} />}
      <div className="space-y-5">
        {retained > 0 && (
          <InfoBanner
            tone="warning"
            title={`Retained by Role (${retained})`}
            description={`${retained === 1 ? 'One rejected entitlement is' : `${retained} rejected entitlements are`} still held: only the direct assignment was removed, and a technical or business role still grants the access. Review the role to end it.`}
            action={
              <Button variant="secondary" size="sm" disabled={viewingRetained} onClick={() => setFilters({ ...filters, decision: [partialLabel] })}>
                View
              </Button>
            }
          />
        )}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
          <div className="w-full sm:w-[280px]">
            <Input
              size="sm"
              placeholder="Search by name e.g. Liam Turner"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              aria-label="Search outcomes"
            />
          </div>
          <FilterButton count={countFilterSelection(filters)} onClick={() => setFilterOpen(true)} />
          </div>
          <DataTable
            layout="fixed"
            columns={columns}
            rows={shown}
            paginated
            emptyTitle={rows.length ? 'No Matching Outcomes' : 'Nothing Changed'}
            emptyMessage={rows.length ? 'No outcomes match your search or filters.' : 'Every item in this campaign was kept.'}
          />
          <FilterDrawer
            open={filterOpen}
            onClose={() => setFilterOpen(false)}
            groups={groups}
            value={filters}
            onApply={(next) => {
              setFilters(next);
              setFilterOpen(false);
            }}
          />
        </div>
      </div>
    </DetailShell>
  );
}
