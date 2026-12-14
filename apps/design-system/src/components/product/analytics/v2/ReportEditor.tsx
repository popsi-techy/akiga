'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import ViewAgendaOutlined from '@mui/icons-material/ViewAgendaOutlined';
import SummarizeOutlined from '@mui/icons-material/SummarizeOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import ScheduleSendOutlined from '@mui/icons-material/ScheduleSendOutlined';
import FullscreenOutlined from '@mui/icons-material/FullscreenOutlined';
import FullscreenExitOutlined from '@mui/icons-material/FullscreenExitOutlined';
import PictureAsPdfOutlined from '@mui/icons-material/PictureAsPdfOutlined';
import GridOnOutlined from '@mui/icons-material/GridOnOutlined';
import CircularProgress from '@mui/material/CircularProgress';
import { Button, FormSection, InfoBanner, Menu, StatusChip, Tooltip, useToast } from '@ds/components';
import { ScheduleDrawer } from '@/components/product/reports/ScheduleDrawer';
import {
  NameAndDescriptionFields,
  ReportDetailsFields,
  ScopeFields,
  SectionFields,
  commitDockSections,
  dockSectionCandidates,
} from './ReportConfigFields';
import { ReportSectionBlock } from './ReportSectionBlock';
import { deriveSection, type DerivedSection } from '@/data/governance-analytics-v2-derive';
import { formatDateTimeInZone } from '@/lib/datetime';
import { MINIORANGE_LOGO_SRC } from '@/components/product/email-templates/BaseEmailTemplatePreview';
import { getSystemSettings } from '@/data/system-settings';
import {
  isPinnedSection,
  createReportV2,
  deleteReportV2,
  describeOrganization,
  ORGANIZATION_NOUN,
  CURRENT_REPORT_USER,
  lastEdit,
  lastGeneratedAt,
  lastGeneratedBy,
  reportReference,
  shortTimelineLabel,
  draftReport,
  getReportV2,
  listReportsV2,
  timelineById,
  updateReportV2,
  SECTION_CATALOGUE,
  SECTION_CATEGORY_ORDER,
  DEFAULT_REPORT_DETAILS,
  DEFAULT_REPORT_CLASSIFICATION,
  CLASSIFICATION_LEVELS,
  type ReportClassification,
  REPORT_DETAIL_FIELDS,
  type ReportDetailField,
  type ReportDetailsConfig,
  type ReportOrganization,
  type ReportV2,
  type ReportSectionV2,
} from '@/data/governance-analytics-v2';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { CUSTOM_ANALYTICS_CRUMBS } from '@/data/reports';

/** The stages a new report moves through; an existing one opens straight into 'ready'. */
type Phase = 'config' | 'generating' | 'ready';
const GENERATE_MS = 2200;
const TEMPLATES_HREF = '/iga/governance-analytics-v2/templates';
const HOME_HREF = '/iga/governance-analytics-v2';

/** What the canvas says while it builds — plain, because a report is evidence, not theatre. */
const BUILD_STEPS = [
  'Gathering the data…',
  'Assembling the sections…',
  'Crunching the numbers…',
  'Laying out the report…',
];

/** A new report's starting sections: every catalogue default, in catalogue order. */
const defaultSections = (): ReportSectionV2[] =>
  SECTION_CATALOGUE.filter((s) => s.defaultOn).map((s) => ({
    id: s.id,
    enabled: true,
    filters: {},
    hiddenCharts: [],
  }));

/**
 * One report editor for every way in.
 *
 * From scratch it starts as a full-width form, and Generate slides it to a column with the
 * report building beside it. From a template or a saved report it opens straight into that
 * split, loaded from the store. Either way the form is on the left, the report is the
 * document on the right, and edits are unsaved changes until Save commits them — the same
 * disabled-until-dirty pattern a settings screen uses. The document shows the report as
 * last generated or saved, never the draft: what is on screen is what a reader would get.
 */
