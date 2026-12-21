'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import AddOutlined from '@mui/icons-material/AddOutlined';
import { Button, Dialog, DirectoryListPage, IdentityCell, InfoTip, Menu, OverflowChips, Tabs, type Column, type FilterGroup, type FilterSelection } from '@ds/components';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { REQUEST_TYPE_META, RequestTypeChip } from '@/components/product/review-requests/labels';
import { applicationFilterOption } from '@/components/product/directory/appResources';
import { END_USER_STATUS_META, EndUserRequestStatusChip } from '@/components/product/access-requests';
import {
  CURRENT_END_USER,
  deleteAccessRequest,
  formatRequestDate,
  listEndUserRequests,
} from '@/data/access-requests';
import type { EndUserRequestRow } from '@/data/access-request-types';

const LIST = '/iga/enduser/access-requests';

const isSelf = (r: EndUserRequestRow) => r.requestedByEmail === CURRENT_END_USER.email;

/** Each distinct value once, first seen first. */
function uniqueBy<T>(items: T[], key: (t: T) => string): T[] {
  const seen = new Map<string, T>();
  items.forEach((t) => {
    if (!seen.has(key(t))) seen.set(key(t), t);
  });
  return [...seen.values()];
}

/**
 * The tab's filters, built from its own rows so no option leads to an empty table. The person group
 * follows the tab: who asked (For Me) or who it is for (For Others).
 */
function filterGroupsFor(rows: EndUserRequestRow[], tab: 'me' | 'others'): FilterGroup[] {
  const people =
    tab === 'me'
      ? uniqueBy(rows, (r) => r.requestedByEmail).map((r) =>
          isSelf(r)
            ? { id: r.requestedByEmail, label: 'Self' }
            : { id: r.requestedByEmail, label: r.requestedByName, avatar: 'person' as const, description: r.requestedByEmail },
        )
      : uniqueBy(rows, (r) => r.requestedForEmail).map((r) => ({
          id: r.requestedForEmail,
          label: r.requestedForName,
          avatar: 'person' as const,
          description: r.requestedForEmail,
        }));
  const items = rows.flatMap((r) => r.items).filter((i) => i.applicationName);
  return [
    {
      id: 'type',
      label: 'Type',
      options: uniqueBy(rows, (r) => r.type).map((r) => ({ id: r.type, label: REQUEST_TYPE_META[r.type].label })),
    },
    {
      id: 'status',
      label: 'Status',
      options: uniqueBy(rows, (r) => r.status).map((r) => ({ id: r.status, label: END_USER_STATUS_META[r.status].label })),
    },
    {
      id: 'app',
      label: 'Application',
      searchPlaceholder: 'Search applications',
      options: uniqueBy(items, (i) => i.applicationName)
        .sort((a, b) => a.applicationName.localeCompare(b.applicationName))
        .map((i) => applicationFilterOption(i.applicationName, i.applicationName, i.applicationId)),
    },
    {
      id: 'person',
      label: tab === 'me' ? 'Requested By' : 'Requested For',
      searchPlaceholder: 'Search people',
      options: people,
    },
  ];
}

/** A row passes when it matches at least one picked option in every group that has a pick. */
function matchesFilters(r: EndUserRequestRow, sel: FilterSelection, tab: 'me' | 'others'): boolean {
  const has = (group: string, value: string | string[]) => {
    const picked = sel[group];
    if (!picked?.length) return true;
    return (Array.isArray(value) ? value : [value]).some((v) => picked.includes(v));
  };
  return (
    has('type', r.type) &&
    has('status', r.status) &&
    has('app', r.items.map((i) => i.applicationName)) &&
    has('person', tab === 'me' ? r.requestedByEmail : r.requestedForEmail)
  );
}

/** A person in a request: their avatar and name, with their title and email in the info tip. */
function PersonCell({ name, email, title }: { name: string; email: string; title?: string }) {
  return (
    <IdentityCell
      name={name}
      nameAdornment={
        <InfoTip
          label={`Details for ${name}`}
          content={
            <span className="flex flex-col gap-0.5">
              {title ? <span>{title}</span> : null}
              <span>{email}</span>
            </span>
          }
        />
      }
    />
  );
}

