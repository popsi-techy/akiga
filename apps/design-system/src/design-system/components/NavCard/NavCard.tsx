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
  /** How many records this view holds. */
  count?: number;
  /** `chip` is a small info chip at the bottom; `stat` is a large figure under the title, for a page about how many of each there are. @default 'chip' */
  countStyle?: 'chip' | 'stat';
  /** Small labels at the bottom (e.g. personas or categories). */
  tags?: string[];
  /** StatusChip intent for tags and count when the card is active. @default 'neutral' */
  tagIntent?: StatusIntent;
  /** Custom chip row — use when tags need mixed intents (e.g. domain state + version). */
  tagSlot?: React.ReactNode;
  /** Optional leading icon. */
  icon?: React.ReactNode;
  /** `tile` sets the icon in a brand tint; `plain` is the bare icon in grey, as in the sidebar. @default 'tile' */
  iconStyle?: 'tile' | 'plain';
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
  countStyle = 'chip',
  tags,
  tagIntent = 'neutral',
  tagSlot,
  icon,
  iconStyle = 'tile',
  onClick,
  disabled = false,
}: NavCardProps) {
  const showTagRow = tagSlot != null || (count != null && countStyle === 'chip') || (tags && tags.length > 0);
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
              'grid shrink-0 place-items-center',
              // Plain: as tall as the title's line, so the two sit level.
              iconStyle === 'plain' ? 'h-[22px]' : 'h-8 w-8 rounded-lg',
              iconStyle === 'plain'
                ? disabled ? 'text-icon-subtle' : 'text-icon'
                : disabled ? 'bg-surface text-icon-subtle' : 'bg-brand-subtle text-icon-brand',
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
      {count != null && countStyle === 'stat' && !disabled && (
        <p className="mt-3 text-stat leading-8 text-text-primary">{formatCount(count)}</p>
      )}
      {description && (
        // The two-line height is kept outside the clamp: on the text itself it let a third line show through.
        <div className={countStyle === 'stat' ? 'mt-1.5' : 'mt-1.5 min-h-10'}>
          <p className={`line-clamp-2 text-body-sm leading-snug ${disabled ? 'text-text-tertiary' : 'text-text-secondary'}`}>{description}</p>
        </div>
      )}
      {showTagRow && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {tagSlot ??
            (
              <>
                {count != null && countStyle === 'chip' && !disabled && (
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
