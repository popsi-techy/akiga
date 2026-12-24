'use client';

import * as React from 'react';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import ListSubheader from '@mui/material/ListSubheader';
import { Input } from '../Input/Input';
import { controlHeight, spacing, typography } from '../../tokens/tokens';
import { Checkbox } from '../Checkbox/Checkbox';
import { Button } from '../Button/Button';
import type { SelectOption } from './Select';
import { MenuGroupHeading, GROUPED_ITEM_INSET } from '../Menu/MenuGroupHeading';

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
 *
 * A `searchable` list without groups opens with the chosen options first. The order is
 * set as the menu opens and holds until it closes, so a row never moves under the pointer.
 *
 * A `searchable` menu also has a bar pinned at its foot: how many are chosen, Clear, and Done. Ticks
 * apply at once, so Done only closes the menu, as clicking outside does. A long menu can cover its
 * own field, and without the bar nothing says the ticks took or how to leave. A short menu needs none.
 */
export interface MultiSelectProps {
  label?: string;
  options: SelectOption[];
  value: string[];
  onChange: (value: string[]) => void;
  /** For a filter, where nothing chosen is itself a choice: "All types", "Any application". */
  emptyLabel?: string;
  /** For a form field still to be filled in: "Select requesters", grey as on Select. */
  placeholder?: string;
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
  /**
   * A search box pinned at the top of the menu, as on Select. Filters by label and group; while
   * it holds text, Select All ticks or clears only the matching options.
   */
  searchable?: boolean;
  /** @default 'Search' */
  searchPlaceholder?: string;
}

/**
 * A value inside a field: a flat grey tag on radius.xs — no outline, no pill. Inside an
 * outlined box a second outline reads as a nested control; the fill alone separates it.
 */
