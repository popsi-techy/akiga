'use client';

import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import {
  Avatar,
  Button,
  Card,
  DataTable,
  FilterButton,
  FilterDrawer,
  IdentityCell,
  InfoBanner,
  InfoRow,
  InfoRowGroup,
  Input,
  Modal,
  PeriodPicker,
  type PeriodValue,
  StatusChip,
  type Column,
  type FilterSelection,
  type StatusIntent,
} from '@ds/components';
import { DetailShell } from '@/components/product/directory';
import { ExportEntitlementsModal, type ExportFormat } from '@/components/product/directory/ExportEntitlementsModal';
import { ExportButton } from './ExportButton';
import { ReportDeliveryButton } from '@/components/product/reports/ReportDeliveryButton';
import {
  type OperationalReport,
  type ReportState,
} from '@/data/reports';
import { buildRegister, evidenceHeader, type EvidenceGroup, type RegisterRow } from '@/data/report-registers';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDate, formatDateTime } from '@/lib/datetime';
import { ReportStateChip } from './ReportStateChip';
import { ScheduleDrawer } from './ScheduleDrawer';
import { ApplicationCell, applicationFilterOption } from '@/components/product/directory/appResources';


const TIMEZONE = 'Asia/Calcutta · UTC+05:30';

export const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The scope windows the compliance page offers, worked out from today. */
export function scopePresets(now: Date) {
  const y = now.getFullYear();
  const m = now.getMonth();
  const q = Math.floor(m / 3);
  return [
    { value: 'last-month', label: 'Last Month', from: isoDay(new Date(y, m - 1, 1)), to: isoDay(new Date(y, m, 0)) },
    { value: 'last-quarter', label: 'Last Quarter', from: isoDay(new Date(y, (q - 1) * 3, 1)), to: isoDay(new Date(y, q * 3, 0)) },
    { value: 'ytd', label: 'Year to Date', from: isoDay(new Date(y, 0, 1)), to: isoDay(now) },
  ];
}

/** Same hue ramp as RiskScoreChip: High orange, Medium yellow, Low blue. No dot — a band is a classification. */
const RISK_BAND: Record<string, StatusIntent> = {
  High: 'caution',
  Medium: 'warning',
  Low: 'info',
};

/** Active is a healthy account; Orphaned is the warning the directory already uses for an account with no identity. */
const ACCOUNT_STATUS: Record<string, StatusIntent> = {
  Active: 'success',
  Orphaned: 'warning',
  Expired: 'neutral',
  Revoked: 'neutral',
  // An exception still active past the date it was due to end: an open item.
  Overdue: 'danger',
  // An account that is no longer active, and where an orphan stands in its lifecycle.
  Deprovisioned: 'neutral',
  Orphan: 'warning',
  Resolved: 'success',
  Ignored: 'neutral',
  Deleted: 'danger',
};

/** A reviewer's decision: kept is green, taken away is red, untouched is grey, still open is blue. */
const DECISION: Record<string, StatusIntent> = {
  Certified: 'success',
  Revoked: 'danger',
  'No Action': 'neutral',
  Pending: 'info',
  // A request that is waiting on its approvers.
  Submitted: 'info',
  Approved: 'success',
  Rejected: 'danger',
  Failed: 'danger',
  'Auto-Escalated': 'warning',
  // What an application did with a revocation: removed, already gone, refused, held back, or in flight.
  Confirmed: 'success',
  Skipped: 'neutral',
  Blocked: 'caution',
  'In Progress': 'info',
};

type RegisterColumnSpec = NonNullable<ReturnType<typeof buildRegister>>['columns'][number];

