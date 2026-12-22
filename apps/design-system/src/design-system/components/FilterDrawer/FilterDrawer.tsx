'use client';

import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import { Drawer } from '../Drawer/Drawer';
import { Button } from '../Button/Button';
import { Input } from '../Input/Input';
import { NavList } from '../NavList/NavList';
import { DataTable, type Column } from '../DataTable/DataTable';
import { IdentityCell } from '../IdentityCell/IdentityCell';
import type { AvatarKind } from '../Avatar/Avatar';

/**
 * FilterDrawer — the product's one filtering surface.
 *
 * Two panes: the categories you can filter by on the left, the options for the
 * selected category on the right. A drawer rather than a modal, matching every
 * other "pick from a catalog" surface in the product (Add Owners, Add Technical
 * Roles, Assign Reviewer) — filtering is browsing a list to make a selection,
 * which is the drawer's job, not the modal's.
 *
 * **Staged, not live.** Ticking a box changes nothing until Apply. A list that
 * re-queried on every tick would reorder itself under the cursor mid-decision,
 * and Cancel would have nothing to undo. The footer count is the only live
 * feedback.
 *
 * The two panes are {@link FilterPanel}, shared with `FilterPopover` — the same
 * filter, compact, anchored under its button. One rail, one selection look, one
 * vocabulary, whichever shell it opens in.
 *
 * Only one option kind today — a searchable, paginated checkbox list. Ranges and
 * date pickers are the obvious next kinds; `FilterGroup` is shaped so they can be
 * added as a discriminated union without moving the ones that already work.
 */

export interface FilterOption {
  id: string;
  label: string;
  /** Optional leading visual — an app logo, a status dot. */
  icon?: React.ReactNode;
  /**
   * Show the option the way the table shows it: a letter avatar (person round, entity
   * square) before the label, through IdentityCell. Takes the place of `icon`.
   */
  avatar?: AvatarKind;
  /** Second line under the label, such as a person's email. Shown with `avatar`. */
  description?: string;
  /** A second fact shown in its own column when the group sets `detailHeader`, such as an app type. */
  detail?: string;
  /** Rows this option would leave. Shown by FacetFilterBar; FilterDrawer ignores it. */
  count?: number;
}

export interface FilterGroup {
  id: string;
  /** Rail label, and the heading above its options. */
  label: string;
  options: FilterOption[];
  /** Column header over the option list. @default the group label */
  optionHeader?: string;
  /** Header of a second column showing each option's `detail`. No header, no column. */
  detailHeader?: string;
  /** Placeholder for this group's search. @default `Search` */
  searchPlaceholder?: string;
}

/** Selected option ids, keyed by group id. Absent key = nothing selected. */
export type FilterSelection = Record<string, string[]>;

export const countFilterSelection = (s: FilterSelection) => Object.values(s).reduce((n, ids) => n + ids.length, 0);

export interface FilterPanelProps {
  groups: FilterGroup[];
  /** The staged selection — the shell owns it, and applies it. */
  staged: FilterSelection;
  onStage: (next: FilterSelection) => void;
  /**
   * `drawer` — the full panes of FilterDrawer. `compact` — the same panes with a narrower
   * rail, tighter gutters and an unpaginated, scrolling list, for FilterPopover.
   */
  density?: 'drawer' | 'compact';
  /** Focus the search when the panel mounts — the popover opens straight into typing. */
  autoFocusSearch?: boolean;
}

