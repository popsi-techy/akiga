'use client';

import * as React from 'react';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';

/**
 * HoverCard — the details card an `InfoTip` opens: who or what a record is, one hover away,
 * without leaving the page. Reading and navigating stay separate decisions, so the card carries
 * its own link out.
 *
 * Measurements:
 * - **Padding 12px, equal to the Tooltip card's 12px corner.** Content then starts exactly at
 *   the corner's centre, so the curve and the inset read as one shape.
 * - **Width 288px.** That fits a name, an email and a two-column fact grid at 13px without
 *   truncating typical values.
 * - **Header and body split by a hairline.** The header names the record; the body holds facts.
 */
export interface HoverCardFact {
  label: string;
  value: React.ReactNode;
  /** Take the full width instead of one of the two columns. */
  wide?: boolean;
}

export interface HoverCardProps {
  /** Avatar, AppIcon or badge before the title. */
  leading?: React.ReactNode;
  title: React.ReactNode;
  /** One line under the title: an email, the application, the record type. */
  subtitle?: React.ReactNode;
  /** Opens the record's page. Omit when the record has no page. */
  onOpen?: () => void;
  /** Accessible name for the link out, e.g. "Open Emily Davis’s identity page". */
  openLabel?: string;
  /** Tooltip on the link out, Title Case, e.g. "Open Identity Page". */
  openTitle?: string;
  /** Facts in a two-column grid: caption label, value under it. */
  facts?: HoverCardFact[];
  /** Free body content, shown above the facts (e.g. a clamped description). */
  children?: React.ReactNode;
  /** Card width in px. @default 288 */
  width?: number;
}

export function HoverCard({ leading, title, subtitle, onOpen, openLabel, openTitle, facts, children, width = 288 }: HoverCardProps) {
  const hasBody = Boolean(children) || Boolean(facts?.length);
  return (
    <div className="text-left" style={{ width }}>
      <div className="flex items-center gap-2.5 p-3">
        {leading ? <span className="shrink-0">{leading}</span> : null}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-h5 leading-tight text-text-primary">{title}</span>
          {subtitle ? <span className="block truncate text-caption text-text-tertiary">{subtitle}</span> : null}
        </span>
        {onOpen ? (
          <button
            type="button"
            onClick={onOpen}
            aria-label={openLabel}
            title={openTitle}
            className="-mr-1 shrink-0 rounded-md p-1 text-icon transition-colors hover:bg-surface-hover hover:text-text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            <OpenInNewOutlined sx={{ fontSize: 16 }} />
          </button>
        ) : null}
      </div>
      {hasBody ? (
        <div className="flex flex-col gap-3 border-t border-border-subtle p-3">
          {children}
          {facts?.length ? (
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
              {facts.map((f) => (
                <div key={f.label} className={`min-w-0 ${f.wide ? 'col-span-2' : ''}`}>
                  <dt className="text-caption text-text-tertiary">{f.label}</dt>
                  <dd className="mt-0.5 min-w-0 truncate text-body-sm-strong text-text-primary">{f.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default HoverCard;
