'use client';

import * as React from 'react';
import { DismissButton } from '../DismissButton/DismissButton';
import { typography } from '../../tokens/tokens';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TableSortLabel from '@mui/material/TableSortLabel';
import DragIndicator from '@mui/icons-material/DragIndicator';
import { Checkbox } from '../Checkbox/Checkbox';
import { Radio } from '../Radio/Radio';
import { Tooltip } from '../Tooltip/Tooltip';
import Skeleton from '@mui/material/Skeleton';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import IconButton from '@mui/material/IconButton';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import CloseOutlined from '@mui/icons-material/CloseOutlined';

/**
 * DataTable — the product's workhorse list, extended from MUI Table.
 * Handles sorting, row selection, pagination, loading (skeleton) and empty
 * states out of the box — the full state matrix every list must ship.
 * Cell rendering is delegated via `column.render`, so status chips, risk
 * badges, avatars, and row actions compose in without the table knowing about them.
 */
export interface Column<Row> {
  id: string;
  /** Header text. With `headerAction` it is kept for screen readers only. */
  header: string;
  /**
   * A control in place of the header text — the columns menu over an actions column.
   * Not combined with `sortable`.
   */
  headerAction?: React.ReactNode;
  sortable?: boolean;
  align?: 'left' | 'right' | 'center';
  /**
   * Column width, applied to the header **and** the body cell.
   *
   * The table lays out `fixed`, so this sets a column's share of the row rather
   * than a minimum it might exceed. Columns without a width split what is left
   * equally — which is why a table of six columns where one carries a name and
   * another carries a status chip should say so: equal columns are never broken,
   * only plain.
   *
   * Leave one column — normally the name — without a width. Percentages resolve
   * exactly, and whatever is left over lands on the columns measured in pixels:
   * the selection checkbox grows into a gutter when the percentages undershoot,
   * and is shrunk until it clips when they overshoot. One flexible column
   * absorbs the difference in either direction.
   */
  width?: string | number;
  /**
   * Let this cell wrap onto more lines instead of truncating.
   *
   * The default is right for a list: every row is one height, and a long value
   * ellipsizes with the full text on hover. It is wrong twice over for richer
   * content — `overflow: hidden` also shaves anything that paints outside its own
   * box, such as a focus ring or an avatar's ring — so a cell holding those opts
   * out. Same trade, and the same name, as `InfoRow`'s `valueWrap`.
   */
  wrap?: boolean;
  /** Custom cell renderer. */
  render?: (row: Row) => React.ReactNode;
  /** Value used for sorting/default display when no render is provided. */
  value?: (row: Row) => string | number;
}

