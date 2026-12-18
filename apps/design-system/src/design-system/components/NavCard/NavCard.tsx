'use client';

import * as React from 'react';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForward';
import { StatusChip, type StatusIntent } from '../StatusChip/StatusChip';

/**
 * NavCard — a launcher card for landing pages that route into a section: a title
 * with a trailing arrow, a short description, and optional tag chips. Clicking the
 * card navigates. Lay several out in a responsive grid (the caller owns the grid).
 */
export interface NavCardProps {
  title: string;
  /** One signpost line — about fifteen words, two lines at most in the card. */
  description?: string;
  /** How many records this view holds — shown as an outlined info chip. */
  count?: number;
  /** Small labels at the bottom (e.g. personas or categories). */
  tags?: string[];
  /** StatusChip intent for tags and count when the card is active. @default 'neutral' */
  tagIntent?: StatusIntent;
  /** Custom chip row — use when tags need mixed intents (e.g. domain state + version). */
  tagSlot?: React.ReactNode;
  /** Optional leading icon rendered in a brand-tint tile. */
  icon?: React.ReactNode;
  onClick?: () => void;
  /**
   * Present but not yet available. The card keeps its place in the grid — the set
   * of views is itself information — but drops the arrow and recedes, so nothing
   * invites a click that would do nothing. Tags render as plain text, not chips.
   */
  disabled?: boolean;
}

/** Fixed locale so the server and client render the same string (no hydration mismatch). */
const formatCount = (n: number) => n.toLocaleString('en-US');

export function NavCard({
  title,
  description,
  count,
  tags,
  tagIntent = 'neutral',
  tagSlot,
  icon,
  onClick,
  disabled = false,
}: NavCardProps) {
  const showTagRow = tagSlot != null || count != null || (tags && tags.length > 0);
  return (
    <button
      type="button"
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      className={[
        // The Card radius (`lg`, 8px), like every other card; `xl` read as an older, softer style.
        'group flex w-full flex-col rounded-lg border border-border p-4 text-left transition-all',
        disabled
          ? 'cursor-default bg-subtle'
          : 'bg-surface hover:border-border-strong hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
      ].join(' ')}
    >
      <div className="flex items-start gap-2.5">
        {icon && (
          <span
            className={[
              'grid h-8 w-8 shrink-0 place-items-center rounded-lg',
              disabled ? 'bg-surface text-icon-subtle' : 'bg-brand-subtle text-icon-brand',
            ].join(' ')}
          >
            {icon}
          </span>
        )}
        <h3 className={`min-w-0 flex-1 text-h5 leading-snug ${disabled ? 'text-text-tertiary' : 'text-text-primary'}`}>
          {title}
        </h3>
        {!disabled && (
          <ArrowForwardOutlined
            sx={{ fontSize: 16 }}
            className="mt-0.5 shrink-0 text-icon transition-transform group-hover:translate-x-0.5 group-hover:text-text-primary"
          />
        )}
      </div>
      {description && (
        <p
          className={`mt-1.5 line-clamp-2 min-h-10 text-body-sm leading-snug ${disabled ? 'text-text-tertiary' : 'text-text-secondary'}`}
        >
          {description}
        </p>
      )}
      {showTagRow && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {tagSlot ??
            (
              <>
                {count != null && !disabled && (
                  <StatusChip intent="info" dot={false} label={formatCount(count)} />
                )}
                {tags?.map((t) =>
                  disabled ? (
                    <span key={t} className="text-caption text-text-tertiary">
                      {t}
                    </span>
                  ) : (
                    <StatusChip key={t} intent={tagIntent} dot={false} label={t} />
                  ),
                )}
              </>
            )}
        </div>
      )}
    </button>
  );
}

export default NavCard;
