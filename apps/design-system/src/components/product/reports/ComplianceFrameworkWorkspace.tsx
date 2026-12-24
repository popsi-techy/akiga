'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import Inventory2 from '@mui/icons-material/Inventory2';
import NoteAddOutlined from '@mui/icons-material/NoteAddOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import ArticleOutlined from '@mui/icons-material/ArticleOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import CategoryOutlined from '@mui/icons-material/CategoryOutlined';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import AccountBalanceOutlined from '@mui/icons-material/AccountBalanceOutlined';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import HubOutlined from '@mui/icons-material/HubOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import SellOutlined from '@mui/icons-material/SellOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { ReportPreviewBody, ReportPreviewDrawer } from './ReportPreviewDrawer';
import { IdentityTip } from '../directory/IdentityTip';
import { listUserIdentities } from '@/data/directory';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import LightbulbOutlined from '@mui/icons-material/LightbulbOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import { Avatar, Button, Card, Checkbox, CopyValue, DataTable, Drawer, EmptyState, IconTile, InfoBanner, InfoRow, InfoRowGroup, Input, Menu, Modal, NavList, ProgressRing, FilterButton, FilterDrawer, PeriodPicker, QuickFilter, SegmentedControl, Tabs, StackedBar, StatusChip, TextAction, Tooltip, type Column, type FilterSelection, type PeriodValue, InfoTip } from '@ds/components';
import { DetailShell } from '@/components/product/directory';
import {
  OPERATIONAL_REPORTS,
  OTHER_FRAMEWORK_TAGS,
  SAMA_GROUPS,
  SAMA_TITLES,
  SAMA_LEADS,
  REPORT_CODE,
  REPORT_CATEGORY_LABEL,
  REPORT_STATE,
  clausesForFramework,
  gapReason,
  packagedReports,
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
import { PackageReportList } from './PackageReportList';
import { ReportEvidenceCard } from './ReportEvidenceCard';
import {
  CancelSealDialog,
  DownloadList,
  PERIODS,
  SealProgress,
  periodByValue,
  TODAY,
  useDownloads,
  useSealPackage,
  type DownloadState,
} from './useSealPackage';
import { noDataReason, reportEvidence, type ReportEvidence } from '@/data/report-registers';

type ClauseState = ComplianceClause['state'];

/** The statuses a requirement can be in, in reading order: proven, partial, missing, outside IGA. */
/** SAMA's own page for the subdomain, linked from the explainer. */
const SAMA_335_URL = 'https://rulebook.sama.gov.sa/en/335-identity-and-access-management-0';

/** The standard's own page at ISO, linked from the ISO explainer. */
const ISO_27001_URL = 'https://www.iso.org/standard/27001';

const STATES: ClauseState[] = ['evidenced', 'partial', 'notAvailable', 'outOfScope'];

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
  /** The short name a reader scans; `text` is the rulebook's verbatim words. */
  title?: string;
  text: string;
  /** Evidenced when every report is, Not Available when none is, Partial in between. */
  state: ClauseState;
  evidence: ComplianceClause[];
  source?: string;
  sourceSystem?: string;
}

/** What each evidence status means, in the evidence package explainer. */
const STATUS_MEANING: { state: ClauseState; text: string }[] = [
  { state: 'evidenced', text: 'Every report behind the control consideration has data for the scope and answers it in full.' },
  { state: 'partial', text: 'A report answers only part of it, or one of its reports has no data. The package still includes it and records the gap.' },
  { state: 'notAvailable', text: 'No report has data for the scope, or the report it needs is not available yet.' },
  { state: 'outOfScope', text: 'Evidenced by another system, such as the PAM system or the access policy. Not part of the package.' },
];

/** What a generated package's status means, shown from the info icon beside it. */
const PACKAGE_STATE_HINT: Partial<Record<string, string>> = {
  evidenced: 'Every in-scope control consideration had evidence when this package was generated.',
  partial: 'Some in-scope control considerations had only partial evidence, or none, when this package was generated.',
  notAvailable: 'No in-scope control consideration had evidence when this package was generated.',
};

/** The same, for a package that lists reports instead of control considerations. */
const UNMAPPED_STATE_HINT: Partial<Record<string, string>> = {
  evidenced: 'Every report had data when this package was generated.',
  partial: 'Some reports had no data for the period when this package was generated. The package names them.',
  notEvidenced: 'No report had data for the period when this package was generated.',
};

