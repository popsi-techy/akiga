'use client';

import * as React from 'react';
import Sync from '@mui/icons-material/Sync';
import UploadFile from '@mui/icons-material/UploadFileOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import GroupAddOutlined from '@mui/icons-material/GroupAddOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import {
  Avatar,
  Button,

  Card,
  DataTable,
  FilterButton,
  FilterDrawer,
  InfoBanner,
  Input,
  NavList,
  StatusChip,
  SegmentedControl,
  useToast,
  type Column,
  type FilterGroup,
  type FilterSelection,
  LastRunBar,
} from '@ds/components';
import { RowLink } from './RowLink';
import { SyncChangesDrawer } from './SyncChangesDrawer';
import { CorrelationPanel } from './CorrelationPanel';
import { RunSyncDrawer } from './RunSyncDrawer';
import { SyncScheduleButton } from './ScheduledSyncControl';
import { commitCsvUpload, commitSync, previewSync, resourceSyncable } from '@/data/sync-preview';
import { formatDateTime } from '../sod/labels';
import {
  objectTypesFor,
  listObjectSyncRuns,
  objectTypeStats,
  reconciliationSummary,
  type ObjectChange,
  type ObjectSyncRun,
  type ObjectTypeId,
  type ObjectTypeStat,
  type ReconciliationSummary,
} from '@/data/reconciliation';

/**
 * Reconciliation — what the connector last brought in, and every time it ran.
 *
 * Aligned with Microsoft Entra's provisioning model, for every application: resources
 * (accounts, entitlements, and whatever else the connector reconciles) are *rows*, never
 * cards or columns, so a connector that brings ten resources reads as well as one that
 * brings two. The band states the last sync; below it, Sync history (one run per row, one
 * event against one resource) and Application resources (one row per resource). Both tables fill
 * the remaining height and paginate.
 *
 * Without a connector the file is the run: the band offers Upload CSV, and the history is an
 * upload history whose source is the CSV.
 */
export type ReconciliationSection = 'reconciliation' | 'correlation';

