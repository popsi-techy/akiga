'use client';

import * as React from 'react';
import Popover from '@mui/material/Popover';
import UpdateOutlined from '@mui/icons-material/UpdateOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import KeyboardArrowDownOutlined from '@mui/icons-material/KeyboardArrowDownOutlined';
import CheckOutlined from '@mui/icons-material/CheckOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
import Description from '@mui/icons-material/Description';
import {
  Avatar,
  Button,
  DataTable,
  DatePicker,
  Drawer,
  InfoBanner,
  Input,
  Select,
  TimePicker,
  Tooltip,
  formatDateShort,
  formatTime12,
  useToast,
  type Column,
} from '@ds/components';
import { EntitlementTip } from '@/components/product/directory';
import { resolveEntitlements, type EntitlementRow } from '@/data/directory';
import { formatDate } from '@/lib/datetime';
import { ApplicationCell } from '@/components/product/directory/appResources';

/** One access the user is extending, with where it lives and when it lapses today. */
export interface ExtendItem {
  id: string;
  name: string;
  /** Short kind/context, shown under the name when there is no dedicated column
   *  (e.g. "Application", "Technical role"). */
  source: string;
  /** What this row is. The name column uses it, and only an entitlement gets a parent Application column. */
  kind?: 'entitlement' | 'application' | 'role';
  /** Parent application, for entitlements — shown as its own column. */
  application?: string;
  /** Risk score 0–100, for entitlements and roles — shown as its own column. */
  risk?: number;
  /** Current expiry (ISO), or null for standing access. */
  accessTill: string | null;
}

type Mode = 'permanent' | 'custom';
interface Plan {
  mode: Mode;
  date: string; // YYYY-MM-DD, for custom
  time: string; // 24h HH:MM, for custom
}

/** Access lapses at the end of the chosen day unless the reader picks another time. */
const DEFAULT_TIME = '23:59';
const PERMANENT_PLAN: Plan = { mode: 'permanent', date: '', time: '' };

const JUSTIFICATION_TEMPLATES = [
  { value: 'daily', label: 'I require access to this application for my daily job responsibilities.' },
  { value: 'project', label: 'Required for participation in a newly assigned cross-functional project.' },
  { value: 'restored', label: 'My previous access was revoked due to inactivity, but I need it again.' },
  { value: 'other', label: 'Other' },
];

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Days between now and an ISO instant, rounded up; negative once past. */
function daysLeft(iso: string): number {
  return Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000);
}

/**
 * The floor a custom expiry cannot fall below: the later of today and the item's
 * current expiry. This is what makes "extend" mean *later* — the date picker cannot
 * be set before it, so the flow can never quietly shorten access.
 */
function floorDay(item: ExtendItem): string {
  const cur = item.accessTill ? Date.parse(item.accessTill) : 0;
  return isoDay(Math.max(Date.now(), cur));
}

/**
 * A tenure as plain text — the same register the "Access Until" column uses. It is
 * information, not a status, so it is not a chip. `strong` marks the resulting tenure
 * so a before → after pair reads muted → prominent.
 */
function TenureText({ iso, strong = false }: { iso: string | null; strong?: boolean }) {
  const tone = strong ? 'text-text-primary' : 'text-text-secondary';
  if (!iso) return <span className={`text-body-sm ${tone}`}>Permanent</span>;
  const d = daysLeft(iso);
  const suffix = d < 0 ? 'expired' : d === 0 ? '0d left' : `${d}d left`;
  return (
    <span className={`text-body-sm tabular-nums ${tone}`}>
      {formatDate(iso)} <span className="text-text-tertiary">· {suffix}</span>
    </span>
  );
}

/**
 * The new expiry a plan resolves to (for the submit payload, once the submit is wired): a permanent grant has no date. The picked date
 * and time are the wall-clock the reader means, so they are stored as UTC — the same
 * basis `lib/datetime` reads back — otherwise "11:59 PM" would redisplay shifted.
 */
