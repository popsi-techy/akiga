'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import {
  Avatar,
  Button,
  DataTable,
  FilterButton,
  FilterDrawer,
  Input,
  SegmentedControl,
  StatusChip,
  Tooltip,
  type Column,
  type FilterSelection,
} from '@ds/components';
import { DetailShell } from '@/components/product/directory';
import { ExportEntitlementsModal, type ExportFormat } from '@/components/product/directory/ExportEntitlementsModal';
import { ExportButton } from './ExportButton';
import { ReportDeliveryButton } from '@/components/product/reports/ReportDeliveryButton';
import { getCertification, INTERVAL_LABEL, TYPE_LABEL, type Certification } from '@/data/certifications';
import type { OperationalReport, ReportState } from '@/data/reports';
import {
  allDecisions,
  campaignDecisions,
  campaignList,
  type RegisterData,
  type RegisterRow,
} from '@/data/report-registers';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDateTime } from '@/lib/datetime';
import { ReportStateChip } from './ReportStateChip';
import { CertificationDetailsDrawer } from './CertificationDetailsDrawer';
import { ScheduleDrawer } from './ScheduleDrawer';
import { registerColumns, scopePresets } from './RegisterView';

const DECISIONS = ['Certified', 'Revoked', 'No Action', 'Pending'];
const REPORT_HREF = '/iga/reports/view/access-certification';

/** Search any value of a row. */
const matches = (r: RegisterRow, q: string) => !q || Object.values(r).some((v) => String(v).toLowerCase().includes(q));

/**
 * Access Certification: one report read two ways.
 *
 * - **By Campaign**: every campaign, one row each; a campaign opens its own report with the
 *   decisions made in it.
 * - **By Date Range**: every decision made in the scope, across campaigns, in one table.
 */
