'use client';

import * as React from 'react';
import Popover from '@mui/material/Popover';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { Button } from '../Button/Button';
import { Checkbox } from '../Checkbox/Checkbox';
import { IdentityCell } from '../IdentityCell/IdentityCell';
import type { FilterGroup, FilterOption, FilterSelection } from '../FilterDrawer/FilterDrawer';

/**
 * FacetFilterBar — the filters themselves, out on the toolbar.
 *
 * One button per facet (User, SoD Policy, Reviewer), in the FilterButton look: a secondary
 * button with a chevron. Set, it shows the same brand count pill FilterButton uses — "User 2"
 * — and nothing else changes, exactly as FilterButton does.
 * Clicking it opens its options under it.
 *
 * Staged, like FilterDrawer and FilterPopover: ticks change nothing until Apply, Cancel (or a
 * click outside) discards them, and Clear empties the staged picks. One filter contract across
 * the product, so a reader never has to learn which filter applies as it goes. Use it when the
 * facets fit on one line (about two to five); beyond that, FilterDrawer.
 *
 * Options reuse {@link FilterOption}, so a person shows as in the table (avatar, name, email)
 * and an application as its logo. An option's `count` is the rows it would leave, shown on the
 * right so a dead end is visible before it is picked.
 *
 * `more` sits right after the facets: a FilterButton labelled "More Filters" that opens a
 * FilterDrawer with the categories that do not earn a place on the bar.
 *
 * `children` go after the facets, a little apart: QuickFilter chips for one-click states such as Unassigned.
 * A Clear All closes the row once anything is set.
 *
 * Why MUI was insufficient: Popover is the shell only; the pills, the option list and the
 * selection summary are this component's.
 */
export interface FacetFilterBarProps {
  facets: FilterGroup[];
  /** Applied selection, keyed by facet id. A facet's picks are staged until its Apply. */
  value: FilterSelection;
  onChange: (next: FilterSelection) => void;
  /** Right after the facets: a "More Filters" FilterButton that opens a FilterDrawer. */
  more?: React.ReactNode;
  /** Extra controls after the facets, such as QuickFilter chips. */
  children?: React.ReactNode;
  /** Whether a QuickFilter or similar in `children` is set, so Clear All shows for it too. */
  extraActive?: boolean;
  /** Clears what `children` hold; called by Clear All alongside clearing the facets. */
  onClearExtra?: () => void;
  ariaLabel?: string;
}

/** Options at or above this many get a search box in their popover. */
const SEARCH_FROM = 7;

export function FacetFilterBar({
  facets,
  value,
  onChange,
  more,
  children,
  extraActive = false,
  onClearExtra,
  ariaLabel = 'Filters',
}: FacetFilterBarProps) {
  const [open, setOpen] = React.useState<{ id: string; anchor: HTMLElement } | null>(null);
  const active = facets.find((f) => f.id === open?.id);
  const anyActive = facets.some((f) => (value[f.id] ?? []).length > 0) || extraActive;

  const set = (id: string, ids: string[]) => onChange({ ...value, [id]: ids });

  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-wrap items-center gap-2">
      {facets.map((f) => (
        <FacetPill
          key={f.id}
          facet={f}
          selected={value[f.id] ?? []}
          expanded={open?.id === f.id}
          onOpen={(anchor) => setOpen({ id: f.id, anchor })}
        />
      ))}

      {more}

      {/* No divider: the quick filters' pill shape already sets them apart from the
          dropdowns; a slightly wider gap keeps the two groups distinct. */}
      {children ? <span className="ml-1 inline-flex">{children}</span> : null}

      {anyActive ? (
        <button
          type="button"
          onClick={() => {
            onChange({});
            onClearExtra?.();
          }}
          className="ml-1 rounded-md px-1.5 py-1 text-caption text-text-link transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
        >
          Clear All
        </button>
      ) : null}

      <Popover
        open={Boolean(open && active)}
        anchorEl={open?.anchor}
        onClose={() => setOpen(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              marginTop: '6px',
              width: 320,
              maxWidth: 'calc(100vw - 32px)',
              borderRadius: 'var(--ds-radius-lg)',
              border: '1px solid var(--ds-color-border-default)',
              boxShadow: 'var(--ds-elevation-md)',
              outline: 'none',
              overflow: 'hidden',
            },
          },
        }}
      >
        {active ? (
          // Mounted per open (the Popover unmounts when closed), so each open stages afresh.
          <FacetOptions
            facet={active}
            applied={value[active.id] ?? []}
            onApply={(ids) => {
              set(active.id, ids);
              setOpen(null);
            }}
            onCancel={() => setOpen(null)}
          />
        ) : null}
      </Popover>
    </div>
  );
}

