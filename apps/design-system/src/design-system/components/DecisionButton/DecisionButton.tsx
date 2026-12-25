'use client';

import * as React from 'react';
import { Tooltip } from '../Tooltip/Tooltip';

/**
 * DecisionButton — one half of a yes or no pair in a row: Certify and Revoke, Approve and Reject,
 * Belongs to Me and Does Not. A bordered 32px square with the icon in the decision's color.
 *
 * Chosen, it fills with that color and the icon turns white, so decisions read at a glance down a
 * column. Leave `pressed` out when the click opens a form or a drawer instead of deciding at once.
 *
 * Only for a decision about the row. Edit, view and delete are `RowActions`.
 */
export interface DecisionButtonProps {
  /** `approve` is green, `reject` is red. */
  decision: 'approve' | 'reject';
  /** Names the decision and the row, e.g. "Certify Read Access on Priya Sharma". Required. */
  label: string;
  /** The decision in a word or two, as the tooltip, e.g. "Certify". @default the label */
  tooltip?: string;
  icon: React.ReactNode;
  /** The decision made on this row. */
  pressed?: boolean;
  disabled?: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

const LOOK = {
  approve: {
    rest: 'border-border bg-surface text-[var(--ds-color-status-success-fg)] hover:bg-[var(--ds-color-status-success-subtle)]',
    pressed:
      'border-[var(--ds-color-status-success-solid)] bg-[var(--ds-color-status-success-solid)] text-text-inverse',
  },
  reject: {
    rest: 'border-border bg-surface text-[var(--ds-color-status-danger-fg)] hover:bg-[var(--ds-color-status-danger-subtle)]',
    pressed: 'border-[var(--ds-color-status-danger-solid)] bg-[var(--ds-color-status-danger-solid)] text-text-inverse',
  },
} as const;

export function DecisionButton({ decision, label, tooltip, icon, pressed, disabled, onClick }: DecisionButtonProps) {
  return (
    <Tooltip title={tooltip ?? label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        onClick={onClick}
        className={[
          'grid h-8 w-8 shrink-0 place-items-center rounded-md border p-0 transition-colors [&>svg]:!text-[18px]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
          'disabled:pointer-events-none disabled:opacity-40',
          pressed ? LOOK[decision].pressed : LOOK[decision].rest,
        ].join(' ')}
      >
        {icon}
      </button>
    </Tooltip>
  );
}

export default DecisionButton;
