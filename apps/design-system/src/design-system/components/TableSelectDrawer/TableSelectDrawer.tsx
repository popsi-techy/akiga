'use client';

import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import InboxOutlined from '@mui/icons-material/InboxOutlined';
import { Drawer } from '../Drawer/Drawer';
import { Input } from '../Input/Input';
import { Button } from '../Button/Button';
import { Avatar } from '../Avatar/Avatar';
import { DataTable, type Column } from '../DataTable/DataTable';
import { SelectionPanel } from '../SelectionPanel/SelectionPanel';
import { EmptyState } from '../EmptyState/EmptyState';
import { SegmentedControl } from '../SegmentedControl/SegmentedControl';

/**
 * "a" or "an" by the sound, not the letter: "an entitlement", "an owner", but "a user identity" —
 * a leading u read as "you" takes "a" (user, unique, union), while "un-" before a consonant
 * ("unused") takes "an".
 */
function articleFor(word: string): 'a' | 'an' {
  return /^([aeio]|un(?![aeiou]))/i.test(word) ? 'an' : 'a';
}

export interface TableSelectRow {
  id: string;
  name: string;
  description: string;
  /** Required when `showRisk` is true (default). */
  risk?: number;
  /** Values for `extraColumns`, keyed by the column id. */
  data?: Record<string, string | number>;
}

export interface TableSelectExtraColumn {
  id: string;
  header: string;
  width?: number;
  align?: 'left' | 'right';
  /** Paints the cell (a chip, a badge); plain secondary text when omitted. */
  render?: (row: TableSelectRow) => React.ReactNode;
}

export interface TableSelectView {
  id: string;
  label: string;
  rows: TableSelectRow[];
  extraColumns?: TableSelectExtraColumn[];
  /** Shown when this view has no rows at all (not a search miss). */
  emptyTitle?: string;
  emptyMessage?: string;
  /** Outlined icon for this view's empty state. @default the drawer's `emptyIcon`, else InboxOutlined */
  emptyIcon?: React.ReactNode;
}

