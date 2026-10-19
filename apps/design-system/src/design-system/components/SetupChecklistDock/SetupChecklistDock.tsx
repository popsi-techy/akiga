'use client';

import * as React from 'react';
import CheckCircle from '@mui/icons-material/CheckCircle';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import { IconTile } from '../IconTile/IconTile';
import { Button } from '../Button/Button';
import { StatusChip, type StatusIntent } from '../StatusChip/StatusChip';

/** A job inside a step — Configure's own rail, listed under the parent. */
export interface SetupChecklistSubstep {
  id: string;
  label: string;
  done: boolean;
  /** Why this job exists — used on the Next prompt. Falls back to the parent. */
  hint?: string;
  /** The imperative on the Next control. Falls back to the parent. */
  cta?: string;
}

/** One checklist row — presentation only. Order and required-ness come from the caller. */
export interface SetupChecklistStep {
  id: string;
  label: string;
  /** Why it exists, in the reader's terms — never a restatement of the label. */
  hint: string;
  /** The imperative on the control that goes there. */
  cta: string;
  /** Which tab it opens. A value no section uses opens a drawer instead. */
  tab: string;
  required: boolean;
  done: boolean;
  /** Qualifier chip under a done step — factory defaults, or that they changed. */
  doneLabel?: string;
  /** Chip colour. Factory defaults stay `info`; a human change is `neutral`. */
  doneLabelIntent?: StatusIntent;
  /**
   * Satisfied without a decision (factory defaults). Does not unlock Next.
   * A `doneLabel` of “Modified” is a decision — pass `false` so it counts.
   */
  passiveDone?: boolean;
  /**
   * Done because the object exists, not because someone finished it. Excluded
   * from “someone finished” / Next so a brand-new draft does not prompt.
   */
  seedDone?: boolean;
  /**
   * Jobs inside this step (Configure’s own rail). Listed under the parent with
   * a hairline tree. The parent still carries a check — `done` is the gate, and
   * every job can be open after that. Omit it when the step has no parts.
   */
  substeps?: SetupChecklistSubstep[];
}

/**
 * Draft setup, docked to the right of the object.
 *
 * Grey frame, white step cards. The page header stays visible; this column starts
 * under the app top bar and runs to the bottom of the viewport. Close it from
 * here or from the setup-guide icon. It is not a second navigator — the tab
 * strip still is — it is the remaining work, grouped by what the header action
 * waits for.
 *
 * The CTA is a prompt that appears only after someone actually finishes a
 * listed step or a job inside one. Switching tabs is not finishing. A
 * `seedDone` step (name already saved) and a `passiveDone` qualifier (factory
 * defaults) do not count. A “Modified” chip is a decision and does. When a
 * job is finished, Next lands on the next unfinished sibling — not the parent.
 *
 * It also does not restate the tab you are on. Follow the prompt and it
 * drops: you are there, and the page owns the work again.
 *
 * Why MUI was insufficient: this is a page column, not a Drawer or Stepper.
 * SetupBar is a floating strip under a draft and is unused; this is the live
 * pattern.
 */
export interface SetupChecklistDockProps {
  steps: SetupChecklistStep[];
  currentTab: string;
  onClose: () => void;
  onGoTo: (step: SetupChecklistStep, substep?: SetupChecklistSubstep) => void;
  /** Header action this checklist unblocks — or `setup` when there is no header gate. */
  gateVerb?: 'activate' | 'connect' | 'setup';
  /**
   * A short card above the steps pointing to the full setup guide, which opens on its own
   * page. Omit `onOpen` while the destination doesn't exist — the link renders, inert.
   */
  guide?: { title: string; description: string; onOpen?: () => void };
}

function countsAsFinished(step: SetupChecklistStep): boolean {
  if (!step.done) return false;
  if (step.passiveDone === true) return false;
  // Legacy: a qualifier with no flag was factory and did not count.
  if (step.doneLabel && step.passiveDone === undefined) return false;
  return true;
}

