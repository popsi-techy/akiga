'use client';

import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  DirectoryListPage,
  IdentityCell,
  StatusChip,
  TableColumnsMenu,
  Tooltip,
  type Column,
  type FilterGroup,
  type TableColumnOption,
} from '@ds/components';
import { listCustomAttributes, type CustomAttribute } from '@/data/custom-attributes';
import { getCustomValues } from '@/data/custom-attribute-values';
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
  ExternalIdentityBulkActions,
  externalStatus,
} from '@/components/product/directory';
import { LastModified } from '@/components/product/LastModified';
import { filterFromParams } from '@/lib/filter-params';
import { formatDate } from '@/lib/datetime';
import { applicationFilterOption } from '@/components/product/directory/appResources';

const COLUMN_STORAGE_KEY = 'iga.externalIdentities.columns.v1';
const DEFAULT_EXTRA_COLUMNS = ['organization', 'type', 'sponsor', 'accessPeriod', 'status', 'updatedAt'] as const;

function loadExtraColumnIds(valid: Set<string>): string[] {
  if (typeof window === 'undefined') return [...DEFAULT_EXTRA_COLUMNS];
  try {
    const parsed = JSON.parse(localStorage.getItem(COLUMN_STORAGE_KEY) ?? 'null') as unknown;
    if (!Array.isArray(parsed)) return [...DEFAULT_EXTRA_COLUMNS];
    const kept = parsed.filter(
      (id, i, all): id is string => typeof id === 'string' && valid.has(id) && all.indexOf(id) === i,
    );
    return kept.length ? kept : [...DEFAULT_EXTRA_COLUMNS];
  } catch {
    return [...DEFAULT_EXTRA_COLUMNS];
  }
}

function formatCustomValue(attr: CustomAttribute, raw: string | undefined) {
  if (raw == null || raw === '') return undefined;
  if (attr.fieldType === 'toggle') return raw === 'true' ? 'Yes' : 'No';
  return raw;
}

/** A plain text cell, truncating with the full value on hover; a grey dash when empty. */
function cellText(value: string | undefined) {
  const v = value?.trim();
  if (!v) return <span className="text-text-tertiary">—</span>;
  return (
    <span className="block truncate text-text-secondary" title={v}>
      {v}
    </span>
  );
}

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
  return (
    <React.Suspense fallback={null}>
      <ExternalIdentitiesList />
    </React.Suspense>
  );
}

