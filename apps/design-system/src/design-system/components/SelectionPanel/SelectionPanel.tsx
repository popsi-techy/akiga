'use client';

import * as React from 'react';
import { DismissButton } from '../DismissButton/DismissButton';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import HighlightAltOutlined from '@mui/icons-material/HighlightAltOutlined';
import { Tooltip } from '../Tooltip/Tooltip';

/**
 * SelectionPanel — the "what you've selected" side panel used inside selection
 * drawers (e.g. Add Owners, Select Accounts). Shows a count + Clear all, a
 * removable chip per selected item, and an empty state when nothing is selected.
 * Pair it with a `DataTable` using controlled `selectedIds`.
 *
 * With `groups`, items sit under what they belong to (entitlements under their application): each
 * group collapses, shows its count and can be removed whole (ADR-0089).
 *
 * With `groups` and `split`, the panel is cut into one part per kind of pick, top to bottom (New
 * Access above, Extensions below): each part has its own heading, count, Clear and scroll, and keeps
 * its place when empty, so the reader always sees both kinds.
 */
export interface SelectionItem {
  id: string;
  label: React.ReactNode;
  sublabel?: React.ReactNode;
  icon?: React.ReactNode;
  /** The `SelectionGroup` this item sits under. Needed when the panel has `groups`. */
  groupId?: string;
  /** A setting that belongs to this item, under its label, e.g. how long the access lasts. */
  control?: React.ReactNode;
}

export interface SelectionGroup {
  id: string;
  label: string;
  /** The group's mark, e.g. an application's logo. Items under it then need no icon of their own. */
  icon?: React.ReactNode;
}

export interface SelectionPanelProps {
  title: string;
  items: SelectionItem[];
  /** Shows items under these groups, in this order. A group with no items is left out. */
  groups?: SelectionGroup[];
  /** With `groups`: one part per group, stacked, each taking an equal share of the height. */
  split?: boolean;
  /** Removes every item in a group. Without it a group has no remove button. */
  onRemoveGroup?: (id: string) => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
  /** Builds the "N X selected" line. Defaults to "N selected". */
  countLabel?: (n: number) => string;
  emptyTitle?: string;
  emptyMessage?: string;
}

export function SelectionPanel({
  title,
  items,
  groups,
  split = false,
  onRemoveGroup,
  onRemove,
  onClearAll,
  countLabel,
  emptyTitle = 'Nothing Selected Yet',
  emptyMessage = 'Select items from the list and they will appear here.',
}: SelectionPanelProps) {
  const n = items.length;
  // Only what was closed is held, so a group added later starts open.
  const [closed, setClosed] = React.useState<string[]>([]);
  const baseId = React.useId();

  return (
    <div className="flex h-full flex-col">
      <h3 className="mb-3 shrink-0 text-h5 text-text-primary">{title}</h3>

      {n === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-subtle text-icon">
            <HighlightAltOutlined sx={{ fontSize: 24 }} />
          </span>
          <div className="text-body-strong text-text-primary">{emptyTitle}</div>
          <p className="max-w-[220px] text-caption leading-5 text-text-secondary">{emptyMessage}</p>
        </div>
      ) : (
        <>
          <div className="mb-3 flex shrink-0 items-center justify-between border-b border-border pb-3">
            <span className="text-body-sm text-text-secondary">
              {countLabel ? countLabel(n) : `${n} selected`}
            </span>
            <button
              type="button"
              onClick={onClearAll}
              className="text-body-sm-strong text-text-link hover:underline"
            >
              Clear All
            </button>
          </div>

          {split && groups ? (
            <div className="flex min-h-0 flex-1 flex-col divide-y divide-border">
              {groups.map((g) => {
                const own = items.filter((item) => item.groupId === g.id);
                return (
                  <section key={g.id} aria-label={g.label} className="flex min-h-0 flex-1 flex-col py-3 first:pt-0 last:pb-0">
                    <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-body-sm-strong text-text-primary">
                        {g.label} <span className="font-normal tabular-nums text-text-secondary">({own.length})</span>
                      </span>
                      {onRemoveGroup && own.length > 0 ? (
                        <button type="button" onClick={() => onRemoveGroup(g.id)} className="shrink-0 text-body-sm-strong text-text-link hover:underline">
                          Clear
                        </button>
                      ) : null}
                    </div>
                    {own.length === 0 ? (
                      <p className="text-caption text-text-secondary">None selected.</p>
                    ) : (
                      <div className="ds-scroll min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
                        {own.map((item) => (
                          <div key={item.id} className="rounded-md bg-subtle px-3 py-2">
                            <SelectionRow item={item} onRemove={onRemove} />
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          ) : (
          <div className="ds-scroll flex-1 space-y-2 overflow-y-auto pr-0.5">
            {groups
              ? groups.map((g) => {
                  const own = items.filter((item) => item.groupId === g.id);
                  if (own.length === 0) return null;
                  const open = !closed.includes(g.id);
                  const bodyId = `${baseId}-${g.id}`;
                  return (
                    <section key={g.id} aria-label={g.label} className="overflow-hidden rounded-lg border border-border bg-surface">
                      <div className="flex items-center gap-2 bg-subtle py-2 pl-2 pr-2">
                        <button
                          type="button"
                          aria-expanded={open}
                          aria-controls={bodyId}
                          onClick={() => setClosed((c) => (open ? [...c, g.id] : c.filter((id) => id !== g.id)))}
                          className="flex min-w-0 flex-1 items-center gap-2 rounded-md p-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                        >
                          <ExpandMoreRounded
                            sx={{ fontSize: 18 }}
                            className={`shrink-0 text-icon transition-transform ${open ? '' : '-rotate-90'}`}
                            aria-hidden
                          />
                          {g.icon}
                          <span className="min-w-0 truncate text-body-sm-strong text-text-primary">{g.label}</span>
                          <span className="shrink-0 text-body-sm tabular-nums text-text-secondary">({own.length})</span>
                        </button>
                        {onRemoveGroup ? (
                          <Tooltip title="Remove All">
                            <DismissButton onClick={() => onRemoveGroup(g.id)} ariaLabel={`Remove all from ${g.label}`} />
                          </Tooltip>
                        ) : null}
                      </div>
                      {/* A line under the group's name and between picks; the outline closes the group. */}
                      {open ? (
                        <ul id={bodyId} className="divide-y divide-border border-t border-border">
                          {own.map((item) => (
                            <li key={item.id} className="py-3 pl-3 pr-2">
                              <SelectionRow item={item} onRemove={onRemove} />
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </section>
                  );
                })
              : items.map((item) => (
                  <div key={item.id} className="rounded-md bg-subtle px-3 py-2">
                    <SelectionRow item={item} onRemove={onRemove} />
                  </div>
                ))}
          </div>
          )}
        </>
      )}
    </div>
  );
}

function SelectionRow({ item, onRemove }: { item: SelectionItem; onRemove: (id: string) => void }) {
  return (
    <>
      <div className="flex items-center gap-2.5">
        {item.icon}
        <div className="min-w-0 flex-1">
          <div className="truncate text-body-sm text-text-primary" title={typeof item.label === 'string' ? item.label : undefined}>
            {item.label}
          </div>
          {item.sublabel && <div className="truncate text-caption text-text-secondary">{item.sublabel}</div>}
        </div>
        <DismissButton
          onClick={() => onRemove(item.id)}
          ariaLabel={`Remove ${typeof item.label === 'string' ? item.label : 'item'}`}
        />
      </div>
      {item.control ? <div className="mt-1.5 pr-1">{item.control}</div> : null}
    </>
  );
}

export default SelectionPanel;
