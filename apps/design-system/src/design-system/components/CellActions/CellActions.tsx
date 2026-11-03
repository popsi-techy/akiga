'use client';

import * as React from 'react';
import { Tooltip } from '../Tooltip/Tooltip';

/**
 * CellActions — a value in a table column (a user identity, a manager, a sponsor) with the
 * one or two things you can do to that value, shown only while the row is hovered or a
 * control in it has keyboard focus (ADR-0033).
 *
 * Why not always visible: a pencil or unlink icon on every row repeats down the column and
 * out-shouts the data it sits beside — the column reads as a row of icons. Why not in the
 * Actions menu: the action belongs to this value, so it sits on it, one click away.
 *
 * It works the same in a table cell and in a detail row (InfoRow, role=row): the row's hover
 * reveals the icons, and they sit at the right edge of the value either way.
 *
 * The icons keep their space at rest (invisible, not removed), so the value never shifts
 * when the pointer arrives. Touch screens have no hover, so there they are always shown.
 * A `danger` action (unlink, remove) is neutral at rest and turns red on its own hover.
 * The empty case ("+ Assign Manager", "Link") is not this component: it is a visible link.
 */
export interface CellAction {
  /** Tooltip, e.g. "Unlink User Identity". */
  label: string;
  /** Accessible name that names the row, e.g. "Unlink marcus.lee from Marcus Lee". */
  ariaLabel?: string;
  icon: React.ReactNode;
  onClick: () => void;
  tone?: 'neutral' | 'danger';
}

export interface CellActionsProps {
  /** The value itself — an IdentityCell, a name, an avatar and a name. */
  children: React.ReactNode;
  actions: CellAction[];
}

export function CellActions({ children, actions }: CellActionsProps) {
  return (
    // stopPropagation: an action here must never also open the row.
    // w-full: the actions sit at the cell's right edge in every column, even when a page
    // wraps the cell in its own flex row (which would otherwise shrink this to the value).
    <div className="flex w-full min-w-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
      <div className="min-w-0 flex-1">{children}</div>
      {actions.length > 0 && (
        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 [tr:hover_&]:opacity-100 [[role=row]:hover_&]:opacity-100 [@media(hover:none)]:opacity-100">
          {actions.map((a) => (
            <Tooltip key={a.label} title={a.label}>
              <button
                type="button"
                onClick={a.onClick}
                aria-label={a.ariaLabel ?? a.label}
                className={[
                  'grid h-7 w-7 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
                  a.tone === 'danger' ? 'hover:text-danger' : 'hover:text-text-primary',
                ].join(' ')}
              >
                {a.icon}
              </button>
            </Tooltip>
          ))}
        </div>
      )}
    </div>
  );
}

export default CellActions;
