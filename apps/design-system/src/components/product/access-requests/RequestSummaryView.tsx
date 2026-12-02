'use client';

import * as React from 'react';
import ManageAccounts from '@mui/icons-material/ManageAccounts';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import UpdateOutlined from '@mui/icons-material/UpdateOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import { Avatar, Button, Card, DataTable, InfoBanner, Input, StatusChip, Tabs, Tooltip, type Column, type StatusIntent } from '@ds/components';
import { DetailShell } from '@/components/product/directory';
import { ExtendAccessDrawer, type ExtendItem } from '@/components/product/enduser/ExtendAccessDrawer';
import {
  type AccessRequest,
  type AccessRequestItem,
  type AccessRequestType,
} from '@/data/access-request-types';
import { endUserStatusOf, requestItems } from '@/data/access-requests';
import { formatDateTime } from '@/lib/datetime';
import { EndUserRequestStatusChip } from './endUserLabels';
import { ApplicationCell } from '@/components/product/directory/appResources';

const TYPE_NOUN: Record<AccessRequestType, string> = {
  entitlement: 'Entitlement',
  application: 'Application',
  role: 'Role',
};

/** Search placeholder example per request type (ADR-0024). */
const TYPE_EXAMPLE: Record<AccessRequestType, string> = {
  entitlement: 'Sales User',
  application: 'Salesforce',
  role: 'Finance Analyst',
};

type ItemRow = AccessRequestItem & { id: string };
type DrawerMode = 'extend' | 'resubmit';

/**
 * A finished access request, read-only.
 *
 * Once a request is completed, partially completed or expired there is nothing left to
 * decide, so reopening the three-step wizard just to look at it is noise. This is the
 * record instead: who it was for and when, and the outcome of each item it asked for. A
 * granted item can be extended; one that was rejected or failed to provision can be
 * resubmitted.
 */
