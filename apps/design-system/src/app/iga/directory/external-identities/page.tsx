'use client';

import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { DirectoryListPage, IdentityCell, StatusChip, Tooltip, type Column, type FilterGroup } from '@ds/components';
import {
  accessEndingSoon,
  accessExpired,
  applicationNameFor,
  getUser,
  listExternalIdentities,
  type UserIdentityRow,
} from '@/data/directory';
import {
  ExternalTypeChip,
  ExternalIdentityActions,
  externalStatus,
} from '@/components/product/directory';
import { LastModified } from '@/components/product/LastModified';
import { formatDate } from '@/lib/datetime';
import { applicationFilterOption } from '@/components/product/directory/appResources';

/**
 * External Identities — everyone with access who is not on the payroll, and the
 * one population that leaves without an HR event to notice.
 *
 * The columns are chosen for the questions this list exists to answer, not copied
 * from a generic directory: **who is accountable** (Sponsor), **when does access
 * end and has it already** (End date), **where they are in onboarding** (Identity
 * status), and **whether access is live** (Access status). Type is a chip; the
 * company is not listed here yet. The
 * source application is a filter rather than a column, because it narrows the
 * list without being a risk in itself.
 */
export default function ExternalIdentitiesListPage() {
  const router = useRouter();
  const [rows, setRows] = React.useState<UserIdentityRow[]>([]);
  const refresh = React.useCallback(() => setRows(listExternalIdentities()), []);
  React.useEffect(() => refresh(), [refresh]);

  const sponsorName = (id?: string) => (id ? getUser(id)?.name ?? '—' : null);

  const sourceApps = React.useMemo(() => {
    const ids = new Set(rows.map((r) => r.sourceApplicationId).filter(Boolean) as string[]);
    return [...ids].map((id) => ({ id, name: applicationNameFor(id) }));
  }, [rows]);

  const filterGroups: FilterGroup[] = [
    {
      id: 'sourceApp',
      label: 'Source Application',
      optionHeader: 'Application',
      searchPlaceholder: 'Search by name e.g. Workday',
      options: sourceApps.map((a) => applicationFilterOption(a.id, a.name, a.id)),
    },
  ];

  const columns: Column<UserIdentityRow>[] = [
    {
      id: 'name',
      header: 'Name',
      sortable: true,
      // No width: Name absorbs whatever the sized columns leave.
      wrap: true,
      value: (r) => r.name,
      render: (r) => <IdentityCell name={r.name} email={r.email} />,
    },
    {
      // Second, beside the name: for someone off the payroll, the company they come from is
      // part of who they are, and the first thing a reviewer asks about them.
      id: 'organization',
      header: 'Organization',
      sortable: true,
      width: '12%',
      wrap: true,
      value: (r) => r.organization ?? '',
      render: (r) =>
        r.organization ? (
          <span className="block truncate text-text-primary" title={r.organization}>
            {r.organization}
          </span>
        ) : (
          <span className="text-text-tertiary">—</span>
        ),
    },
    {
      id: 'type',
      header: 'Type',
      sortable: true,
      width: '9%',
      wrap: true,
      value: (r) => r.externalType ?? '',
      render: (r) => <ExternalTypeChip type={r.externalType} />,
    },
    {
      id: 'sponsor',
      header: 'Sponsor',
      sortable: true,
      width: '13%',
      wrap: true,
      value: (r) => sponsorName(r.sponsorId) ?? 'Unsponsored',
      render: (r) => (
        <ExternalIdentityActions row={r} role="admin" variant="assign-link" onChanged={refresh} />
      ),
    },
    {
      id: 'accessPeriod',
      header: 'End Date',
      sortable: true,
      width: '13%',
      wrap: true,
      value: (r) => r.accessEndsOn ?? '',
      render: (r) => <AccessPeriod row={r} />,
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      width: '15%',
      wrap: true,
      value: (r) => externalStatus(r).label,
      render: (r) => <StatusChip intent={externalStatus(r).intent} label={externalStatus(r).label} />,
    },
    {
      id: 'updatedAt',
      header: 'Last Modified',
      sortable: true,
      width: '11%',
      wrap: true,
      value: (r) => r.updatedAt ?? '',
      render: (r) =>
        r.updatedAt ? <LastModified at={r.updatedAt} /> : <span className="text-text-tertiary">—</span>,
    },
    {
      id: 'action',
      header: 'Action',
      width: '7%',
      value: () => '',
      render: (r) => <ExternalIdentityActions row={r} role="admin" variant="row" onChanged={refresh} />,
    },
  ];

  return (
    <DirectoryListPage<UserIdentityRow>
      title="External Identities"
      description="Contractors, vendors, partners and auditors — everyone with access who is not on the payroll."
      searchPlaceholder="Search by name or email e.g. Tom Nguyen"
      columns={columns}
      rows={rows}
      layout="fixed"
      matches={(r, q) =>
        r.name.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.organization ?? '').toLowerCase().includes(q) ||
        (r.externalType ?? '').toLowerCase().includes(q)
      }
      filterGroups={filterGroups}
      filterMatches={(r, s) => {
        const picked = s.sourceApp ?? [];
        return picked.length === 0 || (r.sourceApplicationId ? picked.includes(r.sourceApplicationId) : false);
      }}
      onOpen={(id) => router.push(`/iga/directory/external-identities/${id}`)}
      emptyTitle="No External Identities"
      emptyMessage="Nobody outside the organization currently holds access."
      downloadable
    />
  );
}

/**
 * End date as a plain date, always. Urgency is the text color (and a small mark), never a pill:
 * a pill in a date column reads as a status and competes with the Status column beside it.
 */
function AccessPeriod({ row }: { row: UserIdentityRow }) {
  const awaitingDecision = row.status === 'pending-approval' || row.status === 'pending-sponsor';
  if (awaitingDecision) {
    return <span className="text-body-sm italic text-text-tertiary">Set on Approval</span>;
  }
  if (!row.accessEndsOn) return <span className="text-text-tertiary">—</span>;
  const date = formatDate(row.accessEndsOn);
  if (accessExpired(row)) {
    return (
      <Tooltip title="The end date has passed and the account is still enabled.">
        <span className="text-body-sm text-[var(--ds-color-status-danger-fg)]">{date}</span>
      </Tooltip>
    );
  }
  if (accessEndingSoon(row)) {
    return (
      <Tooltip title="Ends within 30 days.">
        <span className="inline-flex items-center gap-1 text-body-sm text-[var(--ds-color-status-warning-fg)]">
          <WarningAmberRounded sx={{ fontSize: 14 }} aria-hidden />
          {date}
        </span>
      </Tooltip>
    );
  }
  return <span className="text-body-sm text-text-secondary">{date}</span>;
}
