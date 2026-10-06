'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import PlayArrowOutlined from '@mui/icons-material/PlayArrowOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import MailOutline from '@mui/icons-material/MailOutline';
import ScheduleSendOutlined from '@mui/icons-material/ScheduleSendOutlined';
import { Avatar, Button, DataTable, FilterButton, FilterDrawer, Input, Menu, StatusChip, Switch, useToast, type Column, type FilterSelection } from '@ds/components';
import {
  HUB_REPORT_SCHEDULES,
  REPORT_STATE,
  isReportDeliveryScheduleId,
  type ReportSchedule,
} from '@/data/reports';
import { listReportsV2, type ReportV2 } from '@/data/governance-analytics-v2';
import { formatDateTime } from '@/lib/datetime';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { ReportStateChip } from './ReportStateChip';
import { ScheduleDrawer, type ScheduleDrawerMode } from './ScheduleDrawer';

/**
 * How sealed packages get produced without anyone asking — a page under Reports.
 *
 * Registers, packages and custom reports are the catalogue. This is the machine behind
 * the packages, so it is not a fourth tab. You open it to change a cadence, run one now,
 * or see why a live subscription skipped.
 *
 * Two states per row, and they are not the same state: **Last run** is what happened;
 * **State** is whether it will fire again. "Enabled, last run skipped" is a live
 * subscription that quietly produced nothing.
 */
/** The schedules toolbar, banner, table and drawer — no page heading, so it can
 *  sit under the standalone page's header or inside the Reports hub's tab. */