function resolveNew(plan: Plan): { permanent: boolean; iso: string | null } {
  if (plan.mode === 'permanent') return { permanent: true, iso: null };
  if (plan.date && plan.time) return { permanent: false, iso: `${plan.date}T${plan.time}:00.000Z` };
  return { permanent: false, iso: null };
}

/**
 * New-tenure control — a dropdown that is either Permanent or a specific date and
 * time. Choosing "Custom" opens a Set date / Set time popover (the design system's
 * DatePicker + TimePicker) with its own Save, so the row's committed value only ever
 * changes on an explicit choice. Mirrors the access-request "Access period" pattern.
 */
function NewTenureControl({
  value,
  min,
  onChange,
  ariaLabel,
  triggerLabel,
}: {
  value: Plan;
  min: string;
  onChange: (plan: Plan) => void;
  ariaLabel: string;
  /** A fixed button label — used for the bulk "set for selected" trigger, which has
   *  no single committed value to reflect. */
  triggerLabel?: string;
}) {
  const btnRef = React.useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [draftDate, setDraftDate] = React.useState('');
  const [draftTime, setDraftTime] = React.useState(DEFAULT_TIME);

  const custom = value.mode === 'custom' && value.date && value.time;
  const label = triggerLabel ?? (value.mode === 'permanent' ? 'Permanent' : custom ? `${formatDateShort(value.date)}, ${formatTime12(value.time)}` : 'Select date');
  const Icon = triggerLabel ? UpdateOutlined : value.mode === 'permanent' ? ScheduleOutlined : CalendarTodayOutlined;

  const openCustom = () => {
    setMenuOpen(false);
    setDraftDate(value.date || min);
    setDraftTime(value.time || DEFAULT_TIME);
    setPickerOpen(true);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(true)}
        className={[
          'flex w-full items-center gap-2 rounded-md border bg-surface text-left text-body-sm text-text-primary transition-colors',
          'h-9 px-3',
          menuOpen || pickerOpen ? 'border-brand' : 'border-border hover:border-border-strong',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        ].join(' ')}
      >
        <Icon sx={{ fontSize: 15 }} className="shrink-0 text-icon" aria-hidden />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <KeyboardArrowDownOutlined sx={{ fontSize: 16 }} className="shrink-0 text-icon" aria-hidden />
      </button>

      {/* Permanent / Custom */}
      <Popover
        open={menuOpen}
        anchorEl={btnRef.current}
        onClose={() => setMenuOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              marginTop: '4px',
              minWidth: btnRef.current?.offsetWidth ?? 200,
              borderRadius: 'var(--ds-radius-md)',
              border: '1px solid var(--ds-color-border-default)',
              boxShadow: 'var(--ds-elevation-md)',
            },
          },
        }}
      >
        <div className="py-1" role="menu">
          {[
            { mode: 'permanent' as Mode, label: 'Permanent', icon: <ScheduleOutlined sx={{ fontSize: 18 }} /> },
            { mode: 'custom' as Mode, label: 'Custom', icon: <CalendarTodayOutlined sx={{ fontSize: 18 }} /> },
          ].map((opt) => (
            <button
              key={opt.mode}
              type="button"
              role="menuitemradio"
              aria-checked={value.mode === opt.mode}
              onClick={() => (opt.mode === 'permanent' ? (onChange(PERMANENT_PLAN), setMenuOpen(false)) : openCustom())}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-body-sm text-text-primary transition-colors hover:bg-surface-hover"
            >
              <span className="shrink-0 text-icon">{opt.icon}</span>
              <span className="min-w-0 flex-1 truncate">{opt.label}</span>
              {!triggerLabel && value.mode === opt.mode && (
                <CheckOutlined sx={{ fontSize: 16 }} className="shrink-0 text-icon-brand" aria-hidden />
              )}
            </button>
          ))}
        </div>
      </Popover>

      {/* Set date / Set time */}
      <Popover
        open={pickerOpen}
        anchorEl={btnRef.current}
        onClose={() => setPickerOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              marginTop: '4px',
              borderRadius: 'var(--ds-radius-md)',
              border: '1px solid var(--ds-color-border-default)',
              boxShadow: 'var(--ds-elevation-md)',
            },
          },
        }}
      >
        <div className="w-[280px] space-y-3 p-3">
          <div className="space-y-1.5">
            <label className="block text-caption-strong text-text-secondary">Set Date</label>
            <DatePicker ariaLabel="Set date" value={draftDate} min={min} onChange={setDraftDate} />
          </div>
          <div className="space-y-1.5">
            <label className="block text-caption-strong text-text-secondary">Set Time</label>
            <TimePicker ariaLabel="Set time" value={draftTime} onChange={setDraftTime} />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button size="sm" variant="secondary" onClick={() => setPickerOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!draftDate}
              onClick={() => {
                onChange({ mode: 'custom', date: draftDate, time: draftTime });
                setPickerOpen(false);
              }}
            >
              Save
            </Button>
          </div>
        </div>
      </Popover>
    </>
  );
}

