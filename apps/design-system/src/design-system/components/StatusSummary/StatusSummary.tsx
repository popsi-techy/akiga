'use client';

import * as React from 'react';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import { Section } from '../Section/Section';

/**
 * StatusSummary — where a record stands, at the top of its drawer or panel (ADR-0087).
 *
 * A panel-section heading (the `Section` heading, ADR-0052/0053: no mark), when it last changed
 * on the heading line's right, then one filled row: the label on the left, the status chip on
 * the right. Anything that explains the status (a failure reason, a completion note) goes in
 * `children`, under the row.
 *
 * One per surface, and first: it answers "where is this?" before the details say "what is it?".
 * Not for a list of statuses (use a table) or a status that is one field among many (use an
 * InfoRow with a StatusChip).
 */
export interface StatusSummaryProps {
  /** The heading. Title Case. @default 'Status' */
  title?: string;
  /** When the status last changed, already formatted. Shown on the heading line with a clock. */
  at?: React.ReactNode;
  /** The row's label. @default 'Current Status' */
  label?: string;
  /** One short caption under the label, e.g. "3 attempts". */
  note?: React.ReactNode;
  /** The status itself: a StatusChip. */
  status: React.ReactNode;
  /** What explains the status, under the row: an InfoBanner, a progress line. */
  children?: React.ReactNode;
  className?: string;
}

export function StatusSummary({ title = 'Status', at, label = 'Current Status', note, status, children, className = '' }: StatusSummaryProps) {
  const banners = React.Children.toArray(children);
  return (
    <Section
      title={title}
      className={className}
      action={
        at ? (
          <span className="flex items-center gap-1.5 whitespace-nowrap text-body-sm text-text-secondary">
            <AccessTimeOutlined sx={{ fontSize: 16 }} className="text-icon" aria-hidden />
            {at}
          </span>
        ) : undefined
      }
    >
      <div className="flex items-center justify-between gap-3 rounded-lg bg-subtle px-4 py-3">
        <div className="min-w-0">
          <p className="text-body-sm text-text-primary">{label}</p>
          {note ? <p className="mt-0.5 text-caption text-text-secondary">{note}</p> : null}
        </div>
        <div className="shrink-0">{status}</div>
      </div>
      {/* Only when something renders: an empty slot would add a stray gap under the row. */}
      {banners.length ? <div className="mt-3 flex flex-col gap-3">{banners}</div> : null}
    </Section>
  );
}

export default StatusSummary;
