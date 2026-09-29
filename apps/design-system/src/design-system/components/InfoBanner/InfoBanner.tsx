'use client';

import * as React from 'react';
import InfoOutlined from '@mui/icons-material/InfoOutlined';

/**
 * InfoBanner — always-visible contextual note with info tokens.
 *
 * Title runs inline at the start of the body and is clamped with the rest of the
 * description (two lines by default). An optional text action sits below for
 * “read more” flows that open a modal or drawer.
 */
export interface InfoBannerProps {
  /** Shown inline, emphasized, before the description (a colon is appended). */
  title: string;
  /** Summary copy; keep it short enough to read in one or two lines. */
  description: string;
  /** Text button label — e.g. “Know more”. */
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function InfoBanner({ title, description, actionLabel, onAction, className }: InfoBannerProps) {
  const showAction = actionLabel != null && onAction != null;

  return (
    <aside
      role="note"
      aria-label={title}
      className={[
        'flex items-start gap-2.5 rounded-lg border border-[var(--ds-color-status-info-border)]',
        'bg-[var(--ds-color-status-info-subtle)] px-4 py-3',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <InfoOutlined
        sx={{ fontSize: 18 }}
        className="mt-0.5 shrink-0 text-[var(--ds-color-status-info-fg)]"
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-body-sm leading-snug text-[var(--ds-color-status-info-fg)]">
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