/**
 * Extend access — one step. The user sets a new tenure per item (keep it permanent,
 * or pick a specific date and time) in the table, and gives a justification in the
 * dock beside it, then submits. Reuses the access request's justification pattern;
 * the submit is a stub for now.
 */
export function ExtendAccessDrawer({
  open,
  items,
  onClose,
  onSubmitted,
  title = 'Extend Access',
  subtitle = 'Set a new tenure for the selected access.',
  submitLabel = 'Submit Request',
  submitToast = (n) => `Extension requested for ${n} ${n === 1 ? 'item' : 'items'}. Your approver will review it.`,
  notices,
}: {
  open: boolean;
  items: ExtendItem[];
  onClose: () => void;
  onSubmitted?: () => void;
  /** Copy overrides so the same drawer can drive other flows (e.g. resubmit). */
  title?: string;
  subtitle?: string;
  submitLabel?: string;
  submitToast?: (count: number) => string;
  /** Notes above the table. A rejection shows the reviewer's justification; a provisioning failure warns that resubmitting will not fix the workflow. */
  notices?: { title: string; description: string; tone?: 'info' | 'warning' }[];
}) {
  const toast = useToast();
  const [plans, setPlans] = React.useState<Record<string, Plan>>({});
  const [reason, setReason] = React.useState('');
  const [justification, setJustification] = React.useState('');

  // The drawer works on its own copy so a row can be dropped before submitting.
  const [rows, setRows] = React.useState<ExtendItem[]>([]);
  // Rows ticked for a bulk tenure change.
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  // Search over the selection.
  const [query, setQuery] = React.useState('');

  // Re-seed each time the drawer opens: every item defaults to keeping access permanent.
  const openedRef = React.useRef(false);
  React.useEffect(() => {
    if (!open) {
      openedRef.current = false;
      return;
    }
    if (openedRef.current) return;
    openedRef.current = true;
    const seed: Record<string, Plan> = {};
    for (const it of items) seed[it.id] = PERMANENT_PLAN;
    setPlans(seed);
    setRows(items);
    setSelectedIds([]);
    setReason('');
    setJustification('');
    setQuery('');
  }, [open, items]);

  const planFor = (id: string): Plan => plans[id] ?? PERMANENT_PLAN;
  const setPlan = (id: string, plan: Plan) => setPlans((p) => ({ ...p, [id]: plan }));

  const removeRow = (id: string) => {
    setRows((rs) => rs.filter((r) => r.id !== id));
    setSelectedIds((s) => s.filter((x) => x !== id));
  };

  // A custom row is only committed with a date + time, so this holds by construction;
  // kept as a guard in case a plan is ever set another way.
  const step1Ready = rows.length > 0 && rows.every((it) => {
    const p = planFor(it.id);
    return p.mode !== 'custom' || (p.date && p.time);
  });
  const justificationOk = justification.trim().length >= 10;

  // The table gains an Application and/or Risk column only when the selection
  // carries them — entitlements have both, roles have risk, applications have neither.
  const hasApp = rows.some((i) => i.application);
  const hasRisk = rows.some((i) => i.risk != null);

  const matchRow = (it: ExtendItem, term: string) =>
    !term || `${it.name} ${it.application ?? ''} ${it.source}`.toLowerCase().includes(term);
  const visibleItems = rows.filter((it) => matchRow(it, query.trim().toLowerCase()));

  // Bulk apply. A bulk custom date is floored at the strictest selected row so it
  // cannot shorten any of the selected items.
  const bulkMin = selectedIds
    .map((id) => rows.find((r) => r.id === id))
    .filter(Boolean)
    .reduce((max, it) => {
      const f = floorDay(it as ExtendItem);
      return f > max ? f : max;
    }, isoDay(Date.now()));
  const applyToSelected = (plan: Plan) =>
    setPlans((p) => {
      const next = { ...p };
      for (const id of selectedIds) next[id] = plan;
      return next;
    });

  // Catalog details for the entitlement hover card, keyed by id. Non-entitlement rows
  // (roles, applications) resolve to nothing and simply get no info icon.
  const entDetailById = React.useMemo(() => {
    const map = new Map<string, EntitlementRow>();
    for (const row of resolveEntitlements(rows.map((r) => r.id))) map.set(row.id, row);
    return map;
  }, [rows]);

  // An entitlement names its parent application in a second column. A role or an
  // application is the item itself, so that column would only repeat the name.
  const itemKind =
    rows.find((i) => i.kind)?.kind ??
    (hasApp ? 'entitlement' : hasRisk || rows.some((i) => /role/i.test(i.source)) ? 'role' : 'application');
  const nameHeader = itemKind === 'role' ? 'Role' : itemKind === 'application' ? 'Application' : 'Entitlement';

  const nameColumn: Column<ExtendItem> = {
    id: 'name',
    header: nameHeader,
    wrap: true,
    render: (it) => {
      const detail = entDetailById.get(it.id);
      return (
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={it.name} kind="entity" size="s" />
          <span className="truncate text-body-sm-strong text-text-primary">{it.name}</span>
          {/* Risk and the rest live one hover away, so the row can drop its Risk column. */}
          {detail && <EntitlementTip entitlement={detail} />}
        </div>
      );
    },
  };
  const appColumn: Column<ExtendItem> = {
    id: 'application',
    header: 'Application',
    width: 132,
    render: (it) => <ApplicationCell name={it.application} />,
  };
  const currentColumn: Column<ExtendItem> = {
    id: 'current',
    header: 'Current Tenure',
    width: 132,
    render: (it) => <TenureText iso={it.accessTill} />,
  };

  // Step-1: the New tenure and Remove cells carry live controls; DataTable renders
  // them via `render` and owns selection + the strip.
  const columns: Column<ExtendItem>[] = [
    nameColumn,
    ...(itemKind === 'entitlement' && hasApp ? [appColumn] : []),
    currentColumn,
    {
      id: 'new',
      header: 'New Tenure',
      width: 208,
      wrap: true,
      render: (it) => (
        <NewTenureControl
          ariaLabel={`New tenure for ${it.name}`}
          value={planFor(it.id)}
          min={floorDay(it)}
          onChange={(plan) => setPlan(it.id, plan)}
        />
      ),
    },
    {
      id: 'remove',
      header: 'Actions',
      width: 80,
      align: 'right',
      wrap: true,
      render: (it) => (
        <Tooltip title="Remove from List">
          <button
            type="button"
            aria-label={`Remove ${it.name}`}
            onClick={() => removeRow(it.id)}
            className="grid h-8 w-8 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            <DeleteOutlineOutlined sx={{ fontSize: 18 }} aria-hidden />
          </button>
        </Tooltip>
      ),
    },
  ];

  const submit = () => {
    toast.success(submitToast(rows.length));
    onSubmitted?.();
    onClose();
  };

  // One step: set the tenures and write the justification together, then submit.
  const blocked = !step1Ready
    ? 'Set a new tenure for every item.'
    : !justificationOk
      ? 'Add a justification of at least 10 characters.'
      : null;
  const footer = (
    <>
      <Button variant="secondary" onClick={onClose}>
        Cancel
      </Button>
      {blocked ? (
        <Tooltip title={blocked} describeChild>
          <Button disabled onClick={submit}>
            {submitLabel}
          </Button>
        </Tooltip>
      ) : (
        <Button onClick={submit}>{submitLabel}</Button>
      )}
    </>
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={<UpdateOutlined sx={{ fontSize: 22 }} />}
      title={title}
      subtitle={subtitle}
      // Table + justification dock side by side: wide enough that the name column keeps room.
      width={1200}
      disablePadding
      footer={footer}
    >
      <div className="flex min-h-0 flex-1">
          <section aria-label="New Tenure" className="flex min-h-0 min-w-0 flex-1 flex-col px-6 py-5">
            {notices?.map((note) => (
              <InfoBanner
                key={note.title}
                tone={note.tone ?? 'info'}
                className="mb-4 shrink-0"
                title={note.title}
                description={note.description}
              />
            ))}
            <div className="mb-3 w-full shrink-0 sm:w-[280px]">
              <Input
                size="sm"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search selected access e.g. Salesforce"
                aria-label="Search Selected Access"
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} className="text-icon-subtle" />}
              />
            </div>

            {/* The table owns selection and its docked strip; the bulk "Set tenure"
                trigger is the strip's action. No hand-rolled bar. */}
            <div className="flex min-h-0 flex-1 flex-col">
              <DataTable<ExtendItem>
                layout="fixed"
                columns={columns}
                rows={visibleItems}
                fillHeight
                selectable
                selectedIds={selectedIds}
                onSelectionChange={setSelectedIds}
                highlightSelectedRows={false}
                emptyTitle={query.trim() ? 'No Access Matches' : 'Nothing to Extend'}
                emptyMessage={query.trim() ? 'Try a different search term.' : 'Every item was removed from the list.'}
                selectionToolbar={
                  <div className="w-[220px]">
                    <NewTenureControl
                      ariaLabel="Set new tenure for selected access"
                      triggerLabel="Set tenure"
                      value={PERMANENT_PLAN}
                      min={bulkMin}
                      onChange={applyToSelected}
                    />
                  </div>
                }
              />
            </div>
          </section>

          {/* Same dock as the access-request preview: a page column, not a card in the grid. */}
          <aside
            className="flex h-full min-h-0 w-80 shrink-0 flex-col border-l border-border bg-subtle"
            aria-label="Justification"
          >
            <header className="flex shrink-0 items-center gap-2 px-4 py-4">
              <Description sx={{ fontSize: 18 }} className="text-icon" aria-hidden />
              <h2 className="text-h5 text-text-primary">
                Justification
                <span aria-hidden className="text-danger">
                  {' '}
                  *
                </span>
              </h2>
            </header>
            <div className="flex min-h-0 flex-1 flex-col gap-2 px-4">
              <Select
                ariaLabel="Suggested justification"
                placeholder="Select justification"
                value={reason}
                onChange={(v) => {
                  setReason(v);
                  const t = JUSTIFICATION_TEMPLATES.find((x) => x.value === v);
                  // Other leaves the field for the reader's own words.
                  if (t && t.value !== 'other') setJustification(t.label);
                }}
                options={JUSTIFICATION_TEMPLATES.map(({ value, label }) => ({
                  value,
                  label,
                  title: value === 'other' ? undefined : label,
                }))}
              />
              <Input
                aria-label="Justification"
                placeholder="Describe why you need it longer e.g. Q4 audit fieldwork runs to December"
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                multiline
                minRows={5}
                required
              />
            </div>
          </aside>
      </div>
    </Drawer>
  );
}

export default ExtendAccessDrawer;
