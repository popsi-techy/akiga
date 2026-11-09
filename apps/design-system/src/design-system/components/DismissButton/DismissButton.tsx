'use client';

import * as React from 'react';
import CloseRounded from '@mui/icons-material/CloseRounded';

/**
 * DismissButton — the one ✕ that removes or clears something: an item from a selection,
 * the selection itself, a picked value.
 *
 * A bare ✕ at rest; on hover and focus a round grey disc appears behind it, which is what
 * tells the reader it is its own target. The disc is the hit area: 24px (`sm`) meets WCAG
 * 2.5.8's minimum target, 32px (`md`) sits in a 32px+ toolbar.
 *
 * `ariaLabel` is required and names what goes — "Remove Alice Brown", "Clear Selection" —
 * because an icon says "close", not what is closed.
 *
 * Not for closing a Drawer, Modal or Dialog (those own their close button), and not for
 * deleting a record (a bin, with a danger hover). A ✕ drawn inside a larger control that
 * toggles as a whole (QuickFilter's active chip) is decoration, not this: a button cannot
 * sit inside a button.
 */
export interface DismissButtonProps {
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  /** What is removed or cleared, e.g. "Remove Alice Brown". Required. */
  ariaLabel: string;
  /** `sm` 24px target, 16px icon · `md` 32px target, 18px icon. @default 'sm' */
  size?: 'sm' | 'md';
  disabled?: boolean;
  className?: string;
}

const SIZES = {
  sm: { box: 'h-6 w-6', icon: 16 },
  md: { box: 'h-8 w-8', icon: 18 },
} as const;

export const DismissButton = React.forwardRef<HTMLButtonElement, DismissButtonProps>(function DismissButton(
  { onClick, ariaLabel, size = 'sm', disabled, className },
  ref,
) {
  const s = SIZES[size];
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      disabled={disabled}
      className={[
        'grid shrink-0 place-items-center rounded-full text-icon transition-colors',
        'hover:bg-surface-hover hover:text-text-primary',
        'focus-visible:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        'disabled:cursor-not-allowed disabled:text-text-disabled disabled:hover:bg-transparent',
        s.box,
        className ?? '',
      ].join(' ')}
    >
      <CloseRounded sx={{ fontSize: s.icon }} aria-hidden />
    </button>
  );
});

export default DismissButton;
