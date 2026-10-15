'use client';

import * as React from 'react';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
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
  children: React.ReactNode;
}

export function FormSection({
  title,
  icon,
  id,
  divided = false,
  spaced = false,
  hint,
  children,
}: FormSectionProps) {
  const generatedId = React.useId();
  const headingId = id ?? generatedId;

  return (
    <section
      aria-labelledby={headingId}
      className={divided ? 'mt-6 border-t border-border pt-6' : spaced ? 'mt-8' : undefined}
    >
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
          {title}
        </h3>
        {hint ? (
          <Tooltip title={hint}>
            <span
              tabIndex={0}
              aria-label={typeof hint === 'string' ? hint : undefined}
              className="inline-flex shrink-0 rounded-sm text-icon-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              <InfoOutlined sx={{ fontSize: 16 }} />
            </span>
          </Tooltip>
        ) : null}
      </div>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}
