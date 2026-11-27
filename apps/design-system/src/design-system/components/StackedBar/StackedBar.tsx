'use client';

import * as React from 'react';
import { Tooltip } from '../Tooltip/Tooltip';

/**
 * StackedBar — how one whole splits into parts, as a single full-width bar with a legend of
 * counts under it ("● 2 Evidenced  ● 3 Partial"). For a headline proportion where a donut
 * would take too much height: a readiness card, a coverage summary.
 *
 * Segments keep a 2px surface gap between them, the ends are rounded, and each segment has a
 * tooltip with its count and share. Zero-value segments are left out of the bar but stay in
 * the legend, so the reader sees that the state exists and is empty.
 */
export interface StackedBarSegment {
  label: string;
  value: number;
  /** A CSS colour, normally a status fill token. */
  color: string;
}

export interface StackedBarProps {
  segments: StackedBarSegment[];
  /** Accessible summary of the whole bar. */
  ariaLabel: string;
  /** @default 'md' */
  size?: 'sm' | 'md';
  /** Show the counts legend under the bar. @default true */
  legend?: boolean;
  className?: string;
}

export function StackedBar({ segments, ariaLabel, size = 'md', legend = true, className }: StackedBarProps) {
  const total = segments.reduce((n, s) => n + s.value, 0);
  const shown = segments.filter((s) => s.value > 0);
  return (
    <div className={className}>
      <div
        role="img"
        aria-label={ariaLabel}
        className={['flex w-full gap-0.5 overflow-hidden rounded-pill bg-subtle', size === 'sm' ? 'h-1' : 'h-2.5'].join(' ')}
      >
        {shown.map((s) => (
          <Tooltip key={s.label} title={`${s.label}: ${s.value} (${Math.round((s.value / total) * 100)}%)`}>
            <span
              // Every segment is its own pill, so the breaks between them read as rounded ends.
              className="h-full rounded-pill transition-opacity hover:opacity-80"
              style={{ width: `${(s.value / total) * 100}%`, background: s.color }}
            />
          </Tooltip>
        ))}
      </div>
      {legend && (
        <ul className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5">
          {segments.map((s) => (
            <li key={s.label} className="flex items-center gap-1.5 text-body-sm text-text-secondary">
              <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} />
              <span className="font-emphasis tabular-nums text-text-primary">{s.value}</span>
              {s.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default StackedBar;
