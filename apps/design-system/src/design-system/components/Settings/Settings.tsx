'use client';

import * as React from 'react';
import { InfoTip } from '../InfoTip/InfoTip';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import RestartAltOutlined from '@mui/icons-material/RestartAltOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { Button } from '../Button/Button';
import { Menu } from '../Menu/Menu';
import { Tooltip } from '../Tooltip/Tooltip';
import { Checkbox } from '../Checkbox/Checkbox';

/**
 * Tenant settings chrome, promoted from MFA Configuration so every admin
 * screen is the same object: a 900px column, a section that saves itself,
 * and grey wells that stack as one block. The page name lives in the
 * breadcrumb — SettingsPage does not repeat it as a visible h1.
 *
 * Why not Card: a bordered white panel around a grey well is two answers to
 * "where does this setting live". The well is the setting; the page is the
 * frame. Card remains for in-panel switchers (a NavList rail) — those are
 * chrome around the wells, not a second frame for one setting.
 *
 * SettingsNested is the white panel inside a grey well. One SettingsNestedRow
 * is a dependent field when a switch is on. Several rows are a field group
 * when the well itself has no control. It is not a second well and not a Card.
 */

export interface SettingsPageProps {
  /** Accessible page name. Rendered visually hidden — the breadcrumb already shows it. */
  title?: string;
  /** Kept for callers; the page no longer shows a lead under a title. */
  description?: string;
  /**
   * `form` (default) caps the page at 900px — a single column of settings reads best at a
   * measured width. `full` uses the whole content area, for a form beside a live preview.
   */
  width?: 'form' | 'full';
  children: React.ReactNode;
}

export function SettingsPage({ title, width = 'form', children }: SettingsPageProps) {
  return (
    <div className={`w-full min-w-0 ${width === 'form' ? 'max-w-[900px]' : ''}`}>
      {title ? <h1 className="sr-only">{title}</h1> : null}
      {children}
    </div>
  );
}

export interface SettingsSectionProps {
  title: string;
  /** Stable id for the heading. Generated when omitted. */
  id?: string;
  /** Space above this section, for every section after the first. Sections are separated by space, never a rule. */
  divided?: boolean;
  /** One short sentence on what the section decides, set directly under the title. */
  description?: string;
  /** What the section covers, in an info icon beside the title: for when a description line would be noise. */
  info?: string;
  /** A section-wide action on the right of the header, before Reset and Save: "Assign to All". */
  actions?: React.ReactNode;
  onSave?: () => void;
  saveDisabled?: boolean;
  onReset?: () => void;
  resetDisabled?: boolean;
  /**
   * When the section has factory defaults: Reset becomes a split button — Reset (back to the
   * last saved state) on the left, and a menu with Reset to default behind the chevron.
   */
  onRestoreDefaults?: () => void;
  /** True when the values already are the defaults. */
  restoreDefaultsDisabled?: boolean;
  children: React.ReactNode;
}

