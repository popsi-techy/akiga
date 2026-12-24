'use client';

import * as React from 'react';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { IconTile } from '../IconTile/IconTile';

/**
 * Accordion — one section that opens in place: a header row you can always see (icon, title with
 * its count, a line saying what is inside, a short summary on the right, the chevron) and a body
 * shown only when opened.
 *
 * For content that belongs on the page but not in the first view: secondary records a reader goes
 * looking for (earlier versions, archived items), not the content the page is about. Collapsed by
 * default. The whole header is the toggle, so the target is the full row, not the chevron.
 *
 * Not `NoticeList` (a status note inside a form) and not `Tabs` (peer sections of a page).
 */
export interface AccordionProps {
  title: string;
  /** Shown after the title as "Title (n)". */
  count?: number;
  /**
   * A small mark right after the title, on its line: what describes the thing itself, such as a
   * policy's severity chip. What the section holds (a count, a status) stays in `summary`.
   */
  titleAdornment?: React.ReactNode;
  /** One line under the title saying what the section holds. */
  description?: React.ReactNode;
  /** An outlined MUI icon, set in a neutral IconTile. */
  icon?: React.ReactNode;
  /**
   * A ready-made mark shown as is in place of `icon`, e.g. an `Avatar` with the item's initial when
   * the sections are named things (policies, teams) rather than kinds of content.
   */
  lead?: React.ReactNode;
  /** A short fact on the right of the header, e.g. "2 Drafts · 2 Inactive". */
  summary?: React.ReactNode;
  /**
   * One link or action for the whole section, between the summary and the chevron, such as "View
   * Violation". It sits beside the toggle, not inside it, so clicking it does not open the row.
   */
  action?: React.ReactNode;
  /** Open at first (uncontrolled). @default false */
  defaultOpen?: boolean;
  /** Controlled open state. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Body padding. `none` for a table or list that runs edge to edge. @default 'md' */
  padding?: 'none' | 'md';
  /**
   * `subtle` sits grey and unframed, for a group inside a white card whose rows are white cards of
   * their own: an outline there would be a third frame around one row. @default 'surface'
   */
  ground?: 'surface' | 'subtle';
  className?: string;
  children: React.ReactNode;
}

export function Accordion({
  title,
  count,
  titleAdornment,
  description,
  icon,
  lead,
  summary,
  action,
  defaultOpen = false,
  open: openProp,
  onOpenChange,
  padding = 'md',
  ground = 'surface',
  className,
  children,
}: AccordionProps) {
  const [openState, setOpenState] = React.useState(defaultOpen);
  const open = openProp ?? openState;
  const bodyId = React.useId();
  const toggle = () => {
    const next = !open;
    if (openProp === undefined) setOpenState(next);
    onOpenChange?.(next);
  };

  const chevron = (
    <ExpandMore
      aria-hidden
      sx={{ fontSize: 20 }}
      className={`shrink-0 text-icon transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
    />
  );

  return (
    <section className={['overflow-hidden', ground === 'subtle' ? 'rounded-lg bg-subtle' : 'rounded-lg border border-border bg-surface', className].filter(Boolean).join(' ')}>
      <div className={action != null ? 'flex items-stretch transition-colors hover:bg-surface-hover' : undefined}>
      <h3 className="m-0 min-w-0 flex-1">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={toggle}
          className={`flex h-full w-full items-center gap-3 py-3 pl-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle ${action != null ? 'pr-3' : 'pr-4 transition-colors hover:bg-surface-hover'}`}
        >
          {lead ?? (icon && <IconTile icon={icon} tone="neutral" size="sm" />)}
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-2">
              <span className="min-w-0 truncate text-body-sm-strong text-text-primary">
                {title}
                {count != null && <span className="tabular-nums"> ({count})</span>}
              </span>
              {titleAdornment != null && <span className="inline-flex shrink-0 items-center">{titleAdornment}</span>}
            </span>
            {description != null && <span className="mt-0.5 block truncate text-caption text-text-secondary">{description}</span>}
          </span>
          {summary != null && <span className="flex shrink-0 items-center gap-1.5 text-caption text-text-secondary">{summary}</span>}
          {action == null && chevron}
        </button>
      </h3>
      {action != null && (
        <>
          <span className="flex shrink-0 items-center">{action}</span>
          {/* The chevron still toggles. The header button already does it for keyboards and screen readers. */}
          <button type="button" tabIndex={-1} aria-hidden onClick={toggle} className="flex shrink-0 items-center pl-3 pr-4">
            {chevron}
          </button>
        </>
      )}
      </div>
      {open && (
        <div id={bodyId} role="region" aria-label={title} className={[ground === 'subtle' ? '' : 'border-t border-border', padding === 'md' ? 'p-4' : ''].join(' ')}>
          {children}
        </div>
      )}
    </section>
  );
}

export default Accordion;
