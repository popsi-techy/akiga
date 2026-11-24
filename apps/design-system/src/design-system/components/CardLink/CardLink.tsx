'use client';

import * as React from 'react';
import Link from 'next/link';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined';
import { Tooltip } from '../Tooltip/Tooltip';

/**
 * CardLink — a card's way out to the full page behind it, in the Card header's `action` slot
 * (ADR-0031). Which form it takes depends on what the card shows:
 *
 * - **A list** (rows of records — resources, activity, owners): pass `count`, and it reads
 *   **Show All (n)** as a blue text link. A list shows a slice, and the reader's question is
 *   "how many more?"; the count answers it, and the words say the destination is that same
 *   list in full.
 * - **A chart or a summary** (a donut, a status reading): omit `count`, and it is the
 *   **arrow** icon, with `label` as its tooltip. There is no "all" of a chart to show — the
 *   arrow only says "open the page behind this".
 *
 * Either way it sits on the header's right edge with a negative block margin, so the header
 * stays the height of its neighbours, and `label` names the destination for assistive tech.
 */
export interface CardLinkProps {
  /** A page to open. Give this or `onClick`. */
  href?: string;
  /** An in-page destination instead of a route, e.g. switching to a tab on the same page. */
  onClick?: () => void;
  /** The destination, e.g. "Application Resources" — the arrow's tooltip and the link's accessible name. */
  label: string;
  /** The list's full size. Set it on list cards to render "Show All (n)"; omit it on charts. */
  count?: number;
}

/** The link, or a button when the destination is on this page. Forwards its ref for the Tooltip. */
const Target = React.forwardRef<
  HTMLAnchorElement & HTMLButtonElement,
  { href?: string; onClick?: () => void; className: string; children: React.ReactNode; 'aria-label': string }
>(function Target({ href, onClick, className, children, ...rest }, ref) {
  return href ? (
    <Link ref={ref} href={href} className={className} {...rest}>
      {children}
    </Link>
  ) : (
    <button ref={ref} type="button" onClick={onClick} className={`p-0 ${className}`} {...rest}>
      {children}
    </button>
  );
});

export function CardLink({ href, onClick, label, count }: CardLinkProps) {
  if (count !== undefined) {
    return (
      <Target
        href={href}
        onClick={onClick}
        aria-label={`Show all ${count} in ${label}`}
        className="-my-1 whitespace-nowrap rounded-md px-1 text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        Show All ({count.toLocaleString()})
      </Target>
    );
  }
  return (
    <Tooltip title={label}>
      <Target
        href={href}
        onClick={onClick}
        aria-label={label}
        className="-my-1 grid h-7 w-7 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        <ArrowForwardOutlined sx={{ fontSize: 18 }} />
      </Target>
    </Tooltip>
  );
}

export default CardLink;
