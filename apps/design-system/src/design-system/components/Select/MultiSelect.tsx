'use client';

import * as React from 'react';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import { controlHeight, spacing, typography } from '../../tokens/tokens';
import { Checkbox } from '../Checkbox/Checkbox';
import { Button } from '../Button/Button';
import type { SelectOption } from './Select';

/**
 * MultiSelect — Select's many-choice sibling: same box, same label above, same menu, but
 * each option carries a checkbox and the menu stays open while you pick.
 *
 * Nothing chosen means no restriction, so the empty field reads as `emptyLabel` ("All
 * types") rather than a blank box or a placeholder that looks like a hint. Chosen values
 * sit in the box as flat grey tags (no outline, 4px corner) — the first `maxChips`
 * named and the rest as `+n`, so the field never grows taller; the menu shows them all.
 *
 * `pageSize` loads a long list lazily: the menu opens with that many options and adds the
 * next batch as you scroll near its end. Chosen options always render, loaded or not, so a
 * pick is never hidden behind an unloaded page.
 */
export interface MultiSelectProps {
  label?: string;
  options: SelectOption[];
  value: string[];
  onChange: (value: string[]) => void;
  /** What the field reads as with nothing chosen — "All types", "Any application". */
  emptyLabel: string;
  helperText?: React.ReactNode;
  disabled?: boolean;
  size?: 'xs' | 'sm' | 'md';
  id?: string;
  /** Accessible name when there is no visible `label`. */
  ariaLabel?: string;
  /** Chips named in the field before the rest collapse into `+n`. @default 2 */
  maxChips?: number;
  /** Load the menu this many options at a time, the next batch on scroll. Omit to show all. */
  pageSize?: number;
  /**
   * A "Select All" row at the top of the menu, under a line: ticks every option, or clears
   * them all when everything is already ticked. Shows a dash when only some are ticked.
   */
  selectAll?: boolean;
  /**
   * Ticks are held until Apply, in a bar pinned to the menu's foot: Reset on the left clears
   * them, Cancel and Apply on the right discard or commit. For a filter whose every change
   * re-queries a table — the reader settles the whole choice first. Closing the menu any other
   * way cancels.
   */
  staged?: boolean;
  /**
   * Which edge of the field the menu lines up with when it is wider than the field.
   * `right` for a field at the right of a toolbar, so the menu grows inward. @default 'left'
   */
  menuAlign?: 'left' | 'right';
}

/**
 * A value inside a field: a flat grey tag on radius.xs — no outline, no pill. Inside an
 * outlined box a second outline reads as a nested control; the fill alone separates it.
 */
const CHIP =
  // 22px tall with 8px each side; -my-px keeps the field at the control height. The fill
  // sits between border.faint and border.subtle — visible on white, quieter than a hairline.
  'inline-flex min-w-0 max-w-[160px] items-center rounded-xs px-2 py-[3px] -my-px text-caption-medium text-text-primary bg-[color-mix(in_srgb,var(--ds-color-border-subtle)_65%,var(--ds-color-surface-default))]';

