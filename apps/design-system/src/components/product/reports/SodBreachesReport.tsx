'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import {
  Button,
  DataTable,
  FilterButton,
  FilterDrawer,
  IdentityCell,
  Input,
  StatTile,
  StatusChip,
  type Column,
  type FilterSelection,
} from '@ds/components';
import { DetailShell } from '@/components/product/directory';
import { ExportEntitlementsModal, type ExportFormat } from '@/components/product/directory/ExportEntitlementsModal';
import { ExportButton } from './ExportButton';
import { RiskScoreChip } from '@/components/product/directory/RiskScoreChip';
import { ReportDeliveryButton } from '@/components/product/reports/ReportDeliveryButton';
import { ReviewerStatusPillV3, SeverityChip } from '@/components/product/sod/labels';
import { listAllReviewRows } from '@/data/sod';
import type { MyReviewRow, Severity } from '@/data/sod-types';
import type { OperationalReport } from '@/data/reports';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDate, formatDateTime } from '@/lib/datetime';
import { ScheduleDrawer } from './ScheduleDrawer';

const REPORT_HREF = '/iga/reports/view/sod-breaches';
const SEVERITY_ORDER: Severity[] = ['critical', 'high', 'medium', 'low'];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const isOpen = (v: MyReviewRow) => v.reviewerStatus !== 'completed';

interface UserBreaches {
  id: string;
  name: string;
  email: string;
  total: number;
  open: number;
  /** The sum of the open violations' risk scores: what the report is ranked by. */
  score: number;
  /** The worst severity among the open violations, or null when none is open. */
  worst: Severity | null;
}

/** One row per user with a violation, ranked by aggregated risk score. */
function byUser(rows: MyReviewRow[]): UserBreaches[] {
  const users = new Map<string, UserBreaches>();
  for (const v of rows) {
    const key = v.userEmail.toLowerCase();
    const u = users.get(key) ?? { id: key, name: v.userName, email: v.userEmail, total: 0, open: 0, score: 0, worst: null };
    u.total += 1;
    if (isOpen(v)) {
      u.open += 1;
      u.score += v.riskScore;
      if (!u.worst || SEVERITY_ORDER.indexOf(v.severity) < SEVERITY_ORDER.indexOf(u.worst)) u.worst = v.severity;
    }
    users.set(key, u);
  }
  return [...users.values()].sort((a, b) => b.score - a.score || b.open - a.open || a.name.localeCompare(b.name));
}

/**
 * SoD Breaches Report: the users with a segregation of duties violation, ranked by the risk
 * those violations add up to. A user opens their own violations.
 *
 * Read after mount: the violations live in a browser store the server cannot see.
 */
