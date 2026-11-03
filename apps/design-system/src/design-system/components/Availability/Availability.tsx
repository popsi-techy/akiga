'use client';

import * as React from 'react';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import ReportOutlined from '@mui/icons-material/ReportOutlined';
import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlineOutlined';

export type AvailabilityTone = 'info' | 'warning' | 'danger' | 'success';

export interface AvailabilityProps {
  /** Short verdict. Omit it when the lists are the whole story. */
  headline?: string;
  /** Names that are down or degraded. */
  down?: string[];
  /** Names that still work. */
  up?: string[];
  /** Label over the down list. @default 'Does not work' */
  downLabel?: string;
  /** Label over the up list. @default 'Works' */
  upLabel?: string;
  /**
   * Colour of the whole block. One surface — not a colour per list.
   * @default 'warning'
   */
  tone?: AvailabilityTone;
  /** One line after the lists — what happens next. */
  note?: string;
  className?: string;
}

const TONE: Record<AvailabilityTone, { wrap: string; icon: string; Icon: typeof InfoOutlined }> = {
  info: {
    wrap: 'bg-[var(--ds-color-status-info-subtle)] ring-[var(--ds-color-status-info-border)]',
    icon: 'text-[var(--ds-color-status-info-fg)]',
    Icon: InfoOutlined,
  },
  warning: {
    wrap: 'bg-[var(--ds-color-status-warning-subtle)] ring-[var(--ds-color-status-warning-border)]',
    icon: 'text-[var(--ds-color-status-warning-fg)]',
    Icon: WarningAmberOutlined,
  },
  danger: {
    wrap: 'bg-[var(--ds-color-status-danger-subtle)] ring-[var(--ds-color-status-danger-border)]',
    icon: 'text-[var(--ds-color-status-danger-fg)]',
    Icon: ReportOutlined,
  },
  success: {
    wrap: 'bg-[var(--ds-color-status-success-subtle)] ring-[var(--ds-color-status-success-border)]',
    icon: 'text-[var(--ds-color-status-success-fg)]',
    Icon: CheckCircleOutlineOutlined,
  },
};

function Group({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-label={label}>
      <h3 className="text-caption text-text-secondary">{label}</h3>
      <ul className="mt-1.5 flex flex-col gap-1">
        {items.map((item) => (
          <li key={item} className="text-body-sm-strong text-text-primary">
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Availability — what is down, then what still works.
 *
 * One quiet block: a mark and a headline, then two short lists stacked in
 * reading order. Names sit on their own line. There is no second column and
 * no second colour — the lists are the contrast.
 */
export function Availability({
  headline,
  down = [],
  up = [],
  downLabel = 'Does not work',
  upLabel = 'Works',
  tone = 'warning',
  note,
  className = '',
}: AvailabilityProps) {
  const t = TONE[tone];
  const Icon = t.Icon;
  return (
    <aside className={`rounded-md px-4 py-3.5 ring-1 ${t.wrap} ${className}`.trim()}>
      <div className="flex items-start gap-2.5">
        <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center ${t.icon}`} aria-hidden>
          <Icon sx={{ fontSize: 18 }} />
        </span>
        <div className="min-w-0 flex-1">
          {headline ? <p className="text-body-sm-strong text-text-primary">{headline}</p> : null}
          <div className={headline ? 'mt-3.5 flex flex-col gap-3.5' : 'flex flex-col gap-3.5'}>
            <Group label={downLabel} items={down} />
            <Group label={upLabel} items={up} />
          </div>
          {note ? <p className="mt-3.5 text-body-sm text-text-secondary">{note}</p> : null}
        </div>
      </div>
    </aside>
  );
}

export default Availability;
