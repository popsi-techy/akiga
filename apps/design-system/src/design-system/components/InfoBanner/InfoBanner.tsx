'use client';

import * as React from 'react';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';

export type InfoBannerTone = 'info' | 'danger' | 'warning' | 'success';

/**
 * InfoBanner — always-visible contextual note in a status tone.
 *
 * Title runs inline at the start of the body and is clamped with the rest of the
 * description (two lines by default). An optional text action sits below for
 * “read more” flows that open a modal or drawer. `tone` swaps the whole note to
 * another status colour — e.g. `danger` for a failure the reader has to resolve.
 */
export interface InfoBannerProps {
  /** Shown inline, emphasized, before the description (a colon is appended). */
  title: string;
  /** Summary copy; keep it short enough to read in one or two lines. */
  description: string;
  /** Status colour of the note. @default 'info' */
  tone?: InfoBannerTone;
  /** Text button label — e.g. “Know more”. */
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

// Literal class strings per tone so Tailwind keeps them in the build.
const TONE: Record<InfoBannerTone, { wrap: string; text: string; Icon: typeof InfoOutlined }> = {
  info: {
    wrap: 'border-[var(--ds-color-status-info-border)] bg-[var(--ds-color-status-info-subtle)]',
    text: 'text-[var(--ds-color-status-info-fg)]',
    Icon: InfoOutlined,
  },
  danger: {
    wrap: 'border-[var(--ds-color-status-danger-border)] bg-[var(--ds-color-status-danger-subtle)]',
    text: 'text-[var(--ds-color-status-danger-fg)]',
    Icon: ErrorOutlineOutlined,
  },
  warning: {
    wrap: 'border-[var(--ds-color-status-warning-border)] bg-[var(--ds-color-status-warning-subtle)]',
    text: 'text-[var(--ds-color-status-warning-fg)]',
    Icon: WarningAmberOutlined,
  },
  success: {
    wrap: 'border-[var(--ds-color-status-success-border)] bg-[var(--ds-color-status-success-subtle)]',
    text: 'text-[var(--ds-color-status-success-fg)]',
    Icon: CheckCircleOutlined,
  },
};

export function InfoBanner({ title, description, tone = 'info', actionLabel, onAction, className }: InfoBannerProps) {
  const showAction = actionLabel != null && onAction != null;
  const t = TONE[tone];

  return (
    <aside
      role="note"
      aria-label={title}
      className={[
        'flex gap-2.5 rounded-lg border px-4 py-3',
        // With an action the note is multi-row, so the icon aligns to the first line;
        // without one it's a short note and reads better centered.
        showAction ? 'items-start' : 'items-center',
        t.wrap,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <t.Icon sx={{ fontSize: 18 }} className={`shrink-0 ${showAction ? 'mt-0.5' : ''} ${t.text}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className={`line-clamp-2 text-body-sm leading-snug ${t.text}`}>
          <span className="font-emphasis">{title}:</span> {description}
        </p>
        {showAction && (
          <button
            type="button"
            onClick={onAction}
            className="mt-1 inline-flex border-0 bg-transparent p-0 text-left text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </aside>
  );
}

export default InfoBanner;