export function SettingsSection({
  title,
  id,
  divided = false,
  description,
  info,
  actions,
  onSave,
  saveDisabled,
  onReset,
  resetDisabled,
  onRestoreDefaults,
  restoreDefaultsDisabled,
  children,
}: SettingsSectionProps) {
  const generatedId = React.useId();
  const headingId = id ?? generatedId;
  const hasActions = Boolean(actions || onSave || onReset);

  return (
    <section
      aria-labelledby={headingId}
      className={divided ? 'mt-10' : undefined}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h2 id={headingId} className="text-h5 text-text-primary">
              {title}
            </h2>
            {info ? <InfoTip content={info} label={`About ${title}`} size={15} /> : null}
          </div>
          {description ? <p className="mt-0.5 text-body-sm text-text-secondary">{description}</p> : null}
        </div>
        {hasActions ? (
          <div className="flex items-center gap-2">
            {actions}
            {onReset && onRestoreDefaults ? (
              // Split button: the common case on the left, the rarer one behind the chevron.
              <div className="inline-flex h-8 items-stretch overflow-hidden rounded-md border border-border bg-surface">
                <button
                  type="button"
                  disabled={resetDisabled}
                  onClick={onReset}
                  title="Reset to Last Saved"
                  className="inline-flex items-center gap-1.5 px-2.5 text-body-sm-medium text-text-primary transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle disabled:pointer-events-none disabled:text-text-disabled"
                >
                  <RestartAltOutlined sx={{ fontSize: 16 }} />
                  Reset
                </button>
                <span aria-hidden className="w-px bg-border" />
                <Menu
                  ariaLabel="Reset options"
                  items={[
                    // Reset itself is the button's left half; the menu holds only the other way back.
                    { label: 'Reset to Default', disabled: restoreDefaultsDisabled, onClick: onRestoreDefaults },
                  ]}
                  trigger={
                    <button
                      type="button"
                      aria-label="Reset Options"
                      className="grid w-8 place-items-center text-icon transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
                    >
                      <ExpandMore sx={{ fontSize: 18 }} />
                    </button>
                  }
                />
              </div>
            ) : onReset ? (
              <Tooltip title="Reset">
                <button
                  type="button"
                  aria-label="Reset"
                  disabled={resetDisabled}
                  onClick={onReset}
                  className="grid h-8 w-8 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle disabled:pointer-events-none disabled:opacity-40"
                >
                  <RestartAltOutlined sx={{ fontSize: 18 }} />
                </button>
              </Tooltip>
            ) : null}
            {onSave ? (
              <Button size="xs" disabled={saveDisabled} onClick={onSave}>
                Save
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/**
 * Whether a row's control has wrapped beneath its label. When it has, the control stretches
 * to the row's full width instead of keeping the narrow width it was given for sitting
 * beside the label — a 192px select under a full-width description reads as a stray box.
 * Measured, not guessed: the drop point depends on each row's own control width.
 */
// Layout effect in the browser, plain effect on the server (where it would only warn).
const useIsoLayoutEffect = typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect;

function useWrapped() {
  const labelRef = React.useRef<HTMLDivElement>(null);
  const controlRef = React.useRef<HTMLDivElement>(null);
  const [wrapped, setWrapped] = React.useState(false);
  useIsoLayoutEffect(() => {
    const label = labelRef.current;
    const control = controlRef.current;
    const row = label?.parentElement;
    if (!label || !control || !row || typeof ResizeObserver === 'undefined') return;
    const check = () => {
      // Decide on the natural width: un-stretch, measure, then stretch again if needed.
      control.dataset.measuring = '1';
      // Wrapped means the control starts below the label — not merely lower than its top,
      // which a short control centred beside a two-line label also is.
      const l = label.getBoundingClientRect();
      const next = control.getBoundingClientRect().top >= l.bottom - 1;
      delete control.dataset.measuring;
      setWrapped(next);
    };
    check();
    const ro = new ResizeObserver(check);
    // The label and control too: either can change size (a description swapped in, a select
    // filled) while the row keeps its width, and the check must still re-run.
    ro.observe(row);
    ro.observe(label);
    ro.observe(control);
    return () => ro.disconnect();
  }, []);
  return { labelRef, controlRef, wrapped };
}

/** Classes that stretch a wrapped control (and its fixed-width wrapper) to the full row. */
// Off while measuring, so the check sees the control at the width its caller gave it.
// Only fields fill (anything holding an input — Select, Input). A switch, checkbox or button
// keeps its natural size wherever it lands; a stretched switch is a bar, not a switch.
const FILL =
  '[&:not([data-measuring])]:w-full [&:not([data-measuring])>*:has(.MuiInputBase-root)]:w-full';

function SettingsCopy({
  title,
  description,
  hint,
  note,
  strong,
  innerRef,
  titleAdornment,
}: {
  title: string;
  description?: React.ReactNode;
  hint?: string;
  note?: string;
  strong: boolean;
  titleAdornment?: React.ReactNode;
  innerRef?: React.Ref<HTMLDivElement>;
}) {
  // `min-w-[200px] flex-1`: the label column fills the row but never gets narrower than
  // 200px. When the row cannot give it that beside the control, the row wraps and the
  // control drops underneath instead of squeezing the description
  // into a column one word wide.
  return (
    <div ref={innerRef} className="min-w-[200px] flex-1">
      <div className="flex items-center gap-1.5">
        <p className={strong ? 'text-body-medium text-text-primary' : 'text-body-sm-strong text-text-primary'}>
          {title}
        </p>
        {hint ? (
          <Tooltip title={hint} placement="top">
            <span
              tabIndex={0}
              aria-label={`${title} information`}
              className="inline-flex shrink-0 text-icon-subtle hover:text-icon"
            >
              <InfoOutlined sx={{ fontSize: 16 }} />
            </span>
          </Tooltip>
        ) : null}
        {titleAdornment}
      </div>
      {description ? <p className="mt-0.5 text-caption text-text-secondary">{description}</p> : null}
      {note ? (
        <p className="mt-1 flex items-start gap-1 text-caption text-info">
          <InfoOutlined sx={{ fontSize: 14 }} className="mt-px shrink-0" aria-hidden />
          <span>{note}</span>
        </p>
      ) : null}
    </div>
  );
}

export interface SettingsRowProps {
  title: string;
  /** What the setting does. May end with an inline link to where it is managed in full. */
  description?: React.ReactNode;
  hint?: string;
  /**
   * A consequence the reader must know before choosing — "Cannot be edited after this
   * step." Set in the info blue behind an info icon, so it reads as a notice and not as
   * more description. One short sentence; the explanation stays in `hint`.
   */
  note?: string;
  /**
   * A small mark right after the title — typically a `StatusChip` rolling up the state of
   * what the row configures. Not a control; actions belong in `children`.
   */
  titleAdornment?: React.ReactNode;
  /** Omit when the grey well is a heading only and the fields live in `nested`. */
  children?: React.ReactNode;
  /**
   * `subtle` is the grey well — one setting on the page.
   * `plain` is a row inside an existing Card (divided list).
   * `info` is the same well in the info blue with an outline: a policy that governs the rows
   * around it (Out-of-Band Changes above the inbound connections), so it stands apart.
   */
  surface?: 'plain' | 'subtle' | 'info';
  /**
   * `center` lines a compact control up with the title (switch, select).
   * `start` pins the title to the top of a tall control (textarea).
   */
  align?: 'center' | 'start';
  /**
   * White follow-up inside this grey well — a `SettingsNested`. Omit or pass
   * null when a parent control is off. Always pass it when the well itself
   * has no control and the fields live in the nested panel.
   */
  nested?: React.ReactNode;
  /**
   * A checkbox before the title, to pick this row for a bulk action set above the rows
   * ("Assign Selected"). Picks the row; it is not the setting's own control.
   */
  selection?: { checked: boolean; onChange: (checked: boolean) => void; ariaLabel: string };
}

export function SettingsRow({
  title,
  description,
  hint,
  note,
  children,
  surface = 'plain',
  align = 'center',
  nested,
  titleAdornment,
  selection,
}: SettingsRowProps) {
  const subtle = surface === 'subtle' || surface === 'info';
  const start = align === 'start';
  const { labelRef, controlRef, wrapped } = useWrapped();
  const control = children ? (
    <div
      ref={controlRef}
      className={`${start ? 'flex shrink-0 items-start gap-2' : 'flex shrink-0 items-center gap-2 pt-0.5'} ${wrapped ? FILL : ''}`}
    >
      {children}
    </div>
  ) : null;
  const copy = (
    <SettingsCopy
      innerRef={labelRef}
      title={title}
      description={description}
      hint={hint}
      note={note}
      strong={subtle}
      titleAdornment={titleAdornment}
    />
  );
  const row = (
    <>
      {selection ? (
        <div className="flex min-w-[200px] flex-1 items-start gap-3">
          <span className="pt-0.5">
            <Checkbox checked={selection.checked} onChange={selection.onChange} ariaLabel={selection.ariaLabel} />
          </span>
          {copy}
        </div>
      ) : (
        copy
      )}
      {control}
    </>
  );

  if (!subtle) {
    return (
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-3.5 first:pt-0 last:pb-0">{row}</div>
    );
  }

  return (
    <div
      className={`flex flex-col gap-3 rounded-md px-4 py-3 ${
        surface === 'info'
          ? 'border border-[var(--ds-color-status-info-border)] bg-[var(--ds-color-status-info-subtle)]'
          : 'bg-subtle'
      }`}
    >
      <div className={`flex flex-wrap ${start ? 'items-start' : 'items-center'} justify-between gap-x-4 gap-y-2`}>{row}</div>
      {nested ?? null}
    </div>
  );
}

/**
 * White panel inside a grey well. Put one SettingsNestedRow when a parent
 * control is on, or several when the well is a heading and the fields live
 * here; several rows split into separate white blocks with the grey showing
 * between them. Not a Card and not a second well in the stack.
 */
export interface SettingsNestedProps {
  children: React.ReactNode;
}

export function SettingsNested({ children }: SettingsNestedProps) {
  return (
    // Each row its own white block, joined by a thin strip of the grey well, as connected grey
    // rows are joined: no divider lines.
    <div className="flex flex-col gap-1 [&>*]:bg-surface [&>*]:px-4 [&>*:first-child]:rounded-t-md [&>*:last-child]:rounded-b-md">
      {children}
    </div>
  );
}

export interface SettingsNestedRowProps {
  title: string;
  description?: string;
  hint?: string;
  children: React.ReactNode;
  /** `start` pins the title to the top of a tall description. Compact rows stay center. */
  align?: 'center' | 'start';
  /**
   * A setting that belongs to this one, e.g. which attributes to watch under "Detect attribute
   * changes". Attached below the row with no divider between them, on a soft grey inset (no lines), so it
   * reads as part of this setting and not as one more sibling. Pass a SettingsSubOption; render it
   * only while the parent control is on.
   */
  sub?: React.ReactNode;
  /**
   * `well` (default): `sub` on the grey inset, titled by a SettingsSubOption. `inline`: the bare
   * control right under the row, no inset and no title, for a sub-setting the row's own choice
   * already names (Custom → the list to pick from).
   */
  subVariant?: 'well' | 'inline';
}

export function SettingsNestedRow({
  title,
  description,
  hint,
  children,
  align = 'center',
  sub,
  subVariant = 'well',
}: SettingsNestedRowProps) {
  const start = align === 'start';
  const { labelRef, controlRef, wrapped } = useWrapped();
  const row = (
    <div className={`flex flex-wrap justify-between gap-x-4 gap-y-2 ${sub ? 'pt-3' : 'py-3'} ${start ? 'items-start' : 'items-center'}`}>
      <SettingsCopy innerRef={labelRef} title={title} description={description} hint={hint} strong />
      <div
        ref={controlRef}
        className={`${start ? 'flex shrink-0 items-start gap-2 pt-0.5' : 'flex shrink-0 items-center gap-2'} ${wrapped ? FILL : ''}`}
      >
        {children}
      </div>
    </div>
  );
  // One item: the row and what belongs to it. The wrapper is always rendered so adding or
  // removing `sub` never remounts the row: a remount detaches the nodes the wrap check observes,
  // and the control would stay stuck below the label.
  return (
    <div className={sub ? 'pb-3' : undefined}>
      {row}
      {sub ? <div className={subVariant === 'inline' ? 'mt-3' : 'mt-3 rounded-md bg-subtle px-3 py-3'}>{sub}</div> : null}
    </div>
  );
}

/**
 * The setting attached under a SettingsNestedRow (its `sub`): a medium-weight title, so the parent
 * stays the strongest line, a description, and the control below.
 */
export function SettingsSubOption({
  title,
  description,
  children,
  layout = 'stacked',
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  /**
   * `stacked` (default): title over the control, inside the row's grey well. `row`: its own grey
   * card, title on the left and control on the right — for a SettingsNestedRow with
   * `subVariant="inline"`, where several sub-settings sit as separate cards 4px apart.
   */
  layout?: 'stacked' | 'row';
}) {
  if (layout === 'row') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-md bg-subtle px-3 py-2.5">
        <div className="min-w-0">
          <p className="text-body-sm-medium text-text-primary">{title}</p>
          {description ? <p className="mt-0.5 text-caption text-text-secondary">{description}</p> : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">{children}</div>
      </div>
    );
  }
  return (
    <div>
      <p className="text-body-sm-medium text-text-primary">{title}</p>
      {description ? <p className="mt-0.5 text-caption text-text-secondary">{description}</p> : null}
      <div className="mt-2.5">{children}</div>
    </div>
  );
}

/**
 * Stacks subtle wells as one configuration: 4px between rows, radius only on
 * the outer corners. A row in the middle is square so the group still reads as
 * a single block when another setting is inserted later.
 */
export function SettingsStack({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 [&>*]:!rounded-none [&>*:first-child]:!rounded-t-md [&>*:last-child]:!rounded-b-md">
      {children}
    </div>
  );
}

export function SettingsInfoBanner({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-[var(--ds-color-status-info-border)] bg-[var(--ds-color-status-info-subtle)] px-3 py-2.5">
      <InfoOutlined
        sx={{ fontSize: 18, color: 'var(--ds-color-status-info-fg)', marginTop: '1px' }}
        aria-hidden
      />
      <p className="text-caption leading-5 text-[var(--ds-color-status-info-fg)]">{children}</p>
    </div>
  );
}
