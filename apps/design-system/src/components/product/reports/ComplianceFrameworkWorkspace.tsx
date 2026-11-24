'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import ArticleOutlined from '@mui/icons-material/ArticleOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import {
  Avatar,
  Button,
  CopyValue,
  DataTable,
  Drawer,
  EmptyState,
  IconTile,
  InfoBanner,
  InfoRow,
  InfoRowGroup,
  Input,
  Modal,
  FilterButton,
  FilterDrawer,
  PeriodPicker,
  Tabs,
  StackedBar,
  StatusChip,
  TextAction,
  Tooltip,
  type Column,
  type FilterSelection,
  type PeriodValue,
} from '@ds/components';
import { DetailShell } from '@/components/product/directory';
import {
  OPERATIONAL_REPORTS,
  REPORT_CATEGORY_LABEL,
  REPORT_STATE,
  clausesForFramework,
  gapReason,
  scopeOfEvidence,
  sealOutcome,
  type ComplianceClause,
  type ComplianceFramework,
  type ReportCategory,
  type SealedPackage,
} from '@/data/reports';
import { formatDate, formatDateTime } from '@/lib/datetime';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { ReportStateChip } from './ReportStateChip';
import { CancelSealDialog, PERIODS, SealProgress, periodByValue, useSealPackage } from './useSealPackage';

type ClauseState = ComplianceClause['state'];

/** The statuses a requirement can be in, in reading order: proven, partial, missing, outside IGA. */
const STATES: ClauseState[] = ['evidenced', 'partial', 'notAvailable', 'outOfScope'];

/** What the package seal means, on the info icon beside it. */
const OUTCOME_HELP =
  'The seal a package generated now for this period would carry. Evidenced when every requirement IGA ' +
  'can answer is evidenced, Partial when only some are, Not Evidenced when none are. Requirements marked ' +
  'Not Evidenced by IGA do not count.';

/** The bar's colour per status — graphical fills, so the fill/solid roles, not text roles. */
const BAR: Partial<Record<ClauseState, string>> = {
  evidenced: 'var(--ds-color-status-success-fill)',
  partial: 'var(--ds-color-status-warning-solid)',
  notAvailable: 'var(--ds-color-status-danger-solid)',
};

interface Section {
  head: ComplianceClause;
  rows: ComplianceClause[];
}

/** One report the package draws on, and whether it goes in. */
interface PackageReport {
  id: string;
  name: string;
  category?: ReportCategory;
  /** How many requirements it evidences. */
  requirements: number;
  included: boolean;
}

/**
 * A compliance framework page, laid out in the order the job is done:
 *
 * 1. Scope and limitations, so the reader knows what a package is before trusting it.
 * 2. The reporting period, the one input everything below is read for.
 * 3. Coverage at a glance (a donut of the evidence statuses) beside the two things a
 *    reader comes to do: download the last package, or generate a new one.
 * 4. Detail in tabs: every requirement, the reports the package will hold, and the
 *    packages generated so far.
 */
