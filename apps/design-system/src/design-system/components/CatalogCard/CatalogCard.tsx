'use client';

import * as React from 'react';
import ChevronRight from '@mui/icons-material/ChevronRight';
import ArrowForward from '@mui/icons-material/ArrowForward';
import { Tooltip } from '../Tooltip/Tooltip';

/**
 * CatalogCard — one pickable item in a catalog grid (application types, workflow
 * templates): a mark, a title with one meta line, and a footer that names the action.
 *
 * ## The whole card is the target
 *
 * Each card does one thing, so the entire surface picks it. A transparent button is
 * stretched under the content and carries the accessible name; the footer only
 * shows what the click does. The one secondary action — a guide or a
 * preview — rides above the stretched button, so it never triggers the pick.
 * On a labeled card it sits in the top-right. On an icon-only card the arrow is
 * that corner, and the guide drops to the bottom so it does not compete with the mark.
 *
 * ## Motion
 *
 * On hover only the card moves: it lifts 2px with a soft shadow and its border firms up.
 * The footer button keeps the secondary button's own hover, for when the pointer is on it;
 * nothing inside reacts to the card's hover. Press settles it back. The lift is dropped
 * under `prefers-reduced-motion`.
 *
 * ## Unavailable
 *
 * `disabled` keeps the card in the grid — what is coming is itself information — but
 * flattens it: grey well, no target, no motion, and `disabledLabel` in the footer.
 */
export interface CatalogCardProps {
  /** The leading mark, an AppIcon or a type glyph. Without one the title leads, with the corner actions on its line. */
  media?: React.ReactNode;
  title: string;
  /** One quiet line under the title — a protocol, a scope. */
  meta?: { icon?: React.ReactNode; label: string; ariaLabel?: string };
  /** Optional summary, clamped to two lines. Omit when the title says enough. */
  description?: string;
  /** Pills at the foot of the card, such as where the item comes from. */
  tags?: React.ReactNode;
  /** The top-right pill — a guide or a preview. */
  secondaryAction?: {
    label: string;
    icon?: React.ReactNode;
    onClick?: () => void;
    ariaLabel?: string;
    /** With `actionIconOnly`: only the icon, beside the corner arrow, with the label as its tooltip. */
    iconOnly?: boolean;
  };
  /** What the click does, named in the footer. @default 'Proceed' */
  actionLabel?: string;
  /** Footer is only the trailing arrow. The accessible name stays on the stretched button. */
  actionIconOnly?: boolean;
  onSelect?: () => void;
  disabled?: boolean;
  /** Footer text when disabled. @default 'Coming Soon' */
  disabledLabel?: string;
  /**
   * `compact` is a 14px frame with tight inner gaps and an `xs` (32px) footer button, for a
   * dense grid of short cards (a logo, a name, one meta line). Same placement as `default`. `default` is a 20px frame
   * with an `sm` (36px) button — keep it when there is a summary.
   * @default 'default'
   */
  density?: 'default' | 'compact';
}

