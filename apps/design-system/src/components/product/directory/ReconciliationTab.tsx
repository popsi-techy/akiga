'use client';

import * as React from 'react';
import Sync from '@mui/icons-material/Sync';
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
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
  Menu,
} from '@ds/components';
import { RowLink } from './RowLink';
import { SyncTypeChip } from './SyncTypeChip';
import { AddResourceDrawer } from './AddResourceDrawer';
import { SyncChangesDrawer } from './SyncChangesDrawer';
import { CorrelationPanel } from './CorrelationPanel';
import { RunSyncDrawer } from './RunSyncDrawer';
import { Delta } from './SyncDelta';
import { SyncScheduleButton } from './ScheduledSyncControl';
import { commitCsvUpload } from '@/data/sync-preview';
import { formatDateTime } from '../sod/labels';
import {
  objectTypesFor,
  listObjectSyncRuns,
  objectTypeStats,
  reconciliationSummary,
  type ObjectChange,
  type ObjectSyncRun,
  type ObjectTypeDef,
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
  // "Add Manually" on a resource row: a form for one, or a CSV for many.
  const [adding, setAdding] = React.useState<ObjectTypeDef | null>(null);

  // Sync Now opens the run options — what to read, how much, and a preview before
  // anything is imported. A committed run joins the history, so re-read after it.
  const [syncOpen, setSyncOpen] = React.useState(false);
  const [, setVersion] = React.useState(0);
  const toast = useToast();

  /*
    Sync now always opens the run options — what to read, how much, and whether to preview
    before importing. The first sync is not a special case: every run is chosen here, and a
    committed run joins the history.
  */
  const [running, setRunning] = React.useState<{ step: number; labels: string[] } | null>(null);
  const runTimer = React.useRef<number>();
  React.useEffect(() => () => window.clearTimeout(runTimer.current), []);
  const syncNow = () => {
    if (running) return;
    setSyncOpen(true);
  };
  /*
    Upload CSV, as a prototype: the click stands in for picking a file. It processes resource
    by resource in the band, like Sync now, then records the upload in the history — the
    uploads alternate between a success that moves the totals and a failure that imports
    nothing, so both states can be shown.
  */
  /** What the file holds — chosen from the Upload CSV menu. */
  const uploadCsv = (kinds: ObjectTypeId[]) => {
    if (running) return;
    const types = objectTypesFor(applicationId).filter((t) => (kinds as string[]).includes(t.id));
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
          toast.success(
            `CSV processed: ${result.added} added, ${result.removed} removed across ${labels.length} ${labels.length === 1 ? 'resource' : 'resources'}.`,
          );
        } else {
          toast.error(`CSV upload failed. ${result.reason}.`);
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
    toast.info('Sync canceled. Nothing was imported.');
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
                          {running ? 'Syncing…' : 'Sync Now'}
                        </Button>
                      </div>
                    ) : (
                      // A dropdown button: first say what the file holds, then it uploads. The
                      // button carries the progress on its own — no step counter for a file.
                      <span className="ml-auto">
                        <Menu
                          ariaLabel="Upload CSV"
                          trigger={
                            <Button
                              size="xs"
                              loading={Boolean(running)}
                              startIcon={<UploadFile sx={{ fontSize: 16 }} />}
                              endIcon={running ? undefined : <KeyboardArrowDown sx={{ fontSize: 18 }} />}
                            >
                              {running ? 'Uploading…' : 'Upload CSV'}
                            </Button>
                          }
                          items={[
                            { label: 'Accounts', onClick: () => uploadCsv(['accounts']) },
                            { label: 'Entitlements', onClick: () => uploadCsv(['entitlements']) },
                            { label: 'Accounts and Entitlements', onClick: () => uploadCsv(['accounts', 'entitlements']) },
                          ]}
                        />
                      </span>
                    )
                  }
                />
                {/* A rejected run says why, under the reading it explains; the next good run clears it. */}
                {!running && runs[0]?.outcome === 'failed' && runs[0].reason && (
                  <InfoBanner
                    tone="danger"
                    title={canSync ? 'Sync Failed' : 'Upload Failed'}
                    description={runs[0].reason}
                    className="-mt-2"
                  />
                )}

                <ObjectTypeSections
                  stats={objectTypeStats(applicationId)}
                  runs={runs}
                  viaFile={!canSync}
                  onAdd={setAdding}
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

      <AddResourceDrawer
        open={adding !== null}
        type={adding}
        applicationName={applicationName}
        provisioning={canSync}
        onClose={() => setAdding(null)}
        onUploadCsv={(t) => uploadCsv([t.id])}
      />

      <SyncChangesDrawer
        open={changesOpen}
        run={inspecting?.run ?? null}
        kind={inspecting?.change.type ?? 'accounts'}
        delta={inspecting?.change.delta}
        applicationName={applicationName}
        applicationId={applicationId}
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
  onAdd,
}: {
  stats: ObjectTypeStat[];
  runs: ObjectSyncRun[];
  /** No connector: every run is a CSV upload, so the history names it as one. */
  viaFile?: boolean;
  /** "Add Manually" on a resource row. */
  onAdd: (type: ObjectTypeDef) => void;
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
    { id: 'objectType', label: 'Application Resource', options: stats.map((s) => ({ id: s.type.id, label: s.type.label })) },
    {
      id: 'trigger',
      label: 'Sync Type',
      options: [
        { id: 'manual', label: 'Manual' },
        { id: 'auto', label: 'Auto' },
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
      // "Resource": the tab above already says Application Resources.
      header: 'Resource',
      width: 160,
      value: (r) => r.type.label,
      render: (r) => <ObjectTypeLabel id={r.type.id} label={r.type.label} />,
    },
    // When before what: the modifications belong to that sync, so the time reads first.
    {
      id: 'last',
      header: 'Last Synced',
      sortable: true,
      width: 256,
      value: (r) => r.lastRun?.at ?? '',
      // When it last ran, and the way to every run of this type: "View All" opens Sync history
      // filtered to it. The date stays a value (not a link); the link follows it closely, so it
      // reads as that date's history rather than a stray control at the column's edge.
      render: (r) =>
        r.lastRun ? (
          <span className="inline-flex min-w-0 items-center gap-3">
            <span className="min-w-0 truncate text-text-secondary">{formatDateTime(r.lastRun.at)}</span>
            <RowLink onClick={() => showHistoryFor(r.type.id)} ariaLabel={`View all syncs of ${r.type.label}`}>
              View All
            </RowLink>
          </span>
        ) : (
          <span className="text-text-secondary">Never</span>
        ),
    },
    // How that last sync started. Without a connector every run is a CSV upload, so the column
    // would say the same thing on every row — it is left out.
    ...(viaFile
      ? []
      : ([
          {
            id: 'lastType',
            header: 'Sync Type',
            sortable: true,
            // Room for the label and the sort arrow together — at 116 the sorted header clipped.
            width: 132,
            value: (r) => r.lastRun?.trigger ?? '',
            render: (r) =>
              r.lastRun ? <SyncTypeChip trigger={r.lastRun.trigger} /> : <span className="text-text-tertiary">—</span>,
          },
        ] as Column<StatRow>[])),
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
      id: 'total',
      // What the last sync moved — the column follows Last Synced, so "in last sync" is implied.
      header: 'Modifications',
      sortable: true,
      width: 144,
      value: (r) => r.total,
      // Never synced reads as a dash, not "0 +0 −0" — that would say a sync ran and changed nothing.
      render: (r) =>
        !r.lastRun ? (
          <span className="text-text-tertiary" title="Never Synced">
            —
          </span>
        ) : (
        <Delta
          total={r.total}
          added={r.added}
          removed={r.removed}
          noun={r.type.noun}
          onClick={r.lastChange ? () => onInspect(r.lastRun!, r.lastChange!) : undefined}
        />
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 128,
      // The row's one action: add a resource of this type by hand (form or CSV).
      render: (r) => <RowLink onClick={() => onAdd(r.type)}>Add Manually</RowLink>,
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
      render: (r) => (viaFile ? <span className="text-text-secondary">CSV</span> : <SyncTypeChip trigger={r.trigger} />),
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
      header: 'Application Resource',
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
          variant="view"
          ariaLabel="Reconciliation views"
          value={view}
          onChange={(v) => {
            setView(v);
            setQuery('');
          }}
          options={[
            { value: 'statistics', label: 'Application Resources', count: stats.length },
            { value: 'history', label: viaFile ? 'Upload History' : 'Sync History', count: runs.length },
          ]}
        />
      </div>

      {/* The list-page toolbar: search capped at max-w-sm, Filter beside it. Statistics has
          one row per object type, so it gets search only — a filter would just repeat it. */}
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <div className="w-full max-w-sm">
          <Input
            aria-label={view === 'statistics' ? 'Search Application Resources' : `Search ${runNoun} history`}
            placeholder={
              view === 'statistics'
                ? 'Search application resources e.g. Accounts'
                : viaFile
                  ? 'Search uploads e.g. Account Upload'
                  : 'Search sync history e.g. Accounts fetch'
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
            emptyTitle="No Application Resources"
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
      label={viaFile ? 'Last Upload' : 'Last Sync'}
      ariaLabel={ariaLabel}
      time={lastSync ? { iso: lastSync.at, text: formatDateTime(lastSync.at) } : undefined}
      status={
        // Date, then how it started, then how it went — the order every last-sync reading uses.
        // Same status reading as the Overview: one stale resource makes the sync a partial failure.
        lastSync ? (
          <span className="inline-flex items-center gap-2">
            {viaFile ? null : <SyncTypeChip trigger={lastSync.trigger} />}
            {failedResources > 0 ? (
              <StatusChip intent="danger" label={`${failedResources} failed`} />
            ) : (
              <StatusChip
                intent={lastSync.outcome === 'success' ? 'success' : 'danger'}
                label={lastSync.outcome === 'success' ? 'Success' : 'Failed'}
              />
            )}
          </span>
        ) : failedResources > 0 ? (
          <StatusChip intent="danger" label={`${failedResources} failed`} />
        ) : undefined
      }
      emptyText={viaFile ? 'Never uploaded' : 'Never run'}
      action={action}
    />
  );
}

