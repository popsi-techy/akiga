'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import LockOutlined from '@mui/icons-material/LockOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import FilterListOutlined from '@mui/icons-material/FilterListOutlined';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import RemoveCircleOutlineOutlined from '@mui/icons-material/RemoveCircleOutlineOutlined';
import {
  Avatar,
  Button,
  DataTable,
  FilterButton,
  FilterDrawer,
  InfoBanner,
  Input,
  Modal,
  Select,
  StatTile,
  StatusChip,
  Tooltip,
  type Column,
  type FilterSelection,
} from '@ds/components';
import { DetailShell } from '@/components/product/directory';
import {
  OPERATIONAL_REPORTS,
  REPORT_CATEGORY_LABEL,
  REPORT_STATE,
  clauseCoverage,
  clausesForFramework,
  gapReason,
  packagesForFramework,
  scopeOfEvidence,
  type ComplianceClause,
  type ComplianceFramework,
  type ReportCategory,
  type SealedPackage,
} from '@/data/reports';
import { formatDate, formatDateTime } from '@/lib/datetime';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { ReportStateChip } from './ReportStateChip';
import { CancelSealDialog, PERIODS, SealProgress, periodByValue, useSealPackage } from './useSealPackage';

type DetailTab = 'coverage' | 'reports' | 'history';

/** One register the package draws on, rolled up from the clauses it evidences. */
interface EvidenceReport {
  /** Row key — the register id when known, else its name. */
  id: string;
  name: string;
  href?: string;
  category?: ReportCategory;
  clauses: number;
  state: ComplianceClause['state'];
}

// The four coverage states: proven, partial, missing, then outside what IGA can evidence.
const COVERAGE_FILTERS: ComplianceClause['state'][] = ['evidenced', 'partial', 'notAvailable', 'outOfScope'];

// Package history filters: how a package was produced, and how it sealed.
const PACKAGE_TRIGGERS: SealedPackage['trigger'][] = ['Manual', 'Scheduled'];
const PACKAGE_SEALS: SealedPackage['state'][] = ['evidenced', 'partial', 'notEvidenced'];

/**
 * One framework: what it asks for, what we can show, and the artefact that proves it.
 *
 * Two tabs, not three. The screenshots had Coverage, Generate package and Package history,
 * where "Generate" was a whole tab holding one button and a list of the reports the
 * package would contain — a list the coverage matrix already shows, clause by clause, in
 * more detail. Sealing is an action, so it lives in the header as an action; the tab it
 * used to occupy was a page you had to visit to press a button.
 *
 * The reporting period sits above both tabs because it governs both: the matrix shows
 * coverage *for a window*, and the history lists packages sealed *over* windows. Putting it
 * inside a tab would make the same control mean something different depending on which tab
 * you were on.
 *
 * Built on `DetailShell`, the same frame every other detail page in the product uses — an
 * application, a policy, a request. This page had its own hand-rolled header with its own
 * back arrow, its own title size and its own action slot, which is how a product ends up
 * with five headers that are nearly the same. A framework is an entity with a name, a
 * badge, a description, an action and a tab strip; that is exactly what the shell is for.
 */
