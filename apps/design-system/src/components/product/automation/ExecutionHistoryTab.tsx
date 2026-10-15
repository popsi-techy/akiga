'use client';

import * as React from 'react';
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
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { AppIcon, Button, Card, IconTile, DataTable, Drawer, IdentityCell, InfoBanner, InfoRow, InfoRowGroup, Input, QuickFilter, StatusChip, Tooltip, useToast, type Column, type FlowSimulation, type SimNodeState, type StatusIntent } from '@ds/components';
import { EntitlementTip, infoIcon } from '@/components/product/directory';
import { resolveEntitlements } from '@/data/directory';
import { TimelineItem, type TimelineTone } from '@ds/components';
import { WorkflowFlowPreview, WORKFLOW_EVENT_NODE_ID } from '@/components/product/automation/WorkflowFlowPreview';
import { allBlocks, BLOCK_META, findBlock } from '@/lib/workflow-tree';
import { WORKFLOW_EVENT_META } from '@/data/workflows';
import type { AutomationWorkflow, DelayConfig } from '@/data/automation-types';
import {
  GRANT_KIND_LABEL,
  grantDuration,
  listRuns,
  runUserEmail,
  runUserName,
  type ApprovalRun,
  type RunGrant,
  type RunOutcome,
  type RunStep,
  type StepDecision,
} from '@/data/approval-runs';
import { listAllWorkflowRuns, listWorkflowRuns, retryRunGrant, retryWorkflowRun } from '@/data/workflow-runs';
import { getWorkflow } from '@/data/workflows';
import { formatDateTime, formatTime } from '@/lib/datetime';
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
  'no-match': { label: 'No match', tone: 'neutral', Icon: SkipNextOutlined },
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
function runVersion(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return `v${(h % 3) + 1}`;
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

function workflowStatus(run: ApprovalRun): WorkflowStatus {
  if (run.outcome === 'running') return { key: 'in-progress', label: 'In Progress', intent: 'info', retry: false };
  if (run.outcome === 'completed') {
    return run.grants.some((g) => g.result === 'failed')
      ? { key: 'partial', label: 'Partial Failure', intent: 'warning', retry: false }
      : { key: 'completed', label: 'Completed', intent: 'success', retry: false };
  }
  if (run.outcome === 'failed') {
    return run.grants.some((g) => g.result === 'granted')
      ? { key: 'partial', label: 'Partial Failure', intent: 'warning', retry: true }
      : { key: 'failed', label: 'Failed', intent: 'danger', retry: true };
  }
  // Approval outcomes never reach the workflow list, but keep the mapping total.
  const o = OUTCOME[run.outcome];
  return { key: run.outcome, label: o.label, intent: o.intent, retry: false };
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

/** When a grant landed and how long it took — one line, date and time joined by a middot. */
function grantWhen(grant: RunGrant): string {
  const took = grantDuration(grant);
  return `${grant.at ? formatDateTime(grant.at) : 'Not provisioned yet'}${took ? ` · ${took}` : ''}`;
}

/** The resource's type as a chip beside its name — never a line under it. */
function KindChip({ kind }: { kind: RunGrant['targetKind'] }) {
  return <StatusChip intent="neutral" dot={false} label={GRANT_KIND_LABEL[kind]} />;
}

/**
 * One provisioned resource, in the DS Card shell: a grey well whose header line carries
 * when it landed and how long it took, with the outcome on the right; the resource itself
 * in a white outlined panel — app mark, name, type chip, and the application under the
 * name when it is not the resource itself. A technical or business role lands as its
 * entitlements, so they follow inside the same panel, each with its own time and outcome,
 * like the steps of a job in a CI run.
 */
function GrantCard({ grant, runId, index }: { grant: RunGrant; runId: string; index: number }) {
  const entitlement = React.useMemo(
    () => (grant.entitlementId ? resolveEntitlements([grant.entitlementId])[0] : undefined),
    [grant.entitlementId],
  );
  // Retrying re-renders from the run record; `retrying` is which row is mid-attempt.
  const [, bump] = React.useReducer((n: number) => n + 1, 0);
  const [retrying, setRetrying] = React.useState<number | 'self' | null>(null);
  const toast = useToast();
  const retry = (child?: number) => {
    const name = child === undefined ? grant.target : grant.entitlements?.[child]?.target ?? grant.target;
    setRetrying(child ?? 'self');
    window.setTimeout(() => {
      retryRunGrant(runId, index, child);
      setRetrying(null);
      bump();
      toast.success(`${name} assigned.`);
    }, 1200);
  };
  const result = retrying === 'self' ? RETRYING : GRANT_RESULT[grant.result];
  const children = grant.entitlements ?? [];
  const isRole =
    grant.targetKind === 'Technical Role' ||
    grant.targetKind === 'Business Role' ||
    grant.targetKind === 'Birthright Policy';
  const failedChildren = children.filter((c) => c.result === 'failed').length;
  return (
    <article className="flex flex-col gap-2 rounded-xl bg-subtle p-2">
      <div className="flex items-center justify-between gap-3 px-1 py-0.5">
        <span className="min-w-0 truncate text-caption tabular-nums text-text-tertiary">{grantWhen(grant)}</span>
        <StatusChip intent={result.intent} dot={false} label={result.label} />
      </div>

      <div className="overflow-hidden rounded-lg border border-border-subtle bg-surface">
        <div className="flex items-center gap-3 px-3 py-3">
          {/* A role is not one application's — it bundles entitlements that may span
              several — so it leads with the role mark, not an app logo. */}
          {isRole ? (
            <IconTile icon={grantIcon(grant.targetKind)} size="md" />
          ) : (
            <AppIcon app={grant.application} size={32} variant="outlined" />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              <span className="min-w-0 truncate text-body-sm-strong text-text-primary" title={grant.target}>
                {grant.target}
              </span>
              {entitlement && <EntitlementTip entitlement={entitlement} />}
              {/* Type sits right after the name, as on the entitlement rows below. */}
              <KindChip kind={grant.targetKind} />
            </div>
            {/* A role spans applications, so it carries no app line. */}
            {!isRole && grant.application && grant.application !== grant.target ? (
              <p className="truncate text-caption text-text-secondary">{grant.application}</p>
            ) : null}
            {grant.result === 'failed' && grant.detail && !children.length && retrying !== 'self' ? (
              <p className="mt-0.5 text-caption text-[var(--ds-color-status-danger-fg)]">{grant.detail}</p>
            ) : null}
          </div>
        </div>
        {grant.result === 'failed' && !children.length ? (
          <div className="flex justify-end border-t border-border-subtle px-3 py-2">
            <RetryButton name={grant.target} busy={retrying === 'self'} onRetry={() => retry()} />
          </div>
        ) : null}

        {children.length ? (
          <div className="border-t border-border-subtle">
            {/* The heading counts what the role carried, and how many of them failed. */}
            <p className="px-3 pt-2.5 text-caption-strong text-text-secondary">
              Entitlements ({children.length})
              {failedChildren ? (
                <span className="text-[var(--ds-color-status-danger-fg)]"> · {failedChildren} failed</span>
              ) : null}
            </p>
            <ul className="mt-1 divide-y divide-border-subtle" aria-label={`Entitlements in ${grant.target}`}>
              {children.map((child, ci) => (
                <RoleEntitlementRow
                  key={`${child.target}-${ci}`}
                  grant={child}
                  retrying={retrying === ci}
                  onRetry={() => retry(ci)}
                />
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </article>
  );
}

/**
 * One entitlement provisioned as part of a role — its name and type chip, then when it
 * landed (date and time) and how long it took, with its own outcome on the right.
 */
function RoleEntitlementRow({
  grant,
  retrying,
  onRetry,
}: {
  grant: RunGrant;
  retrying: boolean;
  onRetry: () => void;
}) {
  const entitlement = React.useMemo(
    () => (grant.entitlementId ? resolveEntitlements([grant.entitlementId])[0] : undefined),
    [grant.entitlementId],
  );
  const result = retrying ? RETRYING : GRANT_RESULT[grant.result];
  return (
    <li className="flex items-start gap-3 px-3 py-2.5">
      <AppIcon app={grant.application} size={24} variant="outlined" />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 truncate text-body-sm-medium text-text-primary" title={grant.target}>
            {grant.target}
          </span>
          {entitlement && <EntitlementTip entitlement={entitlement} />}
          <KindChip kind={grant.targetKind} />
        </div>
        <p className="truncate text-caption tabular-nums text-text-tertiary">{grantWhen(grant)}</p>
        {grant.result === 'failed' && grant.detail && !retrying ? (
          <p className="mt-0.5 text-caption text-[var(--ds-color-status-danger-fg)]">{grant.detail}</p>
        ) : null}
        {grant.result === 'failed' ? (
          <div className="mt-1.5">
            <RetryButton name={grant.target} busy={retrying} onRetry={onRetry} />
          </div>
        ) : null}
      </div>
      <StatusChip intent={result.intent} dot={false} label={result.label} />
    </li>
  );
}

const RETRYING = { label: 'Retrying', intent: 'info' as StatusIntent };

/** Retry one failed grant — the same tertiary Replay control as a failed run. */
function RetryButton({ name, busy, onRetry }: { name: string; busy: boolean; onRetry: () => void }) {
  return (
    <Button
      variant="tertiary"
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

/** Run-level summary — status, basic details, and what was provisioned. */
function RunOverviewContent({
  run,
  isWorkflow,
  onRetry,
}: {
  run: ApprovalRun;
  isWorkflow: boolean;
  onRetry?: () => void;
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
        <SectionHeading icon={<TaskAltOutlined sx={{ fontSize: 18 }} />} title="Status details" />
        <div className="space-y-3 rounded-lg bg-subtle px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-body-sm text-text-secondary">Current status</span>
            <div className="flex items-center gap-2">
              <StatusChip intent={status.intent} label={status.label} />
              {onRetry && (
                <Button variant="tertiary" size="sm" startIcon={<ReplayOutlined />} onClick={onRetry}>
                  Retry
                </Button>
              )}
            </div>
          </div>
          {failureDetail ? (
            <InfoBanner tone={failureTone} title={failureTitle} description={failureDetail} />
          ) : null}
        </div>
      </section>

      {/* Basic details — who and what the run was for. */}
      <section>
        <SectionHeading icon={<InfoOutlined sx={{ fontSize: 18 }} />} title="Basic details" />
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          <InfoRowGroup>
            <InfoRow className="px-4" icon={infoIcon.trigger} label="Triggered by" value={run.trigger} />
            <InfoRow className="px-4" icon={infoIcon.person} label="Requested by" value={runUserName(run.requesterId)} />
            <InfoRow className="px-4" icon={infoIcon.person} label="Access for" value={runUserName(run.targetUserId)} />
            <InfoRow className="px-4" icon={infoIcon.started} label="Started" value={formatDateTime(run.startedAt)} />
            <InfoRow className="px-4" icon={infoIcon.completed} label="Completed" value={run.completedAt ? formatDateTime(run.completedAt) : 'Still running'} />
            <InfoRow className="px-4" icon={infoIcon.duration} label="Duration" value={run.duration ?? '—'} />
            <InfoRow className="px-4" icon={infoIcon.steps} label="Steps" value={String(run.steps.length)} />
          </InfoRowGroup>
        </div>
      </section>

      {/* What the run provisioned. */}
      <section>
        <SectionHeading
          icon={<CheckCircleOutlined sx={{ fontSize: 18 }} />}
          title={`Access provisioned (${run.grants.length})`}
        />
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          <GrantsList grants={run.grants} />
        </div>
      </section>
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
 * Delay block on a run. Every fact is a row in one list — status, when it
 * started, the outcome, how long it waited, and when it fired — the same
 * label/value list the rest of the drawer uses.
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
      : {
          label: DECISION[step.decision].label,
          intent: DECISION[step.decision].tone,
          outcome: step.note ?? 'Delay did not complete',
        };

  return (
    <div className="space-y-3">
      <h3 className="text-body-sm-strong text-text-primary">{title}</h3>
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <InfoRowGroup>
          <InfoRow
            className="px-4"
            icon={infoIcon.status}
            label="Status"
            valueWrap
            value={<StatusChip intent={status.intent} label={status.label} />}
          />
          <InfoRow
            className="px-4"
            icon={infoIcon.started}
            label="Started"
            value={firedAt ? formatDateTime(firedAt) : '—'}
          />
          <InfoRow className="px-4" icon={infoIcon.outcome} label="Outcome" value={status.outcome} />
          <InfoRow
            className="px-4"
            icon={infoIcon.started}
            label="Waited from"
            value={waitedFrom ? formatDateTime(waitedFrom) : '—'}
          />
          <InfoRow
            className="px-4"
            icon={infoIcon.duration}
            label="Time duration"
            value={iso8601Duration(days, hours, minutes)}
          />
          <InfoRow
            className="px-4"
            icon={infoIcon.completed}
            label="Fired at"
            value={done && firedAt ? formatDateTime(firedAt) : '—'}
          />
        </InfoRowGroup>
      </div>
    </div>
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
      <div className="space-y-3">
        <h3 className="text-body-sm-strong text-text-primary">Lifecycle event</h3>
        {ev ? (
          <div className="overflow-hidden rounded-lg border border-border bg-surface">
            <InfoRowGroup>
              <InfoRow className="px-4" icon={infoIcon.trigger} label="Event" value={ev.label} />
              <InfoRow
                className="px-4"
                icon={infoIcon.trigger}
                label="Type"
                value={WORKFLOW_EVENT_META[ev.type].label}
              />
              <InfoRow className="px-4" icon={infoIcon.trigger} label="Triggered by" value={run.trigger} />
            </InfoRowGroup>
          </div>
        ) : (
          <p className="text-caption text-text-secondary">This workflow has no lifecycle event configured.</p>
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
        <p className="text-caption text-text-secondary">Not executed in this run — another branch was taken.</p>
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

  if (node?.type === 'delay') {
    return <DelayRunDetail title={title} config={node.config as DelayConfig | undefined} step={step} />;
  }

  // Assign Entities is the step that hands things out, so its detail is the things:
  // one card per grant rather than one card for the step.
  if (node?.type === 'assignEntities' && run.grants.length > 0) {
    return (
      <div className="space-y-3">
        {/* The heading carries how many were assigned — the cards below carry the rest. */}
        <h3 className="text-body-sm-strong text-text-primary">
          {title} ({run.grants.length})
        </h3>
        <ul className="space-y-2">
          {run.grants.map((g, i) => (
            <li key={`${g.target}-${g.application}-${i}`}>
              <GrantCard grant={g} runId={run.id} index={i} />
            </li>
          ))}
        </ul>
      </div>
    );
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
 * Workflow run drawer — canvas with this run overlaid on the left; collapsible
 * overview and per-block detail on the right.
 */
function WorkflowRunDrawerBody({
  run,
  workflow,
  onRetry,
}: {
  run: ApprovalRun;
  workflow: AutomationWorkflow;
  onRetry?: () => void;
}) {
  const simulation = React.useMemo(() => runSimulation(workflow, run), [workflow, run]);
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(null);
  const [overviewExpanded, setOverviewExpanded] = React.useState(true);

  React.useEffect(() => {
    setSelectedNodeId(null);
    setOverviewExpanded(true);
  }, [run.id]);

  React.useEffect(() => {
    if (selectedNodeId) setOverviewExpanded(false);
  }, [selectedNodeId]);

  return (
    <div className="flex min-h-0 flex-1">
      <div className="relative min-h-0 min-w-0 flex-1 bg-subtle">
        <WorkflowFlowPreview
          workflow={workflow}
          simulation={simulation}
          selectedNodeId={selectedNodeId}
          onSelectNode={setSelectedNodeId}
          onClearSelection={() => {
            setSelectedNodeId(null);
            setOverviewExpanded(true);
          }}
        />
        {!selectedNodeId ? (
          <div
            className="pointer-events-none absolute left-4 top-4 z-raised max-w-sm rounded-lg border border-border bg-surface px-4 py-2.5 shadow-md"
            role="status"
          >
            <p className="text-caption text-text-secondary">
              Select a block on the canvas to see how this run treated it.
            </p>
          </div>
        ) : null}
      </div>
      {/* Wide enough for a resource, its type chip and its outcome on one line. */}
      <div className="flex min-h-0 w-[460px] shrink-0 flex-col border-l border-border bg-surface">
        <div
          className={[
            'flex min-h-0 flex-col border-b border-border',
            selectedNodeId ? 'shrink-0' : 'min-h-0 flex-1',
          ].join(' ')}
        >
          <button
            type="button"
            aria-expanded={overviewExpanded}
            onClick={() => setOverviewExpanded((v) => !v)}
            className="flex w-full shrink-0 items-center gap-2 px-4 py-3 text-left hover:bg-surface-hover"
          >
            <ExpandMore
              sx={{ fontSize: 20 }}
              className={`shrink-0 text-icon transition-transform ${overviewExpanded ? '' : '-rotate-90'}`}
            />
            <span className="text-body-sm-strong text-text-primary">Run overview</span>
          </button>
          {overviewExpanded ? (
            <div
              className={[
                'ds-scroll overflow-y-auto border-t border-border px-4 py-4',
                selectedNodeId ? 'max-h-[min(36vh,320px)]' : 'min-h-0 flex-1',
              ].join(' ')}
            >
              <RunOverviewContent run={run} isWorkflow onRetry={onRetry} />
            </div>
          ) : null}
        </div>
        {selectedNodeId ? (
          <div key={selectedNodeId} className="ds-node-in ds-scroll min-h-0 flex-1 overflow-y-auto border-t border-border p-4">
            <RunBlockDetailPanel run={run} workflow={workflow} nodeId={selectedNodeId} simulation={simulation} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Approval-policy runs — overview plus the vertical step path (no workflow graph). */
function ApprovalRunDrawerBody({ run, onRetry }: { run: ApprovalRun; onRetry?: () => void }) {
  return (
    <div className="ds-scroll space-y-6 overflow-y-auto px-6 py-5">
      <RunOverviewContent run={run} isWorkflow={false} onRetry={onRetry} />
      <section>
        <SectionHeading icon={<HistoryOutlined sx={{ fontSize: 18 }} />} title="Approval path" />
        <StepTimeline steps={run.steps} />
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * The tab
 * ------------------------------------------------------------------ */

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
  const toast = useToast();
  const [rev, setRev] = React.useState(0);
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

  // Re-run a failed execution by id. Shared by the row action and the drawer footer.
  const retry = (id: string) => {
    const next = retryWorkflowRun(id);
    if (!next) {
      toast.error('This run cannot be retried.');
      return;
    }
    setRev((n) => n + 1);
    setSelectedId(next.id);
    toast.success(`${next.reference} is running again.`);
  };

  const selected = runs.find((r) => r.id === selectedId) ?? null;
  const canRetry = isWorkflow && selected?.outcome === 'failed';
  const selectedWorkflow = selected && isWorkflow ? getWorkflow(selected.policyId) : null;

  // Workflow history takes identity-led columns. Inside one workflow the type and
  // trigger source are constant, so they are dropped — they belong on the
  // console-wide view (`allWorkflows`), where they identify which workflow ran.
  const workflowColumns: Column<ApprovalRun>[] = [
    {
      id: 'target',
      header: 'Target Identity',
      wrap: true,
      value: (r) => runUserName(r.targetUserId),
      render: (r) => <IdentityCell name={runUserName(r.targetUserId)} email={runUserEmail(r.targetUserId)} />,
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
      width: 96,
      value: (r) => runVersion(r.id),
      render: (r) => <span className="tabular-nums text-text-secondary">{runVersion(r.id)}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      width: 184,
      wrap: true,
      sortable: true,
      value: (r) => statusOf(r).label,
      render: (r) => {
        const s = workflowStatus(r);
        return (
          <span className="flex items-center gap-2">
            <StatusChip intent={s.intent} label={s.label} />
            {s.retry && (
              <Button variant="tertiary" size="xs" startIcon={<ReplayOutlined />} onClick={() => retry(r.id)}>
                Retry
              </Button>
            )}
          </span>
        );
      },
    },
    {
      id: 'started',
      header: 'Triggered At',
      width: 190,
      sortable: true,
      value: (r) => new Date(r.startedAt).getTime(),
      render: (r) => <span className="tabular-nums text-text-secondary">{formatDateTime(r.startedAt)}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 90,
      align: 'right',
      render: (r) => (
        <Tooltip title="View details">
          <Button
            variant="tertiary"
            size="sm"
            iconOnly
            aria-label={`View details for ${r.reference}`}
            onClick={() => setSelectedId(r.id)}
          >
            <VisibilityOutlined sx={{ fontSize: 18 }} />
          </Button>
        </Tooltip>
      ),
    },
  ];

  const policyColumns: Column<ApprovalRun>[] = [
    {
      id: 'reference',
      header: 'Run',
      width: 132,
      sortable: true,
      value: (r) => r.reference,
      render: (r) => <span className="text-body-sm-strong tabular-nums text-text-primary">{r.reference}</span>,
    },
    { id: 'request', header: 'Request', value: (r) => r.request },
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
      id: 'started',
      header: 'Started',
      width: 190,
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
            placeholder={isWorkflow ? 'Search by identity or run e.g. Priya Sharma' : 'Search runs or requests e.g. AR-001'}
            aria-label="Search runs"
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
      </div>

      {/* The runs. A click opens the row in the drawer, newest first. */}
      <DataTable
        fillHeight
        columns={columns}
        rows={filteredRuns}
        defaultRowsPerPage={25}
        onRowClick={(run) => setSelectedId(run.id)}
        emptyTitle="No matching runs"
        emptyMessage="No runs match your search and filter. Try a different term or clear the status filter."
      />

      <Drawer
        open={selected !== null}
        onClose={() => setSelectedId(null)}
        title={selected?.reference ?? 'Run'}
        subtitle={selected?.request}
        icon={<PersonOutlined />}
        width={selectedWorkflow ? 1160 : 880}
        disablePadding={Boolean(selectedWorkflow)}
        footer={
          canRetry && selected ? (
            <Button variant="secondary" startIcon={<ReplayOutlined />} onClick={() => retry(selected.id)}>
              Retry run
            </Button>
          ) : undefined
        }
      >
        {selected && selectedWorkflow ? (
          <WorkflowRunDrawerBody
            run={selected}
            workflow={selectedWorkflow}
            onRetry={canRetry ? () => retry(selected.id) : undefined}
          />
        ) : selected ? (
          <ApprovalRunDrawerBody run={selected} onRetry={canRetry ? () => retry(selected.id) : undefined} />
        ) : null}
      </Drawer>
    </div>
  );
}
