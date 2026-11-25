'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import NoteAddOutlined from '@mui/icons-material/NoteAddOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import ArticleOutlined from '@mui/icons-material/ArticleOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import SellOutlined from '@mui/icons-material/SellOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { ReportPreviewDrawer } from './ReportPreviewDrawer';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import CheckCircle from '@mui/icons-material/CheckCircle';
import Contrast from '@mui/icons-material/Contrast';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import HorizontalRule from '@mui/icons-material/HorizontalRule';
import {
  Avatar,
  Button,
  Checkbox,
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
  ProgressRing,
  QuickFilter,
  SegmentedControl,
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
  OTHER_FRAMEWORK_TAGS,
  SAMA_GROUPS,
  SAMA_LEADS,
  REPORT_CODE,
  REPORT_CATEGORY_LABEL,
  REPORT_STATE,
  clausesForFramework,
  gapReason,
  scopeOfEvidence,
  sealOutcome,
  type ComplianceClause,
  type ComplianceFramework,
  type OperationalReport,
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
  'The seal a package generated now for this period would carry. Evidenced when every control consideration IGA ' +
  'can answer is evidenced, Partial when only some are, Not Evidenced when none are. Control considerations marked ' +
  'Outside IGA Scope do not count.';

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

/** One requirement as the framework numbers it, with every report that evidences it. */
interface Requirement {
  key: string;
  number: string;
  group?: string;
  text: string;
  /** Evidenced when every report is, Not Available when none is, Partial in between. */
  state: ClauseState;
  evidence: ComplianceClause[];
  source?: string;
  sourceSystem?: string;
}

/** What a sealed package's status means, shown from the info icon beside it. */
const PACKAGE_STATE_HINT: Partial<Record<string, string>> = {
  evidenced: 'Every in-scope control consideration had evidence when this package was sealed.',
  partial: 'Some in-scope control considerations had only partial evidence, or none, when this package was sealed.',
  notAvailable: 'No in-scope control consideration had evidence when this package was sealed.',
};

type RuleBlock =
  | { kind: 'lead'; key: string; number: string; text: string }
  | { kind: 'group'; key: string; number: string; text: string; items: Requirement[] }
  | { kind: 'item'; item: Requirement };

/** Lay requirements out in the rulebook's levels: lead-ins, lettered items, their numbered items. */
function ruleBlocks(clause: string, items: Requirement[]): RuleBlock[] {
  const out: RuleBlock[] = [];
  const leads = new Set<string>();
  for (const item of items) {
    const top = item.number.split('.')[0];
    const lead = SAMA_LEADS[`${clause} ${top}`];
    if (lead && item.number.includes('.') && !leads.has(top)) {
      leads.add(top);
      out.push({ kind: 'lead', key: `lead-${top}`, number: top, text: lead });
    }
    const last = out[out.length - 1];
    if (item.group && SAMA_GROUPS[item.group]) {
      if (last?.kind === 'group' && last.number === item.group) last.items.push(item);
      else out.push({ kind: 'group', key: `group-${item.group}`, number: item.group, text: SAMA_GROUPS[item.group], items: [item] });
    } else {
      out.push({ kind: 'item', item });
    }
  }
  return out;
}

function toRequirements(rows: ComplianceClause[]): Requirement[] {
  const byNumber = new Map<string, ComplianceClause[]>();
  for (const row of rows) byNumber.set(row.subClause, [...(byNumber.get(row.subClause) ?? []), row]);
  return [...byNumber.entries()].map(([number, group]) => {
    const states = group.map((g) => g.state);
    const state: ClauseState = states.every((x) => x === 'outOfScope')
      ? 'outOfScope'
      : states.every((x) => x === 'evidenced')
        ? 'evidenced'
        : states.every((x) => x === 'notAvailable')
          ? 'notAvailable'
          : 'partial';
    return {
      key: group[0].id,
      number,
      group: group[0].group,
      text: group[0].requirement,
      state,
      evidence: group.filter((g) => g.evidencedBy),
      source: group[0].source,
      sourceSystem: group[0].sourceSystem,
    };
  });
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
  layout?: 'v2' | 'v3' | 'v4';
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
  // The requirement whose evidence report is open in the preview drawer.
  const [previewing, setPreviewing] = React.useState<ComplianceClause | null>(null);
  const [v3State, setV3State] = React.useState<ClauseState | null>(null);
  // The requirements outside IGA start closed: complete for the record, out of the way.
  const [collapsed, setCollapsed] = React.useState<string[]>(['outside']);
  // A clause row's own open state, once the reader has toggled it; until then a gap is open.
  const [rowOpen, setRowOpen] = React.useState<Record<string, boolean>>({});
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
  // V4 edits the tags, so the clause rows are state there; everything below reads `clauses`.
  const baseClauses = clausesForFramework(framework.id);
  const [edited, setEdited] = React.useState<ComplianceClause[] | null>(null);
  const clauses = edited ?? baseClauses;
  // Every requirement of the framework once, in its own order: what a tag is picked from.
  const catalogue = baseClauses.filter(
    (c, i, all) => c.subClause !== 'N/A' && all.findIndex((x) => x.subClause === c.subClause) === i,
  );
  const [v4View, setV4View] = React.useState<'report' | 'requirement'>('report');
  const [tagging, setTagging] = React.useState<OperationalReport | null>(null);
  const [draft, setDraft] = React.useState<string[]>([]);

  /** Set the clauses one report is tagged with; the requirement rows are rebuilt from the tags. */
  const applyTags = (report: OperationalReport, numbers: string[]) => {
    const mine = clauses.filter((c) => c.evidencedById === report.id);
    // A report with nothing for the period stays unavailable for any clause it is tagged with.
    const unavailable = mine.length > 0 && mine.every((c) => c.state === 'notAvailable');
    const kept = clauses.filter((c) => c.evidencedBy && (c.evidencedById !== report.id || numbers.includes(c.subClause)));
    const added = numbers
      .filter((n) => !mine.some((c) => c.subClause === n))
      .map((n): ComplianceClause => {
        const cat = catalogue.find((x) => x.subClause === n) as ComplianceClause;
        return {
          id: `tag-${report.id}-${n}`,
          clause: cat.clause,
          subClause: n,
          group: cat.group,
          requirement: cat.requirement,
          ref: REPORT_CODE[report.id] ?? 'N/A',
          evidencedBy: report.name,
          evidencedById: report.id,
          state: unavailable ? 'notAvailable' : 'evidenced',
        };
      });
    const tagged = [...kept, ...added];
    setEdited([
      ...clauses.filter((c) => c.subClause === 'N/A'),
      ...catalogue.flatMap((cat): ComplianceClause[] => {
        const rows = tagged.filter((c) => c.subClause === cat.subClause);
        if (rows.length) return rows;
        // No report tagged: a gap, unless the requirement is outside IGA altogether.
        return [
          {
            id: `none-${cat.subClause}`,
            clause: cat.clause,
            subClause: cat.subClause,
            group: cat.group,
            requirement: cat.requirement,
            ref: 'N/A',
            state: cat.source ? 'outOfScope' : 'notAvailable',
            source: cat.source,
          },
        ];
      }),
    ]);
  };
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
          rows: clauses.filter((c) => c.subClause !== 'N/A' && (c.clause === head.clause || c.clause.startsWith(`${head.clause}.`))),
        })),
    [clauses],
  );
  const requirements = sections.flatMap((s) => s.rows);
  // Counted per requirement, not per report: a requirement with two reports is still one.
  const reqSections = sections.map((sec) => ({ head: sec.head, items: toRequirements(sec.rows) }));
  const reqItems = reqSections.flatMap((sec) => sec.items);
  const count = (state: ClauseState) => reqItems.filter((r) => r.state === state).length;
  const inScope = reqItems.length - count('outOfScope');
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
    // The title on the left; the seal and what it means on the right of the card.
    <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
      <h2 className="text-h5 text-text-primary">Evidence Readiness</h2>
      <span className="flex items-center gap-2">
        <ReportStateChip state={outcome} />
        <Tooltip title={OUTCOME_HELP}>
          <span tabIndex={0} aria-label="About the Expected Package Outcome" className="inline-flex text-icon-subtle">
            <InfoOutlined sx={{ fontSize: 16 }} />
          </span>
        </Tooltip>
      </span>
    </div>
  );

  // `confirm`: open the review popup instead of starting straight away (V3).
  const generateButton = (full: boolean, confirm = false) =>
    seal.running ? (
      <Tooltip title="A package is being generated. Wait for it to finish, or cancel it.">
        <span className={full ? 'block' : undefined}>
          <Button fullWidth={full} startIcon={<NoteAddOutlined sx={{ fontSize: 18 }} />} disabled>
            Generate Package
          </Button>
        </span>
      </Tooltip>
    ) : (
      <Button
        fullWidth={full}
        startIcon={<NoteAddOutlined sx={{ fontSize: 18 }} />}
        onClick={confirm ? () => setConfirmOpen(true) : seal.start}
      >
        Generate Package
      </Button>
    );

  // V3 -------------------------------------------------------------------------------
  const reqMatches = (item: Requirement) =>
    (!v3State || item.state === v3State) &&
    (!q ||
      [item.number, item.text, item.group && SAMA_GROUPS[item.group], item.source, ...item.evidence.flatMap((e) => [e.ref, e.evidencedBy])]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)));
  const v3Sections = reqSections
    .map((sec) => ({ ...sec, items: sec.items.filter((item) => item.state !== 'outOfScope' && reqMatches(item)) }))
    .filter((sec) => sec.items.length > 0);
  const outside = reqItems.filter((item) => item.state === 'outOfScope' && reqMatches(item));
  const outsideOpen = Boolean(q) || !collapsed.includes('outside');
  const toggle = (id: string) => setCollapsed((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const differentPeriod = latest && (latest.periodFrom !== period.from || latest.periodTo !== period.to);

  // Every in-scope clause of a section, unfiltered: the counts in the headers never shrink with a search.
  const inScopeOf = (id: string) =>
    (reqSections.find((x) => x.head.id === id)?.items ?? []).filter((item) => item.state !== 'outOfScope');
  const isRowOpen = (item: Requirement) => rowOpen[item.key] ?? item.state !== 'evidenced';
  const toggleRow = (item: Requirement) => setRowOpen((o) => ({ ...o, [item.key]: !isRowOpen(item) }));
  const clauseRow = (item: Requirement) => (
    <ClauseRow key={item.key} item={item} open={isRowOpen(item)} onToggle={() => toggleRow(item)} onPreview={setPreviewing} />
  );

  // The clauses other systems evidence: the same rows, a source in place of a status, and never counted.
  const outsideCard =
    outside.length > 0 ? (
      <section aria-label="Covered by Other Systems" className="rounded-xl border border-border bg-surface p-2">
        <button
          type="button"
          aria-expanded={outsideOpen}
          onClick={() => toggle('outside')}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-body-sm-medium text-text-secondary">Covered by Other Systems</span>
            <span className="block text-caption text-text-tertiary">Evidence comes from other systems and is not counted in readiness.</span>
          </span>
          <span className="shrink-0 text-body-sm-medium tabular-nums text-text-primary">{outside.length}</span>
          <KeyboardArrowDownRounded
            sx={{ fontSize: 20 }}
            className={['shrink-0 text-icon-subtle transition-transform duration-200', outsideOpen ? '' : '-rotate-90'].join(' ')}
            aria-hidden
          />
        </button>
        {outsideOpen && (
          <ul className="mt-1">
            {outside.map((item) => (
              <li key={item.key} className="flex items-start gap-3 px-3 py-2">
                <HorizontalRule sx={{ fontSize: 16 }} className="mt-0.5 shrink-0 text-icon-subtle" aria-hidden />
                <ClauseTag>{item.number}</ClauseTag>
                <span className="min-w-0 flex-1 truncate text-body-sm text-text-primary" title={item.text}>
                  {item.text}
                </span>
                {item.sourceSystem && (
                  <span className="shrink-0" title={item.source}>
                    <StatusChip intent="neutral" dot={false} label={item.sourceSystem} />
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    ) : null;

  // The clauses IGA evidences, as a checklist: status at the left edge, quiet rows for what is
  // evidenced, and a raised card for every clause that needs work (open until the reader closes it).
  const reqList = (
    <>
      {v3Sections.length === 0 && outside.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            icon={<SearchOutlined />}
            title="No Matching Clauses"
            description="Clear the search or the status filter to see every clause."
          />
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {v3Sections.map((sec) => {
            const all = inScopeOf(sec.head.id);
            const done = all.filter((item) => item.state === 'evidenced').length;
            return (
              <section key={sec.head.id} aria-label="Covered by IGA" className="rounded-xl border border-border bg-surface p-2">
                <div className="flex items-center gap-2 px-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block text-body-sm-medium text-text-secondary">Covered by IGA</span>
                    <span className="block text-caption text-text-tertiary">IGA reports evidence these clauses.</span>
                  </span>
                  <span className="shrink-0 text-body-sm-medium tabular-nums text-text-primary">
                    {done}/{all.length}
                  </span>
                  <span className="shrink-0 text-icon-subtle" aria-hidden>
                    <ProgressRing value={done} total={all.length} size={16} accent="var(--ds-color-status-success-fg)" />
                  </span>
                </div>
                <div className="mt-1 space-y-0.5">
                  {ruleBlocks(sec.head.clause, sec.items).map((block) => {
                    if (block.kind === 'lead')
                      return (
                        <p key={block.key} className="flex items-start gap-3 px-3 py-1.5">
                          <ClauseTag>{block.number}</ClauseTag>
                          <span className="min-w-0 flex-1 text-body-sm text-text-secondary">{block.text}</span>
                        </p>
                      );
                    if (block.kind === 'item') return clauseRow(block.item);
                    // A lettered item with numbered clauses under it: a row that folds, with its own count.
                    const gid = `g-${block.number}`;
                    const gOpen = Boolean(q) || !collapsed.includes(gid);
                    const kids = all.filter((item) => item.group === block.number);
                    const kidsDone = kids.filter((item) => item.state === 'evidenced').length;
                    return (
                      <div key={block.key} className="pt-1">
                        <button
                          type="button"
                          aria-expanded={gOpen}
                          onClick={() => toggle(gid)}
                          className="flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                        >
                          <KeyboardArrowDownRounded
                            sx={{ fontSize: 18 }}
                            className={['shrink-0 text-icon transition-transform duration-200', gOpen ? '' : '-rotate-90'].join(' ')}
                            aria-hidden
                          />
                          <ClauseTag>{block.number}</ClauseTag>
                          <span className="min-w-0 flex-1 text-body-sm-strong text-text-primary">{block.text}</span>
                          <span className="shrink-0 text-caption-medium tabular-nums text-text-secondary">
                            {kidsDone}/{kids.length}
                          </span>
                        </button>
                        {gOpen && <div className="ml-6 space-y-0.5">{block.items.map(clauseRow)}</div>}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {outsideCard}
        </div>
      )}
    </>
  );

  const coverageV3 = (
    <section aria-labelledby="requirements-heading">
      {reqSections[0] && (
        <div className="mb-3">
          <h2 id="requirements-heading" className="text-h5 text-text-primary">
            Clause {reqSections[0].head.clause} {reqSections[0].head.requirement}
          </h2>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-[260px]">
          <Input
            size="sm"
            placeholder="Search clauses e.g. 4.b.6"
            aria-label="Search Clauses"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        {/* One click to the requirements that need work. */}
        <QuickFilter
          size="sm"
          ariaLabel="Filter by Status"
          value={v3State}
          onChange={setV3State}
          options={STATES.filter((st) => st !== 'outOfScope').map((st) => ({
            value: st,
            label: REPORT_STATE[st].label,
            count: count(st),
          }))}
        />
      </div>

      {reqList}
    </section>
  );

  // V4 -------------------------------------------------------------------------------
  // The same evidence read from the report's side: each report with the clauses it is tagged with.
  const reportCards = OPERATIONAL_REPORTS.map((rep) => ({
    report: rep,
    code: REPORT_CODE[rep.id],
    tags: clauses.filter((c) => c.evidencedById === rep.id),
    others: OTHER_FRAMEWORK_TAGS[rep.id] ?? [],
  }))
    // Tagged reports first; the sort is stable, so each half keeps the catalogue order.
    .sort((x, y) => Number(y.tags.length > 0) - Number(x.tags.length > 0))
    .filter(
      (x) =>
        !q ||
        [x.report.name, x.code, ...x.tags.map((t) => t.subClause), ...x.others]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q)),
    );
  const untagged = reqItems.filter((item) => item.state !== 'outOfScope' && item.evidence.length === 0);

  const coverageV4 = (
    <section aria-labelledby="evidence-heading">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="evidence-heading" className="text-h5 text-text-primary">
          {v4View === 'report' ? `Evidence Reports (${OPERATIONAL_REPORTS.length})` : `Control Considerations (${inScope})`}
        </h2>
        <SegmentedControl
          variant="compact"
          ariaLabel="View"
          value={v4View}
          onChange={(v) => {
            setV4View(v);
            setV3State(null);
          }}
          options={[
            { value: 'report', label: 'By Report' },
            { value: 'requirement', label: 'By Control Consideration' },
          ]}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-[260px]">
          <Input
            size="sm"
            placeholder={v4View === 'report' ? 'Search reports e.g. Access Certification' : 'Search considerations e.g. 4.b.6'}
            aria-label={v4View === 'report' ? 'Search Reports' : 'Search Control Considerations'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        {v4View === 'requirement' && (
          <QuickFilter
            size="sm"
            ariaLabel="Filter by Status"
            value={v3State}
            onChange={setV3State}
            options={STATES.filter((st) => st !== 'outOfScope').map((st) => ({
              value: st,
              label: REPORT_STATE[st].label,
              count: count(st),
            }))}
          />
        )}
      </div>

      {v4View === 'requirement' ? (
        reqList
      ) : (
        <div className="mt-3 space-y-4">
          {reportCards.length === 0 ? (
            <EmptyState icon={<SearchOutlined />} title="No Matching Reports" description="Clear the search to see every report." />
          ) : (
            <ul className="space-y-3">
              {reportCards.map((x) => (
                <ReportTagCard
                  key={x.report.id}
                  report={x.report}
                  code={x.code}
                  tags={x.tags}
                  others={x.others}
                  onEdit={() => {
                    setDraft(x.tags.map((t) => t.subClause));
                    setTagging(x.report);
                  }}
                  onPreview={() =>
                    setPreviewing({
                      id: x.report.id,
                      clause: '',
                      subClause: '',
                      requirement: '',
                      ref: x.code ?? 'N/A',
                      evidencedBy: x.report.name,
                      evidencedById: x.report.id,
                      state: 'evidenced',
                    })
                  }
                />
              ))}
            </ul>
          )}

          {/* What no tag reaches: the gaps, which a list of reports alone would hide. */}
          {untagged.length > 0 && !q && (
            <section aria-label="Control Considerations Without Evidence" className="overflow-hidden rounded-xl border border-border bg-surface">
              <div className="px-4 py-3.5">
                <h3 className="text-body-strong text-text-primary">Control Considerations Without Evidence ({untagged.length})</h3>
                <p className="text-caption text-text-secondary">No report is tagged with these control considerations yet.</p>
              </div>
              <ul className="divide-y divide-border-subtle border-t border-border px-4">
                {untagged.map((item) => (
                  <li key={item.key} className="flex items-start gap-3 py-3">
                    <span className="w-12 shrink-0 text-body-sm-strong tabular-nums text-text-primary">{item.number}</span>
                    <span className="min-w-0 flex-1 text-body-sm text-text-primary">{item.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {outsideCard}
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
        {/* The task leads; the period it seals sits under it. */}
        <h2 className="text-body-strong text-text-primary">Generate New Package</h2>
        <p className="mt-1 text-body-sm-medium tabular-nums text-text-primary">
          {formatDate(period.from)} – {formatDate(period.to)}
        </p>
        <p className="mt-1 text-caption text-text-secondary">
          {latest && !differentPeriod
            ? `Sealed on ${formatDate(latest.sealedAt)}. Generate again to capture later changes.`
            : `${inScope} control considerations and ${included.length} reports, sealed into one download.`}
        </p>
        {seal.job && (
          <div className="mt-4">
            <SealProgress seal={seal} framework={framework} stacked bare detail={`${included.length} reports`} />
          </div>
        )}
        {!seal.running && <div className="mt-4">{generateButton(true, true)}</div>}
        {/* One quiet line: what a package is not, with the full scope a click away. */}
        <p className="mt-3 flex items-center gap-1.5 text-caption text-text-secondary">
          <InfoOutlined aria-hidden sx={{ fontSize: 14 }} className="shrink-0 text-icon-subtle" />
          <span>
            Evidence, not a certification.{' '}
            <button
              type="button"
              onClick={() => setScopeOpen(true)}
              className="p-0 rounded-sm text-caption-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              Learn More
            </button>
          </span>
        </p>
      </div>

      {/* 2. Latest package: an inset grey card under the white New Package area, holding which
          one, its facts and Download; every package is one link below the card. */}
      <div className="px-4 pb-4">
        <div className="rounded-lg bg-subtle p-4">
          <h2 className="text-body-strong text-text-primary">Last Generated Package</h2>
          {latest ? (
            <>
              {/* Every fact about the package in one aligned list under the heading. */}
              <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2.5 border-t border-border pt-3 text-caption">
                <div className="contents">
                  <dt className="text-text-secondary">Period</dt>
                  <dd className="flex min-w-0 items-center gap-1.5 text-caption-medium tabular-nums text-text-primary">
                    {/* Same year at both ends: say it once, so the range fits on one line. */}
                    <span className="truncate" title={`${formatDate(latest.periodFrom)} – ${formatDate(latest.periodTo)}`}>
                      {latest.periodFrom.slice(0, 4) === latest.periodTo.slice(0, 4)
                        ? formatDate(latest.periodFrom).replace(`, ${latest.periodFrom.slice(0, 4)}`, '')
                        : formatDate(latest.periodFrom)}{' '}
                      – {formatDate(latest.periodTo)}
                    </span>
                    {differentPeriod && (
                      <Tooltip
                        title={`Not the selected period (${formatDate(period.from)} – ${formatDate(period.to)}). Generate a new package to cover it.`}
                      >
                        <span tabIndex={0} aria-label="Different Period" className="inline-flex shrink-0 text-[var(--ds-color-status-warning-fg)]">
                          <ReportProblemOutlined sx={{ fontSize: 14 }} />
                        </span>
                      </Tooltip>
                    )}
                  </dd>
                </div>
                <div className="contents">
                  <dt className="text-text-secondary">Package ID</dt>
                  <dd className="min-w-0">
                    <CopyValue value={latest.id} label="Package ID" textClassName="text-caption-medium tabular-nums text-text-primary" />
                  </dd>
                </div>
                <div className="contents">
                  <dt className="text-text-secondary">Readiness</dt>
                  <dd className="flex min-w-0 items-center gap-1.5">
                    <ReportStateChip state={latest.state} />
                    <Tooltip title={PACKAGE_STATE_HINT[latest.state] ?? REPORT_STATE[latest.state].label}>
                      <span tabIndex={0} aria-label="About This Readiness" className="inline-flex shrink-0 text-icon-subtle">
                        <InfoOutlined sx={{ fontSize: 14 }} />
                      </span>
                    </Tooltip>
                  </dd>
                </div>
                <div className="contents">
                  <dt className="text-text-secondary">Generated On</dt>
                  <dd className="truncate text-caption-medium tabular-nums text-text-primary">
                    <time dateTime={latest.sealedAt}>{formatDateTime(latest.sealedAt)}</time>
                  </dd>
                </div>
                <div className="contents">
                  <dt className="text-text-secondary">Generated By</dt>
                  <dd className="truncate text-caption-medium text-text-primary" title={latest.generatedBy}>
                    {latest.generatedBy}
                  </dd>
                </div>
              </dl>
              <div className="mt-5">
                <Button variant="secondary" size="sm" fullWidth startIcon={<FileDownloadOutlined sx={{ fontSize: 18 }} />}>
                  Download
                </Button>
              </div>
            </>
          ) : (
            <p className="mt-2 text-body-sm text-text-secondary">No package generated yet.</p>
          )}
        </div>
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
      variant="dropdown"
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
                placeholder="Search considerations e.g. 4.b.6"
                aria-label="Search Control Considerations"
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
      <div className="px-5 py-4">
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
        <p className="mt-3 flex items-baseline gap-2 text-text-primary">
          <span className="text-h3 tabular-nums">
            {count('evidenced')} of {inScope}
          </span>
          <span className="text-body text-text-secondary">Control Considerations Evidenced</span>
        </p>
        <StackedBar
          size="sm"
          className="mt-2"
          ariaLabel={`${readyPct}% covered: ${count('evidenced')} of ${inScope} control considerations evidenced`}
          // Only what IGA can evidence is on the bar, so a full bar is reachable.
          segments={STATES.filter((st) => st !== 'outOfScope').map((st) => ({
            label: REPORT_STATE[st].label,
            value: count(st),
            color: BAR[st] as string,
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
        // The period governs every figure below and the next package, so it lives in the
        // fixed header, where it stays in view while the page scrolls.
        actions={periodPicker}
      >
        {layout === 'v3' || layout === 'v4' ? (
          // The header stays put; everything below scrolls. Main column on the left, the
          // package card beside it, a card that stays in view while the main column scrolls.
          <div className="ds-scroll -mx-8 -mb-5 min-h-0 flex-1 overflow-y-auto px-8 pb-5">
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="min-w-0">
                {coverageCard(false)}
                {layout === 'v4' ? coverageV4 : coverageV3}
              </div>
              {/* Stays in view while the requirements scroll past. */}
              <div className="min-w-0 lg:sticky lg:top-0">{packageCard}</div>
            </div>
          </div>
        ) : (
          <div className="ds-scroll -mx-8 -mb-5 min-h-0 flex-1 overflow-y-auto px-8 pb-5">
            {/* 3. Coverage at a glance, the two things a reader comes to do, and the scope note. */}
            {coverageCard(true)}

            {detail}
          </div>
        )}
      </DetailShell>

      <CancelSealDialog seal={seal} />

      {/* Tag a report: tick the clauses it evidences, picked from the framework's own list. */}
      <Modal
        open={tagging !== null}
        onClose={() => setTagging(null)}
        icon={<SellOutlined />}
        title="Tag Clauses"
        subtitle={tagging ? `Select the ${framework.name} clauses that ${tagging.name} evidences.` : ''}
        width={640}
        footer={
          <>
            <Button variant="secondary" onClick={() => setTagging(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (tagging) applyTags(tagging, draft);
                setTagging(null);
              }}
            >
              Save
            </Button>
          </>
        }
      >
        <ul className="divide-y divide-border-subtle rounded-lg border border-border">
          {catalogue.map((c) => {
            const on = draft.includes(c.subClause);
            return (
              <li key={c.subClause}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => setDraft((d) => (on ? d.filter((n) => n !== c.subClause) : [...d, c.subClause]))}
                  className="flex w-full items-start gap-3 px-3 py-2.5 text-left transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none"
                >
                  <span className="mt-0.5 shrink-0">
                    <Checkbox checked={on} presentational />
                  </span>
                  <span className="w-12 shrink-0 text-body-sm-strong tabular-nums text-text-primary">{c.subClause}</span>
                  <span className="min-w-0 flex-1 text-body-sm text-text-primary">{c.requirement}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Modal>

      <ReportPreviewDrawer
        report={previewing ? (OPERATIONAL_REPORTS.find((r) => r.id === previewing.evidencedById) ?? null) : null}
        reportId={previewing && previewing.ref !== 'N/A' ? previewing.ref : undefined}
        onClose={() => setPreviewing(null)}
      />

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
              startIcon={<NoteAddOutlined sx={{ fontSize: 18 }} />}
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
          <InfoRow label="Control Considerations Evidenced" value={`${count('evidenced')} of ${inScope}`} />
        </InfoRowGroup>

        {/* What goes in: one line per report. */}
        <h3 className="mb-3 mt-5 text-body-sm-strong text-text-primary">Reports Included ({included.length})</h3>
        <ul className="divide-y divide-border-subtle rounded-lg border border-border">
          {included.map((rep) => (
            <li key={rep.id} className="flex items-center gap-3 px-3 py-2.5">
              <Avatar name={rep.name} size="s" kind="entity" />
              <span className="min-w-0 flex-1 truncate text-body-sm-medium text-text-primary">{rep.name}</span>
              <span className="shrink-0 text-caption tabular-nums text-text-secondary">
                {rep.requirements} {rep.requirements === 1 ? 'control consideration' : 'control considerations'}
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

      {/* Evidence status, multi-select: leave it empty to see every control consideration. */}
      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter"
        subtitle="Narrow the control considerations by evidence status."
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
      header: 'Control Consideration (Verbatim)',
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
      emptyTitle="No Matching Control Considerations"
      emptyMessage="Clear the status filter or the search to see every control consideration."
    />
  );
}

/** A clause reference, e.g. 4.b.6: a quiet monospace tag, so it reads as a reference, never a count. */
function ClauseTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="mt-px shrink-0 rounded bg-subtle px-1.5 font-mono text-caption tabular-nums text-text-secondary">
      {children}
    </span>
  );
}

/** A clause's evidence state as one icon at the row's left edge: the column the eye runs down. */
function ClauseStatusIcon({ state }: { state: ClauseState }) {
  const label = REPORT_STATE[state].label;
  const icon =
    state === 'evidenced' ? (
      <CheckCircle sx={{ fontSize: 16 }} className="text-[var(--ds-color-status-success-fg)]" />
    ) : state === 'partial' ? (
      <Contrast sx={{ fontSize: 16 }} className="text-[var(--ds-color-status-warning-fg)]" />
    ) : (
      <ErrorOutline sx={{ fontSize: 16 }} className="text-[var(--ds-color-status-danger-fg)]" />
    );
  return (
    <Tooltip title={label}>
      <span role="img" aria-label={label} className="mt-0.5 inline-flex shrink-0">
        {icon}
      </span>
    </Tooltip>
  );
}

/** The reports behind a clause: one white card each, with preview, and why it falls short when it does. */
function EvidenceList({ item, onPreview }: { item: Requirement; onPreview: (clause: ComplianceClause) => void }) {
  if (item.evidence.length === 0)
    return (
      <p className="rounded-md border border-dashed border-border px-3 py-2.5 text-body-sm text-text-secondary">
        No report is tagged with this clause.
      </p>
    );
  return (
    <ul className="flex flex-col gap-2">
      {item.evidence.map((e) => {
        const reason = gapReason(e);
        const canPreview = Boolean(e.evidencedById && OPERATIONAL_REPORTS.find((o) => o.id === e.evidencedById)?.href);
        return (
          <li key={e.id} className="rounded-md border border-border bg-surface px-3 py-2.5">
            <div className="flex items-center gap-3">
              <IconTile icon={<DescriptionOutlined />} size="sm" tone={e.state === 'notAvailable' ? 'neutral' : 'brand'} />
              <div className="min-w-0 flex-1">
                <span className="block truncate text-body-sm-medium text-text-primary">{e.evidencedBy}</span>
                <span className="block text-caption tabular-nums text-text-tertiary">Report ID: {e.ref}</span>
              </div>
              {canPreview ? (
                <Tooltip title="Preview Report">
                  <Button variant="tertiary" size="sm" iconOnly aria-label={`Preview ${e.evidencedBy}`} onClick={() => onPreview(e)}>
                    <VisibilityOutlined sx={{ fontSize: 18 }} />
                  </Button>
                </Tooltip>
              ) : null}
            </div>
            {reason && (
              <InfoBanner
                tone="warning"
                layout="stacked"
                title={e.action ? reason : undefined}
                description={e.action ? `Next Step: ${e.action}` : reason}
                className="mt-3"
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * One clause in the checklist. Closed it is a single quiet line: status, reference, text cut to
 * one line. Open it becomes a raised card with the full text and its reports. Gaps start open.
 */
function ClauseRow({
  item,
  open,
  onToggle,
  onPreview,
}: {
  item: Requirement;
  open: boolean;
  onToggle: () => void;
  onPreview: (clause: ComplianceClause) => void;
}) {
  return (
    <div className={open ? 'my-1.5 rounded-lg border border-border bg-subtle' : 'rounded-lg'}>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className={[
          'flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
          open ? '' : 'hover:bg-surface-hover',
        ].join(' ')}
      >
        <ClauseStatusIcon state={item.state} />
        <ClauseTag>{item.number}</ClauseTag>
        <span className={['min-w-0 flex-1 text-body-sm text-text-primary', open ? '' : 'truncate'].join(' ')} title={open ? undefined : item.text}>
          {item.text}
        </span>
        <KeyboardArrowDownRounded
          sx={{ fontSize: 18 }}
          className={['shrink-0 text-icon-subtle transition-transform duration-200', open ? '' : '-rotate-90'].join(' ')}
          aria-hidden
        />
      </button>
      {open && (
        <div className="px-3 pb-3 pl-[38px]">
          <EvidenceList item={item} onPreview={onPreview} />
        </div>
      )}
    </div>
  );
}

/** One report with the clauses it is tagged with: the evidence side of the mapping. */
function ReportTagCard({
  report,
  code,
  tags,
  others,
  onEdit,
  onPreview,
}: {
  report: OperationalReport;
  code?: string;
  tags: ComplianceClause[];
  /** Clauses of other frameworks the same report is tagged with. */
  others: string[];
  onEdit: () => void;
  onPreview: () => void;
}) {
  return (
    <li className="rounded-xl border border-border bg-surface p-4">
      <div className="flex items-center gap-3">
        <IconTile icon={<DescriptionOutlined />} size="md" tone={tags.length ? 'brand' : 'neutral'} />
        <div className="min-w-0 flex-1">
          <span className="block truncate text-body-strong text-text-primary">{report.name}</span>
          <span className="block text-caption tabular-nums text-text-tertiary">
            {code ? `Report ID: ${code} · ` : ''}
            {REPORT_CATEGORY_LABEL[report.category]}
          </span>
        </div>
        {report.href ? (
          <Tooltip title="Preview Report">
            <Button variant="tertiary" size="sm" iconOnly aria-label={`Preview ${report.name}`} onClick={onPreview}>
              <VisibilityOutlined sx={{ fontSize: 18 }} />
            </Button>
          </Tooltip>
        ) : null}
      </div>

      {/* The tags: one chip per clause, coloured by how well the report answers it. */}
      <div className="mt-3 rounded-lg bg-subtle px-3 py-2.5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-caption-medium text-text-secondary">Clauses Tagged ({tags.length})</span>
          <TextAction icon={<EditOutlined />} onClick={onEdit}>
            {tags.length ? 'Edit Clauses' : 'Tag Clauses'}
          </TextAction>
        </div>
        {tags.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {tags.map((t) => (
              <li key={t.id}>
                <Tooltip title={`${REPORT_STATE[t.state].label}: ${t.requirement}`}>
                  <span tabIndex={0} className="inline-flex">
                    <StatusChip intent={REPORT_STATE[t.state].intent} dot={false} label={t.subClause} />
                  </span>
                </Tooltip>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-caption text-text-secondary">This report is not tagged with any clause of this framework.</p>
        )}
        {others.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-border pt-2.5">
            <span className="mr-1 text-caption text-text-secondary">Also Evidences</span>
            {others.map((o) => (
              <StatusChip key={o} intent="neutral" dot={false} label={o} />
            ))}
          </div>
        )}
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
    { id: 'covers', header: 'Control Considerations Covered', width: '22%', render: (r) => r.requirements },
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
      emptyMessage="A report appears here once it evidences a control consideration."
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
