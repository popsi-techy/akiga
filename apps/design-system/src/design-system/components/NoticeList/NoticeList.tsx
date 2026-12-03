'use client';

import * as React from 'react';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { StatusChip } from '../StatusChip/StatusChip';

export type NoticeListTone = 'neutral' | 'info' | 'warning';

export interface NoticeListItem {
  id: string;
  /** What the row names: a role, a path, a related record. */
  label: string;
  /** Leading icon for the row (outlined, uncoloured). */
  icon?: React.ReactNode;
  /** A neutral type chip beside the label, e.g. "Technical Role". */
  tag?: string;
  /** Right-aligned fact about the row, e.g. "Ended Nov 27, 2026". */
  meta?: React.ReactNode;
  /** Greys the label: the row no longer applies (ended, revoked). */
  muted?: boolean;
}

/**
 * NoticeList — a status note that carries a short list of the things it is about.
 *
 * Where an InfoBanner says one thing, a NoticeList says one thing *about these items*: a title in
 * the tone's ink, the items as white rows on the tinted note (icon, label, type chip, a fact on the
 * right), and a closing line that says what follows from them. It sits inside a form, next to the
 * choice it informs — e.g. under an access decision, the other paths that grant the same access.
 *
 * `collapsible` makes it progressive: one line (title, a short `summary` on the right, a chevron)
 * that opens to the rows, for context a reader needs only when the choice turns on it. `neutral` is
 * the quiet tone for that kind of context; `info` and `warning` for a note that must be read.
 *
 * Keep it to a handful of rows; a long list belongs in a table.
 */
export interface NoticeListProps {
  tone?: NoticeListTone;
  /** One sentence naming what the rows have in common. */
  title: string;
  items: NoticeListItem[];
  /** What follows from the rows, e.g. what a decision will do. */
  footer?: React.ReactNode;
  /** One line that opens to the rows. @default false */
  collapsible?: boolean;
  /** (collapsible) Open at first. @default false */
  defaultOpen?: boolean;
  /** (collapsible) A short fact on the right of the closed line, e.g. "1 Active · 1 Ended". */
  summary?: React.ReactNode;
  /** Replaces the tone's icon before the title. */
  icon?: React.ReactNode;
  /**
   * The primary fact, always visible, that the rows are "also" about (e.g. the path under review).
   * With a lead the note becomes a white card: `leadTitle`, the lead in a grey bar, then a grey
   * `title` bar that opens to the other rows. `tone` does not apply.
   */
  lead?: React.ReactNode;
  /** (with lead) Heading above the lead, with the icon, e.g. "Path Under Review". */
  leadTitle?: string;
  className?: string;
}

// Literal class strings per tone so Tailwind keeps them in the build.
const TONE: Record<NoticeListTone, { wrap: string; ink: string; Icon: typeof InfoOutlined }> = {
  neutral: {
    wrap: 'border-border-subtle bg-subtle',
    ink: 'text-text-primary',
    Icon: InfoOutlined,
  },
  info: {
    wrap: 'border-[var(--ds-color-status-info-border)] bg-[var(--ds-color-status-info-wash)]',
    ink: 'text-[var(--ds-color-status-info-fg)]',
    Icon: InfoOutlined,
  },
  warning: {
    wrap: 'border-[var(--ds-color-status-warning-border)] bg-[var(--ds-color-status-warning-wash)]',
    ink: 'text-[var(--ds-color-status-warning-fg)]',
    Icon: WarningAmberOutlined,
  },
};

/** Icons at a set size, whatever size the caller's icon defaults to. */
const rowIcon = (icon: React.ReactNode, size: number) =>
  React.isValidElement<{ sx?: object }>(icon) ? React.cloneElement(icon, { sx: { ...(icon.props.sx ?? {}), fontSize: size } }) : icon;

