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
import Person from '@mui/icons-material/Person';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Button, Card, DataTable, Drawer, IdentityCell, InfoRow, InfoRowGroup, Input, Select, StatusChip, Tabs, useToast, type Column, type StatusIntent } from '@ds/components';
import { infoIcon } from '@/components/product/directory';
import { TimelineItem, type TimelineTone } from '@/components/product/TimelineRail';
import {
  listRuns,
  runUserEmail,
  runUserName,
  type ApprovalRun,
  type RunGrant,
  type RunOutcome,
  type RunStep,
  type StepDecision,
} from '@/data/approval-runs';
import { listAllWorkflowRuns, listWorkflowRuns, retryWorkflowRun } from '@/data/workflow-runs';
import { getWorkflow } from '@/data/workflows';

/* ------------------------------------------------------------------ *
 * Formatting — fixed UTC parts, never the wall clock, so the same run
 * always reads the same way on every load.
 * ------------------------------------------------------------------ */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parts(iso: string) {
  const d = new Date(iso);
  return {
    day: d.getUTCDate(),
    month: MONTHS[d.getUTCMonth()],
    year: d.getUTCFullYear(),
    hh: String(d.getUTCHours()).padStart(2, '0'),
    mm: String(d.getUTCMinutes()).padStart(2, '0'),
  };
}
/** "8 Aug 2026" */
function formatDate(iso: string): string {
  const p = parts(iso);
  return `${p.day} ${p.month} ${p.year}`;
}
/** "02:11" — 24-hour, UTC, so it never drifts by viewer timezone. */
function formatTime(iso: string): string {
  const p = parts(iso);
  return `${p.hh}:${p.mm}`;
}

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
};

const GRANT_INTENT: Record<RunGrant['result'], { label: string; intent: 'success' | 'danger' | 'neutral' | 'info' }> = {
  granted: { label: 'Granted', intent: 'success' },
  revoked: { label: 'Revoked', intent: 'neutral' },
  failed: { label: 'Failed', intent: 'danger' },
  pending: { label: 'Pending', intent: 'info' },
};

/**
 * The run's status as an operator reads it in the list: In Progress while running,
 * Completed when everything provisioned, Failed when nothing did, and Partial
 * Failure when a run finished with some grants through and some not. `retry` is set
 * only when the underlying record can actually be re-run (`outcome === 'failed'`).
 */
type WorkflowStatus = { key: string; label: string; intent: StatusIntent; retry: boolean };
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

/**
 * What the run provisioned, as a compact list that sits inside the Details
 * container — the entitlement, where it lives, and how it landed. No avatar: the
 * container already names who the access was for ("Access for"), so the row spends
 * its width on the grant, not on repeating the identity.
 */
