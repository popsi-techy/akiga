'use client';

import * as React from 'react';

/**
 * Section — a heading, an optional action and description, and the content under it.
 *
 * It is the one way to title a group of content (ADR-0052). Spacing is not chosen per screen:
 *
 * - **Heading gap.** The gap below the heading is half its line height, snapped to the 4px grid
 *   (ADR-0053): a panel heading (13/18) gets 8px, a page heading (16/24) gets 12px.
 * - **No border by default.** Content is grouped by space and the heading (ADR-0054). Pass
 *   `boxed` only when the content is rows or a table, so the frame holds them.
 *
 * Inside a Drawer or Modal, sections are passed straight to the body, which spaces them 16px
 * apart. Never wrap them in your own `space-y-*`.
 */
export interface SectionProps {
  /**
   * The heading text. Title Case, a noun phrase. Omit only when a tab or heading right above
   * already names the content (e.g. a drawer's Decision tab); the section then has no header.
   */
  title?: React.ReactNode;
  /**
   * `panel` for drawers, modals and card sub-sections (`text-body-sm-strong`, h3); `page` for a
   * section on a page (`text-h5`, h2). @default 'panel'
   */
  level?: 'panel' | 'page';
  /** Right-aligned control on the heading line, e.g. a TextAction or a small Button. */
  action?: React.ReactNode;
  /** One short sentence under the heading saying what the section is for (ADR-0047). */
  description?: React.ReactNode;
  /**
   * Put the content in a bordered list frame (12px corner, no padding: rows bring their own,
   * `px-3 py-2.5` for 40px rows or `px-4 py-3` for 44px). Only for rows or a table. @default false
   */
  boxed?: boolean;
  /** Heading element id, for `aria-labelledby`. Generated when omitted. */
  id?: string;
  className?: string;
  children?: React.ReactNode;
}

const HEADING = {
  panel: { Tag: 'h3' as const, text: 'text-body-sm-strong', gap: 'mb-2' },
  page: { Tag: 'h2' as const, text: 'text-h5', gap: 'mb-3' },
};

export function Section({ title, level = 'panel', action, description, boxed = false, id, className = '', children }: SectionProps) {
  const generated = React.useId();
  const headingId = id ?? generated;
  const h = HEADING[level];
  const content = boxed ? <div className="overflow-hidden rounded-lg border border-border bg-surface">{children}</div> : children;
  if (title == null) return <section className={className}>{content}</section>;
  return (
    <section aria-labelledby={headingId} className={className}>
      <div className={h.gap}>
        <div className="flex items-center justify-between gap-3">
          <h.Tag id={headingId} className={`min-w-0 ${h.text} text-text-primary`}>
            {title}
          </h.Tag>
          {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
        </div>
        {description ? <p className="mt-0.5 text-body-sm text-text-secondary">{description}</p> : null}
      </div>
      {content}
    </section>
  );
}

export default Section;
