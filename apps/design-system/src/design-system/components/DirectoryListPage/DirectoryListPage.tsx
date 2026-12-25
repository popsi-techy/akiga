'use client';

import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import CircularProgress from '@mui/material/CircularProgress';
import { DataTable, type Column } from '../DataTable/DataTable';
import { FilterDrawer, type FilterGroup, type FilterSelection } from '../FilterDrawer/FilterDrawer';
import { FilterButton } from '../FilterButton/FilterButton';
import { Input } from '../Input/Input';
import { Button } from '../Button/Button';
import { Tooltip } from '../Tooltip/Tooltip';
import { useToast } from '../Toast/ToastProvider';

export interface DirectoryListPageProps<Row extends { id: string }> {
  title: string;
  description: string;
  /**
   * Hide the page h1 and description (kept for screen readers). Use it when the breadcrumb
   * already names the screen, or when stat cards in `summary` open the page.
   */
  hideTitle?: boolean;
  /** Hide the Filter button. Search still narrows the list. */
  hideFilter?: boolean;
  searchPlaceholder: string;
  columns: Column<Row>[];
  rows: Row[];
  /**
   * Forwarded to `DataTable`. Pass `'fixed'` once every column declares a width —
   * it stops the horizontal overflow auto layout causes and keeps rows one height.
   *
   * @default 'auto' — deliberately *not* DataTable's own default.
   *
   * This wrapper forwards the prop, so when DataTable's default became `'fixed'`, every
   * list page that had never thought about it inherited the change through here. On the
   * applications list that meant the actions column taking the same share as Last Synced
   * and squeezing both: 5px of overflow and a truncated timestamp. Holding `'auto'` here
   * keeps a wrapper from making that decision on a page's behalf; each list opts in when
   * its columns carry widths.
   */
  layout?: 'auto' | 'fixed';
  matches: (row: Row, query: string) => boolean;
  onOpen: (id: string) => void;
  /**
   * What the list says when it has no rows at all. When a search or filter hides every row, the
   * page says "No Matches" by itself and offers to clear them, so never write that case here.
   */
  emptyTitle: string;
  emptyMessage: string;
  /** Rows are on their way: skeleton rows, with the title and toolbar already in place. */
  loading?: boolean;
  /** Loading failed: say what failed and that nothing was changed. Replaces the table's rows. */
  error?: string;
  /** Tries again after `error`. */
  onRetry?: () => void;
  /**
   * A control inside the empty state — the way *into* a list nobody has filled yet.
   *
   * Distinct from `actions`, which lives in the toolbar and is there whether the list has
   * rows or not. On a first run the toolbar button is a long way from where the reader is
   * looking, which is the middle of an empty table telling them there is nothing here;
   * this puts the answer where the question was asked. Pass both — the same action in
   * both places is not a duplicate when one of them is only visible while the list is
   * empty.
   */
  emptyAction?: React.ReactNode;
  /** Show a bordered download button in the toolbar (demo: simulates an export). */
  downloadable?: boolean;
  /** Open the page's own export flow (e.g. the Export popup) instead of the demo download. */
  onExport?: () => void;
  /** Primary action for the module, right-aligned in the toolbar beside Download. */
  actions?: React.ReactNode;
  /**
   * An action for the whole page, right-aligned on the title's row, above `summary`. Use it when
   * `summary` holds tabs that split the list, and the action is not about one tab: "Create New
   * Request" over For Me and For Others, where the toolbar would tie it to the open tab.
   */
  headerActions?: React.ReactNode;
  /** Optional strip under the title — stat tiles, a callout. Rendered above the toolbar. */
  summary?: React.ReactNode;
  /** Filter categories. Omit and the Filter button stays a no-op toast. */
  filterGroups?: FilterGroup[];
  /** True when a row survives the applied selection. Required with `filterGroups`. */
  filterMatches?: (row: Row, selection: FilterSelection) => boolean;
  /**
   * The filter the page opens with, for a list reached from somewhere that already narrows it
   * (Imports opened from Technical Roles starts on the technical role imports). The reader can
   * clear it like any filter. Read once, on mount: give the page a `key` to start over.
   */
  defaultFilterSelection?: FilterSelection;
  /**
   * Row checkboxes plus a selection bar — the Access Certification pattern.
   *
   * Parent owns `selectedIds`. The bar is DataTable's own selection strip — Select
   * all / Clear come with it, and `selectionActions` (Approve, Reject) ride in its
   * toolbar. This page never draws a second one. Omit all four and the list stays
   * a plain catalog.
   */
  selectable?: boolean;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  selectionActions?: React.ReactNode | ((selectedVisibleIds: string[]) => React.ReactNode);
  /** Renders in the toolbar after Filter / before Download and actions. */
  toolbarExtra?: React.ReactNode;
  /**
   * Pins the first column while the table scrolls sideways.
   * @default true, unless the last column is Actions (then that is pinned instead)
   */
  stickyFirstColumn?: boolean;
  /**
   * Pins the last column on the right.
   * @default true when the last column's id is `actions` — the row's ⋮ stays reachable
   */
  stickyLastColumn?: boolean;
  /** Drag column headers to reorder; see DataTable. */
  onReorderColumns?: (columnIds: string[]) => void;
}