export function SodBreachesReport({ register }: { register: OperationalReport }) {
  const router = useRouter();
  const [rows, setRows] = React.useState<MyReviewRow[] | null>(null);
  const [query, setQuery] = React.useState('');
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [severities, setSeverities] = React.useState<string[]>([]);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [exportFormat, setExportFormat] = React.useState<ExportFormat>('csv');
  const openExport = (f: ExportFormat) => {
    setExportFormat(f);
    setExportOpen(true);
  };
  const [scheduleOpen, setScheduleOpen] = React.useState(false);

  React.useEffect(() => setRows(listAllReviewRows()), []);
  useSetBreadcrumbs([{ label: 'Reports', href: '/iga/reports' }, { label: register.name }]);

  const q = query.trim().toLowerCase();
  const all = byUser(rows ?? []);
  const users = all.filter(
    (u) =>
      (!q || `${u.name} ${u.email}`.toLowerCase().includes(q)) &&
      (severities.length === 0 || (u.worst !== null && severities.includes(u.worst))),
  );

  const columns: Column<UserBreaches>[] = [
    { id: 'name', header: 'Name', width: '22%', wrap: true, render: (u) => <IdentityCell name={u.name} /> },
    { id: 'email', header: 'Email', width: '24%', render: (u) => <span className="text-text-secondary">{u.email}</span> },
    {
      id: 'total',
      header: 'Violations',
      width: 100,
      align: 'right',
      render: (u) => <span className="tabular-nums text-text-primary">{u.total}</span>,
    },
    {
      id: 'open',
      header: 'Open',
      width: 80,
      align: 'right',
      render: (u) => <span className="tabular-nums text-text-primary">{u.open}</span>,
    },
    {
      id: 'worst',
      header: 'Highest Risk Score',
      width: 140,
      wrap: true,
      render: (u) => (u.worst ? <SeverityChip severity={u.worst} /> : <span className="text-text-tertiary">—</span>),
    },
    {
      id: 'score',
      header: 'Risk Score',
      width: 150,
      wrap: true,
      render: (u) => (u.open === 0 ? <span className="text-text-tertiary">—</span> : <RiskScoreChip score={Math.min(100, u.score)} />),
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 170,
      align: 'right',
      wrap: true,
      render: (u) => (
        <Button
          variant="tertiary"
          size="sm"
          className="whitespace-nowrap"
          onClick={(e: React.MouseEvent) => {
            e.stopPropagation();
            router.push(`${REPORT_HREF}/${encodeURIComponent(u.id)}`);
          }}
        >
          View Violations
          <ChevronRightRounded sx={{ fontSize: 18 }} />
        </Button>
      ),
    },
  ];

  return (
    <>
      <DetailShell title={register.name} description={register.description} divided={false} hideTitle>
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="mb-4 grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Users With Violations" value={all.length} tone="neutral" />
            <StatTile label="Open Violations" value={all.reduce((n, u) => n + u.open, 0)} tone="danger" />
            <StatTile label="Critical or High" value={all.filter((u) => u.worst === 'critical' || u.worst === 'high').length} tone="warning" />
            <StatTile label="Fully Remediated" value={all.filter((u) => u.open === 0).length} tone="success" />
          </div>

          <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
            <div className="w-full sm:w-[280px]">
              <Input
                size="sm"
                placeholder="Search name or email"
                aria-label="Search Users"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
            <FilterButton count={severities.length} onClick={() => setFilterOpen(true)} />
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <ReportDeliveryButton target="operational" targetId={register.id} onSchedule={() => setScheduleOpen(true)} />
              <ExportButton disabled={users.length === 0} onSelect={openExport} />
            </div>
          </div>

          <div className="min-h-0 flex-1">
            <DataTable
              stickyFirstColumn
              layout="fixed"
              columns={columns}
              rows={users}
              fillHeight
              loading={rows === null}
              onRowClick={(u) => router.push(`${REPORT_HREF}/${encodeURIComponent(u.id)}`)}
              emptyTitle={q || severities.length ? 'No User Matches' : 'No SoD Policy Violations'}
              emptyMessage={
                q || severities.length
                  ? 'Clear the search or the filter to see every user.'
                  : 'No segregation of duties policy has found a conflict in anyone’s access.'
              }
            />
          </div>
        </div>
      </DetailShell>

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter Users"
        subtitle="Narrow the users by the worst severity among their open violations."
        groups={[{ id: 'severity', label: 'Highest Risk Score', options: SEVERITY_ORDER.map((s) => ({ id: s, label: cap(s) })) }]}
        value={{ severity: severities }}
        onApply={(next: FilterSelection) => setSeverities(next.severity ?? [])}
      />
      <ExportEntitlementsModal open={exportOpen} format={exportFormat} onClose={() => setExportOpen(false)} total={users.length} noun="user" />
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
 * One user's violations: the rules in conflict, when each was found, and whether remediation is
 * still open. Reached from the report's View Violations.
 */
export function SodBreachesUserReport({ register, userKey }: { register: OperationalReport; userKey: string }) {
  const email = decodeURIComponent(userKey).toLowerCase();
  const [rows, setRows] = React.useState<MyReviewRow[] | null>(null);
  const [query, setQuery] = React.useState('');
  const [exportOpen, setExportOpen] = React.useState(false);
  const [exportFormat, setExportFormat] = React.useState<ExportFormat>('csv');
  const openExport = (f: ExportFormat) => {
    setExportFormat(f);
    setExportOpen(true);
  };

  React.useEffect(() => {
    setRows(
      listAllReviewRows()
        .filter((r) => r.userEmail.toLowerCase() === email)
        .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt)),
    );
  }, [email]);

  const person = rows?.[0];
  useSetBreadcrumbs([
    { label: 'Reports', href: '/iga/reports' },
    { label: register.name, href: REPORT_HREF },
    { label: person?.userName ?? 'User' },
  ]);

  if (rows !== null && rows.length === 0) {
    return (
      <DetailShell title="No Violations Found" description="This user has no segregation of duties violations on record." divided={false}>
        <span />
      </DetailShell>
    );
  }

  const q = query.trim().toLowerCase();
  const all = rows ?? [];
  const shown = all.filter((v) => !q || `${v.policyNames.join(' ')} ${v.assigneeName ?? ''} ${v.submissionReference ?? ''}`.toLowerCase().includes(q));
  const open = all.filter(isOpen);

  const facts = person
    ? [
        { lead: 'Email', value: person.userEmail },
        { lead: 'Violations', value: String(all.length) },
        { lead: 'Open', value: String(open.length) },
        { lead: 'Aggregated risk', value: String(Math.min(100, open.reduce((n, v) => n + v.riskScore, 0))) },
      ]
    : [];

  const columns: Column<MyReviewRow>[] = [
    {
      id: 'policies',
      header: 'Conflicting Rule',
      width: 260,
      render: (v) => (
        <span className="block truncate" title={v.policyNames.join(', ')}>
          {v.policyNames.join(', ') || '—'}
        </span>
      ),
    },
    { id: 'ruleCount', header: 'Rules', width: 80, align: 'right', render: (v) => <span className="tabular-nums">{v.ruleCount}</span> },
    { id: 'severity', header: 'Risk Score', width: 130, wrap: true, render: (v) => <SeverityChip severity={v.severity} /> },
    { id: 'risk', header: 'Risk Score', width: 130, wrap: true, render: (v) => <RiskScoreChip score={v.riskScore} /> },
    { id: 'detected', header: 'Found On', width: 190, render: (v) => formatDateTime(v.detectedAt) },
    {
      id: 'remediation',
      header: 'Remediation',
      width: 140,
      wrap: true,
      render: (v) => <StatusChip intent={isOpen(v) ? 'warning' : 'success'} label={isOpen(v) ? 'Open' : 'Closed'} />,
    },
    { id: 'status', header: 'Review Status', width: 150, wrap: true, render: (v) => <ReviewerStatusPillV3 status={v.reviewerStatus} /> },
    {
      id: 'assignee',
      header: 'Reviewer',
      width: 190,
      wrap: true,
      render: (v) => (v.assigneeName ? <IdentityCell name={v.assigneeName} /> : <span className="text-text-tertiary">—</span>),
    },
    { id: 'due', header: 'Due', width: 130, render: (v) => (v.dueDate && isOpen(v) ? formatDate(v.dueDate) : '—') },
    { id: 'accepted', header: 'Accepted Risk', width: 130, align: 'right', render: (v) => <span className="tabular-nums">{v.acceptedRiskCount}</span> },
    { id: 'submitted', header: 'Completed On', width: 190, render: (v) => (v.submittedAt ? formatDateTime(v.submittedAt) : '—') },
    {
      id: 'reference',
      header: 'Reference',
      width: 150,
      render: (v) => <span className="font-mono text-caption text-text-secondary">{v.submissionReference ?? '—'}</span>,
    },
  ];

  return (
    <>
      <DetailShell
        title={person?.userName ?? 'SoD Policy Violations'}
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
          </span>
        }
        actions={
          <ExportButton disabled={all.length === 0} onSelect={openExport} />
        }
        divided={false}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
            <div className="w-full sm:w-[280px]">
              <Input
                size="sm"
                placeholder="Search rule or reviewer"
                aria-label="Search Violations"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
          </div>
          <div className="min-h-0 flex-1">
            <DataTable
              stickyFirstColumn
              columns={columns}
              rows={shown}
              fillHeight
              loading={rows === null}
              emptyTitle="No Violation Matches"
              emptyMessage="Clear the search to see every violation."
            />
          </div>
        </div>
      </DetailShell>
      <ExportEntitlementsModal open={exportOpen} format={exportFormat} onClose={() => setExportOpen(false)} total={shown.length} noun="row" />
    </>
  );
}

export default SodBreachesReport;
