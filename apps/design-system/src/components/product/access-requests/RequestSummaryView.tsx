'use client';

import * as React from 'react';
import ManageAccounts from '@mui/icons-material/ManageAccounts';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import UpdateOutlined from '@mui/icons-material/UpdateOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import { Avatar, Button, Card, DataTable, Input, Menu, StatusChip, Tabs, type Column, type StatusIntent } from '@ds/components';
import { DetailShell } from '@/components/product/directory';
import { ExtendAccessDrawer, type ExtendItem } from '@/components/product/enduser/ExtendAccessDrawer';
import {
  ACCESS_REQUEST_FAILURE_LABEL,
  type AccessRequest,
  type AccessRequestFailureReason,
  type AccessRequestItem,
  type AccessRequestType,
} from '@/data/access-request-types';
import { endUserStatusOf, requestItems } from '@/data/access-requests';
import { formatDateTime } from '@/lib/datetime';
import { EndUserRequestStatusChip } from './endUserLabels';

const TYPE_NOUN: Record<AccessRequestType, string> = {
  entitlement: 'Entitlement',
  application: 'Application',
  role: 'Role',
};

const TYPE_ICON: Record<AccessRequestType, React.ReactNode> = {
  entitlement: <ShieldOutlined sx={{ fontSize: 18 }} />,
  application: <AppsOutlined sx={{ fontSize: 18 }} />,
  role: <GroupsOutlined sx={{ fontSize: 18 }} />,
};

const FAILURE_HELP: Record<AccessRequestFailureReason, string> = {
  'incomplete-info': 'Required details were missing, so it never reached a reviewer. Resubmit with the information completed.',
  'reviewer-timeout': 'No reviewer acted before the deadline. Resubmit to send it for review again.',
};

type ItemRow = AccessRequestItem & { id: string };
type DrawerMode = 'extend' | 'resubmit';

/**
 * A finished access request, read-only.
 *
 * Once a request is completed, expired or failed there is nothing left to decide, so
 * reopening the three-step wizard just to look at it is noise. This is the record
 * instead: who it was for and when, and the outcome of each item it asked for. From a
 * completed/expired one the holder can extend access; a failed one can be resubmitted.
 */
export function RequestSummaryView({ request }: { request: AccessRequest }) {
  const status = endUserStatusOf(request);
  const failed = status === 'failed';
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

  const itemOutcome: { label: string; intent: StatusIntent } =
    status === 'completed'
      ? { label: 'Approved', intent: 'success' }
      : status === 'rejected'
        ? { label: 'Rejected', intent: 'danger' }
        : status === 'failed'
          ? { label: 'Failed', intent: 'danger' }
          : status === 'expired'
            ? { label: 'Expired', intent: 'neutral' }
            : { label: 'Pending', intent: 'warning' };

  const asExtendItems = (rs: ItemRow[]): ExtendItem[] =>
    rs.map((r) => ({
      id: r.id,
      name: r.entitlementName,
      source: r.applicationName || noun,
      application: r.applicationName || undefined,
      risk: r.risk,
      accessTill: r.accessDurationKind === 'permanent' ? null : r.accessDurationUntil ?? null,
    }));

  const openExtend = (ids: string[]) => {
    const picked = rows.filter((r) => ids.includes(r.id));
    if (!picked.length) return;
    setDrawerMode('extend');
    setExtendItems(asExtendItems(picked));
  };
  const openResubmit = () => {
    if (!rows.length) return;
    setDrawerMode('resubmit');
    setExtendItems(asExtendItems(rows));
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
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-brand-subtle text-icon-brand">
            {TYPE_ICON[request.type]}
          </span>
          <span className="truncate text-body-sm-strong text-text-primary">{i.entitlementName}</span>
        </div>
      ),
    },
    {
      id: 'application',
      header: 'Application',
      width: 220,
      value: (i) => i.applicationName,
      render: (i) => <span className="text-body-sm text-text-secondary">{i.applicationName || '—'}</span>,
    },
    {
      id: 'status',
      header: 'Item Status',
      width: 160,
      wrap: true,
      render: () => <StatusChip intent={itemOutcome.intent} label={itemOutcome.label} />,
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
    // A failed request was never granted, so there is no access to extend from its rows.
    ...(failed
      ? []
      : [
          {
            id: 'actions',
            header: 'Actions',
            width: 90,
            align: 'right',
            wrap: true,
            render: (i: ItemRow) => (
              <Menu
                ariaLabel={`Actions for ${i.entitlementName}`}
                items={[{ label: 'Extend access', icon: <UpdateOutlined sx={{ fontSize: 18 }} />, onClick: () => openExtend([i.id]) }]}
              />
            ),
          } as Column<ItemRow>,
        ]),
  ];

  const resubmitCopy = {
    title: 'Resubmit request',
    subtitle: 'Set the validity, add a justification, and resubmit for approval.',
    submitLabel: 'Resubmit request',
    submitToast: (n: number) => `Request resubmitted for ${n} ${n === 1 ? 'item' : 'items'}. Your approver will review it.`,
  };

  return (
    <DetailShell
      avatar={<Avatar name={request.reference} kind="entity" size="md" />}
      title={request.reference}
      description={request.itemDescription}
      chips={
        <>
          <EndUserRequestStatusChip status={status} />
          <StatusChip intent="neutral" dot={false} label={noun} />
        </>
      }
      actions={
        failed ? (
          <Button startIcon={<ReplayOutlined sx={{ fontSize: 18 }} />} onClick={openResubmit}>
            Resubmit request
          </Button>
        ) : undefined
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-5">
        {failed && request.failureReason && (
          <div className="flex shrink-0 items-start gap-2.5 rounded-lg border border-border bg-subtle px-4 py-3">
            <ErrorOutlineOutlined sx={{ fontSize: 20 }} className="mt-0.5 shrink-0 text-danger" aria-hidden />
            <div className="min-w-0">
              <p className="text-body-sm-strong text-text-primary">
                This request failed — {ACCESS_REQUEST_FAILURE_LABEL[request.failureReason]}
              </p>
              <p className="mt-0.5 text-body-sm text-text-secondary">{FAILURE_HELP[request.failureReason]}</p>
            </div>
          </div>
        )}

        <Card title="Request Overview" icon={<ManageAccounts />} className="shrink-0">
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Requested For" value={request.requestedForEmail || request.requestedForName} />
            <Field label="Request Type" value={noun} />
            <Field label="Created at" value={formatDateTime(request.submittedAt)} />
            <Field label="Last Modified" value={formatDateTime(lastModified)} />
          </div>
        </Card>

        <section aria-label={`Requested ${noun.toLowerCase()}s`} className="flex min-h-0 flex-1 flex-col">
          <Tabs
            aria-label="Requested items"
            value="items"
            onChange={() => undefined}
            items={[{ value: 'items', label: `Requested ${noun}s`, count: rows.length }]}
          />
          <div className="mb-3 mt-3 w-full shrink-0 sm:w-[280px]">
            <Input
              size="sm"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${noun.toLowerCase()}s`}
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
              selectable={!failed}
              selectedIds={failed ? undefined : selectedIds}
              onSelectionChange={failed ? undefined : setSelectedIds}
              highlightSelectedRows={false}
              selectionToolbar={
                failed ? undefined : (
                  <Button size="sm" variant="tertiary" startIcon={<UpdateOutlined sx={{ fontSize: 18 }} />} onClick={() => openExtend(selectedIds)}>
                    Extend access
                  </Button>
                )
              }
              emptyTitle={q ? 'No items match' : 'No items'}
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
        {...(drawerMode === 'resubmit' ? resubmitCopy : {})}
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