export function ComplianceFrameworkDetailView({ framework }: { framework: ComplianceFramework }) {
  const router = useRouter();
  const [tab, setTab] = React.useState<DetailTab>('reports');
  const [period, setPeriod] = React.useState('last-quarter');
  const [query, setQuery] = React.useState('');
  // Coverage is multi-select — a reader can look at Partial and Not evidenced together —
  // so it is a set of states, empty meaning "show every state".
  const [coverageStates, setCoverageStates] = React.useState<ComplianceClause['state'][]>([]);
  const [filterOpen, setFilterOpen] = React.useState(false);
  // Evidence reports and Package history each have their own search + filter.
  const [reportQuery, setReportQuery] = React.useState('');
  const [reportFilterOpen, setReportFilterOpen] = React.useState(false);
  const [reportSel, setReportSel] = React.useState<FilterSelection>({});
  const [historyQuery, setHistoryQuery] = React.useState('');
  const [historyFilterOpen, setHistoryFilterOpen] = React.useState(false);
  const [historySel, setHistorySel] = React.useState<FilterSelection>({});
  const [scopeModalOpen, setScopeModalOpen] = React.useState(false);

  useSetBreadcrumbs([
    { label: 'Reports', href: '/iga/reports' },
    { label: 'Compliance Reports', href: '/iga/reports?tab=compliance' },
    { label: framework.name },
  ]);

  const clauses = clausesForFramework(framework.id);
  const coverage = clauseCoverage(clauses);
  const window = periodByValue(period);

  /** A tile's click: the control index, narrowed to that one evidence status. */
  const showState = (state: ComplianceClause['state']) => {
    setTab('coverage');
    setQuery('');
    setCoverageStates([state]);
  };

  const scope = scopeOfEvidence(framework.name);

  const q = query.trim().toLowerCase();
  const shown = clauses.filter((c) => {
    if (coverageStates.length && !coverageStates.includes(c.state)) return false;
    if (!q) return true;
    return [c.clause, c.subClause, c.requirement, c.ref, c.evidencedBy]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  });

  // The seal (one at a time) and every package, this visit's first.
  const seal = useSealPackage(framework, clauses, window);
  const sealRunning = seal.running;
  const allPackages = seal.packages;
  const hq = historyQuery.trim().toLowerCase();
  const triggerSel = historySel.trigger ?? [];
  const sealSel = historySel.seal ?? [];
  const shownPackages = allPackages.filter((p) => {
    if (triggerSel.length && !triggerSel.includes(p.trigger)) return false;
    if (sealSel.length && !sealSel.includes(p.state)) return false;
    if (!hq) return true;
    return [p.id, p.generatedBy, p.trigger].some((v) => String(v).toLowerCase().includes(hq));
  });
  const historyFilterCount = triggerSel.length + sealSel.length;

  // The registers this package draws on — the report-level view the old "Generate"
  // tab carried, rolled up from the clauses each register evidences.
  const evidenceReports = React.useMemo<EvidenceReport[]>(() => {
    const map = new Map<string, { name: string; id?: string; states: ComplianceClause['state'][] }>();
    for (const c of clauses) {
      if (!c.evidencedBy) continue;
      const key = c.evidencedById ?? c.evidencedBy;
      const cur = map.get(key) ?? { name: c.evidencedBy, id: c.evidencedById, states: [] };
      cur.states.push(c.state);
      map.set(key, cur);
    }
    return [...map.values()].map((r) => {
      const meta = r.id ? OPERATIONAL_REPORTS.find((o) => o.id === r.id) : undefined;
      const allEvidenced = r.states.every((s) => s === 'evidenced');
      const allMissing = r.states.every((s) => s === 'notAvailable');
      return {
        id: r.id ?? r.name,
        name: r.name,
        href: meta?.href,
        category: meta?.category,
        clauses: r.states.length,
        state: allEvidenced ? 'evidenced' : allMissing ? 'notAvailable' : 'partial',
      };
    });
  }, [clauses]);

  // Evidence reports — search over name/category, filter by category and coverage.
  const reportCategories = [...new Set(evidenceReports.map((r) => r.category).filter(Boolean))] as ReportCategory[];
  const rq = reportQuery.trim().toLowerCase();
  const catSel = (reportSel.category ?? []) as ReportCategory[];
  const covSel = (reportSel.coverage ?? []) as ComplianceClause['state'][];
  const shownReports = evidenceReports.filter((r) => {
    if (catSel.length && (!r.category || !catSel.includes(r.category))) return false;
    if (covSel.length && !covSel.includes(r.state)) return false;
    if (!rq) return true;
    const cat = r.category ? REPORT_CATEGORY_LABEL[r.category] : '';
    return [r.name, cat].some((v) => v.toLowerCase().includes(rq));
  });
  const reportFilterCount = catSel.length + covSel.length;

  /* ------------------------------------------------------------ columns */

  // Parent clauses store "N/A" where a field does not apply. That is an empty cell, so it
  // reads as the same em dash as a missing register.
  const clauseCell = (value: string) =>
    value === 'N/A' ? <span className="text-text-tertiary">—</span> : value;

  const clauseColumns: Column<ComplianceClause>[] = [
    { id: 'clause', header: 'Clause', width: '9%', sortable: true, render: (c) => c.clause },
    { id: 'sub', header: 'Sub-clause', width: '9%', render: (c) => clauseCell(c.subClause) },
    {
      id: 'requirement',
      header: 'Requirement (Verbatim)',
      width: '38%',
      /*
        Wrapped, not truncated. Everywhere else in the product a long cell ellipsizes and
        gives the rest on hover; here the text is quoted from the published framework and
        an assessor reads it against their own copy. Half a requirement is not a shorter
        requirement, it is a different one.
      */
      wrap: true,
      render: (c) => <span className="text-body-sm text-text-primary">{c.requirement}</span>,
    },
    { id: 'ref', header: 'Ref', width: '7%', render: (c) => clauseCell(c.ref) },
    {
      id: 'evidencedBy',
      header: 'Evidenced By',
      width: '20%',
      wrap: true,
      render: (c) => {
        /*
          A bound register is only a link when it has a view behind it. Most of the
          catalog is still Coming soon, and a clause pointing at one of those would open
          the same 404 the hub's cards used to — worse here, because on this page a dead
          link reads as "the evidence is missing" rather than "the screen is not built".
        */
        const openable = c.evidencedById
          ? OPERATIONAL_REPORTS.find((r) => r.id === c.evidencedById)?.href
          : undefined;
        return c.evidencedBy ? (
          openable ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                router.push(openable);
              }}
              className="rounded-sm text-left text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              {c.evidencedBy}
            </button>
          ) : (
            <span className="text-body-sm text-text-primary">{c.evidencedBy}</span>
          )
        ) : (
          <span className="text-text-tertiary">—</span>
        );
      },
    },
    {
      id: 'state',
      header: 'Evidence Status',
      width: '17%',
      wrap: true,
      render: (c) => {
        const reason = gapReason(c);
        return (
          <span className="flex items-center gap-2">
            <ReportStateChip state={c.state} />
            {reason && (
              <Tooltip title={reason}>
                <span tabIndex={0} aria-label="Why This Is a Gap" className="inline-flex shrink-0 text-icon-subtle">
                  <ReportProblemOutlined sx={{ fontSize: 15 }} />
                </span>
              </Tooltip>
            )}
          </span>
        );
      },
    },
  ];

  const packageColumns: Column<SealedPackage>[] = [
    { id: 'id', header: 'Package ID', width: '16%', render: (p) => p.id },
    {
      id: 'period',
      header: 'Period Covered',
      width: '17%',
      render: (p) => `${formatDate(p.periodFrom)} – ${formatDate(p.periodTo)}`,
    },
    { id: 'sealed', header: 'Generated', width: '15%', sortable: true, render: (p) => formatDateTime(p.sealedAt) },
    { id: 'by', header: 'Generated By', width: '16%', render: (p) => p.generatedBy },
    { id: 'trigger', header: 'Trigger', width: '8%', render: (p) => p.trigger },
    {
      id: 'state',
      header: 'Outcome',
      width: '10%',
      wrap: true,
      // A package only carries a seal once it is ready.
      render: (p) =>
        (p.status ?? 'ready') === 'ready' ? <ReportStateChip state={p.state} /> : <span className="text-text-tertiary">—</span>,
    },
    {
      id: 'status',
      header: 'Status',
      width: '10%',
      wrap: true,
      render: (p) => <ReportStateChip state={p.status ?? 'ready'} />,
    },
    {
      id: 'artefact',
      header: 'Actions',
      width: '8%',
      align: 'right',
      wrap: true,
      render: (p) => {
        const ready = (p.status ?? 'ready') === 'ready';
        return (
          <Tooltip title={ready ? 'Download Package' : p.status === 'sealing' ? 'Available once generated' : 'Nothing to download'}>
            <span>
              <Button
                size="sm"
                variant="tertiary"
                iconOnly
                disabled={!ready}
                aria-label={`Download ${p.id}`}
                onClick={() => undefined}
              >
                <FileDownloadOutlined sx={{ fontSize: 18 }} />
              </Button>
            </span>
          </Tooltip>
        );
      },
    },
  ];

  const reportColumns: Column<EvidenceReport>[] = [
    {
      id: 'name',
      header: 'Report',
      width: '44%',
      sortable: true,
      value: (r) => r.name,
      // Plain text, not a link — the row opens the register when one exists (visual-language §5.1a).
      render: (r) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={r.name} size="s" kind="entity" />
          <span className="min-w-0 truncate text-body-sm-strong text-text-primary">{r.name}</span>
        </div>
      ),
    },
    {
      id: 'category',
      header: 'Category',
      width: '22%',
      wrap: true,
      render: (r) =>
        r.category ? (
          <StatusChip intent="neutral" dot={false} label={REPORT_CATEGORY_LABEL[r.category]} />
        ) : (
          <span className="text-text-tertiary">—</span>
        ),
    },
    {
      id: 'clauses',
      header: 'Clauses Evidenced',
      width: '18%',
      sortable: true,
      value: (r) => r.clauses,
      render: (r) => <span className="tabular-nums">{r.clauses}</span>,
    },
    {
      id: 'state',
      header: 'Coverage',
      width: '16%',
      wrap: true,
      render: (r) => <ReportStateChip state={r.state} />,
    },
  ];

  /* --------------------------------------------------------------- view */

  return (
    <>
      <DetailShell
        avatar={<Avatar name={framework.name} icon={<VerifiedUserOutlined />} size="md" />}
        title={framework.name}
        description={framework.description}
        chips={<StatusChip dot={false} intent="neutral" label={framework.version} />}
        actions={
          <>
            {/* One reporting period for the whole page: it drives the readiness summary,
                every tab, and the package Generate Package produces, so it sits beside that
                button and a reader cannot review one window and seal another. */}
            <div className="w-[340px]">
              <Select
                size="sm"
                ariaLabel="Reporting Period"
                value={period}
                onChange={setPeriod}
                options={PERIODS.map((p) => ({
                  value: p.value,
                  label: `${p.label} · ${formatDate(p.from)} – ${formatDate(p.to)}`,
                }))}
              />
            </div>
            {sealRunning ? (
              // One seal at a time: the running one has to finish or be canceled first.
              <Tooltip title="A package is being generated. Wait for it to finish, or cancel it.">
                <span>
                  <Button startIcon={<LockOutlined />} disabled>
                    Generate Package
                  </Button>
                </span>
              </Tooltip>
            ) : (
              <Button startIcon={<LockOutlined />} onClick={seal.start}>
                Generate Package
              </Button>
            )}
          </>
        }
        tabs={[
          { value: 'reports', label: 'Evidence Reports', count: evidenceReports.length },
          { value: 'coverage', label: 'Coverage & Controls', count: coverage.total },
          { value: 'history', label: 'Package History', count: allPackages.length },
        ]}
        tab={tab}
        onTab={(v) => setTab(v as DetailTab)}
        // The seal in progress (or just finished) holds on every tab, under the header.
        notice={seal.job ? <SealProgress seal={seal} framework={framework} /> : undefined}
      >
      {/* Readiness for the selected period, before any table: how many clauses are proven,
          and how many clauses fall in each evidence status. Each tile opens the control
          index narrowed to that status. */}
      <div className="mb-4 shrink-0">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile
            label="Evidenced"
            value={coverage.evidenced}
            tone="success"
            icon={<CheckCircleOutlined />}
            onClick={() => showState('evidenced')}
          />
          <StatTile
            label="Partial"
            value={coverage.partial}
            tone="warning"
            icon={<WarningAmberOutlined />}
            onClick={() => showState('partial')}
          />
          <StatTile
            label="Not Available"
            value={coverage.notAvailable}
            tone="danger"
            icon={<ErrorOutlineOutlined />}
            onClick={() => showState('notAvailable')}
          />
          <StatTile
            label="Outside IGA Scope"
            value={coverage.outOfScope}
            tone="neutral"
            icon={<RemoveCircleOutlineOutlined />}
            onClick={() => showState('outOfScope')}
          />
        </div>
      </div>

      <InfoBanner
        className="mb-3 shrink-0"
        title="Scope and Limitations"
        description={scope.summary}
        action={
          <Button variant="secondary" size="xs" onClick={() => setScopeModalOpen(true)}>
            Know More
          </Button>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col">
        {tab === 'coverage' ? (
          <>
            {/* Search and the evidence-status filter. The reporting period is in the
                page header, since it governs every tab and the seal. */}
            <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
              <div className="w-full sm:w-[280px]">
                <Input
                  size="sm"
                  placeholder="Search clause, requirement or report e.g. 3.3.5"
                  aria-label="Search clause, requirement or report"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                />
              </div>

              {/* The count is the evidence statuses in play. */}
              <FilterButton count={coverageStates.length} onClick={() => setFilterOpen(true)} />
            </div>

            <div className="min-h-0 flex-1">
              <DataTable
                fillHeight
                columns={clauseColumns}
                rows={shown}
                emptyTitle="No Clause Matches"
                emptyMessage="Clear the filter or the search to see the full control index."
              />
            </div>
          </>
        ) : tab === 'reports' ? (
          <>
            <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
              <div className="w-full sm:w-[280px]">
                <Input
                  size="sm"
                  placeholder="Search by name e.g. SoD Breaches Report"
                  aria-label="Search Reports"
                  value={reportQuery}
                  onChange={(e) => setReportQuery(e.target.value)}
                  startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                />
              </div>
              <FilterButton count={reportFilterCount} onClick={() => setReportFilterOpen(true)} />
            </div>

            <div className="min-h-0 flex-1">
              <DataTable
                fillHeight
                columns={reportColumns}
                rows={shownReports}
                onRowClick={(r) => {
                  if (r.href) router.push(r.href);
                }}
                emptyTitle={evidenceReports.length === 0 ? 'No Reports Bound Yet' : 'No Reports Match'}
                emptyMessage={
                  evidenceReports.length === 0
                    ? 'A register appears here once a clause on Coverage & Controls is evidenced by it.'
                    : 'Clear the search or the filter to see every evidence report.'
                }
              />
            </div>
          </>
        ) : (
          <>
            <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
              <div className="w-full sm:w-[280px]">
                <Input
                  size="sm"
                  placeholder="Search package ID or author e.g. Amelia Ford"
                  aria-label="Search Packages"
                  value={historyQuery}
                  onChange={(e) => setHistoryQuery(e.target.value)}
                  startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                />
              </div>
              <FilterButton count={historyFilterCount} onClick={() => setHistoryFilterOpen(true)} />
            </div>

            <div className="min-h-0 flex-1">
              <DataTable
                fillHeight
                columns={packageColumns}
                rows={shownPackages}
                emptyTitle={allPackages.length === 0 ? 'Nothing Generated Yet' : 'No Packages Match'}
                emptyMessage={
                  allPackages.length === 0
                    ? 'Generate a package to file evidence for a window, or put it on a schedule.'
                    : 'Clear the search or the filter to see every package.'
                }
              />
            </div>
          </>
        )}
      </div>
      </DetailShell>

      {/* Evidence status, multi-select: leave it empty to see every clause. */}
      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter"
        subtitle="Narrow the control index by evidence status."
        groups={[
          {
            id: 'coverage',
            label: 'Coverage',
            optionHeader: 'Evidence Status',
            options: COVERAGE_FILTERS.map((s) => ({ id: s, label: REPORT_STATE[s].label })),
          },
        ]}
        value={{ coverage: coverageStates }}
        onApply={(next: FilterSelection) => {
          setCoverageStates((next.coverage ?? []) as ComplianceClause['state'][]);
        }}
        // No footer status: the applied filters are legible from the rail counts and the
        // table itself, so the resolved window and state count would only repeat them.
        renderStatus={() => null}
      />

      <FilterDrawer
        open={reportFilterOpen}
        onClose={() => setReportFilterOpen(false)}
        title="Filter Reports"
        subtitle="Narrow the evidence reports by category and coverage."
        groups={[
          {
            id: 'category',
            label: 'Category',
            optionHeader: 'Category',
            options: reportCategories.map((c) => ({ id: c, label: REPORT_CATEGORY_LABEL[c] })),
          },
          {
            id: 'coverage',
            label: 'Coverage',
            optionHeader: 'Coverage',
            options: COVERAGE_FILTERS.map((s) => ({ id: s, label: REPORT_STATE[s].label })),
          },
        ]}
        value={reportSel}
        onApply={setReportSel}
        renderStatus={(staged) => {
          const cats = (staged.category ?? []) as ReportCategory[];
          const covs = (staged.coverage ?? []) as ComplianceClause['state'][];
          const n = evidenceReports.filter(
            (r) =>
              (!cats.length || (r.category && cats.includes(r.category))) &&
              (!covs.length || covs.includes(r.state)),
          ).length;
          return `${n} report${n === 1 ? '' : 's'}`;
        }}
      />

      <FilterDrawer
        open={historyFilterOpen}
        onClose={() => setHistoryFilterOpen(false)}
        title="Filter Packages"
        subtitle="Narrow the packages by how they were produced and their outcome."
        groups={[
          {
            id: 'trigger',
            label: 'Trigger',
            optionHeader: 'How It Was Produced',
            options: PACKAGE_TRIGGERS.map((t) => ({ id: t, label: t })),
          },
          {
            id: 'seal',
            label: 'Outcome',
            optionHeader: 'Outcome',
            options: PACKAGE_SEALS.map((s) => ({ id: s, label: REPORT_STATE[s].label })),
          },
        ]}
        value={historySel}
        onApply={setHistorySel}
        renderStatus={(staged) => {
          const trig = staged.trigger ?? [];
          const seals = staged.seal ?? [];
          const n = allPackages.filter(
            (p) => (!trig.length || trig.includes(p.trigger)) && (!seals.length || seals.includes(p.state)),
          ).length;
          return `${n} package${n === 1 ? '' : 's'}`;
        }}
      />

      <CancelSealDialog seal={seal} />

      <Modal
        open={scopeModalOpen}
        onClose={() => setScopeModalOpen(false)}
        title="Scope and Limitations"
        subtitle={framework.name}
        width={560}
        footer={<Button onClick={() => setScopeModalOpen(false)}>Close</Button>}
      >
        <p className="text-body-sm leading-relaxed text-text-secondary">{scope.full}</p>
      </Modal>
    </>
  );
}
