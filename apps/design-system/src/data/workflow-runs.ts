/**
 * Workflow execution history — in-memory seed.
 *
 * A workflow run records the same facts as an approval run (when it started,
 * what it touched, step-by-step outcomes, what was provisioned), so it reuses
 * `ApprovalRun` rather than cloning the shape. The differences are vocabulary,
 * already carried by the shared enums: the outcome is `completed` rather than
 * `approved`, the trigger is a `Lifecycle event`, and steps `match` and `assign`
 * instead of approving.
 *
 * `retryWorkflowRun` appends a new running record so the failed one stays
 * evidence. Session-only — a reload restores the seed.
 *
 * The `approver` field names whichever actor performed the step — for a workflow
 * that is usually the system, and occasionally an approval policy the workflow
 * delegated to.
 *
 * Timestamps are fixed and relative to `RUNS_AS_OF`, so a run reads identically
 * on every load — no wall-clock drift between server and client.
 */
import { RUNS_AS_OF, type ApprovalRun, type RunGrant, type RunStats } from './approval-runs';

/** A granted catalogue entitlement, at the moment it landed. */
const ent = (userId: string, entitlementId: string, target: string, application: string, at: string): RunGrant => ({
  userId,
  target,
  targetKind: 'Entitlement',
  application,
  result: 'granted',
  entitlementId,
  at,
});

export { RUNS_AS_OF };

/**
 * Runs are keyed by workflow id. `wf-joiner-onboarding` is the seeded joiner
 * automation; `wf-birthright-joiner` is the straight-line birthright run.
 * A workflow with no matching runs shows the empty state.
 */
