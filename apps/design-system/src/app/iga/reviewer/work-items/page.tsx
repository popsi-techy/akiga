'use client';

import * as React from 'react';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { DataTable, Input, Tabs, useToast, type Column, type TabItem, TextAction } from '@ds/components';
import { listApplications } from '@/data/directory';
import {
  getOobSettings,
  listOobChanges,
  oobTypeMeta,
  resolveOobChanges,
  retryOobRevert,
  type OobChange,
  type OobResolveInput,
} from '@/data/out-of-band';
import { formatDateTime } from '@/lib/datetime';
import { ApplicationCell } from '@/components/product/directory/appResources';
import { OobStatusChip, OutOfBandResolveDrawer } from '@/components/product/directory/OutOfBandResolveDrawer';

/**
 * A reviewer's Work Items: the decisions waiting on them that are not access requests. Today that is
 * out-of-band changes that name reviewers; other kinds can join the same queue without a new page.
 *
 * Pending first, then Completed, as on Review Requests. A row's action opens the same review drawer
 * the application's Reconciliation tab uses, so a decision reads and saves the same in both places.
 */

type Tab = 'pending' | 'completed';

/**
 * Held changes that name reviewers: a governance team or specific user identities set on the change
 * type in the application's detection settings. Changes left to owners and managers only stay on the
 * application's Reconciliation tab. Newest first.
 */
function listWorkItems(): OobChange[] {
  return listApplications()
    .flatMap((a) => {
      const settings = getOobSettings(a.id);
      if (!settings.detection.enabled) return [];
      return listOobChanges(a.id).filter((c) => {
        const rule = settings.notifications[c.type];
        return Boolean(rule && (rule.teamIds.length || rule.userIds.length));
      });
    })
    .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt));
}

/** The change as a short sentence: the record first, then what happened to it. */
function summary(c: OobChange): { subject: string; rest: string } {
  switch (c.type) {
    case 'entitlement-granted':
      return { subject: c.accountName ?? 'An account', rest: `was granted ${c.entitlementName ?? 'an entitlement'}` };
    case 'entitlement-revoked':
      return { subject: c.accountName ?? 'An account', rest: `lost ${c.entitlementName ?? 'an entitlement'}` };
    case 'entitlement-created':
      return { subject: c.entitlementName ?? 'An entitlement', rest: 'was created' };
    case 'account-created':
      return { subject: c.accountName ?? 'An account', rest: 'was created' };
    case 'account-disabled':
      return { subject: c.accountName ?? 'An account', rest: 'was disabled' };
    default:
      return { subject: c.accountName ?? 'An account', rest: `had ${c.attributes.map((a) => a.label).join(', ')} changed` };
  }
}


