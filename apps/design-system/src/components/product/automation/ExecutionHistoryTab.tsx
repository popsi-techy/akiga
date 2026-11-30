'use client';

import * as React from 'react';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import { useRouter } from 'next/navigation';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import CancelOutlined from '@mui/icons-material/CancelOutlined';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import TimerOutlined from '@mui/icons-material/TimerOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import TrendingUpOutlined from '@mui/icons-material/TrendingUpOutlined';
import MailOutline from '@mui/icons-material/MailOutline';
import SkipNextOutlined from '@mui/icons-material/SkipNextOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import AdsClickOutlined from '@mui/icons-material/AdsClickOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import RefreshOutlined from '@mui/icons-material/RefreshOutlined';
import InputOutlined from '@mui/icons-material/InputOutlined';
import OutputOutlined from '@mui/icons-material/OutputOutlined';
import RuleOutlined from '@mui/icons-material/RuleOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import { AppIcon, Avatar, Button, OverflowChips, Card, CopyValue, Dialog, EmptyState, IconTile, JsonView, Modal, SegmentedControl, DataTable, Drawer, IdentityCell, InfoBanner, InfoRow, InfoRowGroup, Input, QuickFilter, StatusChip, Tooltip, useToast, type Column, type FlowSimulation, type SimNodeState, type StatusIntent } from '@ds/components';
import { ApplicationTip, EntitlementTip, infoIcon } from '@/components/product/directory';
import { listApplications, resolveEntitlements } from '@/data/directory';
import { TimelineDash, TimelineItem, type TimelineTone } from '@ds/components';
import { WorkflowFlowPreview, WORKFLOW_EVENT_NODE_ID } from '@/components/product/automation/WorkflowFlowPreview';
import { PolicyFlowPreview, nodeSummary } from '@/components/product/automation/PolicyFlowPreview';
import { allNodes, NODE_META } from '@/lib/policy-tree';
import { getApprovalPolicy } from '@/data/approval-policies';
import { allBlocks, BLOCK_META, findBlock } from '@/lib/workflow-tree';
import { WORKFLOW_EVENT_META } from '@/data/workflows';
import type { ApprovalPolicy, AssignEntitiesConfig, AutomationWorkflow, DelayConfig, NotificationConfig, WaitForUserConfig } from '@/data/automation-types';
import {
  GRANT_KIND_LABEL,
  grantDuration,
  listRuns,
  runUserEmail,
  runUserName,
  type ApprovalRun,
  type PolicyEvaluation,
  type RunGrant,
  type RunOutcome,
  type RunStep,
  type StepDecision,
} from '@/data/approval-runs';
import { failedStepOf, listAllWorkflowRuns, listWorkflowRuns, NOT_RETRYABLE, retryBlockedReason, retryRunGrant, retryWorkflowRun } from '@/data/workflow-runs';
import { getWorkflow } from '@/data/workflows';
import { DATE_TIME_SEP, formatDate, formatDateTime, formatTime, formatTimeSeconds } from '@/lib/datetime';
import { AccessChip } from '@/components/product/sod/labels';

/* ------------------------------------------------------------------ *
 * Status vocabulary
 * ------------------------------------------------------------------ */

const OUTCOME: Record<RunOutcome, { label: string; intent: 'success' | 'danger' | 'warning' | 'info' | 'caution'; Icon: React.ComponentType<{ sx?: object }> }> = {
  approved: { label: 'Approved', intent: 'success', Icon: CheckCircleOutlined },
  rejected: { label: 'Rejected', intent: 'danger', Icon: CancelOutlined },
  expired: { label: 'Expired', intent: 'caution', Icon: TimerOutlined },
  running: { label: 'Running', intent: 'info', Icon: HourglassEmptyOutlined },
  failed: { label: 'Failed', intent: 'danger', Icon: ErrorOutlineOutlined },
  completed: { label: 'Completed', intent: 'success', Icon: CheckCircleOutlined },
};

const DECISION: Record<StepDecision, { label: string; tone: 'success' | 'danger' | 'neutral' | 'warning' | 'info'; Icon: React.ComponentType<{ sx?: object }> }> = {
  approved: { label: 'Approved', tone: 'success', Icon: CheckCircleOutlined },
  rejected: { label: 'Rejected', tone: 'danger', Icon: CancelOutlined },
  'auto-approved': { label: 'Auto-approved', tone: 'success', Icon: CheckCircleOutlined },
  'auto-rejected': { label: 'Auto-rejected', tone: 'danger', Icon: TimerOutlined },
  notified: { label: 'Sent', tone: 'neutral', Icon: MailOutline },
  skipped: { label: 'Skipped', tone: 'warning', Icon: SkipNextOutlined },
  pending: { label: 'Waiting', tone: 'info', Icon: HourglassEmptyOutlined },
  escalated: { label: 'Escalated', tone: 'warning', Icon: TrendingUpOutlined },
  // Workflow steps
  matched: { label: 'Matched', tone: 'success', Icon: CheckCircleOutlined },
  'no-match': { label: 'No Match', tone: 'neutral', Icon: SkipNextOutlined },
  assigned: { label: 'Assigned', tone: 'success', Icon: TaskAltOutlined },
  waited: { label: 'Waited', tone: 'success', Icon: TimerOutlined },
};

/**
 * The run's status as an operator reads it in the list: In Progress while running,
 * Completed when everything provisioned, Failed when nothing did, and Partial
 * Failure when a run finished with some grants through and some not. `retry` is set
 * only when the underlying record can actually be re-run (`outcome === 'failed'`).
 */
/** The workflow-definition version a run executed against. No per-run version is
 *  stored in this prototype, so derive a stable one from the run id (v1–v3). */
export function runVersion(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return `v${(h % 3) + 1}`;
}

/** Fallback reason per lifecycle event, for runs seeded before `triggerReason` existed. */
const EVENT_REASON: Record<string, string> = {
  Joiner: 'Joined the organization',
  Mover: 'Changed department',
  Leaver: 'Left the organization',
};

/** What fired a workflow run, as it happened to the identity — "Joined the Sales department". */
export function triggerOf(run: ApprovalRun): string {
  return run.triggerReason ?? EVENT_REASON[run.request.split(' · ')[0]] ?? run.trigger;
}

type WorkflowStatus = { key: string; label: string; intent: StatusIntent; retry: boolean };
/** Human-readable failure copy for the status card — grant detail first, then the last step note. */
function runFailureDetail(run: ApprovalRun, isWorkflow: boolean): string | undefined {
  const ws = isWorkflow ? workflowStatus(run) : null;
  const show =
    run.outcome === 'failed' ||
    run.outcome === 'rejected' ||
    ws?.key === 'failed' ||
    ws?.key === 'partial';
  if (!show) return undefined;

  const failedGrant = run.grants.find((g) => g.result === 'failed');
  if (failedGrant?.detail) return failedGrant.detail;

  const last = run.steps[run.steps.length - 1];
  if (last?.note) return last.note;

  return undefined;
}

export function workflowStatus(run: ApprovalRun): WorkflowStatus {
  if (run.outcome === 'running')
    return (run.attempt ?? 1) > 1
      ? { key: 'in-progress', label: 'Retrying', intent: 'info', retry: false }
      : { key: 'in-progress', label: 'In Progress', intent: 'info', retry: false };
  if (run.outcome === 'completed') {
    return run.grants.some((g) => g.result === 'failed')
      ? { key: 'partial', label: 'Partial Failure', intent: 'warning', retry: false }
      : { key: 'completed', label: 'Completed', intent: 'success', retry: false };
  }
  if (run.outcome === 'failed') {
    // Partial only when the access itself split — some grants landed, some did not. A run that
    // granted everything and then stopped at a later block (a delay, a notification) failed.
    return run.grants.some((g) => g.result === 'granted') && run.grants.some((g) => g.result === 'failed')
      ? { key: 'partial', label: 'Partial Failure', intent: 'warning', retry: true }
      : { key: 'failed', label: 'Failed', intent: 'danger', retry: true };
  }
  // Approval outcomes never reach the workflow list, but keep the mapping total.
  const o = OUTCOME[run.outcome];
  return { key: run.outcome, label: o.label, intent: o.intent, retry: false };
}

/** The block to open a run on: the one it failed at, or the one it is running now. */
function focusNodeOf(run: ApprovalRun): string | null {
  const failed = failedStepOf(run);
  if (failed) return failed.nodeId;
  if (run.outcome === 'running') return run.steps.find((s) => s.decision === 'pending')?.nodeId ?? null;
  return null;
}

/* ------------------------------------------------------------------ *
 * Detail — one run in full, shown in the side drawer
 * ------------------------------------------------------------------ */

/** How a step's decision paints its node on the flow canvas. */
const DECISION_STATE: Record<StepDecision, SimNodeState> = {
  matched: 'passed',
  assigned: 'passed',
  approved: 'passed',
  'auto-approved': 'passed',
  notified: 'passed',
  'no-match': 'passed', // the branch was evaluated; the ELSE path was taken
  rejected: 'failed',
  'auto-rejected': 'failed',
  pending: 'active',
  escalated: 'active',
  skipped: 'skipped',
  waited: 'passed',
};

/**
 * Turn a run into a canvas overlay: every block starts `skipped` (off this run's
 * path), each visited step takes its decision's state, and a failed run marks the
 * node it died on. The trace threads Start → visited nodes → End.
 */
function runSimulation(workflow: AutomationWorkflow, run: ApprovalRun): FlowSimulation {
  const nodeStates: Record<string, SimNodeState> = { __start__: 'passed' };
  for (const n of allBlocks(workflow.root)) nodeStates[n.id] = 'skipped';
  for (const s of run.steps) nodeStates[s.nodeId] = DECISION_STATE[s.decision] ?? 'passed';
  const failed = run.outcome === 'failed';
  if (failed && run.steps.length > 0) {
    nodeStates[run.steps[run.steps.length - 1].nodeId] = 'failed';
  }
  nodeStates.__end__ = run.outcome === 'completed' ? 'passed' : 'skipped';
  return {
    active: true,
    nodeStates,
    traceNodeIds: [
      '__start__',
      ...run.steps.map((s) => s.nodeId),
      ...(run.outcome === 'completed' ? ['__end__'] : []),
    ],
    traceTone: failed ? 'danger' : 'success',
    trace: 'settled',
  };
}

/**
 * The run's steps on the shared timeline rail — the same object the SoD review and
 * request-governance timelines draw, so a step reads the way an approval hop does:
 * a tone-matched node on a dashed rail, each step a card carrying its state, actor,
 * timing and note.
 */
function StepTimeline({ steps }: { steps: RunStep[] }) {
  return (
    <ol className="m-0 list-none p-0">
      {steps.map((step, i) => {
        const d = DECISION[step.decision];
        const first = i === 0;
        const last = i === steps.length - 1;
        return (
          <TimelineItem
            key={`${step.nodeId}-${i}`}
            icon={<d.Icon sx={{ fontSize: 18 }} />}
            tone={d.tone as TimelineTone}
            first={first}
            last={last}
          >
            <article className="rounded-xl bg-subtle p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-body-sm-strong text-text-primary">{step.label}</h3>
                <StatusChip intent={d.tone as StatusIntent} dot={false} label={d.label} />
                {step.at && (
                  <span className="ml-auto shrink-0 text-caption tabular-nums text-text-tertiary">
                    {formatTime(step.at)}
                  </span>
                )}
              </div>
              <p className="mt-1 text-caption text-text-secondary">
                {step.approver}
                {step.duration ? ` · took ${step.duration}` : ''}
              </p>
              {step.note && (
                <p className="mt-3 rounded-md border border-border bg-surface px-3 py-2.5 text-caption text-text-secondary">
                  {step.note}
                </p>
              )}
            </article>
          </TimelineItem>
        );
      })}
    </ol>
  );
}

/** Icon for a grant's kind, from the shared InfoRow vocabulary. */
function grantIcon(kind: RunGrant['targetKind']): React.ReactNode {
  if (kind === 'Application') return infoIcon.application;
  if (kind === 'Business Role') return infoIcon.businessRole;
  if (kind === 'Technical Role') return infoIcon.technicalRole;
  if (kind === 'Birthright Policy') return infoIcon.policy;
  return infoIcon.entitlement;
}

/**
 * What the run provisioned, as label/value rows like Basic details: the kind of
 * access is the label (Entitlement, Business Role, Application…) and the thing
 * granted is a chip in the value. No per-grant status — the run's status is already
 * stated above — and no avatar, since "Access for" already names who it was for.
 */
function GrantsList({ grants }: { grants: RunGrant[] }) {
  if (grants.length === 0) {
    return <p className="px-4 py-3 text-caption text-text-secondary">Nothing was provisioned in this run.</p>;
  }
  return (
    <InfoRowGroup>
      {grants.map((g, i) => (
        <InfoRow
          key={`${g.userId}-${g.target}-${i}`}
          className="px-4"
          icon={grantIcon(g.targetKind)}
          label={g.targetKind}
          valueWrap
          // The SoD review's access pill: app mark, muted app name, emphasised access name.
          // An application grant is the app itself, so it carries the app name alone.
          value={
            g.targetKind === 'Birthright Policy' ? (
              <span className="text-body-sm text-text-primary">{g.target}</span>
            ) : (
              <AccessChip
                appName={g.application || g.target}
                name={g.targetKind === 'Application' ? 'App account' : g.target}
              />
            )
          }
        />
      ))}
    </InfoRowGroup>
  );
}

const GRANT_RESULT: Record<RunGrant['result'], { label: string; intent: StatusIntent }> = {
  granted: { label: 'Assigned', intent: 'success' },
  pending: { label: 'Waiting', intent: 'info' },
  failed: { label: 'Failed', intent: 'danger' },
  revoked: { label: 'Revoked', intent: 'neutral' },
};

const RETRYING = { label: 'Retrying', intent: 'info' as StatusIntent };

/** Retry one failed grant — the same tertiary Replay control as a failed run. */
function RetryButton({ name, busy, onRetry }: { name: string; busy: boolean; onRetry: () => void }) {
  return (
    // Outlined: a real action on a failed grant, not a text link.
    <Button
      variant="secondary"
      size="xs"
      startIcon={<ReplayOutlined />}
      onClick={onRetry}
      disabled={busy}
      aria-label={`Retry ${name}`}
    >
      {busy ? 'Retrying…' : 'Retry'}
    </Button>
  );
}

/** A titled section: a small icon + heading, an optional right-aligned action. */
function SectionHeading({
  icon,
  title,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-2 flex min-h-8 items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <span className="inline-flex h-[18px] w-[18px] items-center justify-center text-icon [&_svg]:block">
          {icon}
        </span>
        <h3 className="text-body-sm-strong text-text-primary">{title}</h3>
      </div>
      {action}
    </div>
  );
}

/** One fact on a details card: how it reads in the list, and its raw value for the JSON view. */
interface DetailField {
  /** Payload key, as it appears in the JSON view — camelCase. */
  key: string;
  label: string;
  icon: React.ReactNode;
  /** Formatted for reading — a date, a chip, a copyable id. */
  value: React.ReactNode;
  /** The raw value behind it. `null` for an empty field. */
  json: unknown;
  valueWrap?: boolean;
}

/**
 * One check a block made while it ran — the middle of Input → Evaluation → Output, the way Okta
 * Workflows shows each card of a run. `info` is a neutral fact (an expected miss, a note),
 * `warn` is worth a look but did not stop the block.
 */
interface EvalCheck {
  key: string;
  label: string;
  result: 'pass' | 'warn' | 'fail' | 'info' | 'pending';
  detail?: string;
}

const EVAL_STYLE: Record<EvalCheck['result'], { Icon: React.ComponentType<{ sx?: object }>; color: string; json: string }> = {
  pass: { Icon: CheckCircleOutlined, color: 'var(--ds-color-status-success-fg)', json: 'PASSED' },
  warn: { Icon: WarningAmberOutlined, color: 'var(--ds-color-status-warning-fg)', json: 'WARNING' },
  fail: { Icon: CancelOutlined, color: 'var(--ds-color-status-danger-fg)', json: 'FAILED' },
  info: { Icon: InfoOutlined, color: 'var(--ds-color-icon-subtle)', json: 'INFO' },
  pending: { Icon: HourglassEmptyOutlined, color: 'var(--ds-color-status-info-fg)', json: 'PENDING' },
};

/** A check's mark: its outcome as an icon in the outcome's colour. */
function EvalMark({ result }: { result: EvalCheck['result'] }) {
  const { Icon, color } = EVAL_STYLE[result];
  return (
    <span className="mt-0.5 flex shrink-0" aria-hidden>
      <Icon sx={{ fontSize: 16, color }} />
    </span>
  );
}

/**
 * One check as a step on a rail: its mark, what was checked, what it found. The rail joins the
 * marks because the checks ran in order — the list reads as a trace, not a set of facts.
 */
function EvalRow({ c, last }: { c: EvalCheck; last: boolean }) {
  return (
    <li className="relative flex gap-3 py-2">
      {/* The mark's column carries the rail: the Logs timeline's dash, stopping 2px short of
          each mark so it never runs under an icon. */}
      <span className="relative flex w-4 shrink-0 justify-center self-stretch">
        {!last ? <TimelineDash className="-bottom-4 top-5" /> : null}
        <EvalMark result={c.result} />
      </span>
      <div className="min-w-0">
        <p className="text-body-sm-medium text-text-primary">{c.label}</p>
        {c.detail ? <p className="mt-0.5 break-words text-caption text-text-secondary">{c.detail}</p> : null}
      </div>
    </li>
  );
}

