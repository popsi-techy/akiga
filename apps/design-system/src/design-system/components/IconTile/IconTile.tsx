'use client';

import * as React from 'react';

/**
 * IconTile — the square that leads a list row: a glyph on a tinted ground.
 *
 * It shares its footprint and corner with the entity `Avatar` (radius.avatar, 6px), so a
 * list of events and a list of named things line up row for row. The tone carries
 * meaning: `brand` for ordinary items (the soft orange of a letter avatar), `danger` /
 * `warning` / `success` / `info` when the row is about that state, `neutral` when colour
 * would only add noise.
 *
 * Decorative by default (`aria-hidden`). Pass `label` when the tile says something the
 * row's text does not — a severity, say — and it becomes an image with that name.
 */
export type IconTileTone = 'brand' | 'danger' | 'warning' | 'success' | 'info' | 'neutral';

export interface IconTileProps {
  /** An outlined MUI icon; the tile sizes it, so pass no `sx`. */
  icon: React.ReactNode;
  /** @default 'brand' */
  tone?: IconTileTone;
  /** `sm` 28px · `md` 36px (list rows) · `lg` 40px. @default 'md' */
  size?: 'sm' | 'md' | 'lg';
  /** Accessible name when the tile carries meaning of its own. */
  label?: string;
}

const SIZE = {
  sm: { box: 'h-7 w-7', glyph: '[&>svg]:!h-4 [&>svg]:!w-4' },
  md: { box: 'h-9 w-9', glyph: '[&>svg]:!h-[18px] [&>svg]:!w-[18px]' },
  lg: { box: 'h-10 w-10', glyph: '[&>svg]:!h-5 [&>svg]:!w-5' },
};

function toneStyle(tone: IconTileTone): React.CSSProperties {
  if (tone === 'brand') return { background: 'var(--ds-color-brand-subtle)', color: 'var(--ds-color-icon-brand)' };
  if (tone === 'neutral') return { background: 'var(--ds-color-background-subtle)', color: 'var(--ds-color-icon-default)' };
  return { background: `var(--ds-color-status-${tone}-subtle)`, color: `var(--ds-color-status-${tone}-fg)` };
}

export function IconTile({ icon, tone = 'brand', size = 'md', label }: IconTileProps) {
  const s = SIZE[size];
  return (
    <span
      className={['grid shrink-0 place-items-center [&>svg]:block', s.box, s.glyph].join(' ')}
      style={{ ...toneStyle(tone), borderRadius: 'var(--ds-radius-avatar)' }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {icon}
    </span>
  );
}

export default IconTile;
