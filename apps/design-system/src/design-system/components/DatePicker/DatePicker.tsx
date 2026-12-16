'use client';

import * as React from 'react';
import Popover from '@mui/material/Popover';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import { Button } from '../Button/Button';
import { Switch } from '../Switch/Switch';
import { InfoTip } from '../InfoTip/InfoTip';
import { TimePicker, formatTime12 } from '../TimePicker/TimePicker';

/**
 * DatePicker — one field showing a readable date, opening a month grid.
 *
 * Replaces `<input type="date">`, whose field text, calendar icon and popup are all
 * browser chrome: the format follows the OS locale and none of it can be themed, so
 * it never matches the rest of the system.
 *
 * `value` is `YYYY-MM-DD`, the same shape a native date input produces, so callers
 * and stored data are unaffected.
 */
export interface DatePickerProps {
  /** `YYYY-MM-DD`, or empty for no selection. */
  value: string;
  /**
   * With `time`, Save also passes the picked time and whether Permanent is on, in one call so the
   * caller updates them together. Permanent passes an empty day.
   */
  onChange: (value: string, time?: string, permanent?: boolean) => void;
  /** Earliest selectable date, `YYYY-MM-DD`. Earlier days render disabled. */
  min?: string;
  /** Latest selectable date, `YYYY-MM-DD`. */
  max?: string;
  /** Matches the Input/Select control-height scale. @default 'sm' */
  size?: 'sm' | 'md';
  disabled?: boolean;
  /** Accessible name for the field — required when there is no visible label. */
  ariaLabel?: string;
  /** Visible label above the field, the same as `Input`'s. */
  label?: string;
  /** Marks the label with a red asterisk. */
  required?: boolean;
  /**
   * A caution about the chosen date that does not block it: an amber border and the message on a
   * line under the field. For a hard rule use `min` / `max` instead.
   */
  warning?: string;
  /**
   * A day that matters to the choice, e.g. when a campaign ends. The calendar marks it with a dot,
   * names it in a footer ("Campaign ends Dec 6, 2026"), and with `muteBefore` shows the days before
   * it quieter (still selectable), so the boundary is visible before the pick.
   */
  marker?: { date: string; label: string; muteBefore?: boolean };
  /**
   * A time on the chosen day, 24-hour `HH:MM`. Given, the field reads "Dec 24, 2026, 11:59 PM" and
   * the dropdown holds a date field, a time field and Cancel / Save, so day and time stay one control.
   */
  time?: string;
  /**
   * With `time`: offer a Permanent switch at the top of the dropdown ("no expiry date"). On, the
   * date and time are put aside and the field reads "Permanent".
   */
  allowPermanent?: boolean;
  /** With `allowPermanent`: whether Permanent is on. */
  permanent?: boolean;
  /** Minutes offered in the time field. @default 1 */
  minuteStep?: number;
  /**
   * Context for the time, shown in the dropdown under the time field (e.g. which timezone it is in).
   * A function gets the day and time being picked, before Save.
   */
  timeNote?: React.ReactNode | ((day: string, time: string) => React.ReactNode);
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** Parsed from the string, never through `Date` — that would shift by timezone. */
function parts(iso: string): { y: number; m: number; d: number } | null {
  const [y, m, d] = (iso ?? '').split('-').map(Number);
  return y && m && d ? { y, m, d } : null;
}
function iso(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
/** `YYYY-MM-DD` → "Nov 4, 2026". Sorts and compares as a string, so no Date needed. */
export function formatDateShort(value: string): string {
  const p = parts(value);
  return p ? `${MONTHS_SHORT[p.m - 1]} ${p.d}, ${p.y}` : '';
}

function Calendar({
  value,
  min,
  max,
  marker,
  onPick,
}: {
  value: string;
  min?: string;
  max?: string;
  marker?: DatePickerProps['marker'];
  onPick: (next: string) => void;
}) {
  const selected = parts(value);
  const start = selected ?? parts(min ?? '') ?? { y: new Date().getFullYear(), m: new Date().getMonth() + 1, d: 1 };
  const [view, setView] = React.useState({ y: start.y, m: start.m });

  // Only ever evaluated inside the popover, which mounts on click — so this is
  // client-only and cannot cause a hydration mismatch.
  const today = React.useMemo(() => {
    const n = new Date();
    return iso(n.getFullYear(), n.getMonth() + 1, n.getDate());
  }, []);

  const daysInMonth = new Date(view.y, view.m, 0).getDate();
  const leading = new Date(view.y, view.m - 1, 1).getDay();
  const step = (delta: number) => {
    const m = view.m + delta;
    if (m < 1) return setView({ y: view.y - 1, m: 12 });
    if (m > 12) return setView({ y: view.y + 1, m: 1 });
    setView({ y: view.y, m });
  };

  return (
    <div className="w-[268px] p-2">
      <div className="mb-1 flex items-center justify-between gap-2 px-1">
        <span className="text-body-sm-strong text-text-primary">
          {MONTHS[view.m - 1]} {view.y}
        </span>
        <span className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Previous Month"
            className="grid h-7 w-7 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary"
          >
            <ChevronLeft sx={{ fontSize: 18 }} />
          </button>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Next Month"
            className="grid h-7 w-7 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary"
          >
            <ChevronRight sx={{ fontSize: 18 }} />
          </button>
        </span>
      </div>

      <div className="grid grid-cols-7 gap-0.5" role="grid">
        {WEEKDAYS.map((w, i) => (
          <div
            key={`${w}-${i}`}
            aria-hidden
            className="grid h-7 place-items-center text-micro uppercase text-text-tertiary"
          >
            {w}
          </div>
        ))}
        {Array.from({ length: leading }, (_, i) => <span key={`pad-${i}`} />)}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const d = i + 1;
          const cell = iso(view.y, view.m, d);
          // String compare is safe and timezone-free for YYYY-MM-DD.
          const blocked = (min && cell < min) || (max && cell > max);
          const on = cell === value;
          const marked = marker?.date === cell;
          const quiet = Boolean(marker?.muteBefore && marker.date && cell < marker.date);
          return (
            <button
              key={cell}
              type="button"
              role="gridcell"
              aria-selected={on}
              aria-current={cell === today ? 'date' : undefined}
              aria-label={marked ? `${formatDateShort(cell)}, ${marker?.label}` : undefined}
              title={marked ? marker?.label : undefined}
              disabled={Boolean(blocked)}
              onClick={() => onPick(cell)}
              className={[
                'relative grid h-8 place-items-center rounded-md text-body-sm tabular-nums transition-colors',
                on
                  ? 'bg-brand font-emphasis text-brand-on'
                  : cell === today
                    ? 'font-emphasis text-text-brand hover:bg-surface-hover'
                    : quiet
                      ? 'text-text-tertiary hover:bg-surface-hover'
                      : 'text-text-primary hover:bg-surface-hover',
                marked && !on ? 'font-emphasis ring-1 ring-inset ring-border-strong' : '',
                'disabled:pointer-events-none disabled:text-text-disabled',
              ].join(' ')}
            >
              {d}
              {marked && (
                <span
                  aria-hidden
                  className={`absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full ${on ? 'bg-brand-on' : 'bg-[var(--ds-color-status-warning-solid)]'}`}
                />
              )}
            </button>
          );
        })}
      </div>
      {marker && (
        <p className="mt-1 flex items-center gap-1.5 border-t border-border-subtle px-1 pt-2 text-caption text-text-secondary">
          <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ds-color-status-warning-solid)]" />
          {marker.label}
        </p>
      )}
    </div>
  );
}

