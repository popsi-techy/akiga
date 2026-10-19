'use client';

import * as React from 'react';
import ChevronRight from '@mui/icons-material/ChevronRight';
import ArrowBack from '@mui/icons-material/ArrowBack';
import { Tooltip } from '../Tooltip/Tooltip';

/**
 * Stepper — a horizontal, numbered progress indicator for short linear flows
 * (e.g. Select access → Preview & activate). Steps keep their number throughout;
 * completed steps use a success fill, the current step is brand-filled, and
 * upcoming steps are muted. Steps are joined by right chevrons to signal forward
 * progression. From step 2 onward, a back arrow sits beside step 1 for quick
 * return to the previous step.
 *
 * Non-linear flows (`linear={false}`) — e.g. editing a saved record whose stages can
 * be opened in any order — let any step that isn't `disabled` be clicked, and take
 * completion from each step's `complete` rather than from its position.
 */
export interface StepperStep {
  label: string;
  /** Completion, when it isn't simply "before the current step". Overrides the positional rule. */
  complete?: boolean;
  /** Why the step can't be opened yet. It keeps its number and upcoming look; the reason shows as a tooltip. */
  disabled?: string;
}
export interface StepperProps {
  steps: StepperStep[];
  /** Zero-based index of the active step. */
  current: number;
  onStepClick?: (index: number) => void;
  /**
   * Show the back arrow beside step 1. Set false on a step that owns its own way
   * back — a final review screen, say, where an explicit Edit action belongs with
   * the content being edited rather than in the progress indicator. @default true
   */
  showBack?: boolean;
  /**
   * Linear flows only allow going back to earlier steps. Set false to let any step
   * that isn't `disabled` be opened. @default true
   */
  linear?: boolean;
}

export function Stepper({ steps, current, onStepClick, showBack = true, linear = true }: StepperProps) {
  const canGoBack = showBack && Boolean(onStepClick) && current > 0;

  return (
    <ol className="flex min-w-0 items-center gap-1.5 sm:gap-2">
      {canGoBack && (
        <li className="shrink-0">
          <button
            type="button"
            aria-label="Go to Previous Step"
            title="Go Back"
            onClick={() => onStepClick?.(current - 1)}
            className="grid h-6 w-6 place-items-center text-icon transition-colors hover:text-text-primary"
          >
            <ArrowBack sx={{ fontSize: 18 }} />
          </button>
        </li>
      )}
      {steps.map((step, i) => {
        const active = i === current;
        const complete = !active && (step.complete ?? i < current);
        const locked = Boolean(step.disabled);
        const clickable = Boolean(onStepClick) && !locked && (linear ? i <= current : true);
        const button = (
          <button
            type="button"
            disabled={!clickable}
            onClick={() => clickable && onStepClick?.(i)}
            aria-current={active ? 'step' : undefined}
            title={locked ? undefined : step.label}
            className={[
              'inline-flex items-center gap-1.5 sm:gap-2',
              clickable ? 'cursor-pointer' : locked ? 'cursor-not-allowed' : 'cursor-default',
            ].join(' ')}
          >
            <span
              className={[
                'grid h-6 w-6 shrink-0 place-items-center rounded-full text-caption-strong transition-colors',
                complete
                  ? 'bg-[var(--ds-color-status-success-fill)] text-white'
                  : active
                    ? 'bg-brand text-brand-on'
                    : 'border border-border bg-surface text-text-tertiary',
              ].join(' ')}
            >
              {i + 1}
            </span>
            <span
              className={[
                'whitespace-nowrap text-body-sm',
                active || complete ? 'font-emphasis text-text-primary' : 'text-text-secondary',
              ].join(' ')}
            >
              {step.label}
            </span>
          </button>
        );
        return (
          <React.Fragment key={i}>
            <li className="shrink-0">
              {locked ? (
                <Tooltip title={step.disabled}>
                  <span className="inline-flex">{button}</span>
                </Tooltip>
              ) : (
                button
              )}
            </li>
            {i < steps.length - 1 && (
              <li aria-hidden className="grid shrink-0 place-items-center text-icon-subtle">
                <ChevronRight sx={{ fontSize: 18 }} />
              </li>
            )}
          </React.Fragment>
        );
      })}
    </ol>
  );
}

export default Stepper;
