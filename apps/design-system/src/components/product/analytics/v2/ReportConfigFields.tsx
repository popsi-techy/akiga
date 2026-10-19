'use client';

import * as React from 'react';
import ExpandMore from '@mui/icons-material/ExpandMore';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import {
  Button,
  Checkbox,
  Input,
  Radio,
  MultiSelect,
  Select,
  SettingsNested,
  SettingsNestedRow,
  SettingsRow,
  Switch,
  Tooltip,
} from '@ds/components';
import { listApplications, listGovernanceTeamRows } from '@/data/directory';
import { listDepartments } from '@/data/governance';
import { dynamicFilterValues } from '@/data/governance-analytics-v2-derive';
import {
  CLASSIFICATION_LEVELS,
  ORGANIZATION_LABEL,
  ORGANIZATION_NOUN,
  WHOLE_ORGANISATION,
  PINNED_SECTION_IDS,
  REPORT_DETAIL_FIELDS,
  isPinnedSection,
  MULTI_SEPARATOR,
  SECTION_CATALOGUE,
  SECTION_CATEGORY_ORDER,
  shortTimelineLabel,
  TIMELINE_OPTIONS,
  type ClassificationLevel,
  type OrganizationScope,
  type ReportClassification,
  type ReportDetailField,
  type ReportDetailsConfig,
  type ReportOrganization,
  type ReportSectionV2,
  type SectionFilterDef,
} from '@/data/governance-analytics-v2';

/**
 * The four things a report is, as fields.
 *
 * Shared by the create screen and the edit dock, so the two can never drift into offering
 * different options for the same report — the dock is the same configuration, re-opened.
 * Layout is the caller's; this owns the controls and what they are allowed to say.
 */

/** Which values an organisation scope can take, read from the tenant rather than typed. */
export function organizationValues(scope: OrganizationScope): string[] {
  if (scope === 'department') return listDepartments().map((d) => d.name);
  if (scope === 'application') return listApplications().map((a) => a.name);
  if (scope === 'governanceTeam') return listGovernanceTeamRows().map((t) => t.name);
  return [];
}

export function NameAndDescriptionFields({
  name,
  description,
  onName,
  onDescription,
  showLogo,
  onShowLogo,
  classification,
  onClassification,
}: {
  name: string;
  description: string;
  onName: (v: string) => void;
  onDescription: (v: string) => void;
  /** Omit both to leave the logo switch out. */
  showLogo?: boolean;
  onShowLogo?: (v: boolean) => void;
  /** Omit both to leave the classification choice out. */
  classification?: ReportClassification;
  onClassification?: (v: ReportClassification) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <Input
        label="Report Name"
        required
        placeholder="Enter a unique name e.g. Quarterly Finance Report"
        value={name}
        onChange={(e) => onName(e.target.value)}
      />
      <Input
        label="Description"
        placeholder="Describe its purpose and audience e.g. Quarterly access review for the Finance leadership team"
        value={description}
        onChange={(e) => onDescription(e.target.value)}
        multiline
        // Fixed at four lines: a long description scrolls inside the field instead of
        // pushing the rest of the form down.
        rows={4}
      />
      {classification && onClassification ? (
        <ClassificationField classification={classification} onChange={onClassification} />
      ) : null}
      {onShowLogo ? (
        <SettingsRow
          surface="subtle"
          title="Attach Logo"
          description="Show your organization’s logo in the report header."
        >
          <Switch
            checked={showLogo ?? true}
            onChange={(_, checked) => onShowLogo(checked)}
            inputProps={{ 'aria-label': 'Attach logo' }}
          />
        </SettingsRow>
      ) : null}
    </div>
  );
}

/**
 * The classification chip beside the report title — on or off, and which level.
 *
 * Same card as Report details (checkbox, then Configure) so the two read as one kind of
 * setting. Unlike that card it starts open: every report should say how it may be shared,
 * so the choice is in view rather than behind a button someone has to find.
 */
