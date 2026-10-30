'use client';

import * as React from 'react';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined';
import { Tooltip } from '../Tooltip/Tooltip';

/**
 * FormSection — a named group of fields inside a Drawer or Modal.
 *
 * SettingsSection is the wrong tool here: it is a tenant-admin page heading
 * with its own Save. A drawer saves once in the footer. The groups are still
 * a sequence of peers, so they divide with a hairline — they are not cards
 * (visual language §3.2: structure carries hierarchy, not boxes).
 *
 * Why MUI was insufficient: MUI has no form-group primitive that matches this
 * type and spacing contract. A one-off `space-y-5` stack with ad-hoc headings
 * would drift the first time a second drawer copied it.
 *
 * The title is `h5` (16px) with an outlined 18px icon. The drawer title stays
 * `h4` (18px) — two steps, so the group does not compete. No description
 * under the heading: the title names the job; field hints carry the why. When the
 * section itself needs a sentence of why, it goes in `hint` — an info icon beside the
 * heading, the same affordance a field label uses.
 */
export interface FormSectionProps {
  title: string;
  /**
   * Outlined MUI icon at 18px (`sx={{ fontSize: 18 }}`), uncoloured — it
   * inherits `icon.default`. Decorative; the heading text is the name.
   */
  icon?: React.ReactNode;
  /** Stable id for the heading. Generated when omitted. */
  id?: string;
  /** Hairline above this section. Pass on every section after the first. */
  divided?: boolean;
  /**
   * Space above this section, with no hairline — for a drawer whose sections read better
   * separated by space alone. Pass on every section after the first, instead of `divided`.
   */
  spaced?: boolean;
  /** One sentence of why, shown from an info icon beside the heading. */
  hint?: React.ReactNode;
  /**
   * The heading becomes a toggle that shows and hides the fields — for an optional group a
   * form can be completed without (custom attributes). Shows `count` beside the title so the
   * collapsed row still says what is inside.
   */
  collapsible?: boolean;
  /** Open on first render when collapsible. @default false */
  defaultOpen?: boolean;
  /**
   * Controlled open state, for when the form must open the section itself — a required field
   * inside it failed validation. Pair with `onOpenChange`.
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Number of fields inside, shown as "Title (n)" when collapsible. */
  count?: number;
  /**
   * One line under a collapsible title saying what is inside without opening it — how much is
   * filled, what is required. A collapsed group must never hide that a field is required.
   */
  summary?: React.ReactNode;

  children: React.ReactNode;
}

export function FormSection({
  title,
  icon,
  id,
  divided = false,
  spaced = false,
  hint,
  collapsible = false,
  defaultOpen = false,
  open: openProp,
  onOpenChange,
  count,
  summary,
  children,
}: FormSectionProps) {
  const generatedId = React.useId();
  const headingId = id ?? generatedId;
  const bodyId = `${headingId}-body`;
  const [openState, setOpenState] = React.useState(defaultOpen);
  const open = !collapsible || (openProp ?? openState);
  const toggle = () => {
    const next = !open;
    if (openProp === undefined) setOpenState(next);
    onOpenChange?.(next);
  };
  const titleText = collapsible && count != null ? `${title} (${count})` : title;

  const hintIcon = hint ? (
    <Tooltip title={hint}>
      <span
        tabIndex={0}
        aria-label={typeof hint === 'string' ? hint : undefined}
        className="inline-flex shrink-0 rounded-sm text-icon-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        <InfoOutlined sx={{ fontSize: 16 }} />
      </span>
    </Tooltip>
  ) : null;
  const spacing = divided ? 'mt-6 border-t border-border pt-6' : spaced ? 'mt-8' : undefined;

  if (collapsible) {
    // A plain settings card — grey, no border — whose whole header toggles the fields under it.
    // Open, it splits: the grey header on top, a hairline, and the fields on white below, with an
    // outline so the white half still reads as part of the card.
    return (
      <section
        aria-labelledby={headingId}
        className={['overflow-hidden rounded-md', open ? 'ring-1 ring-border' : '', spacing ?? ''].join(' ')}
      >
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={toggle}
          className="flex w-full items-center gap-4 bg-subtle px-3 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
        >
          <span className="min-w-0 flex-1">
            <h3 id={headingId} className="text-body-sm-medium text-text-primary">
              {titleText}
            </h3>
            {summary != null ? <span className="block text-caption text-text-secondary">{summary}</span> : null}
          </span>
          <ExpandMoreOutlined
            aria-hidden
            sx={{ fontSize: 20 }}
            className={`shrink-0 text-icon transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>
        <div id={bodyId} hidden={!open} className="space-y-4 border-t border-border bg-surface px-3 py-4">
          {children}
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby={headingId} className={spacing}>
      <div className="flex items-center gap-2">
        {icon != null ? (
          <span
            aria-hidden
            className="inline-flex h-[18px] w-[18px] shrink-0 text-icon [&_svg]:block"
          >
            {icon}
          </span>
        ) : null}
        <h3 id={headingId} className="text-h5 text-text-primary">
          {titleText}
        </h3>
        {hintIcon}
      </div>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}
