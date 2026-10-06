'use client';

import * as React from 'react';
import Sync from '@mui/icons-material/Sync';
import People from '@mui/icons-material/People';
import Shield from '@mui/icons-material/Shield';
import WatchLaterOutlined from '@mui/icons-material/WatchLaterOutlined';
import UploadFile from '@mui/icons-material/UploadFileOutlined';
import Widgets from '@mui/icons-material/Widgets';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import GroupAddOutlined from '@mui/icons-material/GroupAddOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import CircularProgress from '@mui/material/CircularProgress';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import {
  Avatar,
  Button,
  Card,
  DataTable,
  FilterButton,
  FilterDrawer,
  Input,
  NavList,
  StatusChip,
  Tabs,
  useToast,
  type Column,
  type FilterGroup,
  type FilterSelection,
} from '@ds/components';
import { InfoRow, InfoRowGroup } from './DetailShell';
import { infoIcon } from './infoIcons';
import { RowLink, RowValue } from './RowLink';
import { SyncChangesDrawer, type SyncChangeKind } from './SyncChangesDrawer';
import { CorrelationPanel } from './CorrelationPanel';
import { formatDateTime } from '../sod/labels';
import {
  listObjectSyncRuns,
  listSyncRuns,
  objectTypeStats,
  reconciliationSummary,
  usesObjectTypeModel,
  type ObjectChange,
  type ObjectSyncRun,
  type ObjectTypeId,
  type ObjectTypeStat,
  type ReconciliationSummary,
  type SyncRun,
} from '@/data/reconciliation';

/**
 * Reconciliation — what the connector last brought in, and every time it ran.
 *
 * Cards state the inventory position (how many, what moved); last-sync status sits
 * inline on the Sync Now row. The history below explains how that position was reached.
 * Only the outcome is chipped: it
 * is the one column where a value means someone has to act. Trigger and event
 * are facts about a run, not states of one, so they stay as text — chipping them
 * would put four pills on every row and bury the failure.
 *
 * The full account and entitlement lists open from the cards below, which are the only
 * place that counts them.
 * The cards here are the last-sync reading of those collections, not the lists.
 *
 * An IAM or a vault reconciles a third thing. `summary.applications` is present
 * exactly when it applies, so the card, the history column and the drawer all
 * appear or stay away together.
 */
