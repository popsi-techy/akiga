'use client';

import * as React from 'react';
import Popover from '@mui/material/Popover';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EastRounded from '@mui/icons-material/EastRounded';
import { Button } from '../Button/Button';
import { QuickFilter } from '../QuickFilter/QuickFilter';

/**
 * PeriodPicker: the reporting window a page is read for.
 *
 * One row: the date range as a button, then the quick windows as a QuickFilter
 * (required choice, no clear). Opening the date button is how a custom range is set,
 * in a range calendar with Apply, so there is no separate Custom option. A custom range
 * lights no preset.
 *
 * Dates are `YYYY-MM-DD` strings and compared as strings, never through `Date`, which shifts
 * by timezone (the same rule as DatePicker).
 */
export interface PeriodPreset {
  value: string;
  label: string;
  /** `YYYY-MM-DD`. Empty, with `to`, for a choice that names no dates (e.g. "As Requested"). */
  from: string;
  /** `YYYY-MM-DD` */
  to: string;
}

export interface PeriodValue {
  /** The chosen preset, or null for a custom range. */
  preset: string | null;
  from: string;
  to: string;
}

export interface PeriodPickerProps {
  presets: PeriodPreset[];
  value: PeriodValue;
  onChange: (value: PeriodValue) => void;
  /** Accessible name of the preset bar. @default 'Reporting Period' */
  label?: string;
  /** Latest selectable day, `YYYY-MM-DD` (usually today). */
  max?: string;
  /** Offer a custom range from the calendar. @default true */
  allowCustom?: boolean;
  disabled?: boolean;
  className?: string;
  /**
   * `bar` (default): the range button with the quick windows beside it, for a page body.
   * `dropdown`: one wide button, "Scope: Last Quarter (Apr 1, 2026 – Jun 30, 2026)", that
   * opens the windows as a list with Custom Range at the end; for a page header.
   */
  variant?: 'bar' | 'dropdown';
  /** Prefix in the dropdown button. Empty for none. @default 'Scope' */
  scopeLabel?: string;
  /**
   * `range` (default): a window, from and to. `day` (`dropdown` only): one day, such as when access
   * ends; the value's `from` and `to` are that day, and the last option is Custom Date.
   */
  pick?: 'range' | 'day';
  /** Earliest selectable day, `YYYY-MM-DD`, for a `day` pick in the future. */
  min?: string;
  /** Stretch the dropdown button to its container instead of its 340px minimum. */
  fullWidth?: boolean;
  /**
   * What to do with the period, right-aligned on the bar's row (`bar` only): the action that
   * acts on the window just chosen, such as Generate. It wraps under the windows when the row
   * is too narrow, still at the right.
   */
  actions?: React.ReactNode;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function parts(iso: string) {
  const [y, m, d] = (iso ?? '').split('-').map(Number);
  return y && m && d ? { y, m, d } : null;
}
function iso(y: number, m: number, d: number) {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
function short(value: string, withYear = true) {
  const p = parts(value);
  if (!p) return '';
  return withYear ? `${MONTHS_SHORT[p.m - 1]} ${p.d}, ${p.y}` : `${MONTHS_SHORT[p.m - 1]} ${p.d}`;
}

/** "Apr 1, 2026 – Jun 30, 2026": both ends carry their year. */
export function formatPeriod(from: string, to: string) {
  const a = parts(from);
  const b = parts(to);
  if (!a || !b) return short(from) || short(to);
  return `${short(from)} – ${short(to)}`;
}

/** Inclusive day count, computed in UTC so no timezone can shift it. */
function dayCount(from: string, to: string) {
  const a = parts(from);
  const b = parts(to);
  if (!a || !b) return 0;
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86400000) + 1;
}

function RangeCalendar({
  from,
  to,
  min,
  max,
  onPick,
}: {
  from: string;
  to: string;
  min?: string;
  max?: string;
  onPick: (day: string) => void;
}) {
  // Opens on the chosen day, else the first day that can be picked, else the last.
  const anchor = parts(to) ?? parts(from) ?? parts(min ?? '') ?? parts(max ?? '') ?? { y: 2026, m: 1, d: 1 };
  const [view, setView] = React.useState({ y: anchor.y, m: anchor.m });
  const [hover, setHover] = React.useState<string | null>(null);
  // What the body shows: the days of a month, the months of a year, or a span of years.
  // The title is the way up (days to months to years); a pick is the way back down.
  const [level, setLevel] = React.useState<'days' | 'months' | 'years'>('days');
  const maxP = parts(max ?? '');

  // Follow the draft when a preset moves it to another month.
  React.useEffect(() => {
    const p = parts(to) ?? parts(from);
    if (p) setView({ y: p.y, m: p.m });
  }, [from, to]);

  const daysInMonth = new Date(view.y, view.m, 0).getDate();
  const leading = new Date(view.y, view.m - 1, 1).getDay();
  const step = (delta: number) => {
    const m = view.m + delta;
    if (m < 1) return setView({ y: view.y - 1, m: 12 });
    if (m > 12) return setView({ y: view.y + 1, m: 1 });
    setView({ y: view.y, m });
  };
  const nextBlocked = Boolean(max && iso(view.y, view.m, daysInMonth) >= max);
  const prevBlocked = Boolean(min && iso(view.y, view.m, 1) <= min);

  // While only the start is set, the band previews to the hovered day.
  const end = to || (from && hover && hover > from ? hover : '');

  const navBtn =
    'grid h-7 w-7 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary disabled:pointer-events-none disabled:opacity-40';

  // Years: twelve at a time, the page holding the viewed year, the latest page ending at `max`.
  const lastYear = maxP ? maxP.y : view.y;
  const firstYear = lastYear - 11 - 12 * Math.floor((lastYear - view.y) / 12);
  const yearPage = Array.from({ length: 12 }, (_, i) => firstYear + i);
  const prev =
    level === 'days' ? () => step(-1) : level === 'months' ? () => setView({ ...view, y: view.y - 1 }) : () => setView({ ...view, y: view.y - 12 });
  const next =
    level === 'days' ? () => step(1) : level === 'months' ? () => setView({ ...view, y: view.y + 1 }) : () => setView({ ...view, y: view.y + 12 });
  const nextOff =
    level === 'days'
      ? nextBlocked
      : level === 'months'
        ? Boolean(maxP && view.y >= maxP.y)
        : Boolean(maxP && yearPage[11] >= maxP.y);
  const title = level === 'days' ? `${MONTHS[view.m - 1]} ${view.y}` : level === 'months' ? String(view.y) : `${yearPage[0]} – ${yearPage[11]}`;
  const tile = (on: boolean) =>
    [
      'grid h-10 place-items-center rounded-md text-body-sm tabular-nums transition-colors',
      on ? 'bg-brand text-brand-on shadow-sm' : 'text-text-primary hover:bg-surface-hover',
      'disabled:pointer-events-none disabled:text-text-disabled',
    ].join(' ');

  return (
    <div className="w-[280px]">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" onClick={prev} aria-label={level === 'days' ? 'Previous Month' : level === 'months' ? 'Previous Year' : 'Earlier Years'} disabled={level === 'days' && prevBlocked} className={navBtn}>
          <ChevronLeft sx={{ fontSize: 18 }} />
        </button>
        {/* The title is a button: days to months to years, as MUI's date pickers. */}
        <button
          type="button"
          onClick={() => setLevel(level === 'days' ? 'months' : 'years')}
          disabled={level === 'years'}
          aria-label={level === 'days' ? 'Choose Month and Year' : level === 'months' ? 'Choose Year' : undefined}
          className="inline-flex items-center gap-0.5 rounded-md px-2 py-1 text-body-sm-strong tabular-nums text-text-primary transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle disabled:pointer-events-none"
        >
          {title}
          {level !== 'years' && <KeyboardArrowDownRounded sx={{ fontSize: 16 }} className="text-icon" aria-hidden />}
        </button>
        <button type="button" onClick={next} aria-label={level === 'days' ? 'Next Month' : level === 'months' ? 'Next Year' : 'Later Years'} disabled={nextOff} className={navBtn}>
          <ChevronRight sx={{ fontSize: 18 }} />
        </button>
      </div>

      {level === 'months' && (
        <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={`Months of ${view.y}`}>
          {MONTHS_SHORT.map((label, i) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={i + 1 === view.m}
              disabled={Boolean(maxP && (view.y > maxP.y || (view.y === maxP.y && i + 1 > maxP.m)))}
              onClick={() => {
                setView({ y: view.y, m: i + 1 });
                setLevel('days');
              }}
              className={tile(i + 1 === view.m)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {level === 'years' && (
        <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Years">
          {yearPage.map((y) => (
            <button
              key={y}
              type="button"
              role="radio"
              aria-checked={y === view.y}
              disabled={Boolean(maxP && y > maxP.y)}
              onClick={() => {
                setView({ y, m: maxP && y === maxP.y && view.m > maxP.m ? maxP.m : view.m });
                setLevel('months');
              }}
              className={tile(y === view.y)}
            >
              {y}
            </button>
          ))}
        </div>
      )}

      {level === 'days' && (
      <>

      <div className="grid grid-cols-7 gap-y-1" role="grid" onMouseLeave={() => setHover(null)}>
        {WEEKDAYS.map((w, i) => (
          <div key={`${w}-${i}`} aria-hidden className="grid h-7 place-items-center text-micro uppercase text-text-tertiary">
            {w}
          </div>
        ))}
        {Array.from({ length: leading }, (_, i) => (
          <span key={`pad-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const d = i + 1;
          const cell = iso(view.y, view.m, d);
          const blocked = Boolean((max && cell > max) || (min && cell < min));
          const isStart = cell === from;
          const isEnd = cell === end;
          const inBand = Boolean(from && end && cell > from && cell < end);
          const col = (leading + i) % 7;
          // The band runs edge to edge between the ends, and rounds off at week edges.
          const band =
            inBand || (isStart && end && end !== from) || (isEnd && from && end !== from)
              ? [
                  'bg-brand-subtle',
                  isStart || col === 0 || d === 1 ? 'rounded-l-md' : '',
                  isEnd || col === 6 || d === daysInMonth ? 'rounded-r-md' : '',
                  isStart ? 'ml-1' : '',
                  isEnd ? 'mr-1' : '',
                ].join(' ')
              : '';
          return (
            <div key={cell} className={['h-9', band].join(' ')}>
              <button
                type="button"
                role="gridcell"
                aria-selected={isStart || isEnd || inBand}
                disabled={blocked}
                onClick={() => onPick(cell)}
                onMouseEnter={() => setHover(cell)}
                className={[
                  'grid h-9 w-full place-items-center rounded-md text-body-sm tabular-nums transition-colors',
                  isStart || (isEnd && to)
                    ? 'bg-brand font-emphasis text-brand-on shadow-sm'
                    : isEnd
                      ? 'border border-brand bg-surface font-emphasis text-text-brand'
                      : 'text-text-primary hover:bg-surface-hover',
                  'disabled:pointer-events-none disabled:text-text-disabled',
                ].join(' ')}
              >
                {d}
              </button>
            </div>
          );
        })}
      </div>
      </>
      )}
    </div>
  );
}

export function PeriodPicker({
  presets,
  value,
  onChange,
  label = 'Reporting Period',
  max,
  allowCustom = true,
  disabled = false,
  className,
  variant = 'bar',
  scopeLabel = 'Scope',
  actions,
  pick = 'range',
  min,
  fullWidth = false,
}: PeriodPickerProps) {
  const single = pick === 'day';
  // What a value reads as: a window, one day, or nothing for a choice that names no dates.
  const datesOf = (from: string, to: string) => (single ? short(to) : from || to ? formatPeriod(from, to) : '');
  const [anchor, setAnchor] = React.useState<HTMLButtonElement | null>(null);
  // The dropdown opens on its list; Custom Range swaps the list for the calendar.
  const [mode, setMode] = React.useState<'list' | 'custom'>('list');
  const [draft, setDraft] = React.useState<PeriodValue>(value);
  const open = Boolean(anchor);
  
  const openCalendar = (el: HTMLButtonElement) => {
    // Start from the current window so the calendar opens on what the reader is looking at.
    setDraft({ preset: null, from: value.from, to: value.to });
    setAnchor(el);
  };
  const close = () => setAnchor(null);

  const pickDay = (day: string) =>
    setDraft((d) => {
      if (single) return { preset: null, from: day, to: day };
      // A fresh start whenever a full range is already there, or the day is before the start.
      if (!d.from || d.to || day < d.from) return { preset: null, from: day, to: '' };
      return { preset: null, from: d.from, to: day };
    });

  const days = dayCount(draft.from, draft.to);
  const ready = Boolean(draft.from && draft.to);
  const customLabel = single ? 'Custom Date' : 'Custom Range';

  // The custom range: From and To, the calendar, then the day count with Cancel and Apply.
  const customPanel = (
    <>
    {variant === 'dropdown' && (
      // Came from the list: a way back to it, and the name of where the reader is.
      <div className="flex items-center gap-1 border-b border-border px-2 py-2">
        <button
          type="button"
          onClick={() => setMode('list')}
          aria-label="Back to Ranges"
          className="grid h-7 w-7 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
        >
          <ChevronLeft sx={{ fontSize: 20 }} />
        </button>
        <span className="text-body-sm-strong text-text-primary">{customLabel}</span>
      </div>
    )}
    <div className="p-4">
      {!single && (
      <div className="mb-4 flex items-center gap-2">
        <span
          className={[
            'flex-1 rounded-md border px-3 py-1.5',
            draft.from && !draft.to ? 'border-brand' : 'border-border',
          ].join(' ')}
        >
          <span className="block text-micro uppercase text-text-tertiary">From</span>
          <span className="block text-body-sm-medium tabular-nums text-text-primary">{short(draft.from) || '—'}</span>
        </span>
        <EastRounded sx={{ fontSize: 16 }} className="shrink-0 text-icon" aria-hidden />
        <span
          className={[
            'flex-1 rounded-md border px-3 py-1.5',
            draft.from && !draft.to ? 'border-dashed border-border-strong' : 'border-border',
          ].join(' ')}
        >
          <span className="block text-micro uppercase text-text-tertiary">To</span>
          <span className="block text-body-sm-medium tabular-nums text-text-primary">
            {short(draft.to) || (draft.from ? 'Pick an end day' : '—')}
          </span>
        </span>
      </div>
      )}
      <RangeCalendar from={draft.from} to={draft.to} min={min} max={max} onPick={pickDay} />
    </div>

    <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
      <span className="text-body-sm text-text-secondary">
        {single ? (
          ready ? (
            <span className="font-emphasis tabular-nums text-text-primary">{short(draft.to)}</span>
          ) : (
            'Pick a day'
          )
        ) : ready ? (
          <>
            <span className="font-emphasis tabular-nums text-text-primary">{days}</span>{' '}
            {days === 1 ? 'day' : 'days'}
          </>
        ) : (
          'Pick an end day'
        )}
      </span>
      <span className="flex gap-2">
        <Button size="sm" variant="secondary" onClick={close}>
          Cancel
        </Button>
        <Button
          size="sm"
          disabled={!ready}
          onClick={() => {
            onChange(draft);
            close();
          }}
        >
          Apply
        </Button>
      </span>
    </div>
    </>
  );

  const paperSx = {
    marginTop: '8px',
    borderRadius: 'var(--ds-radius-lg)',
    border: '1px solid var(--ds-color-border-default)',
    boxShadow: 'var(--ds-elevation-lg)',
  };

  if (variant === 'dropdown') {
    const preset = presets.find((p) => p.value === value.preset);
    const presetLabel = preset?.label ?? customLabel;
    const dates = datesOf(value.from, value.to);
    return (
      <div className={['flex flex-wrap items-center gap-2', className ?? ''].join(' ')}>
        <button
          type="button"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={(scopeLabel ? scopeLabel + ': ' : '') + presetLabel + (dates ? ', ' + dates : '') + '. Change'}
          onClick={(e) => {
            setMode('list');
            setAnchor(e.currentTarget);
          }}
          className={[
            fullWidth ? 'flex w-full min-w-0' : 'inline-flex min-w-[340px]',
            'h-9 items-center justify-between gap-3 rounded-md border bg-surface pl-3 pr-2 text-body-sm transition-colors',
            open ? 'border-brand' : 'border-border hover:border-border-strong',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle disabled:cursor-default',
          ].join(' ')}
        >
          <span className="min-w-0 truncate">
            {scopeLabel ? <span className="text-text-secondary">{scopeLabel}: </span> : null}
            <span className="text-body-sm-medium text-text-primary">{presetLabel}</span>
            {dates ? <span className="tabular-nums text-text-secondary"> ({dates})</span> : null}
          </span>
          <KeyboardArrowDownRounded
            sx={{ fontSize: 18 }}
            className={['shrink-0 text-icon transition-transform', open ? 'rotate-180' : ''].join(' ')}
            aria-hidden
          />
        </button>
        <Popover
          open={open}
          anchorEl={anchor}
          onClose={close}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
          transformOrigin={{ vertical: 'top', horizontal: 'left' }}
          slotProps={{ paper: { role: 'dialog', 'aria-label': label, sx: { ...paperSx, minWidth: anchor?.offsetWidth } } as object }}
        >
          {mode === 'list' ? (
            <div className="py-1.5" role="radiogroup" aria-label={label + ' Presets'}>
              {presets.map((p) => {
                const on = p.value === value.preset;
                return (
                  <button
                    key={p.value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      onChange({ preset: p.value, from: p.from, to: p.to });
                      close();
                    }}
                    // Selected the way every DS menu marks it (Select, Menu): the selected wash, no check.
                    className={[
                      'flex w-full items-center gap-3 px-3 py-2 text-left transition-colors focus-visible:outline-none',
                      on ? 'bg-surface-selected hover:bg-surface-selected-hover' : 'hover:bg-surface-hover focus-visible:bg-surface-hover',
                    ].join(' ')}
                  >
                    <span className="min-w-0 flex-1 text-body-sm-medium text-text-primary">{p.label}</span>
                    <span className="shrink-0 text-caption tabular-nums text-text-secondary">{datesOf(p.from, p.to)}</span>
                  </button>
                );
              })}
              {allowCustom && (
                <>
                  <div className="my-1.5 border-t border-border" />
                  <button
                    type="button"
                    onClick={() => {
                      setDraft({ preset: null, from: value.from, to: value.to });
                      setMode('custom');
                    }}
                    className={[
                      'flex w-full items-center gap-3 px-3 py-2 text-left transition-colors focus-visible:outline-none',
                      value.preset ? 'hover:bg-surface-hover focus-visible:bg-surface-hover' : 'bg-surface-selected hover:bg-surface-selected-hover',
                    ].join(' ')}
                  >
                    <span className="min-w-0 flex-1 text-body-sm-medium text-text-primary">{customLabel}</span>
                    <ChevronRight sx={{ fontSize: 18 }} className="shrink-0 text-icon" aria-hidden />
                  </button>
                </>
              )}
            </div>
          ) : (
            customPanel
          )}
        </Popover>
        {actions ? <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
    );
  }

  return (
    <div className={['flex flex-wrap items-center gap-2', className ?? ''].join(' ')}>
      {/* The window itself. Opening it is how a custom range is set. */}
      <button
        type="button"
        disabled={disabled || !allowCustom}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label}: ${formatPeriod(value.from, value.to)}. Change dates`}
        onClick={(e) => openCalendar(e.currentTarget)}
        className={[
          'inline-flex h-9 max-w-full items-center gap-2 rounded-md border bg-surface pl-3 pr-2 text-body-sm text-text-primary transition-colors',
          open ? 'border-brand' : 'border-border hover:border-border-strong',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
          'disabled:cursor-default',
        ].join(' ')}
      >
        {/* The same words as the dropdown variant: the scope, the window's name, its dates. */}
        <span className="min-w-0 truncate">
          <span className="text-text-secondary">{scopeLabel}:</span>{' '}
          <span className="text-body-sm-medium text-text-primary">
            {presets.find((p) => p.value === value.preset)?.label ?? 'Custom Range'}
          </span>{' '}
          <span className="tabular-nums text-text-secondary">({formatPeriod(value.from, value.to)})</span>
        </span>
        <KeyboardArrowDownRounded
          sx={{ fontSize: 18 }}
          className={['text-icon transition-transform', open ? 'rotate-180' : ''].join(' ')}
          aria-hidden
        />
      </button>

      {/* Quick windows: the DS QuickFilter as a required choice (no clear ✕). None is lit
          while a custom range is applied. */}
      <QuickFilter
        ariaLabel={`${label} Presets`}
        clearable={false}
        value={value.preset}
        onChange={(v) => {
          const p = presets.find((x) => x.value === v);
          if (p) onChange({ preset: p.value, from: p.from, to: p.to });
        }}
        options={presets.map((p) => ({ value: p.value, label: p.label }))}
      />

      <Popover
        open={open}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-label': 'Custom Range',
            sx: paperSx,
          } as object,
        }}
      >
        {customPanel}
      </Popover>

      {actions ? <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export default PeriodPicker;
