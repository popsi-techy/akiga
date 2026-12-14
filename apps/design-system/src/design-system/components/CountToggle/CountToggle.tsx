'use client';

import * as React from 'react';

/**
 * CountToggle — a round count that shows or hides what it counts, e.g. the next level of a graph.
 *
 * Its height is 24px (`md`) or 20px (`sm`). A pill keeps the count centred at any width: the
 * minimum width equals the height, so a single digit is a circle.
 *
 * Its four looks:
 * - **closed:** outlined;
 * - **open:** brand fill;
 * - **dashed:** a link that grants nothing, e.g. dependencies (`variant="dashed"`), with a brand
 *   tint when open;
 * - **tooMany:** too many to show; the count stays, dashed and grey, and the label says where to
 *   read them instead.
 *
 * Position it with `className`: on a canvas it usually sits centred on a card's edge.
 */
export interface CountToggleProps {
  count: number;
  open: boolean;
  onToggle: () => void;
  /** Accessible name and tooltip, e.g. "Show 3 children of Admin". Describe the result. */
  label: string;
  /** @default 'solid' */
  variant?: 'solid' | 'dashed';
  /** @default 'md' */
  size?: 'sm' | 'md';
  /** A small icon before the count, e.g. a link icon for dependencies (12px). */
  icon?: React.ReactNode;
  /** Too many to show: the toggle does nothing and says where to look instead. */
  tooMany?: boolean;
  /** Draw the look only, as a non-interactive mark, e.g. in a `Legend`. */
  decorative?: boolean;
  className?: string;
}

export function CountToggle({ count, open, onToggle, label, variant = 'solid', size = 'md', icon, tooMany = false, decorative = false, className = '' }: CountToggleProps) {
  const look = tooMany
    ? 'cursor-help border-dashed border-border-strong bg-surface text-text-secondary'
    : variant === 'dashed'
      ? `border-dashed ${open ? 'border-brand bg-brand-subtle text-brand' : 'border-border-strong bg-surface text-text-primary hover:bg-surface-hover'}`
      : open
        ? 'border-brand bg-brand text-brand-on'
        : 'border-border-strong bg-surface text-text-primary hover:bg-surface-hover';
  const classes = [
    'inline-flex items-center justify-center gap-0.5 rounded-pill border text-caption-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
    size === 'md' ? 'h-6 min-w-6 px-1.5' : 'h-5 min-w-5 px-1.5',
    look,
    className,
  ].join(' ');
  if (decorative)
    return (
      <span aria-hidden className={classes}>
        {icon}
        {count.toLocaleString('en-US')}
      </span>
    );
  return (
    <button
      type="button"
      aria-expanded={tooMany ? undefined : open}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        if (!tooMany) onToggle();
      }}
      className={classes}
    >
      {icon}
      {count.toLocaleString('en-US')}
    </button>
  );
}

export default CountToggle;