function ClassificationField({
  classification,
  onChange,
}: {
  classification: ReportClassification;
  onChange: (next: ReportClassification) => void;
}) {
  const [open, setOpen] = React.useState(true);
  const isOpen = classification.enabled && open;
  return (
    <div className="rounded-lg border border-border-subtle bg-surface p-4">
      <div className="flex items-center gap-3">
        <Checkbox
          checked={classification.enabled}
          onChange={(checked) => {
            onChange({ ...classification, enabled: checked });
            if (checked) setOpen(true);
          }}
          ariaLabel="Show classification"
        />
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <span className="truncate text-body-sm-strong text-text-primary">Classification</span>
          <Tooltip title="How widely this report may be shared, shown as a chip beside its title." describeChild>
            <Button variant="tertiary" size="xs" iconOnly aria-label="About Classification">
              <InfoOutlined sx={{ fontSize: 16 }} />
            </Button>
          </Tooltip>
        </div>
        {classification.enabled ? (
          <Button
            variant="tertiary"
            size="sm"
            aria-expanded={isOpen}
            aria-controls="report-classification-config"
            onClick={() => setOpen(!isOpen)}
            endIcon={<ExpandMore sx={{ fontSize: 18, transition: 'transform 150ms', transform: isOpen ? 'rotate(180deg)' : 'none' }} />}
          >
            Configure
          </Button>
        ) : null}
      </div>

      {isOpen ? (
        <div
          id="report-classification-config"
          className="mt-4 border-t border-border-subtle pt-4"
        >
          {/* Names only, guidance behind an info icon: the four levels are familiar, and
              their descriptions turned a one-glance choice into a block of reading. The icon
              is a sibling of the radio, not inside it — a button in a radio is invalid, and
              opening the tip would also pick the level. */}
          <div role="radiogroup" aria-label="Classification" className="grid grid-cols-2 gap-x-4 gap-y-3">
            {CLASSIFICATION_LEVELS.map((c) => (
              <div key={c.id} className="flex min-w-0 items-center gap-1">
                <Radio
                  checked={classification.level === c.id}
                  onChange={() => onChange({ ...classification, level: c.id as ClassificationLevel })}
                  label={<span className="text-body-sm text-text-primary">{c.label}</span>}
                />
                <Tooltip title={c.guidance} describeChild>
                  <Button variant="tertiary" size="xs" iconOnly aria-label={`About ${c.label}`}>
                    <InfoOutlined sx={{ fontSize: 16 }} />
                  </Button>
                </Tooltip>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Organisation and period — the only two settings that apply to the whole document.
 *
 * Two controls for organisation rather than one long list: "which axis" and "which one"
 * are different questions, and flattening them into `Department: Finance / Department:
 * Sales / Application: Okta / …` produces a menu that grows with the tenant.
 */
export function ScopeFields({
  organization,
  timelineId,
  onOrganization,
  onTimeline,
}: {
  organization: ReportOrganization;
  timelineId: string;
  onOrganization: (v: ReportOrganization) => void;
  onTimeline: (v: string) => void;
}) {
  const values = organizationValues(organization.scope);
  const noun = ORGANIZATION_NOUN[organization.scope];
  // Settings wells rather than a form grid: each setting names itself and says what it
  // does. The scope's value is a sub-card inside the scope, because it only means something
  // once the scope is chosen. Fixed-width controls so the selects line up down the column.
  return (
    <div className="flex flex-col gap-3">
      <SettingsRow
        surface="subtle"
        title="Scope"
        description="The part of the organization this report covers."
        nested={
          <SettingsNested>
            <SettingsNestedRow
              // Named for what it holds — "Department", "Application" — so the label is
              // the answer to the scope rather than a question about it.
              title={noun}
              description={
                organization.scope === 'entire'
                  ? 'Every identity, application and role in the tenant.'
                  : `The ${noun.toLowerCase()} this report is about.`
              }
            >
              <div className="w-48">
                {organization.scope === 'entire' ? (
                  // One option, already chosen: an organisation-wide report has exactly one
                  // answer, but showing it keeps the pair reading the same way for every scope.
                  <Select
                    ariaLabel={noun}
                    size="sm"
                    fullWidth
                    value="whole"
                    onChange={() => undefined}
                    options={[{ value: 'whole', label: WHOLE_ORGANISATION }]}
                  />
                ) : (
                  <Select
                    ariaLabel={noun}
                    size="sm"
                    fullWidth
                    required
                    placeholder={`Select ${noun.toLowerCase()}`}
                    value={organization.value}
                    onChange={(v) => onOrganization({ ...organization, value: v })}
                    options={values.map((v) => ({ value: v, label: v }))}
                  />
                )}
              </div>
            </SettingsNestedRow>
          </SettingsNested>
        }
      >
        <div className="w-48">
          <Select
            ariaLabel="Scope"
            size="sm"
            fullWidth
            value={organization.scope}
            onChange={(v) =>
              // Changing the axis clears the value: "Finance" is not a meaningful answer to
              // "which application", and carrying it over would let a report claim a scope
              // that does not exist.
              onOrganization({ scope: v as OrganizationScope, value: '' })
            }
            options={(Object.keys(ORGANIZATION_LABEL) as OrganizationScope[]).map((k) => ({
              value: k,
              label: ORGANIZATION_LABEL[k],
            }))}
          />
        </div>
      </SettingsRow>

      {/* The description says what the setting is; the dates ride in the options so the
          choice and what it covers read as one. Wider than the scope selects to fit them —
          the controls are right-aligned, so their right edges still line up. */}
      <SettingsRow surface="subtle" title="Timeline" description="The period of activity this report covers.">
        <div className="w-72">
          <Select
            ariaLabel="Timeline"
            size="sm"
            fullWidth
            value={timelineId}
            onChange={onTimeline}
            // Only fixed periods carry dates — "Last 90 days" and "All time" already say it.
            options={TIMELINE_OPTIONS.map((t) => ({
              value: t.id,
              label: /\d/.test(t.covers) ? `${shortTimelineLabel(t.label)} (${t.covers})` : t.label,
            }))}
          />
        </div>
      </SettingsRow>
    </div>
  );
}

/**
 * The details block under the report's title — on or off, and which fields it prints.
 *
 * Built like a section card (checkbox, then Configure) because to the person setting it
 * up it is one more block of the document. The last field left ticked cannot be unticked:
 * an empty block is not a choice, switching the block off is.
 */
export function ReportDetailsFields({
  details,
  onChange,
  bare = false,
}: {
  details: ReportDetailsConfig;
  onChange: (next: ReportDetailsConfig) => void;
  /** Card only — the caller supplies the heading (the Report summary group). */
  bare?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const shownCount = REPORT_DETAIL_FIELDS.length - details.hidden.length;
  const isOpen = details.enabled && open;
  const toggleField = (id: ReportDetailField, include: boolean) =>
    onChange({
      ...details,
      hidden: include ? details.hidden.filter((h) => h !== id) : [...details.hidden, id],
    });

  return (
    <div>
      {bare ? null : <h4 className="text-overline uppercase text-text-tertiary">Report Header</h4>}
      <div className={`${bare ? '' : 'mt-3 '}rounded-lg border border-border-subtle bg-surface p-4`}>
        <div className="flex items-center gap-3">
          <Checkbox
            checked={details.enabled}
            onChange={(checked) => {
              onChange({ ...details, enabled: checked });
              setOpen(checked);
            }}
            ariaLabel="Include report details"
          />
          <div className="flex min-w-0 flex-1 items-center gap-1">
            <span className="truncate text-body-sm-strong text-text-primary">Report Details</span>
            <Tooltip
              title="The scope, dates and authorship printed under the report's title."
              describeChild
            >
              <Button variant="tertiary" size="xs" iconOnly aria-label="About Report Details">
                <InfoOutlined sx={{ fontSize: 16 }} />
              </Button>
            </Tooltip>
          </div>
          {details.enabled ? (
            <Button
              variant="tertiary"
              size="sm"
              aria-expanded={isOpen}
              aria-controls="report-details-config"
              onClick={() => setOpen(!isOpen)}
              endIcon={<ExpandMore sx={{ fontSize: 18, transition: 'transform 150ms', transform: isOpen ? 'rotate(180deg)' : 'none' }} />}
            >
              Configure
            </Button>
          ) : null}
        </div>

        {isOpen ? (
          <div
            id="report-details-config"
            role="region"
            aria-label="Configure Report Details"
            className="mt-4 grid gap-3 border-t border-border-subtle pt-4 sm:grid-cols-2"
          >
            {REPORT_DETAIL_FIELDS.map((f) => {
              const checked = !details.hidden.includes(f.id);
              return (
                <Checkbox
                  key={f.id}
                  checked={checked}
                  disabled={checked && shownCount === 1}
                  onChange={(next) => toggleField(f.id, next)}
                  label={f.label}
                />
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Which sections the report contains, and what each one is narrowed to.
 *
 * The filters sit *inside* the section they belong to rather than in a global bar, which
 * is the whole point of V2: a reader can see that "Risk score above 75" applies to All
 * Permissions and to nothing else. A switched-off section keeps its filters — turning a
 * block off to see the report without it should not cost the configuration you set.
 */
export function SectionFields({
  sections,
  onChange,
  part = 'content',
}: {
  sections: ReportSectionV2[];
  onChange: (next: ReportSectionV2[]) => void;
  /**
   * `summary` — the report's own blocks (Overview, Insights) as bare cards, for the Report
   * summary group beside Report details. `content` — every other section, under its
   * category, with Select all over them.
   */
  part?: 'summary' | 'content';
}) {
  const [openId, setOpenId] = React.useState<string | null>(null);
  const update = (id: string, patch: Partial<ReportSectionV2>) =>
    onChange(sections.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  // One group per category, in SECTION_CATEGORY_ORDER — whatever order a saved report
  // keeps its sections in, a category never splits into two groups.
  const byCategory = new Map<string, typeof sections>();
  for (const cfg of sections) {
    const def = SECTION_CATALOGUE.find((d) => d.id === cfg.id);
    if (!def) continue;
    if ((def.category === 'Report') !== (part === 'summary')) continue;
    byCategory.set(def.category, [...(byCategory.get(def.category) ?? []), cfg]);
  }
  const rank = (c: string) => {
    const i = (SECTION_CATEGORY_ORDER as string[]).indexOf(c);
    return i < 0 ? SECTION_CATEGORY_ORDER.length : i;
  };
  const groups = Array.from(byCategory, ([category, items]) => ({ category, items })).sort(
    (a, b) => rank(a.category) - rank(b.category),
  );

  // Select all: on when every section is included, mixed when some are.
  const listed = groups.flatMap((g) => g.items);
  const included = listed.filter((cfg) => cfg.enabled).length;
  const toggleAll = (on: boolean) => {
    const ids = new Set(listed.map((cfg) => cfg.id));
    onChange(sections.map((s) => (ids.has(s.id) ? { ...s, enabled: on } : s)));
    if (!on) setOpenId(null);
  };

  return (
    <div className={part === 'summary' ? 'flex flex-col gap-3' : 'flex flex-col gap-6'}>
      {part === 'content' ? (
      <div className="flex items-center justify-between gap-3 rounded-lg bg-subtle px-4 py-3">
        <Checkbox
          checked={listed.length > 0 && included === listed.length}
          indeterminate={included > 0 && included < listed.length}
          onChange={() => toggleAll(included < listed.length)}
          label={<span className="text-body-sm-strong text-text-primary">Select All Sections</span>}
        />
        <span className="shrink-0 text-caption text-text-secondary">
          {included} of {listed.length} selected
        </span>
      </div>
      ) : null}
      {groups.map((group) => (
        <div key={group.category}>
          {part === 'content' ? (
            <h4 className="mb-3 text-overline uppercase text-text-tertiary">{group.category}</h4>
          ) : null}
          <div className="flex flex-col gap-3">
            {group.items.map((cfg) => {
              const def = SECTION_CATALOGUE.find((d) => d.id === cfg.id);
              if (!def) return null;
              const canConfigure = cfg.enabled && def.filters.length > 0;
              const open = canConfigure && openId === cfg.id;
              const configId = `${cfg.id}-config`;
              return (
                <div key={cfg.id} className="rounded-lg border border-border-subtle bg-surface p-4">
                  <div className="flex items-center gap-3">
                    <Checkbox
                      checked={cfg.enabled}
                      onChange={(checked) => {
                        update(cfg.id, { enabled: checked });
                        // Ticking a section opens its filters — the next thing to decide is
                        // what to narrow it to. Unticking closes them.
                        if (checked && def.filters.length > 0) setOpenId(cfg.id);
                        else if (!checked && openId === cfg.id) setOpenId(null);
                      }}
                      ariaLabel={`Include ${def.title}`}
                    />
                    <div className="flex min-w-0 flex-1 items-center gap-1">
                      <span className="truncate text-body-sm-strong text-text-primary">{def.title}</span>
                      <Tooltip title={def.description} describeChild>
                        <Button
                          variant="tertiary"
                          size="xs"
                          iconOnly
                          aria-label={`About ${def.title}`}
                        >
                          <InfoOutlined sx={{ fontSize: 16 }} />
                        </Button>
                      </Tooltip>
                    </div>
                    {canConfigure ? (
                      <Button
                        variant="tertiary"
                        size="sm"
                        aria-expanded={open}
                        aria-controls={configId}
                        onClick={() => setOpenId(open ? null : cfg.id)}
                        endIcon={<ExpandMore sx={{ fontSize: 18, transition: 'transform 150ms', transform: open ? 'rotate(180deg)' : 'none' }} />}
                      >
                        Configure
                      </Button>
                    ) : isPinnedSection(cfg.id) ? (
                      // Overview and Insights read the other sections rather than the
                      // directory, so they have nothing to configure — say where they come from.
                      <span className="shrink-0 text-caption text-text-tertiary">(From selected sections below)</span>
                    ) : null}
                  </div>

                  {open ? (
                    <div
                      id={configId}
                      role="region"
                      aria-label={`Configure ${def.title}`}
                      className="mt-4 grid gap-3 border-t border-border-subtle pt-4 sm:grid-cols-2"
                    >
                      {def.filters.map((f) => (
                        <SectionFilterField
                          key={f.id}
                          filter={f}
                          value={cfg.filters[f.id]}
                          onChange={(v) => update(cfg.id, { filters: { ...cfg.filters, [f.id]: v } })}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * The edit dock's section list.
 *
 * Different from {@link SectionFields} on purpose. Before the report exists every
 * catalogue entry is a *candidate* and the question is "include this?", so it is a
 * checkbox list. Once the report exists the sections in it are the document, and the
 * questions become "narrow this", "move this", "drop this" — a checkbox that silently
 * unpicks a block a reader has already read is the wrong control for that.
 *
 * Reorder is not here: it belongs on the sections themselves, where a reader can see what
 * they are moving. This list mirrors that order so the dock never disagrees with the page.
 */
export function SectionEditList({
  sections,
  onChange,
}: {
  sections: ReportSectionV2[];
  onChange: (next: ReportSectionV2[]) => void;
}) {
  const update = (id: string, patch: Partial<ReportSectionV2>) =>
    onChange(sections.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  if (sections.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border bg-subtle p-4 text-body-sm text-text-secondary">
        This report has no sections. Add at least one section below.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {sections.map((cfg, index) => {
        const def = SECTION_CATALOGUE.find((d) => d.id === cfg.id);
        if (!def) return null;
        return (
          <div key={cfg.id} className="rounded-lg border border-border-subtle bg-surface p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-caption tabular-nums text-text-tertiary">{index + 1}</span>
                  <span className="truncate text-body-sm-strong text-text-primary">{def.title}</span>
                </div>
                <p className="mt-0.5 text-caption text-text-secondary">{def.category}</p>
              </div>
              <button
                type="button"
                className="shrink-0 text-caption-medium text-text-link hover:underline"
                onClick={() => onChange(sections.filter((s) => s.id !== cfg.id))}
              >
                Remove
              </button>
            </div>

            {def.filters.length > 0 && (
              <div className="mt-4 flex flex-col gap-3 border-t border-border-subtle pt-4">
                {def.filters.map((f) => (
                  <SectionFilterField
                    key={f.id}
                    filter={f}
                    value={cfg.filters[f.id]}
                    onChange={(v) => update(cfg.id, { filters: { ...cfg.filters, [f.id]: v } })}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Catalogue sections this report does not already contain, in catalogue order. */
export function availableSections(sections: ReportSectionV2[]) {
  return SECTION_CATALOGUE.filter((d) => !sections.some((s) => s.id === d.id));
}

/** A section, as a report configures it the first time it is added. */
export function newSection(id: string): ReportSectionV2 {
  return { id, enabled: true, filters: {}, hiddenCharts: [] };
}

/**
 * The create-page checklist, with this report's included sections already ticked
 * and their filters carried over. Catalogue order — same as New report.
 */
export function dockSectionCandidates(inReport: ReportSectionV2[]): ReportSectionV2[] {
  return SECTION_CATALOGUE.map((def) => {
    const existing = inReport.find((s) => s.id === def.id);
    return existing
      ? { ...existing, enabled: true }
      : { id: def.id, enabled: false, filters: {}, hiddenCharts: [] };
  });
}

/**
 * Write the checklist back: keep the document's order for sections that stay,
 * append newly included ones at the end. Overview stays first if it is included.
 */
export function commitDockSections(previous: ReportSectionV2[], next: ReportSectionV2[]): ReportSectionV2[] {
  const enabled = next.filter((s) => s.enabled);
  const kept = previous
    .map((s) => enabled.find((e) => e.id === s.id))
    .filter((s): s is ReportSectionV2 => Boolean(s));
  const added = enabled.filter((e) => !previous.some((s) => s.id === e.id));
  const merged = [...kept, ...added];
  // Pinned sections open the document, in their own order, whatever was ticked when.
  const pinned = PINNED_SECTION_IDS.map((id) => merged.find((s) => s.id === id)).filter(
    (s): s is ReportSectionV2 => Boolean(s),
  );
  return [...pinned, ...merged.filter((s) => !isPinnedSection(s.id))];
}

/**
 * One section filter: a Select, or a MultiSelect when the filter takes several values.
 * Either way the stored value is one string — "All", or the choices joined — so saved
 * reports and the filter summary read the same.
 */
function SectionFilterField({
  filter: f,
  value,
  onChange,
}: {
  filter: SectionFilterDef;
  value: string | undefined;
  onChange: (value: string) => void;
}) {
  const options = f.dynamic ? dynamicFilterValues(f.dynamic) : f.values;
  const all = options[0];
  if (f.multiple) {
    const picked = !value || value === all ? [] : value.split(MULTI_SEPARATOR);
    return (
      <MultiSelect
        label={f.label}
        emptyLabel={f.allLabel ?? all}
        value={picked}
        onChange={(v) => onChange(v.length === 0 ? all : v.join(MULTI_SEPARATOR))}
        options={options.slice(1).map((v) => ({ value: v, label: v }))}
      />
    );
  }
  return (
    <Select
      label={f.label}
      value={value ?? all}
      onChange={onChange}
      options={options.map((v, i) => ({ value: v, label: i === 0 && f.allLabel ? f.allLabel : v }))}
    />
  );
}
