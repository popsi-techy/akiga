'use client';

import * as React from 'react';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import ArrowDownward from '@mui/icons-material/ArrowDownward';
import ExpandMore from '@mui/icons-material/ExpandMore';
import AltRouteOutlined from '@mui/icons-material/AltRouteOutlined';
import AssignmentTurnedInOutlined from '@mui/icons-material/AssignmentTurnedInOutlined';
import GppMaybeOutlined from '@mui/icons-material/GppMaybeOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import BarChartIcon from '@mui/icons-material/BarChart';
import PieChart from '@mui/icons-material/PieChart';
import {
  BarChart,
  Card,
  DataTable,
  DonutChart,
  IdentityCell,
  InfoBanner,
  StatTile,
  StatusChip,
  Tooltip,
  type Column,
  type StatTone,
  type StatusIntent,
} from '@ds/components';
import { RiskScoreChip } from '@/components/product/directory';
import { SeverityChip } from '@/components/product/sod/labels';
import type { Severity } from '@/data/sod-types';
import { INSIGHTS_SECTION_ID, OVERVIEW_SECTION_ID } from '@/data/governance-analytics-v2';
import { LIST_SEPARATOR, NOBODY, STATUS_TONE, type DerivedInsight, type DerivedKpi, type DerivedRow, type DerivedSection } from '@/data/governance-analytics-v2-derive';

/**
 * One section of a rendered report: its charts, then its table.
 *
 * Charts before table, always. The charts say *what to notice*; the table says *exactly
 * what is happening*. A reader who meets the table first has to build the summary
 * themselves, which is the work the section exists to have already done.
 *
 * Overview is the exception: eight `StatTile`s in the same 4-across row as the
 * dashboard, under a plain heading with no wrapping card, and it cannot be
 * reordered — it opens the document.
 *
 * In edit mode a content block grows a pair of move buttons. Drag-to-reorder is
 * parked — the handle fought the document more than it helped.
 */