/** The categories rail and the active category's options — the body of every filter shell. */
export function FilterPanel({ groups, staged, onStage, density = 'drawer', autoFocusSearch = false }: FilterPanelProps) {
  const compact = density === 'compact';
  const [activeId, setActiveId] = React.useState(groups[0]?.id ?? '');
  const [query, setQuery] = React.useState('');

  const active = groups.find((g) => g.id === activeId) ?? groups[0];
  const selected = staged[active?.id ?? ''] ?? [];

  const q = query.trim().toLowerCase();
  const rows = (active?.options ?? []).filter((o) => o.label.toLowerCase().includes(q));

  const columns: Column<FilterOption>[] = [
    {
      id: 'label',
      header: active?.optionHeader ?? active?.label ?? '',
      sortable: !compact,
      value: (o) => o.label,
      render: (o) =>
        o.avatar ? (
          <IdentityCell name={o.label} email={o.description} kind={o.avatar} />
        ) : (
        <span className="flex min-w-0 items-center gap-2.5">
          {o.icon && <span className="grid h-5 w-5 shrink-0 place-items-center">{o.icon}</span>}
          <span className="truncate text-body-sm text-text-primary">{o.label}</span>
        </span>
        ),
    },
    ...(active?.detailHeader
      ? [
          {
            id: 'detail',
            header: active.detailHeader,
            sortable: !compact,
            value: (o: FilterOption) => o.detail ?? '',
            render: (o: FilterOption) => (
              <span className="truncate text-body-sm text-text-secondary">{o.detail ?? '—'}</span>
            ),
          },
        ]
      : []),
  ];

  const total = countFilterSelection(staged);
  const textAction =
    'text-caption text-text-link transition-colors hover:underline disabled:cursor-not-allowed disabled:text-text-disabled disabled:no-underline';

  return (
    <div className={`grid h-full ${compact ? 'grid-cols-[176px_minmax(0,1fr)]' : 'grid-cols-[240px_minmax(0,1fr)]'}`}>
      {/* Left: the categories. A count rides on each so you can see where your
          filters are without opening every one. */}
      <div className={`flex min-h-0 flex-col border-r border-border ${compact ? 'py-4 pl-4 pr-3' : 'py-5 pl-6 pr-4'}`}>
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <span className="text-caption-strong uppercase tracking-wide text-text-tertiary">Filter By</span>
          <button type="button" onClick={() => onStage({})} disabled={total === 0} className={textAction}>
            Reset All
          </button>
        </div>
        <div className="ds-scroll min-h-0 flex-1 overflow-y-auto">
          <NavList
            ariaLabel="Filter by"
            value={active?.id ?? ''}
            onChange={(id) => {
              setActiveId(id);
              setQuery('');
            }}
            items={groups.map((g) => ({
              id: g.id,
              label: g.label,
              count: (staged[g.id] ?? []).length || undefined,
            }))}
          />
        </div>
      </div>

      {/* Right: the selected category's options. */}
      <div className={`flex min-h-0 flex-col ${compact ? 'py-4 pl-3 pr-4' : 'py-5 pl-4 pr-6'}`}>
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <span className="text-body-sm-strong text-text-primary">{active?.label}</span>
          <button
            type="button"
            onClick={() => active && onStage({ ...staged, [active.id]: [] })}
            disabled={selected.length === 0}
            className={textAction}
          >
            Reset
          </button>
        </div>

        <div className="mb-3 shrink-0">
          <Input
            autoFocus={autoFocusSearch}
            placeholder={active?.searchPlaceholder ?? 'Search by name'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>

        <div className="min-h-0 flex-1">
          <DataTable<FilterOption>
            layout="auto"
            columns={columns}
            rows={rows}
            selectable
            selectedIds={selected}
            onSelectionChange={(ids) => active && onStage({ ...staged, [active.id]: ids })}
            fillHeight
            // A popover scrolls its short list; pages belong to the drawer's long ones.
            paginated={!compact}
            defaultRowsPerPage={10}
            emptyTitle="No Options"
            emptyMessage="Nothing matches that search."
          />
        </div>
      </div>
    </div>
  );
}

export interface FilterDrawerProps {
  open: boolean;
  onClose: () => void;
  groups: FilterGroup[];
  /** Applied selection. The drawer stages its own copy until Apply. */
  value: FilterSelection;
  onApply: (next: FilterSelection) => void;
  title?: string;
  subtitle?: string;
  /**
   * Footer-left status, e.g. `12 available`. Receives the staged selection so it
   * can report what the filter would leave.
   */
  renderStatus?: (staged: FilterSelection) => React.ReactNode;
  width?: number;
}

export function FilterDrawer({
  open,
  onClose,
  groups,
  value,
  onApply,
  title = 'Filter',
  subtitle = 'Narrow the list by the criteria below.',
  renderStatus,
  width = 820,
}: FilterDrawerProps) {
  const [staged, setStaged] = React.useState<FilterSelection>(value);
  // Remount the panel on each open so it starts on the first category with an empty search.
  const [session, setSession] = React.useState(0);

  // Re-stage from the applied value each time it opens: a cancelled edit must
  // not survive into the next open.
  React.useEffect(() => {
    if (open) {
      setStaged(value);
      setSession((n) => n + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const total = countFilterSelection(staged);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      icon={<TuneOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
      width={width}
      disablePadding
      footer={
        <>
          {/* mr-auto pins the status to the left of a footer that is otherwise
              right-aligned, without the Drawer needing a second slot. */}
          <span className="mr-auto text-body-sm text-text-secondary">
            {renderStatus ? renderStatus(staged) : `${total} filter${total === 1 ? '' : 's'} selected`}
          </span>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              onApply(staged);
              onClose();
            }}
          >
            Apply Filter
          </Button>
        </>
      }
    >
      <FilterPanel key={session} groups={groups} staged={staged} onStage={setStaged} />
    </Drawer>
  );
}

export default FilterDrawer;
