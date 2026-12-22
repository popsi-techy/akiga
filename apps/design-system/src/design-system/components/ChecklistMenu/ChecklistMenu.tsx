'use client';

import * as React from 'react';
import Popover from '@mui/material/Popover';
import { Checkbox } from '../Checkbox/Checkbox';
import { Button } from '../Button/Button';

/**
 * ChecklistGroups — a grouped list of checkboxes: which of a set are on. ChecklistMenu — the same
 * list in a small panel anchored to a trigger, applied as each box is ticked, or with `staged`,
 * held until Apply (Cancel, Esc or a click outside drops the changes).
 *
 * One list for every "choose what shows" control: the table's Customize Columns
 * (`TableColumnsMenu`, which stages until Apply) and the dashboard's tiles and cards (which apply
 * at once) render the same rows, headings and spacing.
 *
 * Why MUI was insufficient: Popover is the shell only; the grouped, lockable checklist is ours.
 */
export interface ChecklistOption {
  id: string;
  label: string;
  /** Always on; the box is disabled. */
  locked?: boolean;
}

export interface ChecklistGroup {
  heading?: string;
  options: ChecklistOption[];
}

export interface ChecklistGroupsProps {
  groups: ChecklistGroup[];
  isChecked: (id: string) => boolean;
  onToggle: (id: string, checked: boolean) => void;
}

export function ChecklistGroups({ groups, isChecked, onToggle }: ChecklistGroupsProps) {
  return (
    <>
      {groups.map((g, gi) => (
        <div key={g.heading ?? `_${gi}`} className={gi > 0 ? 'mt-1 border-t border-border-subtle pt-2' : 'py-1'}>
          {g.heading ? <p className="px-2 pb-1 text-caption-medium text-text-tertiary">{g.heading}</p> : null}
          {g.options.map((o) => (
            <label
              key={o.id}
              className={['flex items-center gap-2 rounded-md px-2 py-1.5', o.locked ? 'cursor-default' : 'cursor-pointer hover:bg-subtle'].join(' ')}
            >
              <Checkbox
                checked={o.locked || isChecked(o.id)}
                disabled={o.locked}
                onChange={(v) => !o.locked && onToggle(o.id, v)}
                ariaLabel={o.label}
              />
              <span className="min-w-0 flex-1 truncate text-body-sm text-text-primary">{o.label}</span>
            </label>
          ))}
        </div>
      ))}
    </>
  );
}

export interface ChecklistMenuProps extends ChecklistGroupsProps {
  /** The panel's title, also its accessible name. */
  title: string;
  /** Opens the panel; it receives the click. */
  trigger: (props: { onClick: (e: React.MouseEvent<HTMLElement>) => void; open: boolean }) => React.ReactNode;
  /** @default 264 */
  width?: number;
  /**
   * Hold the ticks until Apply, with Cancel and Apply in a footer: for a choice that rearranges the
   * page behind the panel, so it does not reflow on every click. Apply calls `onToggle` once for
   * each box that changed. @default false
   */
  staged?: boolean;
}

export function ChecklistMenu({ title, trigger, width = 264, staged = false, groups, isChecked, onToggle }: ChecklistMenuProps) {
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);
  // Staged: only the boxes changed since the panel opened.
  const [draft, setDraft] = React.useState<Record<string, boolean>>({});
  const changed = Object.entries(draft).filter(([id, v]) => v !== isChecked(id));
  const close = () => {
    setAnchor(null);
    setDraft({});
  };
  const apply = () => {
    changed.forEach(([id, v]) => onToggle(id, v));
    close();
  };
  const list: ChecklistGroupsProps = staged
    ? { groups, isChecked: (id) => (id in draft ? draft[id] : isChecked(id)), onToggle: (id, v) => setDraft((d) => ({ ...d, [id]: v })) }
    : { groups, isChecked, onToggle };
  return (
    <>
      {trigger({ onClick: (e) => setAnchor(e.currentTarget), open: Boolean(anchor) })}
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-label': title,
            sx: {
              marginTop: '6px',
              width,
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
        <div className="border-b border-border px-4 pb-2 pt-3">
          <span className="whitespace-nowrap text-body-sm-medium text-text-primary">{title}</span>
        </div>
        <div className="ds-scroll max-h-[360px] overflow-y-auto px-2 py-2">
          <ChecklistGroups {...list} />
        </div>
        {staged ? (
          <div className="flex justify-end gap-2 border-t border-border px-4 py-3">
            <Button variant="secondary" size="sm" onClick={close}>
              Cancel
            </Button>
            <Button size="sm" disabled={changed.length === 0} onClick={apply}>
              Apply
            </Button>
          </div>
        ) : null}
      </Popover>
    </>
  );
}

export default ChecklistMenu;