export function ReconciliationTab({
  applicationId,
  applicationName,
  canSync = true,
  section: sectionProp,
  onSection,
}: {
  applicationId: string;
  applicationName: string;
  /**
   * Whether IGA can actually run a sync — false when the application has no
   * connector configured.
   *
   * The inventory is still worth showing without one: totals, last-sync state and the
   * history are all honest reads, and "nothing here, never synced" is the answer to what
   * this application holds. What is not honest is a Sync Now that has nothing to sync
   * over, which promises an action IGA cannot take and returns a toast saying it queued.
   */
  canSync?: boolean;
  /** Kept for callers; the resource summary links to its own history instead. */
  onViewAccounts?: () => void;
  onViewEntitlements?: () => void;
  /** Which rail item is open. The setup checklist drives this so its branches match the rail. */
  section?: ReconciliationSection;
  onSection?: (section: ReconciliationSection) => void;
}) {
  // A Configure-style rail: reconciliation (this inventory) and correlation.
  const [uncontrolled, setUncontrolled] = React.useState<ReconciliationSection>('reconciliation');
  const section = sectionProp ?? uncontrolled;
  const setSection = (next: ReconciliationSection) => {
    onSection?.(next);
    if (sectionProp === undefined) setUncontrolled(next);
  };
  const runs = listObjectSyncRuns(applicationId);
  const summary = reconciliationSummary(applicationId);
  const [inspecting, setInspecting] = React.useState<{ run: ObjectSyncRun; change: ObjectChange } | null>(null);
  const [changesOpen, setChangesOpen] = React.useState(false);

  // Sync Now opens the run options — what to read, how much, and a preview before
  // anything is imported. A committed run joins the history, so re-read after it.
  const [syncOpen, setSyncOpen] = React.useState(false);
  const [, setVersion] = React.useState(0);
  const toast = useToast();

  /*
    Sync now runs straight away and shows its progress in the band — resource by resource,
    with Cancel — so a click visibly does something and cannot be fired twice. A first sync
    is the exception: it goes through the preview, because that is when a wrong setup shows.
  */
  const [running, setRunning] = React.useState<{ step: number; labels: string[] } | null>(null);
  const runTimer = React.useRef<number>();
  React.useEffect(() => () => window.clearTimeout(runTimer.current), []);
  const syncNow = () => {
    if (running) return;
    if (!summary.lastSync) {
      setSyncOpen(true);
      return;
    }
    const types = objectTypesFor(applicationId).filter((t) => resourceSyncable(applicationId, t.id).ok);
    if (types.length === 0) {
      toast.error('Nothing to sync: no resource has a running fetch call.');
      return;
    }
    const labels = types.map((t) => t.label);
    const advance = (step: number) => {
      if (step >= labels.length) {
        const stats = objectTypeStats(applicationId);
        const preview = previewSync(
          applicationId,
          types.map((def) => ({ def, current: stats.find((st) => st.type.id === def.id)?.total ?? 0 })),
          { limit: null },
        );
        commitSync(applicationId, preview);
        const added = preview.resources.reduce((n, r) => n + r.added, 0);
        const removed = preview.resources.reduce((n, r) => n + r.removed, 0);
        setRunning(null);
        setVersion((v) => v + 1);
        toast.success(`Sync finished: ${added} added, ${removed} removed across ${labels.length} resources.`);
        return;
      }
      setRunning({ step, labels });
      runTimer.current = window.setTimeout(() => advance(step + 1), 700);
    };
    advance(0);
  };
  /*
    Upload CSV, as a prototype: the click stands in for picking a file. It processes resource
    by resource in the band, like Sync now, then records the upload in the history — the
    uploads alternate between a success that moves the totals and a failure that imports
    nothing, so both states can be shown.
  */
  const uploadCsv = () => {
    if (running) return;
    const types = objectTypesFor(applicationId).filter((t) => t.id === 'accounts' || t.id === 'entitlements');
    const labels = types.map((t) => t.label);
    const advance = (step: number) => {
      if (step >= labels.length) {
        const stats = objectTypeStats(applicationId);
        const result = commitCsvUpload(
          applicationId,
          types.map((def) => ({ def, current: stats.find((st) => st.type.id === def.id)?.total ?? 0 })),
        );
        setRunning(null);
        setVersion((v) => v + 1);
        if (result.outcome === 'success') {
          toast.success(`CSV processed: ${result.added} added, ${result.removed} removed across ${labels.length} resources.`);
        } else {
          toast.error(`CSV upload failed. ${result.reason}`);
        }
        return;
      }
      setRunning({ step, labels });
      runTimer.current = window.setTimeout(() => advance(step + 1), 700);
    };
    advance(0);
  };

  const cancelSync = () => {
    window.clearTimeout(runTimer.current);
    setRunning(null);
    toast.info('Sync cancelled. Nothing was imported.');
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="grid min-h-0 flex-1 grid-cols-[240px_minmax(0,1fr)] gap-5">
        <Card padding="2xs" className="h-full min-h-0 w-[240px]">
          <NavList
            ariaLabel="Reconciliation section"
            value={section}
            onChange={(id) => setSection(id as ReconciliationSection)}
            items={[
              { id: 'reconciliation', icon: <Sync sx={{ fontSize: 18 }} />, label: 'Reconciliation' },
              { id: 'correlation', icon: <LinkOutlined sx={{ fontSize: 18 }} />, label: 'Correlation' },
            ]}
          />
        </Card>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {section === 'correlation' ? (
            <div className="ds-scroll h-full overflow-y-auto pr-0.5">
              <CorrelationPanel applicationId={applicationId} applicationName={applicationName} />
            </div>
          ) : (
            // A fixed canvas: band, tabs, then one table that fills the rest and paginates —
            // the page itself does not scroll.
            <div className="flex h-full min-h-0 flex-col">
              <div className="flex min-h-0 flex-1 flex-col gap-5">
                <LastSyncBand
                  summary={summary}
                  failedResources={objectTypeStats(applicationId).filter((st) => st.lastRun?.outcome === 'failed').length}
                  viaFile={!canSync}
                  /*
                    Two ways to reconcile, and an application only ever has one of them. With a
                    connector the button asks it to run; without one there is nothing to ask, so
                    the file is the run.
                  */
                  action={
                    canSync ? (
                      <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
                        {running ? (
                          <>
                            <span className="text-body-sm text-text-secondary">
                              Syncing <span className="text-body-sm-medium text-text-primary">{running.labels[running.step]}</span>{' '}
                              · {running.step + 1} of {running.labels.length}
                            </span>
                            <Button variant="tertiary" size="xs" onClick={cancelSync}>
                              Cancel
                            </Button>
                          </>
                        ) : (
                          <SyncScheduleButton applicationId={applicationId} />
                        )}
                        <Button
                          size="xs"
                          onClick={syncNow}
                          loading={Boolean(running)}
                          startIcon={<Sync sx={{ fontSize: 16 }} />}
                        >
                          {running ? 'Syncing…' : 'Sync now'}
                        </Button>
                      </div>
                    ) : (
                      // The button carries the progress on its own — no step counter for a file.
                      <Button
                        size="xs"
                        className="ml-auto"
                        onClick={uploadCsv}
                        loading={Boolean(running)}
                        startIcon={<UploadFile sx={{ fontSize: 16 }} />}
                      >
                        {running ? 'Uploading…' : 'Upload CSV'}
                      </Button>
                    )
                  }
                />
                {/* A rejected run says why, under the reading it explains; the next good run clears it. */}
                {!running && runs[0]?.outcome === 'failed' && runs[0].reason && (
                  <InfoBanner
                    tone="danger"
                    title={canSync ? 'Sync failed' : 'Upload failed'}
                    description={runs[0].reason}
                    className="-mt-2"
                  />
                )}

                <ObjectTypeSections
                  stats={objectTypeStats(applicationId)}
                  runs={runs}
                  viaFile={!canSync}
                  onInspect={(run, change) => {
                    setInspecting({ run, change });
                    setChangesOpen(true);
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <RunSyncDrawer
        open={syncOpen}
        applicationId={applicationId}
        applicationName={applicationName}
        firstSync={!summary.lastSync}
        onClose={() => setSyncOpen(false)}
        onCommitted={() => setVersion((v) => v + 1)}
      />

      <SyncChangesDrawer
        open={changesOpen}
        run={inspecting?.run ?? null}
        kind={inspecting?.change.type ?? 'accounts'}
        delta={inspecting?.change.delta}
        applicationName={applicationName}
        onClose={() => setChangesOpen(false)}
      />
    </div>
  );
}

/**
 * One leading mark per object type. The table mixes types, so an icon is allowed here (it
 * tells the rows apart) — drawn by the DS `Avatar`'s `icon` slot, which exists for a tile that
 * stands for a kind of thing. Outlined, matching the outlined glyphs the change drawer uses
 * for the same types.
 */
const OBJECT_TYPE_ICON: Record<ObjectTypeId, React.ReactNode> = {
  applications: <AppsOutlined />,
  accounts: <PeopleOutlined />,
  entitlements: <ShieldOutlined />,
  groups: <GroupsOutlined />,
  memberships: <GroupAddOutlined />,
  licenses: <WorkspacePremiumOutlined />,
};

function ObjectTypeLabel({ id, label }: { id: ObjectTypeId; label: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Avatar name={label} icon={OBJECT_TYPE_ICON[id]} size="s" kind="entity" />
      <span className="min-w-0 truncate text-body-sm-medium text-text-primary">{label}</span>
    </span>
  );
}

/**
 * Reconciliation as Microsoft Entra reports provisioning: object types are rows, never cards
 * or columns, so a connector that brings ten types reads as well as one that brings two.
 *
 * **Application resources** (Entra's "statistics to date") is one row per type: what is in scope now, what its latest run
 * moved (the same total +added −removed chip as everywhere in this tab), and when that type
 * last synced — per type, because each run is one event against one type. **Sync history**
 * keeps a fixed set of columns whatever the type count: the run's event, the one type it
 * touched, and its change chip. A filter narrows it to one type.
 */
function ObjectTypeSections({
  stats,
  runs,
  viaFile = false,
  onInspect,
}: {
  stats: ObjectTypeStat[];
  runs: ObjectSyncRun[];
  /** No connector: every run is a CSV upload, so the history names it as one. */
  viaFile?: boolean;
  onInspect: (run: ObjectSyncRun, change: ObjectChange) => void;
}) {
  // What a run is called. A connector run is its event ("Group Fetch"); an upload has no
  // event, only the resource the file set ("Account Upload").
  const eventLabel = (r: ObjectSyncRun) => {
    if (!viaFile) return r.event;
    const n = stats.find((s) => s.type.id === r.changes[0]?.type)?.type.noun ?? 'resource';
    return `${n.charAt(0).toUpperCase()}${n.slice(1)} Upload`;
  };
  const runNoun = viaFile ? 'upload' : 'sync';
  const [view, setView] = React.useState<'statistics' | 'history'>('statistics');
  // The standard list toolbar (search + Filter drawer) above each table, as on every list
  // page. One query box, cleared when the tab changes so it never filters a table out of view.
  const [query, setQuery] = React.useState('');
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [filterSelection, setFilterSelection] = React.useState<FilterSelection>({});
  const activeFilters = Object.values(filterSelection).reduce((n, ids) => n + ids.length, 0);
  const q = query.trim().toLowerCase();
  const typeFilter = filterSelection.objectType ?? [];
  /** Switch to Sync history with only this object type applied as a filter. */
  const showHistoryFor = (id: ObjectTypeId) => {
    setFilterSelection({ objectType: [id] });
    setQuery('');
    setView('history');
  };
  const filterGroups: FilterGroup[] = [
    { id: 'objectType', label: 'Application resource', options: stats.map((s) => ({ id: s.type.id, label: s.type.label })) },
    {
      id: 'trigger',
      label: 'Sync type',
      options: [
        { id: 'manual', label: 'Manual' },
        { id: 'auto', label: 'Automatic' },
      ],
    },
    {
      id: 'outcome',
      label: 'Status',
      options: [
        { id: 'success', label: 'Success' },
        { id: 'failed', label: 'Failed' },
      ],
    },
  ];

  type StatRow = ObjectTypeStat & { id: string };
  const statRows: StatRow[] = stats
    .map((s) => ({ ...s, id: s.type.id }))
    .filter((s) => !q || s.type.label.toLowerCase().includes(q));
  const statColumns: Column<StatRow>[] = [
    {
      id: 'type',
      header: 'Application resource',
      width: 220,
      value: (r) => r.type.label,
      render: (r) => <ObjectTypeLabel id={r.type.id} label={r.type.label} />,
    },
    // When before what: the modifications belong to that sync, so the time reads first.
    {
      id: 'last',
      header: 'Last Synced',
      sortable: true,
      width: 200,
      value: (r) => r.lastRun?.at ?? '',
      render: (r) => (
        <span className="text-text-secondary">{r.lastRun ? formatDateTime(r.lastRun.at) : 'Never'}</span>
      ),
    },
    {
      id: 'total',
      header: 'Modifications in Last Sync',
      sortable: true,
      width: 240,
      value: (r) => r.total,
      render: (r) => (
        <Delta
          total={r.total}
          added={r.added}
          removed={r.removed}
          noun={r.type.noun}
          onClick={r.lastRun && r.lastChange ? () => onInspect(r.lastRun!, r.lastChange!) : undefined}
        />
      ),
    },
    {
      // The outcome of that last sync — the one column here where a value means someone
      // may have to act, so it is the only one chipped (as in Sync history).
      id: 'outcome',
      header: 'Status',
      sortable: true,
      width: 120,
      value: (r) => r.lastRun?.outcome ?? '',
      render: (r) =>
        !r.lastRun ? (
          <span className="text-text-secondary">—</span>
        ) : r.lastRun.outcome === 'success' ? (
          <StatusChip intent="success" label="Success" />
        ) : (
          <StatusChip intent="danger" label="Failed" />
        ),
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 170,
      // Every type gets it: "View all last syncs" opens Sync history filtered to this type, so the
      // reader goes from a type's summary straight to every run that produced it.
      render: (r) => <RowLink onClick={() => showHistoryFor(r.type.id)}>View all last syncs</RowLink>,
    },
  ];

  const label = (id: ObjectTypeId) => stats.find((s) => s.type.id === id)?.type.label ?? id;
  const filtered = runs
    .filter((r) => typeFilter.length === 0 || r.changes.some((c) => typeFilter.includes(c.type)))
    .filter((r) => !filterSelection.trigger?.length || filterSelection.trigger.includes(r.trigger))
    .filter((r) => !filterSelection.outcome?.length || filterSelection.outcome.includes(r.outcome))
    .filter(
      (r) =>
        !q ||
        eventLabel(r).toLowerCase().includes(q) ||
        r.changes.some((c) => label(c.type).toLowerCase().includes(q)),
    );
  // Every event fetches one object type, so each run has one line. The cell still maps over
  // the run's changes so the shape holds if a multi-type event is ever added.
  const lines = (r: ObjectSyncRun) =>
    typeFilter.length === 0 ? r.changes : r.changes.filter((c) => typeFilter.includes(c.type));
  const noun = (id: ObjectTypeId) => stats.find((s) => s.type.id === id)?.type.noun;
  const historyColumns: Column<ObjectSyncRun>[] = [
    {
      id: 'at',
      header: viaFile ? 'Upload Time' : 'Sync Time',
      sortable: true,
      width: 190,
      value: (r) => r.at,
      render: (r) => <span className="text-text-secondary">{formatDateTime(r.at)}</span>,
    },
    {
      id: 'trigger',
      // Connector: how the run started. File: there is no schedule — every row is a CSV.
      header: viaFile ? 'Source' : 'Sync Type',
      sortable: true,
      width: 110,
      value: (r) => (viaFile ? 'csv' : r.trigger),
      render: (r) => (
        <span className="text-text-secondary">
          {viaFile ? 'CSV' : r.trigger === 'manual' ? 'Manual' : 'Automatic'}
        </span>
      ),
    },
    {
      id: 'event',
      header: 'Event Type',
      sortable: true,
      width: 180,
      value: (r) => eventLabel(r),
      render: (r) => <span className="text-text-secondary">{eventLabel(r)}</span>,
    },
    {
      id: 'objectType',
      header: 'Application resource',
      sortable: true,
      width: 180,
      wrap: true,
      value: (r) => lines(r).map((c) => label(c.type)).join(', '),
      render: (r) => (
        <div className="flex flex-col gap-2">
          {lines(r).map((c) => (
            // Same 22px line height as the chip beside it, so each type sits level with its chip.
            <span key={c.type} className="flex h-[22px] items-center text-text-secondary">
              {label(c.type)}
            </span>
          ))}
        </div>
      ),
    },
    {
      id: 'changes',
      header: 'Modifications',
      wrap: true,
      width: 150,
      render: (r) => (
        <div className="flex flex-col items-start gap-2">
          {lines(r).map((c) => (
            <Delta
              key={c.type}
              total={c.delta.total}
              added={c.delta.added}
              removed={c.delta.removed}
              noun={noun(c.type)}
              onClick={() => onInspect(r, c)}
            />
          ))}
        </div>
      ),
    },
    {
      id: 'outcome',
      header: 'Status',
      sortable: true,
      width: 110,
      value: (r) => r.outcome,
      render: (r) =>
        r.outcome === 'success' ? (
          <StatusChip intent="success" label="Success" />
        ) : (
          <StatusChip intent="danger" label="Failed" />
        ),
    },
  ];

  // Two views of one inventory, one at a time: the tables are read separately and the
  // history grows without bound, so stacking them made the page scroll past the summary to
  // reach it. In tabs each table fills the remaining height and paginates in place.
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* Switching between two views of one panel is a SegmentedControl, not Tabs: tabs belong
          to page-level sections whose underline joins a header rule, and floating mid-panel
          their line connected to nothing. */}
      <div className="mb-1 shrink-0">
        <SegmentedControl
          size="lg"
          fullWidth
          segments="start"
          ariaLabel="Reconciliation views"
          value={view}
          onChange={(v) => {
            setView(v);
            setQuery('');
          }}
          options={[
            { value: 'statistics', label: 'Application resources', count: stats.length },
            { value: 'history', label: viaFile ? 'Upload history' : 'Sync history', count: runs.length },
          ]}
        />
      </div>

      {/* The list-page toolbar: search capped at max-w-sm, Filter beside it. Statistics has
          one row per object type, so it gets search only — a filter would just repeat it. */}
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <div className="w-full max-w-sm">
          <Input
            aria-label={view === 'statistics' ? 'Search application resources' : `Search ${runNoun} history`}
            placeholder={
              view === 'statistics'
                ? 'Search application resources e.g. Accounts'
                : viaFile
                  ? 'Search uploads e.g. Account Upload'
                  : 'Search events e.g. Account Fetch'
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        {view === 'history' ? (
          <FilterButton count={activeFilters} onClick={() => setFilterOpen(true)} />
        ) : null}
      </div>

      <div className="min-h-0 flex-1">
        {view === 'statistics' ? (
          <DataTable<StatRow>
            key="statistics"
            fillHeight
            layout="fixed"
            columns={statColumns}
            rows={statRows}
            emptyTitle="No application resources"
            emptyMessage="This connector does not reconcile any application resources yet."
          />
        ) : (
          <DataTable<ObjectSyncRun>
            key="history"
            fillHeight
            layout="fixed"
            columns={historyColumns}
            rows={filtered}
            // Two different empties: never run at all, or nothing matching the search/filter.
            emptyTitle={runs.length === 0 ? `No ${runNoun}s yet` : `No matching ${runNoun}s`}
            emptyMessage={
              runs.length === 0
                ? viaFile
                  ? 'This application has not been reconciled. Upload a CSV to set its resources.'
                  : 'This application has not been reconciled. Run a sync to pull in its resources.'
                : 'Nothing matches this search or filter. Clear them to see the full history.'
            }
          />
        )}
      </div>

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        groups={filterGroups}
        value={filterSelection}
        onApply={setFilterSelection}
        subtitle="Narrow the list by the criteria below."
      />
    </div>
  );
}

/**
 * Last sync — the state of the connection, and the one control that changes it.
 *
 * One full-width band rather than two objects sharing a row. The reading and the button
 * that produces it were separate bordered shapes floating at opposite ends of an invisible
 * container: on a wide screen they drifted so far apart that "Success · Aug 9" and
 * "Sync Now" read as unrelated furniture, and the band above a pair of cards had no edge of
 * its own to sit on.
 *
 * **One line, three weights.** The fix for "nothing leads" is not a second line — stacked,
 * the label got an overline and the band grew to 65px to say what fits in 45. It is weight:
 * the clock and "Last sync" are scaffolding and stay in caption grey, the timestamp is the
 * reading and takes primary ink at 600, and the chip trails as the qualifier. The line reads
 * as one sentence instead of three tags.
 *
 * **When before whether.** The outcome used to come before the moment it belonged to. A
 * sync that succeeded eight months ago is not good news, and reading the chip first is how
 * that goes unnoticed — "Success" qualifies "Aug 9", not the other way round.
 */
function LastSyncBand({
  summary,
  action,
  viaFile = false,
  failedResources = 0,
}: {
  /** Resources whose latest sync failed — a run can succeed while another resource is stale. */
  failedResources?: number;
  summary: ReconciliationSummary;
  /** Sync Now, or Upload CSV when there is no connector. */
  action?: React.ReactNode;
  /**
   * The inventory comes from a file, not a connector run. The label and the
   * empty reading have to say that — "Last sync · Never run" next to Upload
   * CSV is a job this application cannot do.
   */
  viaFile?: boolean;
}) {
  const lastSync = summary.lastSync;
  const noun = viaFile ? 'upload' : 'sync';
  const ariaLabel = lastSync
    ? `Last ${noun} ${lastSync.outcome === 'success' ? 'succeeded' : 'failed'} on ${formatDateTime(lastSync.at)}`
    : viaFile
      ? 'No data file has been uploaded yet'
      : 'No sync has run yet';

  return (
    <LastRunBar
      label={viaFile ? 'Last upload' : 'Last sync'}
      ariaLabel={ariaLabel}
      time={lastSync ? { iso: lastSync.at, text: formatDateTime(lastSync.at) } : undefined}
      status={
        // Same reading as the Overview: one stale resource makes the sync a partial failure.
        failedResources > 0 ? (
          <StatusChip intent="danger" label={`${failedResources} failed`} />
        ) : lastSync ? (
          <StatusChip
            intent={lastSync.outcome === 'success' ? 'success' : 'danger'}
            label={lastSync.outcome === 'success' ? 'Success' : 'Failed'}
          />
        ) : undefined
      }
      emptyText={viaFile ? 'Never uploaded' : 'Never run'}
      action={action}
    />
  );
}

/**
 * A count and what moved it, as one chip.
 *
 * Chipped rather than loose text because the total and its two signed parts are
 * a single reading — one cell, one mark — and the neutral fill keeps them from
 * being mistaken for the status column beside them. The signs carry the meaning,
 * so they carry the colour; the total stays neutral. A quiet run still shows
 * +0 −0, so every chip is the same three-part reading.
 *
 * Geometry matches `StatusChip` (rounded-pill, px-2 py-0.5, caption-medium), so
 * a row of chips sits on one baseline whichever column it is in.
 *
 * Given `onClick` it becomes a button to the names behind the numbers. The
 * chrome is identical either way — a chip that changed shape when it happened
 * to be actionable would make the two columns look like different data — so the
 * affordance is carried by the hover, the pointer, and the accessible name.
 */
export function Delta({
  total,
  added,
  removed,
  onClick,
  noun,
}: {
  total?: number;
  added: number;
  removed: number;
  onClick?: () => void;
  noun?: string;
}) {
  const chrome =
    'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill border border-border bg-subtle px-2 py-0.5 text-caption-medium';
  const body = (
    <>
      {total !== undefined && <span className="text-text-primary">{total}</span>}
      <span className="text-success">+{added}</span>
      <span className="text-danger">−{removed}</span>
    </>
  );

  if (!onClick) return <span className={chrome}>{body}</span>;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${added} ${noun ?? 'item'}${added === 1 ? '' : 's'} added, ${removed} removed. Show which ones.`}
      className={`${chrome} transition-colors hover:border-border-strong hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle`}
    >
      {body}
    </button>
  );
}