/** Height of the pinned Select All row, so group headings pin just under it. */
const SELECT_ALL_ROW = 39;
/** Height of the search row pinned above everything (8 + 32 + 8), as on Select. */
const SEARCH_ROW = 48;
/** Height of the bar pinned at the foot. */
const BAR_ROW = 48;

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
  placeholder,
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
  searchable = false,
  searchPlaceholder = 'Search',
}: MultiSelectProps) {
  /** Counts and closes; `staged` has its own bar, which commits. */
  const doneBar = searchable && !staged;
  // Staged: the menu edits a draft, opened from the applied value; Apply hands it over.
  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<string[]>(value);
  // The draft only while the menu is open; closed, the field shows what is applied.
  const sel = staged && open ? draft : value;
  const commit = (next: string[]) => (staged ? setDraft(next) : onChange(next));
  const [query, setQuery] = React.useState('');
  const q = searchable ? query.trim().toLowerCase() : '';
  const visible = (o: SelectOption) =>
    !q || o.label.toLowerCase().includes(q) || (o.description ?? '').toLowerCase().includes(q) || (o.group ?? '').toLowerCase().includes(q);
  // While searching, Select All works on what the search shows.
  const selectable = options.filter((o) => !o.disabled && visible(o)).map((o) => o.value);
  const grouped = options.some((o) => o.group);
  // What was chosen when the menu opened: listed first, and not re-sorted until it opens again.
  const [pinned, setPinned] = React.useState<string[]>([]);
  const pins = searchable && !grouped ? options.filter((o) => pinned.includes(o.value)) : [];
  const ordered = pins.length ? [...pins, ...options.filter((o) => !pinned.includes(o.value))] : options;
  const allTicked = selectable.length > 0 && selectable.every((v) => sel.includes(v));
  const someTicked = !allTicked && selectable.some((v) => sel.includes(v));
  const [loaded, setLoaded] = React.useState(pageSize ?? options.length);
  const shown = pageSize
    ? ordered.filter((o, i) => i < loaded || sel.includes(o.value))
    : ordered;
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
            commit(allTicked ? sel.filter((v) => !selectable.includes(v)) : [...new Set([...sel, ...selectable])]);
            return;
          }
          commit(next);
        }}
        SelectProps={{
          multiple: true,
          open,
          onOpen: () => {
            setPinned(value);
            setDraft(value);
            setOpen(true);
          },
          onClose: () => setOpen(false),
          displayEmpty: true,
          labelId: label ? labelId : undefined,
          SelectDisplayProps: ariaLabel ? { 'aria-label': ariaLabel } : undefined,
          renderValue: (selected) => {
            const picked = selected as unknown as string[];
            if (picked.length === 0) return emptyLabel ?? <span className="text-text-disabled">{placeholder}</span>;
            const chosen = options.filter((o) => picked.includes(o.value));
            const rest = chosen.length - maxChips;
            return (
              <span className="flex min-w-0 items-center gap-2">
                {chosen.slice(0, maxChips).map((o) => (
                  <span key={o.value} className={`${CHIP} ${disabled ? '' : 'gap-1 !pr-1'}`} title={o.label}>
                    <span className="truncate">{o.label}</span>
                    {/* Removes this one choice without opening the menu. */}
                    {!disabled && (
                      <button
                        type="button"
                        aria-label={`Remove ${o.label}`}
                        // The field opens its menu on mouse down, so the press stops here.
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onChange(value.filter((v) => v !== o.value));
                        }}
                        onKeyDown={(e) => e.stopPropagation()}
                        className="grid h-4 w-4 shrink-0 place-items-center rounded-xs text-icon transition-colors hover:bg-[var(--ds-color-border-subtle)] hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                      >
                        <CloseOutlined sx={{ fontSize: 12 }} />
                      </button>
                    )}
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
            TransitionProps: {
              onExited: () => {
                if (pageSize) setLoaded(pageSize);
                setQuery('');
              },
            },
            // The search box takes focus, not the first option.
            autoFocus: !searchable,
            PaperProps: {
              className: 'ds-scroll',
              onScroll: onMenuScroll,
              sx: {
                maxHeight: `calc(8 * ${controlHeight.sm} + ${spacing[2]}${searchable ? ` + ${SEARCH_ROW}px` : ''})`,
                // Arrowing down never leaves the focused option behind the bar.
                ...(staged || doneBar ? { scrollPaddingBottom: BAR_ROW } : null),
                // A pinned row sits flush with its edge: the list's own 8px padding would put it
                // 8px in at rest and let it slide 8px when the menu scrolls.
                '& .MuiMenu-list': {
                  ...(selectAll || searchable ? { paddingTop: 0 } : null),
                  ...(staged || doneBar ? { paddingBottom: 0 } : null),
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
        {searchable ? (
          // Pinned above everything; keys stay in the box so typing does not jump the list.
          <ListSubheader key="__search" className="!bg-surface" sx={{ px: spacing[2], py: spacing[2], lineHeight: 'normal', zIndex: 2 }}>
            <Input
              autoFocus
              size="xs"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              startAdornment={<SearchOutlined sx={{ fontSize: 16 }} className="text-icon-subtle" />}
              onKeyDown={(e) => {
                if (e.key === 'Escape') return;
                e.stopPropagation();
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  const list = (e.currentTarget as HTMLElement).closest('ul');
                  list?.querySelector<HTMLElement>('li[role="option"][tabindex]:not([aria-disabled="true"]):not([hidden])')?.focus();
                }
              }}
            />
          </ListSubheader>
        ) : null}
        {searchable && q && !options.some(visible) ? (
          <ListSubheader key="__empty" className="!bg-surface !text-body-sm !text-text-tertiary" sx={{ px: spacing[3], py: spacing[2], lineHeight: 'normal', position: 'static' }}>
            No matches for “{query.trim()}”
          </ListSubheader>
        ) : null}
        {selectAll && !(q && selectable.length === 0) && (
          // Pinned to the top while the options scroll under it, like the action bar at the foot.
          <MenuItem
            value="__all__"
            divider
            sx={{
              position: 'sticky',
              top: searchable ? SEARCH_ROW : 0,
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
        {/* Flat children (MUI Select needs them flat): a heading wherever the group changes,
            pinned under the Select All row when there is one. */}
        {shown.flatMap((o, i) => [
          // Filtered-out options stay in the list, hidden: MUI needs every chosen value there.
          visible(o) && o.group && o.group !== shown.slice(0, i).filter(visible).at(-1)?.group ? (
            <MenuGroupHeading
              key={`group:${o.group}`}
              first={i === 0 && !selectAll && !searchable}
              top={(searchable ? SEARCH_ROW : 0) + (selectAll ? SELECT_ALL_ROW : 0)}
            >
              {o.group}
            </MenuGroupHeading>
          ) : null,
          <MenuItem
            key={o.value}
            value={o.value}
            disabled={o.disabled}
            hidden={!visible(o)}
            sx={{ ...(grouped ? { paddingLeft: GROUPED_ITEM_INSET } : null), ...(visible(o) ? null : { display: 'none' }) }}
          >
            <Checkbox checked={sel.includes(o.value)} presentational />
            {o.description ? (
              // Rich row, as in Select: the visual, then the label with its second line under it.
              <span className="flex min-w-0 flex-1 items-center gap-2.5 py-0.5">
                {o.icon ? <span className="flex shrink-0">{o.icon}</span> : null}
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-body-sm-medium text-text-primary">{o.label}</span>
                    {o.labelAdornment ? (
                      // A hover card's own clicks bubble here through React, so they stop before the row.
                      <span className="inline-flex shrink-0" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                        {o.labelAdornment}
                      </span>
                    ) : null}
                  </span>
                  <span className="block truncate text-caption text-text-secondary">{o.description}</span>
                </span>
              </span>
            ) : (
              <>
                {o.icon ? <span className="grid h-5 w-5 shrink-0 place-items-center">{o.icon}</span> : null}
                <span className="min-w-0 truncate">{o.label}</span>
              </>
            )}
          </MenuItem>,
        ])}
        {more > 0 && (
          // Not an option: a quiet, unselectable line that says more load as you scroll.
          <MenuItem disabled value="__more__" sx={{ fontSize: typography.caption.fontSize }}>
            Scroll for {Math.min(more, pageSize ?? more)} more…
          </MenuItem>
        )}
        {doneBar && (
          // Not an option, like the staged bar below.
          <li
            value="__footer__"
            role="presentation"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.key !== 'Escape' && e.stopPropagation()}
            className="sticky bottom-0 z-10 mt-1 flex items-center gap-3 border-t border-border bg-surface px-4 py-2"
          >
            <span className="text-body-sm text-text-secondary" aria-live="polite">
              {value.length} selected
            </span>
            {value.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange([]);
                }}
                className="rounded-sm text-body-sm text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
              >
                Clear
              </button>
            )}
            <span className="ml-auto">
              <Button
                variant="secondary"
                size="xs"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                }}
              >
                Done
              </Button>
            </span>
          </li>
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