export function CatalogCard({
  media,
  title,
  meta,
  description,
  tags,
  secondaryAction,
  actionLabel = 'Proceed',
  actionIconOnly = false,
  onSelect,
  disabled = false,
  disabledLabel = 'Coming Soon',
  density = 'default',
}: CatalogCardProps) {
  const compact = density === 'compact';
  const arrowInCorner = actionIconOnly && !disabled;
  const cornerAction = arrowInCorner && secondaryAction?.iconOnly && (
    <Tooltip title={secondaryAction.label}>
      <button
        type="button"
        aria-label={secondaryAction.ariaLabel ?? secondaryAction.label}
        onClick={secondaryAction.onClick}
        className="pointer-events-auto relative z-raised grid h-7 w-7 place-items-center rounded-md text-icon-subtle transition-colors hover:bg-surface-hover hover:text-icon focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle [&>svg]:!text-[18px]"
      >
        {secondaryAction.icon}
      </button>
    </Tooltip>
  );
  const secondary = secondaryAction && !cornerAction && (
    <button
      type="button"
      aria-label={secondaryAction.ariaLabel}
      onClick={secondaryAction.onClick}
      className={[
        'pointer-events-auto relative z-raised inline-flex shrink-0 items-center gap-1 rounded-sm py-1 text-caption-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        arrowInCorner ? 'text-text-link' : 'text-text-secondary hover:text-text-primary',
      ].join(' ')}
    >
      {secondaryAction.label}
      {secondaryAction.icon}
    </button>
  );
  const metaLine = meta && (
    <p
      aria-label={meta.ariaLabel}
      className="mt-1 flex min-w-0 items-center gap-1.5 text-caption text-text-secondary"
    >
      {meta.icon && (
        <span
          className={`flex shrink-0 text-icon-subtle ${compact ? '[&>svg]:!text-[12px]' : '[&>svg]:!text-[14px]'}`}
        >
          {meta.icon}
        </span>
      )}
      <span className="truncate">{meta.label}</span>
    </p>
  );

  const heading = <h3 className="min-w-0 truncate text-body-strong text-text-primary">{title}</h3>;

  return (
    <article
      className={[
        'group relative flex h-full flex-col overflow-hidden rounded-xl border transition-all duration-200 ease-out motion-reduce:transition-none',
        disabled
          ? 'border-border bg-subtle'
          : 'border-border bg-surface hover:-translate-y-0.5 hover:border-border-strong hover:shadow-md active:translate-y-0 active:shadow-sm focus-within:border-border-strong motion-reduce:hover:translate-y-0',
      ].join(' ')}
    >
      {!disabled && (
        <button
          type="button"
          aria-label={actionIconOnly ? `Select ${title}` : `${actionLabel} ${title}`}
          onClick={onSelect}
          className="absolute inset-0 z-base rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
        />
      )}

      <div
        className={`pointer-events-none flex flex-1 flex-col ${
          arrowInCorner ? 'p-4' : compact ? 'px-3.5 pb-3 pt-3.5' : 'p-5'
        } ${disabled ? 'opacity-60' : ''}`}
      >
        {/* Mark first, arrow as corner chrome. The arrow stays quiet until the card is hovered. */}
        <div className={`flex justify-between gap-3 ${arrowInCorner && media ? 'items-start' : 'items-center'}`}>
          {media ? <div className={`flex items-center ${compact ? 'min-h-8' : 'min-h-10'}`}>{media}</div> : heading}
          {arrowInCorner ? (
            <span className="flex shrink-0 items-center gap-1.5">
              {cornerAction}
              <ArrowForward
                sx={{ fontSize: 16 }}
                className="text-icon-subtle transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:text-icon motion-reduce:transform-none"
              />
            </span>
          ) : (
            secondary
          )}
        </div>
        {media && <div className={`flex ${arrowInCorner ? 'mt-3' : compact ? 'mt-2' : 'mt-4'}`}>{heading}</div>}
        {metaLine}
        {description && <p className={`${media ? 'mt-2' : 'mt-1'} line-clamp-2 text-body-sm text-text-secondary`}>{description}</p>}
        {tags && <div className="mt-auto flex flex-wrap gap-1.5 pt-3">{tags}</div>}
        {arrowInCorner && secondary && <div className="mt-auto flex justify-start pt-4">{secondary}</div>}
      </div>

      {(disabled || !actionIconOnly) && (
      <div
        aria-hidden
        onClick={disabled ? undefined : onSelect}
        className={[
          // A secondary button, at the Button's own radius (radius.md), with the secondary
          // button's own hover when the pointer is on it — not when it is anywhere on the card.
          // Keyboard and screen readers reach the action through the stretched button, so this
          // stays out of the tab order.
          'relative mt-auto flex items-center justify-center gap-0.5 rounded-md border text-body-sm-medium transition-colors',
          compact ? 'mx-3.5 mb-3.5 h-8' : 'mx-5 mb-5 h-9',
          disabled
            ? 'border-border bg-subtle text-text-tertiary'
            : 'z-raised cursor-pointer border-border bg-surface text-text-primary hover:border-border-strong hover:bg-surface-hover',
        ].join(' ')}
      >
        {disabled ? (
          disabledLabel
        ) : (
          <>
            {actionLabel}
            <ChevronRight sx={{ fontSize: 18 }} />
          </>
        )}
      </div>
      )}
    </article>
  );
}
