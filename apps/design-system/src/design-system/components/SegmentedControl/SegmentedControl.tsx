'use client';

import * as React from 'react';

/**
 * SegmentedControl — a compact single-choice toggle (pill of segments). For a
 * small set of mutually exclusive options where a dropdown would be heavier:
 * durations, density toggles, quick filters.
 */
export interface SegmentedOption<T extends string = string> {
  value: T;
  label: React.ReactNode;
  /**
   * How many things are behind the segment, when it switches between collections.
   *
   * Shown as "Label (n)" in the segment's own colour, not a filled pill. `NavList` uses a pill because it
   * looks like navigation and needs the count to read as a badge; a segmented control is
   * a control, and a badge inside a segment competes with the selected-segment fill for
   * the same "this one" signal. Zero shows: on a switcher, "Technical Roles 0" answers
   * the question the reader is asking, where an absent count makes them click to find out.
   */
  count?: number;
  /** Not selectable yet — e.g. a later stage of a new record. Pair with a reason nearby. */
  disabled?: boolean;
}
export interface SegmentedControlProps<T extends string = string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /**
   * `sm` for dense chrome (a builder palette), `md` for standalone use, `lg` for a view
   * switch with room around it — the page-tab type size (body, 14px), segments as tall as a
   * page tab (32px), sized to their labels and left-aligned rather than stretched.
   */
  size?: 'sm' | 'md' | 'lg';
  ariaLabel?: string;
  fullWidth?: boolean;
  /**
   * With `fullWidth`: `fill` (default) shares the track equally between the segments; `start`
   * keeps each segment at its label's width, left-aligned, with the track still spanning the
   * row — a view switch in a wide area that reads as one band without stretching the choices.
   */
  segments?: 'fill' | 'start';
  /**
   * The two jobs a segmented control does in the product, as presets — product code passes
   * one of these and never `size` / `fullWidth` / `segments` by hand (`npm run check:segmented`):
   *
   * - `view` — switches what a list or table below it shows (Application Resources / Sync
   *   History; All / Added / Removed). Large, the track spans the row, each segment at its
   *   label's width from the left.
   * - `compact` — a small switch inside a narrow panel or palette (Events / Components;
   *   Details / Logs / JSON). Small; the track spans the panel and the segments sit at their
   *   labels' width from the left (ADR-0041). The segments used to share the track equally,
   *   which stretched two short words across a whole drawer.
   * - `inline` — a switch that sits among buttons in a header or toolbar (Editor / Executions).
   *   Medium, sized to its labels.
   *
   * Set, it wins over `size`, `fullWidth` and `segments`.
   */
  variant?: 'view' | 'compact' | 'inline';
}

const VARIANT = {
  view: { size: 'lg', fullWidth: true, segments: 'start' },
  compact: { size: 'sm', fullWidth: true, segments: 'start' },
  inline: { size: 'md', fullWidth: false, segments: 'fill' },
} as const;

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  size: sizeProp = 'md',
  ariaLabel,
  fullWidth: fullWidthProp = false,
  segments: segmentsProp = 'fill',
  variant,
}: SegmentedControlProps<T>) {
  const preset = variant ? VARIANT[variant] : null;
  const size = preset?.size ?? sizeProp;
  const fullWidth = preset?.fullWidth ?? fullWidthProp;
  const segments = preset?.segments ?? segmentsProp;
  // One complete type class per size rather than a size plus a weight utility, and the
  // same weight on every segment: the selected one is marked by its fill, and changing
  // the weight as well would reflow the track each time the choice moves.
  const pad =
    size === 'sm'
      ? 'px-2.5 py-1 text-caption-medium'
      : size === 'lg'
        ? 'h-8 px-3.5 text-body'
        : 'px-3.5 py-1.5 text-body-sm-medium';
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      // An outlined track, not a filled one. The fill made the control a grey slab on the
      // page even when nothing was selected in particular; a hairline states the same
      // grouping and leaves the page's ground alone.
      //
      // `md` (8px) is not a free choice: it is the segment's `sm` (6px) plus the 2px
      // gutter, which is what keeps the outer curve parallel to the inner one. At `lg`
      // (12px) the track's corners bowed away from the selected segment's; at 6px they
      // would pinch inside it. Change the gutter and this has to move with it.
      className={['inline-flex rounded-md border border-border p-0.5', fullWidth ? 'flex w-full' : ''].join(' ')}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={opt.disabled}
            onClick={() => !opt.disabled && onChange(opt.value)}
            className={[
              // `rounded-sm` is the 6px token this was spelling out as an arbitrary value.
              // A segment label never wraps. Under `fill` a longer label still keeps its own
              // width (a flex item does not shrink below its content), and the others share
              // what is left — "Block Configuration" no longer breaks onto two lines.
              'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-sm transition-colors',
              pad,
              fullWidth && segments === 'fill' ? 'flex-1' : '',
              // `surface.inverse` (ink 800) with inverse text. On an outlined track a
              // white-on-grey selected segment had nothing left to contrast against, so
              // selection is now carried by the strongest fill in the palette — no shadow
              // needed to lift it, and no ambiguity about which segment is on.
              active
                ? 'bg-surface-inverse text-text-inverse'
                : opt.disabled
                  ? 'cursor-not-allowed text-text-disabled'
                  : 'text-text-secondary hover:text-text-primary',
            ].join(' ')}
          >
            {/* "Label (n)" — the product-wide way a count rides with its label (tabs, headings,
                quick filters) — in the segment's own color, so it reads on the dark fill too. */}
            <span>
              {opt.label}
              {opt.count != null && <span className="tabular-nums"> ({opt.count})</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default SegmentedControl;