function FacetPill({
  facet,
  selected,
  expanded,
  onOpen,
}: {
  facet: FilterGroup;
  selected: string[];
  expanded: boolean;
  onOpen: (anchor: HTMLElement) => void;
}) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const n = selected.length;
  // The FilterButton look, one per facet: a secondary button with its count as the same
  // brand pill. No brand outline — FilterButton marks an applied filter by the pill alone.
  return (
    <span ref={ref} className="inline-flex">
      <Button
        variant="secondary"
        size="sm"
        aria-haspopup="dialog"
        aria-expanded={expanded}
        aria-label={n > 0 ? `${facet.label}, ${n} selected` : facet.label}
        onClick={() => ref.current && onOpen(ref.current)}
        endIcon={
          <KeyboardArrowDownRounded
            sx={{ fontSize: 18, transition: 'transform 150ms', transform: expanded ? 'rotate(180deg)' : 'none' }}
          />
        }
      >
        <span className="inline-flex items-center gap-2">
          {facet.label}
          {n > 0 && (
            <span className="inline-flex min-w-[18px] items-center justify-center rounded-pill bg-brand px-1.5 py-0.5 text-caption-strong leading-none text-brand-on tabular-nums">
              {n}
            </span>
          )}
        </span>
      </Button>
    </span>
  );
}

function FacetOptions({
  facet,
  applied,
  onApply,
  onCancel,
}: {
  facet: FilterGroup;
  applied: string[];
  onApply: (ids: string[]) => void;
  onCancel: () => void;
}) {
  const [selected, onChange] = React.useState<string[]>(applied);
  const [query, setQuery] = React.useState('');
  const searchable = facet.options.length >= SEARCH_FROM;
  const q = query.trim().toLowerCase();
  const shown = facet.options.filter(
    (o) => o.label.toLowerCase().includes(q) || (o.description ?? '').toLowerCase().includes(q),
  );
  const toggle = (id: string, on: boolean) =>
    onChange(on ? [...selected, id] : selected.filter((s) => s !== id));

  return (
    <div className="flex flex-col">
      {/* A divider wherever the fixed header and footer meet the scrolling list (as the
          Modal header and drawer footers do), so a half-scrolled row never floats. */}
      <div
        className={[
          'flex items-baseline justify-between gap-2 px-4 pb-2 pt-3',
          searchable ? '' : 'border-b border-border',
        ].join(' ')}
      >
        <span className="text-caption-strong uppercase tracking-wide text-text-tertiary">Filter by {facet.label}</span>
        {/* Clear beside the title it clears, as Reset sits beside a category in FilterDrawer. */}
        <button
          type="button"
          onClick={() => onChange([])}
          disabled={selected.length === 0}
          className="-mr-1.5 rounded-md px-1.5 py-0.5 text-caption text-text-link transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle disabled:cursor-not-allowed disabled:text-text-disabled disabled:no-underline"
        >
          Clear
        </button>
      </div>

      {searchable ? (
        <div className="border-b border-border px-3 pb-2.5">
          <label className="flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-2.5 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand-subtle">
            <SearchOutlined sx={{ fontSize: 16 }} className="text-icon" aria-hidden />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={facet.searchPlaceholder ?? `Search ${facet.label.toLowerCase()}`}
              aria-label={`Search ${facet.label}`}
              className="min-w-0 flex-1 bg-transparent text-body-sm text-text-primary outline-none placeholder:text-text-tertiary"
            />
          </label>
        </div>
      ) : null}

      {/* 2px between options: compact like a menu, but two adjacent ticked rows still read
          as two selections instead of one merged tint. */}
      <ul role="listbox" aria-multiselectable aria-label={facet.label} className="ds-scroll max-h-60 space-y-0.5 overflow-y-auto px-1.5 py-1.5">
        {shown.length === 0 ? (
          <li className="px-3 py-6 text-center text-body-sm text-text-tertiary">Nothing matches that search.</li>
        ) : (
          shown.map((o) => {
            const on = selected.includes(o.id);
            return (
              <li key={o.id} role="option" aria-selected={on}>
                <button
                  type="button"
                  onClick={() => toggle(o.id, !on)}
                  className={[
                    'flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
                    on ? 'bg-surface-selected hover:bg-surface-selected-hover' : 'hover:bg-surface-hover',
                  ].join(' ')}
                >
                  <Checkbox checked={on} presentational />
                  <OptionLabel option={o} />
                  {o.count != null ? (
                    <span className="ml-auto shrink-0 pl-2 text-caption tabular-nums text-text-tertiary">{o.count}</span>
                  ) : null}
                </button>
              </li>
            );
          })
        )}
      </ul>

      <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2.5">
        <span className="px-1.5 text-caption tabular-nums text-text-secondary">{selected.length} selected</span>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button size="sm" onClick={() => onApply(selected)}>
            Apply Filter
          </Button>
        </div>
      </div>
    </div>
  );
}

function OptionLabel({ option }: { option: FilterOption }) {
  if (option.avatar) {
    return (
      <span className="min-w-0 flex-1">
        <IdentityCell name={option.label} email={option.description} kind={option.avatar} />
      </span>
    );
  }
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2.5">
      {/* At least 20px for a logo; grows to fit a 28px mark so it lines up with avatar rows. */}
      {option.icon ? <span className="grid min-h-5 min-w-5 shrink-0 place-items-center">{option.icon}</span> : null}
      <span className="truncate text-body-sm text-text-primary">{option.label}</span>
    </span>
  );
}

export default FacetFilterBar;
