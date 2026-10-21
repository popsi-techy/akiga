'use client';

import * as React from 'react';
import Check from '@mui/icons-material/Check';
import PriorityHigh from '@mui/icons-material/PriorityHigh';
import MoreHoriz from '@mui/icons-material/MoreHoriz';
import type { SimNodeState } from './FlowCanvas';

/**
 * FlowStateBadge — how a block ran, pinned to the corner of its icon tile on a run canvas:
 * a check when it passed, "!" when it failed, an ellipsis while it runs. Pending and
 * skipped blocks carry no badge — the canvas already fades them.
 *
 * Grounds are the status `fill` tokens — the brightest steps that still hold white glyphs at AA.
 *
 * Place it inside a `relative` icon tile. The 2px surface ring lifts it off the tile, the
 * way an avatar's presence dot sits on the avatar.
 */
const STATE: Partial<Record<SimNodeState, { bg: string; Icon: typeof Check; label: string }>> = {
  passed: { bg: 'var(--ds-color-status-success-fill)', Icon: Check, label: 'Passed' },
  failed: { bg: 'var(--ds-color-status-danger-fill)', Icon: PriorityHigh, label: 'Failed' },
  active: { bg: 'var(--ds-color-brand-primary)', Icon: MoreHoriz, label: 'Running' },
};

export function FlowStateBadge({ state }: { state?: SimNodeState }) {
  const s = state ? STATE[state] : undefined;
  if (!s) return null;
  const { Icon } = s;
  return (
    <span
      role="img"
      aria-label={s.label}
      className="absolute -bottom-1 -right-1 grid h-3.5 w-3.5 place-items-center rounded-full text-text-inverse ring-2 ring-surface"
      style={{ backgroundColor: s.bg }}
    >
      <Icon sx={{ fontSize: 9 }} />
    </span>
  );
}

export default FlowStateBadge;
