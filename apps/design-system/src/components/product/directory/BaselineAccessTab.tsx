'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import StarOutlineOutlined from '@mui/icons-material/StarOutlineOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import Sync from '@mui/icons-material/Sync';
import { Button, DataTable, Dialog, EmptyState, Input, Menu, OverflowChips, StatusChip, useToast, type Column } from '@ds/components';
import { BaselineDrawer } from './BaselineDrawer';
import { EntityAvatar } from './EntityAvatar';
import { formatDateTime } from '../sod/labels';
import { deleteBaseline, listBaselines, setDefaultBaseline, type AccessBaseline } from '@/data/baselines';
import type { EntitlementRow } from '@/data/directory';
import { resourceSyncable } from '@/data/sync-preview';

/**
 * Baseline Access — the access this application is expected to grant.
 *
 * A baseline is a reference set, not a control: nothing is blocked by it. It
 * exists so drift has something to be measured against, which is why the table
 * says what each one holds and which is the default, and nothing about
 * enforcement.
 */
export function BaselineAccessTab({
  applicationId,
  entitlements,
  onSync,
  onAddFetch,
}: {
  applicationId: string;
  entitlements: EntitlementRow[];
  /** Open the application's Sync tab. The tab lives on the page, not in the URL. */
  onSync: () => void;
  /** Open Configure › Manage connections, where the Entitlements fetch API call is added. */
  onAddFetch?: () => void;
}) {
  const toast = useToast();
  // Whether a sync could bring entitlements in at all — without an Entitlements fetch API
  // call, "Go to Sync" was a dead end.
  const canFetch = React.useMemo(() => resourceSyncable(applicationId, 'entitlements').ok, [applicationId]);
  const [rows, setRows] = React.useState<AccessBaseline[]>([]);
  const [search, setSearch] = React.useState('');
  const [editing, setEditing] = React.useState<AccessBaseline | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [removing, setRemoving] = React.useState<AccessBaseline | null>(null);

  const refresh = React.useCallback(() => setRows(listBaselines(applicationId)), [applicationId]);
  React.useEffect(() => refresh(), [refresh]);

  const namedEntitlements = (r: AccessBaseline) =>
    r.entitlementIds.map((id) => ({
      id,
      name: entitlements.find((e) => e.id === id)?.name ?? id,
    }));

  const q = search.trim().toLowerCase();
  const filtered = q
    ? rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          namedEntitlements(r).some((e) => e.name.toLowerCase().includes(q)),
      )
    : rows;

  const makeDefault = (r: AccessBaseline) => {
    setDefaultBaseline(r.id);
    refresh();
    toast.success(`“${r.name}” is now the default baseline.`);
  };

  const confirmRemove = () => {
    if (!removing) return;
    deleteBaseline(removing.id);
    setRemoving(null);
    refresh();
    toast.success('Baseline removed.');
  };

  const openCreate = () => {
    setEditing(null);
    setDrawerOpen(true);
  };

  // Nothing to list yet. A search box over an empty table is a dead control, so the
  // page is one empty state and the one action that fills it.
  const noEntitlements = entitlements.length === 0;
  const noBaselines = rows.length === 0;

  const columns: Column<AccessBaseline>[] = [
    {
      id: 'name',
      header: 'Baseline Name',
      sortable: true,
      value: (r) => r.name,
      render: (r) => (
        <div className="flex items-center gap-3">
          <EntityAvatar kind="entitlement" name={r.name} />
          <span className="truncate text-body-sm-strong text-text-primary">{r.name}</span>
        </div>
      ),
    },
    {
      id: 'entitlements',
      header: 'Entitlements',
      sortable: true,
      wrap: true,
      value: (r) => namedEntitlements(r).map((e) => e.name).join(', '),
      render: (r) => (
        <OverflowChips items={namedEntitlements(r)} max={1} emptyLabel="None" />
      ),
    },
    {
      id: 'default',
      header: 'Default',
      sortable: true,
      width: 170,
      value: (r) => (r.isDefault ? 0 : 1),
      // The default one states it; the others offer the verb. One column, two
      // jobs — which is the difference between reading a table and using it.
      render: (r) =>
        r.isDefault ? (
          <StatusChip dot={false} intent="success" label="Default" />
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              makeDefault(r);
            }}
            className="text-body-sm-strong text-text-link hover:underline"
          >
            Make Default
          </button>
        ),
    },
    {
      id: 'updated',
      header: 'Updated',
      sortable: true,
      width: 220,
      value: (r) => r.updatedAt,
      render: (r) => <span className="text-text-secondary">{formatDateTime(r.updatedAt)}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 88,
      align: 'right',
      value: () => '',
      render: (r) => (
        <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
          <Menu
            items={[
              {
                label: 'Edit',
                icon: <EditOutlined sx={{ fontSize: 18 }} />,
                onClick: () => {
                  setEditing(r);
                  setDrawerOpen(true);
                },
              },
              ...(r.isDefault
                ? []
                : [
                    {
                      label: 'Make Default',
                      icon: <StarOutlineOutlined sx={{ fontSize: 18 }} />,
                      onClick: () => makeDefault(r),
                    },
                  ]),
              {
                label: 'Remove',
                icon: <DeleteOutline sx={{ fontSize: 18 }} />,
                danger: true,
                onClick: () => setRemoving(r),
              },
            ]}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      {noBaselines ? (
        <EmptyState
          size="md"
          icon={noEntitlements ? <Sync /> : <ShieldOutlined />}
          title={noEntitlements ? 'No Entitlements to Baseline' : 'No Baselines Yet'}
          description={
            noEntitlements
              ? canFetch
                ? 'Sync this application to import its entitlements, then choose the ones every account should hold.'
                : 'Add an Entitlements fetch API call so IGA can import this application’s entitlements.'
              : 'A baseline records the access this application is expected to grant, so drift has something to be measured against.'
          }
          action={
            noEntitlements ? (
              // Point at what actually unblocks it: a sync only helps when there is a call to run.
              canFetch || !onAddFetch ? (
                <Button startIcon={<Sync sx={{ fontSize: 18 }} />} onClick={onSync}>
                  Go to Sync
                </Button>
              ) : (
                <Button startIcon={<AddOutlined />} onClick={onAddFetch}>
                  Add “Entitlements Fetch” API Call
                </Button>
              )
            ) : (
              <Button startIcon={<AddOutlined />} onClick={openCreate}>
                Create Baseline
              </Button>
            )
          }
        />
      ) : (
        <>
          <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
            <div className="w-full max-w-sm">
              <Input
                placeholder="Search by name e.g. Standard access"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
            <div className="ml-auto">
              <Button startIcon={<AddOutlined />} onClick={openCreate}>
                Create Baseline
              </Button>
            </div>
          </div>

          <div className="min-h-0 flex-1">
            <DataTable<AccessBaseline>
              layout="auto"
              columns={columns}
              rows={filtered}
              fillHeight
              onRowClick={(r) => {
                setEditing(r);
                setDrawerOpen(true);
              }}
              emptyTitle="No Matches"
              emptyMessage="No baseline matches your search."
            />
          </div>
        </>
      )}

      <BaselineDrawer
        open={drawerOpen}
        applicationId={applicationId}
        entitlements={entitlements}
        existing={editing}
        onClose={() => setDrawerOpen(false)}
        onSync={onSync}
        onSaved={() => {
          setDrawerOpen(false);
          refresh();
        }}
      />

      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title="Remove this baseline?"
        confirmLabel="Remove"
        tone="danger"
        onConfirm={confirmRemove}
      >
        {removing?.isDefault
          ? `“${removing.name}” is the default. Removing it leaves this application with no baseline to measure drift against until you set another.`
          : `“${removing?.name ?? 'This baseline'}” stops being available as a reference. The entitlements themselves are untouched.`}
      </Dialog>
    </div>
  );
}