export function ComplianceFrameworkWorkspace({
  framework,
  layout = 'v2',
}: {
  framework: ComplianceFramework;
  /** v2: coverage card above the tabs. v3: tabs on the left, coverage and Generate docked on the right. */
  layout?: 'v2' | 'v3';
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<'coverage' | 'reports' | 'history'>('coverage');
  const [periodValue, setPeriodValue] = React.useState<PeriodValue>(() => {
    const p = periodByValue('last-quarter');
    return { preset: p.value, from: p.from, to: p.to };
  });
  const [stateFilter, setStateFilter] = React.useState<ClauseState[]>([]);
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [reportQuery, setReportQuery] = React.useState('');
  const [reportSel, setReportSel] = React.useState<FilterSelection>({});
  const [reportFilterOpen, setReportFilterOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [scopeOpen, setScopeOpen] = React.useState(false);
  const [v3State, setV3State] = React.useState<ClauseState | null>(null);
  const [collapsed, setCollapsed] = React.useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [historyQuery, setHistoryQuery] = React.useState('');
  const [historyOpen, setHistoryOpen] = React.useState(false);

  useSetBreadcrumbs([
    { label: 'Reports', href: '/iga/reports' },
    { label: 'Compliance Reports', href: '/iga/reports?tab=compliance' },
    { label: framework.name },
  ]);

  const period = periodValue.preset
    ? periodByValue(periodValue.preset)
    : { value: 'custom', label: 'Custom Range', from: periodValue.from, to: periodValue.to };
  const clauses = clausesForFramework(framework.id);
  const seal = useSealPackage(framework, clauses, period);
  const scope = scopeOfEvidence(framework.name);
  const outcome = sealOutcome(clauses);

  // Section headings ("3.3.5 Identity and Access Management") carry no requirement of their
  // own, so they are headings here, never rows with a status.
  const sections = React.useMemo<Section[]>(
    () =>
      clauses
        .filter((c) => c.subClause === 'N/A')
        .map((head) => ({
          head,
          rows: clauses.filter((c) => c.subClause !== 'N/A' && c.clause.startsWith(`${head.clause}.`)),
        })),
    [clauses],
  );
  const requirements = sections.flatMap((s) => s.rows);
  const count = (state: ClauseState) => requirements.filter((r) => r.state === state).length;
  const inScope = requirements.length - count('outOfScope');
  const readyPct = inScope ? Math.round((count('evidenced') / inScope) * 100) : 0;

  // What the package will hold: every report behind a requirement, in unless nothing it
  // covers is available for the period.
  const packageReports = React.useMemo<PackageReport[]>(() => {
    const map = new Map<string, { name: string; id?: string; states: ClauseState[] }>();
    for (const c of requirements) {
      if (!c.evidencedBy) continue;
      const key = c.evidencedById ?? c.evidencedBy;
      const cur = map.get(key) ?? { name: c.evidencedBy, id: c.evidencedById, states: [] };
      cur.states.push(c.state);
      map.set(key, cur);
    }
    return [...map.values()].map((r) => ({
      id: r.id ?? r.name,
      name: r.name,
      category: r.id ? OPERATIONAL_REPORTS.find((o) => o.id === r.id)?.category : undefined,
      requirements: r.states.length,
      included: !r.states.every((s) => s === 'notAvailable'),
    }));
  }, [requirements]);
  const included = packageReports.filter((r) => r.included);
  const latest = seal.packages.find((p) => (p.status ?? 'ready') === 'ready');
  const reportCategories = [...new Set(packageReports.map((r) => r.category).filter(Boolean))] as ReportCategory[];
  const catSel = (reportSel.category ?? []) as ReportCategory[];
  const inSel = (reportSel.inPackage ?? []) as string[];
  const reportMatches = (r: PackageReport, cats: ReportCategory[], ins: string[]) =>
    (!cats.length || (r.category !== undefined && cats.includes(r.category))) &&
    (!ins.length || ins.includes(r.included ? 'included' : 'omitted'));
  const rq = reportQuery.trim().toLowerCase();
  const shownReports = packageReports.filter(
    (r) => reportMatches(r, catSel, inSel) && (!rq || r.name.toLowerCase().includes(rq)),
  );

  const q = query.trim().toLowerCase();
  const matches = (c: ComplianceClause) =>
    (stateFilter.length === 0 || stateFilter.includes(c.state)) &&
    (!q ||
      [c.clause, c.subClause, c.requirement, c.ref, c.evidencedBy]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)));
  const shown = requirements.filter(matches);

  // "Evidence Coverage" with the seal a package would carry now, and what that seal means.
  const coverageHeading = (
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="text-h5 text-text-primary">Evidence Coverage</h2>
      <ReportStateChip state={outcome} />
      <Tooltip
        title={OUTCOME_HELP}
      >
        <span tabIndex={0} aria-label="About the Expected Package Outcome" className="inline-flex text-icon-subtle">
          <InfoOutlined sx={{ fontSize: 16 }} />
        </span>
      </Tooltip>
    </div>
  );

  // `confirm`: open the review popup instead of starting straight away (V3).
  const generateButton = (full: boolean, confirm = false) =>
    seal.running ? (
      <Tooltip title="A package is being generated. Wait for it to finish, or cancel it.">
        <span className={full ? 'block' : undefined}>
          <Button fullWidth={full} startIcon={<Inventory2Outlined sx={{ fontSize: 18 }} />} disabled>
            Generate Package
          </Button>
        </span>
      </Tooltip>
    ) : (
      <Button
        fullWidth={full}
        startIcon={<Inventory2Outlined sx={{ fontSize: 18 }} />}
        onClick={confirm ? () => setConfirmOpen(true) : seal.start}
      >
        Generate Package
      </Button>
    );

  // V3 -------------------------------------------------------------------------------
  const v3Shown = requirements.filter(
    (c) =>
      (!v3State || c.state === v3State) &&
      (!q ||
        [c.clause, c.subClause, c.requirement, c.ref, c.evidencedBy]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))),
  );
  const v3Sections = sections
    .map((sec) => ({ ...sec, rows: sec.rows.filter((row) => v3Shown.includes(row)) }))
    .filter((sec) => sec.rows.length > 0);
  const differentPeriod = latest && (latest.periodFrom !== period.from || latest.periodTo !== period.to);

  const coverageV3 = (
    <section aria-labelledby="requirements-heading">
      <h2 id="requirements-heading" className="mb-3 text-h5 text-text-primary">
        Requirements and Evidence ({requirements.length})
      </h2>
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-[260px]">
          <Input
            size="sm"
            placeholder="Search requirements e.g. 4.b.6"
            aria-label="Search Requirements"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
      </div>

      {v3Sections.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            icon={<SearchOutlined />}
            title="No Matching Requirements"
            description="Clear the search to see every requirement."
          />
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          {v3Sections.map((sec) => {
            // A search opens every group, so a match is never hidden in a closed one.
            const open = Boolean(q) || !collapsed.includes(sec.head.id);
            const done = sec.rows.filter((row) => row.state === 'evidenced').length;
            return (
              <section
                key={sec.head.id}
                aria-label={`${sec.head.clause} ${sec.head.requirement}`}
                className="overflow-hidden rounded-xl border border-border bg-surface"
              >
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() =>
                    setCollapsed((c) => (c.includes(sec.head.id) ? c.filter((x) => x !== sec.head.id) : [...c, sec.head.id]))
                  }
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-caption tabular-nums text-text-tertiary">Clause {sec.head.clause}</span>
                    <span className="block truncate text-body-strong text-text-primary">{sec.head.requirement}</span>
                  </span>
                  <span className="shrink-0 text-body-sm text-text-secondary">
                    <span className="text-body-sm-strong tabular-nums text-text-primary">{done}</span> of {sec.rows.length}{' '}
                    evidenced
                  </span>
                  {/* Same as the DS FormSection: a down chevron on the right that flips when open. */}
                  <KeyboardArrowDownRounded
                    sx={{ fontSize: 20 }}
                    className={['shrink-0 text-icon transition-transform duration-200', open ? 'rotate-180' : ''].join(' ')}
                    aria-hidden
                  />
                </button>
                {open && (
                  <ul className="space-y-2 px-3 pb-3">
                    {sec.rows.map((c) => (
                      <RequirementRow key={c.id} clause={c} onOpen={(href) => router.push(href)} />
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </section>
  );

  // Two jobs, two sections, each with its action beside the facts it acts on:
  // make a new package for the selected period, or take the latest one.
  const packageCard = (
    <section aria-label="Packages" className="overflow-hidden rounded-xl border border-border bg-surface">
      {/* 1. New package: the heading, the action, then the small print that qualifies it. */}
      <div className="p-4">
        <h2 className="text-body-strong text-text-primary">New Package</h2>
        <p className="mt-0.5 text-body-sm text-text-secondary">Seal the evidence for the selected period.</p>
        {seal.job && (
          <div className="mt-4">
            <SealProgress seal={seal} framework={framework} stacked bare detail={`${included.length} reports`} />
          </div>
        )}
        {!seal.running && <div className="mt-4">{generateButton(true, true)}</div>}
        <p className="mt-3 text-caption text-text-secondary">
          Supports your own assessment. It does not certify compliance.{' '}
          <button
            type="button"
            onClick={() => setScopeOpen(true)}
            className="p-0 rounded-sm text-caption-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            Scope and Limitations
          </button>
        </p>
      </div>

      {/* 2. Latest package: which one, its facts, and the one thing to do with it. */}
      <div className="border-t border-border p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-body-strong text-text-primary">Latest Package</h2>
          {latest && <ReportStateChip state={latest.state} />}
        </div>
        {latest ? (
          <>
            <div className="mt-0.5">
              <CopyValue value={latest.id} label="Package ID" textClassName="text-body-sm tabular-nums text-text-secondary" />
            </div>
            <dl className="mt-3 space-y-2 text-body-sm">
              <div className="grid grid-cols-[84px_minmax(0,1fr)] gap-2">
                <dt className="text-text-secondary">Period</dt>
                <dd className="flex min-w-0 items-center gap-1.5 text-text-primary">
                  <span className="truncate">
                    {formatDate(latest.periodFrom)} – {formatDate(latest.periodTo)}
                  </span>
                  {differentPeriod && (
                    <Tooltip
                      title={`Not the selected period (${formatDate(period.from)} – ${formatDate(period.to)}). Generate a new package to cover it.`}
                    >
                      <span tabIndex={0} aria-label="Different Period" className="inline-flex shrink-0 text-[var(--ds-color-status-warning-fg)]">
                        <ReportProblemOutlined sx={{ fontSize: 16 }} />
                      </span>
                    </Tooltip>
                  )}
                </dd>
              </div>
              <div className="grid grid-cols-[84px_minmax(0,1fr)] gap-2">
                <dt className="text-text-secondary">Sealed</dt>
                <dd className="truncate text-text-primary">{formatDateTime(latest.sealedAt)}</dd>
              </div>
              <div className="grid grid-cols-[84px_minmax(0,1fr)] gap-2">
                <dt className="text-text-secondary">Generated By</dt>
                <dd className="truncate text-text-primary" title={latest.generatedBy}>
                  {latest.generatedBy}
                </dd>
              </div>
            </dl>
            <div className="mt-4">
              <Button variant="secondary" size="sm" fullWidth startIcon={<FileDownloadOutlined sx={{ fontSize: 18 }} />}>
                Download
              </Button>
            </div>
          </>
        ) : (
          <p className="mt-0.5 text-body-sm text-text-secondary">No package generated yet.</p>
        )}
        <div className="mt-3 flex justify-center">
          <TextAction icon={<HistoryOutlined />} onClick={() => setHistoryOpen(true)}>
            View All Packages ({seal.packages.length})
          </TextAction>
        </div>
      </div>
    </section>
  );

  const periodPicker = (
    <PeriodPicker
      presets={PERIODS.filter((p) => p.value !== 'this-quarter')}
      value={periodValue}
      onChange={setPeriodValue}
      max="2026-09-16"
    />
  );


  const detail = (
    <>
    {/* 4. Detail: one switch for what the area below shows. */}
    <Tabs
      items={[
        { value: 'coverage', label: 'Coverage and Controls', count: requirements.length },
        { value: 'reports', label: 'Reports Included', count: included.length },
        { value: 'history', label: 'Package History', count: seal.packages.length },
      ]}
      value={tab}
      onChange={(v) => setTab(v as typeof tab)}
      aria-label="Framework Details"
    />

    <div className="pt-4">
      {tab === 'coverage' && (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <div className="w-full sm:w-[280px]">
              <Input
                size="sm"
                placeholder="Search requirements e.g. 4.b.6"
                aria-label="Search Requirements"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
            <FilterButton count={stateFilter.length} onClick={() => setFilterOpen(true)} />
          </div>
          <RequirementsTable rows={shown} compact={layout === 'v3'} onOpen={(href) => router.push(href)} />
        </>
      )}

      {tab === 'reports' && (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <div className="w-full sm:w-[280px]">
              <Input
                size="sm"
                placeholder="Search reports e.g. Access Assignment Register"
                aria-label="Search Reports"
                value={reportQuery}
                onChange={(e) => setReportQuery(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
            <FilterButton count={catSel.length + inSel.length} onClick={() => setReportFilterOpen(true)} />
          </div>
          <ReportsIncludedTable reports={shownReports} />
        </>
      )}

      {tab === 'history' && <PackageHistoryTable packages={seal.packages} />}
    </div>
    </>
  );


  // The coverage card: title with the seal, the ring, and the scope note as its footer.
  // V3 leaves out the action, which lives in its package card.
  const coverageCard = (withAction: boolean) => (
    <section aria-label="Coverage" className="mb-5 overflow-hidden rounded-xl border border-border bg-surface">
      <div className="p-5">
        {/* Header: the title with the seal a package would carry, and the one action. */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          {coverageHeading}
          {withAction && generateButton(false)}
        </div>

        {/* The package being generated, under the button that started it. */}
        {withAction && seal.job && (
          <div className="mt-4">
            <SealProgress seal={seal} framework={framework} />
          </div>
        )}

        {/* The figure, then one line showing how it splits, its legend carrying the counts. */}
        <p className="mt-5 flex items-baseline gap-2 text-text-primary">
          <span className="text-h2 tabular-nums">{readyPct}%</span>
          <span className="text-body text-text-secondary">Covered</span>
        </p>
        <StackedBar
          size="sm"
          className="mt-3"
          ariaLabel={`${readyPct}% covered: ${count('evidenced')} of ${inScope} requirements evidenced`}
          segments={STATES.map((st) => ({
            label: REPORT_STATE[st].label,
            value: count(st),
            color: st === 'outOfScope' ? 'var(--ds-color-border-strong)' : (BAR[st] as string),
          }))}
        />
      </div>

      {/* Scope, as a quiet footnote to the figure it qualifies rather than an alert.
          V3 carries it in the package card instead, next to Generate Package. */}
      {withAction && (
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border-subtle bg-subtle px-5 py-3">
        <p className="flex min-w-0 items-center gap-2 text-body-sm text-text-secondary">
          <InfoOutlined sx={{ fontSize: 16 }} className="shrink-0 text-icon-subtle" aria-hidden />
          <span className="truncate">{scope.summary}</span>
        </p>
        <TextAction icon={<ArticleOutlined />} onClick={() => setScopeOpen(true)}>
          Scope and Limitations
        </TextAction>
      </div>
      )}
    </section>
  );

  return (
    <>
      <DetailShell
        avatar={<Avatar name={framework.name} icon={<VerifiedUserOutlined />} size="md" />}
        title={framework.name}
        description={framework.description}
      >
        {layout === 'v3' ? (
          // The header stays put; everything below scrolls. Main column on the left, the
          // package card beside it, a card that stays in view while the main column scrolls.
          <div className="ds-scroll -mx-8 -mb-5 min-h-0 flex-1 overflow-y-auto px-8 pb-5">
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="min-w-0">
                {/* The period governs every figure below and the next package, so it leads. */}
                <div className="mb-5">{periodPicker}</div>
                {coverageCard(false)}
                {coverageV3}
              </div>
              {/* Stays in view while the requirements scroll past. */}
              <div className="min-w-0 lg:sticky lg:top-0">{packageCard}</div>
            </div>
          </div>
        ) : (
          <div className="ds-scroll -mx-8 -mb-5 min-h-0 flex-1 overflow-y-auto px-8 pb-5">
            {/* 2. The window everything below is read for. */}
            <div className="mb-5">
              {periodPicker}
            </div>

            {/* 3. Coverage at a glance, the two things a reader comes to do, and the scope note. */}
            {coverageCard(true)}

            {detail}
          </div>
        )}
      </DetailShell>

      <CancelSealDialog seal={seal} />

      {/* Review before generating: the period, the seal it will carry, and every report going in. */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        icon={<Inventory2Outlined />}
        title="Generate Package"
        subtitle="Review what the package will contain before it is sealed."
        width={560}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              startIcon={<Inventory2Outlined sx={{ fontSize: 18 }} />}
              onClick={() => {
                setConfirmOpen(false);
                seal.start();
              }}
            >
              Generate Package
            </Button>
          </>
        }
      >
        {/* What the package is: the DS label-and-value rows. */}
        <InfoRowGroup icons={false}>
          <InfoRow label="Period" value={`${formatDate(period.from)} – ${formatDate(period.to)}`} />
          <InfoRow label="Expected Seal" value={<ReportStateChip state={outcome} />} valueWrap />
          <InfoRow label="Requirements Evidenced" value={`${count('evidenced')} of ${inScope}`} />
        </InfoRowGroup>

        {/* What goes in: one line per report. */}
        <h3 className="mb-3 mt-5 text-body-sm-strong text-text-primary">Reports Included ({included.length})</h3>
        <ul className="divide-y divide-border-subtle rounded-lg border border-border">
          {included.map((rep) => (
            <li key={rep.id} className="flex items-center gap-3 px-3 py-2.5">
              <Avatar name={rep.name} size="s" kind="entity" />
              <span className="min-w-0 flex-1 truncate text-body-sm-medium text-text-primary">{rep.name}</span>
              <span className="shrink-0 text-caption tabular-nums text-text-secondary">
                {rep.requirements} {rep.requirements === 1 ? 'requirement' : 'requirements'}
              </span>
              {rep.category && (
                <span className="w-[72px] shrink-0 text-right">
                  <StatusChip intent="neutral" dot={false} label={REPORT_CATEGORY_LABEL[rep.category]} />
                </span>
              )}
            </li>
          ))}
        </ul>
      </Modal>

      <Drawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Package History"
        subtitle={`Every package generated for ${framework.name}.`}
        width={960}
      >
        <div className="mb-3 w-full sm:w-[280px]">
          <Input
            size="sm"
            placeholder="Search packages e.g. PKG-1B84"
            aria-label="Search Packages"
            value={historyQuery}
            onChange={(e) => setHistoryQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        <PackageHistoryTable
          packages={seal.packages.filter((pk) => {
            const hq = historyQuery.trim().toLowerCase();
            return (
              !hq ||
              [pk.id, pk.generatedBy, pk.trigger, formatDate(pk.periodFrom), formatDate(pk.periodTo), formatDateTime(pk.sealedAt)]
                .join(' ')
                .toLowerCase()
                .includes(hq)
            );
          })}
        />
      </Drawer>

      <FilterDrawer
        open={reportFilterOpen}
        onClose={() => setReportFilterOpen(false)}
        title="Filter Reports"
        subtitle="Narrow the reports by category and whether they are in the package."
        groups={[
          {
            id: 'category',
            label: 'Category',
            optionHeader: 'Category',
            options: reportCategories.map((c) => ({ id: c, label: REPORT_CATEGORY_LABEL[c] })),
          },
          {
            id: 'inPackage',
            label: 'In Package',
            optionHeader: 'In Package',
            options: [
              { id: 'included', label: 'Included' },
              { id: 'omitted', label: 'Omitted' },
            ],
          },
        ]}
        value={reportSel}
        onApply={setReportSel}
        renderStatus={(staged) => {
          const n = packageReports.filter((r) =>
            reportMatches(r, (staged.category ?? []) as ReportCategory[], (staged.inPackage ?? []) as string[]),
          ).length;
          return `${n} report${n === 1 ? '' : 's'}`;
        }}
      />

      {/* Evidence status, multi-select: leave it empty to see every requirement. */}
      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter"
        subtitle="Narrow the requirements by evidence status."
        groups={[
          {
            id: 'state',
            label: 'Evidence Status',
            optionHeader: 'Evidence Status',
            options: STATES.map((st) => ({ id: st, label: REPORT_STATE[st].label })),
          },
        ]}
        value={{ state: stateFilter }}
        onApply={(next: FilterSelection) => setStateFilter((next.state ?? []) as ClauseState[])}
        renderStatus={() => null}
      />

      <Modal
        open={scopeOpen}
        onClose={() => setScopeOpen(false)}
        title="Scope and Limitations"
        subtitle={framework.name}
        width={560}
        footer={<Button onClick={() => setScopeOpen(false)}>Close</Button>}
      >
        <p className="text-body-sm leading-relaxed text-text-secondary">{scope.full}</p>
      </Modal>
    </>
  );
}

/** Every requirement as one row, the same columns as the control index on V1. */
function RequirementsTable({
  rows,
  compact = false,
  onOpen,
}: {
  rows: ComplianceClause[];
  /** One Reference column (sub-clause over clause) for a narrow column. */
  compact?: boolean;
  onOpen: (href: string) => void;
}) {
  const cell = (value: string) => (value === 'N/A' ? <span className="text-text-tertiary">—</span> : value);
  const columns: Column<ComplianceClause>[] = [
    { id: 'clause', header: 'Clause', width: '9%', sortable: true, render: (c) => c.clause },
    { id: 'sub', header: 'Sub-clause', width: '11%', render: (c) => cell(c.subClause) },
    {
      id: 'requirement',
      header: 'Requirement (Verbatim)',
      width: '34%',
      // One line; the full text is on hover.
      render: (c) => (
        <Tooltip title={c.requirement}>
          <span className="block truncate text-body-sm text-text-primary">{c.requirement}</span>
        </Tooltip>
      ),
    },
    {
      id: 'evidencedBy',
      header: 'Evidenced By',
      width: '29%',
      // The evidence ID first, so it never truncates, then the report name on one line.
      render: (c) => {
        const href = c.evidencedById ? OPERATIONAL_REPORTS.find((r) => r.id === c.evidencedById)?.href : undefined;
        if (!c.evidencedBy) return <span className="text-text-tertiary">—</span>;
        const id = c.ref && c.ref !== 'N/A' ? c.ref : null;
        return (
          <span className="flex min-w-0 items-baseline gap-2" title={id ? `${id} · ${c.evidencedBy}` : c.evidencedBy}>
            {id && <span className="shrink-0 text-body-sm tabular-nums text-text-secondary">{id}</span>}
            {href ? (
              <button
                type="button"
                onClick={() => onOpen(href)}
                className="min-w-0 truncate rounded-sm text-left text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
              >
                {c.evidencedBy}
              </button>
            ) : (
              <span className="min-w-0 truncate text-body-sm text-text-primary">{c.evidencedBy}</span>
            )}
          </span>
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
  const reference: Column<ComplianceClause> = {
    id: 'reference',
    header: 'Reference',
    width: '13%',
    wrap: true,
    render: (c) => (
      <span className="block">
        <span className="block text-body-sm-medium tabular-nums text-text-primary">{c.subClause}</span>
        <span className="block text-caption tabular-nums text-text-tertiary">{c.clause}</span>
      </span>
    ),
  };
  const shownColumns = compact
    ? [
        reference,
        ...columns
          .filter((col) => !['clause', 'sub'].includes(col.id))
          .map((col) =>
            col.id === 'requirement'
              ? { ...col, width: '35%' }
              : col.id === 'evidencedBy'
                ? { ...col, width: '30%' }
                : { ...col, width: '22%' },
          ),
      ]
    : columns;
  return (
    <DataTable
      layout="fixed"
      columns={shownColumns}
      rows={rows}
      emptyTitle="No Matching Requirements"
      emptyMessage="Clear the status filter or the search to see every requirement."
    />
  );
}

/**
 * One requirement in the V3 list, as a grey card inside its clause group:
 * reference and status, the requirement verbatim, then the evidence that answers it
 * (a white row: the report, its evidence ID, and why it falls short when it does).
 */
function RequirementRow({ clause, onOpen }: { clause: ComplianceClause; onOpen: (href: string) => void }) {
  const reason = gapReason(clause);
  const href = clause.evidencedById ? OPERATIONAL_REPORTS.find((r) => r.id === clause.evidencedById)?.href : undefined;
  return (
    <li className="rounded-lg bg-subtle p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-baseline gap-2 tabular-nums">
          <span className="text-body-sm-strong text-text-primary">{clause.subClause}</span>
          <span className="text-caption text-text-tertiary">{clause.clause}</span>
        </p>
        <ReportStateChip state={clause.state} />
      </div>

      {/* Verbatim and wrapped: an assessor reads it against their own copy. */}
      <p className="mt-1.5 text-body-sm text-text-primary">{clause.requirement}</p>

      <div className="mt-3 rounded-md border border-border bg-surface">
        <div className="flex items-center gap-3 px-3 py-2.5">
          <IconTile icon={<DescriptionOutlined />} size="sm" tone={clause.evidencedBy ? 'brand' : 'neutral'} />
          <div className="min-w-0 flex-1">
            {clause.evidencedBy ? (
              <>
                {href ? (
                  <button
                    type="button"
                    onClick={() => onOpen(href)}
                    className="p-0 block max-w-full truncate rounded-sm text-left text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                  >
                    {clause.evidencedBy}
                  </button>
                ) : (
                  <span className="block truncate text-body-sm-medium text-text-primary">{clause.evidencedBy}</span>
                )}
                <span className="block text-caption tabular-nums text-text-tertiary">
                  {clause.ref !== 'N/A' ? `Report ID: ${clause.ref}` : 'Report'}
                </span>
              </>
            ) : (
              <span className="block text-body-sm text-text-secondary">
                {clause.state === 'outOfScope' ? 'Evidence comes from systems outside IGA.' : 'No report covers this requirement yet.'}
              </span>
            )}
          </div>
          {/* Why this evidence falls short, one hover away. */}
          {reason && (
            <Tooltip title={reason}>
              <span tabIndex={0} aria-label="Why This Is a Gap" className="inline-flex shrink-0 text-icon-subtle">
                <ReportProblemOutlined sx={{ fontSize: 18 }} />
              </span>
            </Tooltip>
          )}
        </div>
      </div>
    </li>
  );
}

/** The reports the package draws on, and whether each goes in for this period. */
function ReportsIncludedTable({ reports }: { reports: PackageReport[] }) {
  const columns: Column<PackageReport>[] = [
    {
      id: 'name',
      header: 'Report',
      width: '36%',
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar name={r.name} size="sm" />
          <span className="truncate text-body-sm-strong text-text-primary">{r.name}</span>
        </span>
      ),
    },
    {
      id: 'category',
      header: 'Category',
      width: '18%',
      render: (r) =>
        r.category ? <StatusChip intent="neutral" dot={false} label={REPORT_CATEGORY_LABEL[r.category]} /> : '—',
    },
    { id: 'covers', header: 'Requirements Covered', width: '22%', render: (r) => r.requirements },
    {
      id: 'status',
      header: 'In Package',
      width: '24%',
      render: (r) =>
        r.included ? (
          <StatusChip intent="success" label="Included" />
        ) : (
          <Tooltip title="Not available for this period, so the package names the gap instead.">
            <span>
              <StatusChip intent="neutral" label="Omitted" />
            </span>
          </Tooltip>
        ),
    },
  ];
  return (
    <DataTable
      layout="fixed"
      columns={columns}
      rows={reports}
      emptyTitle="No Reports Bound Yet"
      emptyMessage="A report appears here once it evidences a requirement."
    />
  );
}

/** Every package generated for this framework, newest first. */
function PackageHistoryTable({ packages }: { packages: SealedPackage[] }) {
  const columns: Column<SealedPackage>[] = [
    { id: 'id', header: 'Package ID', width: '18%', render: (p) => p.id },
    {
      id: 'period',
      header: 'Period Covered',
      width: '20%',
      render: (p) => `${formatDate(p.periodFrom)} – ${formatDate(p.periodTo)}`,
    },
    { id: 'sealed', header: 'Sealed', width: '17%', render: (p) => formatDateTime(p.sealedAt) },
    { id: 'by', header: 'Generated By', width: '17%', render: (p) => p.generatedBy },
    {
      id: 'seal',
      header: 'Seal',
      width: '10%',
      wrap: true,
      render: (p) =>
        (p.status ?? 'ready') === 'ready' ? <ReportStateChip state={p.state} /> : <span className="text-text-tertiary">—</span>,
    },
    { id: 'status', header: 'Status', width: '10%', wrap: true, render: (p) => <ReportStateChip state={p.status ?? 'ready'} /> },
    {
      id: 'actions',
      header: 'Actions',
      width: '8%',
      align: 'right',
      render: (p) => {
        const ready = (p.status ?? 'ready') === 'ready';
        return (
          <Tooltip title={ready ? 'Download Package' : p.status === 'sealing' ? 'Available once generated' : 'Nothing to download'}>
            <span>
              <Button size="sm" variant="tertiary" iconOnly disabled={!ready} aria-label={`Download ${p.id}`}>
                <FileDownloadOutlined sx={{ fontSize: 18 }} />
              </Button>
            </span>
          </Tooltip>
        );
      },
    },
  ];
  return (
    <DataTable
      layout="fixed"
      columns={columns}
      rows={packages}
      emptyTitle="Nothing Generated Yet"
      emptyMessage="Generate a package to file evidence for a period."
    />
  );
}
