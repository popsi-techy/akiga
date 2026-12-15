'use client';

import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import DifferenceOutlined from '@mui/icons-material/DifferenceOutlined';
import GavelOutlined from '@mui/icons-material/GavelOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined';
import {
  Button,
  DataTable,
  EmptyState,
  FilterButton,
  FilterDrawer,
  InfoBanner,
  Input,
  Menu,
  Tooltip,
  useToast,
  type Column,
  type FilterGroup,
  type FilterSelection,
} from '@ds/components';
import {
  OOB_CHANGE_TYPES,
  OOB_STATUS_LABEL,
  getOobSettings,
  hasRevertInFlight,
  listOobChanges,
  oobSetOnEvents,
  oobTypeMeta,
  resolveOobChanges,
  retryOobRevert,
  sharedDecisions,
  type OobChange,
  type OobResolveInput,
  type OobStatus,
} from '@/data/out-of-band';
import { listObjectSyncRuns } from '@/data/reconciliation';
import { formatDateTime } from '@/lib/datetime';
import { OobStatusChip, OutOfBandResolveDrawer } from './OutOfBandResolveDrawer';
import { OutOfBandEventDrawer } from './OutOfBandEventDrawer';
import { SyncTypeChip } from './SyncTypeChip';

const STATUSES: OobStatus[] = ['open', 'accepted', 'reverting', 'reverted', 'revert-failed'];

/** A row's one action, as a link: the same treatment as Authorize on the Authorization table. */
const ROW_LINK =
  'rounded-sm p-0 text-body-sm-strong text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle';

/**
 * Reconciliation › Out-of-Band Changes — every change a sync found that IGA did not make, newest
 * first. Open rows carry Resolve; select several to resolve them with one decision. A resolved
 * row opens read-only. A revert in flight settles on its own, so the list looks again shortly.
 */