export default function EndUserAccessRequestsPage() {
  const router = useRouter();
  useSetBreadcrumbs([{ label: 'Access Requests' }]);
  const [rows, setRows] = React.useState<EndUserRequestRow[]>([]);
  const [loaded, setLoaded] = React.useState(false);
  const [cancelId, setCancelId] = React.useState<string | null>(null);

  const refresh = React.useCallback(() => {
    setRows(listEndUserRequests());
    setLoaded(true);
  }, []);

  React.useEffect(() => {
    const t = window.setTimeout(refresh, 240);
    return () => window.clearTimeout(t);
  }, [refresh]);

  const open = (row: EndUserRequestRow) => {
    if (row.status === 'draft') {
      router.push(`${LIST}/${row.id}?step=${row.items.length > 0 ? 'items' : 'for-whom'}`);
      return;
    }
    router.push(`${LIST}/${row.id}?step=preview`);
  };

  const [tab, setTab] = React.useState<'me' | 'others'>('me');
  const isMine = (r: EndUserRequestRow) => r.requestedForEmail === CURRENT_END_USER.email;
  const forMe = rows.filter(isMine);
  const forOthers = rows.filter((r) => !isMine(r));

  const columns: Column<EndUserRequestRow>[] = [
    {
      id: 'request',
      header: 'Requests',
      sortable: true,
      wrap: true,
      value: (r) => r.reference,
      render: (r) => <span className="tabular-nums text-body-sm-strong text-text-primary">{r.reference}</span>,
    },
    // A type gets its own column in every table, never a chip beside or under the name.
    { id: 'type', header: 'Type', sortable: true, value: (r) => r.type, render: (r) => <RequestTypeChip type={r.type} /> },
    {
      id: 'requestedFor',
      header: 'Requested For',
      sortable: true,
      value: (r) => r.requestedForName,
      render: (r) => <PersonCell name={r.requestedForName} email={r.requestedForEmail} title={r.requestedForTitle} />,
    },
    // Someone else can ask for access on your behalf, so For Me says who asked.
    {
      id: 'requestedBy',
      header: 'Requested By',
      sortable: true,
      value: (r) => (isSelf(r) ? 'Self' : r.requestedByName),
      // Your own requests say "Self", so the ones someone else made for you stand out.
      render: (r) =>
        isSelf(r) ? (
          <span className="text-text-secondary">Self</span>
        ) : (
          <PersonCell name={r.requestedByName} email={r.requestedByEmail} title={r.requestedByTitle} />
        ),
    },
    {
      id: 'items',
      header: 'Requested Items',
      wrap: true,
      render: (r) => (
        <OverflowChips
          items={r.items.map((i) => ({ id: i.entitlementId, name: i.entitlementName || i.applicationName }))}
          emptyLabel="—"
          max={1}
        />
      ),
    },
    {
      id: 'submitted',
      header: 'Submitted On',
      sortable: true,
      value: (r) => r.submittedAt,
      render: (r) => (
        <span className="whitespace-nowrap text-text-secondary">
          {r.status === 'draft' ? '—' : formatRequestDate(r.submittedAt)}
        </span>
      ),
    },
    {
      id: 'expiry',
      header: 'Request Expiry',
      sortable: true,
      value: (r) => r.expiresAt,
      render: (r) => <span className="whitespace-nowrap text-text-secondary">{formatRequestDate(r.expiresAt)}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      value: (r) => r.status,
      render: (r) => (
        <EndUserRequestStatusChip
          status={r.status}
          failedCount={r.items.filter((i) => i.outcome === 'failed').length}
          total={r.items.length}
        />
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 56,
      render: (r) => (
        <Menu
          ariaLabel={`Actions for ${r.reference}`}
          items={[
            {
              label: r.status === 'draft' ? 'Continue' : 'View',
              onClick: () => open(r),
            },
            ...(r.status === 'draft'
              ? [{ label: 'Cancel Request', danger: true, onClick: () => setCancelId(r.id) }]
              : []),
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <DirectoryListPage<EndUserRequestRow>
        // Each tab starts with its own filters: the person group means a different person on each.
        key={tab}
        title="Access Requests"
        description="Access requests from draft to fulfillment, tracked and managed in one table."
        searchPlaceholder="Search by request or type e.g. Salesforce"
        // For Me needs no Requested For (every row is the reader), and For Others no Requested By
        // (the reader asked for every one of them).
        columns={columns.filter((c) => c.id !== (tab === 'me' ? 'requestedFor' : 'requestedBy'))}
        rows={loaded ? (tab === 'me' ? forMe : forOthers) : []}
        summary={
          <Tabs
            aria-label="Access Requests by Who They Are For"
            value={tab}
            onChange={(v) => setTab(v as 'me' | 'others')}
            items={[
              { value: 'me', label: 'For Me', count: forMe.length },
              { value: 'others', label: 'For Others', count: forOthers.length },
            ]}
          />
        }
        filterGroups={filterGroupsFor(tab === 'me' ? forMe : forOthers, tab)}
        filterMatches={(r, sel) => matchesFilters(r, sel, tab)}
        matches={(r, q) =>
          r.reference.toLowerCase().includes(q) ||
          r.type.toLowerCase().includes(q) ||
          r.requestedForEmail.toLowerCase().includes(q) ||
          r.requestedForName.toLowerCase().includes(q) ||
          r.requestedByName.toLowerCase().includes(q) ||
          r.items.some((i) => i.entitlementName.toLowerCase().includes(q) || i.applicationName.toLowerCase().includes(q))
        }
        onOpen={(id) => {
          const row = rows.find((r) => r.id === id);
          if (row) open(row);
        }}
        emptyTitle={loaded ? 'No Access Requests' : 'Loading Requests'}
        emptyMessage={
          loaded
            ? 'Create a request to ask for entitlements for yourself or someone else.'
            : 'Fetching the latest requests…'
        }
        // On the title's row, above the tabs: a new request can be for yourself or someone else.
        headerActions={
          <Button variant="primary" startIcon={<AddOutlined />} onClick={() => router.push(`${LIST}/new`)}>
            Create New Request
          </Button>
        }
      />

      <Dialog
        open={Boolean(cancelId)}
        onClose={() => setCancelId(null)}
        title="Cancel this draft?"
        tone="danger"
        confirmLabel="Cancel Request"
        onConfirm={() => {
          if (cancelId) deleteAccessRequest(cancelId);
          setCancelId(null);
          refresh();
        }}
      >
        The draft will be removed. This cannot be undone.
      </Dialog>
    </>
  );
}
