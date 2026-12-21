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
 * “read more” flows that open a modal or drawer; a trailing `action` slot instead
 * carries a real button, right-aligned, for a primary action the reader can take
 * from the note. `tone` swaps the whole note to another status colour — e.g.
 * `danger` for a failure the reader has to resolve.
 *
 * `layout="stacked"` is the long form, for a note that *is* the content — a report
 * insight. Title on its own line, the full description (never clamped), then the action
 * link. It sits on the intent's `wash` (the lightest tint) rather than `subtle`, because
 * several stacked notes on `subtle` turn a page into a wall of colour.
 *
 * `actionPlacement="end"` keeps a stacked note's button on the right, centred on the copy —
 * for a short summary that opens its detail elsewhere (a report's evidence header → View).
 * Leave it at `below` when the action follows a paragraph, such as Retry after a failure.
 */
export interface InfoBannerProps {
  /**
   * Shown inline, emphasized, before the description (a colon is appended). Omit it for a
   * one-sentence note that needs no label — the description then stands alone.
   */
  title?: string;
  /**
   * Summary copy; keep it short enough to read in one or two lines. Omit it for a title-only
   * note whose action opens the detail — the title, icon and action then share one line.
   * Pass at least one of `title` and `description`.
   */
  description?: React.ReactNode;
  /** Status colour of the note. @default 'info' */
  tone?: InfoBannerTone;
  /** Text button label — e.g. “Know more”. A subtle inline link under the copy. */
  actionLabel?: string;
  /**
   * The leading icon in place of the tone's own, as an icon component (e.g. `GppMaybeOutlined`)
   * for a note about one named thing, such as SoD policy violations. It keeps the tone's color and size.
   */
  icon?: React.ElementType;
  /** A small icon after `actionLabel`, e.g. open-in-new for a link that opens another tab. */
  actionIcon?: React.ReactNode;
  onAction?: () => void;
  /**
   * A real button for the note's action, rather than the inline link — right-aligned beside
   * the copy in `inline`, under the description in `stacked`. Takes precedence over
   * `actionLabel` when both are set.
   */
  action?: React.ReactNode;
  /**
   * `inline` (default): title runs into a two-line clamped description.
   * `stacked`: title on its own line, full description under it, link below that.
   */
  layout?: 'inline' | 'stacked';
  /**
   * Where a stacked note's `action` sits: `below` the description, or at the `end` of the
   * row beside a two-line summary. Inline notes always put it at the end. @default 'below'
   */
  actionPlacement?: 'below' | 'end';
  /**
   * (inline only) Run the `actionLabel` link on at the end of the sentence instead of on its own
   * line under it — for a one-line note whose link is the natural next word ("… Learn More").
   * @default false
   */
  linkInline?: boolean;
  /**
   * (stacked only) A second paragraph under the description, for what happens next — e.g.
   * "If re-enabled: …". Rich text is allowed, so a lead-in can be emphasized.
   */
  details?: React.ReactNode;
  className?: string;
}

/** Stacked notes sit on the intent's `wash`, one tint lighter than `subtle`. */
const STACKED_WASH: Record<InfoBannerTone, string> = {
  info: 'bg-[var(--ds-color-status-info-wash)]',
  danger: 'bg-[var(--ds-color-status-danger-wash)]',
  warning: 'bg-[var(--ds-color-status-warning-wash)]',
  success: 'bg-[var(--ds-color-status-success-wash)]',
};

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

export function InfoBanner({
  title,
  description,
  tone = 'info',
  actionLabel,
  actionIcon,
  icon,
  onAction,
  action,
  layout = 'inline',
  actionPlacement = 'below',
  linkInline = false,
  details,
  className,
}: InfoBannerProps) {
  // A trailing button wins over the inline link when both are given.
  const showLink = action == null && actionLabel != null && onAction != null;
  const t = TONE[tone];
  const Icon = icon ?? t.Icon;

  if (layout === 'stacked') {
    // Border from the tone, fill from the wash — so the outline still names the intent
    // while the block stays light enough to read a paragraph on.
    const border = t.wrap.split(' ').find((c) => c.startsWith('border-')) ?? '';
    const actionAtEnd = action != null && actionPlacement === 'end';
    // Details count as a body too, or a title plus a list centres the icon on the whole block.
    const titleOnly = !description && !details;
    return (
      <aside
        role="note"
        aria-label={title ?? (typeof description === 'string' ? description : undefined)}
        // One rhythm: 14px/16px padding like the cards around it, an 18px icon on the title's
        // 18px line, 4px from title to text, 12px before the action.
        className={[
          'flex rounded-lg border px-4',
          titleOnly ? 'items-center py-2.5' : 'items-start py-3.5',
          actionAtEnd ? 'gap-3' : 'gap-2.5',
          border,
          STACKED_WASH[tone],
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <Icon sx={{ fontSize: 18 }} className={`shrink-0 ${t.text}`} aria-hidden />
        <div className="min-w-0 flex-1">
          {title ? <p className={`text-body-sm-strong ${t.text}`}>{title}</p> : null}
          {description ? (
            <p className={`${title ? 'mt-1 ' : ''}text-body-sm text-text-primary`}>{description}</p>
          ) : null}
          {details ? <div className="mt-1.5 text-body-sm text-text-primary">{details}</div> : null}
          {showLink && (
            <button
              type="button"
              onClick={onAction}
              className="mt-3 inline-flex items-center gap-1 border-0 bg-transparent p-0 text-left text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              {actionLabel}
              {actionIcon}
            </button>
          )}
          {/* Stacked reads top to bottom: the action follows the paragraph, never squeezes it. */}
          {action && !actionAtEnd && <div className="mt-3">{action}</div>}
        </div>
        {actionAtEnd && <div className="shrink-0 self-center">{action}</div>}
      </aside>
    );
  }

  return (
    <aside
      role="note"
      aria-label={title ?? (typeof description === 'string' ? description : undefined)}
      className={[
        'flex gap-2.5 rounded-lg border px-4 py-3',
        // The icon always sits on the first line of the copy: centred, it drifted to the middle
        // of a note that wraps. With a trailing button, the icon and copy move as one block,
        // centred on the button, so a one-line note does not hang its text above the button.
        'items-center',
        t.wrap,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
      <Icon sx={{ fontSize: 18 }} className={`mt-px shrink-0 ${t.text}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className={`line-clamp-2 text-body-sm leading-snug ${t.text}`}>
          {title ? <span className="font-emphasis">{description ? `${title}: ` : title}</span> : null}
          {description}
          {showLink && linkInline && (
            <>
              {' '}
              <button
                type="button"
                onClick={onAction}
                className="inline-flex items-center gap-1 border-0 bg-transparent p-0 text-left text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
              >
                {actionLabel}
                {actionIcon}
              </button>
            </>
          )}
        </p>
        {showLink && !linkInline && (
          <button
            type="button"
            onClick={onAction}
            className="mt-1 inline-flex items-center gap-1 border-0 bg-transparent p-0 text-left text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            {actionLabel}
            {actionIcon}
          </button>
        )}
      </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </aside>
  );
}

export default InfoBanner;