export function RequestSummaryView({ request }: { request: AccessRequest }) {
  const status = endUserStatusOf(request);
  const noun = TYPE_NOUN[request.type];
  const items = requestItems(request);
  const rows: ItemRow[] = React.useMemo(
    () => items.map((it, i) => ({ ...it, id: it.entitlementId || `item-${i}` })),
    [items],
  );

  const [query, setQuery] = React.useState('');
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [extendItems, setExtendItems] = React.useState<ExtendItem[] | null>(null);
  const [drawerMode, setDrawerMode] = React.useState<DrawerMode>('extend');

  const q = query.trim().toLowerCase();
  const visibleRows = rows.filter(
    (r) => !q || `${r.entitlementName} ${r.applicationName}`.toLowerCase().includes(q),
  );

  const lastModified = request.decision?.decidedAt ?? request.expiresAt ?? request.submittedAt;

  // The request-level outcome, used for items that don't carry their own decision. A
  // partially-completed request reached decisions, so its undecided items read as granted.
  const requestOutcome: { label: string; intent: StatusIntent } =
    status === 'completed' || status === 'partial'
      ? { label: 'Approved', intent: 'success' }
      : status === 'rejected'
        ? { label: 'Rejected', intent: 'danger' }
        : status === 'expired'
          ? { label: 'Expired', intent: 'neutral' }
          : { label: 'Pending', intent: 'warning' };

  // A finished request can mix outcomes, so each item's status comes from its own
  // `outcome` when it has one, falling back to the request-level result.
  const outcomeOf = (i: ItemRow): { label: string; intent: StatusIntent } =>
    i.outcome === 'approved'
      ? { label: 'Approved', intent: 'success' }
      : i.outcome === 'rejected'
        ? { label: 'Rejected', intent: 'danger' }
        : i.outcome === 'failed'
          ? { label: 'Failed', intent: 'danger' }
          : requestOutcome;

  // A row is resubmitted rather than extended when it was never granted — this item was
  // rejected or failed to provision. Everything else was granted and can be extended.
  const isResubmittable = (i: ItemRow) => ['Rejected', 'Failed'].includes(outcomeOf(i).label);

  const asExtendItems = (rs: ItemRow[]): ExtendItem[] =>
    rs.map((r) => ({
      id: r.id,
      name: r.entitlementName,
      kind: request.type,
      source: request.type === 'entitlement' ? r.applicationName || noun : noun,
      application: request.type === 'entitlement' ? r.applicationName || undefined : undefined,
      risk: r.risk,
      accessTill: r.accessDurationKind === 'permanent' ? null : r.accessDurationUntil ?? null,
    }));

  const openExtend = (ids: string[]) => {
    const picked = rows.filter((r) => ids.includes(r.id));
    if (!picked.length) return;
    setDrawerMode('extend');
    setExtendItems(asExtendItems(picked));
  };
  const openResubmit = (ids?: string[]) => {
    const picked = ids ? rows.filter((r) => ids.includes(r.id)) : rows;
    if (!picked.length) return;
    setDrawerMode('resubmit');
    setExtendItems(asExtendItems(picked));
  };

  const columns: Column<ItemRow>[] = [
    {
      id: 'name',
      header: `${noun} Name`,
      width: 280,
      wrap: true,
      value: (i) => i.entitlementName,
      render: (i) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={i.entitlementName} size="s" kind="entity" />
          <span className="min-w-0 truncate text-body-sm-strong text-text-primary">{i.entitlementName}</span>
        </div>
      ),
    },
    // Only an entitlement belongs to a separate application. A role has none, and an
    // application request's name column already is that application.
    ...(request.type === 'entitlement'
      ? [
          {
            id: 'application',
            header: 'Application',
            width: 200,
            value: (i: ItemRow) => i.applicationName,
            render: (i: ItemRow) => <ApplicationCell name={i.applicationName} />,
          } as Column<ItemRow>,
        ]
      : []),
    {
      id: 'status',
      header: `${noun} Status`,
      width: 160,
      wrap: true,
      // A failed item carries its failure reason on the chip itself (hover), since that is
      // an error about this item, not a reviewer's note.
      render: (i) => {
        const o = outcomeOf(i);
        const chip = <StatusChip intent={o.intent} label={o.label} />;
        const reason = i.outcome === 'failed' ? i.decisionNote : undefined;
        return reason ? (
          <Tooltip title={reason}>
            <span className="inline-flex cursor-help border-b border-dotted border-border">{chip}</span>
          </Tooltip>
        ) : (
          chip
        );
      },
    },
    // The reviewer's justification for this item's decision — why it was approved or rejected.
    // Distinct from the Overview's Justification (the requester's submission reason) and
    // from a failed item's reason, which rides on the status chip, not here.
    {
      id: 'reviewNote',
      header: 'Reviewer Justification',
      width: 220,
      value: (i) => (i.outcome === 'failed' ? '' : i.decisionNote ?? request.decision?.justification ?? ''),
      render: (i) => {
        const note = i.outcome === 'failed' ? '' : i.decisionNote ?? request.decision?.justification ?? '';
        return note ? (
          <span className="block truncate text-body-sm text-text-secondary" title={note}>
            {note}
          </span>
        ) : (
          <span className="text-text-tertiary">—</span>
        );
      },
    },
    {
      id: 'tenure',
      header: 'Tenure',
      width: 150,
      wrap: true,
      render: (i) => (
        <StatusChip intent="neutral" dot={false} label={i.accessDurationKind === 'permanent' ? 'Permanent' : 'Temporary'} />
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 160,
      align: 'right',
      wrap: true,
      // One action per row, so a direct text link reads clearer than a kebab. A row that
      // was never granted (rejected, or failed to provision) is resubmitted; one that was
      // granted is extended.
      render: (i) => {
        const resubmit = isResubmittable(i);
        return (
          <button
            type="button"
            onClick={() => (resubmit ? openResubmit([i.id]) : openExtend([i.id]))}
            aria-label={`${resubmit ? 'Resubmit Request For' : 'Extend Access For'} ${i.entitlementName}`}
            className="rounded-sm text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            {resubmit ? 'Resubmit Request' : 'Extend Access'}
          </button>
        );
      },
    },
  ];

  const resubmitCopy = {
    title: 'Resubmit Request',
    subtitle: 'Set the tenure, add a justification, and resubmit for approval.',
    submitLabel: 'Resubmit Request',
    submitToast: (n: number) => `Request resubmitted for ${n} ${n === 1 ? 'item' : 'items'}. Your approver will review it.`,
  };

  // The note above the resubmit table depends on why these items are back here.
  // A rejection is a decision — show the justification the reviewer wrote. A provisioning
  // failure is a workflow error, and resubmitting alone will not fix it.
  const resubmitRows =
    drawerMode === 'resubmit' && extendItems
      ? rows.filter((r) => extendItems.some((item) => item.id === r.id))
      : [];
  const resubmitFailed = resubmitRows.filter((r) => outcomeOf(r).label === 'Failed');
  const resubmitRejected = resubmitRows.filter((r) => outcomeOf(r).label === 'Rejected');
  const rejectionNotes = [
    ...new Set(
      resubmitRejected
        .map((r) => {
          const note = r.decisionNote?.trim();
          if (note) return note;
          return request.decision?.action === 'rejected' ? request.decision.justification.trim() : '';
        })
        .filter(Boolean),
    ),
  ];
  const resubmitNotices: { tone: 'warning'; title: string; description: string }[] = [];
  if (resubmitRejected.length > 0 && rejectionNotes.length > 0) {
    resubmitNotices.push({
      tone: 'warning',
      title: 'Rejected',
      description: rejectionNotes.join(' '),
    });
  }
  if (resubmitFailed.length > 0) {
    resubmitNotices.push({
      tone: 'warning',
      title: 'Provisioning failed due to a workflow error',
      description: 'It is advised to contact your administrator to resolve the workflow before resubmitting.',
    });
  }

  // A selection can straddle both kinds, and each is a different bulk action: a row that
  // was never granted is resubmitted, never extended. Each button acts only on the
  // matching subset, so extend is suppressed for failed/rejected rows.
  const selectedRows = rows.filter((r) => selectedIds.includes(r.id));
  const extendableSelectedIds = selectedRows.filter((r) => !isResubmittable(r)).map((r) => r.id);
  const resubmitSelectedIds = selectedRows.filter((r) => isResubmittable(r)).map((r) => r.id);

  // Every rejected item on the request — the banner's one-tap "resubmit them all".
  const rejectedRows = rows.filter((r) => outcomeOf(r).label === 'Rejected');
  // Items that failed to provision within an otherwise-finished request — surfaced as a
  // count in the header so a partial failure reads at a glance.
  const failedRows = rows.filter((r) => outcomeOf(r).label === 'Failed');
  const nounLower = noun.toLowerCase();
  const totalNoun = rows.length === 1 ? nounLower : `${nounLower}s`;
  const rejectedNoun = rejectedRows.length === 1 ? nounLower : `${nounLower}s`;
  const failedNoun = failedRows.length === 1 ? nounLower : `${nounLower}s`;

  return (
    <DetailShell
      avatar={<Avatar name={request.reference} kind="entity" size="md" />}
      title={request.reference}
      chips={
        <>
          <EndUserRequestStatusChip status={status} failedCount={failedRows.length} total={rows.length} />
          <StatusChip intent="neutral" dot={false} label={noun} />
        </>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-5">
        {/* A partial failure — the request finished but some items didn't provision. This
            is an error to resolve, so it leads in danger tone with the reason and a
            one-tap resubmit, above the softer rejected note. */}
        {failedRows.length > 0 && (
          <InfoBanner
            tone="danger"
            className="shrink-0"
            title={`${failedRows.length} of ${rows.length} ${totalNoun} failed to provision`}
            description={
              failedRows.length === 1 && failedRows[0].decisionNote
                ? failedRows[0].decisionNote
                : `Resubmit the failed ${failedNoun} to try again.`
            }
            action={
              <Button
                size="sm"
                variant="secondary"
                startIcon={<ReplayOutlined sx={{ fontSize: 18 }} />}
                onClick={() => openResubmit(failedRows.map((r) => r.id))}
              >
                {`Resubmit failed ${failedNoun}`}
              </Button>
            }
          />
        )}

        {/* A completed request can still have had items turned down. Flag it once at the
            top with a shortcut to resubmit all of them, rather than making the reader find
            each rejected row and act on it one at a time. */}
        {rejectedRows.length > 0 && (
          <InfoBanner
            tone="warning"
            className="shrink-0"
            title={`${rejectedRows.length} of ${rows.length} ${totalNoun} rejected`}
            description={`Resubmit the rejected ${rejectedNoun} to send ${rejectedRows.length === 1 ? 'it' : 'them'} for another review.`}
            action={
              <Button
                size="sm"
                variant="secondary"
                startIcon={<ReplayOutlined sx={{ fontSize: 18 }} />}
                onClick={() => openResubmit(rejectedRows.map((r) => r.id))}
              >
                {`Resubmit rejected ${rejectedNoun}`}
              </Button>
            }
          />
        )}

        <Card title="Request Overview" icon={<ManageAccounts />} className="shrink-0">
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Requested For" value={request.requestedForEmail || request.requestedForName} />
            <Field label="Created At" value={formatDateTime(request.submittedAt)} />
            <Field label="Last Modified" value={formatDateTime(lastModified)} />
            {/* The request type already rides in the header chip; the justification the
                requester wrote at submission is the fact worth the slot instead. */}
            <Field label="Justification" value={request.businessJustification || '—'} />
          </div>
        </Card>

        <section aria-label={`Requested ${noun.toLowerCase()}s`} className="flex min-h-0 flex-1 flex-col">
          <Tabs
            aria-label="Requested Items"
            value="items"
            onChange={() => undefined}
            items={[{ value: 'items', label: `Requested ${noun}s`, count: rows.length }]}
          />
          <div className="mb-3 mt-3 w-full shrink-0 sm:w-[280px]">
            <Input
              size="sm"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${noun.toLowerCase()}s e.g. ${TYPE_EXAMPLE[request.type]}`}
              aria-label={`Search ${noun.toLowerCase()}s`}
              startAdornment={<SearchOutlined sx={{ fontSize: 18 }} className="text-icon-subtle" />}
            />
          </div>
          <div className="min-h-0 flex-1">
            <DataTable<ItemRow>
              layout="fixed"
              columns={columns}
              rows={visibleRows}
              fillHeight
              selectable
              selectedIds={selectedIds}
              onSelectionChange={setSelectedIds}
              highlightSelectedRows={false}
              selectionToolbar={
                <>
                  {extendableSelectedIds.length > 0 && (
                    <Button
                      size="sm"
                      variant="tertiary"
                      startIcon={<UpdateOutlined sx={{ fontSize: 18 }} />}
                      onClick={() => openExtend(extendableSelectedIds)}
                    >
                      Extend access ({extendableSelectedIds.length})
                    </Button>
                  )}
                  {resubmitSelectedIds.length > 0 && (
                    <Button
                      size="sm"
                      variant="tertiary"
                      startIcon={<ReplayOutlined sx={{ fontSize: 18 }} />}
                      onClick={() => openResubmit(resubmitSelectedIds)}
                    >
                      Resubmit request ({resubmitSelectedIds.length})
                    </Button>
                  )}
                </>
              }
              emptyTitle={q ? 'No Items Match' : 'No Items'}
              emptyMessage={q ? 'Try a different search term.' : 'This request did not include any items.'}
            />
          </div>
        </section>
      </div>

      <ExtendAccessDrawer
        open={extendItems !== null}
        items={extendItems ?? []}
        onClose={() => setExtendItems(null)}
        onSubmitted={() => setSelectedIds([])}
        {...(drawerMode === 'resubmit' ? { ...resubmitCopy, notices: resubmitNotices } : {})}
      />
    </DetailShell>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="mb-1 text-caption text-text-tertiary">{label}</div>
      <div className="truncate text-body-sm text-text-primary" title={value}>
        {value}
      </div>
    </div>
  );
}

export default RequestSummaryView;
