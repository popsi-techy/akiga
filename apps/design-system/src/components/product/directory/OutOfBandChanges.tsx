'use client';

import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import DifferenceOutlined from '@mui/icons-material/DifferenceOutlined';
import GavelOutlined from '@mui/icons-material/GavelOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import HighlightOffOutlined from '@mui/icons-material/HighlightOffOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import PersonOutline from '@mui/icons-material/PersonOutline';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import {
  Avatar,
  Button,
  DataTable,
  EmptyState,
  FilterButton,
  FilterDrawer,
  InfoBanner,
  Input,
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
import { ApplicationCell } from './appResources';

const STATUSES: OobStatus[] = ['open', 'accepted', 'reverting', 'reverted', 'revert-failed'];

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
  // A row's Accept or Revert icon opens the drawer with that decision chosen.
  const [startDecision, setStartDecision] = React.useState<'accept' | 'undo' | undefined>(undefined);
  // Where detection is set up on the fetch events, the list opens the same drawer in place, so a
  // reviewer setting it up never goes through the connector screens.
  const onEvents = oobSetOnEvents(applicationId);
  const [approvalOpen, setApprovalOpen] = React.useState(false);
  const eventDrawer = onEvents ? (
    <OutOfBandEventDrawer
      open={approvalOpen}
      applicationId={applicationId}
      applicationName={rows?.[0]?.applicationName ?? 'this application'}
      onClose={() => setApprovalOpen(false)}
      onSaved={() => refresh()}
    />
  ) : null;
  const settingsMenu = onEvents ? (
    <Button variant="secondary" startIcon={<TuneOutlined />} onClick={() => setApprovalOpen(true)}>
      Approval Settings
    </Button>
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
  const open = (ids: string[], decision?: 'accept' | 'undo') => {
    setDrawerIds(ids);
    setStartDecision(decision);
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

  const resolve = (ids: string[], input: OobResolveInput) => {
    const done = resolveOobChanges(applicationId, ids, input);
    setDrawerOpen(false);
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

  // The Provisioning Tasks layout (ADR-0088 family): the change as the task, the fetch event as the
  // operation, then where it was found, when, how the sync started, its status and the actions.
  const columns: Column<OobChange>[] = [
    {
      id: 'change',
      header: 'Task',
      width: 300,
      sortable: true,
      value: (r) => oobTypeMeta(r.type).changeLabel,
      render: (r) => {
        const label = oobTypeMeta(r.type).changeLabel;
        const who = r.identityName ?? r.accountName;
        return (
          <span className="flex min-w-0 items-center gap-2.5">
            <Avatar name={label} size="s" kind="entity" />
            <span className="min-w-0">
              <span className="block truncate text-body-sm-medium text-text-primary">{label}</span>
              <span className="flex min-w-0 items-center gap-2 text-caption text-text-secondary">
                {who ? (
                  <span className="flex min-w-0 items-center gap-1">
                    <PersonOutline sx={{ fontSize: 14 }} className="shrink-0" />
                    <span className="truncate">{who}</span>
                  </span>
                ) : null}
                {r.entitlementName ? (
                  <span className="flex min-w-0 items-center gap-1">
                    <ShieldOutlined sx={{ fontSize: 14 }} className="shrink-0" />
                    <span className="truncate">{r.entitlementName}</span>
                  </span>
                ) : null}
              </span>
            </span>
          </span>
        );
      },
    },
    {
      id: 'event',
      header: 'Event Type',
      sortable: true,
      width: 180,
      value: (r) => r.syncRun?.event ?? '',
      render: (r) => r.syncRun?.event ?? '—',
    },
    {
      id: 'application',
      header: 'Application',
      sortable: true,
      width: 180,
      value: (r) => r.applicationName,
      render: (r) => <ApplicationCell id={r.applicationId} name={r.applicationName} />,
    },
    {
      id: 'detectedAt',
      header: 'Sync Time',
      sortable: true,
      width: 190,
      value: (r) => r.syncRun?.at ?? r.detectedAt,
      render: (r) => <span className="text-text-secondary">{formatDateTime(r.syncRun?.at ?? r.detectedAt)}</span>,
    },
    {
      id: 'trigger',
      header: 'Sync Type',
      sortable: true,
      width: 110,
      value: (r) => triggerOf(r),
      render: (r) => <SyncTypeChip trigger={triggerOf(r)} />,
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      width: 140,
      value: (r) => STATUSES.indexOf(r.status),
      render: (r) => <OobStatusChip status={r.status} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 152,
      align: 'right',
      value: () => '',
      render: (r) => {
        const subject = r.accountName ?? r.entitlementName ?? 'change';
        return (
          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            {r.status === 'open' ? (
              <>
                <Tooltip title="Accept">
                  <Button variant="tertiary" size="sm" iconOnly aria-label={`Accept change on ${subject}`} onClick={() => open([r.id], 'accept')}>
                    <CheckCircleOutline sx={{ fontSize: 18 }} color="success" />
                  </Button>
                </Tooltip>
                <Tooltip title="Revert">
                  <Button variant="tertiary" size="sm" iconOnly aria-label={`Revert change on ${subject}`} onClick={() => open([r.id], 'undo')}>
                    <HighlightOffOutlined sx={{ fontSize: 18 }} color="error" />
                  </Button>
                </Tooltip>
              </>
            ) : null}
            {r.status === 'revert-failed' ? (
              <Tooltip title="Retry Revert">
                <Button variant="tertiary" size="sm" iconOnly aria-label={`Retry revert on ${subject}`} onClick={() => retry(r)}>
                  <ReplayOutlined sx={{ fontSize: 18 }} />
                </Button>
              </Tooltip>
            ) : null}
            <Tooltip title="View Details">
              <Button variant="tertiary" size="sm" iconOnly aria-label={`View change on ${subject}`} onClick={() => open([r.id])}>
                <InfoOutlined sx={{ fontSize: 18 }} />
              </Button>
            </Tooltip>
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
          title={enabled ? 'No Inbound Changes' : 'Inbound Change Detection Is Off'}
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
            aria-label="Search inbound changes"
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
        initialDecision={startDecision}
      />
    </div>
  );
}
