'use client';

import * as React from 'react';
import WatchLaterOutlined from '@mui/icons-material/WatchLaterOutlined';

/**
 * LastRunBar — when a job last ran, how it went, and the action that runs it again.
 *
 * One bar for every "last run" reading — a sync, an upload, a correlation — so they cannot
 * drift into different corners, paddings or clock glyphs side by side. Left: a clock, the
 * label, the time and a status chip. Right: the action. Wraps on narrow widths.
 *
 * Never having run is not a status, so it reads as plain text (`emptyText`), not a chip.
 */
export interface LastRunBarProps {
  /** "Last sync", "Last upload", "Last run". */
  label: string;
  /** When it last ran — `iso` for the `<time>` element, `text` already formatted. Omit when it never has. */
  time?: { iso: string; text: string };
  /** How it went — normally a StatusChip. */
  status?: React.ReactNode;
  /** What to say when it never ran, e.g. "Never run". */
  emptyText?: string;
  /** The action on the right — a `size="xs"` Button, so every bar is the same height. */
  action?: React.ReactNode;
  /** Accessible summary of the reading, e.g. "Last sync succeeded on …". */
  ariaLabel?: string;
}

export function LastRunBar({ label, time, status, emptyText = 'Never run', action, ariaLabel }: LastRunBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-border bg-surface px-3 py-2">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1" role="status" aria-label={ariaLabel}>
        <span className="flex shrink-0 items-center gap-2">
          <WatchLaterOutlined sx={{ fontSize: 18 }} className="text-icon" aria-hidden />
          <span className="text-caption-medium text-text-secondary">{label}</span>
        </span>
        {time ? (
          <>
            <time dateTime={time.iso} className="text-body-sm-strong tabular-nums text-text-primary">
              {time.text}
            </time>
            {status}
          </>
        ) : (
          <span className="text-body-sm text-text-secondary">{emptyText}</span>
        )}
      </div>
      {action}
    </div>
  );
}

export default LastRunBar;
