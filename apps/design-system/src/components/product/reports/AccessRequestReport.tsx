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
  IdentityCell,
  Input,
  PeriodPicker,
  SegmentedControl,
  StatusChip,
  Tooltip,
  type Column,
  type FilterSelection,
  type PeriodValue,
  type StatusIntent,
} from '@ds/components';
import { DetailShell } from '@/components/product/directory';
import { ExportEntitlementsModal, type ExportFormat } from '@/components/product/directory/ExportEntitlementsModal';
import { ExportButton } from './ExportButton';
import { ReportDeliveryButton } from '@/components/product/reports/ReportDeliveryButton';
import { endUserStatusOf, getReviewRequest } from '@/data/access-requests';
import type { AccessRequest } from '@/data/access-request-types';
import type { OperationalReport } from '@/data/reports';
import { REQUEST_STATUS_LABEL, allRequestSteps, requestList, requestSteps, type RegisterData, type RegisterRow } from '@/data/report-registers';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDateTime } from '@/lib/datetime';
import { ScheduleDrawer } from './ScheduleDrawer';
import { RequestDetailsDrawer } from './RequestDetailsDrawer';
import { isoDay, registerColumns, scopePresets } from './RegisterView';

const REPORT_HREF = '/iga/reports/view/access-request-and-approval';
const STATUS: Record<string, StatusIntent> = {
  Pending: 'warning',
  Completed: 'success',
  'Partially Completed': 'warning',
  Expired: 'neutral',
  Rejected: 'danger',
};
const TYPE_LABEL: Record<string, string> = { entitlement: 'Entitlement', application: 'Application', role: 'Role' };
const DECISIONS = ['Approved', 'Rejected', 'Pending', 'Auto-Escalated', 'Failed'];

const matches = (r: RegisterRow, q: string) => !q || Object.values(r).some((v) => String(v).toLowerCase().includes(q));

/**
 * Access Request and Approval: one report read two ways.
 *
 * - **By Request**: every request, one row each; a request opens its approval record.
 * - **By Date Range**: every approval step decided in the scope, across requests, in one table.
 */