function hasFinishedJob(step: SetupChecklistStep): boolean {
  return (step.substeps ?? []).some((s) => s.done);
}

/** First unfinished job, else the first unfinished parent. */
function findNext(
  listed: SetupChecklistStep[],
  someoneFinished: boolean,
): { stepId: string; substepId?: string } | undefined {
  if (!someoneFinished) return undefined;
  for (const step of listed) {
    const nextSub = (step.substeps ?? []).find((s) => !s.done);
    if (nextSub) return { stepId: step.id, substepId: nextSub.id };
    if (!step.done) return { stepId: step.id };
  }
  return undefined;
}

export function SetupChecklistDock({
  steps,
  currentTab,
  onClose,
  onGoTo,
  gateVerb = 'activate',
  guide,
}: SetupChecklistDockProps) {
  const required = steps.filter((s) => s.required);
  const additional = steps.filter((s) => !s.required);
  const listed = [...required.filter((s) => !s.seedDone), ...additional];
  const someoneFinished = listed.some(countsAsFinished) || listed.some(hasFinishedJob);
  const next = findNext(listed, someoneFinished);
  const nextId = next && !next.substepId ? next.stepId : undefined;
  const nextSubId = next?.substepId;
  // Primary while Activate is still blocked — this is then the only filled
  // action in the dock. Secondary once required work is done, so the header
  // Activate stays the one primary.
  const ctaVariant = required.some((s) => !s.done) ? 'primary' : 'secondary';
  const allRequiredDone = required.length > 0 && required.every((s) => s.done);
  const additionalOpen = additional.some((s) => !s.done);
  /*
    Activate / connect: "required complete" is the beat — the header button is
    now the one action. Setup has no such gate. Celebrating required work while
    Additional is still open reads as "you are done" on a list that is not.
  */
  const caption =
    required.length === 0
      ? undefined
      : !allRequiredDone
        ? gateVerb === 'setup'
          ? 'Finish the required steps.'
          : `Finish the required steps, then ${gateVerb}.`
        : gateVerb === 'setup'
          ? additionalOpen
            ? undefined
            : 'Setup is complete.'
          : 'Required steps are complete.';

  return (
    <aside
      className="flex h-full w-72 shrink-0 flex-col border-l border-border bg-subtle"
      aria-label="Setup Checklist"
    >
      {/* Centred on the close button when the title stands alone; top-aligned when a caption
          adds a second line, so the button stays level with the title. */}
      <header className={`flex shrink-0 justify-between gap-3 px-4 py-4 ${caption ? 'items-start' : 'items-center'}`}>
        <div className="min-w-0">
          <h2 className="text-h5 text-text-primary">Setup Checklist</h2>
          {caption ? <p className="mt-0.5 text-caption text-text-secondary">{caption}</p> : null}
        </div>
        <button
          type="button"
          aria-label="Hide Setup Checklist"
          onClick={onClose}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-icon hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
        >
          <CloseOutlined sx={{ fontSize: 18 }} />
        </button>
      </header>

      <div className="ds-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-4">
        {guide && (
          <section className="flex items-start gap-3 rounded-xl bg-surface p-3" aria-label={guide.title}>
            <IconTile icon={<MenuBookOutlined />} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-body-sm-strong text-text-primary">{guide.title}</p>
              <p className="mt-0.5 text-caption text-text-secondary">{guide.description}</p>
              <button
                type="button"
                onClick={guide.onOpen}
                aria-label={`${guide.title} (opens in a new page)`}
                className="mt-1.5 inline-flex items-center gap-1 rounded-sm text-caption-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
              >
                Open Guide
                <OpenInNewOutlined sx={{ fontSize: 14 }} aria-hidden />
              </button>
            </div>
          </section>
        )}
        {required.length > 0 && (
          <StepGroup
            heading={
              gateVerb === 'connect'
                ? 'Required to Connect'
                : gateVerb === 'setup'
                  ? 'Required'
                  : 'Required to Activate'
            }
            hint={
              gateVerb === 'connect'
                ? 'these steps gate connection'
                : gateVerb === 'setup'
                  ? 'these steps complete setup'
                  : 'these steps gate activation'
            }
          >
            {required.map((step) => (
              <StepRow
                key={step.id}
                step={step}
                current={step.tab === currentTab}
                currentTab={currentTab}
                recommended={step.id === nextId}
                recommendedSubId={step.id === next?.stepId ? nextSubId : undefined}
                ctaVariant={ctaVariant}
                onGoTo={onGoTo}
              />
            ))}
          </StepGroup>
        )}
        {additional.length > 0 && (
          <StepGroup
            heading={required.length > 0 ? 'Additional' : undefined}
            hint={
              required.length === 0
                ? undefined
                : gateVerb === 'connect'
                  ? 'optional, and does not block connection'
                  : gateVerb === 'setup'
                    ? 'optional'
                    : 'optional, and does not block activation'
            }
          >
            {additional.map((step) => (
              <StepRow
                key={step.id}
                step={step}
                current={step.tab === currentTab}
                currentTab={currentTab}
                recommended={step.id === nextId}
                recommendedSubId={step.id === next?.stepId ? nextSubId : undefined}
                ctaVariant={ctaVariant}
                onGoTo={onGoTo}
              />
            ))}
          </StepGroup>
        )}
      </div>
    </aside>
  );
}

