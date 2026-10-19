'use client';

import * as React from 'react';

/**
 * EmptyState — what a card or panel shows when it has nothing to show.
 *
 * An outlined icon in a soft, ringed circle, then one sentence saying what is missing
 * (and, optionally, a second line and an action). It centres itself in whatever space the
 * card gives it, so an empty card keeps its height and reads as "nothing here yet" rather
 * than as a chart that failed to load.
 *
 * The icon is the illustration: an MUI *outlined* glyph naming what would be here — people
 * for accounts, a shield for entitlements — not a generic document.
 */
export interface EmptyStateProps {
  /** An outlined MUI icon for the thing that is missing. */
  icon: React.ReactNode;
  /** One sentence: what is not here yet. */
  title: string;
  /** Optional second line: why, or what makes it appear. */
  description?: string;
  /** Optional action — a secondary Button or a link. */
  action?: React.ReactNode;
  /** `sm` for a card in a grid; `md` for a page or a large panel. @default 'sm' */
  size?: 'sm' | 'md';
}

export function EmptyState({ icon, title, description, action, size = 'sm' }: EmptyStateProps) {
  const outer = size === 'md' ? 'h-20 w-20' : 'h-16 w-16';
  const inner = size === 'md' ? 'h-16 w-16' : 'h-[52px] w-[52px]';
  return (
    <div className="flex h-full min-h-[160px] flex-col items-center justify-center px-6 py-6 text-center">
      {/* A hairline ring around a soft disc: enough form to read as an illustration,
          quiet enough not to compete with the cards beside it. */}
      <span className={['grid place-items-center rounded-full border border-border bg-surface', outer].join(' ')} aria-hidden>
        {/* A grey disc with the glyph knocked out in white — a decorative illustration
            (aria-hidden), so it is not held to text contrast. The glyph is sized here
            because an MUI icon sets its own font-size and ignores the parent's. */}
        <span
          className={[
            'grid place-items-center rounded-full [&>svg]:block',
            size === 'md' ? '[&>svg]:!h-8 [&>svg]:!w-8' : '[&>svg]:!h-7 [&>svg]:!w-7',
            inner,
          ].join(' ')}
          style={{ background: 'var(--ds-color-border-default)', color: 'var(--ds-color-surface-default)' }}
        >
          {icon}
        </span>
      </span>
      {/* md is a page or a large panel: a real heading and a readable line under it, so a tab
          that is empty reads like a page, not like a card's footnote. sm stays quiet for cards. */}
      {size === 'md' ? (
        <>
          <h2 className="mt-4 max-w-md text-h5 text-text-primary">{title}</h2>
          {description && <p className="mt-1.5 max-w-md text-body-sm text-text-secondary">{description}</p>}
          {action && <div className="mt-5">{action}</div>}
        </>
      ) : (
        <>
          <p className="mt-3 max-w-xs text-body-sm text-text-secondary">{title}</p>
          {description && <p className="mt-1 max-w-xs text-caption text-text-tertiary">{description}</p>}
          {action && <div className="mt-4">{action}</div>}
        </>
      )}
    </div>
  );
}

export default EmptyState;
