'use client';

import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { Drawer } from '../Drawer/Drawer';
import { Input } from '../Input/Input';
import { Button } from '../Button/Button';
import { DataTable, type Column } from '../DataTable/DataTable';
import { SelectionPanel } from '../SelectionPanel/SelectionPanel';

export interface TableSelectRow {
  id: string;
  name: string;
  description: string;
  /** Required when `showRisk` is true (default). */
  risk?: number;
  /** Values for `extraColumns`, keyed by the column id. */
  data?: Record<string, string | number>;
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
   * Facts that are not a description and deserve their own column (e.g. a policy's
   * approval-level count). Each reads `row.data[id]`; placed after the description.
   */
  extraColumns?: { id: string; header: string; width?: number; align?: 'left' | 'right' }[];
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
  entity,
  entityPlural,
  rows,
  selectedIds,
  onApply,
  showRisk = true,
  renderRisk,
  selectionMode = 'multiple',
  confirmLabel,
  extraColumns = [],
}: TableSelectDrawerProps) {
  const single = selectionMode === 'single';
  const [sel, setSel] = React.useState<string[]>(selectedIds);
  const [query, setQuery] = React.useState('');

  React.useEffect(() => {
    if (open) {
      setSel(selectedIds);
      setQuery('');
    }
  }, [open, selectedIds]);

  const q = query.trim().toLowerCase();
  const filtered = rows.filter((r) => r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q));

  const columns: Column<TableSelectRow>[] = [
    {
      id: 'name',
      header: nameHeader,
      sortable: true,
      // A fixed share, one line: a name wrapped onto two lines doubles the row height for
      // nothing. Long names truncate; `title` keeps the full name a hover away.
      width: '42%',
      value: (r) => r.name,
      render: (r) => (
        <span title={r.name} className="block truncate text-body-sm-strong text-text-primary">
          {r.name}
        </span>
      ),
    },
    {
      id: 'description',
      header: descriptionHeader,
      sortable: single,
      value: (r) => r.description,
      // One line like the name beside it; the full text is a hover away.
      render: (r) => (
        <span title={r.description} className="block truncate text-text-secondary">
          {r.description}
        </span>
      ),
    },
    ...extraColumns.map(
      (c): Column<TableSelectRow> => ({
        id: c.id,
        header: c.header,
        width: c.width,
        align: c.align,
        sortable: true,
        value: (r) => r.data?.[c.id] ?? '',
        render: (r) => <span className="tabular-nums text-text-secondary">{r.data?.[c.id] ?? '—'}</span>,
      }),
    ),
    ...(showRisk
      ? [
          {
            id: 'risk',
            header: 'Risk score',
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

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      icon={icon}
      width={820}
      disablePadding
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={sel.length === 0}
            onClick={() => {
              onApply(sel);
              onClose();
            }}
          >
            {verb}
            {!single && sel.length ? ` (${sel.length})` : ''}
          </Button>
        </>
      }
    >
      <div className="flex h-full">
        <div className="flex min-w-0 flex-1 flex-col px-6 py-5">
          <div className="mb-4 w-full max-w-sm shrink-0">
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
              selectable
              selectionMode={selectionMode}
              selectedIds={sel}
              onSelectionChange={setSel}
              fillHeight
              defaultRowsPerPage={single ? 10 : 25}
              emptyTitle="No matches"
              emptyMessage="Try a different search."
            />
          </div>
        </div>
        <div className="w-[280px] shrink-0 border-l border-border px-6 py-5">
          <SelectionPanel
            title="Selected"
            items={selectedItems}
            onRemove={(id) => setSel((prev) => prev.filter((x) => x !== id))}
            onClearAll={() => setSel([])}
            countLabel={single ? () => '1 selected' : plural}
            emptyTitle="Nothing selected"
            emptyMessage={
              single
                ? `Choose ${/^[aeiou]/i.test(entity) ? 'an' : 'a'} ${entity} from the list and it’ll appear here.`
                : 'Select rows from the list and they’ll appear here.'
            }
          />
        </div>
      </div>
    </Drawer>
  );
}

export default TableSelectDrawer;
