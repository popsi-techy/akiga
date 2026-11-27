'use client';

import * as React from 'react';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import BlockRounded from '@mui/icons-material/BlockRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import { DismissButton } from '../DismissButton/DismissButton';
import { Button } from '../Button/Button';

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
  /** Stops a running job: an icon button at the right, where Dismiss sits once it ends. */
  onCancel?: () => void;
  /** The word after the fact once it ends, as the file uploader's "Uploaded" / "Failed". */
  statusLabel?: Partial<Record<Exclude<JobStatus, 'running'>, string>>;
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
  onCancel,
  statusLabel,
  ariaLabel = 'Job progress',
  stacked = false,
  bare = false,
}: JobProgressProps) {
  const value = status === 'succeeded' ? 1 : clamp(progress);
  const percent = Math.round(value * 100);
  const tone = TONE[status];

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

  // Framed (stacked or not): the file uploader's row, so a job and an upload read as one system.
  // A 32px tile, the name, one caption line of fact and status, a thin green bar while it runs,
  // a red line when it fails, text actions under it, and one icon control at the right.
  const word = { succeeded: 'Completed', failed: 'Failed', canceled: 'Canceled', ...statusLabel };
  const control =
    status === 'running'
      ? onCancel && { label: 'Cancel', onClick: onCancel }
      : onDismiss && { label: 'Dismiss', onClick: onDismiss };
  return (
    <section
      aria-label={typeof title === 'string' ? title : undefined}
      className="rounded-md border border-border bg-surface px-3 py-2.5"
      aria-busy={status === 'running'}
    >
      <div className="flex items-start gap-2.5">
        <span
          className="grid h-8 w-8 shrink-0 place-items-center [&_svg]:!text-[18px]"
          style={{ borderRadius: 'var(--ds-radius-avatar)', background: tone.tint, color: tone.fg }}
          aria-hidden
        >
          {status === 'succeeded' ? (
            <svg width="18" height="18" viewBox="0 0 24 24">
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
          <h3 className="truncate text-body-sm-medium text-text-primary">{title}</h3>
          <p className="truncate tabular-nums text-caption text-text-tertiary" role="status" aria-live="polite">
            {status === 'running' ? (
              <>
                {meta}
                {meta != null && <span aria-hidden> • </span>}
                {percent}%
              </>
            ) : status === 'failed' ? (
              <span className="text-danger">{word.failed}</span>
            ) : (
              <>
                {meta}
                {meta != null && <span aria-hidden> • </span>}
                <span className={status === 'succeeded' ? 'text-success' : ''}>{word[status]}</span>
              </>
            )}
          </p>
          {status === 'running' && (
            <span
              role="progressbar"
              aria-label={ariaLabel}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="mt-1 block h-1 overflow-hidden rounded-pill bg-border"
            >
              <span className="block h-full bg-success transition-[width] duration-200" style={{ width: `${percent}%` }} />
            </span>
          )}
          {status === 'failed' && meta != null && <p className="mt-0.5 text-caption text-danger">{meta}</p>}
          {/* Narrow (stacked): the action goes under the text, so the text keeps the width. */}
          {stacked && actions != null && <div className="mt-2 flex items-center gap-2">{actions}</div>}
        </div>

        {/* Wide: the action sits at the right, before the close control, where the row has room. */}
        {!stacked && actions != null && <div className="flex shrink-0 items-center gap-2 self-center">{actions}</div>}

        {control && (
          <button
            type="button"
            onClick={control.onClick}
            aria-label={control.label}
            title={control.label}
            className={[
              'grid h-7 w-7 shrink-0 place-items-center rounded-sm text-icon-subtle transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
              // Narrow: top, beside the name; wide: centred on the row with the action.
              stacked ? '' : 'self-center',
            ].join(' ')}
          >
            <CloseRounded sx={{ fontSize: 16 }} />
          </button>
        )}
      </div>
    </section>
  );
}

/** A job's action at the right of its row (Download, Try Again): a small secondary button. */
export function JobAction({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <Button size="sm" variant="secondary" onClick={onClick}>
      {children}
    </Button>
  );
}

export default JobProgress;
