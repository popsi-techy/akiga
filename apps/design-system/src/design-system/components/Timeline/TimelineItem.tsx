'use client';

import * as React from 'react';

/**
 * The tone of a timeline node — the same status families the chips use, so a stage
 * marked Done and its node agree without either side choosing a colour.
 */
export type TimelineTone = 'success' | 'info' | 'warning' | 'danger' | 'caution' | 'neutral';

/**
 * The vertical connector between nodes: a 6px dash with a 2px gap.
 *
 * Dashed rather than solid because the line joins events that are separate in time, not
 * a continuous quantity — and it is drawn in two pieces, above and below the node, so it
 * never runs under the icon.
 *
 * Exported so a compact trace (16px marks instead of 36px nodes, e.g. a run block's
 * Evaluation checks) draws the same rail. It centres itself in its positioned parent; the
 * caller sets `top`/`bottom` via `className`.
 */
export function TimelineDash({ className }: { className: string }) {
  return (
    <div
      aria-hidden
      className={['absolute left-1/2 w-px -translate-x-1/2', className].join(' ')}
      style={{
        backgroundImage:
          'repeating-linear-gradient(to bottom, var(--ds-color-border-default) 0, var(--ds-color-border-default) 6px, transparent 6px, transparent 8px)',
      }}
    />
  );
}

/**
 * One row of a vertical timeline: a tinted node with an icon, its connectors, and
 * whatever the caller wants beside it.
 *
 * ## Why this is shared
 *
 * The SoD review timeline and the request lifecycle are the same object — a column of
 * dated events, each with a state — and were drawn twice, in two files, with two sets of
 * hand-written class names. This owns the rail; each feature owns what sits beside it.
 * The bodies genuinely differ (a decision card, a stage with its approval hops), so the
 * shared part stops at the node and the line.
 *
 * `ring-4` in the page's own colour is what lets the dash pass behind the node without
 * touching it: the ring paints the background as a halo, so no gap has to be measured.
 * `ground` says which colour that is.
 */
export function TimelineItem({
  icon,
  tone,
  first = false,
  last = false,
  ground = 'surface',
  children,
}: {
  icon: React.ReactNode;
  tone: TimelineTone;
  /** No connector above the first node, none below the last. */
  first?: boolean;
  last?: boolean;
  /**
   * What the rail is drawn on. The node's halo has to paint the *page's* colour to hide
   * the dash behind it, so a rail on a tinted canvas needs to know — a `surface` halo on
   * a subtle ground is a white ring around every node.
   */
  ground?: 'surface' | 'subtle';
  children: React.ReactNode;
}) {
  const neutral = tone === 'neutral';
  return (
    <li className="relative flex gap-3.5">
      <div className="relative flex w-9 shrink-0 justify-center self-stretch">
        {!first && <TimelineDash className="top-0 h-9" />}
        {!last && <TimelineDash className="bottom-0 top-9" />}
        <span
          className={[
            'relative z-raised grid h-9 w-9 shrink-0 place-items-center rounded-full border ring-4',
            ground === 'subtle' ? 'ring-subtle' : 'ring-surface',
          ].join(' ')}
          style={{
            // A node nobody has reached yet is drawn on the surface rather than tinted:
            // a "waiting" stage should not carry as much colour as one that happened.
            backgroundColor: neutral
              ? 'var(--ds-color-surface-default)'
              : `var(--ds-color-status-${tone}-subtle)`,
            borderColor: neutral
              ? 'var(--ds-color-border-default)'
              : `var(--ds-color-status-${tone}-border)`,
            color: neutral ? 'var(--ds-color-text-tertiary)' : `var(--ds-color-status-${tone}-fg)`,
          }}
          aria-hidden
        >
          {icon}
        </span>
      </div>
      <div className={['min-w-0 flex-1', last ? 'pb-0' : 'pb-4'].join(' ')}>{children}</div>
    </li>
  );
}

export default TimelineItem;

/**
 * A fold in the timeline: steps hidden between two items, drawn as a "ghost" card — the same
 * size as the cards around it, but dashed and unfilled, so it reads as a placeholder for
 * steps that exist and are tucked away. Its marker on the line is the expand chevrons.
 * The whole card is the control.
 *
 * Use it for history the reader did not come for (earlier approval levels): the head and
 * the tail of the chain stay as items, the middle folds. `summary` is the caption under
 * the label (e.g. "All completed · Sep 7 – Sep 8"); `aside` sits at the right (e.g. an
 * AvatarGroup).
 */
export function TimelineFold({
  open,
  onToggle,
  label,
  summary,
  aside,
  ground = 'surface',
  anchorRef,
}: {
  /** Ref to the fold's row, e.g. to scroll back to it after collapsing. */
  anchorRef?: React.Ref<HTMLLIElement>;
  open: boolean;
  onToggle: () => void;
  /** The card's title, e.g. "2 Earlier Levels"; prefixed with "Hide" when open. */
  label: string;
  summary?: React.ReactNode;
  aside?: React.ReactNode;
  ground?: 'surface' | 'subtle';
}) {
  const Icon = open ? FoldLessIcon : FoldMoreIcon;
  return (
    <li ref={anchorRef} className="relative flex scroll-my-4 gap-3.5">
      <div className="relative flex w-9 shrink-0 justify-center self-stretch">
        <TimelineDash className="top-0 h-9" />
        <TimelineDash className="bottom-0 top-9" />
        <span
          className={[
            'relative z-raised grid h-9 w-9 shrink-0 place-items-center rounded-full border border-dashed border-border-strong text-text-tertiary ring-4',
            ground === 'subtle' ? 'bg-subtle ring-subtle' : 'bg-surface ring-surface',
          ].join(' ')}
          aria-hidden
        >
          <Icon />
        </span>
      </div>
      <div className="min-w-0 flex-1 pb-4">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex w-full items-center gap-3 rounded-lg border border-dashed border-border-strong bg-surface px-4 py-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body-strong text-text-primary">{open ? `Hide ${label}` : label}</span>
            {summary && !open && <span className="mt-0.5 block truncate text-caption text-text-secondary">{summary}</span>}
          </span>
          {aside && !open && <span className="flex shrink-0 items-center">{aside}</span>}
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="currentColor"
            className="shrink-0 text-icon transition-transform duration-150"
            style={{ transform: open ? 'rotate(180deg)' : undefined }}
            aria-hidden
          >
            <path d="M16.59 8.59 12 13.17 7.41 8.59 6 10l6 6 6-6z" />
          </svg>
        </button>
      </div>
    </li>
  );
}

/** Chevrons pointing apart: there is more here. Drawn to the 24px icon grid, 18px. */
function FoldMoreIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M7 9l5-5 5 5M7 15l5 5 5-5" />
    </svg>
  );
}

/** Chevrons pointing together: fold it back. */
function FoldLessIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M7 4l5 5 5-5M7 20l5-5 5 5" />
    </svg>
  );
}