export function OutOfBandChanges({
  applicationId,
  onOpenSettings,
  onChanged,
}: {
  applicationId: string;
  onOpenSettings?: () => void;
  onChanged?: () => void;
}) {
  const toast = useToast();
  const [rows, setRows] = React.useState<OobChange[] | null>(null);
  const [enabled, setEnabled] = React.useState(true);
  const [query, setQuery] = React.useState('');
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [filters, setFilters] = React.useState<FilterSelection>({});
  const [selected, setSelected] = React.useState<string[]>([]);
  const [drawerIds, setDrawerIds] = React.useState<string[]>([]);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  // Where detection is set up on the fetch events, the list opens the same drawer in place, so a
  // reviewer setting it up never goes through the connector screens.
  const onEvents = oobSetOnEvents(applicationId);
  const [eventSubject, setEventSubject] = React.useState<'account' | 'entitlement' | null>(null);
  const eventDrawer = onEvents ? (
    <OutOfBandEventDrawer
      open={eventSubject !== null}
      applicationId={applicationId}
      applicationName={rows?.[0]?.applicationName ?? 'this application'}
      subject={eventSubject ?? 'account'}
      onClose={() => setEventSubject(null)}
      onSaved={() => refresh()}
    />
  ) : null;
  const settingsMenu = onEvents ? (
    <Menu
      ariaLabel="Detection settings"
      items={[
        { label: 'Account Changes', onClick: () => setEventSubject('account') },
        { label: 'Entitlement Changes', onClick: () => setEventSubject('entitlement') },
      ]}
      trigger={
        <Button variant="secondary" startIcon={<TuneOutlined />} endIcon={<ExpandMoreOutlined />}>
          Detection Settings
        </Button>
      }
    />
  ) : null;

  const refresh = React.useCallback(() => {
    setRows(listOobChanges(applicationId));
    setEnabled(getOobSettings(applicationId).detection.enabled);
  }, [applicationId]);
  React.useEffect(() => refresh(), [refresh]);

  React.useEffect(() => {
    if (!rows || !hasRevertInFlight(rows)) return;
    const t = window.setTimeout(refresh, 6500);
    return () => window.clearTimeout(t);
  }, [rows, refresh]);

  if (!rows) {
    return <DataTable<OobChange> columns={[]} rows={[]} loading />;
  }

  const byId = new Map(rows.map((r) => [r.id, r]));
  // Sync type from the run itself, so changes saved before it was recorded still read right.
  const runTrigger = new Map(listObjectSyncRuns(applicationId).map((r) => [r.id, r.trigger]));
  const triggerOf = (r: OobChange) => (r.syncRun ? runTrigger.get(r.syncRun.id) ?? r.syncRun.trigger : undefined) ?? 'auto';
  const open = (ids: string[]) => {
    setDrawerIds(ids);
    setDrawerOpen(true);
  };

  const q = query.trim().toLowerCase();
  const typeFilter = filters.type ?? [];
  const statusFilter = filters.status ?? [];
  const filtered = rows
    .filter((r) => typeFilter.length === 0 || typeFilter.includes(r.type))
    .filter((r) => statusFilter.length === 0 || statusFilter.includes(r.status))
    .filter(
      (r) =>
        !q ||
        [r.accountName, r.identityName, r.entitlementName, oobTypeMeta(r.type).changeLabel, ...r.attributes.map((a) => a.label)].some((v) =>
          v?.toLowerCase().includes(q),
        ),
    );
  const activeFilters = typeFilter.length + statusFilter.length;
  const filterGroups: FilterGroup[] = [
    { id: 'type', label: 'Change', options: OOB_CHANGE_TYPES.map((t) => ({ id: t.id, label: t.changeLabel })) },
    { id: 'status', label: 'Status', options: STATUSES.map((s) => ({ id: s, label: OOB_STATUS_LABEL[s] })) },
  ];

  // Submit & Next opens the next pending change in the table as filtered, wrapping to the top.
  const nextAfter = (id: string) => {
    const queue = filtered.filter((r) => r.status === 'open');
    const i = queue.findIndex((r) => r.id === id);
    return queue.length > 1 ? queue[(i + 1) % queue.length] : undefined;
  };

  const resolve = (ids: string[], input: OobResolveInput, next?: boolean) => {
    const following = next && ids.length === 1 ? nextAfter(ids[0]) : undefined;
    const done = resolveOobChanges(applicationId, ids, input);
    if (following) setDrawerIds([following.id]);
    else setDrawerOpen(false);
    setSelected([]);
    refresh();
    onChanged?.();
    const reverting = done.filter((c) => c.status === 'reverting').length;
    const n = done.length;
    toast.success(
      n === 1
        ? reverting
          ? 'Decision saved. The change is being reverted in the application.'
          : 'Decision saved. The change is accepted into IGA.'
        : `${n} changes resolved${reverting ? `; ${reverting} being reverted` : ''}.`,
    );
  };

  const retry = (c: OobChange) => {
    retryOobRevert(applicationId, c.id);
    setDrawerOpen(false);
    refresh();
    toast.info('Retrying the revert. The change shows as Reverting until it finishes.');
  };

  const selectedOpen = selected.map((id) => byId.get(id)).filter((c): c is OobChange => Boolean(c && c.status === 'open'));
  const bulkOptions = sharedDecisions(selectedOpen.map((c) => c.type));
  const bulkBlocked =
    selectedOpen.length === 0
      ? 'Only pending changes can be resolved'
      : null;

  // The Sync History columns (the run that found the change), then what changed, its status
  // and the action.
  const columns: Column<OobChange>[] = [
    {
      id: 'detectedAt',
      header: 'Sync Time',
      sortable: true,
      width: 180,
      value: (r) => r.syncRun?.at ?? r.detectedAt,
      render: (r) => <span className="text-text-secondary">{formatDateTime(r.syncRun?.at ?? r.detectedAt)}</span>,
    },
    {
      id: 'trigger',
      header: 'Sync Type',
      sortable: true,
      width: 104,
      value: (r) => triggerOf(r),
      render: (r) => <SyncTypeChip trigger={triggerOf(r)} />,
    },
    {
      id: 'event',
      header: 'Event Type',
      sortable: true,
      width: 150,
      value: (r) => r.syncRun?.event ?? '',
      render: (r) => <span className="text-text-secondary">{r.syncRun?.event ?? '—'}</span>,
    },
    {
      id: 'resource',
      header: 'Application Resource',
      sortable: true,
      width: 160,
      value: (r) => oobTypeMeta(r.type).subject,
      render: (r) => <span className="text-text-secondary">{oobTypeMeta(r.type).subject === 'account' ? 'Accounts' : 'Entitlements'}</span>,
    },
    {
      id: 'change',
      header: 'Change',
      sortable: true,
      value: (r) => oobTypeMeta(r.type).changeLabel,
      render: (r) => (
        <span className="block truncate text-text-primary" title={oobTypeMeta(r.type).changeLabel}>
          {oobTypeMeta(r.type).changeLabel}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      width: 110,
      value: (r) => STATUSES.indexOf(r.status),
      render: (r) => <OobStatusChip status={r.status} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 110,
      align: 'right',
      value: () => '',
      render: (r) => {
        const subject = r.accountName ?? r.entitlementName ?? 'change';
        const [label, aria, act] =
          r.status === 'open'
            ? ['Resolve', `Resolve change on ${subject}`, () => open([r.id])]
            : r.status === 'revert-failed'
              ? ['Retry', `Retry revert on ${subject}`, () => retry(r)]
              : ['View', `View change on ${subject}`, () => open([r.id])];
        return (
          <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label={aria} onClick={act} className={ROW_LINK}>
              {label}
            </button>
          </div>
        );
      },
    },
  ];

  if (rows.length === 0) {
    return (
      <div className="grid min-h-0 flex-1 place-items-center">
        <EmptyState
          size="md"
          icon={<DifferenceOutlined />}
          title={enabled ? 'No Out-of-Band Changes' : 'Out-of-Band Detection Is Off'}
          description={
            enabled
              ? 'Every account and entitlement matches what IGA provisioned. Changes made directly in the application appear here after the next sync.'
              : 'Turn on detection to hold changes made directly in the application for review.'
          }
          action={
            onEvents ? (
              settingsMenu
            ) : onOpenSettings ? (
              <Button variant="secondary" onClick={onOpenSettings}>
                {enabled ? 'Detection Settings' : 'Turn On Detection'}
              </Button>
            ) : undefined
          }
        />
        {eventDrawer}
      </div>
    );
  }

  const drawerChanges = drawerIds.map((id) => byId.get(id)).filter((c): c is OobChange => Boolean(c));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {!enabled ? (
        <InfoBanner
          tone="info"
          title="Detection Is Off"
          description="New changes are not being held for review. The changes below were found before it was turned off."
        />
      ) : null}
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <div className="w-full max-w-sm">
          <Input
            aria-label="Search out-of-band changes"
            placeholder="Search by account, user or attribute e.g. Department"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        <FilterButton count={activeFilters} onClick={() => setFilterOpen(true)} />
      </div>

      <div className="min-h-0 flex-1">
        <DataTable<OobChange>
          fillHeight
          layout="fixed"
          columns={columns}
          rows={filtered}
          selectable
          selectedIds={selected}
          onSelectionChange={setSelected}
          onRowClick={(r) => open([r.id])}
          selectionToolbar={
            <Tooltip title={bulkBlocked ?? ''}>
              <span>
                <Button
                  variant="tertiary"
                  size="sm"
                  startIcon={<GavelOutlined sx={{ fontSize: 16 }} />}
                  disabled={Boolean(bulkBlocked)}
                  onClick={() => open(selectedOpen.map((c) => c.id))}
                >
                  Resolve{selectedOpen.length ? ` (${selectedOpen.length})` : ''}
                </Button>
              </span>
            </Tooltip>
          }
          emptyTitle="No Matching Changes"
          emptyMessage="Nothing matches this search or filter. Clear them to see every change."
        />
      </div>

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        groups={filterGroups}
        value={filters}
        onApply={setFilters}
        subtitle="Narrow the list by the criteria below."
      />

      {eventDrawer}
      <OutOfBandResolveDrawer
        open={drawerOpen}
        changes={drawerChanges}
        onClose={() => setDrawerOpen(false)}
        onResolve={resolve}
        onRetry={retry}
        hasNext={drawerChanges.length === 1 && drawerChanges[0].status === 'open' && Boolean(nextAfter(drawerChanges[0].id))}
      />
    </div>
  );
}
