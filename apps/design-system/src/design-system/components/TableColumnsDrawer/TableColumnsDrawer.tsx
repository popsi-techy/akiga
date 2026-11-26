'use client';

import * as React from 'react';
import ViewColumnOutlined from '@mui/icons-material/ViewColumnOutlined';
import { Drawer } from '../Drawer/Drawer';
import { Button } from '../Button/Button';
import { Checkbox } from '../Checkbox/Checkbox';
import { Input } from '../Input/Input';
import { Tooltip } from '../Tooltip/Tooltip';
import SearchOutlined from '@mui/icons-material/SearchOutlined';

export interface TableColumnOption {
  id: string;
  label: string;
  /** Always shown; checkbox disabled. */
  locked?: boolean;
  /** Group heading in the list — "Attributes", "Custom attributes". */
  group?: string;
}

export interface TableColumnsDrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  options: TableColumnOption[];
  /** Option ids that are currently visible (excluding locked columns is fine — they are forced on). */
  visibleIds: string[];
  onApply: (visibleIds: string[]) => void;
}

/**
 * TableColumnsDrawer — pick which columns a list shows.
 *
 * Staged like FilterDrawer: toggles apply only on Apply. Locked options stay on and
 * cannot be turned off — normally the name and actions columns.
 */
export function TableColumnsDrawer({
  open,
  onClose,
  title = 'Customize Columns',
  subtitle = 'Choose which columns appear in the table. Your choice is saved on this browser.',
  options,
  visibleIds,
  onApply,
}: TableColumnsDrawerProps) {
  const [staged, setStaged] = React.useState<string[]>(visibleIds);
  const [query, setQuery] = React.useState('');

  React.useEffect(() => {
    if (open) {
      setStaged(visibleIds);
      setQuery('');
    }
  }, [open, visibleIds]);

  const locked = new Set(options.filter((o) => o.locked).map((o) => o.id));
  const q = query.trim().toLowerCase();
  const filtered = options.filter(
    (o) => !q || o.label.toLowerCase().includes(q) || o.group?.toLowerCase().includes(q),
  );

  const groups = [...new Set(filtered.map((o) => o.group ?? ''))];

  const toggle = (id: string) => {
    if (locked.has(id)) return;
    setStaged((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const apply = () => {
    const selectable = options.filter((o) => !o.locked).map((o) => o.id);
    const next = selectable.filter((id) => staged.includes(id));
    onApply(next);
    onClose();
  };

  const visibleCount = options.filter((o) => o.locked || staged.includes(o.id)).length;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      width={420}
      footer={
        <div className="flex w-full items-center justify-between gap-4">
          <span className="text-body-sm text-text-secondary">{visibleCount} columns visible</span>
          <div className="flex shrink-0 gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" onClick={apply}>
              Apply
            </Button>
          </div>
        </div>
      }
    >
      <div className="mb-4">
        <Input
          size="sm"
          placeholder="Search columns"
          aria-label="Search columns"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
        />
      </div>
      <ul className="flex flex-col gap-4">
        {groups.map((group) => {
          const items = filtered.filter((o) => (o.group ?? '') === group);
          if (items.length === 0) return null;
          return (
            <li key={group || '_default'}>
              {group ? <p className="mb-2 text-caption-medium text-text-secondary">{group}</p> : null}
              <ul className="flex flex-col gap-1">
                {items.map((opt) => {
                  const on = opt.locked || staged.includes(opt.id);
                  return (
                    <li key={opt.id}>
                      <label
                        className={[
                          'flex cursor-pointer items-center gap-3 rounded-md px-2 py-2',
                          opt.locked ? 'cursor-default' : 'hover:bg-subtle',
                        ].join(' ')}
                      >
                        <Checkbox
                          checked={on}
                          disabled={opt.locked}
                          onChange={() => toggle(opt.id)}
                          ariaLabel={opt.label}
                        />
                        <span className="min-w-0 flex-1 text-body-sm text-text-primary">{opt.label}</span>
                        {opt.locked ? (
                          <span className="shrink-0 text-caption text-text-tertiary">Always shown</span>
                        ) : null}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
      {filtered.length === 0 && (
        <p className="py-8 text-center text-body-sm text-text-secondary">No columns match your search.</p>
      )}
    </Drawer>
  );
}

/**
 * Opens the columns drawer. Put it in the actions column's header (`Column.headerAction`),
 * where the table's own chrome is — the word "Actions" says nothing a row's ⋮ does not.
 */
export function TableColumnsButton({ onClick }: { onClick: () => void }) {
  return (
    <Tooltip title="Customize Columns">
      <Button
        variant="tertiary"
        size="xs"
        iconOnly
        aria-label="Customize Columns"
        onClick={onClick}
        sx={{ my: '-4px' }}
      >
        <ViewColumnOutlined sx={{ fontSize: 18 }} />
      </Button>
    </Tooltip>
  );
}