export function NoticeList({
  tone = 'info',
  title,
  items,
  footer,
  collapsible = false,
  defaultOpen = false,
  summary,
  icon,
  lead,
  leadTitle,
  className,
}: NoticeListProps) {
  const t = TONE[tone];
  const [open, setOpen] = React.useState(!collapsible || defaultOpen);
  const bodyId = React.useId();
  const titleIcon = icon ? (
    <span className={`inline-flex shrink-0 ${tone === 'neutral' ? 'text-icon' : ''}`}>{rowIcon(icon, 18)}</span>
  ) : (
    <t.Icon sx={{ fontSize: 18 }} className={`shrink-0 ${tone === 'neutral' ? 'text-icon' : ''}`} aria-hidden />
  );
  const heading = (
    <>
      {titleIcon}
      <span className="min-w-0 flex-1 text-left">{title}</span>
    </>
  );
  const rows = items.length > 0 && (
    // Each item its own white card, so every row reads as a thing of its own.
    <ul className={lead != null ? 'space-y-1.5' : 'space-y-2'}>
      {items.map((i) => (
        <li key={i.id} className={`flex items-center justify-between gap-3 rounded-md border border-border-subtle bg-surface ${lead != null ? 'px-3 py-2' : 'px-3 py-2.5'}`}>
          <span className="flex min-w-0 items-center gap-2">
            {i.icon && <span className="inline-flex shrink-0 text-icon">{rowIcon(i.icon, 16)}</span>}
            <span className={`min-w-0 truncate text-body-sm ${i.muted ? 'text-text-secondary' : 'text-text-primary'}`}>{i.label}</span>
            {i.tag && <StatusChip dot={false} intent="neutral" label={i.tag} />}
          </span>
          {i.meta != null && <span className="shrink-0 text-caption text-text-secondary">{i.meta}</span>}
        </li>
      ))}
    </ul>
  );
  const chevron = <ExpandMore sx={{ fontSize: 20 }} className={`shrink-0 text-icon transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden />;

  // With a lead: a white card. A heading names the set; the lead and the toggle are grey bars of the
  // same shape, so the item in focus and "the others" read as two entries of one list. The toggle's
  // bar opens in place to the other rows (white rows on the grey).
  if (lead != null) {
    return (
      <aside role="note" aria-label={leadTitle ?? title} className={['rounded-lg border border-border bg-surface p-3', className].filter(Boolean).join(' ')}>
        {leadTitle && (
          <p className="mb-2 flex items-center gap-2 text-body-sm-strong text-text-primary">
            {icon && titleIcon}
            {leadTitle}
          </p>
        )}
        {/* Lead and the rest read as one stack, as segments of the SAMA readiness bar do: 2px
            apart, the outer corners rounded and the seam between them square. */}
        <div className={`bg-subtle px-3 py-2 ${items.length > 0 ? 'rounded-t-md' : 'rounded-md'}`}>{lead}</div>
        {items.length > 0 && (
          <div className="mt-0.5 rounded-b-md bg-subtle">
            {collapsible ? (
              <button
                type="button"
                aria-expanded={open}
                aria-controls={bodyId}
                onClick={() => setOpen((o) => !o)}
                className="flex w-full items-center gap-2 rounded-b-md px-3 py-2 text-body-sm-medium text-text-secondary hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
              >
                <span className="min-w-0 flex-1 text-left">{title}</span>
                {summary != null && <span className="shrink-0">{summary}</span>}
                {chevron}
              </button>
            ) : (
              <p className="px-3 py-2 text-body-sm-medium text-text-secondary">{title}</p>
            )}
            {open && (
              <div id={bodyId} className="px-2 pb-2">
                {rows}
                {footer != null && <p className="mt-3 px-1 text-body-sm text-text-primary">{footer}</p>}
              </div>
            )}
          </div>
        )}
      </aside>
    );
  }

  return (
    <aside role="note" aria-label={title} className={['rounded-lg border', t.wrap, className].filter(Boolean).join(' ')}>
      {collapsible ? (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((o) => !o)}
          className={`flex w-full items-center gap-2 rounded-lg px-4 py-3 text-body-sm-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle ${t.ink}`}
        >
          {heading}
          {summary != null && <span className="shrink-0 text-caption text-text-secondary">{summary}</span>}
          {chevron}
        </button>
      ) : (
        <p className={`flex items-center gap-2 px-4 pt-3.5 text-body-sm-strong ${t.ink}`}>{heading}</p>
      )}
      {open && (
        <div id={bodyId} className={collapsible ? 'px-4 pb-3.5' : 'px-4 pb-3.5 pt-3'}>
          {rows}
          {footer != null && <p className="mt-3 text-body-sm text-text-primary">{footer}</p>}
        </div>
      )}
    </aside>
  );
}