/** Past this many checks, the middle folds: the first and last two stay, as retries are read. */
const EVAL_CAP = 6;

/** The checks, in the order they were made — a long run keeps its first and last two in view. */
function EvaluationList({ checks }: { checks: EvalCheck[] }) {
  const [all, setAll] = React.useState(false);
  const folded = !all && checks.length > EVAL_CAP;
  const rows = folded ? [...checks.slice(0, 2), null, ...checks.slice(-2)] : checks;
  return (
    <ul className="px-4">
      {rows.map((c, i) =>
        c ? (
          <EvalRow key={c.key} c={c} last={i === rows.length - 1} />
        ) : (
          // The fold sits on the rail as a step of its own, so the trace stays unbroken.
          <li key="fold" className="relative flex gap-3 py-1">
            <span aria-hidden className="relative w-4 shrink-0 self-stretch">
              <TimelineDash className="-bottom-3 top-1" />
            </span>
            <button
              type="button"
              onClick={() => setAll(true)}
              className="rounded-sm text-caption-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              Show {checks.length - 4} More
            </button>
          </li>
        ),
      )}
    </ul>
  );
}

/**
 * The verdict when a block names none of its own: a lone check speaks for itself; otherwise the
 * worst outcome among the checks, in a sentence.
 */
function evalSummaryOf(checks: EvalCheck[]): EvalSummary {
  if (checks.length === 1) return { result: checks[0].result, label: checks[0].label };
  const n = (r: EvalCheck['result']) => checks.filter((c) => c.result === r).length;
  if (n('fail')) return { result: 'fail', label: `${n('fail')} ${n('fail') === 1 ? 'check' : 'checks'} failed` };
  if (n('pending')) return { result: 'pending', label: 'In progress' };
  if (n('warn')) return { result: 'warn', label: `Passed with ${n('warn')} ${n('warn') === 1 ? 'warning' : 'warnings'}` };
  if (!n('pass')) return { result: 'info', label: 'Nothing to check' };
  return { result: 'pass', label: 'All checks passed' };
}

interface EvalSummary {
  result: EvalCheck['result'];
  /** What happened, as a sentence: "Okta account found on attempt 2 of 5". */
  label: string;
  /** What the toggle opens, Title Case and plural: "Attempts", "Applied Policies". Default "Checks". */
  noun?: string;
}

/**
 * Whether the checks are open, shared by every block of the run in view: someone who opens them
 * on one block is debugging, and wants them open on the next block they click.
 */
const EvalOpenContext = React.createContext<{ open: boolean; setOpen: (open: boolean) => void } | null>(null);

/** The outcome's tile: the block's verdict, in the status family the chips use. */
const EVAL_TILE: Record<EvalCheck['result'], { Icon: React.ComponentType; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }> = {
  pass: { Icon: CheckCircleOutlined, tone: 'success' },
  warn: { Icon: WarningAmberOutlined, tone: 'warning' },
  fail: { Icon: CancelOutlined, tone: 'danger' },
  info: { Icon: InfoOutlined, tone: 'neutral' },
  pending: { Icon: HourglassEmptyOutlined, tone: 'info' },
};

const isProblem = (c: EvalCheck) => c.result === 'fail' || c.result === 'warn';

/**
 * Evaluation as a toggle block: a verdict that reads on its own, and the trace behind it.
 *
 * **The verdict** takes the card's full width: a toned tile and what happened as one sentence,
 * centred on the tile. Nothing shares its row, so it never wraps against a control. No
 * description under it: the specifics are in Input and Output beside it, and a failure's reason
 * is in the block's banner above.
 *
 * **Problems never hide.** A warning the verdict's tone does not carry (say, a manager missing
 * on an email that was delivered) shows as a quiet row under it while closed.
 *
 * **The trace** sits behind a toggle row of its own, a chevron turning down as in a document's
 * toggle: the checks in run order on the Logs timeline's dashed rail, on white like the verdict.
 * No band, so a closed block never looks open. A single check the verdict already states has
 * nothing more to show, so it gets no toggle.
 */