/** A register's columns, drawn the same everywhere a register shows: its page and its preview. */
export function registerColumns(cols: RegisterColumnSpec[]): Column<RegisterRow>[] {
  return cols.map((c) => ({
    id: c.id,
    header: c.header,
    width: c.width,
    align: c.align,
    // Chips and the avatar ring paint outside a clipped line, so those cells do not ellipsize.
    wrap: Boolean(c.state || c.person || c.entity || c.risk || c.status || c.type || c.application || c.decision),
    render: (row) => {
      const value = row[c.id];
      if (c.state) return <ReportStateChip state={value as ReportState} />;
      if (c.person) {
        const name = String(value ?? '—');
        if (name === 'System') return <span className="text-text-secondary">System</span>;
        if (name === '') return <span className="text-text-tertiary">—</span>;
        return name === '—' ? <span className="text-text-tertiary">Not Linked</span> : <IdentityCell name={name} />;
      }
      if (c.entity && value) {
        const name = String(value);
        return (
          <span className="flex min-w-0 items-center gap-2.5">
            <Avatar name={name} size="s" kind="entity" />
            <span className="min-w-0 truncate">{name}</span>
          </span>
        );
      }
      if (c.application) return <ApplicationCell id={String(row.applicationId ?? '')} name={String(value ?? '')} />;
      if (c.type) {
        const label = String(value ?? '—');
        return label === 'Not Linked' ? <span className="text-text-tertiary">—</span> : <StatusChip intent="neutral" dot={false} label={label} />;
      }
      if (c.mono) return <span className="font-mono text-caption text-text-secondary">{String(value ?? '—')}</span>;
      const label = String(value ?? '—');
      if (c.risk && RISK_BAND[label]) return <StatusChip intent={RISK_BAND[label]} dot={false} label={label} />;
      if (c.status && ACCOUNT_STATUS[label]) return <StatusChip intent={ACCOUNT_STATUS[label]} label={label} />;
      if (c.decision && DECISION[label]) return <StatusChip intent={DECISION[label]} label={label} />;
      return label;
    },
  }));
}

/**
 * One operational register: its provenance, then its rows.
 *
 * Audit metadata is one info note between the toolbar and the table. View opens it: which
 * definition, which window, and what the rows can prove. An administrator answering "who has this entitlement"
 * can leave it closed. An assessor quoting a row opens it once.
 *
 * The rows are derived from live domain state, not seeded — see `data/report-registers`.
 * A register that cannot honestly be derived renders its reason instead of a table, because
 * a fabricated row in a compliance register is the most dangerous thing this product could
 * produce.
 *
 * Framed by `DetailShell`, the same frame an application, a policy and a request use. A
 * register is an entity with a name, a category and a description; export lives with the
 * table toolbar like schedules and audit lists. A header hand-rolled here would be a fifth
 * near-copy of a frame the product already has.
 */
