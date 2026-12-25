'use client';

import * as React from 'react';
import MuiPopover from '@mui/material/Popover';

/**
 * Popover — a small panel that opens under the control that was clicked: a schedule to set, a date
 * to pick, the notifications. It closes on Escape and on a click outside, and focus returns to the
 * control.
 *
 * The panel owns its border, corner, shadow and gap from the control; the content owns its padding.
 * It is a flex column, so a `ds-scroll min-h-0 flex-1 overflow-y-auto` region inside scrolls between
 * a fixed header and footer once `maxHeight` is reached.
 *
 * A list of actions or choices is `Menu`. Words on hover are `Tooltip` or `InfoTip`. Filters are
 * `FilterPopover`. More than one short group of fields belongs in a Modal or Drawer.
 */
export interface PopoverProps {
  /** The control it opens from. The popover is open while this is set. */
  anchorEl: HTMLElement | null;
  onClose: () => void;
  /** Names the panel for assistive tech, e.g. "Sync Schedule". */
  ariaLabel: string;
  /** Which edge of the control the panel lines up with. @default 'end' */
  align?: 'start' | 'end';
  /** Width in px. By default the panel fits its content. */
  width?: number;
  /** Tallest the panel gets, in px; it always stays inside the window. */
  maxHeight?: number;
  children: React.ReactNode;
}

export function Popover({ anchorEl, onClose, ariaLabel, align = 'end', width, maxHeight, children }: PopoverProps) {
  const horizontal = align === 'end' ? 'right' : 'left';
  return (
    <MuiPopover
      open={Boolean(anchorEl)}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal }}
      transformOrigin={{ vertical: 'top', horizontal }}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-label': ariaLabel,
          sx: {
            marginTop: '6px',
            width,
            maxWidth: 'calc(100vw - 32px)',
            maxHeight: maxHeight ? `min(${maxHeight}px, calc(100vh - 96px))` : undefined,
            display: 'flex',
            flexDirection: 'column',
            border: '1px solid var(--ds-color-border-default)',
            // MUI focuses the panel on open; the ring is for keyboard focus inside, not the panel.
            '&, &:focus-visible': { outline: 'none', borderRadius: 'var(--ds-radius-md)', boxShadow: 'var(--ds-elevation-md)' },
          },
        },
      }}
    >
      {children}
    </MuiPopover>
  );
}

export default Popover;
