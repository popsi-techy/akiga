'use client';

import * as React from 'react';
import ChevronRight from '@mui/icons-material/ChevronRight';
import { Tooltip } from '../Tooltip/Tooltip';

/**
 * PathTrail — a chain of records between two ends ("via A › B"), e.g. the entitlements an
 * inherited one passes through.
 *
 * - **`inline`.** The whole chain on one line, at caption size, each step truncating. Use it under
 *   a name where there is room.
 * - **`summary`.** A few words ("2 Children in Between") with a dotted underline. The chain is in
 *   a hover card, so a deep path never stretches or wraps a table row.
 *
 * In the card, more than two steps between the ends collapse to the first, "N more" and the last,
 * so a deep chain keeps a short card.
 */
export interface PathStep {
  id: string;
  label: string;
}

export interface PathTrailProps {
  /** The steps between the ends, in order. */
  steps: PathStep[];
  /** @default 'inline' */
  mode?: 'inline' | 'summary';
  /** Summary only: the words in the cell, e.g. "2 Children in Between". */
  label?: string;
  /** Summary only: the chain's ends, drawn strong with a brand dot at the top and foot of the card. */
  from?: PathStep;
  to?: PathStep;
  /** Summary only: the card's caption heading. @default 'Path' */
  cardTitle?: string;
  /** Summary only: a one-line note under the chain, shown when both ends are given. */
  cardNote?: string;
  /** Inline only: the word before the chain. @default 'via' */
  prefix?: string;
}

export function PathTrail({ steps, mode = 'inline', label, from, to, cardTitle = 'Path', cardNote, prefix = 'via' }: PathTrailProps) {
  const chain = steps.map((v) => v.label);
  if (mode === 'inline')
    return (
      <span className="flex min-w-0 items-center gap-0.5 text-caption text-text-secondary" title={`${prefix} ${chain.join(' › ')}`}>
        <span className="mr-0.5 shrink-0">{prefix}</span>
        {steps.map((v, i) => (
          <React.Fragment key={v.id}>
            {i > 0 && <ChevronRight sx={{ fontSize: 14 }} className="shrink-0 text-icon-subtle" aria-hidden />}
            <span className="truncate">{v.label}</span>
          </React.Fragment>
        ))}
      </span>
    );
  const text = label ?? `${steps.length} in Between`;
  return (
    <Tooltip variant="card" placement="top" title={<PathCard steps={steps} from={from} to={to} title={cardTitle} note={cardNote} />}>
      <span
        tabIndex={0}
        aria-label={`${text}, ${prefix} ${chain.join(', then ')}`}
        className="block min-w-0 cursor-default truncate rounded-xs text-body-sm text-text-secondary underline decoration-border-strong decoration-dotted underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        {text}
      </span>
    </Tooltip>
  );
}

type Line = (PathStep & { end?: boolean }) | { more: number };

/** One step a line, joined by a rail: the ends strong with a brand dot, the steps between regular. */
function PathCard({ steps, from, to, title, note }: { steps: PathStep[]; from?: PathStep; to?: PathStep; title: string; note?: string }) {
  const ends = Boolean(from && to);
  const middle: Line[] = steps.length > 2 ? [steps[0], { more: steps.length - 2 }, steps[steps.length - 1]] : steps;
  const lines: Line[] = ends ? [{ ...from!, end: true }, ...middle, { ...to!, end: true }] : middle;
  return (
    // Padding 12px = the card's 12px corner (ADR-0051), like HoverCard.
    <div className="w-[280px] p-3 text-left">
      <p className="text-caption text-text-tertiary">{title}</p>
      <ol className="mt-2">
        {lines.map((s, i) => {
          const rail = i < lines.length - 1 ? <span aria-hidden className="absolute left-[3.5px] top-3 h-full w-px bg-border" /> : null;
          if ('more' in s)
            return (
              <li key="more" className="relative flex items-center gap-2.5 pb-2">
                {rail}
                <span aria-hidden className="relative flex h-2 w-2 shrink-0 flex-col items-center justify-center gap-[2px] bg-surface">
                  <span className="h-[2px] w-[2px] rounded-full bg-icon-subtle" />
                  <span className="h-[2px] w-[2px] rounded-full bg-icon-subtle" />
                </span>
                <span className="text-caption text-text-tertiary">{s.more} more</span>
              </li>
            );
          return (
            <li key={`${s.id}-${i}`} className="relative flex items-center gap-2.5 pb-2 last:pb-0">
              {rail}
              <span aria-hidden className={`relative h-2 w-2 shrink-0 rounded-full ${s.end ? 'bg-brand' : 'border border-border-strong bg-surface'}`} />
              <span className={`min-w-0 truncate text-text-primary ${s.end ? 'text-body-sm-strong' : 'text-body-sm'}`}>{s.label}</span>
            </li>
          );
        })}
      </ol>
      {ends && note ? <p className="mt-2 border-t border-border-subtle pt-2 text-caption text-text-secondary">{note}</p> : null}
    </div>
  );
}

export default PathTrail;
