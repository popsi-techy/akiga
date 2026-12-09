'use client';

import * as React from 'react';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import MoreVert from '@mui/icons-material/MoreVert';
import { Menu } from '../Menu/Menu';
import { ViewDetailsButton } from '../ViewDetailsButton/ViewDetailsButton';

/**
 * The two things a table row usually offers: see it, or take it out.
 *
 * Why MUI was insufficient: a Menu (kebab) holding one or two items charges a
 * click to discover how little was in it, and it hides the row's most useful
 * affordance — the details — because those read as information rather than as
 * an action. Both on the surface costs one click each and the row stops being
 * a mystery. A kebab still earns its place at four or five actions, or where
 * the actions are rare enough that surfacing them would out-shout the data.
 *
 * Read before write: details first, remove last, so the destructive one is
 * furthest from where the eye lands and closest to the row's edge. Neither is
 * coloured at rest — `icon.subtle` for both — because a row of red bins reads
 * as a warning about the data rather than as something you may do to it.
 * Remove finds its danger colour on hover, at the point the pointer has
 * committed to it.
 *
 * Both carry a tooltip *and* an `aria-label` naming the row, since an icon
 * alone says "info" without saying what about, and a screen-reader list of
 * eight identical "Remove" buttons is not navigable.
 */
export interface RowActionsProps {
  /**
   * Omit when the row's first column already links to the same details page:
   * a second way to the same place only adds noise. Both `onInfo` and
   * `infoLabel` must be given for the button to show.
   */
  onInfo?: () => void;
  /** Names the row, e.g. `View details for AdministratorAccess`. */
  infoLabel?: string;
  infoTooltip?: string;
  onRemove: () => void;
  /** Names the row, e.g. `Remove AdministratorAccess`. */
  removeLabel: string;
  removeTooltip?: string;
}

export function RowActions({
  onInfo,
  infoLabel,
  infoTooltip = 'View Details',
  onRemove,
  removeLabel,
  removeTooltip = 'Remove',
}: RowActionsProps) {
  const base =
    'rounded-md p-1 text-icon-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle';
  return (
    <div className="flex items-center justify-end gap-0.5">
      {onInfo && infoLabel ? <ViewDetailsButton onClick={onInfo} label={infoLabel} tooltip={infoTooltip} /> : null}
      {/*
        Remove sits behind the kebab, not as a bare bin beside Info: the destructive action
        is one deliberate step away from the harmless one, and a row of bins reads as a
        delete-everything control. The menu item keeps the specific wording ("Remove owner").
      */}
      <Menu
        ariaLabel={removeLabel.replace(/^Remove /, 'More actions for ')}
        items={[
          {
            label: removeTooltip,
            icon: <DeleteOutline sx={{ fontSize: 18 }} />,
            danger: true,
            onClick: onRemove,
          },
        ]}
        trigger={
          <button
            type="button"
            onClick={(e) => e.stopPropagation()}
            aria-label={removeLabel.replace(/^Remove /, 'More actions for ')}
            className={`${base} hover:bg-surface-hover hover:text-text-primary`}
          >
            <MoreVert sx={{ fontSize: 18 }} />
          </button>
        }
      />
    </div>
  );
}

export default RowActions;