export function ReportSectionBlock({
  section,
  editing = false,
  isFirst,
  isLast,
  onMove,
}: {
  section: DerivedSection;
  editing?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
  onMove?: (direction: -1 | 1) => void;
}) {
  const { def, rows, charts, filterSummary, kpis, insights, insight } = section;
  const isOverview = def.id === OVERVIEW_SECTION_ID;
  const isInsights = def.id === INSIGHTS_SECTION_ID;
  // Open by default: a report is read top to bottom, and collapsing is the reader's choice
  // for the blocks they are done with — not something the document decides for them.
  const [open, setOpen] = React.useState(true);
  const bodyId = `${React.useId()}-body`;

  // An insight's link asks for this section: open it if collapsed, then outline it for a
  // moment so the eye finds it once the scroll lands.
  const [flash, setFlash] = React.useState(false);
  const flashTimer = React.useRef<ReturnType<typeof setTimeout>>();
  React.useEffect(() => {
    const onReveal = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== def.id) return;
      setOpen(true);
      setFlash(true);
      clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setFlash(false), 1400);
    };
    window.addEventListener(REVEAL_SECTION_EVENT, onReveal);
    return () => {
      window.removeEventListener(REVEAL_SECTION_EVENT, onReveal);
      clearTimeout(flashTimer.current);
    };
  }, [def.id]);

  const columns: Column<DerivedRow>[] = def.columns.map((c) => ({
    id: c.id,
    header: c.header,
    width: c.width,
    sortable: true,
    align: c.type === 'num' || c.type === 'risk' || c.type === 'severity' ? ('right' as const) : undefined,
    value: (r: DerivedRow) => r[c.id],
    render: (r: DerivedRow) => {
      if (c.type === 'risk') return <RiskScoreChip score={Number(r[c.id])} />;
      if (c.type === 'severity') {
        const level = String(r[c.id]).toLowerCase() as Severity;
        return <SeverityChip severity={level} />;
      }
      if (c.type === 'list') {
        // Plain text, not chips: the first name, then "+n" with the rest on hover.
        const names = String(r[c.id] ?? '').split(LIST_SEPARATOR).filter(Boolean);
        if (names.length === 0) return <span className="text-text-tertiary">None</span>;
        return (
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-text-primary" title={names[0]}>
              {names[0]}
            </span>
            {names.length > 1 && (
              <Tooltip title={names.slice(1).join(', ')}>
                <span
                  tabIndex={0}
                  aria-label={`${names.length - 1} more: ${names.slice(1).join(', ')}`}
                  className="shrink-0 cursor-help text-caption-medium text-text-secondary"
                >
                  +{names.length - 1}
                </span>
              </Tooltip>
            )}
          </span>
        );
      }
      if (c.type === 'person') {
        // Nobody there: an unlinked orphan account has no user identity; a review can have no
        // reviewer yet. Say so, quietly, rather than an avatar for "Nobody".
        if (!r[c.id] || r[c.id] === NOBODY) {
          return <span className="text-text-tertiary">{c.id === 'reviewer' ? 'Unassigned' : 'No user identity'}</span>;
        }
        const email = r[`${c.id}Email`];
        // `<id>Kind: 'entity'` marks an account rather than a person — square avatar.
        const kind = r[`${c.id}Kind`] === 'entity' ? 'entity' : 'person';
        return <IdentityCell name={String(r[c.id])} email={email != null ? String(email) : undefined} kind={kind} />;
      }
      if (c.type === 'status') {
        const v = String(r[c.id]);
        return <StatusChip intent={(STATUS_TONE[v] ?? 'neutral') satisfies StatusIntent} label={v} />;
      }
      if (c.type === 'owner' && r[c.id] === NOBODY) {
        return <span className="text-text-tertiary">{NOBODY}</span>;
      }
      if (c.type === 'num') return <span className="tabular-nums text-text-primary">{String(r[c.id])}</span>;
      return <span className="text-text-primary">{String(r[c.id])}</span>;
    },
  }));

  return (
    <section
      id={sectionAnchorId(def.id)}
      tabIndex={-1}
      className={[
        isOverview || isInsights
          ? 'transition-colors'
          : 'overflow-hidden rounded-xl border border-border-subtle bg-surface',
        // scroll-mt keeps the section's top edge clear of the viewport edge on arrival.
        'scroll-mt-6 outline-none transition-shadow duration-500',
        flash ? 'ring-2 ring-brand-subtle ring-offset-2' : '',
      ].join(' ')}
      aria-label={def.title}
    >
      {isOverview ? (
        <>
          <header className="mb-4">
            <h2 className="text-h5 text-text-primary">{def.title}</h2>
          </header>
          <OverviewKpiGrid kpis={kpis ?? []} />
        </>
      ) : isInsights ? (
        <>
          <header className="mb-4">
            <h2 className="text-h5 text-text-primary">{def.title}</h2>
          </header>
          <InsightList insights={insights ?? []} />
        </>
      ) : (
        <>
          {/*
            The whole header is the toggle: the title's button stretches over it with an
            ::after, so a reader can click anywhere on the bar, while the move buttons sit
            above that layer and keep their own clicks. The chevron is decoration — the
            button already announces expanded / collapsed.
          */}
          <header
            className={`relative flex items-center gap-4 px-6 py-5 transition-colors hover:bg-surface-hover ${
              open ? 'border-b border-border-subtle' : ''
            }`}
          >
            <div className="min-w-0 flex-1">
              <h2 className="text-h5 text-text-primary">
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={bodyId}
                  onClick={() => setOpen((v) => !v)}
                  className="max-w-full border-0 bg-transparent p-0 text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-brand-subtle"
                >
                  <span className="text-h5 text-text-primary">{def.title}</span>
                </button>
              </h2>
              <p className="mt-1 text-body-sm text-text-secondary">{def.subtitle}</p>
              {filterSummary && (
                <p className="mt-0.5 text-caption text-text-tertiary">Narrowed to — {filterSummary}</p>
              )}
            </div>
            {editing && onMove && (
              <div className="relative z-10">
                <MoveButtons title={def.title} isFirst={isFirst} isLast={isLast} onMove={onMove} />
              </div>
            )}
            <ExpandMore
              aria-hidden
              sx={{ fontSize: 22 }}
              className={`pointer-events-none shrink-0 text-icon transition-transform ${open ? 'rotate-180' : ''}`}
            />
          </header>

          <div id={bodyId} hidden={!open}>
          {/* The section's own finding first — what to notice, before the charts and
              rows that show it. No link: the reader is already here. */}
          {insight ? (
            <div className="px-6 pt-6">
              <InfoBanner
                layout="stacked"
                tone={insight.tone}
                title={insight.title}
                description={insight.action ? `${insight.description} ${insight.action}` : insight.description}
              />
            </div>
          ) : null}
          {charts.length > 0 && (
            // Two charts side by side only when each gets a readable width — the card, not
            // the viewport, decides. auto-fill keeps the empty column, so a section with
            // one chart stays the width of one instead of stretching across the row.
            <div className="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-5 border-b border-border-subtle px-6 py-6">
              {charts.map((chart) => (
                <Card
                  key={chart.id}
                  title={chart.title}
                  icon={chart.shape === 'donut' ? <PieChart /> : <BarChartIcon />}
                  className="h-full min-w-0"
                >
                  {chart.data.length === 0 ? (
                    <p className="text-body-sm text-text-tertiary">No data matches this section&rsquo;s filters.</p>
                  ) : chart.shape === 'donut' ? (
                    <DonutChart segments={chart.data} ariaLabel={chart.title} size={160} legendPlacement="right" />
                  ) : (
                    <BarChart bars={chart.data} ariaLabel={chart.title} />
                  )}
                </Card>
              ))}
            </div>
          )}

          <div className="px-6 py-6">
            <DataTable<DerivedRow>
              layout="fixed"
              columns={columns}
              rows={rows}
              paginated={rows.length > 10}
              emptyTitle="No data"
              emptyMessage="No records match this section's filters for the selected scope and date range."
            />
          </div>
          </div>
        </>
      )}
    </section>
  );
}

