'use client';

import * as React from 'react';
import RadioButtonChecked from '@mui/icons-material/RadioButtonChecked';
import RadioButtonUnchecked from '@mui/icons-material/RadioButtonUnchecked';

/**
 * Radio — the canonical radio dot (18px, token-driven), the single-choice partner
 * to {@link Checkbox}.
 *
 * Deliberately the same 18px box metrics and the same `border-control` token as
 * Checkbox, so a single-select table and a multi-select table put their control
 * on exactly the same optical column. `border-control` exists because WCAG 1.4.11
 * asks 3:1 on a control boundary and the hairline tokens cannot reach it
 * (`border-default` 1.28:1, `border-strong` 1.66:1); `check:contrast` enforces it.
 *
 * Unlike a checkbox, a radio never un-checks itself — choosing another option is
 * what clears it — so `onChange` reports selection, not a toggle.
 *
 * `presentational` renders the dot alone with no control of its own. Use it when
 * an ancestor already is the control (e.g. a row with `role="radio"`), since
 * nesting interactive elements breaks both semantics and keyboard behaviour.
 */
export interface RadioProps {
  checked: boolean;
  /** Fires when this option is chosen. Never fires to un-choose — pick another. */
  onChange?: () => void;
  disabled?: boolean;
  /**
   * No input — for rows and cards where an ancestor is the control. Shows the mark, and the
   * `label` beside it in the same layout as the interactive radio.
   */
  presentational?: boolean;
  /**
   * Content beside the dot; clicking it selects. Prefer this over wrapping the
   * component in a `<label>` — a label only forwards clicks to form controls,
   * so the text would be dead.
   */
  label?: React.ReactNode;
  ariaLabel?: string;
}

/**
 * The mark is MUI's own radio glyph — a 2px ring, and a solid dot inside it when chosen —
 * so it reads exactly like the radio every MUI-based product ships, rather than a
 * hand-drawn circle with a hairline border (ADR-0025). Brand when chosen; `border.control`
 * when not, the token `check:contrast` enforces at 3:1 for a control boundary. Checkbox
 * stays filled: a tick needs a filled box to read, a dot does not.
 */
function Mark({ checked }: { checked: boolean }) {
  const sx = {
    fontSize: 20,
    display: 'block',
    color: checked ? 'var(--ds-color-brand-primary)' : 'var(--ds-color-border-control)',
  };
  return (
    <span aria-hidden className="grid h-5 w-5 shrink-0 place-items-center transition-colors">
      {checked ? <RadioButtonChecked sx={sx} /> : <RadioButtonUnchecked sx={sx} />}
    </span>
  );
}

export function Radio({
  checked,
  onChange,
  disabled = false,
  presentational = false,
  label,
  ariaLabel,
}: RadioProps) {
  if (presentational) {
    if (label == null) return <Mark checked={checked} />;
    return (
      <span className="inline-flex min-w-0 items-center gap-2">
        <Mark checked={checked} />
        <span className="min-w-0">{label}</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange?.()}
      className={[
        'inline-flex items-center rounded text-left',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        'disabled:cursor-not-allowed disabled:opacity-50',
        label != null ? 'min-w-0 gap-2' : 'shrink-0',
      ].join(' ')}
    >
      <Mark checked={checked} />
      {label != null && <span className="min-w-0">{label}</span>}
    </button>
  );
}

export default Radio;