function ExternalIdentitiesList() {
  const router = useRouter();
  const params = useSearchParams();
  const [rows, setRows] = React.useState<UserIdentityRow[]>([]);
  const refresh = React.useCallback(() => setRows(listExternalIdentities()), []);
  React.useEffect(() => refresh(), [refresh]);
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);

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
    {
      id: 'status',
      label: 'Status',
      options: [...new Set(rows.map((r) => externalStatus(r).label))].sort().map((s) => ({ id: s, label: s })),
    },
  ];

  const baseColumns: Column<UserIdentityRow>[] = [
    {
      id: 'name',
      header: 'Name',
      sortable: true,
      width: 240,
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
      width: 160,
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
      width: 130,
      wrap: true,
      value: (r) => r.typeName ?? r.externalType ?? '',
      render: (r) => <ExternalTypeChip type={r.externalType} name={r.typeName} />,
    },
    {
      id: 'sponsor',
      header: 'Sponsor',
      sortable: true,
      width: 180,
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
      width: 140,
      wrap: true,
      value: (r) => r.accessEndsOn ?? '',
      render: (r) => <AccessPeriod row={r} />,
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      width: 160,
      wrap: true,
      value: (r) => externalStatus(r).label,
      render: (r) => <StatusChip intent={externalStatus(r).intent} label={externalStatus(r).label} />,
    },
    {
      id: 'updatedAt',
      header: 'Last Modified',
      sortable: true,
      width: 190,
      wrap: true,
      value: (r) => r.updatedAt ?? '',
      render: (r) =>
        r.updatedAt ? <LastModified at={r.updatedAt} /> : <span className="text-text-tertiary">—</span>,
    },
    {
      id: 'jobTitle',
      header: 'Job Title',
      sortable: true,
      width: 200,
      wrap: true,
      value: (r) => r.jobTitle ?? '',
      render: (r) => cellText(r.jobTitle),
    },
    {
      id: 'department',
      header: 'Department',
      sortable: true,
      width: 180,
      wrap: true,
      value: (r) => r.department ?? '',
      render: (r) => cellText(r.department),
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 64,
      value: () => '',
      render: (r) => (
        <div className="flex justify-end">
          <ExternalIdentityActions row={r} role="admin" variant="row" onChanged={refresh} />
        </div>
      ),
    },
  ];

  // Custom attributes are read after mount, like the Internal Identities list.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const customAttributes = React.useMemo(() => (mounted ? listCustomAttributes() : []), [mounted]);

  const columnCatalog = new Map<string, Column<UserIdentityRow>>(baseColumns.map((c) => [c.id, c]));
  for (const attr of customAttributes) {
    const id = `custom:${attr.id}`;
    const read = (r: UserIdentityRow) => formatCustomValue(attr, getCustomValues('identity', r.id)[attr.attributeName]);
    columnCatalog.set(id, { id, header: attr.displayName, width: 160, value: (r) => read(r) ?? '', render: (r) => cellText(read(r)) });
  }
  const catalogIds = new Set(columnCatalog.keys());
  const catalogKey = [...catalogIds].join('|');

  const columnOptions: TableColumnOption[] = [
    { id: 'name', label: 'Name', locked: true },
    { id: 'organization', label: 'Organization', group: 'Standard Attributes' },
    { id: 'type', label: 'Type', group: 'Standard Attributes' },
    { id: 'sponsor', label: 'Sponsor', group: 'Standard Attributes' },
    { id: 'accessPeriod', label: 'End Date', group: 'Standard Attributes' },
    { id: 'status', label: 'Status', group: 'Standard Attributes' },
    { id: 'updatedAt', label: 'Last Modified', group: 'Standard Attributes' },
    { id: 'jobTitle', label: 'Job Title', group: 'Standard Attributes' },
    { id: 'department', label: 'Department', group: 'Standard Attributes' },
    { id: 'actions', label: 'Actions', locked: true },
    ...customAttributes.map((attr) => ({ id: `custom:${attr.id}`, label: attr.displayName, group: 'Custom Attributes' })),
  ];

  const [extraColumnIds, setExtraColumnIds] = React.useState<string[]>([...DEFAULT_EXTRA_COLUMNS]);
  React.useEffect(() => {
    if (mounted) setExtraColumnIds(loadExtraColumnIds(new Set(catalogKey.split('|'))));
  }, [mounted, catalogKey]);

  const saveColumns = (ids: string[]) => {
    const valid = ids.filter((id) => catalogIds.has(id));
    setExtraColumnIds(valid);
    localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(valid));
  };

  const middle = extraColumnIds.filter((id) => catalogIds.has(id) && id !== 'name' && id !== 'actions');
  const columns: Column<UserIdentityRow>[] = ['name', ...middle, 'actions']
    .map((id) => columnCatalog.get(id))
    .filter((c): c is Column<UserIdentityRow> => Boolean(c))
    .map((c) =>
      c.id === 'actions'
        ? {
            ...c,
            headerAction: (
              <TableColumnsMenu
                options={columnOptions}
                visibleIds={middle}
                onChange={saveColumns}
                defaultIds={[...DEFAULT_EXTRA_COLUMNS]}
              />
            ),
          }
        : c,
    );

  return (
    <DirectoryListPage<UserIdentityRow>
      // Name stays first and Actions last; everything between can be dragged into place.
      onReorderColumns={(ids) => saveColumns(ids.filter((id) => id !== 'name' && id !== 'actions'))}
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
        (r.typeName ?? r.externalType ?? '').toLowerCase().includes(q)
      }
      key={params.toString()}
      defaultFilterSelection={filterFromParams(params, filterGroups.map((g) => g.id))}
      filterGroups={filterGroups}
      filterMatches={(r, s) => {
        const picked = s.sourceApp ?? [];
        if (picked.length > 0 && !(r.sourceApplicationId && picked.includes(r.sourceApplicationId))) return false;
        return !s.status?.length || s.status.includes(externalStatus(r).label);
      }}
      onOpen={(id) => router.push(`/iga/directory/external-identities/${id}`)}
      emptyTitle="No External Identities"
      emptyMessage="Nobody outside the organization currently holds access."
      downloadable
      selectable
      selectedIds={selectedIds}
      onSelectionChange={setSelectedIds}
      selectionActions={(ids) => (
        <ExternalIdentityBulkActions
          rows={rows.filter((r) => ids.includes(r.id))}
          onDone={() => {
            setSelectedIds([]);
            refresh();
          }}
        />
      )}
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
