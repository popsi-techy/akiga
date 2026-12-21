'use client';

import * as React from 'react';
import { color } from '../../tokens/tokens';

/**
 * StatusChip — the product's status/label pill (colored dot + label on a tinted
 * background). One component, one intent→color mapping, used for every status
 * and (with `dot={false}`) every type, classification and risk/severity badge across
 * the product. The dot is for statuses only — see ADR-0022.
 *
 * Intents map to semantic status tokens, which in turn map to lifecycle-state
 * "intents" in the Product Knowledge Base (neutral/info/warning/success/error).
 */
export type StatusIntent = 'info' | 'success' | 'warning' | 'caution' | 'danger' | 'neutral';

export interface StatusChipProps {
  /** Semantic role. @default 'neutral' */
  intent?: StatusIntent;
  /** Text shown in the chip. */
  label: string;
  /**
   * Leading status dot — a state light, so it belongs ONLY on lifecycle statuses
   * (Active, Inactive, Draft, Published, Pending…). Set false on every chip that names
   * a type, category, classification, or risk/severity level (ADR-0022). @default true
   */
  dot?: boolean;
  /**
   * A leading icon **in place of** the dot — for a chip that labels what a thing
   * *is* rather than what state it is in.
   *
   * A dot is a state light: it says "something is currently true" and its colour
   * carries the meaning. A classification does not change, so a dot in front of it
   * implies a liveness it does not have. An icon says the category outright, and at
   * chip size it is read before the word beside it — which is the point in a column
   * where every row carries one.
   *
   * Pass an outlined MUI icon; the chip sizes it to 13px and takes the intent
   * colour, so callers pass no `sx`. Supersedes `dot` when both are set.
   */
  icon?: React.ReactNode;
  /** Emphasis: subtle tinted (default) or solid fill. @default 'subtle' */
  emphasis?: 'subtle' | 'solid';
  /**
   * Lets the chip shrink and end its label in an ellipsis (full label on hover) when its row
   * runs out of room, instead of pushing the chip onto a line of its own. @default false
   */
  truncate?: boolean;
}

export function StatusChip({
  intent = 'neutral',
  label,
  dot = true,
  icon,
  emphasis = 'subtle',
  truncate = false,
}: StatusChipProps) {
  const s = color.status[intent];
  const style: React.CSSProperties =
    emphasis === 'solid'
      ? { background: s.solid, color: s.onSolid, border: `1px solid ${s.solid}` }
      : { background: s.subtle, color: s.fg, border: `1px solid ${s.border}` };

  return (
    <span
      /* Height comes from the `caption` type step (12/16) — no `leading-*`
         override, so the chip stays 22px and tracks the scale if it changes.
         `whitespace-nowrap` because a chip is a single mark: as a flex item in a
         tight cell it would otherwise shrink and wrap its label onto a second
         line, silently making one table row taller than its neighbours.

         `-medium` (500), not `-strong` (600): a chip is already marked out by a
         tint, a border and a dot, so 600 was a fourth signal saying the same
         thing — and in a table it made every status read louder than the row it
         describes. Done by switching the type token, which is the only way the
         scale permits a weight change (see `check:type`). */
      className={`inline-flex ${truncate ? 'min-w-0 max-w-full' : 'shrink-0'} items-center gap-1.5 whitespace-nowrap rounded-pill px-2 py-0.5 text-caption-medium`}
      style={style}
      title={truncate ? label : undefined}
    >
      {/* An icon replaces the dot rather than joining it: two leading marks make
          the chip read as a mark plus a mark plus a word, and the gap before the
          label stops being predictable down a column. */}
      {icon ? (
        <span className="grid shrink-0 place-items-center [&>svg]:!text-[13px]" aria-hidden>
          {icon}
        </span>
      ) : (
        dot && (
          // An SVG circle, not a rounded 6px box: at fractional display scaling (125%) a box's
          // width and height snap to whole device pixels independently and the dot comes out
          // oval. A vector circle is anti-aliased round wherever the chip lands.
          <svg aria-hidden width="6" height="6" viewBox="0 0 6 6" className="shrink-0">
            <circle cx="3" cy="3" r="3" fill={emphasis === 'solid' ? s.onSolid : s.solid} />
          </svg>
        )
      )}
      {truncate ? <span className="min-w-0 truncate">{label}</span> : label}
    </span>
  );
}

/** How one status reads: its label, intent, and (for classifications) no dot. */
export interface StatusMeta {
  label: string;
  intent: StatusIntent;
  /** False for types, classifications and levels (ADR-0022). @default true */
  dot?: boolean;
}

/**
 * Makes the chip for one status vocabulary from its map, so product code keeps only the map
 * (domain knowledge) and never re-writes the `StatusChip intent={MAP[s].intent} …` wrapper.
 *
 * ```tsx
 * const OobStatusChip = defineStatusChip<OobStatus>({ open: { label: 'Pending', intent: 'warning' }, … });
 * <OobStatusChip status={change.status} />
 * ```
 */
export function defineStatusChip<K extends string>(map: Record<K, StatusMeta>) {
  function MappedStatusChip({ status }: { status: K }) {
    const m = map[status];
    return <StatusChip intent={m.intent} label={m.label} dot={m.dot} />;
  }
  return MappedStatusChip;
}

export default StatusChip;