const WORKFLOW_RUNS: ApprovalRun[] = [
  {
    id: 'wfrun-3081',
    policyId: 'wf-joiner-onboarding',
    reference: 'WF-3081',
    startedAt: '2026-08-09T06:02:00.000Z',
    completedAt: null,
    outcome: 'running',
    duration: null,
    requesterId: 'o-nathan',
    targetUserId: 'o-nathan',
    request: 'Joiner · Nathan Green · Data',
    trigger: 'Lifecycle event',
    slaBreached: false,
    steps: [
      { nodeId: 'n1', label: 'User Filter', approver: 'System', decision: 'matched', at: '2026-08-09T06:02:00.000Z', duration: '2s', note: 'Department = Data' },
      { nodeId: 'n2', label: 'Conditional Branch', approver: 'System', decision: 'matched', at: '2026-08-09T06:02:04.000Z', duration: '1s', note: 'Job Title = Data Engineer' },
      { nodeId: 'n3', label: 'Assign Entities', approver: 'System', decision: 'pending', at: null, duration: null, note: 'Waiting on the attached approval policy' },
    ],
    grants: [
      { userId: 'o-nathan', target: 'Snowflake Read', targetKind: 'Entitlement', application: 'Snowflake', result: 'pending', detail: 'Awaiting approval' },
    ],
  },
  {
    id: 'wfrun-3074',
    policyId: 'wf-joiner-onboarding',
    reference: 'WF-3074',
    startedAt: '2026-08-07T08:15:00.000Z',
    completedAt: '2026-08-07T08:19:00.000Z',
    outcome: 'completed',
    duration: '4m',
    requesterId: 'o-bob',
    targetUserId: 'o-bob',
    request: 'Joiner · Bob Smith · Finance',
    trigger: 'Lifecycle event',
    slaBreached: false,
    steps: [
      { nodeId: 'n1', label: 'User Filter', approver: 'System', decision: 'matched', at: '2026-08-07T08:15:00.000Z', duration: '1s', note: 'Department = Finance' },
      { nodeId: 'n2', label: 'Conditional Branch', approver: 'System', decision: 'no-match', at: '2026-08-07T08:15:02.000Z', duration: '1s', note: 'Fell through to ELSE' },
      { nodeId: 'n4', label: 'Assign Entities', approver: 'System', decision: 'assigned', at: '2026-08-07T08:17:00.000Z', duration: '2m', note: 'Baseline finance access' },
      { nodeId: 'n5', label: 'Notification', approver: 'System', decision: 'notified', at: '2026-08-07T08:19:00.000Z', duration: '3s', note: 'Welcome email sent' },
    ],
    // The finance joiner baseline: two applications, two catalogue entitlements and two
    // technical roles, provisioned one after another across the step's two minutes.
    // Each role lands as its catalogue entitlements; one of Analytics Platform's failed,
    // so the role reads failed. Ids are real catalogue entries, as in the Directory.
    grants: [
      { userId: 'o-bob', target: 'Workday', targetKind: 'Application', application: 'Workday', result: 'granted', at: '2026-08-07T08:15:10.000Z' },
      { userId: 'o-bob', target: 'NetSuite', targetKind: 'Application', application: 'NetSuite', result: 'granted', at: '2026-08-07T08:15:24.000Z' },
      ent('o-bob', 'ent-okta-user', 'Standard User', 'Okta', '2026-08-07T08:15:41.000Z'),
      ent('o-bob', 'ent-sap-report', 'Finance Reporting', 'SAP S/4HANA Finance', '2026-08-07T08:16:02.000Z'),
      {
        userId: 'o-bob',
        target: 'SAP Finance Operations',
        targetKind: 'Technical Role',
        application: 'SAP S/4HANA Finance',
        result: 'granted',
        at: '2026-08-07T08:16:30.000Z',
        duration: '27s',
        entitlements: [
          { ...ent('o-bob', 'ent-sap-journal', 'Journal Post', 'SAP S/4HANA Finance', '2026-08-07T08:16:10.000Z'), duration: '7s' },
          { ...ent('o-bob', 'ent-sap-pay', 'Payment Release', 'SAP S/4HANA Finance', '2026-08-07T08:16:21.000Z'), duration: '11s' },
          { ...ent('o-bob', 'ent-sap-vendor', 'Vendor Maintain', 'SAP S/4HANA Finance', '2026-08-07T08:16:30.000Z'), duration: '9s' },
        ],
      },
      {
        userId: 'o-bob',
        target: 'Analytics Platform',
        targetKind: 'Technical Role',
        application: 'Snowflake',
        result: 'failed',
        detail: '1 of 2 entitlements failed',
        at: '2026-08-07T08:17:00.000Z',
        duration: '30s',
        entitlements: [
          {
            ...ent('o-bob', 'ent-flake-sys', 'SYSADMIN', 'Snowflake', '2026-08-07T08:16:44.000Z'),
            result: 'failed',
            detail: 'Snowflake rejected the grant: the account has no MFA enrolment.',
            duration: '14s',
          },
          { ...ent('o-bob', 'ent-flake-read', 'Analyst Read', 'Snowflake', '2026-08-07T08:17:00.000Z'), duration: '16s' },
        ],
      },
    ],
  },
  {
    id: 'wfrun-3060',
    policyId: 'wf-joiner-onboarding',
    reference: 'WF-3060',
    startedAt: '2026-08-04T11:40:00.000Z',
    completedAt: '2026-08-04T11:46:00.000Z',
    outcome: 'failed',
    duration: '6m',
    requesterId: 'o-frank',
    targetUserId: 'o-frank',
    request: 'Joiner · Frank Wilson · Engineering',
    trigger: 'Lifecycle event',
    slaBreached: false,
    steps: [
      { nodeId: 'n1', label: 'User Filter', approver: 'System', decision: 'matched', at: '2026-08-04T11:40:00.000Z', duration: '1s', note: 'Department = Engineering' },
      { nodeId: 'n3', label: 'Assign Entities', approver: 'System', decision: 'skipped', at: '2026-08-04T11:46:00.000Z', duration: '6m', note: 'Provisioning stopped at Assign Entities' },
    ],
    grants: [
      {
        userId: 'o-frank',
        target: 'Slack Member',
        targetKind: 'Entitlement',
        application: 'Slack',
        result: 'failed',
        detail:
          'Slack API rate limit exceeded (HTTP 429). Current limit: 100 requests/min. Automatic retry scheduled in 47 minutes. If issue persists, contact Slack admin.',
      },
    ],
  },
  {
    id: 'wfrun-3090',
    policyId: 'wf-birthright-joiner',
    reference: 'WF-3090',
    startedAt: '2026-08-08T08:00:00.000Z',
    completedAt: '2026-08-09T08:00:18.000Z',
    outcome: 'completed',
    duration: '1d',
    requesterId: 'o-emily',
    targetUserId: 'o-emily',
    request: 'Joiner · Emily Davis · People',
    trigger: 'Lifecycle event',
    slaBreached: false,
    // One path: assign the birthright, wait a day, then notify. No branch was evaluated.
    steps: [
      {
        nodeId: 'br1',
        label: 'Assign Entities',
        approver: 'System',
        decision: 'assigned',
        at: '2026-08-08T08:00:12.000Z',
        duration: '12s',
        note: 'All Employees birthright policy',
      },
      {
        nodeId: 'br2',
        label: 'Delay',
        approver: 'System',
        decision: 'waited',
        at: '2026-08-09T08:00:12.000Z',
        duration: '1d',
        note: 'Waited 1 day',
      },
      {
        nodeId: 'br3',
        label: 'Notification',
        approver: 'System',
        decision: 'notified',
        at: '2026-08-09T08:00:18.000Z',
        duration: '6s',
        note: 'Welcome email sent',
      },
    ],
    grants: [
      {
        userId: 'o-emily',
        target: 'All Employees',
        targetKind: 'Birthright Policy',
        application: '',
        result: 'granted',
        at: '2026-08-08T08:00:12.000Z',
        duration: '12s',
      },
    ],
  },
];