export interface TableSelectDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  nameHeader: string;
  /** Header for the second column — it is not always a description (e.g. "Email"). */
  descriptionHeader?: string;
  /**
   * `below-name` puts the description on a second line under the name instead of its own
   * column — a person's email under their name, as in every people list — so extra columns
   * (department, job title) have room. An empty description leaves the name alone. @default 'column'
   */
  descriptionPlacement?: 'column' | 'below-name';
  /**
   * Paints the description column's cell (column placement only) — e.g. the product's
   * ApplicationCell when that column names the application a row belongs to. Plain
   * secondary text when omitted.
   */
  renderDescription?: (row: TableSelectRow) => React.ReactNode;
  /**
   * Something to do to one row without selecting it — e.g. "Sync Now" on one application in
   * Manual Sync, beside the multi-select that syncs several. Rendered in a trailing, right-
   * aligned "Actions" column. Keep it to an icon button or two.
   */
  rowActions?: (row: TableSelectRow) => React.ReactNode;
  /**
   * Pick by acting on a row instead of selecting it: no checkboxes, no Selected panel, no
   * footer — each row's `rowActions` (e.g. a "Link" text action) does the job and closes the
   * drawer. For a one-step, one-row choice such as Link User Identity.
   */
  directPick?: boolean;
  /** Singular, e.g. "technical role". */
  entity: string;
  /** Plural, when appending "s" is wrong ("policies", not "policys"). */
  entityPlural?: string;
  rows: TableSelectRow[];
  selectedIds: string[];
  onApply: (ids: string[]) => void;
  /** Show the risk-score column. */
  showRisk?: boolean;
  /**
   * How to paint a risk score. The Design System does not own a risk chip —
   * product callers pass one. Without it the cell is a number.
   */
  renderRisk?: (score: number) => React.ReactNode;
  /** `'single'` — radios, no select-all, one row at a time. */
  selectionMode?: 'single' | 'multiple';
  /** Footer verb. Defaults to "Add" (multiple) or "Select" (single). */
  confirmLabel?: string;
  /**
   * Let the reader apply an empty selection, for clearing an existing choice (deselect the
   * current manager, then Remove Manager). The footer button then stays active, reads
   * `emptyConfirmLabel` and takes the danger tone. @default false
   */
  allowEmpty?: boolean;
  /** Footer verb when the selection is empty and `allowEmpty` is on, e.g. "Remove Manager". */
  emptyConfirmLabel?: string;
  /**
   * Facts that are not a description and deserve their own column (e.g. a policy's
   * approval-level count). Each reads `row.data[id]`; placed after the description.
   */
  extraColumns?: TableSelectExtraColumn[];
  /**
   * Two or more ways into the same catalogue, as a segmented switch above the search — e.g.
   * Link User Identity's "Potential Matches" (the likely owners, with how each matched) and
   * "All User Identities". Each view brings its own rows and extra columns; `rows` stays the
   * whole catalogue, so a choice made in one view is kept when switching. The first view opens.
   */
  views?: TableSelectView[];
  /**
   * Shape of the letter avatar leading each row: `person` (round) for people, `entity`
   * (square) for everything else — roles, teams, applications, policies.
   * @default 'entity'
   */
  avatarKind?: 'person' | 'entity';
  /**
   * The row's leading mark in place of the letter avatar — an application's vendor logo, as
   * in every application's primary column. 28px, like the avatar it replaces.
   */
  renderAvatar?: (row: TableSelectRow) => React.ReactNode;
  /** Rendered right after a row's name — an info tip that opens a hover card. */
  nameAdornment?: (row: TableSelectRow) => React.ReactNode;
  /**
   * When the catalogue itself is empty — nothing exists to pick, which is not the same as a
   * search that matched nothing — the drawer drops the search, table, selection panel and
   * confirm button and shows one EmptyState across the body.
   */
  emptyTitle?: string;
  emptyMessage?: string;
  /** The one action that fills the catalogue, e.g. a "Create approval policy" button. */
  emptyAction?: React.ReactNode;
  /** Outlined icon for that empty state. @default InboxOutlined */
  emptyIcon?: React.ReactNode;
}

/**
 * Wide two-pane select drawer: a searchable, paginated table on the left, the
 * running selection on the right — the "Add Owners"-style pattern reused for
 * roles, entitlements, connections, and (in `single` mode) reviewers.
 *
 * `selectionMode="single"` turns the checkboxes into radios and the panel into a
 * single-slot preview. It stays one component rather than two because everything
 * around the control — search, pagination, the selection panel, the footer — is
 * identical; only the arity differs, and that is what `DataTable` already models.
 *
 * Why MUI was insufficient: this is a composition of Drawer + DataTable +
 * SelectionPanel, not an Autocomplete or TransferList.
 */