export function MultiSelect({
  label,
  options,
  value,
  onChange,
  emptyLabel,
  helperText,
  disabled,
  size = 'sm',
  id,
  ariaLabel,
  maxChips = 2,
  pageSize,
  selectAll = false,
  staged = false,
  menuAlign = 'left',
}: MultiSelectProps) {
  // Staged: the menu edits a draft, opened from the applied value; Apply hands it over.
  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<string[]>(value);
  // The draft only while the menu is open; closed, the field shows what is applied.
  const sel = staged && open ? draft : value;
  const commit = (next: string[]) => (staged ? setDraft(next) : onChange(next));
  const selectable = options.filter((o) => !o.disabled).map((o) => o.value);
  const allTicked = selectable.length > 0 && selectable.every((v) => sel.includes(v));
  const someTicked = !allTicked && selectable.some((v) => sel.includes(v));
  const [loaded, setLoaded] = React.useState(pageSize ?? options.length);
  const shown = pageSize
    ? options.filter((o, i) => i < loaded || sel.includes(o.value))
    : options;
  const more = pageSize ? Math.max(0, options.length - loaded) : 0;
  // Near the end of the scroll, load the next batch.
  const onMenuScroll = (e: React.UIEvent<HTMLElement>) => {
    if (!pageSize || more === 0) return;
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) setLoaded((n) => n + pageSize);
  };
  const reactId = React.useId();
  const fieldId = id ?? reactId;
  const labelId = `${fieldId}-label`;
  const pad = size === 'xs' ? '6px' : size === 'sm' ? '8px' : '10px';

  return (
    <div className="w-full">
      {label && (
        <label id={labelId} htmlFor={fieldId} className="mb-1.5 flex items-center gap-1.5 text-body-sm-strong text-text-primary">
          {label}
        </label>
      )}
      <TextField
        id={fieldId}
        select
        variant="outlined"
        size={size === 'md' ? 'medium' : 'small'}
        disabled={disabled}
        helperText={helperText}
        fullWidth
        value={sel}
        onChange={(e) => {
          const v = e.target.value as unknown as (string | undefined)[] | string;
          const next = (typeof v === 'string' ? v.split(',') : v).filter(
            (x): x is string => typeof x === 'string' && x !== '__more__' && x !== '__footer__',
          );
          // The Select All row toggles everything; it is never a value of its own.
          if (next.includes('__all__')) {
            commit(allTicked ? [] : selectable);
            return;
          }
          commit(next);
        }}
        SelectProps={{
          multiple: true,
          ...(staged
            ? {
                open,
                onOpen: () => {
                  setDraft(value);
                  setOpen(true);
                },
                onClose: () => setOpen(false),
              }
            : null),
          displayEmpty: true,
          labelId: label ? labelId : undefined,
          SelectDisplayProps: ariaLabel ? { 'aria-label': ariaLabel } : undefined,
          renderValue: (selected) => {
            const picked = selected as unknown as string[];
            if (picked.length === 0) return emptyLabel;
            const chosen = options.filter((o) => picked.includes(o.value));
            const rest = chosen.length - maxChips;
            return (
              <span className="flex min-w-0 items-center gap-2">
                {chosen.slice(0, maxChips).map((o) => (
                  <span key={o.value} className={CHIP} title={o.label}>
                    <span className="truncate">{o.label}</span>
                  </span>
                ))}
                {rest > 0 && (
                  <span className="shrink-0 text-caption-medium text-text-secondary" title={chosen.slice(maxChips).map((o) => o.label).join(', ')}>
                    +{rest}
                  </span>
                )}
              </span>
            );
          },
          MenuProps: {
            anchorOrigin: { vertical: 'bottom', horizontal: menuAlign },
            transformOrigin: { vertical: 'top', horizontal: menuAlign },
            // Each open starts from the first batch again.
            TransitionProps: { onExited: () => pageSize && setLoaded(pageSize) },
            PaperProps: {
              className: 'ds-scroll',
              onScroll: onMenuScroll,
              sx: {
                maxHeight: `calc(8 * ${controlHeight.sm} + ${spacing[2]})`,
                // A pinned row sits flush with its edge: the list's own 8px padding would put it
                // 8px in at rest and let it slide 8px when the menu scrolls.
                '& .MuiMenu-list': {
                  ...(selectAll ? { paddingTop: 0 } : null),
                  ...(staged ? { paddingBottom: 0 } : null),
                },
                '& .MuiMenuItem-root': { fontSize: typography.body.fontSize, gap: '10px' },
                // The checkbox already says it is chosen; the row tint would say it twice.
                '& .MuiMenuItem-root.Mui-selected': { backgroundColor: 'transparent' },
                '& .MuiMenuItem-root.Mui-selected:hover': { backgroundColor: 'var(--ds-color-surface-hover)' },
              },
            },
          },
        }}
        sx={{
          '& .MuiInputBase-root': {
            borderRadius: 'var(--ds-radius-md)',
            fontSize: typography.body.fontSize,
            backgroundColor: 'var(--ds-color-surface-default)',
          },
          '& .MuiSelect-select': { paddingTop: pad, paddingBottom: pad },
          '& .MuiFormHelperText-root': { marginLeft: 0, marginTop: '6px', fontSize: typography.caption.fontSize },
        }}
      >
        {selectAll && (
          // Pinned to the top while the options scroll under it, like the action bar at the foot.
          <MenuItem
            value="__all__"
            divider
            sx={{
              position: 'sticky',
              top: 0,
              zIndex: 1,
              // A header row, so a little taller than an option: about the height of the action bar.
              paddingTop: '10px',
              paddingBottom: '10px',
              backgroundColor: 'var(--ds-color-surface-default)',
              '&:hover, &.Mui-focusVisible': { backgroundColor: 'var(--ds-color-surface-hover)' },
            }}
          >
            <Checkbox checked={allTicked} indeterminate={someTicked} presentational />
            <span className="min-w-0 truncate text-body-sm-medium">Select All</span>
          </MenuItem>
        )}
        {shown.map((o) => (
          <MenuItem key={o.value} value={o.value} disabled={o.disabled}>
            <Checkbox checked={sel.includes(o.value)} presentational />
            {o.icon ? <span className="grid h-5 w-5 shrink-0 place-items-center">{o.icon}</span> : null}
            <span className="min-w-0 truncate">{o.label}</span>
          </MenuItem>
        ))}
        {more > 0 && (
          // Not an option: a quiet, unselectable line that says more load as you scroll.
          <MenuItem disabled value="__more__" sx={{ fontSize: typography.caption.fontSize }}>
            Scroll for {Math.min(more, pageSize ?? more)} more…
          </MenuItem>
        )}
        {staged && (
          // The action bar, pinned to the foot of the scrolling menu. Not an option: its clicks
          // stop here, and its value is filtered out of every change.
          <li
            value="__footer__"
            role="presentation"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className="sticky bottom-0 z-10 mt-1 flex items-center gap-2 border-t border-border bg-surface px-3 py-2"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setDraft([]);
              }}
              disabled={draft.length === 0}
              className="text-body-sm text-text-link hover:underline disabled:cursor-default disabled:text-text-disabled disabled:no-underline"
            >
              Reset
            </button>
            <span className="ml-auto flex items-center gap-2">
              <Button
                variant="secondary"
                size="xs"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                }}
              >
                Cancel
              </Button>
              <Button
                size="xs"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(draft);
                  setOpen(false);
                }}
              >
                Apply
              </Button>
            </span>
          </li>
        )}
      </TextField>
    </div>
  );
}

export default MultiSelect;