export function listWorkflowRuns(workflowId: string): ApprovalRun[] {
  return WORKFLOW_RUNS.filter((r) => r.policyId === workflowId).sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));
}

/** Every workflow's runs, newest first — for the console-wide execution history. */
export function listAllWorkflowRuns(): ApprovalRun[] {
  return [...WORKFLOW_RUNS].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));
}

/**
 * Retry one failed grant inside a run — a single entitlement, on its own or within a
 * role — without re-running the whole execution. The grant lands now; a role whose
 * entitlements are then all assigned reads assigned too. Returns false when there was
 * nothing failed at that position.
 */
export function retryRunGrant(runId: string, grantIndex: number, entitlementIndex?: number): boolean {
  const run = WORKFLOW_RUNS.find((r) => r.id === runId);
  const grant = run?.grants[grantIndex];
  if (!grant) return false;
  const target = entitlementIndex === undefined ? grant : grant.entitlements?.[entitlementIndex];
  if (!target || target.result !== 'failed') return false;
  target.result = 'granted';
  target.detail = undefined;
  target.at = new Date().toISOString();
  target.duration = '6s';
  if (entitlementIndex !== undefined && grant.entitlements?.every((e) => e.result === 'granted')) {
    grant.result = 'granted';
    grant.detail = undefined;
    grant.at = target.at;
  } else if (entitlementIndex !== undefined) {
    const failed = grant.entitlements?.filter((e) => e.result === 'failed').length ?? 0;
    grant.detail = `${failed} of ${grant.entitlements?.length ?? 0} entitlements failed`;
  }
  return true;
}

/**
 * Re-run a failed execution. The failed record stays; a new running one is
 * queued for the same identity and targets so history still shows why the
 * last attempt died.
 */
export function retryWorkflowRun(failedId: string): ApprovalRun | null {
  const source = WORKFLOW_RUNS.find((r) => r.id === failedId);
  if (!source || source.outcome !== 'failed') return null;

  const seq =
    WORKFLOW_RUNS.reduce((max, r) => {
      const n = Number.parseInt(r.reference.replace(/\D/g, ''), 10);
      return Number.isFinite(n) && n > max ? n : max;
    }, 0) + 1;

  const retry: ApprovalRun = {
    ...source,
    id: `wfrun-${seq}`,
    reference: `WF-${seq}`,
    startedAt: RUNS_AS_OF,
    completedAt: null,
    outcome: 'running',
    duration: null,
    slaBreached: false,
    steps: source.steps.map((step, i, all) =>
      i === all.length - 1
        ? {
            ...step,
            decision: 'pending',
            at: null,
            duration: null,
            note: 'Retrying after the previous failure',
          }
        : { ...step },
    ),
    grants: source.grants.map((g) => ({
      ...g,
      result: 'pending',
      detail: 'Retry submitted to the connector',
    })),
  };
  WORKFLOW_RUNS.push(retry);
  return retry;
}

/** Same shape as approval stats; `approved` counts completed runs for a workflow. */
export function workflowRunStats(workflowId: string): RunStats {
  const runs = listWorkflowRuns(workflowId);
  const finished = runs.filter((r) => r.outcome !== 'running');
  const completed = runs.filter((r) => r.outcome === 'completed').length;
  return {
    total: runs.length,
    approved: completed,
    rejected: runs.filter((r) => r.outcome === 'failed').length,
    running: runs.filter((r) => r.outcome === 'running').length,
    breached: runs.filter((r) => r.slaBreached).length,
    approvalRate: finished.length === 0 ? 0 : Math.round((completed / finished.length) * 100),
  };
}