/**
 * Shared list-page frame: header + search toolbar + fill-height DataTable with
 * row-click navigation. Catalog lists (Directory, Emergency Access, certifications,
 * SoD policies, System Settings catalogs) assemble from this so the chrome cannot
 * drift.
 *
 * Why MUI was insufficient: this is a page template composed of Input, Button,
 * DataTable and FilterDrawer — not a DataGrid wrapper.
 */
export function DirectoryListPage<Row extends { id: string }>({
  title,
  description,
  searchPlaceholder,
  columns,
  rows,
  matches,
  onOpen,
  emptyTitle,
  emptyMessage,
  emptyAction,
  loading = false,
  error,
  onRetry,
  downloadable = false,
  onExport,
  actions,
  headerActions,
  summary,
  layout = 'auto',
  hideTitle,
  hideFilter,
  filterGroups,
  filterMatches,
  defaultFilterSelection,
  selectable = false,
  selectedIds = [],
  onSelectionChange,
  selectionActions,
  toolbarExtra,
  stickyFirstColumn,
  stickyLastColumn,
  onReorderColumns,
}: DirectoryListPageProps<Row>) {
  const endsWithActions = columns[columns.length - 1]?.id === 'actions';
  const pinLast = stickyLastColumn ?? endsWithActions;
  const pinFirst = stickyFirstColumn ?? !pinLast;
  const toast = useToast();
  const [search, setSearch] = React.useState('');
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [selection, setSelection] = React.useState<FilterSelection>(defaultFilterSelection ?? {});
  const q = search.trim().toLowerCase();

  // Search then filter, both applied to the same list. `activeFilters` also
  // drives the button's count badge, so a filtered list is never silently
  // filtered — you can always see that something is narrowing it.
  const activeFilters = Object.values(selection).reduce((n, ids) => n + ids.length, 0);
  const searched = q ? rows.filter((r) => matches(r, q)) : rows;
  const filtered =
    activeFilters > 0 && filterMatches ? searched.filter((r) => filterMatches(r, selection)) : searched;

  // Demo download: click → spinner + "Download in progress", auto-clears after ~2s.
  // No file is produced yet; this is the button interaction only.
  const [downloading, setDownloading] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout>>();
  React.useEffect(() => () => clearTimeout(timer.current), []);
  const startDownload = () => {
    if (downloading) return;
    setDownloading(true);
    timer.current = setTimeout(() => setDownloading(false), 2000);
  };

  const visibleIds = filtered.map((r) => r.id);
  const visibleSet = new Set(visibleIds);
  const selectedVisible = selectedIds.filter((id) => visibleSet.has(id));
  const barActions =
    typeof selectionActions === 'function' ? selectionActions(selectedVisible) : selectionActions;

  // Three reasons for an empty table, each with its own way forward: it failed, the search or
  // filter hid everything, or there is nothing yet.
  const noMatches = rows.length > 0 && filtered.length === 0;
  const clearAll = () => {
    setSearch('');
    setSelection({});
  };
  const empty = error
    ? {
        title: `${title} Did Not Load`,
        message: error,
        action: onRetry ? (
          <Button variant="secondary" onClick={onRetry}>
            Try Again
          </Button>
        ) : null,
      }
    : noMatches
      ? {
          title: 'No Matches',
          message: 'Nothing here fits the current search or filters.',
          action: (
            <Button variant="secondary" onClick={clearAll}>
              {activeFilters === 0 ? 'Clear Search' : q ? 'Clear Search and Filters' : 'Clear Filters'}
            </Button>
          ),
        }
      : { title: emptyTitle, message: emptyMessage, action: emptyAction };

  const table = (
    <DataTable<Row>
      columns={columns}
      rows={error ? [] : filtered}
      loading={loading && !error}
      onRowClick={(r) => onOpen(r.id)}
      layout={layout}
      fillHeight
      selectable={selectable}
      selectedIds={selectable ? selectedIds : undefined}
      onSelectionChange={onSelectionChange}
      selectionToolbar={selectedVisible.length > 0 ? barActions : undefined}
      highlightSelectedRows={selectable}
      emptyTitle={empty.title}
      emptyMessage={empty.message}
      emptyAction={empty.action}
      stickyFirstColumn={pinFirst}
      stickyLastColumn={pinLast}
      onReorderColumns={onReorderColumns}
    />
  );

  return (
    <div className="flex h-full flex-col">
      {hideTitle ? (
        <h1 className="sr-only">{title}</h1>
      ) : (
        <div className="mb-5 flex shrink-0 items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-h2 text-text-primary">{title}</h1>
            <p className="mt-1 text-body text-text-secondary">{description}</p>
          </div>
          {headerActions ? <div className="flex shrink-0 items-center gap-2">{headerActions}</div> : null}
        </div>
      )}
      {summary && <div className="mb-5 shrink-0">{summary}</div>}
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
        <div className="w-full max-w-sm">
          <Input
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        {hideFilter ? null : (
          <FilterButton
            count={activeFilters}
            onClick={() => (filterGroups ? setFilterOpen(true) : toast.info('Filters coming soon.'))}
          />
        )}
        {toolbarExtra}
        {(downloadable || actions) && (
          <div className="ml-auto flex items-center gap-3">
            {downloadable &&
              (downloading ? (
                <Button
                  variant="secondary"
                  onClick={startDownload}
                  startIcon={<CircularProgress size={16} color="inherit" thickness={5} />}
                >
                  Download in Progress
                </Button>
              ) : (
                <Tooltip title="Export to Email">
                  <Button variant="secondary" iconOnly aria-label="Export to Email" onClick={onExport ?? startDownload}>
                    <FileDownloadOutlined sx={{ fontSize: 18 }} />
                  </Button>
                </Tooltip>
              ))}
            {actions}
          </div>
        )}
      </div>
      <div className="min-h-0 flex-1">
        {table}
      </div>

      {!hideFilter && filterGroups && (
        <FilterDrawer
          open={filterOpen}
          onClose={() => setFilterOpen(false)}
          groups={filterGroups}
          value={selection}
          onApply={setSelection}
          subtitle="Narrow the list by the criteria below."
          renderStatus={(staged) => {
            const n = Object.values(staged).reduce((a, ids) => a + ids.length, 0);
            if (n === 0) return `${searched.length} available`;
            const kept = filterMatches ? searched.filter((r) => filterMatches(r, staged)).length : searched.length;
            return `${kept} of ${searched.length} match`;
          }}
        />
      )}
    </div>
  );
}
