'use client';

import * as React from 'react';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import { Tooltip } from '@ds/components';

/**
 * A count and what moved it, as one chip.
 *
 * Chipped rather than loose text because the total and its two signed parts are
 * a single reading — one cell, one mark — and the neutral fill keeps them from
 * being mistaken for the status column beside them. The signs carry the meaning,
 * so they carry the colour; the total stays neutral. A quiet run still shows
 * +0 −0, so every chip is the same three-part reading.
 *
 * Geometry matches `StatusChip` (rounded-pill, px-2 py-0.5, caption-medium), so
 * a row of chips sits on one baseline whichever column it is in.
 *
 * Given `onClick` it becomes a button to the names behind the numbers. The
 * chrome is identical either way — a chip that changed shape when it happened
 * to be actionable would make the two columns look like different data — so the
 * affordance is carried by the hover, the pointer, and the accessible name.
 */
export function Delta({
  total,
  added,
  removed,
  onClick,
  noun,
}: {
  total?: number;
  added: number;
  removed: number;
  onClick?: () => void;
  noun?: string;
}) {
  const chrome =
    'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill border border-border bg-subtle px-2 py-0.5 text-caption-medium';
  const body = (
    <>
      {total !== undefined && <span className="text-text-primary">{total.toLocaleString()}</span>}
      <span className="text-success">+{added.toLocaleString()}</span>
      <span className="text-danger">−{removed.toLocaleString()}</span>
    </>
  );

  if (!onClick) return <span className={chrome}>{body}</span>;

  // The chip opens the list; the eye beside it says so at a glance. One stop for the keyboard.
  return (
    <span className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={onClick}
        aria-label={`${added} ${noun ?? 'item'}${added === 1 ? '' : 's'} added, ${removed} removed. Show which ones.`}
        className={`${chrome} transition-colors hover:border-border-strong hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle`}
      >
        {body}
      </button>
      <Tooltip title="View changes">
        <button
          type="button"
          onClick={onClick}
          tabIndex={-1}
          aria-hidden
          className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-icon-subtle transition-colors hover:bg-surface-hover hover:text-icon"
        >
          <VisibilityOutlined sx={{ fontSize: 16 }} />
        </button>
      </Tooltip>
    </span>
  );
}
