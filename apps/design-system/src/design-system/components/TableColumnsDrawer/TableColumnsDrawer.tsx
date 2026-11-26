'use client';

import { Tooltip } from '../Tooltip/Tooltip';
import * as React from 'react';
import ViewColumnOutlined from '@mui/icons-material/ViewColumnOutlined';
import { Drawer } from '../Drawer/Drawer';
import { Button } from '../Button/Button';
import { Checkbox } from '../Checkbox/Checkbox';
import { Input } from '../Input/Input';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import Popover from '@mui/material/Popover';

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
    const next = appendNew(visibleIds, staged, selectable);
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

export interface TableColumnsMenuProps {
  options: TableColumnOption[];
  /** Option ids that are currently visible. Locked options are always on. */
  visibleIds: string[];
  /** Called on Apply with the chosen ids, in catalog order. */
  onChange: (visibleIds: string[]) => void;
  /** The list's default columns. When given, the menu offers a reset to them. */
  defaultIds?: string[];
}

const SEARCH_FROM = 8;

/** The kept columns in their current order, then each newly checked one at the end. */
function appendNew(current: string[], staged: string[], selectable: string[]): string[] {
  const kept = current.filter((id) => staged.includes(id) && selectable.includes(id));
  const added = staged.filter((id) => !current.includes(id) && selectable.includes(id));
  return [...kept, ...added];
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

/**
 * TableColumnsMenu — the columns button and a dropdown anchored to it.
 *
 * Staged like the drawer: checks, and Reset (to the default columns), change nothing until Apply; Cancel
 * or clicking away leaves the table as it was. Put it in the actions column's header
 * (`Column.headerAction`).
 */
export function TableColumnsMenu({ options, visibleIds, onChange, defaultIds }: TableColumnsMenuProps) {
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);
  const [query, setQuery] = React.useState('');
  const [staged, setStaged] = React.useState<string[]>(visibleIds);
  const open = Boolean(anchor);
  const close = () => setAnchor(null);

  const q = query.trim().toLowerCase();
  const filtered = options.filter((o) => !q || o.label.toLowerCase().includes(q) || o.group?.toLowerCase().includes(q));
  // Columns that are always on get their own heading first, instead of a note on every row.
  const groupOf = (o: TableColumnOption) => (o.locked ? 'Always Shown' : o.group ?? '');
  const groups = [...new Set(filtered.map(groupOf))];
  const selectable = options.filter((o) => !o.locked).map((o) => o.id);
  const toggle = (id: string) =>
    setStaged((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const apply = () => {
    // Columns already shown keep their place; a newly added one goes on the end, in the order checked.
    // A reset to the defaults comes back in the default order.
    onChange(defaultIds && sameSet(staged, defaultIds) ? defaultIds : appendNew(visibleIds, staged, selectable));
    close();
  };

  return (
    <>
      <TableColumnsButton
        active={open}
        onClick={(e) => {
          setQuery('');
          setStaged(visibleIds);
          setAnchor(e.currentTarget);
        }}
      />
      <Popover
        open={open}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-label': 'Customize Columns',
            sx: {
              marginTop: '6px',
              width: 280,
              maxWidth: 'calc(100vw - 32px)',
              borderRadius: 'var(--ds-radius-lg)',
              border: '1px solid var(--ds-color-border-default)',
              boxShadow: 'var(--ds-elevation-md)',
              outline: 'none',
              overflow: 'hidden',
            },
          } as object,
        }}
      >
        <div className="border-b border-border px-3 pb-2 pt-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="whitespace-nowrap text-body-sm-medium text-text-primary">Customize Columns</span>
            {defaultIds ? (
              <Button
                variant="tertiary"
                size="xs"
                disabled={sameSet(staged, defaultIds)}
                onClick={() => setStaged(defaultIds)}
                aria-label="Reset to default columns"
                sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                Reset
              </Button>
            ) : null}
          </div>
          {options.length > SEARCH_FROM ? (
            <div className="mt-2">
              <Input
                size="sm"
                autoFocus
                placeholder="Search columns"
                aria-label="Search columns"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
          ) : null}
        </div>
        <div className="ds-scroll max-h-[240px] overflow-y-auto px-2 py-2">
          {groups.map((group) => {
            const items = filtered.filter((o) => groupOf(o) === group);
            return (
              <div key={group || '_default'} className="py-1">
                {group ? <p className="px-2 pb-1 text-caption-medium text-text-tertiary">{group}</p> : null}
                {items.map((opt) => (
                  <label
                    key={opt.id}
                    className={[
                      'flex items-center gap-2 rounded-md px-2 py-1.5',
                      opt.locked ? 'cursor-default' : 'cursor-pointer hover:bg-subtle',
                    ].join(' ')}
                  >
                    <Checkbox
                      checked={opt.locked || staged.includes(opt.id)}
                      disabled={opt.locked}
                      onChange={() => !opt.locked && toggle(opt.id)}
                      ariaLabel={opt.label}
                    />
                    <span className="min-w-0 flex-1 truncate text-body-sm text-text-primary">{opt.label}</span>
                  </label>
                ))}
              </div>
            );
          })}
          {filtered.length === 0 && (
            <p className="py-6 text-center text-body-sm text-text-secondary">No columns match your search.</p>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3">
          <Button variant="secondary" size="sm" onClick={close}>
            Cancel
          </Button>
          <Button size="sm" disabled={sameSet(staged, visibleIds)} onClick={apply}>
            Apply
          </Button>
        </div>
      </Popover>
    </>
  );
}

/**
 * The columns icon button. `TableColumnsMenu` renders it with its dropdown; use it alone only
 * to open a `TableColumnsDrawer`.
 */
export function TableColumnsButton({
  onClick,
  active = false,
}: {
  onClick: (e: React.MouseEvent<HTMLElement>) => void;
  /** Its menu is open. */
  active?: boolean;
}) {
  // An outlined icon button: the outline says it can be pressed, the tooltip says what it opens.
  return (
    <Tooltip title={active ? '' : 'Customize Columns'}>
      <Button
        variant="secondary"
        size="xs"
        iconOnly
        aria-label="Customize Columns"
        aria-haspopup="dialog"
        aria-expanded={active}
        onClick={onClick}
        sx={{ my: '-4px' }}
      >
        <ViewColumnOutlined sx={{ fontSize: 18 }} />
      </Button>
    </Tooltip>
  );
}