/** The clauses with what each report evidences: left out with no data, or a check that found nothing. */
function withEvidence(clauses: ComplianceClause[], evidence: Record<string, ReportEvidence> | null): ComplianceClause[] {
  return clauses.map((c) => {
    const found = c.evidencedById && c.state !== 'outOfScope' ? evidence?.[c.evidencedById] : undefined;
    // DEMO ONLY: the empty dummy report skips the no-data rule, so it stays in the package and its
    // preview shows an empty report. Remove with the report in data/reports.ts.
    if (found === 'missing' && c.evidencedById !== 'empty-dummy-report')
      return { ...c, state: 'notAvailable', action: noDataReason(c.evidencedById as string) };
    return found === 'noneFound' ? { ...c, noneFound: true } : c;
  });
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
      title: SAMA_TITLES[number],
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
  /** v2: coverage card above the tabs. v3: tabs on the left, coverage and Generate docked on the right.
   * v5: v3's frame with each control consideration as a card over a table of what it holds. */
  layout?: 'v2' | 'v3' | 'v4' | 'v5' | 'v6' | 'v7';
}) {
  // V7 starts as a copy of V2 and changes from there; it takes every V2 branch until it differs.
  const v2like = layout === 'v2' || layout === 'v7';
  // No mapping to the framework's controls (ISO/IEC 27001): the page lists and counts reports.
  const unmapped = Boolean(framework.unmapped);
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
  // A preview opened from the Generate Package review: the review steps aside and comes back after.
  const [previewFromReview, setPreviewFromReview] = React.useState(false);
  // The review popup serves two jobs: what a new package will hold (with Generate), and what the
  // last generated one holds (already made, so only Download).
  const [reviewMode, setReviewMode] = React.useState<'generate' | 'latest'>('generate');
  const openReview = (mode: 'generate' | 'latest') => {
    setReviewMode(mode);
    setConfirmOpen(true);
  };
  const [v3State, setV3State] = React.useState<ClauseState | null>(null);
  // The requirements outside IGA start closed: complete for the record, out of the way.
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  // The review popup's split: a searchable list of the reports on the left, the chosen one's
  // rows on the right.
  const [reviewQuery, setReviewQuery] = React.useState('');
  const [reviewPick, setReviewPick] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (confirmOpen) {
      setReviewQuery('');
      setReviewPick(null);
    }
  }, [confirmOpen]);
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
  // Which reports have anything for the scope. Read from the localStorage-backed stores, so it is
  // worked out after mount; until then every report counts as having data (no flash of gaps).
  const [evidenceOf, setEvidenceOf] = React.useState<Record<string, ReportEvidence> | null>(null);
  React.useEffect(() => {
    const ids = [...new Set(clausesForFramework(framework.id).map((c) => c.evidencedById).filter(Boolean) as string[])];
    setEvidenceOf(Object.fromEntries(ids.map((id) => [id, reportEvidence(id, period.from, period.to)])));
  }, [framework.id, period.from, period.to]);
  // V4 edits the tags, so the clause rows are state there; everything below reads `clauses`.
  // A report with nothing for the scope leaves its control consideration Not Available, as in the
  // product, with the reason and what would close it.
  const baseClauses = withEvidence(clausesForFramework(framework.id), evidenceOf);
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
  const downloads = useDownloads();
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
  // What this package's status means, in its own numbers: the info icon beside the chip explains
  // this package, not the three statuses in general.
  const plural = (n: number) => `${n} control consideration${n === 1 ? '' : 's'}`;
  const shortOf = [
    count('partial') ? `${count('partial')} Partial` : '',
    count('notAvailable') ? `${count('notAvailable')} Not Available` : '',
  ]
    .filter(Boolean)
    .join(' and ');
  const reportWord = (n: number) => `${n} report${n === 1 ? '' : 's'}`;
  const outcomeHelp = unmapped
    ? outcome === 'evidenced'
      ? `All ${reportWord(inScope)} are in the package for the selected scope.`
      : outcome === 'partial'
        ? `${count('evidenced')} of ${reportWord(inScope)} ${count('evidenced') === 1 ? 'is' : 'are'} in the package. The rest have no data for the selected scope. The package can still be generated, and names them.`
        : 'No report has data for the selected scope. Widen the scope first.'
    : outcome === 'evidenced'
      ? `This package would be fully evidenced: all ${plural(inScope)} IGA covers have evidence for the selected scope.`
      : outcome === 'partial'
        ? `This package would be partially evidenced: ${count('evidenced')} of ${plural(inScope)} IGA covers ${count('evidenced') === 1 ? 'has' : 'have'} full evidence for the selected scope, and ${shortOf}. It can still be generated, and records each gap.`
        : `This package would have no full evidence: none of the ${plural(inScope)} IGA covers has full evidence for the selected scope. Widen the scope or close the gaps first.`;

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
  // Package Details reads the package's own record and period, never the scope selected on the page:
  // what was in a generated package does not change when the data or the scope does.
  const record = reviewMode === 'latest' && latest ? latest : null;
  const reviewClauses = record
    ? withEvidence(
        clausesForFramework(framework.id),
        Object.fromEntries(record.reports.map((r) => [r.id, r.outcome === 'leftOut' ? 'missing' : r.outcome])),
      )
    : clauses;
  const reviewReports = packagedReports(reviewClauses).map((r) => ({
    ...r,
    name: OPERATIONAL_REPORTS.find((o) => o.id === r.id)?.name ?? r.id,
  }));
  const reviewIncluded = reviewReports.filter((r) => r.outcome !== 'leftOut');
  const reviewLeftOut = reviewReports.filter((r) => r.outcome === 'leftOut');
  const reviewFrom = record ? record.periodFrom : period.from;
  const reviewTo = record ? record.periodTo : period.to;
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
    // The title with the seal beside it. On V2 they sit together, so the right of the card is
    // left to Generate Package; elsewhere the seal sits on the card's right edge.
    <div
      className={[
        'flex min-w-0 flex-1 flex-wrap items-center gap-2',
        v2like ? 'justify-start' : 'justify-between',
      ].join(' ')}
    >
      <h2 className="text-h5 text-text-primary">Evidence Readiness</h2>
      <span className="flex items-center gap-2">
        <ReportStateChip state={outcome} />
        <InfoTip content={outcomeHelp} label="About the Expected Package Outcome" size={15} />
      </span>
    </div>
  );

  // `confirm`: open the review popup instead of starting straight away (V3).
  const generateButton = (full: boolean, confirm = false) =>
    seal.running ? (
      // Kept in place, only disabled: a package is already being generated, so the hover says why.
      <Tooltip title="A package is already being generated. Wait for it to finish, or cancel it, to generate another.">
        <span className={full ? 'block' : 'inline-block'}>
          <Button fullWidth={full} startIcon={<NoteAddOutlined sx={{ fontSize: 18 }} />} disabled>
            Generate Package
          </Button>
        </span>
      </Tooltip>
    ) : (
      <Button
        fullWidth={full}
        startIcon={<NoteAddOutlined sx={{ fontSize: 18 }} />}
        onClick={confirm ? () => openReview('generate') : seal.start}
      >
        {/* It opens the review first, so the label says so; the popup's own button generates. */}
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
  const outside = reqItems.filter((item) => item.state === 'outOfScope' && reqMatches(item));
  const differentPeriod = latest && (latest.periodFrom !== period.from || latest.periodTo !== period.to);

  // The clauses IGA does not cover, opened from an info box in the tree.
  const [notCovered, setNotCovered] = React.useState<Requirement[] | null>(null);

  const shownInTree = (item: Requirement) =>
    item.state === 'outOfScope' ? !v3State && reqMatches(item) : reqMatches(item);

  /** One level of the tree: each child hangs off the line from its parent. */
  const renderLevel = (clause: string, nodes: ClauseNode[]): React.ReactNode => {
    const visible = nodes.filter((n) => nodeVisible(n, shownInTree));
    // Consecutive clauses IGA does not cover collapse into one info box, in their rulebook place.
    const rows: ({ kind: 'node'; node: ClauseNode } | { kind: 'run'; items: Requirement[] })[] = [];
    for (const n of visible) {
      const outsideItem = n.item && n.item.state === 'outOfScope' ? n.item : null;
      const last = rows[rows.length - 1];
      if (outsideItem && last?.kind === 'run') last.items.push(outsideItem);
      else if (outsideItem) rows.push({ kind: 'run', items: [outsideItem] });
      else rows.push({ kind: 'node', node: n });
    }
    if (rows.length === 0) return null;
    return (
      <ul className="ml-4 mt-2 space-y-2">
        {rows.map((row, i) => (
          <li key={row.kind === 'node' ? row.node.key : `run-${row.items[0].key}`} className="relative pl-6">
            {/* The connector: a line down from the parent and an elbow into this row. */}
            {i < rows.length - 1 && <span aria-hidden className="absolute -top-2 bottom-0 left-0 border-l border-border-strong" />}
            <span aria-hidden className="absolute -top-2 left-0 h-[30px] w-4 rounded-bl-md border-b border-l border-border-strong" />
            {row.kind === 'run' ? (
              <InfoBanner
                tone="info"
                description={`${runLabel(row.items)} not covered by IGA. Their evidence comes from other systems.`}
                actionLabel="Learn More"
                linkInline
                onAction={() => setNotCovered(row.items)}
                className="!rounded-md"
              />
            ) : row.node.item ? (
              <ClauseItem item={row.node.item} onPreview={setPreviewing} />
            ) : (
              <>
                <NodeBar node={row.node} />
                {renderLevel(clause, row.node.children)}
              </>
            )}
          </li>
        ))}
      </ul>
    );
  };

  // V4's clause view: two accordions, the clauses IGA covers (open) and the ones other systems cover (closed).
  const [closedCards, setClosedCards] = React.useState<string[]>(['outside']);
  const toggleCard = (id: string) =>
    setClosedCards((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const cardHeader =
    'flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle';
  const chevron = (open: boolean) => (
    <KeyboardArrowDownRounded
      sx={{ fontSize: 20 }}
      className={['shrink-0 text-icon transition-transform duration-200', open ? 'rotate-180' : ''].join(' ')}
      aria-hidden
    />
  );
  const accSections = reqSections
    .map((sec) => ({ ...sec, items: sec.items.filter((item) => item.state !== 'outOfScope' && reqMatches(item)) }))
    .filter((sec) => sec.items.length > 0);
  const outsideOpen = Boolean(q) || !closedCards.includes('outside');
  const reqAccordion = (
    <>
      {accSections.length === 0 && outside.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            icon={<SearchOutlined />}
            title="No Matching Control Considerations"
            description="Clear the search or the status filter to see every control consideration."
          />
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {accSections.map((sec) => {
            const all = (reqSections.find((x) => x.head.id === sec.head.id)?.items ?? []).filter(
              (item) => item.state !== 'outOfScope',
            );
            const open = !closedCards.includes(sec.head.id) || Boolean(q);
            return (
              <section key={sec.head.id} aria-label="Covered by IGA" className="overflow-hidden rounded-lg border border-border bg-surface">
                <button type="button" aria-expanded={open} onClick={() => toggleCard(sec.head.id)} className={cardHeader}>
                  <span className="flex min-w-0 flex-1 items-center gap-1.5 text-body-strong text-text-primary">
                    Covered by IGA ({all.length})
                    <InfoTip content={COVERED_BY_IGA_HELP} label={COVERED_BY_IGA_HELP} />
                  </span>
                  {chevron(open)}
                </button>
                {open && (
                  <div className="space-y-2 border-t border-border p-3">
                    {ruleBlocks(sec.head.clause, sec.items).map((block) => {
                      if (block.kind === 'lead')
                        return (
                          <p key={block.key} className={CLAUSE_GRID + ' px-1 pb-1'}>
                            <ClauseTag>{block.number}</ClauseTag>
                            <span className="min-w-0 text-body-sm text-text-secondary">{block.text}</span>
                            <span />
                          </p>
                        );
                      if (block.kind === 'item')
                        return <ClauseItem key={block.item.key} item={block.item} onPreview={setPreviewing} />;
                      const kids = all.filter((item) => item.group === block.number);
                      const kidsDone = kids.filter((item) => item.state === 'evidenced').length;
                      return (
                        <section
                          key={block.key}
                          aria-label={`${block.number} ${block.text}`}
                          className="rounded-md border border-border p-3"
                        >
                          <h3 className={CLAUSE_GRID + ' pb-3'}>
                            <ClauseTag>{block.number}</ClauseTag>
                            <span className="min-w-0 text-body-strong text-text-primary">{block.text}</span>
                            <span className="mt-0.5 text-caption text-text-secondary">
                              <span className="text-caption-medium tabular-nums text-text-primary">{kidsDone}</span> of {kids.length}{' '}
                              Evidenced
                            </span>
                          </h3>
                          <div className="space-y-2">
                            {block.items.map((item) => (
                              <ClauseItem key={item.key} item={item} onPreview={setPreviewing} />
                            ))}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}

          {outside.length > 0 && (
            <section aria-label="Covered by Other Systems" className="overflow-hidden rounded-lg border border-border bg-surface">
              <button type="button" aria-expanded={outsideOpen} onClick={() => toggleCard('outside')} className={cardHeader}>
                <span className="flex min-w-0 flex-1 items-center gap-1.5 text-body-strong text-text-primary">
                  Covered by Other Systems ({outside.length})
                  <InfoTip content={OTHER_SYSTEMS_HELP} label={OTHER_SYSTEMS_HELP} />
                </span>
                {chevron(outsideOpen)}
              </button>
              {outsideOpen && (
                <ul className="space-y-2 border-t border-border p-3">
                  {outside.map((item) => (
                    <li key={item.key} className={CLAUSE_GRID + ' rounded-md bg-subtle p-3'}>
                      <ClauseTag>{item.number}</ClauseTag>
                      <div className="min-w-0">
                        <p className="text-body-sm text-text-primary">{item.text}</p>
                        {item.source && <p className="mt-1 text-caption text-text-secondary">{item.source}</p>}
                      </div>
                      <span />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      )}
    </>
  );

  // The clause as a tree, rooted at its own card: 3.3.5, then 4, then 4.b, then 4.b.1.
  const reqList = (
    <>
      {reqSections.every((sec) => !nodeVisible(clauseTree(sec.head, sec.items), shownInTree)) ? (
        <div className="mt-3">
          <EmptyState
            icon={<SearchOutlined />}
            title="No Matching Control Considerations"
            description="Clear the search or the status filter to see every control consideration."
          />
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          {reqSections.map((sec) => {
            const root = clauseTree(sec.head, sec.items);
            if (!nodeVisible(root, shownInTree)) return null;
            return (
              <section key={sec.head.id} aria-label={`${sec.head.clause} ${sec.head.requirement}`}>
                <NodeBar node={root} root />
                {renderLevel(sec.head.clause, root.children)}
              </section>
            );
          })}
        </div>
      )}

    </>
  );

  const coverageV3 = (
    <section aria-labelledby="requirements-heading">
      {reqSections[0] && (
        <div className="mb-3">
          <h2 id="requirements-heading" className="text-h5 text-text-primary">
            Control Considerations and Their Reports
          </h2>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-[260px]">
          <Input
            size="sm"
            placeholder="Search considerations e.g. 4.b.6"
            aria-label="Search Control Considerations"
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
        reqAccordion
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
                <h3 className="text-body-sm-strong text-text-primary">Control Considerations Without Evidence ({untagged.length})</h3>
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
          {outside.length > 0 && (
            <InfoBanner
              tone="info"
              description={`${outside.length} control considerations are not covered by IGA. Their evidence comes from other systems.`}
              actionLabel="Learn More"
              linkInline
              onAction={() => setNotCovered(outside)}
            />
          )}
        </div>
      )}
    </section>
  );

  // V5 -------------------------------------------------------------------------------
  // One card per clause (3.3.5) over a table of every control consideration in it, as the framework
  // numbers them. A lead-in (4) and parent items (4.b) are bold rows rolling up what sits below them.
  const clauseCards = reqSections.map((sec) => {
    const rows: { row: V5Row; leaves: Requirement[] }[] = [];
    for (const item of sec.items) {
      const top = item.number.split('.')[0];
      const lead = item.number.includes('.') ? SAMA_LEADS[`${sec.head.clause} ${top}`] : undefined;
      if (lead && !rows.some((r) => r.row.id === `group-${top}`)) {
        const leaves = sec.items.filter((k) => k.number.split('.')[0] === top);
        rows.push({ row: groupRow(top, lead, leaves, 0), leaves });
      }
      const depth = lead ? 1 : 0;
      if (item.group && SAMA_GROUPS[item.group]) {
        if (!rows.some((r) => r.row.id === `group-${item.group}`)) {
          const leaves = sec.items.filter((k) => k.group === item.group);
          rows.push({ row: groupRow(item.group, SAMA_GROUPS[item.group], leaves, depth), leaves });
        }
        rows.push({ row: itemRow(item, depth + 1), leaves: [item] });
      } else {
        rows.push({ row: itemRow(item, depth), leaves: [item] });
      }
    }
    const scoped = sec.items.filter((item) => item.state !== 'outOfScope');
    return {
      key: sec.head.id,
      number: sec.head.clause,
      text: sec.head.requirement,
      done: scoped.filter((item) => item.state === 'evidenced').length,
      total: scoped.length,
      rows: mergeOutside(rows.filter((r) => r.leaves.some(shownInTree)).map((r) => r.row)),
    };
  });
  const shownCards = clauseCards.filter((card) => card.rows.length > 0);

  const coverageV5 = (
    <section aria-labelledby="v5-heading">
      <h2 id="v5-heading" className="mb-3 text-h5 text-text-primary">
        Control Considerations and Their Reports
      </h2>
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-[260px]">
          <Input
            size="sm"
            placeholder="Search considerations e.g. 4.b.6"
            aria-label="Search Control Considerations"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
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

      {shownCards.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            icon={<SearchOutlined />}
            title="No Matching Control Considerations"
            description="Clear the search or the status filter to see every control consideration."
          />
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          {shownCards.map((card) => (
            <section
              key={card.key}
              aria-label={`${card.number} ${card.text}`}
              className="overflow-hidden rounded-lg border border-border bg-surface"
            >
              <header className="flex items-start justify-between gap-4 px-4 pb-3 pt-4">
                <div className="min-w-0">
                  <h3 className="text-body-sm-strong tabular-nums text-text-primary">{card.number}</h3>
                  <p className="mt-0.5 text-body-sm text-text-secondary">{card.text}</p>
                </div>
                <span className="flex shrink-0 items-center gap-1.5 text-caption text-text-secondary">
                  <ProgressRing value={card.done} total={card.total} size={16} accent="var(--ds-color-status-success-fill)" className="text-icon-subtle" />
                  <span>
                    <span className="text-caption-medium tabular-nums text-text-primary">{card.done}</span> of {card.total} Evidenced
                  </span>
                </span>
              </header>
              <div className="border-t border-border">
                <ConsiderationTable rows={card.rows} onPreview={setPreviewing} />
              </div>
            </section>
          ))}
        </div>
      )}
    </section>
  );

  // Two jobs, two sections, each with its action beside the facts it acts on:
  // make a new package for the selected period, or take the latest one.
  // No package yet: the same grey inset the facts would fill, holding what will appear here,
  // so the card keeps its shape when the first package arrives.
  const noPackage = (
    <div className={v2like ? 'mt-3 rounded-md bg-subtle' : 'mt-3'}>
      <EmptyState
        size="sm"
        icon={<Inventory2Outlined />}
        title="No Package Generated Yet"
        description="Your past generated packages appear here, ready to download."
      />
    </div>
  );
  const latestDetails = (
    <>
          <h2 className="text-body-sm-strong text-text-primary">Last Generated Package</h2>
          {latest ? (
            // On V2 the facts and Download sit together in one grey box under the heading.
            <div className={v2like ? 'mt-3 rounded-md bg-subtle p-3' : undefined}>
              {/* Every fact about the package in one aligned list under the heading. */}
              <dl
                className={[
                  'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2.5 text-caption',
                  v2like ? '' : 'mt-3 border-t border-border pt-3',
                ].join(' ')}
              >
                <div className="contents">
                  <dt className="text-text-secondary">Package ID</dt>
                  <dd className="min-w-0">
                    <CopyValue value={latest.id} label="Package ID" textClassName="text-caption-medium tabular-nums text-text-primary" />
                  </dd>
                </div>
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
                  <dt className="text-text-secondary">Readiness</dt>
                  <dd className="flex min-w-0 items-center gap-1.5">
                    <ReportStateChip state={latest.state} />
                    <InfoTip content={(unmapped ? UNMAPPED_STATE_HINT : PACKAGE_STATE_HINT)[latest.state] ?? REPORT_STATE[latest.state].label} label="About This Readiness" />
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
                  <dd className="min-w-0">
                    <GeneratedBy email={latest.generatedBy} />
                  </dd>
                </div>
              </dl>
              {/* Download fills the row; View, an outlined ⓘ beside it, opens what the package holds. */}
              <div className={['flex items-center gap-2', v2like ? 'mt-4' : 'mt-5'].join(' ')}>
                <div className="min-w-0 flex-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    fullWidth
                    startIcon={<FileDownloadOutlined sx={{ fontSize: 18 }} />}
                    loading={downloads.isDownloading(latest.id)}
                    onClick={() => downloads.start(latest.id)}
                  >
                    Download
                  </Button>
                </div>
                <Tooltip title="View Package">
                  <span className="shrink-0">
                    <Button variant="secondary" size="sm" iconOnly aria-label="View Package" onClick={() => openReview('latest')}>
                      <InfoOutlined sx={{ fontSize: 18 }} />
                    </Button>
                  </span>
                </Tooltip>
              </div>
            </div>
          ) : (
            noPackage
          )}
    </>
  );

  const packageCard = (
    <section aria-label="Packages" className="overflow-hidden rounded-lg border border-border bg-surface">
      {/* 1. New package: the heading, the action, then the small print that qualifies it. */}
      <div className="p-4">
        <h2 className="text-body-sm-strong text-text-primary">New Evidence Package</h2>
        <p className="mt-1 text-caption text-text-secondary">
          {latest && !differentPeriod
            ? `Generated on ${formatDate(latest.sealedAt)}. Generate again to capture later changes.`
            : `Bundles ${included.length} IGA reports for the selected scope into one download.`}
        </p>
        {seal.job && (
          <div className="mt-4">
            <SealProgress seal={seal} framework={framework} stacked bare detail={`${included.length} reports`} onDownload={downloads.start} />
          </div>
        )}
        <div className="mt-4">{generateButton(true, true)}</div>
        {/* One quiet line: what a package is not, with the full scope a click away. */}
        <p className="mt-3 flex items-center gap-1.5 text-caption text-text-secondary">
          <InfoOutlined aria-hidden sx={{ fontSize: 14 }} className="shrink-0 text-icon-subtle" />
          <span>
            Audit evidence, not a certification.{' '}
            <TextAction onClick={() => setScopeOpen(true)} size="caption">Learn More</TextAction>
          </span>
        </p>
      </div>

      {/* 2. Latest package: an inset grey card under the white New Package area, holding which
          one, its facts and Download; every package is one link below the card. */}
      <div className="px-4 pb-4">
        <div className="rounded-md bg-subtle p-3">
          {latestDetails}
        </div>
        {seal.packages.length > 0 ? (
          <div className="mt-3 flex justify-center">
            <TextAction icon={<HistoryOutlined />} onClick={() => setHistoryOpen(true)}>
              View Package History ({seal.packages.length})
            </TextAction>
          </div>
        ) : null}
        <DownloadList downloads={downloads} className="mt-3" />
      </div>
    </section>
  );

  // V2 ---------------------------------------------------------------------------------
  // Read top to bottom: choose the period, see what the package for it holds and generate it, then
  // the evidence behind it as the rulebook's own tree, opened one level at a time.
  const [v2Open, setV2Open] = React.useState<string[]>(() =>
    // V2 and V6 show a single clause, so its tree starts open; the other layouts start folded.
    (v2like || layout === 'v6') && reqSections[0] ? ['all', 'iga', 'other'].map((p) => `${p}:${reqSections[0].head.id}`) : [],
  );
  const [samaInfoOpen, setSamaInfoOpen] = React.useState(false);
  const toggleV2 = (key: string) => setV2Open((o) => (o.includes(key) ? o.filter((k) => k !== key) : [...o, key]));
  const V2_PRESETS = PERIODS.filter((pr) => ['last-month', 'last-quarter', 'ytd'].includes(pr.value));

  /** A heading node that folds: its reference, its text, and a chevron. */
  const v2NodeButton = (node: ClauseNode, root = false) => {
    const open = v2Open.includes(node.key);
    return (
      <button
        type="button"
        aria-expanded={open}
        onClick={() => toggleV2(node.key)}
        className={[
          CLAUSE_GRID,
          'w-full rounded-md border border-border bg-surface p-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        ].join(' ')}
      >
        <ClauseTag>{node.number}</ClauseTag>
        {node.title ? (
          <span className="min-w-0">
            <span className="block text-body-strong text-text-primary">{node.title}</span>
            <span className="mt-0.5 block text-body-sm text-text-secondary">{node.text}</span>
          </span>
        ) : (
          <span className={['min-w-0', root || node.number.includes('.') ? 'text-body-strong text-text-primary' : 'text-body-sm-medium text-text-primary'].join(' ')}>
            {node.text}
          </span>
        )}
        <KeyboardArrowDownRounded
          sx={{ fontSize: 20 }}
          className={['shrink-0 text-icon transition-transform duration-200', open ? 'rotate-180' : ''].join(' ')}
          aria-hidden
        />
      </button>
    );
  };

  /** One level of the tree, each child on a curved line from its parent; folded nodes stay shut. */
  // `other`: the tree of control considerations other systems cover, where each is listed in full
  // with its source instead of folded into a note.
  const v2Level = (nodes: ClauseNode[], flat = false, other = false): React.ReactNode => {
    const rows: ({ kind: 'node'; node: ClauseNode } | { kind: 'run'; items: Requirement[] })[] = [];
    for (const n of nodes) {
      const out = !other && n.item && n.item.state === 'outOfScope' ? n.item : null;
      const last = rows[rows.length - 1];
      if (out && last?.kind === 'run') last.items.push(out);
      else if (out) rows.push({ kind: 'run', items: [out] });
      else rows.push({ kind: 'node', node: n });
    }
    return (
      <ul className={flat ? 'space-y-2' : 'ml-4 mt-2 space-y-2'}>
        {rows.map((row, i) => (
          <li
            key={row.kind === 'node' ? row.node.key : `run-${row.items[0].key}`}
            id={row.kind === 'node' ? `clause-${row.node.key}` : undefined}
            className={[flat ? '' : 'relative pl-6', 'scroll-mt-4'].join(' ')}
          >
            {/* `flat`: the first level inside an accordion, which is its own parent, so no connector. */}
            {!flat && i < rows.length - 1 && <span aria-hidden className="absolute -top-2 bottom-0 left-0 border-l border-border-strong" />}
            {!flat && <span aria-hidden className="absolute -top-2 left-0 h-[30px] w-4 rounded-bl-md border-b border-l border-border-strong" />}
            {row.kind === 'run' ? (
              <InfoBanner
                tone="info"
                description={`${runLabel(row.items)} evidenced outside IGA.`}
                actionLabel="View Details"
                linkInline
                onAction={() => setNotCovered(row.items)}
                className="!rounded-md"
              />
            ) : row.node.item && other ? (
              <div className="rounded-md bg-subtle p-3">
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3">
                  <ClauseTag>{row.node.item.number}</ClauseTag>
                  <div className="min-w-0">
                    {row.node.item.title && <p className="text-body-sm-medium text-text-primary">{row.node.item.title}</p>}
                    <p className={row.node.item.title ? 'mt-0.5 text-body-sm text-text-secondary' : 'text-body-sm text-text-primary'}>
                      {row.node.item.text}
                    </p>
                    {/* Where its evidence comes from, as a card like the IGA report cards: the
                        system named, what it holds under it. Neutral, since it is not in the package. */}
                    {row.node.item.source && (
                      <div className="mt-2.5 flex items-start gap-3 rounded-md border border-border bg-surface px-3 py-2.5">
                        <IconTile icon={<HubOutlined />} size="sm" tone="neutral" />
                        <div className="min-w-0 flex-1">
                          <span className="block text-body-sm-medium text-text-primary">
                            {row.node.item.sourceSystem ?? 'Other System'}
                          </span>
                          <span className="block text-caption text-text-secondary">{row.node.item.source}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : row.node.item ? (
              <ClauseItem item={row.node.item} onPreview={setPreviewing} titled />
            ) : (
              <>
                {v2NodeButton(row.node)}
                {v2Open.includes(row.node.key) && v2Level(row.node.children, false, other)}
              </>
            )}
          </li>
        ))}
      </ul>
    );
  };

  const v6Items = reqItems.filter((item) => item.state !== 'outOfScope');
  const v6Attention = v6Items.filter((item) => item.state !== 'evidenced');
  const v6Done = v6Items.filter((item) => item.state === 'evidenced');
  const v6Outside = reqItems.filter((item) => item.state === 'outOfScope');
  const v6Clause = reqSections[0]?.head;
  // Two cards: a note that tells the story in a few lines (Learn More opens the explainer), and the
  // tree of every control consideration, with those IGA does not cover folded into notes.
  const v6Total = v6Items.length + v6Outside.length;
  // Two trees of the same clause: what IGA covers, and what other systems cover. Their keys are
  // prefixed so folding a heading in one does not fold its twin in the other.
  // V7 keeps one card with the whole tree, those IGA does not cover folded into notes; V2 and V6 split it in two.
  const v6Trees = !reqSections[0]
    ? []
    : layout === 'v7'
    ? [
        {
          id: 'all',
          title: `All Control Considerations (${v6Total})`,
          description: `Each control consideration in ${v6Clause?.clause ?? ''} with its status and the IGA reports that evidence it.`,
          root: prefixTree(clauseTree(reqSections[0].head, reqSections[0].items), 'all'),
          other: false,
        },
      ]
    : [
        {
          id: 'iga',
          title: `Evidenced by IGA (${v6Items.length})`,
          description: `${v6Done.length} evidenced in full${v6Attention.length ? `, ${v6Attention.length} with gaps to close` : ''}. Each lists the IGA reports that evidence it.`,
          root: prefixTree(clauseTree(reqSections[0].head, v6Items), 'iga'),
          other: false,
        },
        {
          id: 'other',
          title: `Evidenced Outside IGA (${v6Outside.length})`,
          description: 'Evidenced by policy records, the authentication provider, the PAM system and other sources. Not part of this package.',
          root: prefixTree(clauseTree(reqSections[0].head, v6Outside), 'other'),
          other: true,
        },
      ].filter((t) => t.root.children.length > 0);
  const [gapsOpen, setGapsOpen] = React.useState(false);
  const [v6OpenCards, setV6OpenCards] = React.useState<string[]>([]);
  /** Opens the evidence tree down to one control consideration and scrolls to it. */
  const revealClause = (item: Requirement) => {
    const head = reqSections[0]?.head;
    if (!head) return;
    const parts = item.number.split('.');
    const ups = parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join('.'));
    setV6OpenCards((o) => (o.includes('iga') ? o : [...o, 'iga']));
    setV2Open((o) => [...new Set([...o, `iga:${head.id}`, ...ups.map((u) => `iga:node-${u}`)])]);
    // Twice: a closed section takes a moment to open and lay out, so one early scroll can land short.
    const go = () => document.getElementById(`clause-iga:${item.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(go, 80);
    window.setTimeout(go, 350);
    // Then mark where it landed: a brand outline around the clause that holds and fades, so in a
    // long, opened tree the reader does not have to find it again. A box-shadow ring follows the
    // box's rounded corners and moves nothing around it.
    window.setTimeout(() => {
      const row = document.getElementById(`clause-iga:${item.key}`);
      // The clause's own box, not the list item (which also holds the tree's connector indent).
      const el = (row?.querySelector(':scope > div') as HTMLElement | null) ?? row;
      if (!el || typeof el.animate !== 'function') return;
      const brand = getComputedStyle(document.documentElement).getPropertyValue('--ds-color-brand-primary').trim() || '#EB5424';
      el.animate(
        [
          { boxShadow: `0 0 0 2px ${brand}` },
          { boxShadow: `0 0 0 2px ${brand}`, offset: 0.65 },
          { boxShadow: '0 0 0 2px transparent' },
        ],
        { duration: 1800, easing: 'ease-out' },
      );
    }, 700);
  };
  /** From the review popup to the first report left out, where the page says why and what to do. */
  const showLeftOut = () => {
    setConfirmOpen(false);
    const gap = v6Attention.find((item) => item.evidence.some((e) => e.state === 'notAvailable'));
    // After the popup has closed: closing returns focus to its link, which would scroll back up.
    window.setTimeout(() => {
      if (unmapped) document.getElementById(`report-${reviewLeftOut[0]?.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      else if (gap) revealClause(gap);
    }, 400);
  };
  const v6Summary =
    `SAMA CSF ${v6Clause?.clause ?? ''} sets ${v6Total} control considerations for identity and access management. ` +
    `IGA evidences ${v6Items.length} of them: ${v6Done.length} in full` +
    `${v6Attention.length ? ` and ${v6Attention.length} with gaps to close` : ''}. ` +
    `The other ${v6Outside.length} rely on other systems, such as the access policy and the PAM system, and are not part of this package.`;

  // The clause's story, shared by V2 and V6: two cards. A blue note that says it in a few lines
  // (Learn More opens the explainer), and an accordion holding the tree of every control
  // consideration, with 3.3.5 as its first card and those IGA does not cover folded into notes.
  const clauseStory = (
    <div className="space-y-3">
      {/* Introduces the split below; the figures live in the readiness card above, the
          explainer in the page header. */}
      <InfoBanner
        tone="info"
        // Stacked: the whole sentence shows, never clamped to two lines on a narrow column.
        layout="stacked"
        description={`The ${v6Total} control considerations of ${v6Clause?.clause ?? ''} are grouped below by what evidences them: ${v6Items.length} by IGA, each with the reports that go into the package, and ${v6Outside.length} by other systems, which stay outside it.`}
      />
      {v6Trees.map((tree) => {
        const open = v6OpenCards.includes(tree.id);
        return (
          <div key={tree.id} className="rounded-lg border border-border bg-surface">
            <button
              type="button"
              aria-expanded={open}
              aria-controls={`clause-tree-${tree.id}`}
              onClick={() => setV6OpenCards((o) => (o.includes(tree.id) ? o.filter((x) => x !== tree.id) : [...o, tree.id]))}
              className="flex w-full items-start gap-3 rounded-lg px-4 py-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-body-strong text-text-primary">{tree.title}</span>
                <span className="mt-0.5 block text-body-sm text-text-secondary">{tree.description}</span>
              </span>
              <KeyboardArrowDownRounded
                sx={{ fontSize: 20 }}
                className={['mt-0.5 shrink-0 text-icon transition-transform duration-200', open ? 'rotate-180' : ''].join(' ')}
                aria-hidden
              />
            </button>
            {open && (
              <div id={`clause-tree-${tree.id}`} className="border-t border-border p-3">
                {v2NodeButton(tree.root, true)}
                {v2Open.includes(tree.root.key) && v2Level(tree.root.children, false, tree.other)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  // ISO: no controls to group by, so the reports themselves, each saying whether it is in the package.
  const reportsSection = (
    <div className="space-y-3">
      <InfoBanner
        tone="info"
        layout="stacked"
        description="These reports are not mapped to Annex A controls. Your auditor decides which controls each one supports, using your organization's copy of the standard."
      />
      <PackageReportList evidence={requirements} onPreview={setPreviewing} />
    </div>
  );

  const v2Main = (
    <div className="space-y-8">
      {/* 1. The package: its period, what it would hold, and the action. */}
      <section aria-labelledby="v2-generate">
        {/* The main heading of the column; the package card and the evidence below are its parts. */}
        <h2 id="v2-generate" className="text-h5 text-text-primary">
          New Evidence Package
        </h2>
        <div className="mt-3">
          {/* The action sits with the period it acts on, at the right of the same row. */}
          <PeriodPicker
            presets={V2_PRESETS}
            value={periodValue}
            onChange={setPeriodValue}
            max={TODAY}
            variant="dropdown"
            actions={generateButton(false, true)}
          />
        </div>
        {/* The run started by the button above shows right under it, before the readiness card. */}
        {seal.job && (
          <div className="mt-3">
            <SealProgress seal={seal} framework={framework} onDownload={downloads.start} compact />
          </div>
        )}
        {v2like ? (
          // A white card holding two grey cards, a little apart: the title with the outcome and its
          // help, then the figure and its bar.
          <section aria-label="Package Readiness" className="mt-3 overflow-hidden rounded-lg border border-border bg-surface">
            <div className="space-y-1 p-2">
            <div className="flex items-center justify-between gap-4 rounded-t-md bg-subtle px-3 py-2.5">
              {/* What the figure below measures: how much of the package would be evidenced if generated now. */}
              <h3 className="text-body-sm-strong text-text-primary">Evidence Readiness of the New Package:</h3>
              <span className="flex items-center gap-3">
                <span className="flex items-center gap-2">
                  <ReportStateChip state={outcome} />
                  <InfoTip content={outcomeHelp} label="About the Expected Package Outcome" size={15} />
                </span>
                {/* What the package would hold, in the same review popup as Review and Generate. */}
                <TextAction onClick={() => openReview('generate')}>View Package</TextAction>
              </span>
            </div>
            <div className={['bg-subtle p-3', v6Attention.length && !unmapped ? '' : 'rounded-b-md'].join(' ')}>
              <p className="flex items-baseline gap-2 text-text-primary">
                <span className="text-h3 tabular-nums">
                  {count('evidenced')} of {inScope}
                </span>
                <span className="text-body text-text-secondary">
                  {unmapped ? 'Reports Included in the Package' : 'Control Considerations Evidenced'}
                </span>
                {/* What the count counts, and what it leaves out. For reports, the outcome's help says it. */}
                {!unmapped && <InfoTip content={`Of the ${inScope} control considerations IGA covers, ${count('evidenced')} have full evidence for the selected scope${
                    count('partial') ? `, ${count('partial')} ${count('partial') === 1 ? 'is' : 'are'} partly evidenced` : ''
                  }${count('notAvailable') ? ` and ${count('notAvailable')} ${count('notAvailable') === 1 ? 'has' : 'have'} no data yet` : ''}.`} label="About This Count" size={15} />}
              </p>
              <StackedBar
                size="sm"
                className="mt-2"
                ariaLabel={`${readyPct}% covered: ${count('evidenced')} of ${inScope} ${unmapped ? 'reports in the package' : 'control considerations evidenced'}`}
                segments={STATES.filter((st) => st !== 'outOfScope' && !(unmapped && st === 'partial')).map((st) => ({
                  label: unmapped ? (st === 'evidenced' ? 'Included' : 'Left Out') : REPORT_STATE[st].label,
                  value: count(st),
                  color: BAR[st] as string,
                }))}
              />
            </div>
            {/* What is not fully evidenced, as an index: each clause jumps to its place below, where
                the reasons and the way to complete each one are. One place explains a gap, not two. */}
            {v6Attention.length > 0 && !unmapped && (
              <div className="rounded-b-md bg-subtle p-3">
                {/* Folded by default: the count says there is work; opening it lists the clauses. */}
                <button
                  type="button"
                  aria-expanded={gapsOpen}
                  aria-controls="readiness-gaps"
                  onClick={() => setGapsOpen((o) => !o)}
                  className="flex w-full items-center justify-between gap-3 rounded-sm p-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                >
                  <h4 className="flex min-w-0 items-center gap-2 text-body-sm-strong text-text-primary">
                    <LightbulbOutlined sx={{ fontSize: 18 }} className="shrink-0 text-[var(--ds-color-status-warning-fg)]" aria-hidden />
                    {/* Names the statuses the legend above counts, and only the ones that occur: the reader
                        connects these suggestions to those numbers. */}
                    <span className="min-w-0">
                      Suggestions for{' '}
                      {count('partial') > 0 && 'Partial'}
                      {count('partial') > 0 && count('notAvailable') > 0 && ' and '}
                      {count('notAvailable') > 0 && 'Not Available'}{' '}
                      Control Considerations <span className="text-text-secondary">({v6Attention.length})</span>
                    </span>
                  </h4>
                  <KeyboardArrowDownRounded
                    sx={{ fontSize: 20 }}
                    className={['shrink-0 text-icon transition-transform duration-200', gapsOpen ? 'rotate-180' : ''].join(' ')}
                    aria-hidden
                  />
                </button>
                {gapsOpen && (
                  <div id="readiness-gaps" className="mt-2.5 rounded-md border border-border bg-surface p-3">
                    {/* One instruction, then the clauses it is about; each clause jumps to its place below. */}
                    <p className="text-body-sm text-text-secondary">
                      These control considerations are{' '}
                      {[count('partial') > 0 && 'partially evidenced', count('notAvailable') > 0 && 'not available']
                        .filter(Boolean)
                        .join(' or ')}
                      . Select one to see how to complete it.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {v6Attention.map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => revealClause(item)}
                          aria-label={`Go to ${item.number}, ${item.title ?? item.text}`}
                          className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-2 py-0.5 text-text-link transition-colors hover:border-border-strong hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                        >
                          {/* The number for those who know the rulebook, the name for everyone else. */}
                          <span className="font-mono text-caption tabular-nums">{item.number}</span>
                          <span className="text-caption-medium">{item.title ?? item.text}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            </div>
            {/* V2 keeps what a package is as the card's grey footer strip; V7 says it in the page header. */}
            {layout === 'v2' && (
              <div className="border-t border-border-subtle bg-subtle px-4 py-3">
                <p className="flex min-w-0 items-center gap-2 text-body-sm text-text-secondary">
                  <InfoOutlined sx={{ fontSize: 16 }} className="shrink-0 text-icon-subtle" aria-hidden />
                  <span className="min-w-0">
                    A package is audit evidence, not a certification.{' '}
                    <TextAction onClick={() => setScopeOpen(true)}>Learn More</TextAction>
                  </span>
                </p>
              </div>
            )}
          </section>
        ) : (
        <>
        {/* The Evidence Readiness card's shape: the title with its seal and the action in one row,
            the figure and bar under them, and the small print attached to the bottom. */}
        <section aria-label="Package Readiness" className="mt-3 overflow-hidden rounded-lg border border-border bg-surface">
          <div className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <h3 className="text-body-sm-strong text-text-primary">Package Readiness</h3>
                <ReportStateChip state={outcome} />
                <InfoTip content={outcomeHelp} label="About the Expected Package Outcome" size={15} />
              </div>
            </div>
            {/* The figure and its split, set apart in one grey box. */}
            <div className="mt-3 rounded-md bg-subtle p-3">
            <p className="flex items-baseline gap-2 text-text-primary">
              <span className="text-h3 tabular-nums">
                {count('evidenced')} of {inScope}
              </span>
              <span className="text-body text-text-secondary">Control Considerations Evidenced</span>
            </p>
            <StackedBar
              size="sm"
              className="mt-2"
              ariaLabel={`${readyPct}% covered: ${count('evidenced')} of ${inScope} control considerations evidenced`}
              segments={STATES.filter((st) => st !== 'outOfScope').map((st) => ({
                label: REPORT_STATE[st].label,
                value: count(st),
                color: BAR[st] as string,
              }))}
            />
            </div>
          </div>
          <div className="border-t border-border-subtle bg-subtle px-4 py-3">
            <p className="flex min-w-0 items-center gap-2 text-body-sm text-text-secondary">
              <InfoOutlined sx={{ fontSize: 16 }} className="shrink-0 text-icon-subtle" aria-hidden />
              <span className="min-w-0">
                A package is audit evidence, not a certification.{' '}
                <TextAction onClick={() => setScopeOpen(true)}>Learn More</TextAction>
              </span>
            </p>
          </div>
        </section>
        </>
        )}
      </section>

      {/* 2. The evidence behind it, folded until the reader opens it. */}
      <section aria-labelledby="v2-evidence">
        {/* A part of Generate Package, so it takes the sub-heading size, not the section's. */}
        {/* An overline: small capitals that label the section under it without competing with the main heading. */}
        <h3 id="v2-evidence" className="text-overline uppercase text-text-secondary">
          {unmapped ? 'Reports and Their Package Status Within the Selected Scope' : 'Control Considerations and Their Reports Within the Selected Scope'}
        </h3>
        <div className="mt-3">{unmapped ? reportsSection : clauseStory}</div>
      </section>
    </div>
  );

  const v2Side = (
    <section aria-label="Last Generated Package" className="rounded-lg border border-border bg-surface p-4">
      {latestDetails}
      {seal.packages.length > 0 ? (
        <div className="mt-3 flex justify-center">
          <TextAction icon={<HistoryOutlined />} onClick={() => setHistoryOpen(true)}>
            View Package History ({seal.packages.length})
          </TextAction>
        </div>
      ) : null}
      <DownloadList downloads={downloads} className="mt-3" />
    </section>
  );

  const periodPicker = (
    <PeriodPicker
      presets={PERIODS.filter((p) => p.value !== 'this-quarter')}
      value={periodValue}
      onChange={setPeriodValue}
      max={TODAY}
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

      {tab === 'history' && <PackageHistoryTable packages={seal.packages} downloads={downloads} />}
    </div>
    </>
  );


  // The coverage card: title with the seal, the ring, and the scope note as its footer.
  // V3 leaves out the action, which lives in its package card.
  // V6 -------------------------------------------------------------------------------
  // The plain version. One question per block, in the order a reader asks them:
  // how ready am I (one sentence and a bar), what do I have to fix (open, with the reason and
  // the next step), what is already proven (one quiet row each). What IGA does not cover is one
  // line, a click away. No tree, no filters: the grouping is the status.
  const coverageV6 = (
    <>
    {/* First the answer, as a figure: how ready the next package is. Then the story behind it. */}
    <section aria-labelledby="v6-readiness" className="mb-8">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="v6-readiness" className="text-h5 text-text-primary">
          Package Readiness
        </h2>
        <span className="flex items-center gap-2">
          <ReportStateChip state={outcome} />
          <InfoTip content={outcomeHelp} label="About Package Readiness" size={15} />
        </span>
      </div>
      <div className="rounded-lg border border-border bg-surface p-4">
        <p className="flex items-baseline gap-2 text-text-primary">
          <span className="text-h3 tabular-nums">
            {count('evidenced')} of {inScope}
          </span>
          <span className="text-body text-text-secondary">Control Considerations Evidenced</span>
        </p>
        <StackedBar
          size="sm"
          className="mt-2"
          ariaLabel={`${readyPct}% covered: ${count('evidenced')} of ${inScope} control considerations evidenced`}
          segments={STATES.filter((st) => st !== 'outOfScope').map((st) => ({
            label: REPORT_STATE[st].label,
            value: count(st),
            color: BAR[st] as string,
          }))}
        />
      </div>
    </section>
    <section aria-labelledby="v6-story">
      <h2 id="v6-story" className="text-overline uppercase text-text-secondary">
        Evidence by Control Consideration
      </h2>
      <div className="mt-3">{clauseStory}</div>
    </section>
    </>
  );

  const coverageCard = (withAction: boolean) => (
    <section aria-label="Coverage" className="mb-4 overflow-hidden rounded-lg border border-border bg-surface">
      <div className="p-4">
        {/* Header: the title with the seal a package would carry, and the one action. */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          {coverageHeading}
          {withAction && generateButton(false)}
        </div>

        {/* The package being generated, under the button that started it. */}
        {withAction && seal.job && (
          <div className="mt-4">
            <SealProgress seal={seal} framework={framework} onDownload={downloads.start} />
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
        {/* The note and its "Learn More" read as one sentence on the left, like the package card's. */}
        <p className="flex min-w-0 items-center gap-2 text-body-sm text-text-secondary">
          <InfoOutlined sx={{ fontSize: 16 }} className="shrink-0 text-icon-subtle" aria-hidden />
          <span className="min-w-0">
            {scope.summary}{' '}
            <TextAction onClick={() => setScopeOpen(true)}>Learn More</TextAction>
          </span>
        </p>
      </div>
      )}
    </section>
  );

  return (
    <>
      <DetailShell
        avatar={<Avatar name={framework.name} icon={<VerifiedUserOutlined />} size="md" />}
        title={framework.pageTitle ?? framework.name}
        description={
          framework.pageDescription ?? framework.description
        }
        // The period governs every figure below and the next package, so it lives in the
        // fixed header, where it stays in view while the page scrolls.
        actions={
          layout === 'v7' ? (
            // What a package is, said once at the top right, with the full scope a click away.
            <p className="flex items-center gap-1.5 text-body-sm text-text-secondary">
              <InfoOutlined sx={{ fontSize: 16 }} className="shrink-0 text-icon-subtle" aria-hidden />
              <span>
                Not a certification.{' '}
                <TextAction onClick={() => setScopeOpen(true)}>Learn More</TextAction>
              </span>
            </p>
          ) : layout === 'v2' ? (
            // The way into what the clause asks and how IGA evidences it.
            <TextAction onClick={() => setSamaInfoOpen(true)}>{unmapped ? 'Learn About ISO/IEC 27001' : 'Learn About SAMA CSF 3.3.5'}</TextAction>
          ) : v2like ? undefined : periodPicker
        }
      >
        {v2like ? (
          <div className="ds-scroll ds-bleed-x ds-gutter-x -mb-5 min-h-0 flex-1 overflow-y-auto pb-5">
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="min-w-0">{v2Main}</div>
              <div className="min-w-0 lg:sticky lg:top-0">{v2Side}</div>
            </div>
          </div>
        ) : layout === 'v3' || layout === 'v4' || layout === 'v5' || layout === 'v6' ? (
          // The header stays put; everything below scrolls. Main column on the left, the
          // package card beside it, a card that stays in view while the main column scrolls.
          <div className="ds-scroll ds-bleed-x ds-gutter-x -mb-5 min-h-0 flex-1 overflow-y-auto pb-5">
            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="min-w-0">
                {layout === 'v6' ? (
                  coverageV6
                ) : (
                  <>
                    {coverageCard(false)}
                    {layout === 'v5' ? coverageV5 : layout === 'v4' ? coverageV4 : coverageV3}
                  </>
                )}
              </div>
              {/* Stays in view while the requirements scroll past. */}
              <div className="min-w-0 lg:sticky lg:top-0">{packageCard}</div>
            </div>
          </div>
        ) : (
          <div className="ds-scroll ds-bleed-x ds-gutter-x -mb-5 min-h-0 flex-1 overflow-y-auto pb-5">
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
        title="Tag Control Considerations"
        subtitle={tagging ? `Select the ${framework.name} control considerations that ${tagging.name} evidences.` : ''}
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

      <Modal
        open={notCovered !== null}
        onClose={() => setNotCovered(null)}
        title={`Evidenced Outside IGA (${notCovered?.length ?? 0})`}
        icon={<OpenInNewOutlined />}
        subtitle="These control considerations are evidenced by the source named under each one."
        width={600}
        footer={<Button onClick={() => setNotCovered(null)}>Close</Button>}
      >
        <ul className="space-y-3">
          {(notCovered ?? []).map((item) => (
            <li key={item.key} className={CLAUSE_GRID + ' rounded-md bg-subtle p-3'}>
              <ClauseTag>{item.number}</ClauseTag>
              <div className="min-w-0">
                {item.title && <p className="text-body-sm-medium text-text-primary">{item.title}</p>}
                <p className={item.title ? 'mt-0.5 text-body-sm text-text-secondary' : 'text-body-sm text-text-primary'}>{item.text}</p>
                {item.source && <p className="mt-1.5 text-caption text-text-tertiary">{item.source}</p>}
              </div>
              <span />
            </li>
          ))}
        </ul>
      </Modal>

      {/* From the regulator down to what IGA covers: SAMA, its framework, the subdomain, then IGA's
          part in it. About the rulebook, not about any one package. */}
      <IsoInfoModal open={unmapped && samaInfoOpen} onClose={() => setSamaInfoOpen(false)} reports={inScope} />
      <Modal
        open={!unmapped && samaInfoOpen}
        onClose={() => setSamaInfoOpen(false)}
        icon={<VerifiedUserOutlined />}
        title="About SAMA CSF 3.3.5"
        subtitle="From the regulator to the control considerations IGA evidences."
        width={800}
        footer={<Button onClick={() => setSamaInfoOpen(false)}>Close</Button>}
      >
        {/* Read as a research explainer: one plain answer first, then the chain of where 3.3.5 comes
            from (each level one line, its kind as an eyebrow), then what IGA does about it. */}
        <>
          <p className="text-body text-text-primary">
            SAMA CSF 3.3.5 is the part of Saudi Arabia&apos;s financial sector cyber security rules that covers who can
            access what, and how that access is approved, changed and reviewed. Organizations regulated by SAMA have to
            show they meet it, and the evidence for most of it lives in identity governance.
          </p>

          <section aria-labelledby="sama-chain">
            <h3 id="sama-chain" className="text-overline uppercase text-text-secondary">
              Where It Comes From
            </h3>
            <ol className="mt-3">
              {[
                {
                  kind: 'Regulator',
                  name: 'SAMA',
                  text:
                    'The Saudi Central Bank, known as the Saudi Arabian Monetary Authority until 2020, which kept the name SAMA. It supervises the banks, insurance companies and finance companies operating in Saudi Arabia, which it calls member organizations, and sets the rules they must follow.',
                  icon: <AccountBalanceOutlined />,
                },
                {
                  kind: 'Framework',
                  name: 'Cyber Security Framework 1.0',
                  text:
                    'Issued by SAMA in 2017 and mandatory for every member organization. It groups its requirements into domains and subdomains; each subdomain states a principle, an objective and numbered control considerations. Compliance is assessed against a maturity model, and member organizations are expected to reach at least level 3.',
                  icon: <MenuBookOutlined />,
                },
                {
                  kind: 'Domain',
                  name: '3.3 Cyber Security Operations and Technology',
                  text:
                    'One of four domains, alongside Leadership and Governance, Risk Management and Compliance, and Third Party Cyber Security. It covers how security is run day to day, such as asset management, change management, infrastructure security, logging and monitoring, and identity and access management.',
                  icon: <CategoryOutlined />,
                },
                {
                  kind: 'Subdomain',
                  name: '3.3.5 Identity and Access Management',
                  text: `Its objective is that only authorized people get access to information assets, and only the access their work needs. It sets ${v6Total} control considerations: an approved access policy that is monitored and measured, and what that policy must include, from need-to-know access and joiner, mover and leaver changes to approvals, periodic reviews, audit trails, multi-factor authentication and privileged access.`,
                  icon: <VerifiedUserOutlined />,
                },
              ].map((lvl, i, all) => {
                const last = i === all.length - 1;
                return (
                  <li key={lvl.kind} className="relative grid grid-cols-[32px_minmax(0,1fr)] gap-3 pb-4 last:pb-0">
                    {/* The thread from one level to the next. */}
                    {!last && <span aria-hidden className="absolute bottom-0 left-4 top-8 border-l border-border" />}
                    <IconTile icon={lvl.icon} size="sm" tone={last ? 'brand' : 'neutral'} />
                    <div className="min-w-0">
                      <span className="block text-caption text-text-tertiary">{lvl.kind}</span>
                      <span className={['block', last ? 'text-body-strong text-text-primary' : 'text-body-sm-medium text-text-primary'].join(' ')}>
                        {lvl.name}
                      </span>
                      <span className="mt-0.5 block text-body-sm text-text-secondary">{lvl.text}</span>
                      {/* The source itself, for anyone who wants SAMA's own wording. */}
                      {last && (
                        <span className="mt-2 block">
                          <TextAction
                            icon={<OpenInNewOutlined />}
                            iconPosition="end"
                            onClick={() => window.open(SAMA_335_URL, '_blank', 'noopener,noreferrer')}
                          >
                            Read 3.3.5 in the SAMA Rulebook
                          </TextAction>
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          <section aria-labelledby="sama-iga">
            <h3 id="sama-iga" className="text-overline uppercase text-text-secondary">
              What IGA Evidences
            </h3>
            <p className="mt-2 flex items-baseline gap-2">
              <span className="text-h3 tabular-nums text-text-primary">
                {v6Items.length} of {v6Total}
              </span>
              <span className="text-body-sm text-text-secondary">control considerations, from what IGA sees about access</span>
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {[
                { label: `Evidenced by IGA (${v6Items.length})`, items: v6Items, note: 'Access requests, approvals, changes and reviews.' },
                { label: `Evidenced Outside IGA (${v6Outside.length})`, items: v6Outside, note: 'Policy, architecture and authentication.' },
              ].map((col) => (
                <section key={col.label} className="rounded-md bg-subtle p-3">
                  <h4 className="text-body-sm-strong text-text-primary">{col.label}</h4>
                  <p className="text-caption text-text-secondary">{col.note}</p>
                  <ul className="mt-2.5 space-y-1.5">
                    {col.items.map((item) => (
                      <li key={item.key} className="flex items-start gap-2">
                        <ClauseTag>{item.number}</ClauseTag>
                        <span className="min-w-0 text-caption text-text-primary">{item.title ?? item.text}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </section>

          {/* What IGA's evidence is, and what it is not. */}
          <InfoBanner
            tone="info"
            description="IGA supplies the evidence for your SAMA assessment; the compliance decision rests with SAMA and your auditors."
          />
        </>
      </Modal>

      <ReportPreviewDrawer
        report={previewing ? (OPERATIONAL_REPORTS.find((r) => r.id === previewing.evidencedById) ?? null) : null}
        reportId={previewing && previewing.ref !== 'N/A' ? previewing.ref : undefined}
        from={period.from}
        to={period.to}
        onClose={() => {
          setPreviewing(null);
          if (previewFromReview) {
            setPreviewFromReview(false);
            setConfirmOpen(true);
          }
        }}
      />

      {/* Review before generating: the period, the seal it will carry, and every report going in. */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        icon={<Inventory2Outlined />}
        title={
          <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            {reviewMode === 'latest' && latest ? 'Package Details' : 'Review and Generate Package'}
            <ReportStateChip state={reviewMode === 'latest' && latest ? latest.state : outcome} />
          </span>
        }
        subtitle={(() => {
          const facts: { lead: string; value: string }[] =
            reviewMode === 'latest' && latest
              ? [
                  { lead: 'Package', value: latest.id },
                  { lead: 'Period', value: `${formatDate(latest.periodFrom)} – ${formatDate(latest.periodTo)}` },
                  { lead: 'Generated', value: formatDateTime(latest.sealedAt) },
                  { lead: 'By', value: latest.generatedBy },
                ]
              : [
                  { lead: 'Scope', value: `${period.label} (${formatDate(period.from)} – ${formatDate(period.to)})` },
                  { lead: 'Evidenced', value: `${count('evidenced')} of ${inScope} ${unmapped ? 'reports' : 'control considerations'}` },
                ];
          return (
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
          );
        })()}
        width={1200}
        height="85vh"
        disablePadding
        footer={
          reviewMode === 'latest' && latest ? (
            <>
              {/* What the download is, on the left, away from the actions. */}
              {/* Blue info text with its icon, no box. */}
              <p className="mr-auto flex items-center gap-1.5 text-body-sm text-[var(--ds-color-status-info-fg)]">
                <InfoOutlined sx={{ fontSize: 16 }} className="shrink-0" aria-hidden />
                {`Downloads as one ZIP file containing all ${reviewIncluded.length} reports.`}
              </p>
              <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
                Close
              </Button>
              <Button
                startIcon={<FileDownloadOutlined sx={{ fontSize: 18 }} />}
                loading={downloads.isDownloading(latest.id)}
                onClick={() => {
                  setConfirmOpen(false);
                  downloads.start(latest.id);
                }}
              >
                Download
              </Button>
            </>
          ) : (
            <>
              {/* Blue info text with its icon, no box. */}
              <p className="mr-auto flex items-center gap-1.5 text-body-sm text-[var(--ds-color-status-info-fg)]">
                <InfoOutlined sx={{ fontSize: 16 }} className="shrink-0" aria-hidden />
                {`The package is generated as one ZIP file containing all ${included.length} reports.`}
              </p>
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
          )
        }
      >
        {(() => {
          const rq = reviewQuery.trim().toLowerCase();
          const listed = reviewIncluded.filter(
            (rep) => !rq || rep.name.toLowerCase().includes(rq) || (REPORT_CODE[rep.id] ?? '').toLowerCase().includes(rq),
          );
          // The first report is previewed until the reader picks another, so the popup never opens empty.
          const pickedId = reviewPick ?? listed[0]?.id ?? null;
          const picked = pickedId ? OPERATIONAL_REPORTS.find((o) => o.id === pickedId) ?? null : null;
          return (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex min-h-0 flex-1">
                {/* Left, narrower: every report going in, searchable; one is previewed. */}
                <aside aria-label="Reports Included" className="flex w-[340px] shrink-0 flex-col border-r border-border">
                  <div className="shrink-0 px-4 pb-3 pt-4">
                    <h3 className="text-body-sm-strong text-text-primary">Preview Reports Included ({reviewIncluded.length})</h3>
                    <div className="mt-2">
                      <Input
                        size="sm"
                        placeholder="Search reports e.g. Access Certification"
                        aria-label="Search Reports"
                        value={reviewQuery}
                        onChange={(e) => setReviewQuery(e.target.value)}
                        startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                      />
                    </div>
                  </div>
                  {/* The DS NavList: one active row, outlined in brand on white, the rest quiet. */}
                  <div className="ds-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-3">
                    {listed.length ? (
                      <NavList
                        ariaLabel="Reports Included"
                        value={pickedId ?? ''}
                        onChange={setReviewPick}
                        items={listed.map((rep) => {
                          const clauses = unmapped ? [] : [...new Set(reviewClauses.filter((c) => c.subClause !== 'N/A' && c.evidencedById === rep.id).map((c) => c.subClause))];
                          return {
                            id: rep.id,
                            label: (
                              <span className="flex min-w-0 items-start gap-3 py-0.5">
                                <Avatar name={rep.name} size="s" kind="entity" />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-body-sm-medium text-text-primary">{rep.name}</span>
                                  {REPORT_CODE[rep.id] && (
                                    <span className="block text-caption tabular-nums text-text-tertiary">Report ID: {REPORT_CODE[rep.id]}</span>
                                  )}
                                  {clauses.length > 0 && (
                                    <span className="mt-1.5 flex flex-wrap items-center gap-1">
                                      {clauses.map((n) => (
                                        <ClauseTag key={n}>{n}</ClauseTag>
                                      ))}
                                    </span>
                                  )}
                                </span>
                              </span>
                            ),
                          };
                        })}
                      />
                    ) : (
                      <p className="px-2.5 py-6 text-center text-body-sm text-text-secondary">No report matches the search.</p>
                    )}
                  </div>
                  {/* One line however many are left out. The page says which and why, but only for the
                      scope selected on it, so an earlier package names its own from the info icon. */}
                  {reviewLeftOut.length > 0 && (
                    <p className="flex shrink-0 flex-wrap items-center gap-x-1.5 border-t border-border px-4 py-3 text-body-sm text-text-secondary">
                      {reviewLeftOut.length} {reviewLeftOut.length === 1 ? 'report is' : 'reports are'} left out of this package.
                      {record ? (
                        <InfoTip
                          content={`No data in the package period: ${reviewLeftOut.map((r) => r.name).join(', ')}.`}
                          label="About the Reports Left Out"
                        />
                      ) : (
                        <TextAction onClick={showLeftOut}>See Why</TextAction>
                      )}
                    </p>
                  )}
                </aside>

                {/* Right, wider: the chosen report's rows. */}
                <section aria-label="Report Preview" className="ds-scroll flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-6 pb-5 pt-4">
                  {picked ? (
                    <>
                      {/* A section heading as on the SoD resolution page: what is shown, with its ID in brackets. */}
                      <h2 className="shrink-0 truncate text-h5 text-text-primary">
                        <span className="font-normal text-text-secondary">Preview for </span>
                        {picked.name}
                        {REPORT_CODE[picked.id] && (
                          <span className="font-normal text-text-secondary"> (Report ID: {REPORT_CODE[picked.id]})</span>
                        )}
                      </h2>
                      {/* What the report does for the package: the control considerations it evidences in
                          full, in part, or not for this scope, each by number and name. */}
                      {(() => {
                        const rows = reviewClauses.filter((c) => c.evidencedById === picked.id && c.state !== 'outOfScope');
                        const list = (st: ClauseState) =>
                          rows
                            .filter((c) => c.state === st)
                            .map((c) => c.subClause)
                            .filter((n, i, all) => all.indexOf(n) === i);
                        // The page's own status words, coloured as the chips are, each followed by the
                        // clause numbers in the same boxes the page uses for them.
                        const parts = [
                          { st: 'evidenced' as ClauseState, tone: 'text-[var(--ds-color-status-success-fg)]' },
                          { st: 'partial' as ClauseState, tone: 'text-[var(--ds-color-status-warning-fg)]' },
                          { st: 'notAvailable' as ClauseState, tone: 'text-[var(--ds-color-status-danger-fg)]' },
                        ]
                          .map((p) => ({ ...p, nums: list(p.st) }))
                          .filter((p) => p.nums.length > 0);
                        // Unmapped: no controls to name, so what the report shows instead.
                        if (unmapped) return <p className="mb-4 mt-1 shrink-0 text-body-sm text-text-secondary">{picked.description}</p>;
                        if (!parts.length) return <div className="mb-4" />;
                        return (
                          <p className="mb-4 mt-1.5 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1.5 text-body-sm text-text-secondary">
                            {parts.map((p) => (
                              <span key={p.st} className="inline-flex flex-wrap items-center gap-1.5">
                                <span className={`text-body-sm-medium ${p.tone}`}>{REPORT_STATE[p.st].label}:</span>
                                {p.nums.map((n) => (
                                  <ClauseTag key={n}>{n}</ClauseTag>
                                ))}
                              </span>
                            ))}
                          </p>
                        );
                      })()}
                      <ReportPreviewBody
                        report={picked}
                        from={reviewFrom}
                        to={reviewTo}
                        rest="The package includes every row."
                        href={picked.href}
                      />
                    </>
                  ) : (
                    <div className="m-auto">
                      <EmptyState
                        icon={<DescriptionOutlined />}
                        title="Select a Report to Preview"
                        description={
                          reviewMode === 'latest' && latest
                            ? 'Check any report before downloading, or download the package as it is.'
                            : 'Check any report before generating, or generate the package straight away.'
                        }
                      />
                    </div>
                  )}
                </section>
              </div>
            </div>
          );
        })()}
      </Modal>

      <Drawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Package History"
        subtitle={`Every package generated for ${framework.name}.`}
        icon={<HistoryOutlined />}
        width={960}
      >
        <div className="w-full sm:w-[280px]">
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
          downloads={downloads}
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

      {/* Evidence status, multi-select: leave it empty to see every clause. */}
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

      {/* What a package is, and what it is not: read before relying on it in an assessment. */}
      <Modal
        open={scopeOpen}
        onClose={() => setScopeOpen(false)}
        icon={<Inventory2Outlined />}
        title="What an Evidence Package Is"
        subtitle="Its contents, its limits, and what stays with your organization."
        width={640}
        footer={<Button onClick={() => setScopeOpen(false)}>Close</Button>}
      >
        <dl className="space-y-4">
          {[
            {
              term: 'What It Contains',
              text: `The IGA reports ${unmapped ? 'listed on this page' : 'that evidence SAMA CSF 3.3.5'} for the selected scope, collected into one ZIP file with a unique package ID. The package is sealed when it is generated, so any later change to its contents can be detected.`,
            },
            {
              term: 'What It Is Not',
              text: unmapped
                ? 'A certification. An accredited certification body audits your organization and issues the ISO/IEC 27001 certificate. The package is evidence for that audit, and does not say which Annex A controls are met.'
                : 'A certification. Compliance with the SAMA Cyber Security Framework is assessed by SAMA and your auditors; the package is evidence for that assessment, not a verdict on it.',
            },
            {
              term: 'What Your Organization Still Owns',
              text: unmapped
                ? 'Your Statement of Applicability, matching each report to the controls it supports, judging whether each control works, and resolving the gaps the package records.'
                : 'Judging whether each control works, setting your maturity level, resolving the gaps the package records, and getting the approvals your process requires.',
            },
            {
              term: 'Its Limits',
              text: unmapped
                ? 'It covers identity and access governance only, and only the systems connected to IGA. Every other part of your information security management system needs its own evidence.'
                : `It covers identity and access governance only, and only the systems connected to IGA. The ${v6Outside.length} control considerations evidenced outside IGA, such as the access policy and multi-factor authentication, need evidence from those systems.`,
            },
          ].map((row) => (
            <div key={row.term}>
              <dt className="text-body-sm-strong text-text-primary">{row.term}</dt>
              <dd className="mt-0.5 text-body-sm text-text-secondary">{row.text}</dd>
            </div>
          ))}
          {/* The chips used across the page, each with what it means, so a status is never a guess. */}
          {!unmapped && <div>
            <dt className="text-body-sm-strong text-text-primary">What Each Status Means</dt>
            <dd className="mt-2 overflow-hidden rounded-md border border-border">
              {STATUS_MEANING.map((m) => (
                <div
                  key={m.state}
                  className="grid grid-cols-[140px_minmax(0,1fr)] items-start gap-3 border-b border-border-subtle px-3 py-2.5 last:border-b-0"
                >
                  <span className="pt-px">
                    <ReportStateChip state={m.state} />
                  </span>
                  <span className="text-body-sm text-text-secondary">{m.text}</span>
                </div>
              ))}
            </dd>
          </div>}
        </dl>
      </Modal>
    </>
  );
}

/** About ISO/IEC 27001 and what the package gives an auditor. About the standard, not a package. */
function IsoInfoModal({ open, onClose, reports }: { open: boolean; onClose: () => void; reports: number }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={<VerifiedUserOutlined />}
      title="About ISO/IEC 27001"
      subtitle="What the standard asks for, and where these reports help."
      width={640}
      footer={<Button onClick={onClose}>Close</Button>}
    >
      <dl className="space-y-4">
        {[
          {
            term: 'What It Is',
            text: 'The international standard for an information security management system: how an organization finds its security risks, treats them and keeps improving. The current edition was published in 2022.',
          },
          {
            term: 'What Annex A Is',
            text: 'A list of 93 controls in four themes: organizational, people, physical and technological. Your organization decides which ones apply and records them in its Statement of Applicability.',
          },
          {
            term: 'Who Certifies',
            text: 'An accredited certification body audits your organization and issues the certificate. ISO itself does not certify anyone.',
          },
          {
            term: 'Where These Reports Help',
            text: `The ${reports} reports show who has access, how it is given and removed, and how it is checked. They are not mapped to Annex A controls, so your auditor matches them to the controls that apply to you.`,
          },
        ].map((row) => (
          <div key={row.term}>
            <dt className="text-body-sm-strong text-text-primary">{row.term}</dt>
            <dd className="mt-0.5 text-body-sm text-text-secondary">{row.text}</dd>
          </div>
        ))}
      </dl>
      <TextAction
        icon={<OpenInNewOutlined />}
        iconPosition="end"
        onClick={() => window.open(ISO_27001_URL, '_blank', 'noopener,noreferrer')}
      >
        Read About the Standard on ISO.org
      </TextAction>
    </Modal>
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
      header: 'Control Consideration Text (Verbatim)',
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

const COVERED_BY_IGA_HELP =
  'Control considerations that IGA can evidence with its own reports. Each control consideration lists the reports that prove it and ' +
  'shows whether that evidence is complete for the selected period. Only these control considerations count toward readiness.';
const OTHER_SYSTEMS_HELP =
  'Control considerations that IGA cannot evidence, such as the access policy, multi-factor authentication and privileged ' +
  'account controls. Their evidence comes from other systems, like policy documents or your authentication ' +
  'and PAM tools, so they are listed for completeness and are not counted in readiness.';

/** An info icon in a card header that explains the card; hovering it never toggles the card. */
/** A node of the clause tree: a clause with its own evidence, or a heading the rulebook groups clauses under. */
interface ClauseNode {
  key: string;
  number: string;
  title?: string;
  text: string;
  item?: Requirement;
  children: ClauseNode[];
}

/** Build the rulebook's tree from its numbering: 4.b.1 sits under 4.b, 4.b under 4, 4 under the clause. */
function clauseTree(head: ComplianceClause, items: Requirement[]): ClauseNode {
  const root: ClauseNode = { key: head.id, number: head.clause, text: head.requirement, children: [] };
  const byNumber = new Map<string, ClauseNode>();
  const parentOf = (number: string): ClauseNode => {
    if (!number.includes('.')) return root;
    const up = number.split('.').slice(0, -1).join('.');
    let node = byNumber.get(up);
    if (!node) {
      const text = SAMA_GROUPS[up] ?? SAMA_LEADS[`${head.clause} ${up}`] ?? '';
      node = { key: `node-${up}`, number: up, title: SAMA_TITLES[up], text, children: [] };
      byNumber.set(up, node);
      parentOf(up).children.push(node);
    }
    return node;
  };
  for (const item of items) {
    const node: ClauseNode = { key: item.key, number: item.number, title: item.title, text: item.text, item, children: [] };
    byNumber.set(item.number, node);
    parentOf(item.number).children.push(node);
  }
  return root;
}

/** The same tree with every key prefixed, so two trees of one clause fold independently. */
function prefixTree(node: ClauseNode, prefix: string): ClauseNode {
  return { ...node, key: `${prefix}:${node.key}`, children: node.children.map((c) => prefixTree(c, prefix)) };
}

/** A node shows when it, or anything under it, passes the search and the status filter. */
function nodeVisible(node: ClauseNode, shown: (item: Requirement) => boolean): boolean {
  return node.item ? shown(node.item) : node.children.some((c) => nodeVisible(c, shown));
}

/** "Clause 4.f.1 is", "Clauses 4.f.3 and 4.f.4 are", "Clauses 1 to 3 are". */
function runLabel(items: Requirement[]): string {
  if (items.length === 1) return `Control consideration ${items[0].number} is`;
  if (items.length === 2) return `Control considerations ${items[0].number} and ${items[1].number} are`;
  return `Control considerations ${items[0].number} to ${items[items.length - 1].number} are`;
}

/** A heading node of the tree (the clause itself, 4, 4.b): its reference and text. */
function NodeBar({ node, root = false }: { node: ClauseNode; root?: boolean }) {
  return (
    <div className={CLAUSE_GRID + ' rounded-md border border-border bg-surface p-3'}>
      <ClauseTag>{node.number}</ClauseTag>
      <span className={['min-w-0', root || node.number.includes('.') ? 'text-body-strong text-text-primary' : 'text-body-sm text-text-primary'].join(' ')}>
        {node.text}
      </span>
      <span />
    </div>
  );
}

/** A clause reference, e.g. 4.b.6: a quiet monospace tag, so it reads as a reference, never a count. */
function ClauseTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="mt-px w-fit shrink-0 rounded border border-border bg-surface px-1.5 font-mono text-caption tabular-nums text-text-secondary">
      {children}
    </span>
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
      {item.evidence.map((e) => (
        <ReportEvidenceCard key={e.id} evidence={e} onPreview={onPreview} />
      ))}
    </ul>
  );
}

/** One grid for every clause line: the reference, the text, and a pill on the right. */
const CLAUSE_GRID = 'grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3';

/** One clause, always open: reference, text verbatim, status pill, then the reports behind it. */
function ClauseItem({
  item,
  onPreview,
  titled = false,
}: {
  item: Requirement;
  onPreview: (clause: ComplianceClause) => void;
  /** Lead with the short name, the verbatim words under it (V2, V6). */
  titled?: boolean;
}) {
  return (
    <div className="rounded-md bg-subtle p-3">
      <div className={CLAUSE_GRID}>
        <ClauseTag>{item.number}</ClauseTag>
        {titled && item.title ? (
          <div className="min-w-0">
            <p className="text-body-sm-medium text-text-primary">{item.title}</p>
            <p className="mt-0.5 text-body-sm text-text-secondary">{item.text}</p>
          </div>
        ) : (
          <p className="min-w-0 text-body-sm text-text-primary">{item.text}</p>
        )}
        <ReportStateChip state={item.state} />
        {/* Under the text, whatever the width of the reference beside it. */}
        <div className="col-span-2 col-start-2 mt-2.5">
          <EvidenceList item={item} onPreview={onPreview} />
        </div>
      </div>
    </div>
  );
}

/** A row of a V5 clause table: a parent item rolling up its numbered items, or one control consideration. */
interface V5Row {
  id: string;
  /** How many parent rows sit above it, each one indent step. */
  depth: number;
  group: boolean;
  number: string;
  text: string;
  state: ClauseState;
  /** Evidenced out of total: control considerations for a parent row, reports for one consideration. */
  done: number;
  total: number;
  evidence: ComplianceClause[];
  /** Where the evidence comes from when IGA does not cover it. */
  source?: string;
  sourceSystem?: string;
  /** The neighbouring out-of-scope items this row stands for, shown as one range (1–3). */
  merged?: V5Row[];
}

/** Folds each run of neighbouring out-of-scope items at one level into a single range row. */
function mergeOutside(rows: V5Row[]): V5Row[] {
  const out: V5Row[] = [];
  for (const row of rows) {
    const last = out[out.length - 1];
    const outside = !row.group && row.state === 'outOfScope';
    const lastOutside = last && !last.group && last.state === 'outOfScope' && last.depth === row.depth;
    if (outside && lastOutside) {
      const merged = [...(last.merged ?? [last]), row];
      const systems = [...new Set(merged.map((m) => m.sourceSystem).filter(Boolean))];
      out[out.length - 1] = {
        ...last,
        id: `${merged[0].id}-${row.id}`,
        number: `${merged[0].number}–${row.number}`,
        text: systems.length ? `Covered by ${systems.join(', ')}` : `${merged.length} control considerations covered by other systems`,
        merged,
      };
    } else {
      out.push(row);
    }
  }
  return out;
}

function rollUp(states: ClauseState[]): ClauseState {
  if (states.every((s) => s === 'evidenced')) return 'evidenced';
  if (states.every((s) => s === 'notAvailable')) return 'notAvailable';
  return 'partial';
}

/** A parent row: rolls up the control considerations below it that IGA covers. */
function groupRow(number: string, text: string, kids: Requirement[], depth: number): V5Row {
  const scoped = kids.filter((k) => k.state !== 'outOfScope');
  const evidence = scoped
    .flatMap((k) => k.evidence)
    .filter((e, i, all) => all.findIndex((x) => (x.evidencedById ?? x.evidencedBy) === (e.evidencedById ?? e.evidencedBy)) === i)
    .sort((a, b) => a.ref.localeCompare(b.ref));
  return {
    id: `group-${number}`,
    depth,
    group: true,
    number,
    text,
    state: scoped.length ? rollUp(scoped.map((k) => k.state)) : 'outOfScope',
    done: scoped.filter((k) => k.state === 'evidenced').length,
    total: scoped.length,
    evidence,
  };
}

function itemRow(item: Requirement, depth: number): V5Row {
  return {
    id: item.key,
    depth,
    group: false,
    number: item.number,
    text: item.text,
    state: item.state,
    done: item.evidence.filter((e) => e.state === 'evidenced').length,
    total: item.evidence.length,
    evidence: item.evidence,
    source: item.source,
    sourceSystem: item.sourceSystem,
  };
}

const V5_INDENT = ['', 'pl-5', 'pl-10'];

/** A clause card's body: one row per control consideration, parents bold with their items indented. */
function ConsiderationTable({ rows, onPreview }: { rows: V5Row[]; onPreview: (clause: ComplianceClause) => void }) {
  const columns: Column<V5Row>[] = [
    {
      id: 'consideration',
      header: 'Control Consideration',
      width: 240,
      wrap: true,
      render: (r) => (
        <span className={['flex min-w-0 items-start gap-2.5', V5_INDENT[r.depth] ?? V5_INDENT[2]].join(' ')}>
          <ClauseTag>{r.number}</ClauseTag>
          <Tooltip
            title={
              r.merged ? (
                <ul className="space-y-1">
                  {r.merged.map((m) => (
                    <li key={m.id}>
                      <span className="tabular-nums">{m.number}</span> · {m.text}
                    </li>
                  ))}
                </ul>
              ) : (
                r.text
              )
            }
          >
            <span className={['line-clamp-2 min-w-0 text-text-primary', r.group ? 'text-body-sm-strong' : 'text-body-sm'].join(' ')}>
              {r.text}
            </span>
          </Tooltip>
        </span>
      ),
    },
    {
      id: 'state',
      header: 'Evidence Status',
      width: 196,
      render: (r) => {
        if (r.state === 'outOfScope') {
          return (
            <span className="flex items-center gap-2">
              <ReportStateChip state={r.state} />
              {(r.merged || r.source) && (
                <InfoTip content={
                    r.merged ? (
                      <ul className="space-y-1">
                        {r.merged.map((m) => (
                          <li key={m.id}>
                            <span className="tabular-nums">{m.number}</span> · {m.source ?? m.sourceSystem ?? 'Covered by other systems.'}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      r.source
                    )
                  } label="Where the Evidence Comes From" size={15} />
              )}
            </span>
          );
        }
        const reason = r.group
          ? null
          : r.evidence.length === 0
            ? 'No report is tagged with this control consideration yet.'
            : r.evidence.map(gapReason).find(Boolean) ?? null;
        return (
          <span className="flex items-center gap-2.5">
            {r.total > 0 && (
              <Tooltip
                title={
                  r.group
                    ? `${r.done} of ${r.total} control considerations evidenced`
                    : `${r.done} of ${r.total} ${r.total === 1 ? 'report' : 'reports'} evidenced`
                }
              >
                <span tabIndex={0} className="inline-flex shrink-0 items-center gap-1.5 text-icon-subtle">
                  <ProgressRing value={r.done} total={r.total} size={16} accent="var(--ds-color-status-success-fill)" />
                  <span className={['w-6 tabular-nums text-text-primary', r.group ? 'text-body-sm-strong' : 'text-body-sm'].join(' ')}>
                    {r.done}/{r.total}
                  </span>
                </span>
              </Tooltip>
            )}
            <ReportStateChip state={r.state} />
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
    {
      id: 'reports',
      header: 'Report IDs',
      width: 120,
      render: (r) =>
        r.evidence.length === 0 ? (
          <span className="text-text-tertiary">—</span>
        ) : (
          <Tooltip title={r.evidence.map((e) => `${e.ref} · ${e.evidencedBy}`).join('\n')}>
            <span
              tabIndex={0}
              className={['block truncate tabular-nums text-text-primary', r.group ? 'text-body-sm-strong' : 'text-body-sm'].join(' ')}
            >
              {r.evidence.map((e) => e.ref).join(' · ')}
            </span>
          </Tooltip>
        ),
    },
    {
      id: 'actions',
      header: '',
      width: 64,
      align: 'right',
      render: (r) => {
        const previewable = r.group
          ? []
          : r.evidence.filter((e) => e.evidencedById && OPERATIONAL_REPORTS.find((o) => o.id === e.evidencedById)?.href);
        if (previewable.length === 0) return null;
        return (
          <Menu
            ariaLabel={`Actions for ${r.number}`}
            items={previewable.map((e) => ({
              label: `Preview ${e.evidencedBy}`,
              icon: <VisibilityOutlined sx={{ fontSize: 18 }} />,
              onClick: () => onPreview(e),
            }))}
          />
        );
      },
    },
  ];
  return <DataTable framed={false} columns={columns} rows={rows} />;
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
          <span className="text-caption-medium text-text-secondary">Control Considerations Tagged ({tags.length})</span>
          <TextAction icon={<EditOutlined />} onClick={onEdit}>
            {tags.length ? 'Edit Control Considerations' : 'Tag Control Considerations'}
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
          <p className="mt-1 text-caption text-text-secondary">This report is not tagged with any control consideration of this framework.</p>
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

/**
 * Who generated a package: avatar and name, with the identity card one hover away. An address
 * that is not a governed identity falls back to the address itself, without the card.
 */
function GeneratedBy({ email }: { email: string }) {
  const identity = React.useMemo(() => listUserIdentities().find((u) => u.email === email), [email]);
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <Avatar name={identity?.name ?? email} size="xs" kind="person" />
      <span className="min-w-0 truncate text-caption-medium text-text-primary" title={email}>
        {identity?.name ?? email}
      </span>
      {identity && <IdentityTip identity={identity} />}
    </span>
  );
}

/** Every package generated for this framework, newest first. */
function PackageHistoryTable({ packages, downloads }: { packages: SealedPackage[]; downloads: DownloadState }) {
  const columns: Column<SealedPackage>[] = [
    { id: 'id', header: 'Package ID', width: '18%', render: (p) => p.id },
    {
      id: 'period',
      header: 'Period Covered',
      width: '18%',
      render: (p) => `${formatDate(p.periodFrom)} – ${formatDate(p.periodTo)}`,
    },
    { id: 'sealed', header: 'Generated', width: '17%', render: (p) => formatDateTime(p.sealedAt) },
    {
      id: 'by',
      header: 'Generated By',
      width: '17%',
      // A person by avatar and name, with their identity one hover away; a scheduled run is the system.
      render: (p) =>
        p.generatedBy.includes('@') ? (
          <GeneratedBy email={p.generatedBy} />
        ) : (
          <span className="flex min-w-0 items-center gap-2">
            <Avatar name="Scheduler" size="s" icon={<ScheduleOutlined />} />
            <span className="min-w-0 truncate">Scheduler</span>
          </span>
        ),
    },
    {
      id: 'seal',
      header: 'Outcome',
      width: '10%',
      wrap: true,
      render: (p) =>
        (p.status ?? 'ready') === 'ready' ? <ReportStateChip state={p.state} /> : <span className="text-text-tertiary">—</span>,
    },
    { id: 'status', header: 'Status', width: '10%', wrap: true, render: (p) => <ReportStateChip state={p.status ?? 'ready'} /> },
    {
      id: 'actions',
      header: 'Actions',
      width: '10%',
      align: 'right',
      render: (p) => {
        const ready = (p.status ?? 'ready') === 'ready';
        return (
          <Tooltip
            title={
              downloads.isDownloading(p.id)
                ? 'Downloading'
                : ready
                  ? 'Download Package'
                  : p.status === 'sealing'
                    ? 'Available once generated'
                    : 'Nothing to download'
            }
          >
            <span>
              <Button
                size="sm"
                variant="tertiary"
                iconOnly
                disabled={!ready}
                loading={downloads.isDownloading(p.id)}
                aria-label={`Download ${p.id}`}
                onClick={() => downloads.start(p.id)}
              >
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