export default function WorkItemsPage() {
  const toast = useToast();
  const [tab, setTab] = React.useState<Tab>('pending');
  const [search, setSearch] = React.useState('');
  const [items, setItems] = React.useState<OobChange[]>([]);
  const [openId, setOpenId] = React.useState<string | null>(null);

  const refresh = React.useCallback(() => setItems(listWorkItems()), []);
  React.useEffect(() => refresh(), [refresh]);

  const pending = items.filter((c) => c.status === 'open');
  const completed = items.filter((c) => c.status !== 'open');
  const shown = (tab === 'pending' ? pending : completed).filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const s = summary(c);
    return [s.subject, s.rest, c.applicationName, oobTypeMeta(c.type).changeLabel].some((v) => v.toLowerCase().includes(q));
  });

  const tabs: TabItem[] = [
    { value: 'pending', label: 'Pending', count: pending.length },
    { value: 'completed', label: 'Completed', count: completed.length },
  ];

  const columns: Column<OobChange>[] = [
    {
      id: 'item',
      header: 'Work Item',
      sortable: true,
      value: (c) => summary(c).subject,
      render: (c) => {
        const s = summary(c);
        return (
          <span className="block truncate text-body-sm text-text-secondary" title={`${s.subject} ${s.rest}`}>
            <span className="text-body-sm-medium text-text-primary">{s.subject}</span> {s.rest}
          </span>
        );
      },
    },
    {
      id: 'application',
      header: 'Application',
      width: 150,
      sortable: true,
      value: (c) => c.applicationName,
      render: (c) => <ApplicationCell id={c.applicationId} name={c.applicationName} />,
    },
    {
      id: 'change',
      header: 'Change',
      width: 150,
      sortable: true,
      value: (c) => oobTypeMeta(c.type).changeLabel,
      render: (c) => <span className="block truncate text-text-secondary">{oobTypeMeta(c.type).changeLabel}</span>,
    },
    {
      id: 'detected',
      header: 'Detected On',
      width: 188,
      sortable: true,
      value: (c) => c.detectedAt,
      render: (c) => <span className="whitespace-nowrap text-text-secondary">{formatDateTime(c.detectedAt)}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      width: 116,
      sortable: true,
      value: (c) => c.status,
      render: (c) => <OobStatusChip status={c.status} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 88,
      align: 'right',
      render: (c) => (
        // A text action in link blue, as on the Reconciliation tab's table.
        <div className="flex justify-end">
          <TextAction
            icon={c.status === 'open' ? <TaskAltOutlined /> : <InfoOutlined />}
            ariaLabel={`${c.status === 'open' ? 'Resolve' : 'View'} change on ${summary(c).subject}`}
            onClick={() => setOpenId(c.id)}
          >
            {c.status === 'open' ? 'Resolve' : 'View'}
          </TextAction>
        </div>
      ),
    },
  ];

  const open = openId ? items.find((c) => c.id === openId) : undefined;

  // Submit & Next opens the next pending change in the list as shown, wrapping to the top.
  const nextAfter = (id: string) => {
    const queue = shown.filter((c) => c.status === 'open');
    const i = queue.findIndex((c) => c.id === id);
    return queue.length > 1 ? queue[(i + 1) % queue.length] : undefined;
  };

  const resolve = (ids: string[], input: OobResolveInput, next?: boolean) => {
    if (!open) return;
    const following = next ? nextAfter(open.id) : undefined;
    const done = resolveOobChanges(open.applicationId, ids, input);
    setOpenId(following?.id ?? null);
    refresh();
    toast.success(
      done.some((c) => c.status === 'reverting')
        ? 'Decision saved. The change is being reverted in the application.'
        : 'Decision saved. The change is accepted into IGA.',
    );
  };

  const retry = (c: OobChange) => {
    retryOobRevert(c.applicationId, c.id);
    setOpenId(null);
    refresh();
    toast.info('Retrying the revert. The change shows as Reverting until it finishes.');
  };

  return (
    <div className="flex h-full flex-col">
      <div className="mb-5 shrink-0">
        <h1 className="text-h2 tracking-tight text-text-primary">Work Items</h1>
        <p className="mt-1 text-body text-text-secondary">Decisions assigned to you outside access requests.</p>
      </div>

      <div className="mb-4 shrink-0">
        <Tabs items={tabs} value={tab} onChange={(v) => setTab(v as Tab)} aria-label="Work item status" />
      </div>

      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
        <div className="min-w-[200px] max-w-sm flex-1">
          <Input
            placeholder="Search by account or entitlement e.g. bob.smith"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1">
        <DataTable<OobChange>
          layout="fixed"
          columns={columns}
          rows={shown}
          fillHeight
          emptyTitle={tab === 'pending' ? 'No Pending Work Items' : 'No Completed Work Items'}
          emptyMessage={
            tab === 'pending'
              ? 'Changes waiting for your decision appear here.'
              : 'Changes you have accepted or reverted appear here.'
          }
        />
      </div>

      <OutOfBandResolveDrawer
        open={Boolean(open)}
        changes={open ? [open] : []}
        onClose={() => setOpenId(null)}
        onResolve={resolve}
        onRetry={retry}
        hasNext={Boolean(open && open.status === 'open' && nextAfter(open.id))}
      />
    </div>
  );
}
