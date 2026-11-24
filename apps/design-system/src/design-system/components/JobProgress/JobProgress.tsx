'use client';

import * as React from 'react';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import BlockRounded from '@mui/icons-material/BlockRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import { DismissButton } from '../DismissButton/DismissButton';

/**
 * JobProgress — a long-running job the reader started and can watch, cancel, or pick up the
 * result of: sealing an evidence package, a bulk import, a large export.
 *
 * ## Why not a modal with a spinner
 *
 * The job takes minutes. A modal holds the reader hostage for all of them, and a spinner says
 * only "busy". This sits in the page (the DetailShell `notice` slot, so it holds on every tab)
 * and answers what a slow job raises: how far along it is, roughly how long is left, and how
 * to stop it (Cancel, always in the same place).
 *
 * ## One measure of progress
 *
 * Two lines only: the title with one fact on its right, then a single bar. Every state puts
 * its fact in the same place (time left and percentage while running, the outcome once it
 * ends), so the reader's eye never has to look for a third line.
 *
 * A single bar, and the percentage on the title's right. No steps: the server reports a
 * percentage, not a plan, and inventing stages would promise structure the job does not have.
 * The bar carries a slow sheen while it runs, so a job waiting on a server still reads as
 * alive. The mark on the left is the job's icon, not a second gauge.
 *
 * ## The four states
 *
 * - `running` — amber bar (work under way, not yet an outcome), time left and percentage on
 *   the right of the title, Cancel passed in `actions`.
 * - `succeeded` — the bar fills green and a tick draws itself; `actions` carries what to do
 *   with the result (Download), `onDismiss` puts it away.
 * - `failed` — the bar turns red where it stopped.
 * - `canceled` — neutral; nothing failed, the reader stopped it.
 *
 * The mark and the bar carry colour; the text stays in text tokens.
 */
export type JobStatus = 'running' | 'succeeded' | 'failed' | 'canceled';

export interface JobProgressProps {
  status: JobStatus;
  /** What the job is, e.g. "Sealing SAMA CSF 1.0 Package", or "Package Sealed (PKG-4F1A20C7)" once done. */
  title: React.ReactNode;
  /** How far along it is, 0 to 1. Kept where it stopped on failed and canceled. */
  progress: number;
  /**
   * The one fact on the title's right. Running: time left, followed by the percentage
   * ("About 2 min left · 58%"). Ended: the outcome ("Sealed as Partial", "Could not be rendered
   * at 62%", "Stopped at 27%, nothing saved").
   */
  meta?: React.ReactNode;
  /** The job's mark while it runs. */
  icon?: React.ReactNode;
  /** Right-side controls: Cancel while running, Download or Retry when it ends. */
  actions?: React.ReactNode;
  /** Puts a finished job away. Never offered while it runs: Cancel is the way to stop it. */
  onDismiss?: () => void;
  /** Accessible name for the progress bar, e.g. "Sealing progress". */
  ariaLabel?: string;
  /**
   * For a narrow column (a docked side panel): the title gets its own line, the bar runs
   * under it, and the fact and the actions share the bottom row. @default false
   */
  stacked?: boolean;
  /**
   * No frame of its own (border, padding): for a job shown inside a card section that
   * already frames it, so it does not read as a card inside a card. @default false
   */
  bare?: boolean;
}

const TONE: Record<JobStatus, { fill: string; tint: string; fg: string }> = {
  running: {
    // The bright yellow (solid), not the darker fill: this is a live bar, read at a glance.
    fill: 'var(--ds-color-status-warning-solid)',
    tint: 'var(--ds-color-brand-subtle)',
    fg: 'var(--ds-color-brand-primary)',
  },
  succeeded: {
    fill: 'var(--ds-color-status-success-fill)',
    tint: 'var(--ds-color-status-success-subtle)',
    fg: 'var(--ds-color-status-success-fill)',
  },
  failed: {
    fill: 'var(--ds-color-status-danger-solid)',
    tint: 'var(--ds-color-status-danger-subtle)',
    fg: 'var(--ds-color-status-danger-solid)',
  },
  canceled: {
    fill: 'var(--ds-color-icon-subtle)',
    tint: 'var(--ds-color-background-subtle)',
    fg: 'var(--ds-color-icon-default)',
  },
};