/**
 * An Oxford rule — the thick-and-thin pair a printed report frames its particulars with.
 *
 * Print convention, not a UI divider: the heavy line sits on the *outside* of the frame
 * (thick over thin on top, thin over thick below) so the pair points in at what it
 * encloses; it is drawn in a mid-grey (secondary text) — firm enough to read as a rule,
 * quieter than the type it frames; and it is set tight — a hairline 2px off a 3px rule —
 * with generous space before the content, the way book tables (booktabs) give their top
 * and bottom rules room.
 */
function ReportRule({ edge, className = '' }: { edge: 'top' | 'bottom'; className?: string }) {
  // One box, two borders — not two filled strips. Browsers snap a box's borders to whole
  // device pixels, but not a filled element's position: at 125% scaling a hairline that
  // starts 5 CSS px down (6.25 device px) lands off-grid and smears into a thicker line.
  // As a border it stays one crisp device row at any zoom, top rule and bottom alike.
  const weights = edge === 'top' ? 'border-t-[3px] border-b' : 'border-t border-b-[3px]';
  return (
    <div
      aria-hidden
      className={`box-content h-[2px] border-x-0 border-solid border-[var(--ds-color-text-secondary)] ${weights} ${className}`}
    />
  );
}

/** The parts of a report the document shows — the last generated or saved version. */
interface AppliedReport {
  name: string;
  description: string;
  organization: ReportOrganization;
  timelineId: string;
  sections: ReportSectionV2[];
  showLogo: boolean;
  details: ReportDetailsConfig;
  classification: ReportClassification;
}