export function AccessCertificationReport({ register }: { register: OperationalReport }) {
  const router = useRouter();
  const [view, setView] = React.useState<'campaign' | 'range'>('campaign');
  const [query, setQuery] = React.useState('');
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [types, setTypes] = React.useState<string[]>([]);
  const [statuses, setStatuses] = React.useState<string[]>([]);
  const [decisions, setDecisions] = React.useState<string[]>([]);
  const [periods, setPeriods] = React.useState<string[]>([]);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [exportFormat, setExportFormat] = React.useState<ExportFormat>('csv');
  const openExport = (f: ExportFormat) => {
    setExportFormat(f);
    setExportOpen(true);
  };
  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  const [now] = React.useState(() => new Date());
  const presets = scopePresets(now);
  // Built after mount: campaigns live in a browser store the server cannot read.
  const [campaigns, setCampaigns] = React.useState<RegisterRow[] | null>(null);
  const [decided, setDecided] = React.useState<RegisterData | null>(null);
  React.useEffect(() => {
    setCampaigns(campaignList());
    setDecided(allDecisions());
  }, []);

  useSetBreadcrumbs([{ label: 'Reports', href: '/iga/reports' }, { label: register.name }]);

  const q = query.trim().toLowerCase();
  const switchView = (v: 'campaign' | 'range') => {
    setView(v);
    setQuery('');
  };

  // By Campaign ----------------------------------------------------------------------
  const campaignRows = (campaigns ?? []).filter(
    (c) =>
      matches(c, q) &&
      (types.length === 0 || types.includes(String(c.type))) &&
      (statuses.length === 0 || statuses.includes(String(c.state))),
  );
  const campaignColumns: Column<RegisterRow>[] = [
    {
      id: 'name',
      header: 'Access Certification',
      width: '28%',
      wrap: true,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar name={String(r.name)} size="s" kind="entity" />
          <span className="min-w-0 truncate text-body-sm-medium text-text-primary">{r.name}</span>
        </span>
      ),
    },
    // The review type in its own column, as in every certification table.
    { id: 'type', header: 'Type', width: 170, render: (r) => <StatusChip intent="neutral" dot={false} label={String(r.type)} /> },
    { id: 'applications', header: 'Applications', width: '11%', align: 'right', render: (r) => r.applications },
    { id: 'reviewItems', header: 'Review Items', width: '12%', align: 'right', render: (r) => r.reviewItems || '—' },
    { id: 'created', header: 'Created', width: '18%', render: (r) => r.created },
    { id: 'state', header: 'Status', width: '13%', wrap: true, render: (r) => <ReportStateChip state={r.state as ReportState} /> },
    {
      id: 'actions',
      header: 'Actions',
      width: 96,
      align: 'right',
      render: (r) => (
        <Tooltip title={Number(r.reviewItems) ? 'Export CSV' : 'Nothing to export yet'}>
          <span>
            <Button
              variant="tertiary"
              size="sm"
              iconOnly
              disabled={!Number(r.reviewItems)}
              aria-label={`Export ${r.name}`}
              onClick={() => openExport('csv')}
            >
              <FileDownloadOutlined sx={{ fontSize: 18 }} />
            </Button>
          </span>
        </Tooltip>
      ),
    },
  ];

  // By Date Range --------------------------------------------------------------------
  // The decided-on windows chosen in the filter; none chosen keeps every decision.
  const windows = presets.filter((p) => periods.includes(p.value));
  const rangeRows = (decided?.rows ?? []).filter((r) => {
    const day = String(r.decidedAt ?? '').slice(0, 10);
    const inScope = windows.length === 0 || r.decision === 'Pending' || windows.some((w) => day >= w.from && day <= w.to);
    return (
      inScope &&
      matches(r, q) &&
      (types.length === 0 || types.includes(String(r.campaignType))) &&
      (decisions.length === 0 || decisions.includes(String(r.decision)))
    );
  });

  const typeOptions = [...new Set((campaigns ?? []).map((c) => String(c.type)))].map((t) => ({ id: t, label: t }));
  const filterCount = view === 'campaign' ? types.length + statuses.length : types.length + decisions.length + periods.length;

  return (
    <>
      <DetailShell title={register.name} description={register.description} divided={false}>
        <div className="flex min-h-0 flex-1 flex-col">

          <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
            {/* Rows by grain, the same data either way: one row per access certification, or one row per reviewer decision across them. A view of the table, so it sits in its toolbar. */}
            <SegmentedControl
              variant="inline"
              ariaLabel="Rows"
              value={view}
              onChange={(v) => switchView(v as 'campaign' | 'range')}
              options={[
                { value: 'campaign', label: 'Certification Summary' },
                { value: 'range', label: 'Decision Log' },
              ]}
            />
            <div className="w-full sm:w-[280px]">
              <Input
                size="sm"
                placeholder={view === 'campaign' ? 'Search access certifications e.g. Finance' : 'Search any column e.g. Salesforce'}
                aria-label={view === 'campaign' ? 'Search Access Certifications' : 'Search Decisions'}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
            <FilterButton count={filterCount} onClick={() => setFilterOpen(true)} />
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <ReportDeliveryButton target="operational" targetId={register.id} onSchedule={() => setScheduleOpen(true)} />
              {view === 'range' && (
                <ExportButton disabled={rangeRows.length === 0} onSelect={openExport} />
              )}
            </div>
          </div>

          <div className="min-h-0 flex-1">
            {view === 'campaign' ? (
              <DataTable
                columns={campaignColumns}
                rows={campaignRows}
                fillHeight
                loading={campaigns === null}
                onRowClick={(r) => router.push(`${REPORT_HREF}/${r.id}`)}
                emptyTitle={q ? 'No Access Certification Matches' : 'No Access Certifications Yet'}
                emptyMessage={q ? 'Clear the search to see every access certification.' : 'Access certifications appear here once they are created.'}
              />
            ) : (
              <DataTable
                layout="fixed"
                columns={registerColumns(decided?.columns ?? [])}
                rows={rangeRows}
                fillHeight
                loading={decided === null}
                emptyTitle={q || filterCount ? 'No Decision Matches' : 'No Decisions Yet'}
                emptyMessage={
                  q || filterCount
                    ? 'Clear the search or the filters to see every decision.'
                    : 'Decisions appear here once reviewers act on access certification items.'
                }
              />
            )}
          </div>
        </div>
      </DetailShell>

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title={view === 'campaign' ? 'Filter Access Certifications' : 'Filter Decisions'}
        subtitle={
          view === 'campaign'
            ? 'Narrow the access certifications by type and status.'
            : 'Narrow the decisions by certification type, decision and when they were made.'
        }
        groups={
          view === 'campaign'
            ? [
                { id: 'type', label: 'Certification Type', options: typeOptions },
                {
                  id: 'status',
                  label: 'Status',
                  options: [
                    { id: 'launched', label: 'Launched' },
                    { id: 'completed', label: 'Completed' },
                    { id: 'neverRun', label: 'Never Run' },
                  ],
                },
              ]
            : [
                { id: 'type', label: 'Certification Type', options: typeOptions },
                { id: 'decision', label: 'Decision', options: DECISIONS.map((d) => ({ id: d, label: d })) },
                {
                  id: 'period',
                  label: 'Decided',
                  optionHeader: 'Period',
                  searchPlaceholder: 'Search periods e.g. Last Month',
                  options: presets.map((p) => ({ id: p.value, label: p.label })),
                },
              ]
        }
        value={view === 'campaign' ? { type: types, status: statuses } : { type: types, decision: decisions, period: periods }}
        onApply={(next: FilterSelection) => {
          setTypes(next.type ?? []);
          if (view === 'campaign') setStatuses(next.status ?? []);
          else {
            setDecisions(next.decision ?? []);
            setPeriods(next.period ?? []);
          }
        }}
      />

      <ExportEntitlementsModal
        open={exportOpen} format={exportFormat}
        onClose={() => setExportOpen(false)}
        total={view === 'campaign' ? campaignRows.length : rangeRows.length}
        noun="row"
      />
      <ScheduleDrawer
        open={scheduleOpen}
        mode="report"
        reportPreset={{ kind: 'operational', targetId: register.id, defaultName: `${register.name} delivery` }}
        onClose={() => setScheduleOpen(false)}
      />
    </>
  );
}