const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function JobProgress({
  status,
  title,
  progress,
  meta,
  icon,
  actions,
  onDismiss,
  ariaLabel = 'Job progress',
  stacked = false,
  bare = false,
}: JobProgressProps) {
  const value = status === 'succeeded' ? 1 : clamp(progress);
  const percent = Math.round(value * 100);
  const tone = TONE[status];

  const mark = (
    <span
      className={[
        'grid shrink-0 place-items-center rounded-lg',
        stacked ? 'h-8 w-8 [&_svg]:!text-[18px]' : 'h-10 w-10 [&_svg]:!text-[20px]',
      ].join(' ')}
      style={{ background: tone.tint, color: tone.fg }}
      aria-hidden
    >
      {status === 'succeeded' ? (
        <svg width={stacked ? 18 : 20} height={stacked ? 18 : 20} viewBox="0 0 24 24">
          <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="ds-check-draw" />
        </svg>
      ) : status === 'failed' ? (
        <ErrorOutlineRounded />
      ) : status === 'canceled' ? (
        <BlockRounded />
      ) : (
        icon
      )}
    </span>
  );

  const fact = (status === 'running' || meta != null) && (
    <span className="flex min-w-0 items-baseline gap-1.5 tabular-nums" role="status" aria-live="polite">
      {meta != null && <span className="truncate text-body-sm text-text-secondary">{meta}</span>}
      {meta != null && status === 'running' && (
        <span aria-hidden className="text-body-sm text-text-tertiary">·</span>
      )}
      {status === 'running' && (
        <span className="text-body-strong text-text-primary" aria-hidden>
          {percent}%
        </span>
      )}
    </span>
  );

  const bar = (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="relative mt-2 h-1.5 overflow-hidden rounded-full bg-subtle"
    >
      <div
        className="absolute inset-y-0 left-0 overflow-hidden rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${value * 100}%`, background: tone.fill }}
      >
        {status === 'running' && <div className="ds-job-sheen absolute inset-0" />}
      </div>
    </div>
  );

  // Inside a card section that already frames it: no icon tile, the percentage as the figure,
  // a thicker bar, and one quiet line of fact with the action beside it.
  if (stacked && bare) {
    const EndIcon = status === 'succeeded' ? CheckCircleRounded : status === 'failed' ? ErrorOutlineRounded : status === 'canceled' ? BlockRounded : null;
    return (
      <section aria-label={typeof title === 'string' ? title : undefined}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="flex min-w-0 items-center gap-1.5 text-body-sm-strong text-text-primary">
            {EndIcon && <EndIcon sx={{ fontSize: 16 }} style={{ color: tone.fg }} aria-hidden />}
            <span className="truncate">{title}</span>
          </h3>
          {status === 'running' ? (
            <span className="text-h5 tabular-nums text-text-primary" aria-hidden>
              {percent}%
            </span>
          ) : (
            onDismiss && <DismissButton ariaLabel="Dismiss" onClick={() => onDismiss()} />
          )}
        </div>
        <div
          role="progressbar"
          aria-label={ariaLabel}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="relative mt-2 h-2 overflow-hidden rounded-full bg-subtle"
        >
          <div
            className="absolute inset-y-0 left-0 overflow-hidden rounded-full transition-[width] duration-500 ease-out"
            style={{ width: `${value * 100}%`, background: tone.fill }}
          >
            {status === 'running' && <div className="ds-job-sheen absolute inset-0" />}
          </div>
        </div>
        {meta != null && (
          <p className="mt-2 truncate text-caption text-text-secondary" role="status" aria-live="polite">
            {meta}
          </p>
        )}
        {/* The action spans the section, at the bottom: pass full-width buttons. */}
        {actions != null && <div className="mt-3 flex flex-col gap-2">{actions}</div>}
      </section>
    );
  }

  if (stacked) {
    return (
      <section
        aria-label={typeof title === 'string' ? title : undefined}
        className={bare ? '' : 'rounded-xl border border-border bg-surface p-3.5'}
      >
        <div className="flex items-start gap-3">
          {mark}
          <h3 className="min-w-0 flex-1 self-center text-body-sm-strong text-text-primary">{title}</h3>
          {onDismiss && status !== 'running' && <DismissButton ariaLabel="Dismiss" onClick={() => onDismiss()} />}
        </div>
        <div className="mt-1">{bar}</div>
        {(fact || actions != null) && (
          <div className="mt-3 flex items-center justify-between gap-3">
            {fact || <span />}
            {actions != null && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label={typeof title === 'string' ? title : undefined}
      className="rounded-xl border border-border bg-surface px-4 py-3.5"
    >
      <div className="flex items-center gap-3.5">
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg [&_svg]:!text-[20px]"
          style={{ background: tone.tint, color: tone.fg }}
          aria-hidden
        >
          {status === 'succeeded' ? (
            <svg width="20" height="20" viewBox="0 0 24 24">
              <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="ds-check-draw" />
            </svg>
          ) : status === 'failed' ? (
            <ErrorOutlineRounded />
          ) : status === 'canceled' ? (
            <BlockRounded />
          ) : (
            icon
          )}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="truncate text-body-strong text-text-primary">{title}</h3>
            {(status === 'running' || meta != null) && (
              <span className="flex shrink-0 items-baseline gap-1.5 tabular-nums" role="status" aria-live="polite">
                {meta != null && <span className="text-body-sm text-text-secondary">{meta}</span>}
                {meta != null && status === 'running' && (
                  <span aria-hidden className="text-body-sm text-text-tertiary">·</span>
                )}
                {status === 'running' && (
                  <span className="text-body-strong text-text-primary" aria-hidden>
                    {percent}%
                  </span>
                )}
              </span>
            )}
          </div>

          <div
            role="progressbar"
            aria-label={ariaLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="relative mt-2 h-1.5 overflow-hidden rounded-full bg-subtle"
          >
            <div
              className="absolute inset-y-0 left-0 overflow-hidden rounded-full transition-[width] duration-500 ease-out"
              style={{ width: `${value * 100}%`, background: tone.fill }}
            >
              {status === 'running' && <div className="ds-job-sheen absolute inset-0" />}
            </div>
          </div>
        </div>

        {actions != null && <div className="flex shrink-0 items-center gap-2 self-center">{actions}</div>}
        {onDismiss && status !== 'running' && <DismissButton ariaLabel="Dismiss" onClick={() => onDismiss()} />}
      </div>
    </section>
  );
}

export default JobProgress;