export function ReconciliationTab({
  applicationId,
  applicationName,
  canSync = true,
  onViewAccounts,
  onViewEntitlements,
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
  /**
   * Open the full account and entitlement lists.
   *
   * They used to be two more tabs on the strip, which put the inventory in three places:
   * the count on a tab, the totals on these cards, and the rows a click further on. The
   * tab strip is for the parts of an application you set up; what reconciliation *pulled
   * in* belongs to reconciliation, so the way to the rows is from the card that already
   * counts them.
   */
  onViewAccounts?: () => void;
  onViewEntitlements?: () => void;
}) {
  const toast = useToast();
  // A Configure-style rail: reconciliation (this inventory) and correlation (not built yet).
  const [section, setSection] = React.useState<'reconciliation' | 'correlation'>('reconciliation');
  // Entra-aligned object-type model — demo on Microsoft Entra ID only (see reconciliation.ts).
  const objectModel = usesObjectTypeModel(applicationId);
  const objectRuns = objectModel ? listObjectSyncRuns(applicationId) : [];
  const [objectInspecting, setObjectInspecting] = React.useState<{ run: ObjectSyncRun; change: ObjectChange } | null>(
    null,
  );
  const baseSummary = reconciliationSummary(applicationId);
  // The band reports the newest run of whichever model this application uses.
  const summary: ReconciliationSummary = objectModel
    ? { ...baseSummary, lastSync: objectRuns[0] ? { outcome: objectRuns[0].outcome, at: objectRuns[0].at } : null }
    : baseSummary;
  const runs = listSyncRuns(applicationId);
  const apps = summary.applications;

  const [inspecting, setInspecting] = React.useState<{ run: SyncRun; kind: SyncChangeKind } | null>(null);
  const [changesOpen, setChangesOpen] = React.useState(false);
  const inspect = (run: SyncRun, kind: SyncChangeKind) => {
    setInspecting({ run, kind });
    setChangesOpen(true);
  };

  const [syncing, setSyncing] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout>>();
  React.useEffect(() => () => clearTimeout(timer.current), []);
  const syncNow = () => {
    if (syncing) return;
    setSyncing(true);
    timer.current = setTimeout(() => {
      setSyncing(false);
      toast.success('Sync queued. The connector will report back when it finishes.');
    }, 1600);
  };

  const columns: Column<SyncRun>[] = [
    {
      id: 'at',
      header: canSync ? 'Sync Time' : 'Upload time',
      sortable: true,
      width: 200,
      value: (r) => r.at,
      render: (r) => <span className="text-text-secondary">{formatDateTime(r.at)}</span>,
    },
    {
      id: 'trigger',
      // Connector: how the run started. File: there is no schedule — every row is a CSV.
      header: canSync ? 'Sync Type' : 'Source',
      sortable: true,
      width: 110,
      value: (r) => (canSync ? r.trigger : 'csv'),
      render: (r) => (
        <span className="text-text-secondary">
          {canSync ? (r.trigger === 'manual' ? 'Manual' : 'Automatic') : 'CSV'}
        </span>
      ),
    },
    ...(canSync
      ? [
          {
            id: 'event',
            header: 'Event Type',
            sortable: true,
            width: 170,
            value: (r: SyncRun) => r.event,
            render: (r: SyncRun) => <span className="text-text-secondary">{r.event}</span>,
          } satisfies Column<SyncRun>,
        ]
      : []),
    {
      id: 'accounts',
      header: 'Accounts',
      sortable: true,
      width: 150,
      value: (r) => r.accounts.total,
      render: (r) => (
        <Delta
          total={r.accounts.total}
          added={r.accounts.added}
          removed={r.accounts.removed}
          noun="account"
          onClick={() => inspect(r, 'accounts')}
        />
      ),
    },
    {
      id: 'entitlements',
      header: 'Entitlements',
      sortable: true,
      width: 150,
      value: (r) => r.entitlements.total,
      render: (r) => (
        <Delta
          total={r.entitlements.total}
          added={r.entitlements.added}
          removed={r.entitlements.removed}
          noun="entitlement"
          onClick={() => inspect(r, 'entitlements')}
        />
      ),
    },
    ...(apps
      ? [
          {
            id: 'applications',
            header: 'Applications',
            sortable: true,
            width: 150,
            value: (r: SyncRun) => r.applications?.total ?? 0,
            render: (r: SyncRun) =>
              r.applications ? (
                <Delta
                  total={r.applications.total}
                  added={r.applications.added}
                  removed={r.applications.removed}
                  noun="application"
                  onClick={() => inspect(r, 'applications')}
                />
              ) : null,
          } satisfies Column<SyncRun>,
        ]
      : []),
    {
      id: 'outcome',
      header: 'Status',
      sortable: true,
      width: 120,
      value: (r) => r.outcome,
      render: (r) =>
        r.outcome === 'success' ? (
          <StatusChip intent="success" label="Success" />
        ) : (
          <StatusChip intent="danger" label="Failed" />
        ),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
    <div className="grid min-h-0 flex-1 grid-cols-[240px_minmax(0,1fr)] gap-5">
      <Card padding="2xs" className="h-full min-h-0 w-[240px]">
        <NavList
          ariaLabel="Reconciliation section"
          value={section}
          onChange={(id) => setSection(id as 'reconciliation' | 'correlation')}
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
          // The object-type model is a fixed canvas: band, tabs, then one table that fills the
          // rest and paginates — the page itself does not scroll. The card view still scrolls.
          <div className={objectModel ? 'flex h-full min-h-0 flex-col' : 'ds-scroll h-full overflow-y-auto pr-0.5'}>
            <div className={objectModel ? 'flex min-h-0 flex-1 flex-col gap-5' : 'space-y-5'}>
              <LastSyncBand
          summary={summary}
          viaFile={!canSync}
          /*
            Two ways to reconcile, and an application only ever has one of them. With a
            connector the button asks it to run; without one there is nothing to ask, so
            the file is the run. The slot was empty in that case, which left the tab
            reporting "Never run" beside no way to change it.
          */
          action={
            canSync ? (
              <Button
                variant="secondary"
                onClick={syncNow}
                startIcon={
                  syncing ? (
                    <CircularProgress size={16} color="inherit" thickness={5} />
                  ) : (
                    <Sync sx={{ fontSize: 18 }} />
                  )
                }
              >
                {syncing ? 'Syncing…' : 'Sync Now'}
              </Button>
            ) : (
              <CsvSyncActions />
            )
          }
        />

        {objectModel ? (
          <ObjectTypeSections
            stats={objectTypeStats(applicationId)}
            runs={objectRuns}
            onInspect={(run, change) => {
              setObjectInspecting({ run, change });
              setChangesOpen(true);
            }}
          />
        ) : (
        <>
        <div className={`grid gap-5 md:grid-cols-2 ${apps ? 'xl:grid-cols-3' : ''}`}>
          {apps && (
            <Card title="Applications" icon={<Widgets />} padding="none">
              <InfoRowGroup>
                <InfoRow
                  icon={infoIcon.application}
                  label="Applications Discovered"
                  value={String(apps.total)}
                />
                <InfoRow
                  icon={infoIcon.sync}
                  label={canSync ? 'Modifications in last sync' : 'Modifications in last upload'}
                  value={
                    <Delta
                      added={apps.added}
                      removed={apps.removed}
                      noun="application"
                      onClick={runs[0]?.applications ? () => inspect(runs[0], 'applications') : undefined}
                    />
                  }
                />
              </InfoRowGroup>
            </Card>
          )}

          <Card title="Accounts" icon={<People />} padding="none">
            <InfoRowGroup>
              <InfoRow
                icon={infoIcon.account}
                label="Total Accounts"
                valueWrap
                value={
                  <RowValue>
                    <span>{summary.accounts.total}</span>
                    {onViewAccounts && <RowLink onClick={onViewAccounts}>View all</RowLink>}
                  </RowValue>
                }
              />
              <InfoRow
                icon={infoIcon.sync}
                label={canSync ? 'Modifications in last sync' : 'Modifications in last upload'}
                valueWrap
                value={
                  <RowValue>
                    {/* The chip stops being the control. Two ways into one drawer from one
                        row — a chip that happens to be clickable and a link that says so —
                        is one affordance too many, and the chip was the one nobody found. */}
                    <Delta
                      added={summary.accounts.added}
                      removed={summary.accounts.removed}
                      noun="account"
                    />
                    {runs[0] && (
                      <RowLink onClick={() => inspect(runs[0], 'accounts')}>
                        View modifications
                      </RowLink>
                    )}
                  </RowValue>
                }
              />
            </InfoRowGroup>
          </Card>

          <Card title="Entitlements" icon={<Shield />} padding="none">
            <InfoRowGroup>
              <InfoRow
                icon={infoIcon.entitlement}
                label="Total Entitlements"
                valueWrap
                value={
                  <RowValue>
                    <span>{summary.entitlements.total}</span>
                    {onViewEntitlements && (
                      <RowLink onClick={onViewEntitlements}>View all</RowLink>
                    )}
                  </RowValue>
                }
              />
              <InfoRow
                icon={infoIcon.sync}
                label={canSync ? 'Modifications in last sync' : 'Modifications in last upload'}
                valueWrap
                value={
                  <RowValue>
                    <Delta
                      added={summary.entitlements.added}
                      removed={summary.entitlements.removed}
                      noun="entitlement"
                    />
                    {runs[0] && (
                      <RowLink onClick={() => inspect(runs[0], 'entitlements')}>
                        View modifications
                      </RowLink>
                    )}
                  </RowValue>
                }
              />
            </InfoRowGroup>
          </Card>
        </div>

        <div>
          <h3 className="mb-3 text-h5 text-text-primary">
            {canSync ? 'Sync history' : 'Upload history'}
          </h3>
          <DataTable<SyncRun>
            layout="fixed"
            columns={columns}
            rows={runs}
            emptyTitle={canSync ? 'No syncs yet' : 'No uploads yet'}
            /* The empty state has to name the action this application actually has. With
               no connector "Run a sync" is advice for a button that is not on the page. */
            emptyMessage={
              canSync
                ? 'This application has not been reconciled. Run a sync to pull in its accounts and entitlements.'
                : 'This application has not been reconciled. Upload a CSV to set its accounts and entitlements.'
            }
          />
            </div>
        </>
        )}
          </div>
        </div>
        )}
      </div>
    </div>

      <SyncChangesDrawer
        open={changesOpen}
        run={objectModel ? objectInspecting?.run ?? null : inspecting?.run ?? null}
        kind={objectModel ? objectInspecting?.change.type ?? 'accounts' : inspecting?.kind ?? 'accounts'}
        delta={objectModel ? objectInspecting?.change.delta : undefined}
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
 * **Resource summary** (Entra's "statistics to date") is one row per type: what is in scope now, what its latest run
 * moved (the same total +added −removed chip as everywhere in this tab), and when that type
 * last synced — per type, because each run is one event against one type. **Sync history**
 * keeps a fixed set of columns whatever the type count: the run's event, the one type it
 * touched, and its change chip. A filter narrows it to one type.
 */
function ObjectTypeSections({
  stats,
  runs,
  onInspect,
}: {
  stats: ObjectTypeStat[];
  runs: ObjectSyncRun[];
  onInspect: (run: ObjectSyncRun, change: ObjectChange) => void;
}) {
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
    { id: 'objectType', label: 'Resource', options: stats.map((s) => ({ id: s.type.id, label: s.type.label })) },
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
      header: 'Resource',
      width: 220,
      value: (r) => r.type.label,
      render: (r) => <ObjectTypeLabel id={r.type.id} label={r.type.label} />,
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
      id: 'actions',
      header: '',
      align: 'right',
      width: 100,
      // Every type gets it: "View all" opens Sync history filtered to this type, so the
      // reader goes from a type's summary straight to every run that produced it.
      render: (r) => <RowLink onClick={() => showHistoryFor(r.type.id)}>View all</RowLink>,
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
        r.event.toLowerCase().includes(q) ||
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
      header: 'Sync Time',
      sortable: true,
      width: 190,
      value: (r) => r.at,
      render: (r) => <span className="text-text-secondary">{formatDateTime(r.at)}</span>,
    },
    {
      id: 'trigger',
      header: 'Sync Type',
      sortable: true,
      width: 110,
      value: (r) => r.trigger,
      render: (r) => <span className="text-text-secondary">{r.trigger === 'manual' ? 'Manual' : 'Automatic'}</span>,
    },
    {
      id: 'event',
      header: 'Event Type',
      sortable: true,
      width: 180,
      value: (r) => r.event,
      render: (r) => <span className="text-text-secondary">{r.event}</span>,
    },
    {
      id: 'objectType',
      header: 'Resource',
      sortable: true,
      width: 140,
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
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="shrink-0">
        <Tabs
          aria-label="Reconciliation views"
          value={view}
          onChange={(v) => {
            setView(v as 'statistics' | 'history');
            setQuery('');
          }}
          items={[
            { value: 'statistics', label: 'Resource summary', count: stats.length },
            { value: 'history', label: 'Sync history', count: runs.length },
          ]}
        />
      </div>

      {/* The list-page toolbar: search capped at max-w-sm, Filter beside it. Statistics has
          one row per object type, so it gets search only — a filter would just repeat it. */}
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <div className="w-full max-w-sm">
          <Input
            aria-label={view === 'statistics' ? 'Search resources' : 'Search sync history'}
            placeholder={
              view === 'statistics' ? 'Search resources e.g. Memberships' : 'Search events e.g. Group Fetch'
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
            emptyTitle="No resources"
            emptyMessage="This connector does not reconcile any resources yet."
          />
        ) : (
          <DataTable<ObjectSyncRun>
            key="history"
            fillHeight
            layout="fixed"
            columns={historyColumns}
            rows={filtered}
            emptyTitle="No matching syncs"
            emptyMessage="No run matches this search or filter. Clear them to see the full history."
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
 * Reconciliation without a connector.
 *
 * With provisioning off there is nothing to sync over, so the inventory is whatever the
 * last file said it was: the upload is the run. A CSV is matched against what IGA already
 * holds, so a row that has gone from the file is an account that has gone from the
 * application — removal is expressed by absence, which is why this is an upload rather
 * than an "add accounts" import.
 */
function CsvSyncActions() {
  const toast = useToast();
  const inputRef = React.useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          toast.success(`${file.name} queued. Accounts missing from it will be removed.`);
        }}
      />
      <Button
        variant="primary"
        onClick={() => inputRef.current?.click()}
        startIcon={<UploadFile sx={{ fontSize: 18 }} />}
      >
        Upload CSV
      </Button>
    </>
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
}: {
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
      ? 'No inventory file has been uploaded yet'
      : 'No sync has run yet';

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-xl border border-border bg-surface px-4 py-3">
      <div
        className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1"
        role="status"
        aria-label={ariaLabel}
      >
        <span className="flex shrink-0 items-center gap-2">
          <WatchLaterOutlined sx={{ fontSize: 18 }} className="text-icon" aria-hidden />
          <span className="text-caption-medium text-text-secondary">
            {viaFile ? 'Last upload' : 'Last sync'}
          </span>
        </span>

        {lastSync ? (
          <>
            <time
              dateTime={lastSync.at}
              className="text-body-sm-strong tabular-nums text-text-primary"
            >
              {formatDateTime(lastSync.at)}
            </time>
            <StatusChip
              intent={lastSync.outcome === 'success' ? 'success' : 'danger'}
              label={lastSync.outcome === 'success' ? 'Success' : 'Failed'}
            />
          </>
        ) : (
          /* Not a chip: a status chip is a status object, and never having run is the
             absence of one. The label beside it already asks the question. */
          <span className="text-body-sm text-text-secondary">
            {viaFile ? 'Never uploaded' : 'Never run'}
          </span>
        )}
      </div>

      {action}
    </div>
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