export interface DataTableProps<Row extends { id: string }> {
  /**
   * How columns are sized. @default 'fixed'
   *
   * `'auto'` sizes columns to their content. It reads well until a value is long,
   * and then it fails two ways at once: a cell's minimum width is its longest word,
   * so one long string widens the table past its container and the trailing columns
   * scroll off — and truncation is impossible, because adding `nowrap` under auto
   * layout makes the minimum the *whole string* and the overflow larger. Measured on
   * the reports list: 82px of overflow before, 302px with nowrap alone.
   *
   * `'fixed'` ends both. Columns take the `width` they declare and share what is
   * left equally, cells truncate to one line with the full text on hover, and every
   * row is the same height (that same list went 75px → 55px rows, 0 overflow).
   *
   * The cost is that it stops guessing: a table that does not say which column
   * carries the name gives it the same share as its status column. That was the
   * reason `'auto'` was the default — and it meant the component shipped the
   * behaviour its own documentation told you not to use, which every new table then
   * inherited without deciding anything.
   *
   * So the default is the recommended one now, and the tables that are not ready say
   * `layout="auto"` out loud. That list is the work remaining: `grep 'layout="auto"'`
   * names every table still owed a width per column. Nothing moved when this flipped
   * — the point is what happens to the *next* table, which now has to opt out of the
   * good behaviour rather than into it.
   */
  layout?: 'auto' | 'fixed';
  columns: Column<Row>[];
  rows: Row[];
  selectable?: boolean;
  /**
   * `'single'` swaps the checkboxes for radios, drops the select-all header, and
   * makes a pick replace the selection rather than add to it — so the control
   * itself tells the user how many they may choose, before they try. Selection is
   * still reported as an array (of length 0 or 1) so consumers keep one shape.
   * @default 'multiple'
   */
  selectionMode?: 'single' | 'multiple';
  loading?: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  /** Centered under the empty copy — the one action that fills the table. */
  emptyAction?: React.ReactNode;
  defaultRowsPerPage?: number;
  rowsPerPageOptions?: number[];
  /**
   * Whether the table pages at all.
   *
   * PRODUCT RULE: leave it on. Every table shows its footer (rows per page and the
   * "1–2 of 2" range), however few rows it has, so a table always ends the same way and
   * says how many rows it holds. Turn it off only for a preview that shows a slice of a
   * larger result (the report preview), where a footer would count the slice, not the result.
   * @default true
   */
  paginated?: boolean;
  /**
   * @deprecated Rows are not clickable; the first column is the link (ADR-0037, ADR-0056).
   * Kept only until the remaining tables migrate.
   */
  onRowClick?: (row: Row) => void;
  onSelectionChange?: (ids: string[]) => void;
  /** Controlled selection — when provided, the table reflects these ids and all
   *  changes are reported via `onSelectionChange` (parent owns the state). */
  selectedIds?: string[];
  /**
   * Bulk actions for the selection. While any row is selected the table docks its
   * finalized selection strip above the header — count, "Select all N / Clear all",
   * a clear ✕ — and renders these actions in it (typically tertiary `Button`s).
   * The strip is the one selection surface; never hand-roll a bar around the table.
   * Omit when selection has no across-row consequence — the strip still appears with
   * the count and clear so the reader can act on or dismiss the selection.
   */
  selectionToolbar?: React.ReactNode;
  /**
   * The selection strip above the header. Turn off only when a SelectionPanel beside the table
   * already shows what is selected, its count and Clear All (ADR-0089). @default true
   */
  selectionStrip?: boolean;
  /**
   * Why a row cannot be selected, or undefined when it can. The row stays in the list with its
   * checkbox off, the reason shows on hover, and every select-all skips it.
   */
  rowSelectDisabledReason?: (row: Row) => string | undefined;
  /**
   * `surface.selected` fill while selected. Turn off when selection is shown
   * only by the checkbox (and a page-level dock). @default true
   */
  highlightSelectedRows?: boolean;
  /** Fill the parent's height; body scrolls internally with a sticky header and
   *  pinned pagination. The parent must have a definite height. @default false */
  fillHeight?: boolean;
  /**
   * Keep the first column (and the selection column before it) pinned while the table
   * scrolls sideways, so every row keeps its name in view. A hairline appears on its
   * right edge once the body has scrolled under it. Does nothing until the columns are
   * wider than the table.
   *
   * Opt-in (ADR-0056): only wide data tables read by scrolling sideways (report registers,
   * matrices, tables of more than about 8 columns). A list that happens to overflow does not
   * freeze its name column. @default false
   */
  stickyFirstColumn?: boolean;
  /**
   * Keep the last column pinned on the right while the table scrolls sideways — usually the
   * actions column on a wide list. A hairline appears on its left edge once something has
   * scrolled under it. Does nothing until the columns are wider than the table.
   * @default true when the last column is the Actions column, otherwise false
   */
  stickyLastColumn?: boolean;
  /**
   * Draw the table's own rounded border. Turn off when the table is the body of a card that
   * already has a frame and a header above it, so the two do not stack into a double border.
   * @default true
   */
  framed?: boolean;
  /**
   * Let people drag column headers to reorder them. A grip shows on a header while it is hovered;
   * the first column (the name) and any column with a `headerAction` stay put. Called with every
   * column id in the new order.
   */
  onReorderColumns?: (columnIds: string[]) => void;
  /**
   * Rows nested under a row, shown when it is expanded: the same columns, so they line up under
   * their parent, indented one step on a subtle fill. Return `null` for a row with nothing nested;
   * it gets no chevron. A chevron column leads the table whenever this is set.
   *
   * `caption` is a full-width line above the nested rows (what they are, and how many); `footer` a
   * full-width line under them (a "View All" for a long set). The table shows the nested rows it
   * is given and never pages them: a long set is the caller's to cut short, with the rest reachable
   * from the footer. Sorting and paging act on the top-level rows; nested rows keep their order.
   */
  getChildRows?: (row: Row) => { rows: Row[]; caption?: React.ReactNode; footer?: React.ReactNode } | null;
  /** Controlled expanded rows, by id. Omit to let the table hold them, starting from `defaultExpandedIds`. */
  expandedIds?: string[];
  defaultExpandedIds?: string[];
  onExpandedChange?: (ids: string[]) => void;
  /** The chevron's accessible name, e.g. `Show entitlements inherited through Super Admin`. */
  expandLabel?: (row: Row, expanded: boolean) => string;
}

type Order = 'asc' | 'desc';

/** The chevron column's width. */
const EXPAND_COL = 44;