export function SchedulesBody({ customReports: customFromHub }: { customReports?: ReportV2[] | null } = {}) {
  const toast = useToast();
  const [customReports, setCustomReports] = React.useState<ReportV2[] | null>(
    customFromHub ?? null,
  );
  React.useEffect(() => {
    if (customFromHub !== undefined) setCustomReports(customFromHub);
    else setCustomReports(listReportsV2());
  }, [customFromHub]);
  const [drawer, setDrawer] = React.useState<{
    open: boolean;
    schedule: ReportSchedule | null;
    mode: ScheduleDrawerMode;
  }>({
    open: false,
    schedule: null,
    mode: 'subscription',
  });

  // Search over name/framework/covers; filter by cadence, last-run state, and on/off.
  const [query, setQuery] = React.useState('');
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [sel, setSel] = React.useState<FilterSelection>({});

  // The State column is a live toggle. There is no schedule store yet, so flips are held
  // as a local override over the seed and reported with a toast.
  const [enabledOverrides, setEnabledOverrides] = React.useState<Record<string, boolean>>({});
  const isEnabled = (s: ReportSchedule) => enabledOverrides[s.id] ?? s.enabled;
  const toggleEnabled = (s: ReportSchedule, next: boolean) => {
    setEnabledOverrides((m) => ({ ...m, [s.id]: next }));
    toast.info(`${s.name} ${next ? 'resumed' : 'paused'}.`);
  };

  const cadences = [...new Set(HUB_REPORT_SCHEDULES.map((s) => s.cadence))];
  const lastRunStates = [...new Set(HUB_REPORT_SCHEDULES.map((s) => s.lastRunState))];

  const q = query.trim().toLowerCase();
  const cadenceSel = sel.cadence ?? [];
  const lastRunSel = sel.lastRun ?? [];
  const stateSel = sel.state ?? [];
  const matches = (s: ReportSchedule) => {
    if (cadenceSel.length && !cadenceSel.includes(s.cadence)) return false;
    if (lastRunSel.length && !lastRunSel.includes(s.lastRunState)) return false;
    if (stateSel.length && !stateSel.includes(isEnabled(s) ? 'enabled' : 'paused')) return false;
    if (!q) return true;
    return [s.name, s.frameworkLabel, s.covers].some((v) => v.toLowerCase().includes(q));
  };
  const shown = HUB_REPORT_SCHEDULES.filter(matches);
  const filterCount = cadenceSel.length + lastRunSel.length + stateSel.length;

  const columns: Column<ReportSchedule>[] = [
    {
      id: 'name',
      header: 'Schedule',
      width: 170,
      wrap: true,
      sortable: true,
      value: (s) => s.name,
      render: (s) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={s.name} size="s" kind="entity" />
          <div className="truncate text-body-sm-medium text-text-primary" title={s.name}>
            {s.name}
          </div>
        </div>
      ),
    },
    {
      id: 'type',
      header: 'Type',
      width: 160,
      wrap: true,
      sortable: true,
      value: (s) => s.frameworkLabel,
      render: (s) => <StatusChip intent="neutral" dot={false} label={s.frameworkLabel} />,
    },
    {
      id: 'cadence',
      header: 'Cadence',
      width: 130,
      sortable: true,
      value: (s) => s.cadence,
      render: (s) => <span className="text-body-sm text-text-primary">{s.cadence}</span>,
    },
    {
      id: 'nextRun',
      header: 'Next run',
      width: 175,
      wrap: true,
      sortable: true,
      value: (s) => new Date(s.nextRunAt).getTime(),
      render: (s) => <span className="tabular-nums text-body-sm text-text-primary">{formatDateTime(s.nextRunAt)}</span>,
    },
    {
      id: 'recipients',
      header: 'Recipients',
      width: 150,
      render: (s) => (
        <span className="flex min-w-0 items-center gap-1.5" title={s.recipients.join(', ')}>
          <MailOutline sx={{ fontSize: 16 }} className="shrink-0 text-icon-subtle" aria-hidden />
          <span className="truncate text-body-sm text-text-secondary">{s.recipients[0] ?? '—'}</span>
          {s.recipients.length > 1 && (
            <span className="shrink-0 text-caption text-text-tertiary">+{s.recipients.length - 1}</span>
          )}
        </span>
      ),
    },
    {
      id: 'lastRun',
      header: 'Last run',
      width: 120,
      wrap: true,
      render: (s) => <ReportStateChip state={s.lastRunState} />,
    },
    {
      id: 'state',
      header: 'Status',
      width: 110,
      wrap: true,
      // A live toggle, not a chip — flip a subscription on or off in place. The wrapper
      // stops the click bubbling to the row (which would open the edit drawer).
      render: (s) => {
        const on = isEnabled(s);
        return (
          <span className="inline-flex items-center" onClick={(e) => e.stopPropagation()}>
            <Switch
              checked={on}
              onChange={(e) => toggleEnabled(s, e.target.checked)}
              inputProps={{ 'aria-label': `${on ? 'Pause' : 'Resume'} ${s.name}` }}
            />
          </span>
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 88,
      align: 'right',
      wrap: true,
      render: (s) => (
        <Menu
          ariaLabel={`Actions for ${s.name}`}
          items={[
            {
              label: 'Run now',
              icon: <PlayArrowOutlined sx={{ fontSize: 18 }} />,
              onClick: () => toast.success(`${s.name} queued. The package appears under Package history.`),
            },
            {
              label: 'Edit',
              icon: <EditOutlined sx={{ fontSize: 18 }} />,
              onClick: () => setDrawer({ open: true, schedule: s, mode: 'subscription' }),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-4 flex shrink-0 flex-wrap items-center gap-3">
        <div className="w-full sm:w-[280px]">
          <Input
            size="sm"
            placeholder="Search by name e.g. Quarterly SAMA evidence"
            aria-label="Search subscriptions"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        <FilterButton count={filterCount} onClick={() => setFilterOpen(true)} />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            startIcon={<ScheduleSendOutlined sx={{ fontSize: 18 }} />}
            onClick={() => setDrawer({ open: true, schedule: null, mode: 'report' })}
          >
            Schedule report
          </Button>
          <Button
            startIcon={<AddOutlined />}
            onClick={() => setDrawer({ open: true, schedule: null, mode: 'subscription' })}
          >
            New subscription
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        <DataTable
          fillHeight
          layout="fixed"
          columns={columns}
          rows={shown}
          onRowClick={(s) =>
            setDrawer({
              open: true,
              schedule: s,
              mode: isReportDeliveryScheduleId(s.id) ? 'report' : 'subscription',
            })
          }
          emptyTitle={HUB_REPORT_SCHEDULES.length === 0 ? 'No schedules yet' : 'No schedules match'}
          emptyMessage={
            HUB_REPORT_SCHEDULES.length === 0
              ? 'Subscribe to a compliance package or schedule operational and custom report delivery.'
              : 'Clear the search or the filter to see every schedule.'
          }
        />
      </div>

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter subscriptions"
        subtitle="Narrow by cadence, last run and whether the subscription is live."
        groups={[
          {
            id: 'cadence',
            label: 'Cadence',
            optionHeader: 'Cadence',
            options: cadences.map((c) => ({ id: c, label: c })),
          },
          {
            id: 'lastRun',
            label: 'Last run',
            optionHeader: 'Last run',
            options: lastRunStates.map((s) => ({ id: s, label: REPORT_STATE[s].label })),
          },
          {
            id: 'state',
            label: 'Status',
            optionHeader: 'Status',
            options: [
              { id: 'enabled', label: 'Enabled' },
              { id: 'paused', label: 'Paused' },
            ],
          },
        ]}
        value={sel}
        onApply={setSel}
        renderStatus={(staged) => {
          const cad = staged.cadence ?? [];
          const lr = staged.lastRun ?? [];
          const st = staged.state ?? [];
          const n = HUB_REPORT_SCHEDULES.filter(
            (s) =>
              (!cad.length || cad.includes(s.cadence)) &&
              (!lr.length || lr.includes(s.lastRunState)) &&
              (!st.length || st.includes(isEnabled(s) ? 'enabled' : 'paused')),
          ).length;
          return `${n} subscription${n === 1 ? '' : 's'}`;
        }}
      />

      <ScheduleDrawer
        open={drawer.open}
        schedule={drawer.schedule}
        mode={drawer.mode}
        customReports={customReports}
        onClose={() => setDrawer({ open: false, schedule: null, mode: 'subscription' })}
      />
    </div>
  );
}

/** The standalone Schedules page: heading + breadcrumb around {@link SchedulesBody}. */
export function SchedulesScreen() {
  useSetBreadcrumbs([{ label: 'Reports', href: '/iga/reports' }, { label: 'Schedules' }]);
  return (
    <div className="flex h-full flex-col">
      <div className="mb-5 shrink-0">
        <h1 className="text-h2 text-text-primary">Schedules</h1>
        <p className="mt-1 max-w-2xl text-body text-text-secondary">
          Subscriptions seal a package on a cadence and mail a download link. The period is a rule, so
          the same subscription produces the right window every time it fires.
        </p>
      </div>
      <SchedulesBody />
    </div>
  );
}