export function AccessRequestReport({ register }: { register: OperationalReport }) {
  const router = useRouter();
  const [view, setView] = React.useState<'request' | 'range'>('request');
  const [query, setQuery] = React.useState('');
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [types, setTypes] = React.useState<string[]>([]);
  const [statuses, setStatuses] = React.useState<string[]>([]);
  const [decisions, setDecisions] = React.useState<string[]>([]);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [exportFormat, setExportFormat] = React.useState<ExportFormat>('csv');
  const openExport = (f: ExportFormat) => {
    setExportFormat(f);
    setExportOpen(true);
  };
  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  const [now] = React.useState(() => new Date());
  const presets = scopePresets(now);
  const [scope, setScope] = React.useState<PeriodValue>(() => ({ preset: presets[2].value, from: presets[2].from, to: presets[2].to }));
  // Built after mount: requests live in a browser store the server cannot read.
  const [requests, setRequests] = React.useState<RegisterRow[] | null>(null);
  const [steps, setSteps] = React.useState<RegisterData | null>(null);
  React.useEffect(() => {
    setRequests(requestList());
    setSteps(allRequestSteps());
  }, []);

  useSetBreadcrumbs([{ label: 'Reports', href: '/iga/reports' }, { label: register.name }]);

  const q = query.trim().toLowerCase();

  // By Request -----------------------------------------------------------------------
  const requestRows = (requests ?? []).filter(
    (r) =>
      matches(r, q) &&
      (types.length === 0 || types.includes(String(r.type))) &&
      (statuses.length === 0 || statuses.includes(String(r.status))),
  );
  const requestColumns: Column<RegisterRow>[] = [
    { id: 'reference', header: 'Request', width: '12%', render: (r) => <span className="tabular-nums">{r.reference}</span> },
    { id: 'type', header: 'Type', width: '12%', wrap: true, render: (r) => <StatusChip intent="neutral" dot={false} label={String(r.type)} /> },
    { id: 'requester', header: 'Requester', width: '16%', wrap: true, render: (r) => <IdentityCell name={String(r.requester)} /> },
    { id: 'requestedFor', header: 'Requested For', width: '16%', wrap: true, render: (r) => <IdentityCell name={String(r.requestedFor)} /> },
    {
      id: 'items',
      header: 'Items',
      width: '15%',
      render: (r) => (
        <span className="block truncate" title={String(r.itemNames)}>
          <span className="tabular-nums text-text-primary">{r.items}</span>
          <span className="text-text-secondary"> · {r.itemNames || '—'}</span>
        </span>
      ),
    },
    { id: 'submitted', header: 'Submitted', width: '15%', render: (r) => r.submitted },
    {
      id: 'status',
      header: 'Status',
      width: '10%',
      wrap: true,
      render: (r) => <StatusChip intent={STATUS[String(r.status)] ?? 'neutral'} label={String(r.status)} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 96,
      align: 'right',
      render: (r) => (
        <Tooltip title="Export CSV">
          <span>
            <Button variant="tertiary" size="sm" iconOnly aria-label={`Export ${r.reference}`} onClick={() => openExport('csv')}>
              <FileDownloadOutlined sx={{ fontSize: 18 }} />
            </Button>
          </span>
        </Tooltip>
      ),
    },
  ];

  // By Date Range --------------------------------------------------------------------
  const rangeRows = (steps?.rows ?? []).filter((r) => {
    const day = String(r.decidedAt ?? '').slice(0, 10);
    const inScope = r.decision === 'Pending' || (day >= scope.from && day <= scope.to);
    return (
      inScope &&
      matches(r, q) &&
      (types.length === 0 || types.includes(String(r.requestType))) &&
      (decisions.length === 0 || decisions.includes(String(r.decision)))
    );
  });

  const typeOptions = ['Entitlement', 'Application', 'Role'].map((t) => ({ id: t, label: t }));
  const filterCount = view === 'request' ? types.length + statuses.length : types.length + decisions.length;

  return (
    <>
      <DetailShell title={register.name} description={register.description} divided={false}>
        <div className="flex min-h-0 flex-1 flex-col">

          <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
            {/* Rows by grain, the same data either way: one row per access request, or one row per approval step across them. A view of the table, so it sits in its toolbar. */}
            <SegmentedControl
              variant="inline"
              ariaLabel="Rows"
              value={view}
              onChange={(v) => {
                setView(v as 'request' | 'range');
                setQuery('');
              }}
              options={[
                { value: 'request', label: 'Request Summary' },
                { value: 'range', label: 'Approval Log' },
              ]}
            />
            <div className="w-full sm:w-[280px]">
              <Input
                size="sm"
                placeholder={view === 'request' ? 'Search requests e.g. ENT-000715' : 'Search any column e.g. Salesforce'}
                aria-label={view === 'request' ? 'Search Requests' : 'Search Approval Steps'}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
            <FilterButton count={filterCount} onClick={() => setFilterOpen(true)} />
            {view === 'range' && (
              // The window is a filter on the steps, so it sits with the other filters, not above them.
              <PeriodPicker presets={presets} value={scope} onChange={setScope} max={isoDay(now)} variant="dropdown" />
            )}
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <ReportDeliveryButton target="operational" targetId={register.id} onSchedule={() => setScheduleOpen(true)} />
              {view === 'range' && (
                <ExportButton disabled={rangeRows.length === 0} onSelect={openExport} />
              )}
            </div>
          </div>

          <div className="min-h-0 flex-1">
            {view === 'request' ? (
              <DataTable
                layout="fixed"
                columns={requestColumns}
                rows={requestRows}
                fillHeight
                loading={requests === null}
                onRowClick={(r) => router.push(`${REPORT_HREF}/${r.id}`)}
                emptyTitle={q ? 'No Request Matches' : 'No Requests Yet'}
                emptyMessage={q ? 'Clear the search to see every request.' : 'Access requests appear here once they are submitted.'}
              />
            ) : (
              <DataTable
                layout="fixed"
                columns={registerColumns(steps?.columns ?? [])}
                rows={rangeRows}
                fillHeight
                loading={steps === null}
                emptyTitle={q ? 'No Approval Step Matches' : 'No Approvals in This Scope'}
                emptyMessage={q ? 'Clear the search to see every approval step.' : 'No approval step was decided in this window. Widen the scope to see more.'}
              />
            )}
          </div>
        </div>
      </DetailShell>

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title={view === 'request' ? 'Filter Requests' : 'Filter Approval Steps'}
        subtitle={view === 'request' ? 'Narrow the requests by type and status.' : 'Narrow the approval steps by request type and decision.'}
        groups={[
          { id: 'type', label: 'Request Type', options: typeOptions },
          view === 'request'
            ? { id: 'status', label: 'Status', options: Object.keys(STATUS).map((s) => ({ id: s, label: s })) }
            : { id: 'decision', label: 'Decision', options: DECISIONS.map((d) => ({ id: d, label: d })) },
        ]}
        value={view === 'request' ? { type: types, status: statuses } : { type: types, decision: decisions }}
        onApply={(next: FilterSelection) => {
          setTypes(next.type ?? []);
          if (view === 'request') setStatuses(next.status ?? []);
          else setDecisions(next.decision ?? []);
        }}
      />
      <ExportEntitlementsModal
        open={exportOpen} format={exportFormat}
        onClose={() => setExportOpen(false)}
        total={view === 'request' ? requestRows.length : rangeRows.length}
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
 * One request's approval record: who asked for what and why, the items in totals, then every
 * approval step. Reached from By Request.
 */
export function AccessRequestApprovalReport({ register, requestId }: { register: OperationalReport; requestId: string }) {
  const [request, setRequest] = React.useState<AccessRequest | null | undefined>(undefined);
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
  const [detailsOpen, setDetailsOpen] = React.useState(false);

  React.useEffect(() => {
    const r = getReviewRequest(requestId);
    setRequest(r);
    setData(r ? requestSteps(r) : null);
  }, [requestId]);

  useSetBreadcrumbs([
    { label: 'Reports', href: '/iga/reports' },
    { label: register.name, href: REPORT_HREF },
    { label: request?.reference ?? 'Request' },
  ]);

  if (request === undefined) return null;
  if (request === null) {
    return (
      <DetailShell title="Request Not Found" description="This access request no longer exists." divided={false}>
        <span />
      </DetailShell>
    );
  }

  const q = query.trim().toLowerCase();
  const all = data?.rows ?? [];
  const rows = all.filter((r) => matches(r, q) && (decisions.length === 0 || decisions.includes(String(r.decision))));
  const status = REQUEST_STATUS_LABEL[endUserStatusOf(request)];

  const facts = [
    { lead: 'Raised', value: formatDateTime(request.submittedAt) },
    { lead: 'Requested by', value: request.requestedByName },
    { lead: 'Requested for', value: request.requestedForName },
    { lead: 'Due', value: formatDateTime(request.dueAt) },
  ];

  return (
    <>
      <DetailShell
        avatar={<Avatar name={request.reference} kind="entity" size="md" />}
        title={request.reference}
        chips={
          <span className="flex items-center gap-2">
            <StatusChip intent={STATUS[status] ?? 'neutral'} label={status} />
            <StatusChip intent="neutral" dot={false} label={TYPE_LABEL[request.type] ?? request.type} />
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
              onClick={() => setDetailsOpen(true)}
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
                aria-label="Search Approval Steps"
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
              emptyTitle={all.length === 0 ? 'No Entitlements' : 'No Approval Step Matches'}
              emptyMessage={all.length === 0 ? 'This request has no entitlements.' : 'Clear the search or the filter to see every approval step.'}
            />
          </div>
        </div>
      </DetailShell>

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter Approval Steps"
        subtitle="Narrow the approval steps in this request."
        groups={[{ id: 'decision', label: 'Decision', options: DECISIONS.map((d) => ({ id: d, label: d })) }]}
        value={{ decision: decisions }}
        onApply={(next: FilterSelection) => setDecisions(next.decision ?? [])}
      />
      <ExportEntitlementsModal open={exportOpen} format={exportFormat} onClose={() => setExportOpen(false)} total={rows.length} noun="row" />
      {detailsOpen && (
        <RequestDetailsDrawer
          request={request}
          status={status}
          statusIntent={STATUS[status] ?? 'neutral'}
          typeLabel={TYPE_LABEL[request.type] ?? request.type}
          onClose={() => setDetailsOpen(false)}
        />
      )}
    </>
  );
}

export default AccessRequestReport;
