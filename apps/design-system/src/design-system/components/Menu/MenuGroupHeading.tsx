'use client';

import * as React from 'react';
import ListSubheader from '@mui/material/ListSubheader';
import { spacing } from '../../tokens/tokens';

/**
 * MenuGroupHeading — the one heading a dropdown list uses to group its options (Select's
 * `group`, Combobox's `group`, the canvas "add block" menu). Small uppercase grey type on the
 * menu surface; it sticks to the top while the list scrolls, so the reader always knows which
 * group the rows under it belong to.
 *
 * The options under a heading sit further in than the heading itself (`GROUPED_ITEM_INSET`),
 * so the list reads as heading → its values rather than a flat run of look-alike rows.
 */

/** Left inset of a group heading. */
export const GROUP_HEADING_INSET = spacing[3];
/** Left inset of an option that sits under a group heading — one step in from the heading. */
export const GROUPED_ITEM_INSET = spacing[6];

export interface MenuGroupHeadingProps {
  children: React.ReactNode;
  /** The first heading in the list — tighter top space, since the menu's own padding is above it. */
  first?: boolean;
  /** Stay pinned while the list scrolls. Default true; turn off in a short menu that never scrolls. */
  sticky?: boolean;
  /** Where it pins, in px — below a search row pinned above it. @default 0 */
  top?: number;
}

export function MenuGroupHeading({ children, first = false, sticky = true, top = 0, ...rest }: MenuGroupHeadingProps) {
  return (
    <ListSubheader
      // MUI Select clones its children with click/aria props; pass them through.
      {...rest}
      disableSticky={!sticky}
      className="!bg-surface !text-overline !uppercase !text-text-tertiary"
      sx={{
        lineHeight: '16px',
        pl: GROUP_HEADING_INSET,
        pr: GROUP_HEADING_INSET,
        pt: first ? spacing[2] : spacing[3],
        pb: spacing[1],
        top,
      }}
    >
      {children}
    </ListSubheader>
  );
}

// Headings are not options: keyboard focus skips them, as it does a plain ListSubheader.
(MenuGroupHeading as unknown as { muiSkipListHighlight: boolean }).muiSkipListHighlight = true;

export default MenuGroupHeading;