function EvaluationBlock({ checks, summary }: { checks: EvalCheck[]; summary?: EvalSummary }) {
  const shared = React.useContext(EvalOpenContext);
  const [local, setLocal] = React.useState(false);
  const open = shared?.open ?? local;
  const setOpen = shared?.setOpen ?? setLocal;
  const head = summary ?? evalSummaryOf(checks);
  const { Icon, tone } = EVAL_TILE[head.result];
  const listId = React.useId();

  // A problem the verdict's own tone does not carry (a warning on a block that passed or failed)
  // shows as a row under it while closed: nothing else on the page says it. A failure needs no
  // row; the block's banner gives its reason. Open, the trace shows every problem in place.
  const others = open ? [] : checks.filter((c) => isProblem(c) && c.result !== head.result);
  // A lone check gets a toggle only when the verdict does not already state it.
  const toggles = checks.length > 1 || (checks.length === 1 && checks[0].label !== head.label);
  const noun = head.noun ?? 'Checks';

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <div className="flex items-center gap-3 px-4 py-3">
        <IconTile icon={<Icon />} tone={tone} size="sm" />
        <p className="min-w-0 flex-1 text-body-sm-medium text-text-primary">{head.label}</p>
      </div>
      {others.length ? (
        <div className="-mt-1 pb-3 pl-[56px] pr-4">
            <ul className="space-y-1.5">
              {others.map((c) => {
                const { Icon: Mark, color } = EVAL_STYLE[c.result];
                return (
                  <li key={c.key} className="flex gap-2 text-caption">
                    <span className="flex shrink-0 pt-px" aria-hidden>
                      <Mark sx={{ fontSize: 14, color }} />
                    </span>
                    <span className="min-w-0 break-words text-text-secondary">
                      <span className="text-caption-medium text-text-primary">{c.label}</span>
                      {c.detail ? `. ${c.detail}` : ''}
                    </span>
                  </li>
                );
              })}
            </ul>
        </div>
      ) : null}
      {toggles ? (
        <>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls={listId}
            className="flex w-full items-center gap-1.5 border-t border-border-subtle px-4 py-2 text-left text-caption-medium text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
          >
            <ChevronRightOutlined
              aria-hidden
              sx={{ fontSize: 16, transition: 'transform 150ms ease', transform: open ? 'rotate(90deg)' : 'none' }}
            />
            {open ? `Hide ${noun}` : `Show ${noun} (${checks.length})`}
          </button>
          {open ? (
            <div id={listId} className="pb-1.5">
              <EvaluationList checks={checks} />
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/** A field with no value in this run: hidden from Details (as Okta does), kept in the JSON. */
const isEmptyField = (f: DetailField) =>
  f.json === null || f.json === undefined || f.json === '' || (Array.isArray(f.json) && f.json.length === 0);

/** One line of a block's execution log. */
interface LogEntry {
  at: string;
  message: string;
  detail?: string;
  /** How this step of the block ended: done, still running, or failed. */
  tone: 'success' | 'progress' | 'danger';
}

const LOG_ICON: Record<LogEntry['tone'], React.ComponentType<{ sx?: object }>> = {
  success: CheckCircleOutlined,
  progress: HourglassEmptyOutlined,
  danger: ErrorOutlineOutlined,
};

/** A log line's outcome, as the chip on its card and the tint of its node. */
const LOG_LEVEL: Record<LogEntry['tone'], { label: string; intent: StatusIntent; node: TimelineTone }> = {
  success: { label: 'Success', intent: 'success', node: 'success' },
  progress: { label: 'In Progress', intent: 'info', node: 'info' },
  danger: { label: 'Failed', intent: 'danger', node: 'danger' },
};

/** An ISO time moved by some seconds — for the demo log's line-by-line timestamps. */
const shiftIso = (iso: string, seconds: number) => new Date(new Date(iso).getTime() + seconds * 1000).toISOString();

/**
 * What the block did, line by line, as the engine logged it — the same rail as the request
 * and SoD review timelines (DS TimelineItem): a tinted node per event joined by the dashed
 * line, and beside it a card — when it happened (date and time to the second) and its level
 * on the top line, then the event and its detail. It fills the panel and scrolls inside
 * itself, like the JSON view.
 */
function RunLog({ entries }: { entries: LogEntry[] }) {
  return (
    <div className="ds-scroll min-h-0 flex-1 overflow-y-auto rounded-lg border border-border bg-subtle px-4 py-4">
      <ol>
        {entries.map((e, i) => {
          const Icon = LOG_ICON[e.tone];
          const level = LOG_LEVEL[e.tone];
          return (
            <TimelineItem
              key={`${e.at}-${i}`}
              icon={<Icon sx={{ fontSize: 18 }} />}
              tone={level.node}
              ground="subtle"
              first={i === 0}
              last={i === entries.length - 1}
            >
              <article className="rounded-lg border border-border bg-surface px-3.5 py-3">
                <div className="flex items-center justify-between gap-3">
                  <time dateTime={e.at} className="min-w-0 truncate text-caption tabular-nums text-text-tertiary">
                    {formatDate(e.at)}
                    {DATE_TIME_SEP}
                    {formatTimeSeconds(e.at)}
                  </time>
                  <StatusChip intent={level.intent} dot={false} label={level.label} />
                </div>
                <p className="mt-1.5 text-body-sm-medium text-text-primary">{e.message}</p>
                {e.detail ? <p className="mt-0.5 text-caption text-text-secondary">{e.detail}</p> : null}
              </article>
            </TimelineItem>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * Retry for the run in the drawer. It lives in one place — the failed block's red note — so the
 * reason and the action are read together. `blocked` says why a retry would not help instead.
 */
const RunRetryContext = React.createContext<{ onRetry?: () => void; blocked?: string | null }>({});

/** A group of fields within a block's details — Input, Output. */
interface DetailSection {
  /** Key of this group in the JSON view, e.g. `input`. */
  key: string;
  title: string;
  icon: React.ReactNode;
  fields: DetailField[];
}

const fieldsJson = (fields: DetailField[]) => Object.fromEntries(fields.map((f) => [f.key, f.json ?? null]));

/**
 * A block's details with one Details | JSON switch for the whole of it. Details is the
 * label/value list the rest of the drawer uses, a headed card per section; JSON is every
 * section as one payload (`{ input, output }`), for an admin who needs the exact values to
 * paste into a ticket or compare with a log. A single untitled section reads as a flat object.
 *
 * `icon` puts the title in the drawer's section-heading style (icon + title), for a card that
 * sits among other headed sections, like Basic details in the run overview.
 */
function BlockDetails({
  title,
  icon,
  status,
  sections = [],
  custom,
  logs,
  parameters,
  parametersContent,
  readable,
  failure,
  io,
}: {
  title: string;
  icon?: React.ReactNode;
  status?: { label: string; intent: StatusIntent };
  /**
   * Input → Evaluation → Output, in that order — what the block was given, what it checked,
   * what it handed on (Okta-style). When set it is the Details view, and the JSON view is the
   * same three parts. Each part is a field list or its own content with its own payload.
   */
  io?: {
    /**
     * A field list, or the few business-level fields Details shows plus the full payload the
     * block received — every technical parameter stays in the JSON view.
     */
    input: DetailField[] | { fields: DetailField[]; json: unknown };
    evaluation: EvalCheck[] | { checks: EvalCheck[]; json?: unknown; summary?: EvalSummary };
    output: DetailField[] | { fields: DetailField[]; json: unknown } | { content: React.ReactNode; json: unknown };
  };
  sections?: DetailSection[];
  /** A block whose details are not a label/value list (Assign Resources): its own content and payload. */
  custom?: { content: React.ReactNode; json: unknown };
  /** What the engine logged while running the block — adds a Logs view. */
  logs?: LogEntry[];
  /** How the block was set up when the workflow was built — adds a Block Configuration view. */
  parameters?: DetailField[];
  /** Drawn in place of the `parameters` list, for a configuration that is not label/value rows. */
  parametersContent?: React.ReactNode;
  /**
   * What the Details view reads as, in plain terms: the few facts that matter. The status chip
   * (and the red note, on a failure) already says how it went, so there is no summary line.
   * Input / Output stay in the JSON view (built from `sections`), where the payload belongs.
   */
  readable?: { fields: DetailField[] };
  /**
   * Why the block failed, in a red note under the heading — above the view switch, so it reads
   * first in every view — with the run's one Retry in it. `retryLabel` names what it retries.
   */
  failure?: { title: string; reason: string; retryLabel?: string };
}) {
  const { onRetry, blocked } = React.useContext(RunRetryContext);
  const [view, setView] = React.useState<'details' | 'logs' | 'parameters' | 'json'>('details');
  const headed = sections.length > 1;
  const jsonValue = React.useMemo(
    () =>
      io
        ? {
            input: Array.isArray(io.input) ? fieldsJson(io.input) : io.input.json,
            evaluation:
              !Array.isArray(io.evaluation) && io.evaluation.json !== undefined
                ? io.evaluation.json
                : (Array.isArray(io.evaluation) ? io.evaluation : io.evaluation.checks).map((c) => ({
                    check: c.key,
                    result: EVAL_STYLE[c.result].json,
                    ...(c.detail ? { detail: c.detail } : {}),
                  })),
            output: Array.isArray(io.output) ? fieldsJson(io.output) : io.output.json,
          }
        : custom
        ? custom.json
        : headed
          ? Object.fromEntries(sections.map((sec) => [sec.key, fieldsJson(sec.fields)]))
          : fieldsJson(sections[0]?.fields ?? []),
    [sections, headed, custom, io],
  );
  // Full width on its own line under the heading, in both variants.
  const switcher = (
      <SegmentedControl
        variant="compact"
        ariaLabel={`${title} view`}
        value={view}
        onChange={setView}
        options={[
          { value: 'details', label: 'Details' },
          ...(logs ? [{ value: 'logs' as const, label: 'Logs' }] : []),
          ...(parameters ? [{ value: 'parameters' as const, label: 'Block Configuration' }] : []),
          { value: 'json', label: 'JSON' },
        ]}
      />
  );
  const chip = status && <StatusChip intent={status.intent} label={status.label} />;
  const card = (fields: DetailField[]) => (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      {/* In the block side panel the rows go without icons (ADR-0029: a compact panel); in the
          run overview modal (`icon` set) they keep them. */}
      <InfoRowGroup icons={Boolean(icon)}>
        {fields.map((f) => (
          <InfoRow key={f.key} className="px-4" icon={f.icon} label={f.label} value={f.value} valueWrap={f.valueWrap} />
        ))}
      </InfoRowGroup>
    </div>
  );

  /** A field list with its empty fields left out; they stay in the JSON view. */
  const ioFields = (fields: DetailField[]) => {
    const shown = fields.filter((f) => !isEmptyField(f));
    return shown.length ? card(shown) : null;
  };
  const ioContent = io && (
    <div className="space-y-5">
      <div>
        <SectionHeading icon={<InputOutlined sx={{ fontSize: 18 }} />} title="Input" />
        {ioFields(Array.isArray(io.input) ? io.input : io.input.fields)}
      </div>
      <div>
        <SectionHeading icon={<RuleOutlined sx={{ fontSize: 18 }} />} title="Evaluation" />
        {Array.isArray(io.evaluation) ? (
          <EvaluationBlock checks={io.evaluation} />
        ) : (
          <EvaluationBlock checks={io.evaluation.checks} summary={io.evaluation.summary} />
        )}
      </div>
      <div>
        <SectionHeading icon={<OutputOutlined sx={{ fontSize: 18 }} />} title="Output" />
        {Array.isArray(io.output) ? ioFields(io.output) : 'fields' in io.output ? ioFields(io.output.fields) : io.output.content}
      </div>
    </div>
  );

  return (
    // In the block panel the JSON view fills the panel's height and scrolls inside itself, so
    // the panel never scrolls around it; the details view keeps its natural height.
    <section className={icon ? undefined : view === 'json' || view === 'logs' ? 'flex min-h-0 flex-1 flex-col gap-4' : 'space-y-4'}>
      {icon ? (
        <>
          <SectionHeading icon={icon} title={title} action={chip} />
          <div className="mb-3">{switcher}</div>
        </>
      ) : (
        // The block's name and how it went, then the view switch on its own line below.
        <>
          <div className="flex items-center justify-between gap-3">
            <h3 className="min-w-0 truncate text-body-sm-strong text-text-primary">{title}</h3>
            <div className="flex shrink-0 items-center gap-2">{chip}</div>
          </div>
          {/* The reason and the one way forward, together. */}
          {failure ? (
            <InfoBanner
              tone="danger"
              layout="stacked"
              title={failure.title}
              description={blocked ? `${failure.reason} ${blocked}` : failure.reason}
              action={
                onRetry && !blocked ? (
                  <Button variant="secondary" size="sm" startIcon={<ReplayOutlined />} onClick={onRetry}>
                    {failure.retryLabel ?? 'Retry From This Step'}
                  </Button>
                ) : undefined
              }
            />
          ) : null}
          {switcher}
        </>
      )}
      {view === 'json' ? (
        <JsonView value={jsonValue} label="Payload" fill={!icon} />
      ) : view === 'logs' && logs ? (
        <RunLog entries={logs} />
      ) : view === 'parameters' && parameters ? (
        (parametersContent ?? card(parameters))
      ) : ioContent ? (
        ioContent
      ) : custom ? (
        custom.content
      ) : readable ? (
        card(readable.fields)
      ) : headed ? (
        <div className="space-y-5">
          {sections.map((sec) => (
            <div key={sec.key}>
              <SectionHeading icon={sec.icon} title={sec.title} />
              {card(sec.fields)}
            </div>
          ))}
        </div>
      ) : (
        card(sections[0]?.fields ?? [])
      )}
    </section>
  );
}

/** Run-level summary — status, basic details, and what was provisioned. */
export function RunOverviewContent({
  run,
  isWorkflow,
  onRetry,
  showFailure = true,
  compact = false,
  onMore,
}: {
  run: ApprovalRun;
  isWorkflow: boolean;
  onRetry?: () => void;
  /** The failure note under the status. Off in the workflow rail: the failed block beside it says why. */
  showFailure?: boolean;
  /**
   * The rail's version: status, and only the basics — who, why, when — as a plain list, with
   * "View More Details" for the rest (completed, duration, version, steps, JSON) in the modal.
   */
  compact?: boolean;
  onMore?: () => void;
}) {
  const o = OUTCOME[run.outcome];
  const status = isWorkflow ? workflowStatus(run) : { label: o.label, intent: o.intent };
  const failureDetail = runFailureDetail(run, isWorkflow);
  const failureTone =
    status.intent === 'warning' ? ('warning' as const) : ('danger' as const);
  const failureTitle = status.intent === 'warning' ? 'Partial failure details' : 'Failed details';

  return (
    <div className="space-y-5">
      {/* Status — the outcome, with Retry given a home of its own for failed runs. */}
      <section>
        <SectionHeading icon={<TaskAltOutlined sx={{ fontSize: 18 }} />} title="Status Details" />
        <div className="space-y-3 rounded-lg bg-subtle px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-body-sm text-text-secondary">Current Status</span>
            <div className="flex items-center gap-2">
              <StatusChip intent={status.intent} label={status.label} />
              {onRetry && (
                <Button variant="tertiary" size="sm" startIcon={<ReplayOutlined />} onClick={onRetry}>
                  Retry
                </Button>
              )}
            </div>
          </div>
          {showFailure && failureDetail ? (
            <InfoBanner tone={failureTone} title={failureTitle} description={failureDetail} />
          ) : null}
        </div>
      </section>

      {/* Basic details — who and what the run was for. */}
      {compact ? (
        <section>
          <SectionHeading icon={<InfoOutlined sx={{ fontSize: 18 }} />} title="Basic Details" />
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <InfoRowGroup>
              <InfoRow
                className="px-4"
                icon={infoIcon.person}
                label="Target Identity"
                value={<IdentityCell name={runUserName(run.targetUserId)} email={runUserEmail(run.targetUserId) || undefined} />}
                valueWrap
              />
              <InfoRow className="px-4" icon={infoIcon.trigger} label="Trigger" value={triggerOf(run)} valueWrap />
              <InfoRow className="px-4" icon={infoIcon.started} label="Started" value={formatDateTime(run.startedAt)} />
            </InfoRowGroup>
          </div>
          {onMore ? (
            <button
              type="button"
              onClick={onMore}
              className="mt-3 rounded-sm text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              View More Details
            </button>
          ) : null}
        </section>
      ) : (
      <BlockDetails
        icon={<InfoOutlined sx={{ fontSize: 18 }} />}
        title="Basic Details"
        sections={[{ key: 'basic', title: 'Basic Details', icon: null, fields: isWorkflow ? [
          // A workflow run is about one identity and the event that fired it — nobody requested it.
          { key: 'targetIdentity', label: 'Target Identity', icon: infoIcon.person, value: <IdentityCell name={runUserName(run.targetUserId)} email={runUserEmail(run.targetUserId) || undefined} />, json: run.targetUserId, valueWrap: true },
          { key: 'trigger', label: 'Trigger', icon: infoIcon.trigger, value: triggerOf(run), json: triggerOf(run), valueWrap: true },
          { key: 'startedAt', label: 'Started', icon: infoIcon.started, value: formatDateTime(run.startedAt), json: run.startedAt },
          { key: 'completedAt', label: 'Completed', icon: infoIcon.completed, value: run.completedAt ? formatDateTime(run.completedAt) : '—', json: run.completedAt },
          { key: 'duration', label: 'Duration', icon: infoIcon.duration, value: run.duration ?? '—', json: run.duration },
          { key: 'version', label: 'Version', icon: infoIcon.type, value: runVersion(run.id), json: runVersion(run.id) },
          { key: 'steps', label: 'Steps', icon: infoIcon.steps, value: String(run.steps.length), json: run.steps.length },
        ] : [
          { key: 'trigger', label: 'Triggered By', icon: infoIcon.trigger, value: run.trigger, json: run.trigger },
          { key: 'requestedBy', label: 'Requested By', icon: infoIcon.person, value: runUserName(run.requesterId), json: run.requesterId },
          { key: 'accessFor', label: 'Access For', icon: infoIcon.person, value: runUserName(run.targetUserId), json: run.targetUserId },
          { key: 'startedAt', label: 'Started', icon: infoIcon.started, value: formatDateTime(run.startedAt), json: run.startedAt },
          { key: 'completedAt', label: 'Completed', icon: infoIcon.completed, value: run.completedAt ? formatDateTime(run.completedAt) : 'Still Running', json: run.completedAt },
          { key: 'duration', label: 'Duration', icon: infoIcon.duration, value: run.duration ?? '—', json: run.duration },
          { key: 'steps', label: 'Steps', icon: infoIcon.steps, value: String(run.steps.length), json: run.steps.length },
        ] }]}
      />
      )}

      {/* What the run provisioned — approval runs only. A workflow run shows its grants on the
          Assign Resources block, by policy, so the overview does not repeat them. */}
      {!isWorkflow ? (
        <section>
          <SectionHeading
            icon={<CheckCircleOutlined sx={{ fontSize: 18 }} />}
            title={`Access Provisioned (${run.grants.length})`}
          />
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <GrantsList grants={run.grants} />
          </div>
        </section>
      ) : null}
    </div>
  );
}

/** ISO 8601 duration from the delay block's days, hours and minutes. `P1D`, `PT1M`. */
function iso8601Duration(days: number, hours: number, minutes: number): string {
  const date = days > 0 ? `${days}D` : '';
  const time = `${hours > 0 ? `${hours}H` : ''}${minutes > 0 ? `${minutes}M` : ''}`;
  if (!date && !time) return 'PT0S';
  return `P${date}${time ? `T${time}` : ''}`;
}

/**
 * Delay block on a run, split by direction: the status leads, then Input (what the block
 * was given — how long to wait, from when) and Output (what it produced — the outcome and
 * when it fired). Each is the same label/value list the rest of the drawer uses.
 */
function DelayRunDetail({
  title,
  config,
  step,
}: {
  title: string;
  config: DelayConfig | undefined;
  step: RunStep;
}) {
  const days = config?.days ?? 0;
  const hours = config?.hours ?? 0;
  const minutes = config?.minutes ?? 0;
  const waitMs = ((days * 24 + hours) * 60 + minutes) * 60_000;
  const firedAt = step.at;
  const waitedFrom =
    firedAt && !Number.isNaN(new Date(firedAt).getTime())
      ? new Date(new Date(firedAt).getTime() - waitMs).toISOString()
      : null;
  const done = step.decision === 'waited';
  const status = done
    ? { label: 'Success', intent: 'success' as const, outcome: 'Delay completed' }
    : step.decision === 'pending'
      ? { label: 'Waiting', intent: 'info' as const, outcome: 'Delay in progress' }
      : { label: 'Failed', intent: 'danger' as const, outcome: step.note ?? 'Delay did not complete' };

  const wait = [days && `${days} day${days === 1 ? '' : 's'}`, hours && `${hours} hour${hours === 1 ? '' : 's'}`, minutes && `${minutes} minute${minutes === 1 ? '' : 's'}`]
    .filter(Boolean)
    .join(' ') || 'no time';
  const logs: LogEntry[] = waitedFrom
    ? [
        { at: waitedFrom, message: 'Delay started', detail: `Waiting ${wait} before the next block.`, tone: 'success' },
        { at: shiftIso(waitedFrom, 1), message: 'Timer Scheduled', detail: firedAt ? `Resumes ${formatDateTime(firedAt)}` : undefined, tone: step.decision === 'pending' ? 'progress' : 'success' },
        ...(done && firedAt
          ? ([
              { at: firedAt, message: 'Timer fired', tone: 'success' },
              { at: shiftIso(firedAt, 1), message: 'Delay completed', detail: 'Handed off to the next block.', tone: 'success' },
            ] as LogEntry[])
          : step.decision === 'pending'
            ? []
            : ([{ at: firedAt ?? waitedFrom, message: 'Delay did not complete', detail: step.note, tone: 'danger' }] as LogEntry[])),
      ]
    : [];

  const delayInput: DetailField[] = [
    { key: 'duration', label: 'Wait For', icon: infoIcon.duration, value: `${wait} (${iso8601Duration(days, hours, minutes)})`, json: iso8601Duration(days, hours, minutes) },
    { key: 'waitedFrom', label: 'Waited From', icon: infoIcon.started, value: waitedFrom ? formatDateTime(waitedFrom) : '—', json: waitedFrom },
  ];
  const delayOutput: DetailField[] = [
    { key: 'outcome', label: 'Outcome', icon: infoIcon.outcome, value: status.outcome, json: status.outcome },
    { key: 'firedAt', label: 'Resumed At', icon: infoIcon.completed, value: done && firedAt ? formatDateTime(firedAt) : '—', json: done ? firedAt ?? null : null },
  ];

  return (
    <BlockDetails
      title={title}
      status={status}
      logs={logs}
      failure={!done && step.decision !== 'pending' ? { title: 'Delay stopped', reason: step.note ?? 'The delay did not complete.' } : undefined}
      io={{
        input: delayInput,
        evaluation: {
          summary: done
            ? { result: 'pass', label: 'Resumed as scheduled' }
            : step.decision === 'pending'
              ? { result: 'pending', label: 'Waiting to resume' }
              : { result: 'fail', label: 'Stopped before resuming' },
          checks: [
          { key: 'scheduled', label: 'Timer scheduled', result: 'pass', detail: firedAt ? `To resume ${formatDateTime(firedAt)}` : undefined },
          done
            ? { key: 'active', label: 'User identity still active at resume', result: 'pass', detail: 'The run continued to the next block.' }
            : step.decision === 'pending'
              ? { key: 'active', label: 'Waiting to resume', result: 'pending', detail: firedAt ? `Resumes ${formatDateTime(firedAt)}` : undefined }
              : { key: 'active', label: 'Stopped before resuming', result: 'fail', detail: step.note ?? 'The delay did not complete.' },
          ],
        },
        output: delayOutput,
      }}
      parameters={[
        { key: 'days', label: 'Days', icon: infoIcon.duration, value: String(days), json: days },
        { key: 'hours', label: 'Hours', icon: infoIcon.duration, value: String(hours), json: hours },
        { key: 'minutes', label: 'Minutes', icon: infoIcon.duration, value: String(minutes), json: minutes },
      ]}
      sections={[
        {
          key: 'input',
          title: 'Input',
          icon: <InputOutlined sx={{ fontSize: 18 }} />,
          fields: [
            { key: 'duration', label: 'Time Duration', icon: infoIcon.duration, value: iso8601Duration(days, hours, minutes), json: iso8601Duration(days, hours, minutes) },
            { key: 'waitedFrom', label: 'Waited From', icon: infoIcon.started, value: waitedFrom ? formatDateTime(waitedFrom) : '—', json: waitedFrom },
          ],
        },
        {
          key: 'output',
          title: 'Output',
          icon: <OutputOutlined sx={{ fontSize: 18 }} />,
          fields: [
            { key: 'outcome', label: 'Outcome', icon: infoIcon.outcome, value: status.outcome, json: status.outcome },
            { key: 'firedAt', label: 'Fired At', icon: infoIcon.completed, value: done && firedAt ? formatDateTime(firedAt) : '—', json: done ? firedAt ?? null : null },
          ],
        },
      ]}
    />
  );
}

/** A stable fake UUID for demo payloads, so a run shows the same ids every time it opens. */
function demoUuid(seed: string): string {
  let h = 2166136261;
  let out = '';
  while (out.length < 32) {
    for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
    out += h.toString(16).padStart(8, '0');
    seed += out.length;
  }
  return `${out.slice(0, 8)}-${out.slice(8, 12)}-4${out.slice(13, 16)}-a${out.slice(17, 20)}-${out.slice(20, 32)}`;
}

const NOTIFICATION_TEMPLATE: Record<string, string> = {
  joiner: 'JOINER_WELCOME',
  mover: 'MOVER_ACCESS_UPDATE',
  leaver: 'LEAVER_NOTICE',
};

/** A value row that is empty in the payload reads as a dash, like every other blank in the drawer. */
const orDash = (v: string | undefined | null) => (v && v.trim() ? v : '—');

/**
 * Notification block on a run, split like the Delay block: the status leads, then Input
 * (the payload the email template was rendered from) and Output (what was sent, to whom).
 * Ids and links copy with the DS CopyValue; secrets are never shown, only that they were sent.
 */
function NotificationRunDetail({
  title,
  run,
  workflow,
  step,
}: {
  title: string;
  run: ApprovalRun;
  workflow: AutomationWorkflow;
  step: RunStep;
}) {
  const name = runUserName(run.targetUserId);
  const email = runUserEmail(run.targetUserId);
  const [firstName, ...rest] = name.split(' ');
  const lastName = rest.join(' ');
  const template = NOTIFICATION_TEMPLATE[workflow.event?.type ?? ''] ?? 'ACCESS_UPDATE';
  const failed = step.decision === 'rejected' || step.decision === 'auto-rejected';
  const status =
    step.decision === 'pending'
      ? { label: 'Sending', intent: 'info' as const }
      : failed
        ? { label: 'Failed', intent: 'danger' as const }
        : { label: 'Success', intent: 'success' as const };
  const tenant = demoUuid('tenant');
  const resetLink = `https://iga.example.com/reset-password?token=${demoUuid(`${run.id}:reset`).replace(/-/g, '')}`;
  const portal = 'https://iga.example.com/portal';
  // The subject as sent: the template's own subject, so Block Configuration and Output agree.
  const subject =
    (findBlock(workflow.root, step.nodeId)?.config as NotificationConfig | undefined)?.email.template?.subject ??
    `Welcome to Acme, ${firstName}`;
  // A flex wrapper gives the value a width to shrink to, so a long id ellipsizes instead of clipping.
  const copy = (value: string, label: string) => (
    <span className="flex min-w-0">
      <CopyValue value={value} label={label} />
    </span>
  );
  /** A field that may be empty: a dash in the list, `null` in the JSON. */
  const opt = (key: string, label: string, icon: React.ReactNode, v: string | null): DetailField => ({
    key,
    label,
    icon,
    value: orDash(v),
    json: v && v.trim() ? v : null,
  });
  const sent = !failed && step.decision !== 'pending' && Boolean(step.at);
  const messageId = `<${demoUuid(`${run.id}:msg`)}@mail.iga.example.com>`;
  const userUuid = demoUuid(run.targetUserId);

  const input: DetailField[] = [
    { key: 'templateType', label: 'Template Type', icon: infoIcon.type, value: template, json: template },
    opt('templateUuid', 'Template UUID', infoIcon.id, null),
    { key: 'tenantUuid', label: 'Tenant UUID', icon: infoIcon.id, value: copy(tenant, 'tenant UUID'), json: tenant },
    { key: 'userIdentityUuid', label: 'User Identity UUID', icon: infoIcon.id, value: copy(userUuid, 'user identity UUID'), json: userUuid },
    opt('firstName', 'First name', infoIcon.person, firstName),
    opt('lastName', 'Last name', infoIcon.person, lastName),
    { key: 'primaryEmail', label: 'Primary Email', icon: infoIcon.email, value: email ? copy(email, 'primary email') : '—', json: email || null },
    opt('managerName', 'Manager name', infoIcon.person, run.eventRecord?.snapshot.manager ?? null),
    opt('managerEmail', 'Manager email', infoIcon.email, run.eventRecord?.snapshot.managerEmail ?? null),
    { key: 'recipientType', label: 'Recipient Type', icon: infoIcon.type, value: 'USER_EMAIL', json: 'USER_EMAIL' },
    opt('customRecipient', 'Custom recipient', infoIcon.email, null),
    // Only an override would fill this; the template's subject is used as is.
    opt('customSubject', 'Custom subject', infoIcon.subject, null),
    { key: 'passwordResetLink', label: 'Password Reset Link', icon: infoIcon.link, value: copy(resetLink, 'password reset link'), json: resetLink },
    { key: 'portalUrl', label: 'Portal URL', icon: infoIcon.link, value: copy(portal, 'portal URL'), json: portal },
    // A credential is never shown — not in the list, not in the JSON.
    { key: 'encryptedMiniorangePassword', label: 'Encrypted miniOrange Password', icon: infoIcon.authorization, value: 'Hidden · sent encrypted', json: '[REDACTED]' },
    opt('encryptedApplicationPasswords', 'Encrypted application passwords', infoIcon.authorization, null),
    opt('applicationUuids', 'Application UUIDs', infoIcon.application, null),
    opt('applicationAccessUrls', 'Application access URLs', infoIcon.link, null),
    { key: 'assignedResourceSections', label: 'Assigned Resource Sections', icon: infoIcon.entitlement, value: run.grants.length ? String(run.grants.length) : '—', json: run.grants.length || null },
    opt('deprovisionedResourceSections', 'Deprovisioned resource sections', infoIcon.entitlement, null),
  ];

  const delivery = failed ? step.note || 'Not delivered' : step.decision === 'pending' ? 'Queued' : 'Delivered';
  const output: DetailField[] = [
    { key: 'channel', label: 'Channel', icon: infoIcon.type, value: 'Email', json: 'EMAIL' },
    { key: 'sentTo', label: 'Sent To', icon: infoIcon.email, value: email ? copy(email, 'recipient') : '—', json: email || null },
    opt('subject', 'Subject', infoIcon.subject, subject),
    { key: 'delivery', label: 'Delivery', icon: infoIcon.status, value: delivery, json: delivery },
    { key: 'sentAt', label: 'Sent At', icon: infoIcon.completed, value: sent && step.at ? formatDateTime(step.at) : '—', json: sent ? step.at : null },
    { key: 'messageId', label: 'Message ID', icon: infoIcon.id, value: sent ? copy(messageId, 'message ID') : '—', json: sent ? messageId : null },
  ];

  const config = findBlock(workflow.root, step.nodeId)?.config as NotificationConfig | undefined;
  const emailTemplate = config?.email.template;
  const sentAt = step.at;
  const startedAt = sentAt ? shiftIso(sentAt, -6) : null;
  const logs: LogEntry[] = startedAt
    ? [
        { at: startedAt, message: 'Notification started', detail: 'Channel: email', tone: 'success' },
        { at: shiftIso(startedAt, 1), message: 'Template Rendered', detail: `${emailTemplate?.name ?? template} · 20 parameters resolved`, tone: 'success' },
        { at: shiftIso(startedAt, 2), message: 'Recipient Resolved', detail: email || name, tone: 'success' },
        ...(failed
          ? ([{ at: sentAt!, message: 'Delivery failed', detail: step.note ?? 'The mail server rejected the message.', tone: 'danger' }] as LogEntry[])
          : step.decision === 'pending'
            ? ([{ at: shiftIso(startedAt, 3), message: 'Queued for delivery', tone: 'progress' }] as LogEntry[])
            : ([
                { at: shiftIso(startedAt, 4), message: 'Accepted by mail server', detail: `250 OK · ${messageId}`, tone: 'success' },
                { at: sentAt!, message: 'Email delivered', detail: `To ${email || name}`, tone: 'success' },
              ] as LogEntry[])),
      ]
    : [];
  const parameters: DetailField[] = [
    { key: 'emailEnabled', label: 'Email', icon: infoIcon.email, value: config?.email.enabled ? 'On' : 'Off', json: Boolean(config?.email.enabled) },
    opt('emailTemplate', 'Email template', infoIcon.type, emailTemplate?.name ?? null),
    opt('emailSubject', 'Email subject', infoIcon.subject, emailTemplate?.subject ?? null),
    { key: 'recipient', label: 'Recipient', icon: infoIcon.person, value: 'The user identity', json: 'USER_EMAIL' },
    { key: 'slackEnabled', label: 'Slack', icon: infoIcon.type, value: config?.slack.enabled ? 'On' : 'Off', json: Boolean(config?.slack.enabled) },
  ];

  return (
    <BlockDetails
      title={title}
      status={status}
      logs={logs}
      parameters={parameters}
      failure={failed ? { title: 'Email not delivered', reason: delivery } : undefined}
      io={{
        // Details shows what went to whom, with what in it; the twenty raw parameters stay in JSON.
        input: {
          fields: [
            { key: 'template', label: 'Template', icon: infoIcon.type, value: emailTemplate?.name ?? template, json: emailTemplate?.name ?? template },
            {
              key: 'recipient',
              label: 'Recipient',
              icon: infoIcon.person,
              value: <IdentityCell name={name} email={email || undefined} />,
              json: email || name,
              valueWrap: true,
            },
            {
              key: 'manager',
              label: 'Manager',
              icon: infoIcon.person,
              value: run.eventRecord?.snapshot.manager ?? '—',
              json: run.eventRecord?.snapshot.manager ?? null,
            },
            {
              key: 'includes',
              label: 'Includes',
              icon: infoIcon.item,
              value: [
                run.grants.length ? `Access summary (${run.grants.length} ${run.grants.length === 1 ? 'item' : 'items'})` : null,
                'Password reset link',
                'Portal link',
              ]
                .filter(Boolean)
                .join(' · '),
              json: true,
              valueWrap: true,
            },
          ],
          json: fieldsJson(input),
        },
        evaluation: {
          summary: failed
            ? { result: 'fail', label: 'Email not delivered' }
            : step.decision === 'pending'
              ? { result: 'pending', label: 'Email queued for delivery' }
              : { result: 'pass', label: 'Email delivered' },
          checks: [
          {
            key: 'template',
            label: 'Template rendered',
            result: 'pass',
            detail: `${emailTemplate?.name ?? template} · ${input.filter((f) => !isEmptyField(f)).length} of ${input.length} parameters resolved`,
          },
          email
            ? { key: 'recipient', label: 'Recipient resolved', result: 'pass', detail: email }
            : { key: 'recipient', label: 'Recipient missing', result: 'fail', detail: 'The user identity has no email.' },
          run.eventRecord?.snapshot.manager
            ? { key: 'manager', label: 'Manager resolved', result: 'pass', detail: `${run.eventRecord.snapshot.manager} · available to the template` }
            : { key: 'manager', label: 'Manager not set', result: 'warn', detail: 'The template renders without manager details.' },
          failed
            ? { key: 'delivery', label: 'Rejected by mail server', result: 'fail', detail: delivery }
            : step.decision === 'pending'
              ? { key: 'delivery', label: 'Queued for delivery', result: 'pending' }
              : { key: 'delivery', label: 'Accepted by mail server', result: 'pass', detail: `250 OK · ${messageId}` },
          ],
        },
        output,
      }}
      sections={[
        { key: 'input', title: 'Input', icon: <InputOutlined sx={{ fontSize: 18 }} />, fields: input },
        { key: 'output', title: 'Output', icon: <OutputOutlined sx={{ fontSize: 18 }} />, fields: output },
      ]}
    />
  );
}

/**
 * Inside a policy, access in the order an admin reads it: the apps it opens, the roles it
 * bundles, then the long tail of individual entitlements.
 */
const GRANT_GROUPS: { kind: RunGrant['targetKind']; label: string; key: string; icon: React.ReactNode }[] = [
  { kind: 'Application', label: 'Applications', key: 'applications', icon: infoIcon.application },
  { kind: 'Technical Role', label: 'Technical Roles', key: 'technicalRoles', icon: infoIcon.technicalRole },
  { kind: 'Business Role', label: 'Business Roles', key: 'businessRoles', icon: infoIcon.businessRole },
  { kind: 'Entitlement', label: 'Entitlements', key: 'entitlements', icon: infoIcon.entitlement },
];

/** How many rows a list shows per load — the provisioning API pages at 10. */
const GRANT_PAGE = 10;

type IndexedGrant = { grant: RunGrant; index: number };

/** Access granted outside any policy — picked on the block itself. */
const DIRECT = 'Individual access';

/** A grant list split by kind, in reading order, empty kinds dropped. */
/** Entitlements by the application they belong to — groups with a failure first, then largest. */
const byApplication = (items: IndexedGrant[]) => {
  const map = new Map<string, IndexedGrant[]>();
  for (const x of items) {
    const app = x.grant.application || 'Other';
    map.set(app, [...(map.get(app) ?? []), x]);
  }
  return Array.from(map, ([app, list]) => ({ app, items: list })).sort(
    (a, b) =>
      Number(b.items.some((x) => x.grant.result === 'failed')) - Number(a.items.some((x) => x.grant.result === 'failed')) ||
      b.items.length - a.items.length ||
      a.app.localeCompare(b.app),
  );
};

const kindsOf = (items: IndexedGrant[]) =>
  GRANT_GROUPS.map((g) => ({ ...g, items: items.filter((x) => x.grant.targetKind === g.kind) })).filter((g) => g.items.length);

/**
 * One kind of access inside a policy: a small label with its count, then the rows. Failures
 * float to the top — they are what the admin came to act on. Longer than a page, it shows 10
 * and loads the next 10 on request, as the provisioning API returns them.
 */
function GrantKindList({
  label,
  items,
  retrying,
  onRetry,
  showLabel = true,
  bare = false,
}: {
  label: string;
  /** Off where a section heading above already names the kind and its count. */
  showLabel?: boolean;
  items: IndexedGrant[];
  retrying: number | null;
  onRetry: (index: number) => void;
  /** Rows under an application group header — see GrantRow `bare`. */
  bare?: boolean;
}) {
  const [shown, setShown] = React.useState(GRANT_PAGE);
  const [loading, setLoading] = React.useState(false);
  const ordered = React.useMemo(
    () => [...items].sort((x, y) => Number(y.grant.result === 'failed') - Number(x.grant.result === 'failed')),
    [items],
  );
  const remaining = ordered.length - shown;
  const loadMore = () => {
    setLoading(true);
    window.setTimeout(() => {
      setShown((n) => n + GRANT_PAGE);
      setLoading(false);
    }, 700);
  };
  return (
    <div>
      {showLabel ? (
        <p className="px-3 pb-1 pt-3 text-caption-medium text-text-secondary">
          {label} ({items.length})
        </p>
      ) : null}
      <ul className="divide-y divide-border-subtle" aria-label={label}>
        {ordered.slice(0, shown).map(({ grant, index }) => (
          <GrantRow
            key={`${grant.target}-${grant.application}-${index}`}
            grant={grant}
            sources={grant.policies ?? []}
            bare={bare}
            retrying={retrying === index}
            onRetry={() => onRetry(index)}
          />
        ))}
      </ul>
      {remaining > 0 ? (
        <div className="px-1.5 pb-1.5">
          <Button variant="tertiary" size="sm" fullWidth loading={loading} onClick={loadMore}>
            {loading ? 'Loading…' : `Load ${Math.min(GRANT_PAGE, remaining)} more`}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Where a grant came from, on the right of its row, as the DS OverflowChips: the birthright
 * policy as a chip and a +n that names the others on hover — so a resource ten policies granted
 * is still one row. "Individual access" takes the same chip when it was picked on the block.
 */
function GrantSource({ sources }: { sources: string[] }) {
  const items = (sources.length ? sources : [DIRECT]).map((name) => ({ id: name, name }));
  return (
    <span className="flex shrink-0 justify-end">
      <span className="sr-only">From </span>
      <OverflowChips items={items} max={1} />
    </span>
  );
}

/**
 * One granted resource, on one line: its mark, the name, and on the right where it came from.
 * An application or role carries its own mark; an entitlement sits under its application's
 * group (`bare`), indented to the app name, so the app is said once for all its entitlements.
 * One that did not land keeps its row as is and adds "Failed: reason" and an outlined Retry
 * under it.
 */
function GrantRow({
  grant,
  sources,
  retrying,
  onRetry,
  bare = false,
}: {
  grant: RunGrant;
  /** The birthright policies that granted it; empty for access picked on the block itself. */
  sources: string[];
  retrying: boolean;
  onRetry: () => void;
  /** Under an application group: no mark of its own, indented to the group's name. */
  bare?: boolean;
}) {
  const entitlement = React.useMemo(
    () => (grant.entitlementId ? resolveEntitlements([grant.entitlementId])[0] : undefined),
    [grant.entitlementId],
  );
  const isRole = grant.targetKind === 'Technical Role' || grant.targetKind === 'Business Role';
  const landed = grant.result === 'granted' && !retrying;
  const result = retrying ? RETRYING : GRANT_RESULT[grant.result];
  const failedNow = grant.result === 'failed' && !retrying;
  return (
    // A failed grant keeps the white row: line 1 stays the same as every other row (name, policy
    // in its column), and "Failed: reason" with Retry sits under it.
    <li className={['py-2.5 pr-3', bare ? 'pl-12' : 'pl-3'].join(' ')}>
      {/* One line: a long name truncates (full name on hover), its info icon stays beside it. */}
      <div className="flex min-w-0 items-center gap-3">
        {bare ? null : isRole ? (
          <IconTile icon={grantIcon(grant.targetKind)} size="sm" />
        ) : (
          <AppIcon app={grant.application || grant.target} size={28} variant="outlined" />
        )}
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className="min-w-0 truncate text-body-sm-medium text-text-primary" title={grant.target}>
            {grant.target}
          </span>
          {entitlement ? <EntitlementTip entitlement={entitlement} /> : null}
        </div>
        {/* Where it came from, failed or not — the policy is still why it was asked for. A grant
            still in flight (pending, retrying) shows its outcome after it. */}
        <GrantSource sources={sources} />
        {landed || failedNow ? null : <StatusChip intent={result.intent} dot={false} label={result.label} />}
      </div>
      {failedNow ? (
        <div className={['mt-1.5', bare ? '' : 'pl-10'].join(' ')}>
          <p className="line-clamp-2 text-caption text-text-secondary" title={grant.detail}>
            <span className="text-caption-strong text-[var(--ds-color-status-danger-fg)]">Failed:</span>{' '}
            {grant.detail ?? 'The grant did not land.'}
          </p>
          {NOT_RETRYABLE.test(grant.detail ?? '') ? (
            // A retry would fail the same way: say what fixes it instead.
            <p className="mt-1 text-caption text-text-secondary">Link the existing account in Correlation, then retry.</p>
          ) : (
            <div className="mt-2">
              <RetryButton name={grant.target} busy={retrying} onRetry={onRetry} />
            </div>
          )}
        </div>
      ) : null}
    </li>
  );
}

/** Why a policy applied or was skipped, in one line, and how loudly to say it. */
const POLICY_REASON: Record<PolicyEvaluation['reason'], { label: string; result: EvalCheck['result'] }> = {
  'no-criteria': { label: 'No eligibility criteria: applies to everyone', result: 'pass' },
  matched: { label: 'Matched', result: 'pass' },
  'not-eligible': { label: 'Not eligible: no group matched', result: 'info' },
  'attribute-missing': { label: 'Attribute missing: could not decide', result: 'warn' },
  inactive: { label: 'Policy inactive when the run happened', result: 'info' },
  deleted: { label: 'Policy deleted', result: 'warn' },
};

/**
 * The birthright policies an Assign Resources block has attached, as its Block Configuration: a
 * collapsible list under a counted header (an icon avatar and the title, the dropdown chevron on
 * the right) — each policy
 * a square letter avatar (an entity, not a person) and its name.
 */
/** Policies shown at a time; "Load More" adds the next page. */
const POLICY_PAGE = 10;

function AttachedPolicyList({ policies }: { policies: { id: string; name: string }[] }) {
  const [open, setOpen] = React.useState(true);
  const [shown, setShown] = React.useState(POLICY_PAGE);
  const listId = React.useId();
  if (!policies.length) {
    return (
      <div className="rounded-lg border border-border bg-surface">
        <EmptyState icon={<PolicyOutlined />} title="No Birthright Policies" description="This block has no birthright policies attached." />
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={listId}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
      >
        {/* What the list is, on the left; the dropdown chevron on the right. */}
        <Avatar name="Birthright Policies" icon={<PolicyOutlined />} size="s" kind="entity" />
        <span className="min-w-0 flex-1 truncate text-body-sm-medium text-text-primary">Birthright Policies ({policies.length})</span>
        <ExpandMore
          aria-hidden
          sx={{ fontSize: 20, color: 'var(--ds-color-icon-subtle)', transition: 'transform 150ms ease', transform: open ? 'rotate(180deg)' : 'none' }}
        />
      </button>
      {open ? (
        <ul id={listId} className="divide-y divide-border border-t border-border">
          {policies.slice(0, shown).map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
              <Avatar name={p.name} initials={p.name.trim().charAt(0).toUpperCase()} size="s" kind="entity" />
              <span className="min-w-0 flex-1 truncate text-body-sm text-text-primary">{p.name}</span>
            </li>
          ))}
          {shown < policies.length ? (
            <li>
              <button
                type="button"
                onClick={() => setShown((n) => n + POLICY_PAGE)}
                className="w-full px-4 py-2.5 text-center text-body-sm-medium text-text-link transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
              >
                Load More ({policies.length - shown})
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * Assign Resources on a run.
 *
 * The result reads resource first: the applications, technical roles and entitlements the run
 * granted, each resource once, with the birthright policy it came from on its row ("From All
 * Employees +9" when ten gave it; "Individual access" when picked on the block). A failed grant
 * adds "Failed: reason" and Retry under its row; failures float to the top of their list. The
 * per-policy breakdown stays in the Logs and JSON views.
 */
function AssignEntitiesRunDetail({
  title,
  run,
  step,
  config,
}: {
  title: string;
  run: ApprovalRun;
  step: RunStep;
  config: AssignEntitiesConfig | undefined;
}) {
  // Retrying re-renders from the run record; `retrying` is the grant mid-attempt.
  const [, bump] = React.useReducer((n: number) => n + 1, 0);
  const [retrying, setRetrying] = React.useState<number | null>(null);
  const toast = useToast();
  const retry = (index: number) => {
    const name = run.grants[index]?.target ?? 'Access';
    setRetrying(index);
    window.setTimeout(() => {
      retryRunGrant(run.id, index);
      setRetrying(null);
      bump();
      toast.success(`${name} assigned.`);
    }, 1200);
  };

  const indexed = run.grants.map((grant, index) => ({ grant, index }));
  // A grant of a whole policy is the policy being evaluated, not access in itself.
  const access = indexed.filter((x) => x.grant.targetKind !== 'Birthright Policy');
  const policies = Array.from(
    new Set([
      ...indexed.filter((x) => x.grant.targetKind === 'Birthright Policy').map((x) => x.grant.target),
      ...access.flatMap((x) => x.grant.policies ?? []),
    ]),
  );
  const groups = [
    ...policies.map((p) => ({ name: p, items: access.filter((x) => (x.grant.policies ?? []).includes(p)) })),
    { name: DIRECT, items: access.filter((x) => !(x.grant.policies ?? []).length) },
  ].filter((g) => g.items.length > 0);
  const failed = access.filter((x) => x.grant.result === 'failed').length;
  const pending = access.some((x) => x.grant.result === 'pending') || step.decision === 'pending';
  const status = failed
    ? failed === access.length
      ? { label: 'Failed', intent: 'danger' as const }
      : { label: 'Partial Failure', intent: 'warning' as const }
    : pending
      ? { label: 'Waiting', intent: 'info' as const }
      : { label: 'Success', intent: 'success' as const };

  const kindsJson = (items: IndexedGrant[]) =>
    Object.fromEntries(
      GRANT_GROUPS.map((g) => [
        g.key,
        items
          .filter((x) => x.grant.targetKind === g.kind)
          .map(({ grant }) => ({
            name: grant.target,
            ...(grant.targetKind === 'Entitlement' ? { application: grant.application } : {}),
            result: grant.result.toUpperCase(),
            ...(grant.detail ? { detail: grant.detail } : {}),
          })),
      ]).filter(([, list]) => (list as unknown[]).length),
    );
  const json = {
    status: status.label,
    accessGranted: access.length,
    policies: groups.map((g) => ({
      name: g.name,
      type: g.name === DIRECT ? 'DIRECT' : 'BIRTHRIGHT_POLICY',
      ...kindsJson(g.items),
    })),
  };

  // Resource first — what she got — by kind (applications, roles, entitlements), each resource
  // once; the policies that granted it ride on the row. Grouping by policy repeated a resource
  // under every policy that gave it, which stops scaling once one entitlement has ten sources.
  const failedIn = (items: IndexedGrant[]) => items.filter((x) => x.grant.result === 'failed').length;
  const failedNote = (n: number) =>
    n ? <span className="text-caption-medium text-[var(--ds-color-status-danger-fg)]">{n} failed</span> : undefined;
  const content = access.length ? (
    <div className="space-y-5">
      {kindsOf(access).map((k) => (
        <section key={k.key}>
          <SectionHeading icon={k.icon} title={`${k.label} (${k.items.length})`} action={failedNote(failedIn(k.items))} />
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            {k.kind === 'Entitlement' ? (
              // Entitlements by application: the app once as a group header, its entitlements
              // under it. Groups with a failure first, then by size.
              <div className="divide-y divide-border">
                {byApplication(k.items).map((g) => (
                  <div key={g.app}>
                    <div className="flex items-center gap-3 bg-subtle px-3 py-2">
                      <AppIcon app={g.app} size={24} variant="outlined" />
                      <span className="min-w-0 flex-1 truncate text-body-sm-strong text-text-primary">
                        {g.app} ({g.items.length})
                      </span>
                      {failedNote(failedIn(g.items))}
                    </div>
                    <GrantKindList label={`${g.app} entitlements`} items={g.items} retrying={retrying} onRetry={retry} showLabel={false} bare />
                  </div>
                ))}
              </div>
            ) : (
              <GrantKindList label={k.label} items={k.items} retrying={retrying} onRetry={retry} showLabel={false} />
            )}
          </div>
        </section>
      ))}
    </div>
  ) : (
    <div className="rounded-lg border border-border bg-surface">
      <EmptyState
        icon={<CheckCircleOutlined />}
        title="No Access Granted"
        description={
          step.policyEvaluation?.length && !step.policyEvaluation.some((e) => e.result === 'applied')
            ? 'No attached birthright policy applied to this user identity, so nothing was provisioned.'
            : 'This run did not grant any access at this block.'
        }
      />
    </div>
  );

  // The engine's log of this step: each policy evaluated and provisioned, then the tally.
  const end = step.at ?? run.startedAt;
  const took = Number.parseInt(step.duration ?? '', 10) || 12;
  const start = shiftIso(end, -took);
  const tick = (n: number) => shiftIso(start, Math.min(n, took));
  const logs: LogEntry[] = [
    { at: start, message: 'Assign Resources started', detail: `For ${runUserName(run.targetUserId)}`, tone: 'success' },
    ...(step.policyEvaluation?.length
      ? ([
          {
            at: start,
            message: `${step.policyEvaluation.length} policies evaluated`,
            detail: `Eligible for ${step.policyEvaluation.filter((e) => e.result === 'applied').length} · not eligible for ${step.policyEvaluation.filter((e) => e.result === 'skipped').length}`,
            tone: 'success',
          },
          ...step.policyEvaluation
            .filter((e) => e.result === 'skipped')
            .map(
              (e): LogEntry => ({
                at: start,
                message: `${e.policyName} not applied`,
                detail: [
                  POLICY_REASON[e.reason].label,
                  ...(e.failed ?? []).map(
                    (f) => `${f.group}: ${f.attribute} needs ${f.expected}, ${f.actual === null ? 'has no value' : `is ${f.actual}`}`,
                  ),
                ].join(' · '),
                // Evaluated, not failed: a skip never fails the block.
                tone: 'success',
              }),
            ),
        ] as LogEntry[])
      : []),
    ...groups.flatMap((g, i): LogEntry[] => {
      const bad = g.items.filter((x) => x.grant.result === 'failed').length;
      const label = g.name;
      return [
        { at: tick(1 + i), message: `${label} evaluated`, detail: `${g.items.length} items to provision`, tone: 'success' },
        {
          at: tick(4 + i * 3),
          message: `${label} provisioned`,
          detail: bad ? `${g.items.length - bad} of ${g.items.length} granted · ${bad} failed` : `${g.items.length} granted`,
          tone: bad ? 'danger' : 'success',
        },
      ];
    }),
    ...access
      .filter((x) => x.grant.result === 'failed')
      .map((x): LogEntry => ({ at: x.grant.at ?? end, message: `${x.grant.target} failed`, detail: x.grant.detail, tone: 'danger' })),
    {
      at: end,
      message: pending ? 'Waiting on provisioning' : failed ? 'Assign Resources finished with failures' : 'Assign Resources completed',
      detail: `${access.length - failed} of ${access.length} granted${step.duration ? ` in ${step.duration}` : ''}`,
      tone: pending ? 'progress' : failed ? 'danger' : 'success',
    },
  ];
  // Named items as the DS OverflowChips: the first named, the rest behind "+n" on hover, so ten
  // attached policies stay one row instead of a paragraph of commas. One, not two: the panel's
  // value column is ~210px, and a second chip plus the count runs off the card.
  const parameterRow = (key: string, label: string, icon: React.ReactNode, list: { name: string; appName?: string }[] | undefined): DetailField => ({
    key,
    label,
    icon,
    value: list?.length ? (
      <OverflowChips
        items={list.map((e, i) => ({ id: `${key}-${i}`, name: e.appName ? `${e.appName}: ${e.name}` : e.name }))}
      />
    ) : (
      'None'
    ),
    json: (list ?? []).map((e) => e.name),
    valueWrap: true,
  });
  // Only the attached policies for now; the row still feeds the view's tab and JSON, while the
  // panel draws them as a list.
  const parameters: DetailField[] = [parameterRow('birthrightPolicies', 'Birthright Policies', infoIcon.policy, config?.birthrightPolicies)];

  const failure = failed
    ? {
        title: failed === access.length ? 'Nothing was assigned' : `${failed} of ${access.length} grants failed`,
        reason:
          failed === 1
            ? access.find((x) => x.grant.result === 'failed')?.grant.detail ?? 'One grant did not land.'
            : 'Each failed grant shows its reason below. Retry them one by one, or retry all failed grants.',
        // Only the failed grants are sent again; the granted ones stay.
        retryLabel: 'Retry Failed Grants',
      }
    : undefined;

  // Input: who the policies were checked against, and what was attached.
  const snap = run.eventRecord?.snapshot ?? {};
  const attr = (key: string, label: string, icon: React.ReactNode, v: string | null | undefined): DetailField => ({
    key,
    label,
    icon,
    value: v ?? '—',
    json: v ?? null,
  });
  const direct = [...(config?.entitlements ?? []), ...(config?.technicalRoles ?? []), ...(config?.businessRoles ?? [])];
  const attached = config?.birthrightPolicies ?? [];
  // The attributes eligibility read stay one hover away on the name (as on the Joiner) and in
  // JSON; the Evaluation already pairs each with the condition that used it.
  const attributes: DetailField[] = [
    attr('department', 'Department', infoIcon.department, snap.department),
    attr('jobTitle', 'Job Title', infoIcon.jobTitle, snap.jobTitle),
    attr('location', 'Location', infoIcon.location, snap.location),
    attr('employeeType', 'Employee Type', infoIcon.type, snap.employeeType),
    attr('costCenter', 'Cost Center', infoIcon.id, snap.costCenter),
  ];
  const personName = runUserName(run.targetUserId);
  const personEmail = runUserEmail(run.targetUserId) || undefined;
  const input: DetailField[] = [
    {
      key: 'userIdentity',
      label: 'User Identity',
      icon: infoIcon.person,
      value: (
        <IdentityCell
          name={personName}
          email={personEmail}
          nameAdornment={
            <SnapshotTip identityId={run.targetUserId} name={personName} email={personEmail} rows={attributes.filter((f) => !isEmptyField(f))} />
          }
        />
      ),
      json: run.targetUserId,
      valueWrap: true,
    },
    {
      key: 'birthrightPolicies',
      label: 'Policies Attached',
      icon: infoIcon.policy,
      value: `${attached.length} birthright ${attached.length === 1 ? 'policy' : 'policies'}`,
      json: attached.map((p) => p.name),
    },
    {
      key: 'individualAccess',
      label: 'Individual Access',
      icon: infoIcon.entitlement,
      value: `${direct.length} ${direct.length === 1 ? 'item' : 'items'}`,
      json: direct.map((d) => d.name),
    },
  ];
  // Each applied policy as a check (why it applied); the line above says how many of the attached
  // ones that was. Every not-applied policy, and why, is in Logs and JSON.
  const evals = step.policyEvaluation ?? [];
  const applied = evals.filter((e) => e.result === 'applied');
  // Why a policy did not apply, as the fact that decided it: "Employee type is Contractor, needs
  // Full-time or Part-time". Groups failing on the same attribute fold into one line; a policy
  // that was never checked (inactive, deleted) says so instead.
  const whyNot = (e: PolicyEvaluation) => {
    if (!e.failed?.length) return POLICY_REASON[e.reason].label;
    const byAttr = new Map<string, { actual: string | null; expected: string[] }>();
    for (const f of e.failed) {
      const k = `${f.attribute}|${f.actual ?? ''}`;
      const hit = byAttr.get(k) ?? { actual: f.actual, expected: [] };
      if (!hit.expected.includes(f.expected)) hit.expected.push(f.expected);
      byAttr.set(k, hit);
    }
    return [...byAttr.entries()]
      .map(([k, v]) => {
        const attr = k.split('|')[0];
        const want = v.expected.length > 1 ? `${v.expected.slice(0, -1).join(', ')} or ${v.expected.at(-1)}` : v.expected[0];
        return v.actual === null ? `${attr} has no value, needs ${want}` : `${attr} is ${v.actual}, needs ${want}`;
      })
      .join(' · ');
  };
  const evaluation = evals.length
    ? {
        // The applied policies, and why each applied. When none applied, every policy and why it
        // did not: then the misses are the whole story, not noise around the hits.
        checks: applied.length
          ? applied.map(
              (e): EvalCheck => ({
                key: e.policyId,
                label: e.policyName,
                result: 'pass',
                detail: e.reason === 'matched' ? `Matched “${e.matchedGroup}”` : POLICY_REASON[e.reason].label,
              }),
            )
          : evals.map(
              (e): EvalCheck => ({ key: e.policyId, label: e.policyName, result: POLICY_REASON[e.reason].result, detail: whyNot(e) }),
            ),
        json: evals,
        summary: applied.length
          ? {
              result: 'pass' as const,
              label: `Eligible for ${applied.length} of ${evals.length} birthright ${evals.length === 1 ? 'policy' : 'policies'}`,
              // No names here: the toggle opens them with the reason each applied, and Output
              // tags every grant with its policy.
              noun: 'Applied Policies',
            }
          : {
              result: 'info' as const,
              label: `Not eligible for any of the ${evals.length} birthright policies`,
              noun: 'Evaluated Policies',
            },
      }
    : ([
        {
          key: 'policies',
          label: attached.length ? 'Policies not evaluated on this run' : 'No birthright policies attached',
          result: 'info',
          detail: direct.length ? 'Individual access is granted to everyone the workflow runs for.' : undefined,
        },
      ] as EvalCheck[]);

  return (
    <BlockDetails
      title={title}
      status={status}
      logs={logs}
      parameters={parameters}
      parametersContent={<AttachedPolicyList policies={config?.birthrightPolicies ?? []} />}
      failure={failure}
      io={{ input: { fields: input, json: fieldsJson([input[0], ...attributes, ...input.slice(1)]) }, evaluation, output: { content, json } }}
    />
  );
}

/**
 * Wait for user on a run: the block polls the chosen applications until the identity's account
 * exists there, then hands off. Input is what each check sent; Output is what came back — found
 * (on which attempt, where) or, when the retries ran out, the error the engine raised, which
 * also leads the panel as a banner since it is why the run stopped.
 */
function WaitForUserRunDetail({
  title,
  run,
  workflow,
  step,
  config,
}: {
  title: string;
  run: ApprovalRun;
  workflow: AutomationWorkflow;
  step: RunStep;
  config: WaitForUserConfig | undefined;
}) {
  const days = config?.days ?? 0;
  const hours = config?.hours ?? 0;
  const minutes = config?.minutes ?? 0;
  const intervalS = ((days * 24 + hours) * 60 + minutes) * 60;
  const interval = [days && `${days} day${days === 1 ? '' : 's'}`, hours && `${hours} hour${hours === 1 ? '' : 's'}`, minutes && `${minutes} minute${minutes === 1 ? '' : 's'}`]
    .filter(Boolean)
    .join(' ');
  const maxRetries = config?.unlimitedRetries ? null : config?.maxRetries ?? 0;
  const apps = (config?.connectionIds ?? []).map((id) => listApplications().find((a) => a.id === id)?.name ?? id);
  const appList = apps.join(', ') || '—';
  const email = runUserEmail(run.targetUserId);
  const found = step.decision === 'matched';
  const waiting = step.decision === 'pending';
  const failed = !found && !waiting;
  // Seeded runs say which attempt matched ("… attempt 2 of 5"); a failure used them all.
  const attempt = failed ? maxRetries ?? 1 : Number(/attempt (\d+)/.exec(step.note ?? '')?.[1] ?? 1);
  const end = step.at ?? run.startedAt;
  const start = shiftIso(end, -((attempt - 1) * intervalS) - 1);
  const status = found
    ? { label: 'Success', intent: 'success' as const }
    : waiting
      ? { label: 'Waiting', intent: 'info' as const }
      : { label: 'Failed', intent: 'danger' as const };
  const errorCode = 'CONDITION_NOT_MET';
  const errorText = `User not found after ${attempt} attempt${attempt === 1 ? '' : 's'} — retry limit exceeded.`;
  const payload = JSON.stringify({
    customerId: demoUuid('tenant'),
    userIdentityUuid: demoUuid(run.targetUserId),
    applicationIds: config?.connectionIds ?? [],
  });
  const tries = maxRetries === null ? 'Unlimited' : String(maxRetries);

  const input: DetailField[] = [
    { key: 'attempt', label: 'Attempt', icon: infoIcon.steps, value: `${attempt} of ${tries}`, json: attempt },
    { key: 'maxRetries', label: 'Max Retries', icon: infoIcon.steps, value: tries, json: maxRetries },
    { key: 'checkInterval', label: 'Check Interval', icon: infoIcon.cadence, value: `Every ${interval}`, json: iso8601Duration(days, hours, minutes) },
    { key: 'applications', label: 'Applications Checked', icon: infoIcon.application, value: appList, json: config?.connectionIds ?? [] },
    { key: 'service', label: 'Service', icon: infoIcon.type, value: 'IgaCoreService', json: 'IgaCoreService' },
    { key: 'method', label: 'Method', icon: infoIcon.type, value: 'checkUserExists', json: 'checkUserExists' },
    { key: 'responseField', label: 'Response Field', icon: infoIcon.type, value: 'exists', json: 'exists' },
    {
      key: 'payload',
      label: 'Payload',
      icon: infoIcon.id,
      value: (
        <span className="flex min-w-0">
          <CopyValue value={payload} label="payload" />
        </span>
      ),
      json: JSON.parse(payload),
    },
  ];
  const output: DetailField[] = [
    { key: 'result', label: 'Result', icon: infoIcon.outcome, value: found ? 'User Found' : waiting ? 'Checking' : 'User Not Found', json: found ? 'USER_FOUND' : waiting ? 'CHECKING' : 'USER_NOT_FOUND' },
    { key: 'exists', label: 'exists', icon: infoIcon.status, value: found ? 'true' : 'false', json: found },
    { key: 'foundIn', label: 'Found In', icon: infoIcon.application, value: found ? apps[0] ?? '—' : '—', json: found ? config?.connectionIds?.[0] ?? null : null },
    { key: 'account', label: 'Matched Account', icon: infoIcon.account, value: found && email ? email : '—', json: found ? email || null : null },
    { key: 'completedAt', label: found ? 'Found At' : 'Stopped At', icon: infoIcon.completed, value: waiting ? '—' : formatDateTime(end), json: waiting ? null : end },
    ...(failed
      ? [{ key: 'errorCode', label: 'Error Code', icon: infoIcon.risk, value: errorCode, json: errorCode } as DetailField]
      : []),
  ];

  const logs: LogEntry[] = [
    { at: start, message: 'Wait for user started', detail: `Checking ${appList} every ${interval}, up to ${tries} attempts.`, tone: 'success' },
    ...Array.from({ length: attempt }, (_, i): LogEntry => {
      const at = shiftIso(start, 1 + i * intervalS);
      const hit = found && i === attempt - 1;
      const last = i === attempt - 1;
      return hit
        ? { at, message: `Attempt ${i + 1} · user found`, detail: `${email || 'Account'} exists in ${apps[0] ?? 'the application'}.`, tone: 'success' }
        : {
            at,
            message: `Attempt ${i + 1} · user not found`,
            detail: last && failed ? 'exists = false · no attempts left' : `exists = false · next check ${formatTime(shiftIso(at, intervalS))}`,
            tone: last && waiting ? 'progress' : last && failed ? 'danger' : 'success',
          };
    }),
    ...(found
      ? ([{ at: shiftIso(end, 1), message: 'Wait for user completed', detail: 'Handed off to the next block.', tone: 'success' }] as LogEntry[])
      : failed
        ? ([{ at: shiftIso(end, 1), message: 'Retry limit exceeded', detail: `${errorCode} · the run stopped here.`, tone: 'danger' }] as LogEntry[])
        : []),
  ];

  const parameters: DetailField[] = [
    { key: 'applications', label: 'Applications', icon: infoIcon.application, value: appList, json: config?.connectionIds ?? [] },
    { key: 'checkEvery', label: 'Check Every', icon: infoIcon.cadence, value: interval || '—', json: { days, hours, minutes } },
    { key: 'maxRetries', label: 'Max Retries', icon: infoIcon.steps, value: tries, json: maxRetries },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <BlockDetails
        title={title}
        status={status}
        logs={logs}
        parameters={parameters}
        failure={failed ? { title: 'Condition not met', reason: `${errorText} Error code ${errorCode}.` } : undefined}
        io={{
          // The attempt count is the evaluation itself, so it is not repeated as an input.
          input: {
            fields: [
              { key: 'lookedUpBy', label: 'Looked Up By', icon: infoIcon.email, value: email || '—', json: email || null },
              ...input.filter((f) => ['applications', 'checkInterval', 'maxRetries'].includes(f.key)),
            ],
            json: { lookedUpBy: email || null, ...fieldsJson(input.filter((f) => f.key !== 'attempt')) },
          },
          // In plain terms: did the account exist yet, when was it checked, what happened next.
          evaluation: {
            summary: {
              ...(found
                ? {
                    result: 'pass' as const,
                    label: `${apps[0] ?? 'Application'} account found on attempt ${attempt} of ${tries}`,
                  }
                : waiting
                  ? {
                      result: 'pending' as const,
                      label: `Waiting for the ${apps[0] ?? 'application'} account`,
                      }
                  : {
                      result: 'fail' as const,
                      // The last attempt explains it: "Attempt 5: no Okta account yet. No checks left…"
                      label: `No ${apps[0] ?? 'application'} account after ${attempt} ${attempt === 1 ? 'attempt' : 'attempts'}`,
                    }),
              noun: 'Attempts',
            },
            checks: Array.from({ length: attempt }, (_, i): EvalCheck => {
            const at = shiftIso(start, 1 + i * intervalS);
            const last = i === attempt - 1;
            const app = apps[0] ?? 'the application';
            const key = `attempt${i + 1}`;
            if (found && last) {
              return { key, label: `Attempt ${i + 1}: ${app} account found`, result: 'pass', detail: `Checked at ${formatTime(at)}${email ? ` · ${email}` : ''}` };
            }
            if (last && failed) {
              return { key, label: `Attempt ${i + 1}: no ${app} account yet`, result: 'fail', detail: 'No checks left, so the run stopped here.' };
            }
            if (last && waiting) {
              return { key, label: `Attempt ${i + 1}: no ${app} account yet`, result: 'pending', detail: `Checking again at ${formatTime(shiftIso(at, intervalS))}` };
            }
            return { key, label: `Attempt ${i + 1}: no ${app} account yet`, result: 'info', detail: `Checked at ${formatTime(at)} · checked again at ${formatTime(shiftIso(at, intervalS))}` };
          }),
          },
          // The raw `exists` flag is for engineers: JSON only.
          output: { fields: output.filter((f) => f.key !== 'exists'), json: fieldsJson(output) },
        }}
      />
    </div>
  );
}

/**
 * The trigger on a run: Input is the event as the engine received it, Evaluation the checks made
 * before the run started, Output the identity snapshot every later block reads. There is no user
 * filter here — each birthright policy decides for itself at Assign Resources.
 */
function joinerIo(run: ApprovalRun, workflow: AutomationWorkflow): NonNullable<React.ComponentProps<typeof BlockDetails>['io']> {
  const rec = run.eventRecord;
  const snap = rec?.snapshot ?? {};
  const copy = (value: string, label: string) => (
    <span className="flex min-w-0">
      <CopyValue value={value} label={label} />
    </span>
  );
  const val = (key: string, label: string, icon: React.ReactNode, v: string | null | undefined): DetailField => ({
    key,
    label,
    icon,
    value: v ?? '—',
    json: v ?? null,
  });
  const name = snap.name ?? runUserName(run.targetUserId);
  const email = snap.email ?? runUserEmail(run.targetUserId);
  return {
    input: [
      { key: 'event', label: 'Event', icon: infoIcon.trigger, value: workflow.event?.label ?? 'Joiner', json: rec?.event ?? 'identity.joiner' },
      // The authoritative identity source the event came from — an application in the catalog,
      // with its mark and an info icon that opens its card (and a link out) on hover.
      (() => {
        const app = rec ? listApplications().find((a) => a.name === rec.source) : undefined;
        return {
          key: 'application',
          label: 'Application',
          icon: infoIcon.application,
          value: rec ? (
            <span className="flex min-w-0 items-center gap-2">
              {app ? <AppIcon app={app.name} size={20} /> : null}
              <span className="truncate">{rec.source}</span>
              {app ? <ApplicationTip app={app} /> : null}
            </span>
          ) : (
            '—'
          ),
          json: rec ? { name: rec.source, applicationId: app?.id ?? null } : null,
        } as DetailField;
      })(),
      {
        key: 'detectedBy',
        label: 'Detected By',
        icon: infoIcon.sync,
        value: rec ? `${rec.detectedBy}${rec.syncId ? ` · ${rec.syncId}` : ''}` : '—',
        json: rec ? { type: rec.detectedBy, syncId: rec.syncId ?? null } : null,
      },
      { key: 'sourceRecord', label: 'Source Record', icon: infoIcon.id, value: rec ? copy(rec.sourceRecord, 'source record') : '—', json: rec?.sourceRecord ?? null },
      { key: 'receivedAt', label: 'Received', icon: infoIcon.started, value: formatDateTime(rec?.receivedAt ?? run.startedAt), json: rec?.receivedAt ?? run.startedAt },
      { key: 'eventId', label: 'Event ID', icon: infoIcon.id, value: rec ? copy(rec.eventId, 'event ID') : '—', json: rec?.eventId ?? null },
    ],
    // A clean event reads as what it led to; a warning or a failure keeps the derived verdict, so
    // the problem itself explains it.
    evaluation: {
      summary:
        email && snap.manager
          ? {
              result: 'pass',
              label: 'Event accepted and run started',
            }
          : undefined,
      checks: [
      { key: 'duplicate', label: 'Not a duplicate', result: 'pass', detail: 'No other run exists for this event and identity.' },
      {
        key: 'workflow',
        label: `Bound to ${workflow.name} ${rec?.workflowVersion ?? runVersion(run.id)}`,
        result: 'pass',
        detail: 'The run keeps this version even if the workflow is edited later.',
      },
      email
        ? { key: 'email', label: 'Email present', result: 'pass', detail: `${email} · Wait for user looks the account up by it.` }
        : { key: 'email', label: 'Email missing', result: 'fail', detail: 'Wait for user cannot look the account up without it.' },
      snap.manager
        ? { key: 'manager', label: 'Manager present', result: 'pass', detail: `${snap.manager} · notifications can copy them.` }
        : { key: 'manager', label: 'Manager missing', result: 'warn', detail: 'Notifications cannot copy a manager.' },
      {
        key: 'eligibility',
        label: 'No filter at the start',
        result: 'info',
        detail: 'Every joiner starts a run. Each birthright policy checks its own eligibility at Assign Resources.',
      },
      ],
    },
    // Who the run is for, and its ID. The attributes it started with stay one hover away on the
    // ⓘ beside the name — Assign Resources lists the ones that decided eligibility — and in JSON.
    output: (() => {
      const attributes = [
        val('employeeId', 'Employee ID', infoIcon.id, snap.employeeId),
        val('department', 'Department', infoIcon.department, snap.department),
        val('jobTitle', 'Job Title', infoIcon.jobTitle, snap.jobTitle),
        val('location', 'Location', infoIcon.location, snap.location),
        val('employeeType', 'Employee Type', infoIcon.type, snap.employeeType),
        val('costCenter', 'Cost Center', infoIcon.id, snap.costCenter),
        val('manager', 'Manager', infoIcon.person, snap.manager),
      ];
      const runId: DetailField = { key: 'runId', label: 'Run ID', icon: infoIcon.id, value: copy(run.reference, 'run ID'), json: run.reference };
      const identity: DetailField = {
        key: 'userIdentity',
        label: 'User Identity',
        icon: infoIcon.person,
        value: (
          <IdentityCell
            name={name}
            email={email || undefined}
            nameAdornment={
              <SnapshotTip identityId={run.targetUserId} name={name} email={email || undefined} rows={attributes.filter((f) => !isEmptyField(f))} />
            }
          />
        ),
        json: run.targetUserId,
        valueWrap: true,
      };
      return { fields: [identity, runId], json: fieldsJson([identity, ...attributes, runId]) };
    })(),
  };
}

/**
 * The identity as the run saw it, one hover away — the same card as `IdentityTip` (avatar, name,
 * email, a link out, then its facts), but the facts are its attributes at the moment the run
 * started, which can differ from the identity page today.
 */
function SnapshotTip({ identityId, name, email, rows }: { identityId: string; name: string; email?: string; rows: DetailField[] }) {
  const router = useRouter();
  return (
    <Tooltip
      variant="card"
      placement="top"
      title={
        <div className="w-[288px] text-left">
          <div className="flex items-center gap-2.5 px-3.5 pb-3 pt-3.5">
            <Avatar name={name} size="md" kind="person" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-h5 leading-tight text-text-primary">{name}</span>
              {email ? <span className="block truncate text-caption text-text-tertiary">{email}</span> : null}
            </span>
            <button
              type="button"
              onClick={() => router.push(`/iga/directory/user-identities/${identityId}`)}
              aria-label={`Open ${name}’s identity page`}
              title="Open Identity Page"
              className="-mr-1 shrink-0 rounded-md p-1 text-icon transition-colors hover:bg-surface-hover hover:text-text-brand"
            >
              <OpenInNewOutlined sx={{ fontSize: 16 }} />
            </button>
          </div>
          <div className="border-t border-border-subtle px-3.5 py-3">
            <p className="mb-2 text-caption text-text-tertiary">As the run started</p>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
              {rows.map((r) => (
                <div key={r.key} className="min-w-0">
                  <dt className="text-caption text-text-tertiary">{r.label}</dt>
                  <dd className="min-w-0 truncate text-body-sm-strong text-text-primary">{r.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      }
    >
      <span
        tabIndex={0}
        aria-label={`Attributes of ${name} when the run started`}
        onClick={(e) => e.stopPropagation()}
        className="inline-grid shrink-0 cursor-help place-items-center rounded-full align-middle text-icon-subtle transition-colors hover:text-icon focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        <InfoOutlined sx={{ fontSize: 14 }} />
      </span>
    </Tooltip>
  );
}

function RunBlockDetailPanel({
  run,
  workflow,
  nodeId,
  simulation,
}: {
  run: ApprovalRun;
  workflow: AutomationWorkflow;
  nodeId: string;
  simulation: FlowSimulation;
}) {
  if (nodeId === WORKFLOW_EVENT_NODE_ID) {
    const ev = workflow.event;
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        {ev ? (
          <BlockDetails
            title="Lifecycle Event"
            logs={[
              { at: run.startedAt, message: `${ev.label} event received`, detail: run.request, tone: 'success' },
              { at: shiftIso(run.startedAt, 1), message: 'Workflow matched', detail: `${workflow.name} · ${workflow.status === 'active' ? 'Active' : 'Inactive'}`, tone: 'success' },
              { at: shiftIso(run.startedAt, 2), message: `Run ${run.reference} started`, detail: `For ${runUserName(run.targetUserId)}`, tone: 'success' },
            ]}
            parameters={[
              { key: 'event', label: 'Event', icon: infoIcon.trigger, value: ev.label, json: ev.type },
              { key: 'description', label: 'Runs When', icon: infoIcon.trigger, value: WORKFLOW_EVENT_META[ev.type].description, json: WORKFLOW_EVENT_META[ev.type].description, valueWrap: true },
              { key: 'filters', label: 'Filters', icon: infoIcon.type, value: 'None — every joiner', json: [] },
            ]}
            io={joinerIo(run, workflow)}
          />
        ) : (
          <>
            <h3 className="text-body-sm-strong text-text-primary">Lifecycle Event</h3>
            <p className="text-caption text-text-secondary">This workflow has no lifecycle event configured.</p>
          </>
        )}
      </div>
    );
  }

  const node = findBlock(workflow.root, nodeId);
  const step = run.steps.find((s) => s.nodeId === nodeId);
  const simState = simulation.nodeStates[nodeId];
  const title = step?.label ?? node?.name?.trim() ?? (node ? BLOCK_META[node.type].title : 'Block');

  if (!step && simState === 'skipped') {
    return (
      <div className="space-y-2">
        <h3 className="text-body-sm-strong text-text-primary">{title}</h3>
        {/* Why it never ran: the run stopped earlier, or a condition sent it another way. */}
        <p className="text-caption text-text-secondary">
          {failedStepOf(run)
            ? `Not reached. The run stopped at ${failedStepOf(run)?.label ?? 'an earlier block'} before getting here.`
            : 'Not executed in this run. A condition sent the run down another branch.'}
        </p>
      </div>
    );
  }

  if (!step) {
    return (
      <div className="space-y-2">
        <h3 className="text-body-sm-strong text-text-primary">{title}</h3>
        <p className="text-caption text-text-secondary">No step record for this block on this run.</p>
      </div>
    );
  }

  const d = DECISION[step.decision];

  if (node?.type === 'waitForUser') {
    return (
      <WaitForUserRunDetail title={title} run={run} workflow={workflow} step={step} config={node.config as WaitForUserConfig | undefined} />
    );
  }

  if (node?.type === 'notification') {
    return <NotificationRunDetail title={title} run={run} workflow={workflow} step={step} />;
  }

  if (node?.type === 'delay') {
    return <DelayRunDetail title={title} config={node.config as DelayConfig | undefined} step={step} />;
  }

  // Assign Resources is the step that hands things out, so its detail is the things it granted.
  // A run that evaluated policies and granted nothing still gets the full detail: why nothing
  // applied is the answer the reader came for.
  if (node?.type === 'assignEntities' && (run.grants.length > 0 || step.policyEvaluation?.length)) {
    return <AssignEntitiesRunDetail title={title} run={run} step={step} config={node.config as AssignEntitiesConfig | undefined} />;
  }

  return (
    <div className="space-y-3">
      <h3 className="text-body-sm-strong text-text-primary">{title}</h3>
      <article className="rounded-xl bg-subtle p-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip intent={d.tone as StatusIntent} dot={false} label={d.label} />
          {step.at && (
            <span className="ml-auto shrink-0 text-caption tabular-nums text-text-tertiary">{formatTime(step.at)}</span>
          )}
        </div>
        <p className="mt-2 text-caption text-text-secondary">
          {step.approver}
          {step.duration ? ` · took ${step.duration}` : ''}
        </p>
        {step.note && (
          <p className="mt-3 rounded-md border border-border bg-surface px-3 py-2.5 text-caption text-text-secondary">
            {step.note}
          </p>
        )}
      </article>
    </div>
  );
}

/**
 * The side panels of a run view — the run summary and the selected block. Wide enough for a
 * label and its value side by side (an identity's email, a date and time); as compact panels
 * their rows carry no icon column (ADR-0029), which is what lets them be this narrow.
 */
export const RUN_SIDE_PANEL = 'w-[360px]';
/** The selected block's panel beside the run canvas — wider than the side rail, as it holds Input, Evaluation and Output. */
const RUN_BLOCK_PANEL = 'w-[400px]';

/**
 * A run on its workflow's canvas, with the selected block's detail beside it: the canvas
 * (middle) and a 360px block panel (right). Shared by the run drawer — which adds the run
 * summary on its left — and the workflow builder's Execution History mode, which puts the
 * run list there instead. Renders two flex children; the parent owns the row.
 */
export function WorkflowRunCanvas({
  run,
  workflow,
  onRetry,
  onRefresh,
  refreshing = false,
  onRunDetails,
}: {
  run: ApprovalRun;
  workflow: AutomationWorkflow;
  onRetry?: () => void;
  /** Re-read the run — a retry or a running block moves on while it is open. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Adds a "Run Details" action on the canvas (the full overview modal). */
  onRunDetails?: () => void;
}) {
  const simulation = React.useMemo(() => runSimulation(workflow, run), [workflow, run]);
  // Open on the block that matters — the one it failed at, or the one running now — so a failed
  // run shows its reason without a search across the canvas.
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(() => focusNodeOf(run));
  // Evaluation's checks, open or closed, carry from block to block within this run.
  const [evalOpen, setEvalOpen] = React.useState(false);
  const evalOpenValue = React.useMemo(() => ({ open: evalOpen, setOpen: setEvalOpen }), [evalOpen]);

  React.useEffect(() => {
    setSelectedNodeId(focusNodeOf(run));
    // Only when a different run opens; a retry keeps the reader where they are.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.id]);

  // "Jump To Failure": back to the failed block from anywhere — another block or the bare
  // canvas — opening its details and bringing it into view.
  const canvasRef = React.useRef<HTMLDivElement>(null);
  const failedNodeId = failedStepOf(run)?.nodeId ?? null;
  const retryBlocked = retryBlockedReason(run);
  // How long each block took on this run, for its card: steps still running have no duration yet.
  const durations = React.useMemo(
    () => Object.fromEntries(run.steps.filter((s) => s.duration).map((s) => [s.nodeId, s.duration as string])),
    [run.steps],
  );
  const jumpToFailure = () => {
    if (!failedNodeId) return;
    setSelectedNodeId(failedNodeId);
    canvasRef.current
      ?.querySelector(`[data-flow-sim-node="${failedNodeId}"]`)
      ?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
  };

  return (
    <>
      <div ref={canvasRef} className="relative min-h-0 min-w-0 flex-1 bg-subtle">
        <WorkflowFlowPreview
          workflow={workflow}
          simulation={simulation}
          selectedNodeId={selectedNodeId}
          onSelectNode={setSelectedNodeId}
          onClearSelection={() => setSelectedNodeId(null)}
          durations={durations}
          // Room above the Start pill for the actions floated over the canvas.
          topInset={onRunDetails || onRefresh || failedNodeId ? 72 : undefined}
        />
        {onRunDetails || onRefresh || failedNodeId ? (
          <div className="absolute right-3 top-3 flex items-center gap-2">
            {/* The whole run's facts and JSON, where no summary panel sits beside the canvas. */}
            {onRunDetails ? (
              <Button variant="secondary" size="sm" startIcon={<InfoOutlined />} onClick={onRunDetails}>
                Run Details
              </Button>
            ) : null}
            {failedNodeId ? (
              <Button variant="secondary" size="sm" startIcon={<ErrorOutlineOutlined />} onClick={jumpToFailure}>
                Jump To Failure
              </Button>
            ) : null}
            {/* The run's one way forward, beside the way to its cause — the same retry as the
                failed block's "Retry From This Step", reachable whichever block is open. When
                the run cannot be retried it stays in place, disabled, with the reason on hover. */}
            {failedNodeId && onRetry ? (
              retryBlocked ? (
                <Tooltip title={retryBlocked}>
                  <span>
                    <Button variant="secondary" size="sm" startIcon={<ReplayOutlined />} disabled>
                      Retry Failed Step
                    </Button>
                  </span>
                </Tooltip>
              ) : (
                <Button variant="secondary" size="sm" startIcon={<ReplayOutlined />} onClick={onRetry}>
                  Retry Failed Step
                </Button>
              )
            ) : null}
            {/* The same Refresh as the table's toolbar, on the canvas it updates. */}
            {onRefresh ? (
              <Button
                variant="secondary"
                size="sm"
                startIcon={<RefreshOutlined className={refreshing ? 'animate-spin' : undefined} />}
                onClick={onRefresh}
                disabled={refreshing}
              >
                Refresh
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      {/* The selected block, the same width as the summary opposite it. */}
      <div className={`flex min-h-0 ${RUN_BLOCK_PANEL} shrink-0 flex-col border-l border-border bg-surface`}>
        {selectedNodeId ? (
          <div key={selectedNodeId} className="ds-node-in ds-scroll flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
            <RunRetryContext.Provider value={{ onRetry, blocked: retryBlockedReason(run) }}>
              <EvalOpenContext.Provider value={evalOpenValue}>
                <RunBlockDetailPanel run={run} workflow={workflow} nodeId={selectedNodeId} simulation={simulation} />
              </EvalOpenContext.Provider>
            </RunRetryContext.Provider>
          </div>
        ) : (
          // The run's summary has its own panel on the left; this one is for one block at a time.
          <EmptyState
            size="md"
            icon={<AdsClickOutlined />}
            title="Select a Block"
            description="Choose a block on the canvas to see its input, output and how this run treated it."
          />
        )}
      </div>
    </>
  );
}

/**
 * An approval run drawn on its policy's flow: every step starts `skipped` (off this run's path),
 * each visited step takes its decision's state, and the trace threads Start → the steps it took →
 * End when the request was approved. A rejection or expiry paints its step red.
 */
function policyRunSimulation(policy: ApprovalPolicy, run: ApprovalRun): FlowSimulation {
  const nodeStates: Record<string, SimNodeState> = { __start__: 'passed' };
  for (const n of allNodes(policy.root)) nodeStates[n.id] = 'skipped';
  for (const s of run.steps) nodeStates[s.nodeId] = DECISION_STATE[s.decision] ?? 'passed';
  const stopped = run.steps.some((s) => nodeStates[s.nodeId] === 'failed');
  nodeStates.__end__ = run.outcome === 'approved' ? 'passed' : 'skipped';
  return {
    active: true,
    nodeStates,
    traceNodeIds: ['__start__', ...run.steps.map((s) => s.nodeId), ...(run.outcome === 'approved' ? ['__end__'] : [])],
    traceTone: stopped ? 'danger' : 'success',
    trace: 'settled',
  };
}

/** The step to open a run on: where it was rejected or expired, or where it is waiting now. */
function policyFocusNodeOf(run: ApprovalRun): string | null {
  const stopped = run.steps.find((s) => s.decision === 'rejected' || s.decision === 'auto-rejected');
  if (stopped) return stopped.nodeId;
  if (run.outcome === 'running') return run.steps.find((s) => s.decision === 'pending')?.nodeId ?? null;
  return null;
}

/** One step of an approval run, beside its canvas: who acted, what they decided, how long it took. */
function PolicyRunBlockPanel({ run, policy, nodeId }: { run: ApprovalRun; policy: ApprovalPolicy; nodeId: string }) {
  const node = allNodes(policy.root).find((n) => n.id === nodeId);
  const step = run.steps.find((s) => s.nodeId === nodeId);
  const title = step?.label ?? node?.name?.trim() ?? (node ? NODE_META[node.type].title : 'Step');

  if (!step) {
    const last = run.steps[run.steps.length - 1];
    const ended = run.outcome === 'rejected' || run.outcome === 'expired' || run.outcome === 'failed';
    return (
      <div className="space-y-2">
        <h3 className="text-body-sm-strong text-text-primary">{title}</h3>
        {/* Why it never ran: the request ended earlier, or a condition sent it another way. */}
        <p className="text-caption text-text-secondary">
          {ended && last
            ? `Not reached. The request ended at ${last.label} before getting here.`
            : 'Not executed in this run. A condition sent the request down another path.'}
        </p>
      </div>
    );
  }

  const d = DECISION[step.decision];
  return (
    <div className="space-y-3">
      <h3 className="text-body-sm-strong text-text-primary">{title}</h3>
      <article className="rounded-xl bg-subtle p-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip intent={d.tone as StatusIntent} dot={false} label={d.label} />
          {step.at && (
            <span className="ml-auto shrink-0 text-caption tabular-nums text-text-tertiary">{formatTime(step.at)}</span>
          )}
        </div>
        <p className="mt-2 text-caption text-text-secondary">
          {step.approver}
          {step.duration ? ` · took ${step.duration}` : ''}
        </p>
        {step.note && (
          <p className="mt-3 rounded-md border border-border bg-surface px-3 py-2.5 text-caption text-text-secondary">
            {step.note}
          </p>
        )}
      </article>
      {node ? (
        <p className="text-caption text-text-tertiary">
          <span className="text-text-secondary">Configured as</span> {nodeSummary(node)}
        </p>
      ) : null}
    </div>
  );
}

/**
 * An approval run on its policy's canvas, with the selected step's detail beside it — the same
 * canvas-and-panel shape as `WorkflowRunCanvas`. Renders two flex children; the parent owns the row.
 */
function PolicyRunCanvas({
  run,
  policy,
  onRefresh,
  refreshing = false,
}: {
  run: ApprovalRun;
  policy: ApprovalPolicy;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const simulation = React.useMemo(() => policyRunSimulation(policy, run), [policy, run]);
  // Open on the step that matters — where it was rejected, or where it is waiting now.
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(() => policyFocusNodeOf(run));
  React.useEffect(() => {
    setSelectedNodeId(policyFocusNodeOf(run));
    // Only when a different run opens; a refresh keeps the reader where they are.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.id]);
  const durations = React.useMemo(
    () => Object.fromEntries(run.steps.filter((s) => s.duration).map((s) => [s.nodeId, s.duration as string])),
    [run.steps],
  );

  return (
    <>
      <div className="relative min-h-0 min-w-0 flex-1 bg-subtle">
        <PolicyFlowPreview
          policy={policy}
          simulation={simulation}
          selectedNodeId={selectedNodeId}
          onSelectNode={setSelectedNodeId}
          onClearSelection={() => setSelectedNodeId(null)}
          durations={durations}
          // Room above the Start pill for the Refresh action floated over the canvas.
          topInset={onRefresh ? 72 : undefined}
        />
        {onRefresh ? (
          <div className="absolute right-3 top-3 flex items-center gap-2">
            {/* The same Refresh as the table's toolbar, on the canvas it updates. */}
            <Button
              variant="secondary"
              size="sm"
              startIcon={<RefreshOutlined className={refreshing ? 'animate-spin' : undefined} />}
              onClick={onRefresh}
              disabled={refreshing}
            >
              Refresh
            </Button>
          </div>
        ) : null}
      </div>
      <div className={`flex min-h-0 ${RUN_BLOCK_PANEL} shrink-0 flex-col border-l border-border bg-surface`}>
        {selectedNodeId ? (
          <div key={selectedNodeId} className="ds-node-in ds-scroll flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
            <PolicyRunBlockPanel run={run} policy={policy} nodeId={selectedNodeId} />
          </div>
        ) : (
          <EmptyState
            size="md"
            icon={<AdsClickOutlined />}
            title="Select a Step"
            description="Choose a step on the canvas to see who acted on it and how this request was decided."
          />
        )}
      </div>
    </>
  );
}

/**
 * The run drawer's title: "WF-3096 – Executed for Grace Lee" and how the run went, as a pill —
 * the same subject, quiet relation, object pattern as the SoD case header ("– Violated by").
 * The version stays in the run details.
 */
function RunDrawerTitle({ run, isWorkflow = true }: { run: ApprovalRun; isWorkflow?: boolean }) {
  // An approval run is requested by someone and decided; a workflow run is executed for an identity.
  const status = isWorkflow ? workflowStatus(run) : { label: OUTCOME[run.outcome].label, intent: OUTCOME[run.outcome].intent };
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
      <span className="min-w-0 truncate">
        {run.reference}
        <span className="font-normal text-text-secondary">{isWorkflow ? ' – Executed for ' : ' – Requested by '}</span>
        {runUserName(isWorkflow ? run.targetUserId : run.requesterId)}
      </span>
      <StatusChip intent={status.intent} label={status.label} />
    </span>
  );
}

/**
 * The run's facts under the title, each a short phrase — "Started Aug 12, 2026 · 8:00 AM",
 * "Ran for 8h 42m", "Triggered by Joiner event" — then the way to the rest. The phrases are split
 * by a round dot, larger and wider-spaced than the middot inside the date, so the two never read
 * as one separator. Lead words stay quiet; the values carry the ink.
 */
function RunDrawerFacts({ run, onMore }: { run: ApprovalRun; onMore: () => void }) {
  const event = run.request.split(' · ')[0];
  const facts = [
    { lead: 'Started', value: formatDateTime(run.startedAt) },
    run.outcome === 'running'
      ? { lead: 'Running', value: 'now' }
      : { lead: 'Ran for', value: run.duration ?? '—' },
    EVENT_REASON[event] ? { lead: 'Triggered by', value: `${event} event` } : { lead: 'Triggered by', value: triggerOf(run) },
  ];
  const dot = <span aria-hidden className="mx-2.5 h-1 w-1 shrink-0 rounded-full bg-icon-subtle" />;
  return (
    <span className="flex flex-wrap items-center gap-y-1 text-body-sm">
      {facts.map((f) => (
        <React.Fragment key={f.lead}>
          <span className="whitespace-nowrap">
            <span className="text-text-tertiary">{f.lead}</span> <span className="text-text-primary">{f.value}</span>
          </span>
          {dot}
        </React.Fragment>
      ))}
      <button
        type="button"
        onClick={onMore}
        className="whitespace-nowrap rounded-sm text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        View More Details
      </button>
    </span>
  );
}

/**
 * Workflow run drawer body — the shared `WorkflowRunCanvas` (canvas, selected block). The run's
 * own facts live in the drawer header (`RunDrawerTitle`, `RunDrawerFacts`); the full overview is
 * a click away in a modal.
 */
function WorkflowRunDrawerBody({
  run,
  workflow,
  onRetry,
  onRefresh,
  refreshing = false,
}: {
  run: ApprovalRun;
  workflow: AutomationWorkflow;
  onRetry?: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  return (
    <div className="flex min-h-0 flex-1">
      <WorkflowRunCanvas run={run} workflow={workflow} onRetry={onRetry} onRefresh={onRefresh} refreshing={refreshing} />
    </div>
  );
}

/** Approval-policy runs — overview plus the vertical step path (no workflow graph). */
function ApprovalRunDrawerBody({ run, onRetry }: { run: ApprovalRun; onRetry?: () => void }) {
  return (
    <div className="ds-scroll space-y-6 overflow-y-auto px-6 py-5">
      <RunOverviewContent run={run} isWorkflow={false} onRetry={onRetry} />
      <section>
        <SectionHeading icon={<HistoryOutlined sx={{ fontSize: 18 }} />} title="Approval Path" />
        <StepTimeline steps={run.steps} />
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * The tab
 * ------------------------------------------------------------------ */

/**
 * Retry, asked first: the dialog says what runs again and what does not, then resumes the same
 * run. The run stays in the dialog while it animates closed, so its copy does not flash empty.
 * Shared by the history table and the builder's Execution History mode.
 */
export function useRunRetry(runs: ApprovalRun[], onRetried: (next: ApprovalRun) => void) {
  const toast = useToast();
  const [confirmRetry, setConfirmRetry] = React.useState<ApprovalRun | null>(null);
  const [retryOpen, setRetryOpen] = React.useState(false);
  const requestRetry = (id: string) => {
    const run = runs.find((r) => r.id === id) ?? null;
    if (!run) return;
    setConfirmRetry({ ...run, steps: [...run.steps] });
    setRetryOpen(true);
  };
  const confirmRetryNow = () => {
    if (!confirmRetry) return;
    const step = failedStepOf(confirmRetry);
    const next = retryWorkflowRun(confirmRetry.id);
    setRetryOpen(false);
    if (!next) {
      toast.error('This run cannot be retried.');
      return;
    }
    onRetried(next);
    toast.success(`Retrying ${next.reference} from ${step?.label ?? 'the failed step'}.`);
  };
  const retryDialog = (
    <>
      {/* What a retry does, before it does it. */}
      {(() => {
        const step = confirmRetry ? failedStepOf(confirmRetry) : null;
        const done = confirmRetry ? confirmRetry.steps.slice(0, -1).map((s) => s.label) : [];
        const splitGrants = confirmRetry ? confirmRetry.grants.some((g) => g.result === 'granted') && confirmRetry.grants.some((g) => g.result === 'failed') : false;
        return (
          <Dialog
            open={retryOpen}
            onClose={() => setRetryOpen(false)}
            title={`Retry From ${step?.label ?? 'the Failed Step'}?`}
            confirmLabel="Retry"
            onConfirm={confirmRetryNow}
          >
            {confirmRetry ? (
              <>
                {splitGrants
                  ? 'Only the grants that failed are sent again; access already granted stays as it is. '
                  : `${step?.label ?? 'The failed step'} runs again for ${runUserName(confirmRetry.targetUserId)}. `}
                {done.length
                  ? `${done.length > 1 ? `${done.slice(0, -1).join(', ')} and ${done[done.length - 1]}` : done[0]} already finished and ${done.length === 1 ? 'is' : 'are'} not repeated. `
                  : ''}
                {`It continues as ${confirmRetry.reference}, attempt ${(confirmRetry.attempt ?? 1) + 1}, on ${runVersion(confirmRetry.id)} — the version it started on.`}
              </>
            ) : null}
          </Dialog>
        );
      })()}
    </>
  );
  return { requestRetry, retryDialog };
}

/**
 * Execution history — every run in a table, newest first, and the selected run in
 * full in a right-side drawer. The question is two-part — "which run?", then "what
 * happened in it?" — so the list answers the first at a glance (reference, what it
 * did, outcome, when, how long) and a row opens the second without leaving the page.
 *
 * Approval policies and workflows record runs in the same shape, so one history
 * surface renders both — pass whichever id you have. The vocabulary differs only
 * in the outcome and step labels, which the shared enums already carry.
 */
export function ExecutionHistoryTab({
  policyId,
  workflowId,
  allWorkflows = false,
}: {
  policyId?: string;
  workflowId?: string;
  /** Console-wide workflow history: every workflow's runs, with the workflow type
   *  and trigger source shown as columns (they identify a row rather than repeat). */
  allWorkflows?: boolean;
}) {
  // Approval and workflow runs share a record shape but not a vocabulary: a
  // workflow completes rather than being approved, and its steps are an
  // execution path, not an approval path.
  const isWorkflow = Boolean(workflowId) || allWorkflows;
  const [rev, setRev] = React.useState(0);
  // Refresh re-reads the runs; the table shows its loading skeleton for the moment it takes.
  const [refreshing, setRefreshing] = React.useState(false);
  const refresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    window.setTimeout(() => {
      setRev((n) => n + 1);
      setRefreshing(false);
    }, 600);
  };
  const runs = React.useMemo(
    () =>
      allWorkflows
        ? listAllWorkflowRuns()
        : workflowId
          ? listWorkflowRuns(workflowId)
          : policyId
            ? listRuns(policyId)
            : [],
    [policyId, workflowId, allWorkflows, rev],
  );
  // The drawer is closed until a row is clicked — no run is auto-selected.
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  // A link from elsewhere (the All Identities dashboard) can open one run: `?run=<id>`.
  React.useEffect(() => {
    const run = new URLSearchParams(window.location.search).get('run');
    if (run) setSelectedId(run);
  }, []);

  // Lightweight list controls: free-text search and a status filter whose options
  // are only the statuses actually present in this run set.
  const [query, setQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');

  // A run's workflow gives its type (Joiner / Mover / Leaver) and trigger source
  // (the workflow name) — resolved per row, since the console-wide view mixes them.
  const typeOf = (r: ApprovalRun) => getWorkflow(r.policyId)?.event?.label ?? '—';
  const sourceOf = (r: ApprovalRun) => getWorkflow(r.policyId)?.name ?? '—';

  // The status a row shows — workflow vocabulary (In Progress / Partial Failure / …)
  // for workflows, the shared outcome for approval policies.
  const statusOf = React.useCallback(
    (r: ApprovalRun): { key: string; label: string; intent: StatusIntent } =>
      isWorkflow
        ? workflowStatus(r)
        : { key: r.outcome, label: OUTCOME[r.outcome].label, intent: OUTCOME[r.outcome].intent },
    [isWorkflow],
  );

  // One chip per status that actually occurs, with how many runs carry it. No "All" chip:
  // nothing selected is all, and clearing the active chip gets back to it.
  const statusOptions = React.useMemo(() => {
    const seen = new Map<string, { label: string; count: number }>();
    for (const r of runs) {
      const s = statusOf(r);
      const hit = seen.get(s.key);
      if (hit) hit.count += 1;
      else seen.set(s.key, { label: s.label, count: 1 });
    }
    return Array.from(seen, ([value, { label, count }]) => ({ value, label, count }));
  }, [runs, statusOf]);

  const q = query.trim().toLowerCase();
  const filteredRuns = React.useMemo(
    () =>
      runs.filter((r) => {
        if (statusFilter !== 'all' && statusOf(r).key !== statusFilter) return false;
        if (!q) return true;
        return (
          r.reference.toLowerCase().includes(q) ||
          r.request.toLowerCase().includes(q) ||
          runUserName(r.targetUserId).toLowerCase().includes(q) ||
          runUserEmail(r.targetUserId).toLowerCase().includes(q)
        );
      }),
    [runs, statusFilter, q, statusOf],
  );

  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const { requestRetry: retry, retryDialog } = useRunRetry(runs, (next) => {
    setRev((n) => n + 1);
    setSelectedId(next.id);
  });

  const selected = runs.find((r) => r.id === selectedId) ?? null;
  const canRetry = isWorkflow && selected?.outcome === 'failed' && !retryBlockedReason(selected);
  const selectedWorkflow = selected && isWorkflow ? getWorkflow(selected.policyId) : null;
  // An approval run opens on its policy's flow, like a workflow run. A policy with no steps (or
  // one since removed) falls back to the plain step timeline.
  const selectedPolicy = selected && !isWorkflow ? getApprovalPolicy(selected.policyId) : null;
  const policyCanvas = selectedPolicy && selectedPolicy.root.length > 0 ? selectedPolicy : null;
  const hasCanvas = Boolean(selectedWorkflow || policyCanvas);

  // Workflow history takes identity-led columns. Inside one workflow the type and
  // trigger source are constant, so they are dropped — they belong on the
  // console-wide view (`allWorkflows`), where they identify which workflow ran.
  const workflowColumns: Column<ApprovalRun>[] = [
    // The run's own ID — the drawer is titled by it, and search finds it.
    {
      id: 'reference',
      header: 'Run ID',
      width: 104,
      sortable: true,
      value: (r) => r.reference,
      render: (r) => <span className="text-body-sm-strong tabular-nums text-text-primary">{r.reference}</span>,
    },
    {
      id: 'target',
      header: 'Target Identity',
      // A width of its own: left to the remainder, it collapsed to the avatar on the
      // console-wide view, where the extra columns take the room.
      width: 240,
      wrap: true,
      value: (r) => runUserName(r.targetUserId),
      render: (r) => <IdentityCell name={runUserName(r.targetUserId)} email={runUserEmail(r.targetUserId)} />,
    },
    {
      id: 'trigger',
      header: 'Trigger',
      width: 184,
      value: (r) => triggerOf(r),
      // One line; the full reason is a hover away.
      render: (r) => (
        <span className="block truncate text-text-primary" title={triggerOf(r)}>
          {triggerOf(r)}
        </span>
      ),
    },
    ...(allWorkflows
      ? ([
          {
            id: 'type',
            header: 'Workflow Type',
            width: 128,
            value: (r) => typeOf(r),
            render: (r) => <span className="text-text-primary">{typeOf(r)}</span>,
          },
          {
            id: 'source',
            header: 'Trigger Source',
            width: 160,
            value: (r) => sourceOf(r),
            render: (r) => <span className="truncate text-text-secondary">{sourceOf(r)}</span>,
          },
        ] as Column<ApprovalRun>[])
      : []),
    {
      id: 'version',
      header: 'Version',
      width: 76,
      value: (r) => runVersion(r.id),
      render: (r) => <span className="tabular-nums text-text-secondary">{runVersion(r.id)}</span>,
    },
    {
      id: 'started',
      header: 'Triggered At',
      width: 184,
      sortable: true,
      value: (r) => new Date(r.startedAt).getTime(),
      render: (r) => <span className="tabular-nums text-text-secondary">{formatDateTime(r.startedAt)}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      width: 168,
      sortable: true,
      value: (r) => statusOf(r).label,
      // The chip alone; where it failed is in the run, on the failed block.
      render: (r) => {
        const s = workflowStatus(r);
        return <StatusChip intent={s.intent} label={s.label} />;
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 108,
      align: 'right',
      render: (r) => {
        const step = failedStepOf(r);
        // Only where a retry can help; it asks first and says what reruns.
        const canRetryRow = Boolean(step) && !retryBlockedReason(r);
        return (
          <span className="inline-flex items-center gap-1">
            {canRetryRow ? (
              <Tooltip title="Retry From Failed Step">
                <Button
                  variant="tertiary"
                  size="sm"
                  iconOnly
                  aria-label={`Retry ${r.reference} from ${step!.label}`}
                  // Opens the run with its failed block selected (the drawer focuses it), so the
                  // reason is read before retrying from the block's own Retry.
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(r.id);
                  }}
                >
                  <ReplayOutlined sx={{ fontSize: 18 }} />
                </Button>
              </Tooltip>
            ) : null}
            <Tooltip title="View Details">
              <Button
                variant="tertiary"
                size="sm"
                iconOnly
                aria-label={`View details for ${r.reference}`}
                onClick={() => setSelectedId(r.id)}
              >
                <InfoOutlined sx={{ fontSize: 18 }} />
              </Button>
            </Tooltip>
          </span>
        );
      },
    },
  ];

  const policyColumns: Column<ApprovalRun>[] = [
    {
      id: 'reference',
      header: 'Run ID',
      width: 132,
      sortable: true,
      value: (r) => r.reference,
      render: (r) => <span className="text-body-sm-strong tabular-nums text-text-primary">{r.reference}</span>,
    },
    // The access is for someone — identity-led, as in workflow history; the requester is in the drawer.
    {
      id: 'target',
      header: 'Target Identity',
      width: 240,
      wrap: true,
      value: (r) => runUserName(r.targetUserId),
      render: (r) => <IdentityCell name={runUserName(r.targetUserId)} email={runUserEmail(r.targetUserId)} />,
    },
    {
      id: 'request',
      header: 'Request',
      value: (r) => r.request,
      render: (r) => (
        <span className="block truncate text-text-primary" title={r.request}>
          {r.request}
        </span>
      ),
    },
    {
      id: 'trigger',
      header: 'Trigger',
      width: 144,
      value: (r) => r.trigger,
      render: (r) => <span className="text-text-primary">{r.trigger}</span>,
    },
    {
      id: 'started',
      header: 'Triggered At',
      width: 184,
      sortable: true,
      value: (r) => new Date(r.startedAt).getTime(),
      render: (r) => <span className="tabular-nums text-text-secondary">{formatDateTime(r.startedAt)}</span>,
    },
    {
      id: 'duration',
      header: 'Duration',
      width: 104,
      align: 'right',
      value: (r) => r.duration ?? '—',
      render: (r) => <span className="tabular-nums text-text-secondary">{r.duration ?? '—'}</span>,
    },
    {
      id: 'outcome',
      header: 'Status',
      width: 168,
      wrap: true,
      sortable: true,
      value: (r) => OUTCOME[r.outcome].label,
      render: (r) => {
        const o = OUTCOME[r.outcome];
        return (
          <span className="flex items-center gap-1.5">
            <StatusChip intent={o.intent} label={o.label} />
            {r.slaBreached && <StatusChip intent="warning" dot={false} label="SLA" />}
          </span>
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 80,
      align: 'right',
      render: (r) => (
        <Tooltip title="View Details">
          <Button
            variant="tertiary"
            size="sm"
            iconOnly
            aria-label={`View details for ${r.reference}`}
            onClick={() => setSelectedId(r.id)}
          >
            <InfoOutlined sx={{ fontSize: 18 }} />
          </Button>
        </Tooltip>
      ),
    },
  ];

  const columns = isWorkflow ? workflowColumns : policyColumns;

  if (runs.length === 0) {
    return (
      <Card className="h-full">
        <div className="flex h-full flex-col items-center justify-center gap-1 py-16 text-center">
          <span className="mb-1 grid h-11 w-11 place-items-center rounded-full bg-subtle text-icon">
            <HistoryOutlined sx={{ fontSize: 22 }} />
          </span>
          <div className="text-h5 text-text-primary">
            This {isWorkflow ? 'workflow' : 'policy'} has never run
          </div>
          <p className="max-w-sm text-body-sm text-text-secondary">
            {isWorkflow
              ? 'Execution history appears once an identity triggers this workflow. A draft workflow runs for no one, so activate it to start collecting runs.'
              : 'Execution history appears once a request is decided under this policy. A draft policy routes nothing, so activate it to start collecting runs.'}
          </p>
        </div>
      </Card>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Search + status filter — find a run before scanning for it. */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="w-full max-w-xs">
          <Input
            size="sm"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isWorkflow ? 'Search by identity or run ID e.g. WF-3097' : 'Search by identity or run ID e.g. RUN-1042'}
            aria-label="Search Runs"
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        {/* Statuses are few and worth seeing at a glance, so they are chips rather than a
            dropdown that hides them behind a click. */}
        <QuickFilter
          size="sm"
          options={statusOptions}
          value={statusFilter === 'all' ? null : statusFilter}
          onChange={(v) => setStatusFilter(v ?? 'all')}
          ariaLabel="Filter by status"
        />
        <Tooltip title={refreshing ? 'Refreshing…' : 'Refresh'}>
          <span className="ml-auto">
            <Button variant="secondary" size="sm" iconOnly aria-label="Refresh Runs" onClick={refresh} disabled={refreshing}>
              <RefreshOutlined sx={{ fontSize: 18 }} className={refreshing ? 'animate-spin' : undefined} />
            </Button>
          </span>
        </Tooltip>
      </div>

      {/* The runs. A click opens the row in the drawer, newest first. */}
      <DataTable
        fillHeight
        loading={refreshing}
        columns={columns}
        rows={filteredRuns}
        defaultRowsPerPage={25}
        onRowClick={(run) => setSelectedId(run.id)}
        emptyTitle="No Matching Runs"
        emptyMessage="No runs match your search and filter. Try a different term or clear the status filter."
      />

      <Drawer
        open={selected !== null}
        onClose={() => setSelectedId(null)}
        title={selected && hasCanvas ? <RunDrawerTitle run={selected} isWorkflow={isWorkflow} /> : (selected?.reference ?? 'Run')}
        subtitle={
          selected && hasCanvas ? (
            <RunDrawerFacts run={selected} onMore={() => setDetailsOpen(true)} />
          ) : (
            selected?.request
          )
        }
        icon={<PersonOutlined />}
        // The canvas, and the 400px block panel beside it.
        width={hasCanvas ? 1080 : 880}
        disablePadding={hasCanvas}
        footer={
          canRetry && selected && !selectedWorkflow ? (
            <Button variant="secondary" startIcon={<ReplayOutlined />} onClick={() => retry(selected.id)}>
              Retry Run
            </Button>
          ) : undefined
        }
      >
        {selected && selectedWorkflow ? (
          <WorkflowRunDrawerBody
            run={selected}
            workflow={selectedWorkflow}
            onRetry={canRetry ? () => retry(selected.id) : undefined}
            onRefresh={refresh}
            refreshing={refreshing}
          />
        ) : selected && policyCanvas ? (
          <div className="flex h-full min-h-0">
            <PolicyRunCanvas run={selected} policy={policyCanvas} onRefresh={refresh} refreshing={refreshing} />
          </div>
        ) : selected ? (
          <ApprovalRunDrawerBody run={selected} onRetry={canRetry ? () => retry(selected.id) : undefined} />
        ) : null}
      </Drawer>

      {/* The full run overview — every fact and the JSON — from the rail's "View More Details". */}
      <Modal
        open={detailsOpen && selected !== null}
        onClose={() => setDetailsOpen(false)}
        title="Run Details"
        subtitle={selected ? `${selected.reference} · ${selected.request}` : undefined}
        icon={<InfoOutlined />}
        width={560}
      >
        {selected ? (
          <div className="space-y-5">
            <RunOverviewContent run={selected} isWorkflow={isWorkflow} />
            {/* The canvas shows the path spatially; the list keeps who decided what, in order. */}
            {policyCanvas ? (
              <section>
                <SectionHeading icon={<HistoryOutlined sx={{ fontSize: 18 }} />} title="Approval Path" />
                <StepTimeline steps={selected.steps} />
              </section>
            ) : null}
          </div>
        ) : null}
      </Modal>


      {retryDialog}
    </div>
  );
}