const OVERVIEW_TILE: Record<string, { icon: React.ReactNode; tone: StatTone }> = {
  routes: { icon: <AltRouteOutlined sx={{ fontSize: 22 }} />, tone: 'info' },
  grants: { icon: <AssignmentTurnedInOutlined sx={{ fontSize: 22 }} />, tone: 'brand' },
  'access-people': { icon: <PeopleOutlined sx={{ fontSize: 22 }} />, tone: 'info' },
  'peak-risk': { icon: <GppMaybeOutlined sx={{ fontSize: 22 }} />, tone: 'danger' },
  permissions: { icon: <VerifiedUserOutlined sx={{ fontSize: 22 }} />, tone: 'brand' },
  'high-risk': { icon: <WarningAmberOutlined sx={{ fontSize: 22 }} />, tone: 'warning' },
  unassigned: { icon: <PersonOffOutlined sx={{ fontSize: 22 }} />, tone: 'warning' },
  breaks: { icon: <PolicyOutlined sx={{ fontSize: 22 }} />, tone: 'danger' },
};

/**
 * The dashboard's top row — eight StatTiles, four across, sitting on the canvas
 * rather than inside a second card.
 */
function OverviewKpiGrid({ kpis }: { kpis: DerivedKpi[] }) {
  if (kpis.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border bg-subtle px-5 py-5 text-body-sm text-text-tertiary">
        Add at least one other section to see key figures here.
      </p>
    );
  }

  return (
    // Four across on a full-width report, fewer as it narrows — never a truncated label.
    <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-4">
      {kpis.map((k) => {
        const tile = OVERVIEW_TILE[k.id];
        return (
          <StatTile
            key={k.id}
            label={k.label}
            value={k.value}
            icon={tile?.icon}
            tone={tile?.tone ?? 'neutral'}
            hoverElevate
          />
        );
      })}
    </div>
  );
}

/** Fired with a section id; that section opens itself and flashes its outline. */
const REVEAL_SECTION_EVENT = 'report:reveal-section';
const sectionAnchorId = (id: string) => `report-section-${id}`;

/**
 * Take the reader from a finding to the section it was read off: open it (it may have
 * been collapsed), scroll it into view inside the report's own scroller, and move focus
 * there so keyboard and screen-reader users land where sighted readers do.
 */
function revealSection(id: string) {
  window.dispatchEvent(new CustomEvent(REVEAL_SECTION_EVENT, { detail: id }));
  // After the open has rendered, so the scroll measures the expanded section.
  requestAnimationFrame(() => {
    const el = document.getElementById(sectionAnchorId(id));
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
  });
}

/**
 * The findings, one design-system InfoBanner each (stacked layout), most urgent first —
 * the derive already orders them. The tone is the severity and the icon repeats it for
 * anyone who cannot rely on colour; the link takes the reader to the section the finding
 * came from.
 */
function InsightList({ insights }: { insights: DerivedInsight[] }) {
  if (insights.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border bg-subtle px-5 py-5 text-body-sm text-text-tertiary">
        No findings yet. Add sections such as SoD Policy Violations or Orphan Accounts to see insights here.
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {insights.map((i) => (
        <li key={i.id}>
          <InfoBanner
            layout="stacked"
            tone={i.tone}
            title={i.title}
            description={i.action ? `${i.description} ${i.action}` : i.description}
            actionLabel={`View in ${i.from}`}
            onAction={() => revealSection(i.id)}
          />
        </li>
      ))}
    </ul>
  );
}

function MoveButtons({
  title,
  isFirst,
  isLast,
  onMove,
}: {
  title: string;
  isFirst?: boolean;
  isLast?: boolean;
  onMove: (direction: -1 | 1) => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Tooltip title="Move up">
        <button
          type="button"
          disabled={isFirst}
          onClick={() => onMove(-1)}
          aria-label={`Move ${title} up`}
          className="rounded-md p-1 text-icon-subtle transition-colors hover:bg-surface-hover hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
        >
          <ArrowUpward sx={{ fontSize: 18 }} />
        </button>
      </Tooltip>
      <Tooltip title="Move down">
        <button
          type="button"
          disabled={isLast}
          onClick={() => onMove(1)}
          aria-label={`Move ${title} down`}
          className="rounded-md p-1 text-icon-subtle transition-colors hover:bg-surface-hover hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
        >
          <ArrowDownward sx={{ fontSize: 18 }} />
        </button>
      </Tooltip>
    </div>
  );
}
