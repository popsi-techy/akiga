'use client';

import * as React from 'react';
import ArrowForward from '@mui/icons-material/ArrowForward';

/**
 * ValueChange — a value before and after, read left to right: the old value muted, an arrow,
 * the new value at full strength. The reader's eye lands on what it is now and can glance back
 * at what it was.
 *
 * For a change that already happened and is shown for a decision or a record: an attribute
 * edited outside IGA, an audit entry, an extended end date. A missing side reads `emptyLabel`
 * in the tertiary tone rather than a blank, so "the field was cleared" and "the field was set"
 * are as plain as any other change.
 *
 * Screen readers hear "from … to …"; the arrow is decoration.
 *
 * Not a form control (nothing here is edited) and not a StatusChip (a status is one value, not
 * a pair).
 */
export interface ValueChangeProps {
  /** The value before. `null`, `undefined` or `''` reads as `emptyLabel`. */
  from?: React.ReactNode;
  /** The value after. `null`, `undefined` or `''` reads as `emptyLabel`. */
  to?: React.ReactNode;
  /** What a missing side reads. @default 'Empty' */
  emptyLabel?: string;
  /**
   * `inline` keeps both values on one line and wraps only when it must — a table cell or a
   * row beside a label. `stacked` puts the new value under the old, for values long enough
   * to wrap (a description, a list of groups). @default 'inline'
   */
  layout?: 'inline' | 'stacked';
  className?: string;
}

const isEmpty = (v: React.ReactNode) => v === null || v === undefined || v === '';

function Side({ value, emptyLabel, strong }: { value: React.ReactNode; emptyLabel: string; strong: boolean }) {
  if (isEmpty(value)) return <span className="text-text-tertiary">{emptyLabel}</span>;
  return <span className={`min-w-0 break-words ${strong ? 'text-text-primary' : 'text-text-secondary'}`}>{value}</span>;
}

export function ValueChange({ from, to, emptyLabel = 'Empty', layout = 'inline', className }: ValueChangeProps) {
  const arrow = <ArrowForward aria-hidden sx={{ fontSize: 14 }} className="shrink-0 text-icon-subtle" />;

  if (layout === 'stacked') {
    return (
      <span className={['flex min-w-0 flex-col gap-1 text-body-sm', className].filter(Boolean).join(' ')}>
        <span className="flex min-w-0 items-baseline gap-1.5">
          <span className="sr-only">From </span>
          <Side value={from} emptyLabel={emptyLabel} strong={false} />
        </span>
        <span className="flex min-w-0 items-center gap-1.5">
          {arrow}
          <span className="sr-only">to </span>
          <Side value={to} emptyLabel={emptyLabel} strong />
        </span>
      </span>
    );
  }

  return (
    <span className={['inline-flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-body-sm', className].filter(Boolean).join(' ')}>
      <span className="sr-only">From </span>
      <Side value={from} emptyLabel={emptyLabel} strong={false} />
      {arrow}
      <span className="sr-only">to </span>
      <Side value={to} emptyLabel={emptyLabel} strong />
    </span>
  );
}

export default ValueChange;