export function TableSelectDrawer({
  open,
  onClose,
  title,
  subtitle,
  icon,
  nameHeader,
  descriptionHeader = 'Description',
  descriptionPlacement = 'column',
  renderDescription,
  renderAvatar,
  rowActions,
  directPick = false,
  entity,
  entityPlural,
  rows,
  selectedIds,
  onApply,
  showRisk = true,
  renderRisk,
  selectionMode = 'multiple',
  confirmLabel,
  allowEmpty = false,
  emptyConfirmLabel,
  extraColumns: baseExtraColumns = [],
  views,
  avatarKind = 'entity',
  nameAdornment,
  emptyTitle,
  emptyMessage,
  emptyAction,
  emptyIcon,
}: TableSelectDrawerProps) {
  const single = selectionMode === 'single';
  const [sel, setSel] = React.useState<string[]>(selectedIds);
  const [query, setQuery] = React.useState('');
  const [viewId, setViewId] = React.useState(views?.[0]?.id ?? '');
  const view = views?.find((v) => v.id === viewId) ?? views?.[0];
  const viewRows = view?.rows ?? rows;
  const extraColumns = view?.extraColumns ?? baseExtraColumns;

  React.useEffect(() => {
    if (open) {
      setSel(selectedIds);
      setQuery('');
      setViewId(views?.[0]?.id ?? '');
    }
  }, [open, selectedIds]);

  const q = query.trim().toLowerCase();
  // Search reads every visible column, so a department or job title finds its row too.
  const filtered = viewRows.filter(
    (r) =>
      r.name.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q) ||
      (extraColumns ?? []).some((c) => String(r.data?.[c.id] ?? '').toLowerCase().includes(q)),
  );

  const columns: Column<TableSelectRow>[] = [
    {
      id: 'name',
      header: nameHeader,
      sortable: true,
      // A fixed share, one line: a name wrapped onto two lines doubles the row height for
      // nothing. Long names truncate; `title` keeps the full name a hover away.
      width: '42%',
      value: (r) => r.name,
      // A letter avatar first, as in every product table's name column: the letter tells
      // one row from the next where a repeated type icon would not.
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          {renderAvatar ? renderAvatar(r) : <Avatar name={r.name} size="s" kind={avatarKind} />}
          {descriptionPlacement === 'below-name' ? (
            <span className="min-w-0">
              <span className="flex min-w-0 items-center gap-1.5">
                <span title={r.name} className="min-w-0 truncate text-body-sm-strong text-text-primary">
                  {r.name}
                </span>
                {nameAdornment?.(r)}
              </span>
              {r.description ? (
                <span title={r.description} className="block truncate text-caption text-text-secondary">
                  {r.description}
                </span>
              ) : null}
            </span>
          ) : (
            <>
              <span title={r.name} className="min-w-0 truncate text-body-sm-strong text-text-primary">
                {r.name}
              </span>
              {nameAdornment?.(r)}
            </>
          )}
        </span>
      ),
    },
    ...(descriptionPlacement === 'below-name'
      ? []
      : [
    {
      id: 'description',
      header: descriptionHeader,
      sortable: single,
      value: (r) => r.description,
      // One line like the name beside it; the full text is a hover away.
      render: (r: TableSelectRow) =>
        renderDescription ? (
          renderDescription(r)
        ) : (
          <span title={r.description} className="block truncate text-text-secondary">
            {r.description}
          </span>
        ),
    } as Column<TableSelectRow>,
        ]),
    ...extraColumns.map(
      (c): Column<TableSelectRow> => ({
        id: c.id,
        header: c.header,
        width: c.width,
        align: c.align,
        sortable: true,
        value: (r) => r.data?.[c.id] ?? '',
        render: (r) => (c.render ? c.render(r) : <span className="tabular-nums text-text-secondary">{r.data?.[c.id] ?? '—'}</span>),
      }),
    ),
    ...(rowActions
      ? [
          {
            id: 'actions',
            header: 'Actions',
            align: 'right' as const,
            width: 88,
            render: (r: TableSelectRow) => (
              <span className="flex justify-end" onClick={(e) => e.stopPropagation()}>
                {rowActions(r)}
              </span>
            ),
          } as Column<TableSelectRow>,
        ]
      : []),
    ...(showRisk
      ? [
          {
            id: 'risk',
            header: 'Risk Score',
            align: 'right' as const,
            sortable: true,
            value: (r: TableSelectRow) => r.risk ?? 0,
            render: (r: TableSelectRow) =>
              renderRisk ? renderRisk(r.risk ?? 0) : (
                <span className="tabular-nums text-text-secondary">{r.risk ?? 0}</span>
              ),
          },
        ]
      : []),
  ];

  const selectedItems = rows
    .filter((r) => sel.includes(r.id))
    .map((r) => ({ id: r.id, label: r.name, sublabel: single ? r.description : undefined }));
  // Naive "+s" produces "policys". Callers whose plural is irregular pass it.
  const plurals = entityPlural ?? `${entity}s`;
  const plural = (n: number) => `${n} ${n === 1 ? entity : plurals} selected`;
  const verb = confirmLabel ?? (single ? 'Select' : 'Add');
  // Nothing to choose from at all — a search box over an empty list is a dead control.
  const noCatalogue = rows.length === 0;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      icon={icon}
      // Extra columns need the room; the selection panel keeps its width either way.
      width={baseExtraColumns.length > 0 || views?.some((v) => v.extraColumns?.length) ? 1000 : 820}
      disablePadding
      footer={
        directPick ? undefined : (
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          {!noCatalogue && (
            <Button
              variant={allowEmpty && sel.length === 0 ? 'danger' : 'primary'}
              disabled={sel.length === 0 && !allowEmpty}
              onClick={() => {
                onApply(sel);
                onClose();
              }}
            >
              {allowEmpty && sel.length === 0 ? (emptyConfirmLabel ?? 'Remove') : verb}
              {!single && sel.length ? ` (${sel.length})` : ''}
            </Button>
          )}
        </>
        )
      }
    >
      {noCatalogue ? (
        // Nothing to pick: no table chrome, no selection — just what is missing and how to fix it.
        <EmptyState
          size="md"
          icon={emptyIcon ?? <InboxOutlined />}
          title={emptyTitle ?? `No ${plurals}`}
          description={emptyMessage ?? `There are no ${plurals} to choose from yet.`}
          action={emptyAction}
        />
      ) : (
      <div className="flex h-full">
        <div className="flex min-w-0 flex-1 flex-col px-6 py-5">
          {views && views.length > 1 && (
            <div className="mb-3 shrink-0">
              <SegmentedControl
                variant="view"
                ariaLabel="Show"
                value={view?.id ?? ''}
                onChange={setViewId}
                options={views.map((v) => ({ value: v.id, label: v.label, count: v.rows.length }))}
              />
            </div>
          )}
          {viewRows.length === 0 ? (
            // An empty view: no search over nothing and no table outline, only what is missing.
            <div className="grid min-h-0 flex-1 place-items-center">
              <EmptyState
                size="md"
                icon={view?.emptyIcon ?? emptyIcon ?? <InboxOutlined />}
                title={view?.emptyTitle ?? `No ${plurals}`}
                description={view?.emptyMessage ?? `There are no ${plurals} here.`}
              />
            </div>
          ) : (
          <>
          <div className="mb-3 w-full max-w-sm shrink-0">
            <Input
              placeholder={`Search ${plurals}`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
            />
          </div>
          <div className="min-h-0 flex-1">
            <DataTable<TableSelectRow>
              layout="fixed"
              columns={columns}
              rows={filtered}
              selectable={!directPick}
              selectionMode={selectionMode}
              selectedIds={sel}
              onSelectionChange={setSel}
              fillHeight
              defaultRowsPerPage={single ? 10 : 25}
              emptyTitle={!q && view?.emptyTitle ? view.emptyTitle : 'No Matches'}
              emptyMessage={!q && view?.emptyMessage ? view.emptyMessage : 'Try a different search.'}
            />
          </div>
          </>
          )}
        </div>
        {!directPick && (
        <div className="w-[280px] shrink-0 border-l border-border px-6 py-5">
          <SelectionPanel
            title="Selected"
            items={selectedItems}
            onRemove={(id) => setSel((prev) => prev.filter((x) => x !== id))}
            onClearAll={() => setSel([])}
            countLabel={single ? () => '1 selected' : plural}
            emptyTitle="Nothing Selected"
            emptyMessage={
              single
                ? `Choose ${articleFor(entity)} ${entity} from the list and it will appear here.`
                : 'Select rows from the list and they will appear here.'
            }
          />
        </div>
        )}
      </div>
      )}
    </Drawer>
  );
}

export default TableSelectDrawer;