export function ReportEditor({ reportId: existingId }: { reportId?: string }) {
  const router = useRouter();
  const toast = useToast();
  const isNew = !existingId;

  const seed = React.useMemo(draftReport, []);
  const [name, setName] = React.useState(isNew ? seed.name : '');
  const [description, setDescription] = React.useState(isNew ? seed.description : '');
  const [organization, setOrganization] = React.useState<ReportOrganization>(seed.organization);
  const [timelineId, setTimelineId] = React.useState(seed.timelineId);
  const [showLogo, setShowLogo] = React.useState(seed.showLogo ?? true);
  const [details, setDetails] = React.useState<ReportDetailsConfig>(seed.details ?? DEFAULT_REPORT_DETAILS);
  const [classification, setClassification] = React.useState<ReportClassification>(
    seed.classification ?? DEFAULT_REPORT_CLASSIFICATION,
  );
  /**
   * The report as last generated or saved — what the preview draws. The form edits a
   * draft; nothing reaches the document until Save changes commits it, so a half-typed
   * description never appears in a report someone may be reading or about to download.
   */
  const [applied, setApplied] = React.useState<AppliedReport | null>(null);
  const [sections, setSections] = React.useState<ReportSectionV2[]>(() => (isNew ? defaultSections() : []));

  const [phase, setPhase] = React.useState<Phase>(isNew ? 'config' : 'ready');
  const [step, setStep] = React.useState(0);
  const [reportId, setReportId] = React.useState<string | null>(existingId ?? null);
  const [dirty, setDirty] = React.useState(false);
  // New reports render on the server the same as the client; existing ones read the
  // localStorage-backed store, so they resolve only after mount.
  const [loaded, setLoaded] = React.useState(isNew);
  const [notFound, setNotFound] = React.useState(false);
  /** The saved report's own facts — who made it, when it last ran, what to quote. */
  const [meta, setMeta] = React.useState<{
    createdBy: string;
    createdAt: string;
    generatedBy: string;
    generatedAt: string;
    edit: { by: string; at: string } | null;
    reference: string;
  } | null>(null);
  const metaOf = (r: ReportV2) => ({
    createdBy: r.createdBy,
    createdAt: r.createdAt,
    generatedBy: lastGeneratedBy(r),
    generatedAt: lastGeneratedAt(r),
    edit: lastEdit(r),
    reference: reportReference(r),
  });
  // Reports print times on the tenant's clock (System Settings › Locale), read after mount
  // because the settings store is localStorage-backed.
  const [tenantZone, setTenantZone] = React.useState('UTC');
  React.useEffect(() => setTenantZone(getSystemSettings().locale.timezoneId || 'UTC'), []);

  // Document-level view + delivery state — the report on the right, not the form.
  const [formCollapsed, setFormCollapsed] = React.useState(false);
  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  const customReports = React.useMemo(() => listReportsV2(), []);

  const markDirty = () => reportId && setDirty(true);
  const timer = React.useRef<ReturnType<typeof setTimeout>>();
  React.useEffect(() => () => clearTimeout(timer.current), []);

  React.useEffect(() => {
    if (isNew || !existingId) return;
    const r = getReportV2(existingId);
    if (!r) {
      setNotFound(true);
      setLoaded(true);
      return;
    }
    setName(r.name);
    setDescription(r.description);
    setOrganization(r.organization);
    setTimelineId(r.timelineId);
    setShowLogo(r.showLogo ?? true);
    setDetails(r.details ?? DEFAULT_REPORT_DETAILS);
    setClassification(r.classification ?? DEFAULT_REPORT_CLASSIFICATION);
    setSections(r.sections);
    setApplied({
      name: r.name,
      description: r.description,
      organization: r.organization,
      timelineId: r.timelineId,
      sections: r.sections,
      showLogo: r.showLogo ?? true,
      details: r.details ?? DEFAULT_REPORT_DETAILS,
      classification: r.classification ?? DEFAULT_REPORT_CLASSIFICATION,
    });
    setReportId(r.id);
    setMeta(metaOf(r));
    setDirty(false);
    setPhase('ready');
    setLoaded(true);
  }, [existingId, isNew]);

  React.useEffect(() => {
    if (phase !== 'generating') return;
    const t = setInterval(() => setStep((s) => (s + 1) % BUILD_STEPS.length), 650);
    return () => clearInterval(t);
  }, [phase]);

  useSetBreadcrumbs(
    React.useMemo(
      () =>
        isNew
          ? [
              ...CUSTOM_ANALYTICS_CRUMBS,
              { label: 'Create Report', href: TEMPLATES_HREF },
              { label: 'From Scratch' },
            ]
          : [...CUSTOM_ANALYTICS_CRUMBS, { label: name || 'Report' }],
      [isNew, name],
    ),
  );

  const draftSnapshot = (): AppliedReport => ({
    name: name.trim(),
    description: description.trim(),
    organization,
    timelineId,
    sections,
    showLogo,
    details,
    classification,
  });

  const scopeIncomplete = organization.scope !== 'entire' && !organization.value;
  const problem = !name.trim()
    ? 'Give the report a name.'
    : scopeIncomplete
      ? `Select ${/^[aeiou]/i.test(ORGANIZATION_NOUN[organization.scope]) ? 'an' : 'a'} ${ORGANIZATION_NOUN[organization.scope].toLowerCase()} for this report.`
      : sections.length === 0
        ? 'Include at least one section.'
        : null;

  const split = phase !== 'config';

  const generate = () => {
    if (problem) return;
    const report = createReportV2({
      ...seed,
      name: name.trim(),
      description: description.trim(),
      organization,
      timelineId,
      sections,
      showLogo,
      details,
      classification,
      status: 'ready',
      generatedBy: CURRENT_REPORT_USER,
    });
    setReportId(report.id);
    setApplied(draftSnapshot());
    setMeta(metaOf(report));
    setDirty(false);
    setStep(0);
    setPhase('generating');
    timer.current = setTimeout(() => setPhase('ready'), GENERATE_MS);
  };

  const save = () => {
    if (!reportId || problem || !dirty) return;
    const saved = updateReportV2(reportId, {
      editedBy: CURRENT_REPORT_USER,
      editedAt: new Date().toISOString(),
      name: name.trim(),
      description: description.trim(),
      organization,
      timelineId,
      sections,
      showLogo,
      details,
      classification,
    });
    setApplied(draftSnapshot());
    if (saved) setMeta(metaOf(saved));
    setDirty(false);
    toast.success('Changes saved.');
  };

  const cancel = () => {
    // The report is created on Generate; leaving a new one without keeping it removes it.
    if (isNew && reportId) deleteReportV2(reportId);
    router.push(TEMPLATES_HREF);
  };

  const editSections = (next: ReportSectionV2[]) => {
    setSections(commitDockSections(sections, next));
    markDirty();
  };

  const download = (format: 'PDF' | 'CSV') => {
    toast.success(`Preparing “${name.trim() || 'report'}” as ${format}. It will download shortly.`);
  };

  // The report as last saved, derived with the same code the reader would see.
  const shown: AppliedReport = applied ?? draftSnapshot();
  // Grouped by category, in the same order the section list uses, so a section turned on
  // later lands inside its category rather than at the end of the document. Within a
  // category, sections keep the order the report saved them in.
  const categoryRank = (c: string) => {
    const i = (SECTION_CATEGORY_ORDER as string[]).indexOf(c);
    return i < 0 ? SECTION_CATEGORY_ORDER.length : i;
  };
  const preview: DerivedSection[] = split
    ? shown.sections
        .map((cfg) => deriveSection(cfg, shown.organization, shown.sections))
        .filter((s): s is DerivedSection => s !== null)
        .map((section, order) => ({ section, order }))
        .sort((a, b) => categoryRank(a.section.def.category) - categoryRank(b.section.def.category) || a.order - b.order)
        .map(({ section }) => section)
    : [];
  const timeline = timelineById(shown.timelineId);
  const classificationLevel = shown.classification.enabled
    ? CLASSIFICATION_LEVELS.find((c) => c.id === shown.classification.level)
    : undefined;

  /**
   * The report's particulars, as a document states them, in REPORT_DETAIL_FIELDS order —
   * what the report is and who created it first, then when it was created, edited and
   * generated. Only the fields the report includes, split so the columns stay balanced:
   * the left takes the extra row when the count is odd. Labels are fixed-width so the
   * values line up down each column.
   */
  const detailValues: Record<ReportDetailField, string> = {
    scope: describeOrganization(shown.organization),
    dateRange: timeline ? `${shortTimelineLabel(timeline.label)} (${timeline.covers})` : '—',
    sectionsIncluded: String(shown.sections.length),
    reportId: meta?.reference ?? '—',
    createdBy: meta?.createdBy ?? seed.createdBy,
    createdOn: meta ? formatDateTimeInZone(meta.createdAt, tenantZone) : 'Not created yet',
    lastEditedBy: meta?.edit?.by ?? '—',
    lastEditedOn: meta?.edit ? formatDateTimeInZone(meta.edit.at, tenantZone) : '—',
    // Generated by/on describe the downloaded copy, so they are only known at download
    // time; the editor says so instead of guessing.
    generatedBy: 'Set on download',
    generatedOn: 'Set on download',
  };
  const detailRows = shown.details.enabled
    ? REPORT_DETAIL_FIELDS.filter((f) => !shown.details.hidden.includes(f.id)).map((f) => ({
        label: f.label,
        value: detailValues[f.id],
      }))
    : [];
  const leftCount = Math.ceil(detailRows.length / 2);
  const detailColumns = [detailRows.slice(0, leftCount), detailRows.slice(leftCount)].filter(
    (col) => col.length > 0,
  );

  if (!loaded) {
    return <div className="p-6 text-body-sm text-text-tertiary">Loading report…</div>;
  }

  if (notFound) {
    return (
      <div className="px-6 py-12">
        <div className="mx-auto max-w-md rounded-xl border border-border bg-surface p-6 text-center">
          <div className="text-h5 text-text-primary">That report no longer exists</div>
          <p className="mt-1 text-body-sm text-text-secondary">
            It may have been deleted from another tab. The reports list has everything that is still
            saved.
          </p>
          <div className="mt-4">
            <Link href={HOME_HREF}>
              <Button variant="secondary">Back to Reports</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ds-bleed-x -my-6 flex h-[calc(100%+var(--ds-space-12))] min-h-0">
      {/* The form — the whole page to start (new, from scratch), then a column on the left.
          Its header rides with it, so the report gets the full height beside it. */}
      <div
        className={[
          'flex shrink-0 flex-col overflow-hidden transition-[width] duration-300 ease-out',
          !split ? 'w-full' : formCollapsed ? 'w-0' : 'w-[380px] border-r border-border',
        ].join(' ')}
      >
        <div
          className={[
            'flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border bg-canvas py-3',
            split ? 'px-6' : 'px-8',
          ].join(' ')}
        >
          <h1 className="truncate text-h3 text-text-primary">
            {isNew ? 'New Report' : 'Modify Report'}
          </h1>
          <div className="flex flex-wrap items-center gap-3">
            {phase === 'ready' ? (
              // Disabled until an edit — the report is already saved, so there is
              // nothing to commit until something changes.
              <Button disabled={!dirty || problem !== null} onClick={save}>
                Save Changes
              </Button>
            ) : (
              <>
                <Button variant="tertiary" onClick={cancel}>
                  Cancel
                </Button>
                <Button
                  endIcon={phase === 'generating' ? undefined : <ArrowForwardOutlined />}
                  loading={phase === 'generating'}
                  disabled={problem !== null || phase === 'generating'}
                  onClick={generate}
                >
                  {phase === 'generating' ? 'Generating…' : 'Generate Report'}
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="ds-scroll min-h-0 flex-1 overflow-y-auto">
          <div
            className={[
              'flex w-full flex-col gap-8',
              split ? 'px-6 py-6' : 'max-w-[820px] px-8 pt-6 pb-8',
            ].join(' ')}
          >
            <FormSection title="Basic Details" icon={<DescriptionOutlined sx={{ fontSize: 18 }} />}>
              <NameAndDescriptionFields
                name={name}
                description={description}
                onName={(v) => {
                  setName(v);
                  markDirty();
                }}
                onDescription={(v) => {
                  setDescription(v);
                  markDirty();
                }}
                showLogo={showLogo}
                onShowLogo={(v) => {
                  setShowLogo(v);
                  markDirty();
                }}
                classification={classification}
                onClassification={(v) => {
                  setClassification(v);
                  markDirty();
                }}
              />
            </FormSection>

            <FormSection title="Scope and Timeline" icon={<TuneOutlined sx={{ fontSize: 18 }} />}>
              <ScopeFields
                organization={organization}
                timelineId={timelineId}
                onOrganization={(v) => {
                  setOrganization(v);
                  markDirty();
                }}
                onTimeline={(v) => {
                  setTimelineId(v);
                  markDirty();
                }}
              />
            </FormSection>

            {/* The report's own opening — its details, Overview and Insights — then every
                other section under its category, with Select all. */}
            <FormSection title="Report Summary" icon={<SummarizeOutlined sx={{ fontSize: 18 }} />}>
              <div className="flex flex-col gap-3">
                <ReportDetailsFields
                  bare
                  details={details}
                  onChange={(v) => {
                    setDetails(v);
                    markDirty();
                  }}
                />
                <SectionFields part="summary" sections={dockSectionCandidates(sections)} onChange={editSections} />
              </div>
            </FormSection>

            <FormSection title="Report Sections" icon={<ViewAgendaOutlined sx={{ fontSize: 18 }} />}>
              <SectionFields part="content" sections={dockSectionCandidates(sections)} onChange={editSections} />
            </FormSection>
          </div>
        </div>
      </div>

      {/* The canvas — a column that mirrors the form: a docked header band, then the report
          on a subtle backdrop below it. Its header sits at the same height as the form's, so
          the two bands read as one bar across the page. */}
      {split && (
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Docked actions row — the same band as the form header (bg-canvas, border-b,
              py-3), actions only: what you do to the report, not the form. The report's own
              title rides with the document below. */}
          <div className="flex shrink-0 items-center gap-0.5 border-b border-border bg-canvas px-6 py-3">
            {/* The report ID always sits here, whatever the details block shows: it is how
                people quote a report to each other, so it should never need a scroll. */}
            <div className="mr-auto flex min-w-0 items-baseline gap-2">
              {meta ? (
                <>
                  <span className="text-body-sm text-text-tertiary">Report ID</span>
                  <span className="truncate text-body-sm text-text-primary tabular-nums">{meta.reference}</span>
                </>
              ) : null}
            </div>
            <Menu
              ariaLabel="Download report"
              items={[
                {
                  label: 'Download as PDF',
                  icon: <PictureAsPdfOutlined sx={{ fontSize: 18 }} />,
                  onClick: () => download('PDF'),
                },
                {
                  label: 'Download as CSV',
                  icon: <GridOnOutlined sx={{ fontSize: 18 }} />,
                  onClick: () => download('CSV'),
                },
              ]}
              trigger={
                <Button variant="tertiary" size="sm" iconOnly aria-label="Download Report" disabled={phase === 'generating'}>
                  <FileDownloadOutlined sx={{ fontSize: 20 }} />
                </Button>
              }
            />
            <Tooltip title={reportId ? 'Schedule Delivery' : 'Save the report before scheduling delivery'}>
              <span>
                <Button
                  variant="tertiary"
                  size="sm"
                  iconOnly
                  aria-label="Schedule Delivery"
                  disabled={phase === 'generating' || !reportId}
                  onClick={() => setScheduleOpen(true)}
                >
                  <ScheduleSendOutlined sx={{ fontSize: 20 }} />
                </Button>
              </span>
            </Tooltip>
            <span className="mx-0.5 h-5 w-px bg-border" aria-hidden />
            <Tooltip title={formCollapsed ? 'Show Editor' : 'Expand to Full Width'}>
              <Button
                variant="tertiary"
                size="sm"
                iconOnly
                aria-label={formCollapsed ? 'Show Editor' : 'Expand Report to Full Width'}
                onClick={() => setFormCollapsed((c) => !c)}
              >
                {formCollapsed ? (
                  <FullscreenExitOutlined sx={{ fontSize: 20 }} />
                ) : (
                  <FullscreenOutlined sx={{ fontSize: 20 }} />
                )}
              </Button>
            </Tooltip>
          </div>

          {/* Main — a subtle backdrop that scrolls, the report laid out on it as cards. */}
          {phase === 'generating' ? (
            <div className="grid min-h-0 flex-1 place-items-center bg-subtle px-8 py-16">
              <div className="flex flex-col items-center text-center">
                <CircularProgress size={30} thickness={4} sx={{ color: 'var(--ds-color-brand-primary)' }} />
                <p className="mt-5 text-body-sm-strong text-text-primary" aria-live="polite">
                  {BUILD_STEPS[step]}
                </p>
                <p className="mt-1 text-caption text-text-tertiary">
                  Building “{name.trim() || 'Untitled report'}”
                </p>
              </div>
            </div>
          ) : (
            <div className="ds-scroll min-h-0 flex-1 overflow-y-auto bg-subtle px-6 py-6">
              {dirty ? (
                <div className="mx-auto mb-4 w-full max-w-[1040px]" role="status">
                  {/* Warning, not info: unsaved changes are pending on the user (visual-language §5.2). */}
                  <InfoBanner
                    tone="warning"
                    title="Unsaved Changes"
                    description="The report below shows the last saved version. Save to update it."
                  />
                </div>
              ) : null}
              <div className="mx-auto w-full max-w-[1040px] rounded-2xl border border-border bg-surface p-8 shadow-sm">
                {/*
                  Spacing scale for the document — one step per level, so a reader sees
                  where a block ends: 32px between top-level blocks, 24px inside a card,
                  16px from a heading to what it heads, 12px between items in a list.
                */}
                <div className="flex flex-col gap-8">
                <div className="min-w-0">
                  {/* Title and the organisation's logo share one row — the masthead a printed
                      report carries. The description sits below at full width, so a long
                      one wraps onto more lines instead of being squeezed beside the logo. */}
                  <div className="flex items-center justify-between gap-6">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <h2 className="min-w-0 truncate text-h3 text-text-primary" title={shown.name}>
                        {shown.name || 'Untitled report'}
                      </h2>
                      {classificationLevel ? (
                        <span className="shrink-0">
                          <StatusChip intent={classificationLevel.intent} label={classificationLevel.label} dot={false} />
                        </span>
                      ) : null}
                    </div>
                    {shown.showLogo ? (
                      // eslint-disable-next-line @next/next/no-img-element -- static brand asset, same as the email templates
                      <img src={MINIORANGE_LOGO_SRC} alt="miniOrange" className="h-[30px] w-auto shrink-0" />
                    ) : null}
                  </div>
                  {shown.description && (
                    // `overflow-wrap: anywhere` so even an unbroken string wraps rather than
                    // running off the page.
                    <p className="mt-2 whitespace-pre-line text-body-sm text-text-secondary [overflow-wrap:anywhere]">
                      {shown.description}
                    </p>
                  )}
                  {detailColumns.length > 0 ? (
                    <>
                      <ReportRule edge="top" className="mt-6" />
                      {/* Columns fit the document, not the window: side by side when there is
                          room for a label and its value, stacked when the editor narrows it. */}
                      <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-x-12 gap-y-3 py-6">
                        {detailColumns.map((group, g) => (
                          <dl key={g} className="flex min-w-0 flex-col gap-3">
                            {group.map((row) => (
                              <div key={row.label} className="flex min-w-0 items-baseline gap-3">
                                <dt className="w-[136px] shrink-0 text-body-sm text-text-tertiary">{row.label}</dt>
                                <dd className="min-w-0 text-body-sm text-text-primary">{row.value}</dd>
                              </div>
                            ))}
                          </dl>
                        ))}
                      </div>
                      <ReportRule edge="bottom" />
                    </>
                  ) : null}
                </div>

                {preview.map((section, index) => {
                  // A category heading opens each group — not for the Overview and Insights
                  // that open the document, which are the report's own.
                  const category = section.def.category;
                  const opensGroup =
                    category !== 'Report' && (index === 0 || preview[index - 1].def.category !== category);
                  const count = preview.filter((s) => s.def.category === category).length;
                  return (
                    <React.Fragment key={section.def.id}>
                      {opensGroup ? (
                        <div className="flex items-center gap-3 pt-2">
                          <h2 className="shrink-0 text-overline uppercase text-text-tertiary">
                            {category} ({count})
                          </h2>
                          <div aria-hidden className="h-px flex-1 bg-border" />
                        </div>
                      ) : null}
                      <ReportSectionBlock
                        section={section}
                        editing={false}
                        isFirst={
                          index === 0 ||
                          preview.slice(0, index).every((s) => isPinnedSection(s.def.id))
                        }
                        isLast={index === preview.length - 1}
                        onMove={() => {}}
                      />
                    </React.Fragment>
                  );
                })}

                {preview.length === 0 && (
                  <div className="rounded-xl border border-dashed border-border bg-subtle p-8 text-center">
                    <p className="text-body-strong text-text-primary">This report has no sections</p>
                    <p className="mt-1 text-body-sm text-text-secondary">
                      Select at least one section under “Report sections”.
                    </p>
                  </div>
                )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {reportId && (
        <ScheduleDrawer
          open={scheduleOpen}
          mode="report"
          customReports={customReports}
          reportPreset={{
            kind: 'custom',
            targetId: reportId,
            defaultName: `${name.trim() || 'Report'} delivery`,
          }}
          onClose={() => setScheduleOpen(false)}
        />
      )}
    </div>
  );
}

export default ReportEditor;
