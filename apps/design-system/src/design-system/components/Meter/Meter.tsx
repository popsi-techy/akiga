'use client';

import * as React from 'react';

/**
 * Meter — a slim progress/proportion bar. Used for completion percentage and
 * risk-reduction. Tone is semantic (separate from the brand accent).
 *
 * One bar shape across the product, the same as StackedBar's small size (the SAMA readiness bar)
 * and the request item cards: 4px, the done part and the part to go as two rounded segments 2px
 * apart, the part to go in `border.subtle`. A single fill sliding over a track read as a different
 * control from the segmented bars beside it.
 */
export type MeterTone = 'brand' | 'success' | 'warning' | 'danger';

export interface MeterProps {
  value: number;
  max?: number;
  tone?: MeterTone;
  /** Optional label + value row above the bar. */
  label?: React.ReactNode;
  valueLabel?: React.ReactNode;
  /** Kept for compatibility: both sizes draw the one 4px bar. */
  size?: 'sm' | 'md';
  /** A colour of the caller's own (a state's or a class's), in place of the tone. Pass a token. */
  color?: string;
  /** Accessible name, when no visible label names the bar. */
  ariaLabel?: string;
}

/** `fill`, not `fg` — a bar is a graphic, and the text roles read heavy as fills. */
const TONE: Record<MeterTone, string> = {
  brand: 'var(--ds-color-brand-primary)',
  success: 'var(--ds-color-status-success-fill)',
  warning: 'var(--ds-color-status-warning-fill)',
  danger: 'var(--ds-color-status-danger-fill)',
};

export function Meter({ value, max = 100, tone = 'brand', label, valueLabel, size = 'md', color, ariaLabel }: MeterProps) {
  const pct = Math.max(0, Math.min(100, max ? (value / max) * 100 : 0));
  return (
    <div className="w-full">
      {(label || valueLabel) && (
        <div className="mb-1.5 flex items-center justify-between text-caption">
          <span className="font-emphasis text-text-secondary">{label}</span>
          <span className="tabular-nums text-text-primary">{valueLabel}</span>
        </div>
      )}
      <div
        className="flex h-1 w-full gap-0.5"
        data-size={size}
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={ariaLabel}
      >
        {pct > 0 && (
          <div
            className="h-full shrink-0 rounded-pill transition-[width] duration-300 ease-out"
            // The gap is taken from the done part, so 50% still sits at the middle of the bar.
            style={{ width: pct < 100 ? `calc(${pct}% - 1px)` : '100%', background: color ?? TONE[tone] }}
          />
        )}
        {pct < 100 && <div className="h-full min-w-0 flex-1 rounded-pill" style={{ background: 'var(--ds-color-border-subtle)' }} />}
      </div>
    </div>
  );
}

export default Meter;
