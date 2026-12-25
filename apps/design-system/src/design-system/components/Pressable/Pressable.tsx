'use client';

import * as React from 'react';

/**
 * Pressable — a surface that is one button as a whole: a row in a side list, a card on a canvas, a
 * tile to add something. It owns the button's behaviour and states (focus ring, hover, selected
 * outline, corner); what is inside, and how it is laid out, is the caller's.
 *
 * `look` says what the reader is pressing:
 * - `row`: no outline at rest, grey on hover. Pass `selected` in a list where one row is open.
 * - `card`: white with an outline that firms up on hover. `raised` adds a shadow, for a canvas.
 * - `dashed`: an empty place to fill ("Add Condition").
 * - `plain`: no fill of its own, for content that already shows its hover (an underlined name).
 * - `stretched`: a card's title that makes the whole card the target. The nearest `relative` parent
 *   is the target, so a second control can sit beside it, outside this button.
 *
 * Use the specific part first: `NavList`, `SelectableList`, `RadioCardGroup`, `CatalogCard`,
 * `DestinationList` and `PickerSlot` are lists and cards already built. A header that opens what is
 * under it is `DisclosureHeader`, words alone are `TextAction`, an icon alone is `IconButton`.
 * A button cannot hold another button: put the second control beside this one.
 */
export interface PressableProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** @default 'row' */
  look?: 'row' | 'card' | 'dashed' | 'plain' | 'stretched';
  /** `none` for a row that runs edge to edge; the focus ring then sits inside it. @default 'md' */
  corner?: 'none' | 'sm' | 'md' | 'lg' | 'xl' | 'pill';
  /** The chosen one of its group: brand outline. Say it to assistive tech too (`aria-current`, `aria-pressed`). */
  selected?: boolean;
  /** Outline colour when selected, where the kind of thing has its own (a canvas block). @default brand */
  accent?: string;
  /** With `card`: a shadow on hover and while selected. */
  raised?: boolean;
  /** Layout only: size, padding, flex. The look comes from `look`. */
  className?: string;
}

const CORNER = {
  none: '',
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  pill: 'rounded-pill',
} as const;

function lookClass(look: NonNullable<PressableProps['look']>, selected: boolean | undefined, raised: boolean) {
  switch (look) {
    case 'card':
      return [
        'border bg-surface',
        selected ? 'border-brand' : 'border-border hover:border-border-strong',
        raised ? (selected ? 'shadow-sm' : 'hover:shadow-sm') : '',
      ].join(' ');
    case 'dashed':
      return 'border border-dashed border-border bg-surface text-text-secondary hover:border-border-strong hover:text-text-primary';
    case 'row':
      // The transparent outline keeps the row still when it is selected.
      if (selected === undefined) return 'hover:bg-surface-hover';
      return selected ? 'border border-brand' : 'border border-transparent hover:bg-surface-hover';
    case 'stretched':
      return "after:absolute after:inset-0 after:rounded-lg after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-brand-subtle";
    default:
      return '';
  }
}

export const Pressable = React.forwardRef<HTMLButtonElement, PressableProps>(function Pressable(
  { look = 'row', corner = 'md', selected, accent, raised = false, className, style, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      style={selected && accent ? { borderColor: accent, ...style } : style}
      className={[
        look === 'dashed' ? 'text-center' : 'text-left',
        'p-0 transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50',
        'focus-visible:outline-none',
        look === 'stretched' ? '' : 'focus-visible:ring-2 focus-visible:ring-brand-subtle',
        corner === 'none' && look !== 'stretched' ? 'focus-visible:ring-inset' : '',
        CORNER[corner],
        lookClass(look, selected, raised),
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </button>
  );
});

export default Pressable;