export function DataTable<Row extends { id: string }>({
  columns,
  rows,
  selectable = false,
  selectionMode = 'multiple',
  layout = 'fixed',
  loading = false,
  emptyTitle = 'Nothing Here Yet',
  emptyMessage = 'When there is data to show, it will appear in this table.',
  emptyAction,
  defaultRowsPerPage = 10,
  rowsPerPageOptions = [10, 25, 50],
  paginated = true,
  onRowClick,
  onSelectionChange,
  selectedIds,
  selectionToolbar,
  selectionStrip = true,
  rowSelectDisabledReason,
  highlightSelectedRows = true,
  fillHeight = false,
  stickyFirstColumn = false,
  stickyLastColumn: stickyLastColumnProp,
  framed = true,
  onReorderColumns,
  getChildRows,
  expandedIds,
  defaultExpandedIds,
  onExpandedChange,
  expandLabel,
}: DataTableProps<Row>) {
  const expandable = Boolean(getChildRows);
  const [internalExpanded, setInternalExpanded] = React.useState<Set<string>>(() => new Set(defaultExpandedIds ?? []));
  const expanded = expandedIds ? new Set(expandedIds) : internalExpanded;
  const toggleExpanded = (id: string) => {
    const next = new Set(expanded);
    if (!next.delete(id)) next.add(id);
    if (!expandedIds) setInternalExpanded(next);
    onExpandedChange?.([...next]);
  };
  // Column drag. While a column is lifted the table renders a preview order, so the column sits
  // as a ghost where it will land and the others move aside; drop commits it, Escape or a drop
  // outside the header puts everything back.
  const [dragCol, setDragCol] = React.useState<string | null>(null);
  const [previewIds, setPreviewIds] = React.useState<string[] | null>(null);
  const viewColumns = React.useMemo(
    () =>
      previewIds
        ? (previewIds.map((id) => columns.find((col) => col.id === id)).filter(Boolean) as Column<Row>[])
        : columns,
    [previewIds, columns],
  );
  const movable = (ci: number, col: Column<Row>) => Boolean(onReorderColumns) && ci > 0 && !col.headerAction;
  const previewAt = (targetId: string, side: 'before' | 'after') => {
    if (!dragCol || targetId === dragCol) return;
    const ids = viewColumns.map((col) => col.id).filter((id) => id !== dragCol);
    let at = ids.indexOf(targetId) + (side === 'after' ? 1 : 0);
    // Nothing moves in front of the first column, or behind a pinned action column.
    at = Math.max(1, at);
    const last = columns[columns.length - 1];
    if (last?.headerAction && at > ids.length - 1) at = ids.length - 1;
    ids.splice(at, 0, dragCol);
    if (ids.join('|') !== viewColumns.map((col) => col.id).join('|')) setPreviewIds(ids);
  };
  const endDrag = (commit: boolean) => {
    if (commit && onReorderColumns && previewIds && previewIds.join('|') !== columns.map((col) => col.id).join('|')) {
      onReorderColumns(previewIds);
    }
    setDragCol(null);
    setPreviewIds(null);
  };
  /** The lifted column's cells: a blue-tinted, dashed-edged slot where it will land. */
  const ghostSx = (id: string) =>
    dragCol === id
      ? {
          // Blue, the selection and focus colour: a placement, not an action.
          bgcolor: 'var(--ds-color-status-info-subtle)',
          borderLeft: '1px dashed var(--ds-color-status-info-solid)',
          borderRight: '1px dashed var(--ds-color-status-info-solid)',
          '& > *': { opacity: 0.55 },
        }
      : {};
  // Whether the body has scrolled under the pinned column — that is when its edge shows.
  const [scrolledX, setScrolledX] = React.useState(false);
  // Columns still hidden past the right edge — the cue that the table scrolls sideways.
  const [moreRight, setMoreRight] = React.useState(false);
  /*
    Whether the table is wide enough to pin. A pinned column in a table barely wider than
    it would cover everything that scrolls, so below that it scrolls with the rest.
  */
  const [roomToPinFirst, setRoomToPinFirst] = React.useState(true);
  const [roomToPinLast, setRoomToPinLast] = React.useState(true);
  const pinningFirst = stickyFirstColumn && roomToPinFirst;
  // An Actions column is pinned unless a table says otherwise: its buttons are what a row is
  // for, so they never scroll out of reach on a wide table.
  const lastCol = columns[columns.length - 1];
  const stickyLastColumn = stickyLastColumnProp ?? (lastCol?.id === 'actions' || lastCol?.header === 'Actions');
  const pinningLast = stickyLastColumn && roomToPinLast;
  const lastColIndex = columns.length - 1;
  // Where the pinned column ends, and how tall the rows are, for the edge shadows.
  const firstHeadRef = React.useRef<HTMLTableCellElement>(null);
  const lastHeadRef = React.useRef<HTMLTableCellElement>(null);
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  const [pinEdge, setPinEdge] = React.useState({ left: 0, right: 0, height: 0 });
  /** The scroller's visible width: an empty state holds to it, not to the full scroll width. */
  const [viewWidth, setViewWidth] = React.useState(0);
  const [order, setOrder] = React.useState<Order>('asc');
  const [orderBy, setOrderBy] = React.useState<string | null>(null);
  const [page, setPage] = React.useState(0);
  const [rowsPerPage, setRowsPerPage] = React.useState(defaultRowsPerPage);
  // Selection can be controlled (pass `selectedIds`) or internal.
  const [internalSelected, setInternalSelected] = React.useState<Set<string>>(new Set());
  const controlled = selectedIds != null;
  const selected = controlled ? new Set(selectedIds) : internalSelected;

  const getValue = React.useCallback(
    (row: Row, col: Column<Row>): string | number => {
      if (col.value) return col.value(row);
      const raw = (row as Record<string, unknown>)[col.id];
      return typeof raw === 'number' ? raw : String(raw ?? '');
    },
    [],
  );

  const sortedRows = React.useMemo(() => {
    if (!orderBy) return rows;
    const col = columns.find((c) => c.id === orderBy);
    if (!col) return rows;
    const sorted = [...rows].sort((a, b) => {
      const va = getValue(a, col);
      const vb = getValue(b, col);
      if (va < vb) return -1;
      if (va > vb) return 1;
      return 0;
    });
    return order === 'desc' ? sorted.reverse() : sorted;
  }, [rows, orderBy, order, columns, getValue]);

  const pagedRows = React.useMemo(
    () => (paginated ? sortedRows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage) : sortedRows),
    [sortedRows, page, rowsPerPage, paginated],
  );

  const emitSelection = (next: Set<string>) => {
    if (!controlled) setInternalSelected(next);
    onSelectionChange?.(Array.from(next));
  };

  const handleSort = (id: string) => {
    if (orderBy === id) setOrder(order === 'asc' ? 'desc' : 'asc');
    else {
      setOrderBy(id);
      setOrder('asc');
    }
  };

  const single = selectionMode === 'single';
  const canSelect = (r: Row) => !rowSelectDisabledReason?.(r);
  const pageIds = pagedRows.filter(canSelect).map((r) => r.id);
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const someOnPageSelected = pageIds.some((id) => selected.has(id));

  const toggleAllOnPage = () => {
    const next = new Set(selected);
    if (allOnPageSelected) pageIds.forEach((id) => next.delete(id));
    else pageIds.forEach((id) => next.add(id));
    emitSelection(next);
  };

  const toggleRow = (id: string) => {
    // Single: the pick replaces the selection, and re-picking the current row is a
    // no-op rather than a clear — a radio has no "off", you choose another instead.
    if (single) {
      if (selected.has(id)) return;
      emitSelection(new Set([id]));
      return;
    }
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    emitSelection(next);
  };

  const colSpan = columns.length + (selectable ? 1 : 0) + (expandable ? 1 : 0);
  const headCellSx = {
    fontWeight: 400, // normal-weight headers (not bold) — matches product design
    fontSize: typography.bodySm.fontSize,
    color: 'var(--ds-color-text-secondary)',
    backgroundColor: 'var(--ds-color-background-subtle)', // faint grey header band
    borderBottom: '1px solid var(--ds-color-border-default)',
    whiteSpace: 'nowrap' as const,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  };
  /**
   * When every column names a pixel width, that sum is the table's minimum.
   * A fixed layout otherwise squeezes those widths back into the container, and
   * a nowrap header then paints across the column beside it. The container
   * already scrolls, so a wide table keeps the widths it declared.
   */
  const tableMinWidth =
    layout === 'fixed' && columns.length > 0 && columns.every((col) => typeof col.width === 'number')
      ? columns.reduce((sum, col) => sum + (col.width as number), (selectable ? 48 : 0) + (expandable ? EXPAND_COL : 0))
      : undefined;
  const bodyCellSx = {
    fontSize: typography.bodySm.fontSize,
    color: 'var(--ds-color-text-primary)',
    borderBottom: '1px solid var(--ds-color-border-default)',
  };
  /**
   * The selection column, wide enough for the control it holds.
   *
   * MUI's `padding="checkbox"` asks for a 24px column and then pads it 16px/12px,
   * which leaves the 18px box 4px short and clips it. The override needs the
   * `&&` — MUI writes that width under `.MuiTableCell-paddingCheckbox`, a
   * two-class selector that plain `sx` cannot outrank.
   *
   * A fixed layout ignores `minWidth` on a cell, so this width only holds if the
   * other columns leave room for it — see `Column.width`.
   *
   * `lineHeight: 0` centres the control. It is inline, so it sits on the text baseline of a
   * line box taller than itself and rides a few pixels above the cell's middle.
   */
  const selectCellSx = { '&&': { width: 48, lineHeight: 0 } };
  /**
   * The pinned column. Body cells need an opaque fill of their own — a sticky cell over a
   * transparent row would let the scrolled cells show through — so they repeat the row's
   * resting, hover and selected fills. Header cells keep the header band's fill and sit
   * above both the sticky header and the pinned body cells.
   */
  const pinBodySx = (left: number, active = pinningFirst) =>
    active
      ? {
          position: 'sticky' as const,
          left,
          zIndex: 1,
          backgroundColor: 'var(--ds-color-surface-default)',
          '.MuiTableRow-hover:hover > &': { backgroundColor: 'var(--ds-color-surface-hover)' },
          ...(highlightSelectedRows
            ? {
                '.Mui-selected > &': { backgroundColor: 'var(--ds-color-surface-selected)' },
                '.Mui-selected:hover > &': { backgroundColor: 'var(--ds-color-surface-selectedHover)' },
              }
            : {}),
        }
      : {};
  const pinLastBodySx = pinningLast
    ? {
        position: 'sticky' as const,
        right: 0,
        zIndex: 1,
        backgroundColor: 'var(--ds-color-surface-default)',
        '.MuiTableRow-hover:hover > &': { backgroundColor: 'var(--ds-color-surface-hover)' },
        ...(highlightSelectedRows
          ? {
              '.Mui-selected > &': { backgroundColor: 'var(--ds-color-surface-selected)' },
              '.Mui-selected:hover > &': { backgroundColor: 'var(--ds-color-surface-selectedHover)' },
            }
          : {}),
      }
    : {};
  const pinHeadSx = (left: number, active = pinningFirst) =>
    active ? { position: 'sticky' as const, left, zIndex: 3 } : {};
  const pinLastHeadSx = pinningLast ? { position: 'sticky' as const, right: 0, zIndex: 3 } : {};
  /** The hairline on the pinned column's right edge, only once something sits under it. */
  const pinEdgeSx =
    pinningFirst && scrolledX ? { boxShadow: 'inset -1px 0 0 var(--ds-color-border-default)' } : {};
  /** The hairline on the pinned last column's left edge, while columns are still hidden under it. */
  const pinLastEdgeSx =
    pinningLast && moreRight ? { boxShadow: 'inset 1px 0 0 var(--ds-color-border-default)' } : {};
  const expandLeft = selectable ? 48 : 0;
  const firstLeft = expandLeft + (expandable ? EXPAND_COL : 0);

  /**
   * Reads the scroller once: whether something has scrolled under the pinned column,
   * whether columns are still hidden on the right, and the height the edge shadows run
   * (header plus rows, never past the visible area, so a short table's empty space stays
   * clean). On scroll, and whenever the table or its rows change size.
   */
  const measureEdges = React.useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setScrolledX(el.scrollLeft > 0);
    setMoreRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    setViewWidth(el.clientWidth);
    const table = el.querySelector('table');
    const head = table?.tHead?.offsetHeight ?? 0;
    const rowsHeight = table?.tBodies[0]
      ? [...table.tBodies[0].rows].reduce((sum, tr) => sum + tr.offsetHeight, 0)
      : 0;
    const th = firstHeadRef.current;
    const lastTh = lastHeadRef.current;
    // At least 160px of scrolling room beside the pinned column, or it does not pin.
    setRoomToPinFirst(!th || el.clientWidth >= firstLeft + th.offsetWidth + 160);
    setRoomToPinLast(!lastTh || el.clientWidth >= lastTh.offsetWidth + 160);
    setPinEdge({
      left: th ? firstLeft + th.offsetWidth : 0,
      right: lastTh ? lastTh.offsetWidth : 0,
      height: Math.min(head + rowsHeight, el.clientHeight),
    });
  }, [firstLeft]);

  React.useEffect(() => {
    const el = scrollerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measureEdges);
    ro.observe(el);
    const table = el.querySelector('table');
    if (table) ro.observe(table);
    measureEdges();
    return () => ro.disconnect();
  }, [measureEdges, rows, columns.length]);
  /**
   * One line, ellipsized — so every row is the same height whatever is in it.
   *
   * Headers were already `nowrap` while body cells wrapped freely, which is what
   * produced 75px rows under a 46px header band. A list is scanned vertically, and
   * ragged row heights are what make a long one hard to read.
   *
   * Only under `layout="fixed"`. Truncating under auto layout makes the overflow
   * worse rather than better — see the `layout` prop.
   */
  const truncateSx =
    layout === 'fixed'
      ? { whiteSpace: 'nowrap' as const, overflow: 'hidden', textOverflow: 'ellipsis' }
      : {};

  // The finalized selection strip: shown whenever a multi-select table has a
  // selection, whether or not it also carries bulk actions. Its "Select all"
  // spans every row the table was given (across pages), not just the page — the
  // header checkbox is the page-scoped control.
  const showSelectionStrip = selectionStrip && selectable && !single && selected.size > 0;
  const selectableRows = rows.filter(canSelect);
  const allRowsSelected = selectableRows.length > 0 && selectableRows.every((r) => selected.has(r.id));
  const toggleAllRows = () =>
    emitSelection(allRowsSelected ? new Set() : new Set(selectableRows.map((r) => r.id)));
  const rangeStart = rows.length === 0 ? 0 : page * rowsPerPage + 1;
  const rangeEnd = Math.min((page + 1) * rowsPerPage, rows.length);
  const canPrev = page > 0;
  const canNext = rangeEnd < rows.length;

  /** One table row: a top-level row, or (`child`) a row nested under an expanded one. */
  const renderRow = (row: Row, opts: { nested?: boolean; open?: boolean; child?: boolean; parentId?: string }) => {
    const isSelected = selected.has(row.id);
    const blocked = rowSelectDisabledReason?.(row);
    return (
                  <TableRow
                    key={opts.child ? `${opts.parentId}/${row.id}` : row.id}
                    hover
                    selected={isSelected}
                    // The row itself is not clickable (ADR-0037): the first column is the link.
                    sx={{
                      cursor: 'default',
                      // Nested rows sit on the subtle fill, so the eye groups them under their parent.
                      ...(opts.child ? { backgroundColor: 'var(--ds-color-background-subtle)', '& > td': { backgroundColor: 'var(--ds-color-background-subtle)' }, '&:hover > td': { backgroundColor: 'var(--ds-color-surface-hover)' } } : {}),
                      ...(highlightSelectedRows
                        ? {
                            '&.Mui-selected': { backgroundColor: 'var(--ds-color-surface-selected)' },
                            '&.Mui-selected:hover': { backgroundColor: 'var(--ds-color-surface-selectedHover)' },
                          }
                        : {
                            '&.Mui-selected': { backgroundColor: 'transparent' },
                            '&.Mui-selected:hover': { backgroundColor: 'var(--ds-color-surface-hover)' },
                          }),
                    }}
                  >
                    {selectable && (
                      <TableCell
                        padding="checkbox"
                        sx={{ ...bodyCellSx, ...selectCellSx, ...pinBodySx(0, stickyFirstColumn) }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {blocked ? (
                          <Tooltip title={blocked}>
                            <span className="inline-flex">
                              {single ? (
                                <Radio checked={false} disabled onChange={() => undefined} ariaLabel={`Row ${row.id} cannot be selected`} />
                              ) : (
                                <Checkbox checked={false} disabled onChange={() => undefined} ariaLabel={`Row ${row.id} cannot be selected`} />
                              )}
                            </span>
                          </Tooltip>
                        ) : single ? (
                          <Radio
                            checked={isSelected}
                            onChange={() => toggleRow(row.id)}
                            ariaLabel={`Select row ${row.id}`}
                          />
                        ) : (
                          <Checkbox
                            checked={isSelected}
                            onChange={() => toggleRow(row.id)}
                            ariaLabel={`Select row ${row.id}`}
                          />
                        )}
                      </TableCell>
                    )}
                    {expandable && (
                      <TableCell sx={{ ...bodyCellSx, '&&': { width: EXPAND_COL, px: 0 }, textAlign: 'center', ...pinBodySx(expandLeft, stickyFirstColumn) }}>
                        {opts.nested && (
                          <button
                            type="button"
                            aria-expanded={opts.open}
                            aria-label={expandLabel ? expandLabel(row, Boolean(opts.open)) : opts.open ? 'Collapse row' : 'Expand row'}
                            onClick={() => toggleExpanded(row.id)}
                            className="mx-auto grid h-7 w-7 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                          >
                            {opts.open ? <ExpandMoreIcon sx={{ fontSize: 20 }} /> : <ChevronRightIcon sx={{ fontSize: 20 }} />}
                          </button>
                        )}
                      </TableCell>
                    )}
                    {viewColumns.map((col, ci) => (
                      <TableCell
                        key={col.id}
                        align={col.align ?? 'left'}
                        // The whole column is a drop target while one is lifted, not just its header.
                        onDragOver={
                          dragCol && (movable(ci, col) || ci === 0)
                            ? (e: React.DragEvent<HTMLTableCellElement>) => {
                                e.preventDefault();
                                const box = e.currentTarget.getBoundingClientRect();
                                previewAt(col.id, ci === 0 || e.clientX > box.left + box.width / 2 ? 'after' : 'before');
                              }
                            : undefined
                        }
                        onDrop={dragCol ? (e: React.DragEvent) => { e.preventDefault(); endDrag(true); } : undefined}
                        sx={{
                          ...bodyCellSx,
                          width: col.width,
                          ...(col.wrap ? {} : truncateSx),
                          ...ghostSx(col.id),
                          ...(ci === 0 && stickyFirstColumn ? { ...pinBodySx(firstLeft), ...pinEdgeSx } : {}),
                          // One indent step for a nested row's first cell.
                          ...(ci === 0 && opts.child ? { paddingLeft: '36px' } : {}),
                          ...(ci === lastColIndex && stickyLastColumn ? { ...pinLastBodySx, ...pinLastEdgeSx } : {}),
                        }}
                        // The full text on hover, so truncation hides nothing the
                        // reader cannot get back. Only for plain values — a custom
                        // render is a tree, and stringifying it would produce noise.
                        title={!col.render && col.value ? String(col.value(row)) : undefined}
                      >
                        {ci === 0 && onRowClick ? (
                          // The way into the row: its first column, underlined while the row is
                          // hovered (globals.css `.ds-row-link`) so the reader sees what opens it.
                          <span
                            role="link"
                            tabIndex={0}
                            className="ds-row-link"
                            onClick={(e) => {
                              const target = e.target as HTMLElement | null;
                              // A control inside the cell keeps its own click.
                              if (target?.closest('a, button, input, textarea, select, [role="button"]')) return;
                              onRowClick(row);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                onRowClick(row);
                              }
                            }}
                          >
                            {col.render ? col.render(row) : getValue(row, col)}
                          </span>
                        ) : col.render ? (
                          col.render(row)
                        ) : (
                          getValue(row, col)
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
    );
  };
  /** A line across the whole table inside an expanded row: its caption or its footer. */
  const fullWidthRow = (key: string, content: React.ReactNode) => (
    <TableRow key={key}>
      <TableCell
        colSpan={colSpan}
        sx={{ ...bodyCellSx, backgroundColor: 'var(--ds-color-background-subtle)', paddingLeft: `${firstLeft + 16 + 20}px`, paddingY: '8px' }}
      >
        {content}
      </TableCell>
    </TableRow>
  );

  return (
    <div className={fillHeight ? 'flex h-full min-h-0 flex-col' : undefined}>
    <div
      className={`overflow-hidden bg-surface ${framed ? 'rounded-lg border border-border' : ''} ${
        fillHeight ? 'flex min-h-0 flex-1 flex-col' : ''
      }`}
    >
      {/*
        Selection strip — docked above the header, part of the same card. This is the
        one place a "N selected" bar lives: it ships with the table so no screen
        hand-rolls its own around a border-stripped DataTable.
      */}
      {showSelectionStrip && (
        <div
          role="region"
          aria-label={`${selected.size} selected`}
          className="flex shrink-0 items-center gap-2 border-b border-border bg-surface px-4 py-2"
        >
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <p className="shrink-0 text-body-sm" role="status">
              <span className="text-body-medium tabular-nums text-text-primary">{selected.size} selected</span>
              {rows.length > 0 && (
                <>
                  {' '}
                  <button
                    type="button"
                    onClick={toggleAllRows}
                    className="text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                  >
                    ({allRowsSelected ? 'Clear all' : `Select all ${rows.length}`})
                  </button>
                </>
              )}
            </p>
            {selectionToolbar && (
              <>
                <span className="hidden h-4 w-px shrink-0 bg-border sm:block" aria-hidden />
                <div className="flex flex-wrap items-center gap-1">{selectionToolbar}</div>
              </>
            )}
          </div>
          <DismissButton size="md" ariaLabel="Clear Selection" onClick={() => emitSelection(new Set())} />
        </div>
      )}

      {/* `ds-scroll` because MUI's container scrolls on both axes and paints the bar
          itself. A table narrower than its columns still has to scroll — what it must
          not do is draw a gray rail across the bottom of the card (constitution §7.2).
          Only visible when something upstream squeezes the table, but that is exactly
          when the reader is least served by chrome. */}
      <div className={fillHeight ? 'relative flex min-h-0 flex-1 flex-col' : 'relative'}>
      {/* One soft shadow down the pinned column's whole right edge, outside the scroller so
          it does not move. Drawn per cell it broke into a stripe per row; as one strip it
          reads as the column lifting over what scrolls beneath it. It stops at the last row,
          so it never runs on into the empty space below a short table. */}
      {pinningFirst && pinEdge.left > 0 && (
        <div
          aria-hidden
          className="pointer-events-none absolute top-0 z-raised w-3 transition-opacity duration-150 ease-out"
          style={{
            left: pinEdge.left,
            height: pinEdge.height,
            opacity: scrolledX ? 1 : 0,
            background: 'linear-gradient(to right, rgba(9, 30, 66, 0.1), rgba(9, 30, 66, 0))',
          }}
        />
      )}
      {/* The same soft shadow on the right edge while columns are still hidden past it — the
          hint that the table scrolls sideways. With the last column pinned it sits on that
          column's left edge instead, so it reads as the column lifting over what scrolls under it. */}
      {pinEdge.height > 0 && (
        <div
          aria-hidden
          className="pointer-events-none absolute top-0 z-raised w-3 transition-opacity duration-150 ease-out"
          style={{
            right: pinningLast ? pinEdge.right : 0,
            height: pinEdge.height,
            opacity: moreRight ? 1 : 0,
            background: 'linear-gradient(to left, rgba(9, 30, 66, 0.1), rgba(9, 30, 66, 0))',
          }}
        />
      )}
      <TableContainer
        ref={scrollerRef}
        className="ds-scroll"
        sx={fillHeight ? { flex: 1, minHeight: 0, overflowY: 'auto' } : undefined}
        onScroll={measureEdges}
      >
        <Table
          stickyHeader={fillHeight}
          size="small"
          sx={{
            tableLayout: layout,
            minWidth: tableMinWidth,
            '& td, & th': { paddingY: '10px' },
            ...(fillHeight && !loading && rows.length === 0 ? { height: '100%' } : {}),
          }}
        >
          <TableHead>
            <TableRow>
              {selectable && (
                // Single-select keeps the column (so the rows still align) but has
                // no select-all — there is nothing to select all of.
                <TableCell padding="checkbox" sx={{ ...headCellSx, ...selectCellSx, ...pinHeadSx(0, stickyFirstColumn) }}>
                  {!single && (
                    <Checkbox
                      checked={allOnPageSelected}
                      disabled={pageIds.length === 0}
                      indeterminate={!allOnPageSelected && someOnPageSelected}
                      onChange={() => toggleAllOnPage()}
                      ariaLabel="Select all rows on this page"
                    />
                  )}
                </TableCell>
              )}
              {expandable && (
                <TableCell sx={{ ...headCellSx, '&&': { width: EXPAND_COL, px: 0 }, ...pinHeadSx(expandLeft, stickyFirstColumn) }}>
                  <span className="sr-only">Expand</span>
                </TableCell>
              )}
              {viewColumns.map((col, ci) => (
                <TableCell
                  key={col.id}
                  align={col.align ?? 'left'}
                  ref={ci === 0 && stickyFirstColumn ? firstHeadRef : ci === lastColIndex && stickyLastColumn ? lastHeadRef : undefined}
                  draggable={movable(ci, col)}
                  onDragStart={
                    movable(ci, col)
                      ? (e: React.DragEvent) => {
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', col.id);
                          // What follows the cursor: the header lifted as a small raised card.
                          const head = e.currentTarget as HTMLElement;
                          const lift = document.createElement('div');
                          const cs = getComputedStyle(head);
                          lift.textContent = col.header;
                          Object.assign(lift.style, {
                            position: 'fixed',
                            top: '-1000px',
                            padding: '8px 14px',
                            font: cs.font,
                            color: cs.color,
                            background: cs.backgroundColor,
                            border: '1px solid rgba(0,0,0,0.08)',
                            borderRadius: '8px',
                            boxShadow: '0 8px 24px rgba(16,24,40,0.16)',
                            width: `${head.offsetWidth}px`,
                          });
                          document.body.appendChild(lift);
                          e.dataTransfer.setDragImage(lift, 16, 16);
                          window.setTimeout(() => lift.remove(), 0);
                          setDragCol(col.id);
                          setPreviewIds(columns.map((c) => c.id));
                        }
                      : undefined
                  }
                  onDragOver={
                    dragCol && (movable(ci, col) || ci === 0)
                      ? (e: React.DragEvent<HTMLTableCellElement>) => {
                          e.preventDefault();
                          const box = e.currentTarget.getBoundingClientRect();
                          previewAt(col.id, ci === 0 || e.clientX > box.left + box.width / 2 ? 'after' : 'before');
                        }
                      : undefined
                  }
                  onDrop={dragCol ? (e: React.DragEvent) => { e.preventDefault(); endDrag(true); } : undefined}
                  onDragEnd={dragCol ? () => endDrag(false) : undefined}
                  sx={{
                    ...headCellSx,
                    width: col.width,
                    ...(movable(ci, col)
                      ? {
                          cursor: 'grab',
                          '& .ds-col-grip': { opacity: 0, transition: 'opacity 120ms' },
                          '&:hover .ds-col-grip, &:focus-within .ds-col-grip': { opacity: 1 },
                        }
                      : {}),
                    ...ghostSx(col.id),
                    ...(dragCol ? { transition: 'background-color 120ms' } : {}),
                    ...(ci === 0 && stickyFirstColumn ? { ...pinHeadSx(firstLeft), ...pinEdgeSx } : {}),
                    ...(ci === lastColIndex && stickyLastColumn ? { ...pinLastHeadSx, ...pinLastEdgeSx } : {}),
                  }}
                  sortDirection={orderBy === col.id ? order : false}
                  aria-sort={
                    col.sortable
                      ? orderBy === col.id
                        ? order === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : 'none'
                      : undefined
                  }
                >
                  {movable(ci, col) ? (
                    // The grip sits in the cell's left padding, so the header text never shifts.
                    <span
                      aria-hidden
                      className="ds-col-grip pointer-events-none absolute left-px top-1/2 inline-flex -translate-y-1/2 text-icon-subtle"
                    >
                      <DragIndicator sx={{ fontSize: 14 }} />
                    </span>
                  ) : null}
                  {col.headerAction ? (
                    <>
                      <span className="sr-only">{col.header}</span>
                      {col.headerAction}
                    </>
                  ) : col.sortable ? (
                    <TableSortLabel
                      active={orderBy === col.id}
                      direction={orderBy === col.id ? order : 'asc'}
                      onClick={() => handleSort(col.id)}
                    >
                      {col.header}
                    </TableSortLabel>
                  ) : (
                    col.header
                  )}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>

          <TableBody>
            {/* Loading */}
            {loading &&
              Array.from({ length: Math.min(rowsPerPage, 5) }).map((_, i) => (
                <TableRow key={`sk-${i}`}>
                  {selectable && (
                    <TableCell padding="checkbox" sx={{ ...bodyCellSx, ...selectCellSx }}>
                      <Skeleton variant="rounded" width={18} height={18} />
                    </TableCell>
                  )}
                  {expandable && <TableCell sx={{ ...bodyCellSx, width: EXPAND_COL }} />}
                  {viewColumns.map((col) => (
                    <TableCell key={col.id} sx={{ ...bodyCellSx, width: col.width }}>
                      <Skeleton variant="text" width={col.width ? undefined : '70%'} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}

            {/* Empty */}
            {!loading && rows.length === 0 && (
              <TableRow sx={fillHeight ? { height: '100%' } : undefined}>
                <TableCell
                  colSpan={colSpan}
                  sx={{
                    ...bodyCellSx,
                    borderBottom: 'none',
                    ...(fillHeight ? { height: '100%', verticalAlign: 'middle' } : {}),
                  }}
                >
                  {/* Pinned to the visible width at the left, so on a table wider than its box
                      the message sits in view instead of centred across columns off-screen. */}
                  <div
                    className="sticky left-0 flex flex-col items-center justify-center gap-1 py-12 text-center"
                    style={viewWidth ? { width: viewWidth - 32 } : undefined}
                  >
                    <div className="text-body-strong text-text-primary">{emptyTitle}</div>
                    <div className="max-w-sm text-body-sm text-text-secondary">{emptyMessage}</div>
                    {emptyAction ? <div className="mt-4">{emptyAction}</div> : null}
                  </div>
                </TableCell>
              </TableRow>
            )}

            {/* Rows, and under an expanded one its nested rows */}
            {!loading &&
              pagedRows.map((row) => {
                const nested = getChildRows?.(row) ?? null;
                const open = Boolean(nested) && expanded.has(row.id);
                return (
                  <React.Fragment key={row.id}>
                    {renderRow(row, { nested: Boolean(nested), open })}
                    {open && nested && (
                      <>
                        {nested.caption && fullWidthRow(`${row.id}/caption`, nested.caption)}
                        {nested.rows.map((child) => renderRow(child, { child: true, parentId: row.id }))}
                        {nested.footer && fullWidthRow(`${row.id}/footer`, nested.footer)}
                      </>
                    )}
                  </React.Fragment>
                );
              })}
          </TableBody>
        </Table>
      </TableContainer>
      </div>

      {paginated && !loading && rows.length > 0 && (
        <div className={`flex shrink-0 items-center justify-between border-t border-border px-4 py-2.5`}>
          {/* Left: rows-per-page selector */}
          <Select
            value={rowsPerPage}
            onChange={(e) => {
              setRowsPerPage(Number(e.target.value));
              setPage(0);
            }}
            aria-label="Rows per Page"
            sx={{
              height: 34,
              minWidth: 72,
              fontSize: typography.bodySm.fontSize,
              color: 'var(--ds-color-text-primary)',
              borderRadius: 'var(--ds-radius-md)',
              '& .MuiSelect-select': { paddingY: '6px', paddingLeft: '12px' },
              '& .MuiSelect-icon': { color: 'var(--ds-color-icon-default)' },
            }}
            MenuProps={{
              PaperProps: { sx: { '& .MuiMenuItem-root': { fontSize: typography.bodySm.fontSize } } },
            }}
          >
            {rowsPerPageOptions.map((n) => (
              <MenuItem key={n} value={n}>
                {n}
              </MenuItem>
            ))}
          </Select>

          {/* Right: range + prev/next */}
          <div className="flex items-center gap-3">
            <span className="whitespace-nowrap text-body-sm text-text-secondary">
              {rangeStart.toLocaleString('en-US')}&ndash;{rangeEnd.toLocaleString('en-US')} of {rows.length.toLocaleString('en-US')}
            </span>
            <div className="flex items-center gap-0.5">
              <IconButton
                size="small"
                disabled={!canPrev}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                aria-label="Previous Page"
              >
                <ChevronLeftIcon sx={{ fontSize: 20, color: 'var(--ds-color-icon-default)' }} />
              </IconButton>
              <IconButton
                size="small"
                disabled={!canNext}
                onClick={() => setPage((p) => p + 1)}
                aria-label="Next Page"
              >
                <ChevronRightIcon sx={{ fontSize: 20, color: 'var(--ds-color-icon-default)' }} />
              </IconButton>
            </div>
          </div>
        </div>
      )}
    </div>
    </div>
  );
}

export default DataTable;