/**
 * One campaign's report: what it covered and how it ran, the decisions in totals, then every
 * decision. Reached from By Campaign.
 */
export function AccessCertificationCampaignReport({ register, campaignId }: { register: OperationalReport; campaignId: string }) {
  const [campaign, setCampaign] = React.useState<Certification | null | undefined>(undefined);
  const [data, setData] = React.useState<RegisterData | null>(null);
  const [query, setQuery] = React.useState('');
  const [decisions, setDecisions] = React.useState<string[]>([]);
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [exportFormat, setExportFormat] = React.useState<ExportFormat>('csv');
  const openExport = (f: ExportFormat) => {
    setExportFormat(f);
    setExportOpen(true);
  };
  const [configOpen, setConfigOpen] = React.useState(false);

  React.useEffect(() => {
    const c = getCertification(campaignId);
    setCampaign(c);
    setData(c ? campaignDecisions(c) : null);
  }, [campaignId]);

  useSetBreadcrumbs([
    { label: 'Reports', href: '/iga/reports' },
    { label: register.name, href: REPORT_HREF },
    { label: campaign?.name ?? 'Certification' },
  ]);

  if (campaign === undefined) return null;
  if (campaign === null) {
    return (
      <DetailShell title="Certification Not Found" description="This access certification no longer exists." divided={false}>
        <span />
      </DetailShell>
    );
  }

  const q = query.trim().toLowerCase();
  const all = data?.rows ?? [];
  const rows = all.filter((r) => matches(r, q) && (decisions.length === 0 || decisions.includes(String(r.decision))));
  const state = (({ launched: 'launched', completed: 'completed' }) as Record<string, ReportState>)[campaign.status] ?? 'neverRun';

  // The run's facts under the title, each a short phrase (as the run drawer in Execution History).
  const facts = [
    { lead: 'Created', value: formatDateTime(campaign.createdOn) },
    { lead: 'Recurrence', value: INTERVAL_LABEL[campaign.timeline.interval] },
    { lead: 'Review window', value: campaign.timeline.reviewDurationDays ? `${campaign.timeline.reviewDurationDays} days` : '—' },
    { lead: 'Applications', value: String(campaign.applicationIds.length) },
  ];

  return (
    <>
      <DetailShell
        avatar={<Avatar name={campaign.name} kind="entity" size="md" />}
        title={campaign.name}
        chips={
          <span className="flex items-center gap-2">
            <ReportStateChip state={state} />
            <StatusChip intent="neutral" dot={false} label={TYPE_LABEL[campaign.type]} />
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-y-1 text-body-sm">
            {facts.map((f, i) => (
              <React.Fragment key={f.lead}>
                {i > 0 && <span aria-hidden className="mx-2.5 h-1 w-1 shrink-0 rounded-full bg-icon-subtle" />}
                <span className="whitespace-nowrap">
                  <span className="text-text-tertiary">{f.lead}</span> <span className="text-text-primary">{f.value}</span>
                </span>
              </React.Fragment>
            ))}
            <span aria-hidden className="mx-2.5 h-1 w-1 shrink-0 rounded-full bg-icon-subtle" />
            <button
              type="button"
              onClick={() => setConfigOpen(true)}
              className="whitespace-nowrap rounded-sm text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              More Details
            </button>
          </span>
        }
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
            <div className="w-full sm:w-[280px]">
              <Input
                size="sm"
                placeholder="Search any column e.g. Salesforce"
                aria-label="Search Decisions"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
            <FilterButton count={decisions.length} onClick={() => setFilterOpen(true)} />
            <div className="ml-auto">
              <ExportButton disabled={rows.length === 0} onSelect={openExport} />
            </div>
          </div>

          <div className="min-h-0 flex-1">
            <DataTable
              layout="fixed"
              columns={registerColumns(data?.columns ?? [])}
              rows={rows}
              fillHeight
              loading={data === null}
              emptyTitle={all.length === 0 ? 'No Review Items Yet' : 'No Decision Matches'}
              emptyMessage={
                all.length === 0
                  ? 'Review items appear once the access certification launches.'
                  : 'Clear the search or the filter to see every decision.'
              }
            />
          </div>
        </div>
      </DetailShell>

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter Decisions"
        subtitle="Narrow the decisions in this access certification."
        groups={[{ id: 'decision', label: 'Decision', options: DECISIONS.map((d) => ({ id: d, label: d })) }]}
        value={{ decision: decisions }}
        onApply={(next: FilterSelection) => setDecisions(next.decision ?? [])}
      />
      <ExportEntitlementsModal open={exportOpen} format={exportFormat} onClose={() => setExportOpen(false)} total={rows.length} noun="row" />
      {configOpen && <CertificationDetailsDrawer certification={campaign} state={state} onClose={() => setConfigOpen(false)} />}
    </>
  );
}

export default AccessCertificationReport;
