'use client';

import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import {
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
  StatusChip,
  type Column,
  type FilterSelection,
  type StatusIntent,
} from '@ds/components';
import { DetailShell } from '@/components/product/directory';
import { ExportEntitlementsModal } from '@/components/product/directory/ExportEntitlementsModal';
import { ReportDeliveryButton } from '@/components/product/reports/ReportDeliveryButton';
import {
  type OperationalReport,
  type ReportState,
} from '@/data/reports';
import { buildRegister, evidenceHeader, type EvidenceGroup, type RegisterRow } from '@/data/report-registers';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDate } from '@/lib/datetime';
import { ReportStateChip } from './ReportStateChip';
import { ScheduleDrawer } from './ScheduleDrawer';
import { applicationFilterOption } from '@/components/product/directory/appResources';

const PERIODS = [
  { value: 'last-30', label: 'Last 30 Days', from: '2026-08-17', to: '2026-09-16' },
  { value: 'this-quarter', label: 'This Quarter', from: '2026-07-01', to: '2026-09-16' },
  { value: 'last-quarter', label: 'Last Quarter', from: '2026-04-01', to: '2026-06-30' },
  { value: 'ytd', label: 'Year to Date', from: '2026-01-01', to: '2026-09-16' },
];

const TIMEZONE = 'Asia/Calcutta · UTC+05:30';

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
    wrap: Boolean(c.state || c.person || c.risk || c.status),
    render: (row) => {
      const value = row[c.id];
      if (c.state) return <ReportStateChip state={value as ReportState} />;
      if (c.person) {
        const name = String(value ?? '—');
        return name === '—' ? name : <IdentityCell name={name} />;
      }
      const label = String(value ?? '—');
      if (c.risk && RISK_BAND[label]) return <StatusChip intent={RISK_BAND[label]} dot={false} label={label} />;
      if (c.status && ACCOUNT_STATUS[label]) return <StatusChip intent={ACCOUNT_STATUS[label]} label={label} />;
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
  const [period, setPeriod] = React.useState(PERIODS[2].value);
  const [applicationFilter, setApplicationFilter] = React.useState<string[]>([]);
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [evidenceOpen, setEvidenceOpen] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  // Derived from localStorage-backed stores, so build after mount rather than during
  // render — the server has no store and would disagree with the first client paint.
  const [data, setData] = React.useState<ReturnType<typeof buildRegister> | null>(null);

  React.useEffect(() => setData(buildRegister(register.id)), [register.id]);

  useSetBreadcrumbs([
    { label: 'Reports', href: '/iga/reports' },
    { label: 'Operational', href: '/iga/reports?tab=operational' },
    { label: register.name },
  ]);

  const window = PERIODS.find((p) => p.value === period) ?? PERIODS[2];
  const q = query.trim().toLowerCase();
  // Only registers that list an application per row can be filtered by one.
  const hasApplication = (data?.columns ?? []).some((c) => c.id === 'application');
  const applications = hasApplication
    ? [...new Set((data?.rows ?? []).map((r) => String(r.application)))].sort((a, b) => a.localeCompare(b))
    : [];
  const rows = (data?.rows ?? []).filter(
    (r) =>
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
            <FilterButton label="Scope and Filter" count={applicationFilter.length} onClick={() => setFilterOpen(true)} />
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <ReportDeliveryButton
                target="operational"
                targetId={register.id}
                onSchedule={() => setScheduleOpen(true)}
              />
              <Button
                variant="primary"
                startIcon={<FileDownloadOutlined />}
                disabled={rows.length === 0}
                onClick={() => setExportOpen(true)}
              >
                Export CSV
              </Button>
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
      <div className="space-y-6">
        {evidence.groups.map((group) => (
          <EvidenceGroupView key={group.id} group={group} />
        ))}
      </div>
    </Modal>

    <ExportEntitlementsModal open={exportOpen} onClose={() => setExportOpen(false)} total={rows.length} noun="row" />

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
      subtitle={
        hasApplication
          ? 'Choose the reporting period and the applications to include.'
          : 'Choose the reporting period for this register.'
      }
      groups={[
        {
          id: 'period',
          label: 'Period',
          optionHeader: 'Reporting Period',
          options: PERIODS.map((p) => ({ id: p.value, label: p.label })),
        },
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
      value={{ period: [period], application: applicationFilter }}
      onApply={(next: FilterSelection) => {
        const picked = next.period ?? [];
        setPeriod(picked[picked.length - 1] ?? period);
        setApplicationFilter(next.application ?? []);
      }}
      renderStatus={(staged) => {
        const picked = staged.period?.[staged.period.length - 1] ?? period;
        const w = PERIODS.find((p) => p.value === picked) ?? PERIODS[2];
        return `${formatDate(w.from)} – ${formatDate(w.to)}`;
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