function StepGroup({
  heading,
  hint,
  children,
}: {
  heading?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl bg-surface p-3">
      {heading ? (
        <h3 className="px-1 text-overline uppercase text-text-tertiary">
          {heading}
          {hint ? <span className="sr-only"> — {hint}</span> : null}
        </h3>
      ) : null}
      <ul className={heading ? 'mt-1.5 space-y-0.5' : 'space-y-0.5'}>{children}</ul>
    </section>
  );
}

function StepRow({
  step,
  current,
  recommended,
  recommendedSubId,
  ctaVariant,
  onGoTo,
  currentTab,
}: {
  step: SetupChecklistStep;
  current: boolean;
  recommended: boolean;
  recommendedSubId?: string;
  ctaVariant: 'primary' | 'secondary';
  onGoTo: (step: SetupChecklistStep, substep?: SetupChecklistSubstep) => void;
  currentTab: string;
}) {
  // Prompt only when the next unfinished step or job is somewhere else. The
  // row you are already on does not need a CTA — the page is the place to do
  // the work. Finish it, stay put, and the hint + button appear on the next row.
  const substeps = step.substeps ?? [];
  const childCurrent = substeps.some((s) => s.id === currentTab);
  const parentCurrent = current && !childCurrent;
  const onThisStep = parentCurrent || childCurrent;
  const showNext = recommended && !step.done && !onThisStep;

  return (
    <li>
      <button
        type="button"
        onClick={() => onGoTo(step)}
        aria-current={parentCurrent ? 'step' : undefined}
        className={[
          'flex w-full items-start gap-2.5 rounded-md px-2 py-2 text-left transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle',
          parentCurrent ? 'border border-brand bg-surface' : 'border border-transparent hover:bg-subtle',
        ].join(' ')}
      >
        {/* A step with jobs under it is a heading for them: each job carries its own check,
            so a check on the parent repeats them. No slot either — the heading sits flush
            left, where the jobs' tree line starts, and reads as the group's title. */}
        {substeps.length === 0 ? (
          <span
            className={`mt-px grid h-4 w-4 shrink-0 place-items-center ${
              step.done ? 'text-success' : 'text-border-strong'
            }`}
          >
            <CheckCircle sx={{ fontSize: 16, color: 'inherit' }} />
          </span>
        ) : null}
        <span className="min-w-0 flex-1">
          <span
            className={`block truncate ${
              parentCurrent || showNext ? 'text-body-sm-medium text-text-primary' : 'text-body-sm text-text-primary'
            }`}
          >
            {step.label}
          </span>
          {showNext && (
            <span className="mt-1 block text-caption text-text-secondary">{step.hint}</span>
          )}
          {step.done && step.doneLabel && (
            <span className="mt-1 block">
              <StatusChip intent={step.doneLabelIntent ?? 'info'} label={step.doneLabel} dot={false} />
            </span>
          )}
          {showNext && (
            <span className="mt-2 block">
              <Button component="span" size="xs" variant={ctaVariant} tabIndex={-1} className="pointer-events-none max-w-full">
                <span className="truncate" title={`Next: ${step.cta}`}>
                  Next: {step.cta}
                </span>
              </Button>
            </span>
          )}
        </span>
      </button>
      {substeps.length > 0 ? (
        <ul className="relative" aria-label={`${step.label} jobs`}>
          {substeps.map((sub, i) => {
            const last = i === substeps.length - 1;
            const selected = sub.id === currentTab;
            const showSubNext = recommendedSubId === sub.id && !sub.done && !selected;
            const hint = sub.hint ?? step.hint;
            const cta = sub.cta ?? step.cta;
            return (
              <li key={sub.id}>
                <button
                  type="button"
                  onClick={() => onGoTo(step, sub)}
                  aria-current={selected ? 'step' : undefined}
                  className={[
                    'relative flex w-full gap-2 rounded-md py-1.5 pl-7 pr-2 text-left transition-colors',
                    showSubNext ? 'items-start' : 'items-center',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle',
                    selected ? 'border border-brand bg-surface' : 'border border-transparent hover:bg-subtle',
                  ].join(' ')}
                >
                  {/* The elbow ends at the checkmark's centre — 15px down (1px border + 6px
                      padding + half the 16px line) — not at 50% of the row. A row that opens
                      to show its hint and Next button grows taller, and a 50% elbow then
                      pointed at the middle of the hint while the checkmark stayed at the top. */}
                  {last ? (
                    <span
                      aria-hidden
                      className={[
                        'absolute left-[15px] w-2.5 rounded-bl-md border-b border-l border-border',
                        i === 0 ? '-top-1 h-[19px]' : 'top-0 h-[15px]',
                      ].join(' ')}
                    />
                  ) : (
                    <>
                      <span
                        aria-hidden
                        className={[
                          'absolute left-[15px] w-px bg-border bottom-0',
                          i === 0 ? '-top-1' : 'top-0',
                        ].join(' ')}
                      />
                      <span
                        aria-hidden
                        className="absolute left-[15px] top-[15px] h-2.5 w-2.5 -translate-y-full rounded-bl-md border-b border-l border-border"
                      />
                    </>
                  )}
                  <span
                    className={`${showSubNext ? 'mt-px ' : ''}grid h-3.5 w-3.5 shrink-0 place-items-center ${
                      sub.done ? 'text-success' : 'text-border-strong'
                    }`}
                  >
                    <CheckCircle sx={{ fontSize: 14, color: 'inherit' }} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block truncate text-caption ${
                        selected || showSubNext || sub.done ? 'text-text-primary' : 'text-text-secondary'
                      } ${selected || showSubNext ? 'text-caption-medium' : ''}`}
                    >
                      {sub.label}
                    </span>
                    {showSubNext && (
                      <span className="mt-1 block text-caption text-text-secondary">{hint}</span>
                    )}
                    {showSubNext && (
                      <span className="mt-2 block">
                        {/* One line in the narrow dock: the label truncates rather than wrapping the
                            button onto two lines; the full action is in its title. */}
                        <Button component="span" size="xs" variant={ctaVariant} tabIndex={-1} className="pointer-events-none max-w-full">
                          <span className="truncate" title={`Next: ${cta}`}>
                            Next: {cta}
                          </span>
                        </Button>
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </li>
  );
}

export default SetupChecklistDock;
