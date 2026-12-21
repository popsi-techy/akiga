'use client';

import * as React from 'react';
import { Radio } from '../Radio/Radio';

/**
 * RadioCardGroup — a single-choice selector rendered as clickable cards (icon +
 * label + optional description). Used where a plain radio list is too plain, e.g.
 * approver type, split-attribute pickers. Keyboard + ARIA: a roving radiogroup.
 */
export interface RadioCardOption {
  value: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  /**
   * Control on the trailing edge of the card — a small Configure button for the
   * option's own settings.
   *
   * It renders as a sibling of the radio, not inside it: a button nested in a
   * `role="radio"` is invalid, and a click on it would also pick the option.
   * Choosing and configuring stay separate targets, so opening the settings of
   * the option you have not chosen does not silently switch the choice.
   */
  action?: React.ReactNode;
  /**
   * Follow-up fields shown inside this option's card while it is selected — the choice
   * opens in place (e.g. "For Someone Else" opens the user picker) rather than in a
   * separate card below the group. Rendered beside the radio, never inside it, for the
   * same reason as `action`.
   */
  content?: React.ReactNode;
}

export interface RadioCardGroupProps {
  options: RadioCardOption[];
  value?: string;
  onChange: (value: string) => void;
  /** Grid columns when layout is `grid`. @default 1 */
  columns?: 1 | 2 | 3;
  /**
   * `grid` — equal columns (default).
   * `inline` — compact horizontal row; options size to content.
   */
  layout?: 'grid' | 'inline';
  /** Visual treatment for each option. @default 'plain' */
  appearance?: 'plain' | 'outlined';
  /**
   * Outlined selected state. `brand` is the default ring. `quiet` keeps the
   * same border as the other cards — the radio dot is the only “this one”
   * signal, for a pair that already carries a Configure action.
   * @default 'brand'
   */
  selectedTone?: 'brand' | 'quiet';
  /**
   * The options' icon tile. `brand` is the orange tint; `neutral` is the grey tile of an avatar, for
   * a choice where the icon only names the option and colour would compete with the selection.
   * @default 'brand'
   */
  iconTone?: 'brand' | 'neutral';
  /**
   * `md` for a choice inside a form or drawer. `lg` for a choice that is the whole step, centred on
   * the page (who a request is for): taller cards, a 40px icon tile, body-size label and description.
   * @default 'md'
   */
  size?: 'md' | 'lg';
  ariaLabel?: string;
}

export function RadioCardGroup({
  options,
  value,
  onChange,
  columns = 1,
  layout = 'grid',
  appearance = 'plain',
  selectedTone = 'brand',
  iconTone = 'brand',
  size = 'md',
  ariaLabel,
}: RadioCardGroupProps) {
  const lg = size === 'lg';
  const cols = columns === 3 ? 'grid-cols-3' : columns === 2 ? 'grid-cols-2' : 'grid-cols-1';
  const groupClass =
    layout === 'inline' ? 'flex flex-wrap items-center gap-x-8 gap-y-2' : `grid ${lg ? 'gap-3' : 'gap-2'} ${cols}`;
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={groupClass}>
      {options.map((opt) => {
        const selected = value === opt.value;
        const hasMeta = Boolean(opt.icon || opt.description);
        // The shared Radio dot, presentational because the card button is the control.
        // One drawing for every radio in the product — this used to be its own 16px dot
        // that had drifted from Radio's (ADR-0025).
        const dot = <Radio presentational checked={selected} />;
        // Alignment belongs to the content, padding to whatever carries the
        // surface — the radio alone, or the card that also holds an action.
        const alignClass = hasMeta ? (lg ? 'items-start gap-3' : 'items-start gap-2.5') : 'items-center gap-2';
        const padClass =
          appearance === 'outlined' ? (lg ? 'px-4 py-4' : 'px-3 py-2.5') : hasMeta ? 'px-1 py-1.5' : 'py-1';
        const surfaceClass =
          appearance === 'outlined'
            ? selected && selectedTone === 'brand'
              ? 'border border-brand bg-surface'
              : 'border border-border bg-surface hover:border-border-strong hover:bg-surface-hover'
            : 'hover:bg-surface-hover';

        const open = selected && opt.content ? opt.content : null;
        // With an action or open content, the card around the radio carries the surface and
        // the padding, so the radio is only the choosing target inside it.
        const inCard = Boolean(opt.action || open);
        const radio = (
          <button
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={opt.disabled}
            onClick={() => onChange(opt.value)}
            className={[
              'flex rounded-md text-left transition-colors',
              alignClass,
              inCard ? 'min-w-0 grow basis-[12rem] p-0' : `${padClass} ${surfaceClass}`,
              'outline-none focus-visible:ring-2 focus-visible:ring-brand/30',
              'disabled:cursor-not-allowed disabled:opacity-50',
            ].join(' ')}
          >
            {/* With an icon the control sits against a 32px tile, so it centres on
                that tile rather than on the first line of text — a 16px dot pinned to
                the top of a 32px neighbour reads as misaligned. Without an icon it
                still aligns to the label's first line, which is where the eye starts. */}
            {opt.icon ? (
              <span className={`mt-0.5 flex ${lg ? 'h-10' : 'h-8'} shrink-0 items-center`}>{dot}</span>
            ) : (
              <span className={hasMeta ? 'mt-0.5 flex shrink-0' : 'flex shrink-0'}>{dot}</span>
            )}
            {opt.icon && (
              <span
                className={[
                  `mt-0.5 grid ${lg ? 'h-10 w-10' : 'h-8 w-8'} shrink-0 place-items-center rounded-md`,
                  iconTone === 'neutral'
                    ? 'bg-subtle text-icon'
                    : ['bg-brand-subtle', selected ? 'text-brand-active' : 'text-brand'].join(' '),
                ].join(' ')}
              >
                {opt.icon}
              </span>
            )}
            <span className={layout === 'inline' ? 'min-w-0' : 'min-w-0 flex-1'}>
              <span className={`block ${lg ? 'text-body-strong' : 'text-body-sm-medium'} text-text-primary`}>{opt.label}</span>
              {opt.description && (
                <span className={lg ? 'mt-1 block text-body-sm text-text-secondary' : 'mt-0.5 block text-caption leading-4 text-text-secondary'}>
                  {opt.description}
                </span>
              )}
            </span>
          </button>
        );

        if (!inCard) return <React.Fragment key={opt.value}>{radio}</React.Fragment>;

        return (
          <div
            key={opt.value}
            className={[
              'flex flex-col gap-3 rounded-md transition-colors',
              padClass,
              surfaceClass,
              opt.disabled ? 'cursor-not-allowed opacity-50' : '',
            ].join(' ')}
          >
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              {radio}
              {opt.action ? <span className="shrink-0">{opt.action}</span> : null}
            </div>
            {open}
          </div>
        );
      })}
    </div>
  );
}

export default RadioCardGroup;
