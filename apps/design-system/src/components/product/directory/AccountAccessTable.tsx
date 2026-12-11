'use client';

/**
 * Everything an app account holds, in one flat table: its assigned entitlements and every
 * entitlement it inherits through their links, at any depth. Nothing nests or expands; each
 * row says how the account got it and since when.
 *
 * - Entitlement: the name; the row opens its details beside the table.
 * - Access Type: Direct (assigned to the account) or Inherited (comes through a link).
 * - Granted By: for a direct one, "Directly" or the role of the account's user identity that
 *   grants it; for an inherited one, the entitlement it comes through, the full chain on hover.
 * - Assigned On: the assignment date, or for an inherited one the date it reached the account.
 * - Actions: Remove on direct rows only. An inherited row goes when what passes it on goes, so
 *   it offers View Details instead.
 */

import * as React from 'react';
import SearchOffOutlined from '@mui/icons-material/SearchOffOutlined';
import { DataTable, EmptyState, RowActions, StatusChip, Tooltip, ViewDetailsButton, type Column } from '@ds/components';
import { grantingRoles, type EntitlementRow } from '@/data/directory';
import type { AccessEntry } from '@/data/entitlement-links';
import { formatDateTime } from '@/lib/datetime';
import { EntityAvatar } from './EntityAvatar';
import { RiskScoreChip } from './RiskScoreChip';
import { GrantedBy, assignmentReason } from './AccountEntitlementTree';

export type AccessFilter = 'direct' | 'inherited';

interface Row extends AccessEntry {
  id: string;
}

const isDirect = (r: AccessEntry) => r.how === 'direct';

/** Counts for the quick filter beside the search. */
export function accessCounts(entries: AccessEntry[]) {
  const direct = entries.filter(isDirect).length;
  return { direct, inherited: entries.length - direct };
}

function InheritedThrough({ path }: { path: EntitlementRow[] }) {
  const parent = path[path.length - 2];
  const line = (
    <span className="block min-w-0 truncate text-body-sm">
      <span className="text-text-secondary">Through </span>
      <span className="text-text-primary">{parent.name}</span>
    </span>
  );
  // More than one link deep: the whole chain, from the assigned entitlement down, on hover.
  if (path.length <= 2) return line;
  return <Tooltip title={`Granted through ${path.slice(0, -1).map((e) => e.name).join(', then ')}.`}>{line}</Tooltip>;
}

export function AccountAccessTable({
  entries,
  identityId,
  query,
  only,
  onOpen,
  onRemove,
}: {
  entries: AccessEntry[];
  identityId: string | null;
  query: string;
  only: AccessFilter | null;
  onOpen: (e: EntitlementRow) => void;
  onRemove: (e: EntitlementRow) => void;
}) {
  const q = query.trim().toLowerCase();
  const rows: Row[] = entries
    .filter((e) => !only || (only === 'direct') === isDirect(e))
    .filter((e) => !q || e.entitlement.name.toLowerCase().includes(q) || e.entitlement.description.toLowerCase().includes(q))
    .map((e) => ({ ...e, id: e.entitlement.id }));

  const columns: Column<Row>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      sortable: true,
      value: (r) => r.entitlement.name,
      render: (r) => (
        <div className="flex min-w-0 items-center gap-3">
          <EntityAvatar kind="entitlement" name={r.entitlement.name} />
          <span className="min-w-0 truncate text-body-sm-strong text-text-primary" title={r.entitlement.name}>
            {r.entitlement.name}
          </span>
        </div>
      ),
    },
    {
      id: 'how',
      header: 'Access Type',
      width: 120,
      sortable: true,
      value: (r) => (isDirect(r) ? 'Direct' : 'Inherited'),
      // A classification, so a neutral chip without a dot (ADR-0022).
      render: (r) => <StatusChip intent="neutral" dot={false} label={isDirect(r) ? 'Direct' : 'Inherited'} />,
    },
    {
      id: 'granted',
      header: 'Granted By',
      width: 200,
      sortable: true,
      value: (r) => (isDirect(r) ? grantingRoles(identityId, r.entitlement.id)[0]?.name ?? 'Directly' : r.path[r.path.length - 2].name),
      render: (r) => {
        if (!isDirect(r)) return <InheritedThrough path={r.path} />;
        const roles = grantingRoles(identityId, r.entitlement.id);
        return roles.length ? (
          <span className="flex min-w-0 text-body-sm text-text-primary">
            <GrantedBy roles={roles} inline />
          </span>
        ) : (
          <GrantedBy roles={[]} directLabel="Directly" reason={assignmentReason(r.entitlement.id, entries.filter(isDirect).map((e) => e.entitlement))} />
        );
      },
    },
    { id: 'risk', header: 'Risk Score', width: 136, sortable: true, value: (r) => r.entitlement.risk, render: (r) => <RiskScoreChip score={r.entitlement.risk} /> },
    {
      id: 'since',
      header: 'Assigned On',
      // "Aug 11, 2026 · 11:15 AM" and 32 of cell padding.
      width: 188,
      sortable: true,
      value: (r) => r.since,
      render: (r) => <span className="whitespace-nowrap text-body-sm text-text-primary">{formatDateTime(r.since)}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 88,
      align: 'right',
      render: (r) =>
        isDirect(r) ? (
          <RowActions onRemove={() => onRemove(r.entitlement)} removeLabel={`Remove ${r.entitlement.name}`} removeTooltip="Remove Entitlement" />
        ) : (
          <div className="flex justify-end">
            <ViewDetailsButton onClick={() => onOpen(r.entitlement)} label={`View details of ${r.entitlement.name}`} />
          </div>
        ),
    },
  ];

  if (rows.length === 0)
    return (
      <div className="grid h-full place-items-center">
        <EmptyState
          size="md"
          icon={<SearchOffOutlined />}
          title="No Matching Entitlements"
          description="No assigned or inherited entitlement matches your search or filter."
        />
      </div>
    );

  return (
    <DataTable<Row>
      layout="fixed"
      fillHeight
      columns={columns}
      rows={rows}
      onRowClick={(r) => onOpen(r.entitlement)}
      defaultRowsPerPage={25}
      rowsPerPageOptions={[25, 50, 100]}
      emptyTitle="No Matching Entitlements"
      emptyMessage="No assigned or inherited entitlement matches your search or filter."
    />
  );
}
