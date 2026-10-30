'use client';

import * as React from 'react';
import { Tooltip } from '../Tooltip/Tooltip';

/**
 * ColumnChart — a vertical column chart for one measure over ordered steps (no chart library).
 *
 * The third chart beside `BarChart` and `DonutChart`, for the question neither answers: **how did
 * this move over time**. Bar ranks named things (so it runs horizontal, to keep names readable);
 * this plots a sequence — days of a week, hours of a day — where the labels are short and the
 * left-to-right order *is* the meaning. Sorting it would destroy it, so it never sorts.
 *
 * Columns rather than a line: at seven to fourteen points a column per step is read exactly, each
 * one is its own hover target, and there is no interpolated segment implying values between days
 * that were never measured.
 *
 * Built from divs, like `BarChart`: labels stay real text, and each column is a focusable target
 * whose tooltip states the value — the chart is readable without a pointer.
 */
export interface ColumnDatum {
  /** The step, short: "Mon", "09:00", "Wk 32". */
  label: string;
  value: number;
}

export interface ColumnChartProps {
  columns: ColumnDatum[];
  /** One series, one colour. A CSS colour — pass a token. @default chart series 1 */
  color?: string;
  /** Plot height in px, excluding the step labels. @default 180 */
  height?: number;
  /** What the value counts, for the tooltip: "API calls". */
  unit?: string;
  /** Accessible name for the chart. */
  ariaLabel?: string;
}

/** The smallest "nice" number (1, 2, 2.5, 5 × 10ⁿ) at or above `v`, so gridlines land on round values. */
function niceCeiling(v: number): number {
  if (v <= 0) return 1;
  const exp = Math.floor(Math.log10(v));
  const base = 10 ** exp;
  for (const step of [1, 2, 2.5, 5, 10]) if (step * base >= v) return step * base;
  return 10 * base;
}

/** Axis labels short: 5,000 → "5K". */
function compact(n: number): string {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${+(n / 1_000).toFixed(1)}K`;
  return String(n);
}

const GRIDLINES = 4;

export function ColumnChart({ columns, color = 'var(--ds-color-chart-series1)', height = 180, unit, ariaLabel }: ColumnChartProps) {
  if (columns.length === 0) {
    return <p className="text-body-sm text-text-tertiary">Nothing to plot in this period.</p>;
  }
  const ceiling = niceCeiling(Math.max(...columns.map((c) => c.value)));
  const ticks = Array.from({ length: GRIDLINES + 1 }, (_, i) => (ceiling / GRIDLINES) * (GRIDLINES - i));

  return (
    <figure className="m-0" aria-label={ariaLabel}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        {/* Axis: values on the gridlines, recessive. */}
        <div className="relative" style={{ height }} aria-hidden>
          {/* Every label, invisible and stacked in one grid cell, sizes the axis column to the
              widest — the real labels are positioned absolutely on their gridlines and would
              otherwise give it no width. (Widest, not longest: "500" outruns "1.5K".) */}
          <span className="invisible grid text-caption tabular-nums">
            {ticks.map((t) => (
              <span key={t} className="[grid-area:1/1]">
                {compact(t)}
              </span>
            ))}
          </span>
          {ticks.map((t, i) => (
            <span
              key={t}
              className="absolute right-0 -translate-y-1/2 text-caption tabular-nums text-text-tertiary"
              style={{ top: `${(i / GRIDLINES) * 100}%` }}
            >
              {compact(t)}
            </span>
          ))}
        </div>
        <div className="relative" style={{ height }}>
          {/* Gridlines behind the columns; the baseline is the one solid rule. */}
          {ticks.map((t, i) => (
            <span
              key={t}
              aria-hidden
              className={['absolute inset-x-0 h-px', i === GRIDLINES ? 'bg-border' : 'bg-border-subtle'].join(' ')}
              style={{ top: `${(i / GRIDLINES) * 100}%` }}
            />
          ))}
          <ul className="relative flex h-full items-end gap-2">
            {columns.map((c) => {
              const share = (c.value / ceiling) * 100;
              return (
                <li key={c.label} className="flex h-full min-w-0 flex-1 justify-center">
                  <Tooltip title={`${c.label} · ${c.value.toLocaleString()}${unit ? ` ${unit}` : ''}`}>
                    {/* The whole column height is the hover target, not just the bar: a short
                        bar is still easy to point at. */}
                    <span
                      tabIndex={0}
                      aria-label={`${c.label}: ${c.value.toLocaleString()}${unit ? ` ${unit}` : ''}`}
                      className="group flex h-full w-full max-w-10 items-end rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                    >
                      <span
                        className="block w-full rounded-t-[4px] opacity-90 transition-opacity group-hover:opacity-100"
                        // A nonzero value always shows; zero draws nothing rather than a stub.
                        style={{ height: c.value === 0 ? 0 : `max(2px, ${share}%)`, background: color }}
                      />
                    </span>
                  </Tooltip>
                </li>
              );
            })}
          </ul>
        </div>
        <span aria-hidden />
        <ul className="mt-2 flex gap-2" aria-hidden>
          {columns.map((c) => (
            <li key={c.label} className="min-w-0 flex-1 truncate text-center text-caption text-text-tertiary">
              {c.label}
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}

export default ColumnChart;
