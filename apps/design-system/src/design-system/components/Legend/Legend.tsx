'use client';

import * as React from 'react';

/**
 * Legend — a chart's or canvas's key: each mark drawn as it appears, beside what it means. Items
 * wrap on narrow widths, 24px apart in a row and 8px apart between rows.
 */
export interface LegendItem {
  /** The mark exactly as drawn: a `LegendLine`, a swatch, a mini chip. */
  mark: React.ReactNode;
  label: string;
}

export interface LegendProps {
  items: LegendItem[];
  /** Accessible name. @default 'Key' */
  label?: string;
  className?: string;
}

export function Legend({ items, label = 'Key', className = '' }: LegendProps) {
  return (
    <ul aria-label={label} className={`flex flex-wrap items-center gap-x-6 gap-y-2 text-caption text-text-secondary ${className}`}>
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-2">
          <span aria-hidden className="inline-flex shrink-0">
            {it.mark}
          </span>
          {it.label}
        </li>
      ))}
    </ul>
  );
}

/** A connector line as a legend mark: solid, or dashed for a weaker link. */
export function LegendLine({ dashed = false }: { dashed?: boolean }) {
  return (
    <svg width="28" height="8" aria-hidden className="shrink-0">
      <line x1="0" y1="4" x2="28" y2="4" stroke="var(--ds-color-border-strong)" strokeWidth="1.5" strokeDasharray={dashed ? '4 4' : undefined} />
    </svg>
  );
}

export default Legend;
