import * as React from 'react';
import Link from 'next/link';

/**
 * DonutChart — a lightweight SVG donut (no chart library). Segments are drawn as
 * stroke arcs; the center shows a total, and an optional legend lists segments.
 * Colors are passed per-segment (use design tokens). Purely presentational.
 *
 * A segment may carry an `href`, which turns its legend row into the link to the
 * rows behind that wedge. The row keeps its colours exactly — the label stays
 * secondary and the value stays primary — because the affordance here is the row
 * itself, and re-tinting it blue would put a second visual system on top of the
 * one the swatch already establishes. Hover reveals it.
 */
export interface DonutSegment {
  label: string;
  value: number;
  /** A CSS color — pass a token, e.g. 'var(--ds-color-status-success-solid)'. */
  color: string;
  /** Where this slice's rows live. Makes the legend row a link. */
  href?: string;
}

export interface DonutChartProps {
  segments: DonutSegment[];
  size?: number;
  /**
   * Ring width. Defaults to 12% of `size`, so every donut in the product has the same proportions
   * whatever its size. A fixed width made small donuts heavy (22px on 140 left a cramped hole) and
   * each caller had picked its own number. Override only with a reason.
   */
  thickness?: number;
  centerValue?: React.ReactNode;
  centerLabel?: React.ReactNode;
  legend?: boolean;
  /**
   * Where the legend sits. `bottom` (default) suits a narrow card or a dashboard tile;
   * `right` reads like a key beside the figure, for a card wide enough to hold both —
   * a report's two-up chart row. It wraps under the donut whenever the *card* is too
   * narrow to hold a readable key beside it — the card's width, not the viewport's,
   * because a docked panel can make a card narrow on a wide screen.
   */
  legendPlacement?: 'bottom' | 'right';
  /**
   * Columns of the legend under the donut. One for a narrow card, where two columns would
   * cut the longer labels short. @default 2
   */
  legendColumns?: 1 | 2;
  /** Accessible description of what the chart shows. */
  ariaLabel?: string;
  /**
   * With the legend beside it: where the pair sits. `start` lines it up under a card title
   * instead of floating in the middle of a wide card. @default 'center'
   */
  align?: 'center' | 'start';
}

export function DonutChart({
  segments,
  size = 180,
  thickness: thicknessProp,
  centerValue,
  centerLabel,
  legend = true,
  legendPlacement = 'bottom',
  legendColumns = 2,
  ariaLabel,
  align = 'center',
}: DonutChartProps) {
  const thickness = thicknessProp ?? Math.round(size * 0.12);
  const beside = legendPlacement === 'right';
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const center = size / 2;

  // A 2px gap between neighbouring segments, so two hues never butt edge to edge — the
  // gap separates them even where colour alone would not (colour-blind readers, print).
  // Only when there is more than one visible segment; a full ring has no seam to mark.
  const GAP = 2;
  const visible = segments.filter((s) => s.value > 0).length;
  let offset = 0;
  const arcs = segments.map((seg, i) => {
    const len = (seg.value / total) * c;
    const drawn = visible > 1 ? Math.max(0, len - GAP) : len;
    const arc = (
      <circle
        key={i}
        cx={center}
        cy={center}
        r={r}
        fill="none"
        stroke={seg.color}
        strokeWidth={thickness}
        strokeDasharray={`${drawn} ${c - drawn}`}
        strokeDashoffset={-offset}
      />
    );
    offset += len;
    return arc;
  });

  return (
    <div
      className={
        beside
          ? `flex h-full flex-wrap content-center items-center gap-x-8 gap-y-4 ${align === 'start' ? 'justify-start' : 'justify-center'}` : 'flex flex-col items-center gap-4'
      }
    >
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={ariaLabel ?? 'Donut Chart'}
        >
          {/* Track — only for an empty chart. Under real segments it would fill the 2px
              gaps with gray instead of the surface they are meant to show. */}
          {visible === 0 && (
            <circle
              cx={center}
              cy={center}
              r={r}
              fill="none"
              stroke="var(--ds-color-background-subtle)"
              strokeWidth={thickness}
            />
          )}
          <g transform={`rotate(-90 ${center} ${center})`}>{arcs}</g>
        </svg>
        {(centerValue != null || centerLabel != null) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            {centerValue != null && (
              <div className="text-h2 leading-7 text-text-primary">{centerValue}</div>
            )}
            {centerLabel != null && <div className="text-caption text-text-secondary">{centerLabel}</div>}
          </div>
        )}
      </div>

      {legend && (
        // Columns size to their content and the block is centred, rather than
        // each cell stretching to half the card. Stretching put the value so far
        // from its own label that it sat nearer the *next* segment's swatch —
        // proximity said one thing and the row said another. Values still align
        // in a column, which is the reason the grid is here at all.
        // `minmax(0,auto)` and `w-full`, not bare `auto`: columns still size to
        // their content and the block still centres, but the grid can never grow
        // past the card, and the labels can still shrink and truncate inside a
        // narrow one.
        // Beside the donut it is one column: a key read top to bottom, values aligned
        // at its right edge — there is no neighbouring cell for a value to drift into.
        // A fixed width rather than flex-1, so the donut and key sit together as one
        // centred pair instead of the key stretching to the card's far edge; the root
        // fills the card's height and centres the pair in it, so a tall neighbour
        // card does not leave this one top-heavy.
        <ul
          className={
            beside
              ? 'flex w-[200px] min-w-0 max-w-full flex-col gap-y-1'
              : legendColumns === 1
                ? 'flex w-[200px] min-w-0 max-w-full flex-col gap-y-1'
                : 'grid w-full grid-cols-[minmax(0,auto)_minmax(0,auto)] justify-center gap-x-6 gap-y-1'
          }
        >
          {segments.map((seg, i) => {
            const row = (
              <>
                <span className="h-2 w-2 shrink-0 rounded-pill" style={{ background: seg.color }} />
                {/* A narrow card can cut a long label short; the full label is on hover. */}
                <span className="flex-1 truncate text-text-secondary" title={seg.label}>
                  {seg.label}
                </span>
                <span className="font-emphasis text-text-primary">{seg.value}</span>
              </>
            );
            const rowClass = 'flex items-center gap-2 text-body-sm';
            return (
              <li key={i}>
                {seg.href ? (
                  <Link
                    href={seg.href}
                    className={`${rowClass} -mx-2 rounded-md px-2 py-1 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle [&:hover>span:nth-child(2)]:underline`}
                  >
                    {row}
                  </Link>
                ) : (
                  // No horizontal padding here: only the link needs it, and it
                  // pays for it with a matching negative margin. Adding it to a
                  // plain row would take real width from the label in a narrow
                  // card and truncate a word that used to fit.
                  <span className={`${rowClass} py-1`}>{row}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default DonutChart;
