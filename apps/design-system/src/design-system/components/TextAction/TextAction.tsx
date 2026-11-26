'use client';

import * as React from 'react';
import Link from 'next/link';

/**
 * TextAction — a text-only control with a leading icon, in link blue (`text.link`). The way an
 * empty value offers its fix in place: "Assign Manager", "Add Sponsor", "Add Owner", "Link"
 * (ADR-0034).
 *
 * The icon says what kind of thing the click does (add a person, link an account) before the
 * words are read, and replaces the typed "+" that some cells used and others did not. It stays
 * blue with the words — never brand orange, which belongs to the page's one next action.
 */
export interface TextActionProps {
  /** A 16px outlined icon, e.g. `<AddOutlined />` or `<LinkOutlined />`. */
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick?: () => void;
  /** Renders a link instead of a button. */
  href?: string;
  /** Names the row when the visible text does not, e.g. "Assign a manager to Priya Sharma". */
  ariaLabel?: string;
  /**
   * Put the icon after the text. For a link that goes somewhere ("App Accounts →"), the arrow
   * reads as the direction of travel; leading icons stay for actions ("+ Add"). @default 'start'
   */
  iconPosition?: 'start' | 'end';
}

const CLASS =
  'inline-flex items-center gap-1 rounded-sm text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle [&_svg]:!text-[16px]';

export function TextAction({ icon, children, onClick, href, ariaLabel, iconPosition = 'start' }: TextActionProps) {
  const mark = (
    <span aria-hidden className="inline-flex shrink-0">
      {icon}
    </span>
  );
  const content = (
    <>
      {iconPosition === 'start' && mark}
      {children}
      {iconPosition === 'end' && mark}
    </>
  );
  // stopPropagation: inside a clickable table row, the action must not also open the row.
  if (href) {
    return (
      <Link href={href} aria-label={ariaLabel} className={CLASS} onClick={(e) => e.stopPropagation()}>
        {content}
      </Link>
    );
  }
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      className={CLASS}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
    >
      {content}
    </button>
  );
}

export default TextAction;