export function RegisterView({ register }: { register: OperationalReport }) {
  const [applicationFilter, setApplicationFilter] = React.useState<string[]>([]);
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [evidenceOpen, setEvidenceOpen] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [exportFormat, setExportFormat] = React.useState<ExportFormat>('csv');
  const openExport = (f: ExportFormat) => {
    setExportFormat(f);
    setExportOpen(true);
  };
  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  // Every register's window is its scope: the same Scope control as the compliance page. An
  // inventory is read as at the end of it.
  const pointInTime = Boolean(register.pointInTime);
  const [now] = React.useState(() => new Date());
  const presets = scopePresets(now);
  const [scope, setScope] = React.useState<PeriodValue>(() => {
    const p = presets[2];
    return { preset: p.value, from: p.from, to: p.to };
  });
  // Derived from localStorage-backed stores, so build after mount rather than during
  // render — the server has no store and would disagree with the first client paint.
  const [data, setData] = React.useState<ReturnType<typeof buildRegister> | null>(null);

  React.useEffect(() => setData(buildRegister(register.id)), [register.id]);

  useSetBreadcrumbs([
    { label: 'Reports', href: '/iga/reports' },
    { label: register.name },
  ]);

  const q = query.trim().toLowerCase();
  // Only registers that list an application per row can be filtered by one.
  const hasApplication = (data?.columns ?? []).some((c) => c.id === 'application');
  const applications = hasApplication
    ? [...new Set((data?.rows ?? []).map((r) => String(r.application)).filter(Boolean))].sort((a, b) => a.localeCompare(b))
    : [];
  const window = scope;
  // What existed by the end of the scope.
  const inTime = (r: RegisterRow) => !pointInTime || !r.createdAt || String(r.createdAt).slice(0, 10) <= scope.to;
  // An activity register keeps the rows with a change (any of `activityAt`) inside the scope.
  const changedIn = (r: RegisterRow) =>
    r.activityAt === undefined ||
    String(r.activityAt)
      .split('|')
      .some((t) => t.slice(0, 10) >= scope.from && t.slice(0, 10) <= scope.to);
  const rows = (data?.rows ?? []).filter(
    (r) =>
      inTime(r) &&
      changedIn(r) &&
      (!q || Object.values(r).some((v) => String(v).toLowerCase().includes(q))) &&
      (applicationFilter.length === 0 || applicationFilter.includes(String(r.application))),
  );

  const columns = registerColumns(data?.columns ?? []);

  const evidence = evidenceHeader({
    registerId: register.id,
    periodFrom: window.from,
    periodTo: window.to,
    timezone: TIMEZONE,
    rowsShown: Math.min(rows.length, 10),
    rowsTotal: rows.length,
  });

  return (
    <>
    <DetailShell title={register.name} description={register.description} divided={false}>
      {data?.unavailable ? (
        <div className="rounded-lg border border-border bg-subtle px-5 py-8 text-center">
          <p className="text-body-sm-strong text-text-primary">Nothing to Report</p>
          <p className="mx-auto mt-1 max-w-xl text-body-sm text-text-secondary">{data.unavailable}</p>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* The scope, as on the compliance page: the window, its quick picks, and a custom range. */}
          <div className="mb-4 shrink-0">
            <PeriodPicker presets={presets} value={scope} onChange={setScope} max={isoDay(now)} variant="dropdown" />
          </div>
          <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
            <div className="w-full sm:w-[280px]">
              <Input
                size="sm"
                placeholder="Search any column e.g. Salesforce"
                aria-label="Search any value in any column"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
            <FilterButton
              count={applicationFilter.length}
              onClick={() => setFilterOpen(true)}
            />
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <ReportDeliveryButton
                target="operational"
                targetId={register.id}
                onSchedule={() => setScheduleOpen(true)}
              />
              <ExportButton disabled={rows.length === 0} onSelect={openExport} />
            </div>
          </div>

          {data && register.provenance && (
            <InfoBanner
              layout="stacked"
              actionPlacement="end"
              title="Audit metadata"
              action={
                <Button variant="secondary" size="xs" onClick={() => setEvidenceOpen(true)}>
                  View
                </Button>
              }
              className="mb-3 shrink-0"
            />
          )}

          <div className="min-h-0 flex-1">
            <DataTable
              stickyFirstColumn
              columns={columns}
              rows={rows}
              fillHeight
              loading={data === null}
              emptyTitle={q ? 'No Row Matches' : 'No rows in this window'}
              emptyMessage={
                q
                  ? 'Clear the search to see the whole register.'
                  : 'Nothing in the platform matches this register for the period selected.'
              }
            />
          </div>
        </div>
      )}
    </DetailShell>

    <Modal
      open={evidenceOpen}
      onClose={() => setEvidenceOpen(false)}
      title="Audit metadata"
      subtitle="What this register is, and what it is not."
      icon={<InfoOutlined />}
      width={600}
      footer={
        <Button variant="secondary" onClick={() => setEvidenceOpen(false)}>
          Close
        </Button>
      }
    >
      <>
        {evidence.groups.map((group) => (
          <EvidenceGroupView key={group.id} group={group} />
        ))}
      </>
    </Modal>

    <ExportEntitlementsModal open={exportOpen} format={exportFormat} onClose={() => setExportOpen(false)} total={rows.length} noun="row" />

    <ScheduleDrawer
      open={scheduleOpen}
      mode="report"
      reportPreset={{
        kind: 'operational',
        targetId: register.id,
        defaultName: `${register.name} delivery`,
      }}
      onClose={() => setScheduleOpen(false)}
    />

    <FilterDrawer
      open={filterOpen}
      onClose={() => setFilterOpen(false)}
      title="Filter Register"
      subtitle="Choose the applications to include."
      groups={[
        ...(hasApplication
          ? [
              {
                id: 'application',
                label: 'Application',
                searchPlaceholder: 'Search by name e.g. Okta',
                options: applications.map((a) => applicationFilterOption(a, a)),
              },
            ]
          : []),
      ]}
      value={{ application: applicationFilter }}
      onApply={(next: FilterSelection) => setApplicationFilter(next.application ?? [])}
      renderStatus={(staged) => {
        const n = staged.application?.length ?? 0;
        return n ? `${n} application${n === 1 ? '' : 's'}` : 'All applications';
      }}
    />
    </>
  );
}

function EvidenceGroupView({ group }: { group: EvidenceGroup }) {
  return (
    <section>
      <h3 className="mb-3 text-h5 text-text-primary">{group.title}</h3>
      <Card padding="none">
        <InfoRowGroup icons={false}>
          {group.fields.map((field) => (
            <InfoRow key={field.label} label={field.label} value={field.value} valueWrap={field.wrap} />
          ))}
        </InfoRowGroup>
      </Card>
    </section>
  );
}