export function DatePicker({
  value,
  onChange,
  min,
  max,
  size = 'sm',
  disabled = false,
  ariaLabel,
  label,
  required = false,
  warning,
  marker,
  time,
  allowPermanent = false,
  permanent = false,
  minuteStep = 1,
  timeNote,
}: DatePickerProps) {
  const [anchor, setAnchor] = React.useState<HTMLButtonElement | null>(null);
  const open = Boolean(anchor);
  const messageId = React.useId();
  const fieldId = React.useId();
  const labelEl = label ? (
    <label htmlFor={fieldId} className="mb-1.5 flex items-center gap-1.5 text-body-sm-strong text-text-primary">
      <span>
        {label}
        {required && (
          <span aria-hidden className="text-danger">
            {' '}
            *
          </span>
        )}
      </span>
    </label>
  ) : null;
  const withTime = time !== undefined;
  // With a time, the pick is a draft until Save, so Cancel leaves the field as it was.
  const [draft, setDraft] = React.useState({ day: value, time: time ?? '', permanent });
  const openPicker = (el: HTMLButtonElement) => {
    setDraft({ day: value, time: time ?? '', permanent });
    setAnchor(el);
  };
  const fieldText = withTime && permanent ? 'Permanent' : value ? (withTime && time ? `${formatDateShort(value)}, ${formatTime12(time)}` : formatDateShort(value)) : withTime ? 'Select Date and Time' : 'Select Date';

  const field = (
    <>
      <button
        id={fieldId}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-describedby={warning ? messageId : undefined}
        onClick={(e) => openPicker(e.currentTarget)}
        className={[
          'flex w-full items-center gap-2 rounded-md border bg-surface text-left text-body-sm transition-colors',
          size === 'sm' ? 'h-9 px-3' : 'h-10 px-3.5',
          open ? 'border-brand' : warning ? 'border-[var(--ds-color-status-warning-solid)]' : 'border-border hover:border-border-strong',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
          'disabled:cursor-not-allowed disabled:bg-surface-disabled disabled:text-text-disabled',
        ].join(' ')}
      >
        <span
          className={[
            'min-w-0 flex-1 truncate',
            value || (withTime && permanent) ? 'text-text-primary' : 'text-text-disabled',
          ].join(' ')}
        >
          {fieldText}
        </span>
        <CalendarTodayOutlined sx={{ fontSize: 15 }} className="shrink-0 text-icon" aria-hidden />
      </button>

      <Popover
        open={open}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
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
        {withTime ? (
          <div className="w-[300px]">
            <div className="space-y-3 p-3">
              {allowPermanent && (
                <div className="flex items-center justify-between gap-3 rounded-md bg-subtle px-3 py-2.5">
                  <span className="flex min-w-0 items-center gap-1.5 text-body-sm-strong text-text-primary">
                    Permanent
                    <InfoTip content="Access has no expiry date" label="What Permanent means" />
                  </span>
                  <Switch
                    checked={draft.permanent}
                    onChange={(e) => setDraft((d) => ({ ...d, permanent: e.target.checked }))}
                    inputProps={{ 'aria-label': 'Permanent' }}
                  />
                </div>
              )}
              {/* Permanent disables the date and time rather than hiding them, so turning it on
                  does not make the dropdown jump, and what turning it off offers stays in view. */}
              <div>
                <DatePicker label="Set Date" value={draft.day} min={min} max={max} marker={marker} disabled={draft.permanent} onChange={(day) => setDraft((d) => ({ ...d, day }))} />
              </div>
              <div>
                <TimePicker label="Set Time" value={draft.time} minuteStep={minuteStep} disabled={draft.permanent} onChange={(t) => setDraft((d) => ({ ...d, time: t }))} />
              </div>
              {timeNote ? (
                <div className="text-caption text-text-secondary">{typeof timeNote === 'function' ? timeNote(draft.day, draft.time) : timeNote}</div>
              ) : null}
            </div>
            <div className="flex justify-end gap-2 border-t border-border-subtle p-3">
              <Button variant="secondary" size="sm" onClick={() => setAnchor(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={!draft.permanent && !draft.day}
                onClick={() => {
                  onChange(draft.permanent ? '' : draft.day, draft.time, draft.permanent);
                  setAnchor(null);
                }}
              >
                Save
              </Button>
            </div>
          </div>
        ) : (
          <Calendar
            value={value}
            min={min}
            max={max}
            marker={marker}
            onPick={(next) => {
              onChange(next);
              setAnchor(null);
            }}
          />
        )}
      </Popover>
    </>
  );

  // Without a warning or label the field renders bare, as before, so layouts that place it in a row are unchanged.
  if (!warning && !labelEl) return field;
  return (
    <div className="w-full">
      {labelEl}
      {field}
      {warning ? <p id={messageId} className="mt-1.5 flex items-start gap-1.5 text-caption text-[var(--ds-color-status-warning-fg)]">
        <WarningAmberOutlined sx={{ fontSize: 14 }} className="mt-px shrink-0" aria-hidden />
        {warning}
      </p> : null}
    </div>
  );
}

export default DatePicker;
