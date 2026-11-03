'use client';

import * as React from 'react';
import { color } from '../../tokens/tokens';

export type AvailabilityTone = 'info' | 'warning' | 'danger' | 'success';

export interface AvailabilityProps {
  /** Short verdict. Omit it when the lists are the whole story. */
  headline?: string;
  /** Names that are down or degraded. */
  down?: string[];
  /** Names that still work. */
  up?: string[];
  /** Label over the down list. @default 'Does not work' */
  downLabel?: string;
  /** Label over the up list. @default 'Works' */
  upLabel?: string;
  /**
   * Kept for callers. State lives on each row as a mark, not as a wash on the box.
   * @default 'warning'
   */
  tone?: AvailabilityTone;
  /** One line under the headline — what happens next. */
  note?: string;
  className?: string;
}

/**
 * The same 6px circle StatusChip uses. A vector circle stays round at 125%
 * scaling; a rounded box does not. Down uses danger.mark (4.68:1 on surface);
 * up uses success.mark (4.64:1). Warning yellow is 1.53:1 — it cannot be a
 * state light on white.
 */
function StateDot({ intent }: { intent: 'danger' | 'success' }) {
  return (
    <svg aria-hidden width="6" height="6" viewBox="0 0 6 6" className="shrink-0">
      <circle cx="3" cy="3" r="3" fill={color.status[intent].mark} />
    </svg>
  );
}

function Rows({
  label,
  items,
  intent,
}: {
  label: string;
  items: string[];
  intent: 'danger' | 'success';
}) {
  if (items.length === 0) return null;
  return (
    <section aria-label={label}>
      <h3 className="text-caption text-text-tertiary">{label}</h3>
      <ul className="mt-1">
        {items.map((item) => (
          <li key={item} className="flex items-center gap-2.5 py-1">
            <StateDot intent={intent} />
            <span className="text-body-sm text-text-primary">{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Availability — what is down, then what still works.
 *
 * A Linear-style inventory: a hairline panel, a headline, a lede, then one
 * stacked list. Each name carries a state light. There is no wash, no second
 * column, and no colour per pane — the mark on the row is the status.
 */
export function Availability({
  headline,
  down = [],
  up = [],
  downLabel = 'Does not work',
  upLabel = 'Works',
  tone: _tone = 'warning',
  note,
  className = '',
}: AvailabilityProps) {
  return (
    <aside className={`rounded-md border border-border bg-subtle px-4 py-3 ${className}`.trim()}>
      {headline ? <p className="text-body-sm-strong text-text-primary">{headline}</p> : null}
      {note ? (
        <p className={`text-caption text-text-secondary ${headline ? 'mt-0.5' : ''}`.trim()}>{note}</p>
      ) : null}
      <div className={headline || note ? 'mt-3 flex flex-col gap-3' : 'flex flex-col gap-3'}>
        <Rows label={downLabel} items={down} intent="danger" />
        <Rows label={upLabel} items={up} intent="success" />
      </div>
    </aside>
  );
}

export default Availability;