function GrantsList({ grants }: { grants: RunGrant[] }) {
  if (grants.length === 0) {
    return <p className="text-caption text-text-secondary">Nothing was provisioned in this run.</p>;
  }
  return (
    <ul className="space-y-2.5">
      {grants.map((g, i) => (
        <li key={`${g.userId}-${g.target}-${i}`} className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-body-sm-medium text-text-primary">{g.target}</div>
            <div className="truncate text-caption text-text-tertiary">
              {g.targetKind} · {g.application}
            </div>
          </div>
          <StatusChip intent={GRANT_INTENT[g.result].intent} label={GRANT_INTENT[g.result].label} />
        </li>
      ))}
    </ul>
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

/**
 * The selected run in full, stacked for the side drawer. The Details tab splits into
 * a Status section — the current status, and where a failed run's Retry is
 * highlighted — and a Basic details section, then what the run provisioned.
 */
function RunDetailBody({
  run,
  isWorkflow,
  tab,
  onRetry,
}: {
  run: ApprovalRun;
  isWorkflow: boolean;
  tab: 'details' | 'path';
  /** Present only when this run can be re-run — renders the highlighted Retry. */
  onRetry?: () => void;
}) {
  const o = OUTCOME[run.outcome];
  // Match the list's status word (In Progress, Partial Failure …) for workflows.
  const status = isWorkflow ? workflowStatus(run) : { label: o.label, intent: o.intent };

  if (tab === 'path') return <StepTimeline steps={run.steps} />;

  return (
    <div className="space-y-5">
      {/* Status — the outcome, with Retry given a home of its own for failed runs. */}
      <section>
        <SectionHeading icon={<TaskAltOutlined sx={{ fontSize: 18 }} />} title="Status details" />
        {/* Grey, no outline — the status reads as a banner, with Retry sitting beside
            the chip it acts on for a failed run. */}
        <div className="flex items-center justify-between gap-3 rounded-lg bg-subtle px-4 py-3">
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
      </section>

      {/* Basic details — who and what the run was for. */}
      <section>
        <SectionHeading icon={<InfoOutlined sx={{ fontSize: 18 }} />} title="Basic details" />
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          <InfoRowGroup>
            <InfoRow className="px-4" icon={infoIcon.trigger} label="Triggered by" value={run.trigger} />
            <InfoRow className="px-4" icon={infoIcon.person} label="Requested by" value={runUserName(run.requesterId)} />
            <InfoRow className="px-4" icon={infoIcon.person} label="Access for" value={runUserName(run.targetUserId)} />
            <InfoRow className="px-4" icon={infoIcon.started} label="Started" value={`${formatDate(run.startedAt)} ${formatTime(run.startedAt)}`} />
            <InfoRow className="px-4" icon={infoIcon.completed} label="Completed" value={run.completedAt ? `${formatDate(run.completedAt)} ${formatTime(run.completedAt)}` : 'Still running'} />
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
        <div className="overflow-hidden rounded-lg border border-border bg-surface px-4 py-3">
          <GrantsList grants={run.grants} />
        </div>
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
  // Which facet of the run the drawer shows. Opening a run starts on Details.
  const [drawerTab, setDrawerTab] = React.useState<'details' | 'path'>('details');
  React.useEffect(() => {
    if (selectedId) setDrawerTab('details');
  }, [selectedId]);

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

  const statusOptions = React.useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of runs) {
      const s = statusOf(r);
      if (!seen.has(s.key)) seen.set(s.key, s.label);
    }
    return [
      { value: 'all', label: 'All statuses' },
      ...Array.from(seen, ([value, label]) => ({ value, label })),
    ];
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
      width: 150,
      sortable: true,
      value: (r) => new Date(r.startedAt).getTime(),
      render: (r) => (
        <span className="tabular-nums text-text-secondary">
          {formatDate(r.startedAt)} · {formatTime(r.startedAt)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 108,
      align: 'right',
      render: (r) => (
        <Button variant="tertiary" size="xs" onClick={() => setSelectedId(r.id)}>
          View Details
        </Button>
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
      width: 176,
      sortable: true,
      value: (r) => new Date(r.startedAt).getTime(),
      render: (r) => (
        <span className="tabular-nums text-text-secondary">
          {formatDate(r.startedAt)} · {formatTime(r.startedAt)}
        </span>
      ),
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
            placeholder={isWorkflow ? 'Search by identity or run' : 'Search runs or requests'}
            aria-label="Search runs"
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        <div className="w-40">
          <Select
            size="sm"
            value={statusFilter}
            onChange={setStatusFilter}
            options={statusOptions}
            ariaLabel="Filter by status"
          />
        </div>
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
        icon={<Person />}
        width={560}
        toolbar={
          <Tabs
            aria-label="Run detail sections"
            value={drawerTab}
            onChange={(v) => setDrawerTab(v as 'details' | 'path')}
            items={[
              { value: 'details', label: 'Details' },
              { value: 'path', label: isWorkflow ? 'Execution path' : 'Approval path' },
            ]}
          />
        }
      >
        {selected && (
          <RunDetailBody
            run={selected}
            isWorkflow={isWorkflow}
            tab={drawerTab}
            onRetry={canRetry ? () => retry(selected.id) : undefined}
          />
        )}
      </Drawer>
    </div>
  );
}
