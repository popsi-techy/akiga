'use client';

import * as React from 'react';
import { Tooltip } from '../Tooltip/Tooltip';

/**
 * IconButton — an action shown as a bare icon: no border, a round grey disc on hover.
 *
 * `label` is required. It names the button for a screen reader and is also its tooltip, because an
 * icon says *pencil*, not *what it edits*. Pass a shorter `tooltip` when the full name repeats what
 * is on screen ("Edit" for "Edit Onboarding"), or `false` when the icon opens something at once,
 * as the ⋮ of a Menu does. Menu's own trigger is this component, so the two line up in a row.
 *
 * `tone="danger"` is neutral at rest and red on hover, for a bin. `floating` sets the icon on a white
 * disc with an outline and a shadow, for one that rides on a card's corner or over an edge.
 *
 * A bordered icon beside labelled buttons is `Button iconOnly`. An ✕ that removes or clears is
 * `DismissButton`. A table row's actions are `RowActions` or `CellActions`.
 *
 * A plain button, not MUI's: after a page load MUI's styles come later than ours, so its size,
 * margin and background would win over a `className`. Position it with `className` freely.
 */
export interface IconButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'children' | 'disabled' | 'style'> {
  /** What the button does, Title Case. Accessible name, and the tooltip unless `tooltip` is set. */
  label: string;
  /** An outlined MUI icon; the button sizes it. */
  icon: React.ReactNode;
  /** `xs` 24px, 16px icon · `sm` 28px, 18px icon · `md` 32px, 20px icon. @default 'sm' */
  size?: 'xs' | 'sm' | 'md';
  /** Shorter tooltip text, or `false` for none. @default the label */
  tooltip?: string | false;
  /**
   * `danger` turns red on hover, for an action that deletes or removes. `link` is link blue, for an
   * ⓘ in a line of text that opens details. @default 'neutral'
   */
  tone?: 'neutral' | 'danger' | 'link';
  /** A white disc with an outline and a shadow, for a button that sits on a corner or an edge. */
  floating?: boolean;
  /** Looks unavailable but keeps focus, so its tooltip can still say why (as on Button). */
  disabled?: boolean;
}

/** Written out in full: Tailwind only generates classes it can read whole. */
const SIZE = {
  xs: { box: 'h-6 w-6', glyph: '[&>svg]:!text-[16px]', floating: '[&>svg]:!text-[14px]' },
  sm: { box: 'h-7 w-7', glyph: '[&>svg]:!text-[18px]', floating: '[&>svg]:!text-[16px]' },
  md: { box: 'h-8 w-8', glyph: '[&>svg]:!text-[20px]', floating: '[&>svg]:!text-[18px]' },
} as const;

const TONE = {
  neutral: 'text-icon',
  danger: 'text-icon hover:text-[var(--ds-color-status-danger-fg)] focus-visible:text-[var(--ds-color-status-danger-fg)]',
  link: 'text-text-link',
} as const;

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon, size = 'sm', tooltip, tone = 'neutral', floating = false, disabled = false, onClick, className, ...rest },
  ref,
) {
  const s = SIZE[size];
  const button = (
    <button
      type="button"
      {...rest}
      ref={ref}
      // After `rest`: a Tooltip around this button passes its own text as the name.
      aria-label={label}
      aria-disabled={disabled || undefined}
      onClick={(e) => {
        if (disabled) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        onClick?.(e);
      }}
      className={[
        'inline-grid shrink-0 place-items-center rounded-full p-0 transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        s.box,
        floating ? s.floating : s.glyph,
        disabled ? 'cursor-not-allowed text-text-disabled' : TONE[tone],
        floating ? 'border border-border bg-surface' : disabled ? '' : 'hover:bg-surface-hover',
        floating && !disabled ? `shadow-sm ${tone === 'danger' ? '' : 'hover:text-text-primary'}` : '',
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {icon}
    </button>
  );
  return tooltip === false ? button : <Tooltip title={tooltip ?? label}>{button}</Tooltip>;
});

export default IconButton;
