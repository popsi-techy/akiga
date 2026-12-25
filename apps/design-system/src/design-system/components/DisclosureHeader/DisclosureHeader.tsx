'use client';

import * as React from 'react';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined';

/**
 * DisclosureHeader — the full-width row that opens and closes what is under it: its content on the
 * left, a chevron that turns, grey on hover. The whole row is the target.
 *
 * It is the header alone, for a card or list that draws its own frame and body. When the section can
 * be a bordered card of its own, use `Accordion`, which is header and body together. Show and hide in
 * a line of text is `TextAction` with `expanded`.
 *
 * The content cannot hold a button. Put a second control beside this one, not inside it.
 */
export interface DisclosureHeaderProps {
  open: boolean;
  onToggle: () => void;
  /** The id of the region it opens. */
  controls?: string;
  /** Names the row when its content does not. */
  ariaLabel?: string;
  /** `start` for a small "Show n" line: a chevron that points right, then down. @default 'end' */
  chevron?: 'start' | 'end';
  /** `none` runs edge to edge inside a frame; `md` and `lg` match a frame of their own. @default 'none' */
  corner?: 'none' | 'md' | 'lg';
  /** Its own outline and white ground, for a row that is not inside a frame. */
  outlined?: boolean;
  /** `start` keeps the chevron on the first line when the content runs to several. @default 'center' */
  align?: 'center' | 'start';
  /** Layout only: padding, gap, grid. */
  className?: string;
  children: React.ReactNode;
}

const CORNER = { none: 'focus-visible:ring-inset', md: 'rounded-md', lg: 'rounded-lg' } as const;

export function DisclosureHeader({
  open,
  onToggle,
  controls,
  ariaLabel,
  chevron = 'end',
  corner = 'none',
  outlined = false,
  align = 'center',
  className = 'gap-3 px-4 py-3',
  children,
}: DisclosureHeaderProps) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      aria-label={ariaLabel}
      onClick={onToggle}
      className={[
        'flex w-full min-w-0 p-0 text-left transition-colors hover:bg-surface-hover',
        align === 'start' ? 'items-start' : 'items-center',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        CORNER[corner],
        outlined ? 'border border-border bg-surface' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {chevron === 'start' && (
        <ChevronRightOutlined
          aria-hidden
          sx={{ fontSize: 16 }}
          className={`shrink-0 transition-transform duration-200 ${open ? 'rotate-90' : ''}`}
        />
      )}
      {children}
      {chevron === 'end' && (
        <ExpandMore
          aria-hidden
          sx={{ fontSize: 20 }}
          className={`shrink-0 text-icon transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      )}
    </button>
  );
}

export default DisclosureHeader;
