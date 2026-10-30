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
import {
  RUNS_AS_OF,
  type ApprovalRun,
  type PolicyEvaluation,
  type RunEventRecord,
  type RunGrant,
  type RunStats,
} from './approval-runs';
import { seededBirthrightPolicy } from './birthright';
import { evaluateEligibility, seededBirthrightEligibility } from './eligibility-criteria';
import { eligibilityAttributesOf, identityManager, identityProfile } from './identity-profile';
import { userIdentities } from './seed';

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

/* The WF-3090 birthright run: Emily Davis's access, landed in one Assign Resources step. */
const ALL = 'All Employees';
const PEOPLE = 'People Operations Baseline';
const BR_AT = '2026-08-08T08:00:12.000Z';
const base = { userId: 'o-emily', result: 'granted' as const, at: BR_AT };
const app = (name: string, policies: string[]): RunGrant => ({ ...base, target: name, targetKind: 'Application', application: name, policies });
const grant = (name: string, application: string, policies: string[], entitlementId?: string): RunGrant => ({
  ...base,
  target: name,
  targetKind: 'Entitlement',
  application,
  policies,
  ...(entitlementId ? { entitlementId } : {}),
});
const role = (name: string, policies: string[]): RunGrant => ({ ...base, target: name, targetKind: 'Technical Role', application: '', policies });

/**
 * Runs are keyed by workflow id. `wf-joiner-onboarding` is the seeded joiner
 * automation; `wf-birthright-joiner` is the straight-line birthright run.
 * A workflow with no matching runs shows the empty state.
 */
/*
 * Failed birthright runs — one per block, so each failure state can be opened:
 * Wait for user (Okta user never appeared), Assign Resources (two grants failed),
 * Delay (identity deactivated mid-wait), Notification (the email bounced).
 */
type Spec = [target: string, kind: RunGrant['targetKind'], application: string, policies: string[]];

/** What All Employees grants. */
const BIRTHRIGHT_SPEC: Spec[] = [
  ['Slack', 'Application', 'Slack', [ALL]],
  ['Standard User', 'Entitlement', 'Okta', [ALL]],
  ['Read Access', 'Entitlement', 'Google Workspace', [ALL]],
  ['Drive User', 'Entitlement', 'Google Workspace', [ALL]],
  ['Employee Self-Service', 'Entitlement', 'Workday', [ALL]],
  ['Contributor', 'Entitlement', 'Jira', [ALL]],
  ['Member', 'Entitlement', 'Slack', [ALL]],
  ['#general', 'Entitlement', 'Slack', [ALL]],
  ['#announcements', 'Entitlement', 'Slack', [ALL]],
  ['Requester', 'Entitlement', 'ServiceNow', [ALL]],
  ['Calendar User', 'Entitlement', 'Google Workspace', [ALL]],
  ['#random', 'Entitlement', 'Slack', [ALL]],
  ['Viewer', 'Entitlement', 'Confluence', [ALL]],
];

/** A joiner's birthright grants, landed at `at`; `failures` names the ones that did not, with why. */
const birthrightGrants = (userId: string, at: string, failures: Record<string, string> = {}): RunGrant[] =>
  BIRTHRIGHT_SPEC.map(([target, targetKind, application, policies]) => {
    const why = failures[target];
    return {
      userId,
      target,
      targetKind,
      application,
      policies,
      result: why ? 'failed' : 'granted',
      ...(why ? { detail: why } : { at }),
    };
  });

/** The Wait for user step of a run that found its Okta user on the first check. */
const foundUser = (at: string): ApprovalRun['steps'][number] => ({
  nodeId: 'br0',
  label: 'Wait for User',
  approver: 'System',
  decision: 'matched',
  at,
  duration: '1s',
  note: 'Found in Okta on attempt 1 of 5',
});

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
      { nodeId: 'n3', label: 'Assign Resources', approver: 'System', decision: 'pending', at: null, duration: null, note: 'Waiting on the attached approval policy' },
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
      { nodeId: 'n4', label: 'Assign Resources', approver: 'System', decision: 'assigned', at: '2026-08-07T08:17:00.000Z', duration: '2m', note: 'Baseline finance access' },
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
            detail: 'Snowflake rejected the grant: the account has no MFA enrollment.',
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
      { nodeId: 'n3', label: 'Assign Resources', approver: 'System', decision: 'skipped', at: '2026-08-04T11:46:00.000Z', duration: '6m', note: 'Provisioning stopped at Assign Resources' },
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
    id: 'wfrun-3098',
    policyId: 'wf-birthright-joiner',
    reference: 'WF-3098',
    startedAt: '2026-08-14T09:00:00.000Z',
    completedAt: '2026-08-15T09:00:09.000Z',
    outcome: 'completed',
    duration: '1d',
    requesterId: 'o-olivia',
    targetUserId: 'o-olivia',
    request: 'Joiner · Olivia Martin · Compliance',
    trigger: 'Lifecycle event',
    triggerReason: 'Joined the Compliance department',
    slaBreached: false,
    // Every block ran clean, and none of the ten attached birthright policies applied: Olivia is
    // a contractor (All Employees covers employees only), Compliance has no policy of its own,
    // and Contractor Baseline is still a draft. Completed, with nothing granted.
    steps: [
      foundUser('2026-08-14T09:00:01.000Z'),
      {
        nodeId: 'br1',
        label: 'Assign Resources',
        approver: 'System',
        decision: 'assigned',
        at: '2026-08-14T09:00:04.000Z',
        duration: '3s',
        note: 'No birthright policy applied',
      },
      {
        nodeId: 'br2',
        label: 'Delay',
        approver: 'System',
        decision: 'waited',
        at: '2026-08-15T09:00:04.000Z',
        duration: '1d',
        note: 'Waited 1 day',
      },
      {
        nodeId: 'br3',
        label: 'Notification',
        approver: 'System',
        decision: 'notified',
        at: '2026-08-15T09:00:09.000Z',
        duration: '5s',
        note: 'Welcome email sent',
      },
    ],
    grants: [],
  },
  {
    id: 'wfrun-3090',
    policyId: 'wf-birthright-joiner',
    reference: 'WF-3090',
    startedAt: '2026-08-08T07:55:00.000Z',
    completedAt: '2026-08-09T08:00:18.000Z',
    outcome: 'completed',
    duration: '1d',
    requesterId: 'o-emily',
    targetUserId: 'o-emily',
    request: 'Joiner · Emily Davis · People',
    trigger: 'Lifecycle event',
    triggerReason: 'Joined the organization',
    slaBreached: false,
    // One path: wait for the Okta user, assign the birthright, wait a day, then notify.
    // The Okta user was not there on the first check and was found on the second, 5 minutes later.
    steps: [
      {
        nodeId: 'br0',
        label: 'Wait for User',
        approver: 'System',
        decision: 'matched',
        at: '2026-08-08T08:00:01.000Z',
        duration: '5m 1s',
        note: 'Found in Okta on attempt 2 of 5',
      },
      {
        nodeId: 'br1',
        label: 'Assign Resources',
        approver: 'System',
        decision: 'assigned',
        at: '2026-08-08T08:00:12.000Z',
        duration: '12s',
        note: 'All Employees, People Operations Baseline',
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
      // Two policies evaluated; each grant names the policy (or both) it came from. A
      // technical role is granted as the role — its entitlements are not listed under it.
      app('Slack', [ALL]),
      app('Workday', [PEOPLE]),
      grant('Standard User', 'Okta', [ALL, PEOPLE], 'ent-okta-user'),
      grant('Read Access', 'Google Workspace', [ALL]),
      grant('Drive User', 'Google Workspace', [ALL]),
      grant('Employee Self-Service', 'Workday', [ALL], 'ent-wday-ess'),
      grant('Contributor', 'Jira', [ALL], 'ent-jira-contrib'),
      grant('Member', 'Slack', [ALL]),
      grant('#general', 'Slack', [ALL]),
      grant('#announcements', 'Slack', [ALL]),
      grant('Requester', 'ServiceNow', [ALL]),
      grant('Calendar User', 'Google Workspace', [ALL]),
      grant('#random', 'Slack', [ALL]),
      grant('Viewer', 'Confluence', [ALL]),
      grant('Compensation Analyst', 'Workday', [PEOPLE], 'ent-wday-comp'),
      grant('Recruiting Coordinator', 'Workday', [PEOPLE]),
      grant('Benefits Viewer', 'Workday', [PEOPLE]),
      grant('Financial Viewer', 'NetSuite', [PEOPLE], 'ent-ns-viewer'),
      grant('Analyst Read', 'Snowflake', [PEOPLE], 'ent-flake-read'),
      role('Workday HR Administration', [PEOPLE]),
      role('Analytics Platform', [PEOPLE]),
    ],
  },
  // ---- Failed at Wait for user: the Okta user never appeared, so nothing was assigned.
  {
    id: 'wfrun-3094',
    policyId: 'wf-birthright-joiner',
    reference: 'WF-3094',
    startedAt: '2026-08-10T09:00:00.000Z',
    completedAt: '2026-08-10T09:20:02.000Z',
    outcome: 'failed',
    duration: '20m',
    requesterId: 'o-liam',
    targetUserId: 'o-liam',
    request: 'Joiner · Liam Turner · Operations',
    trigger: 'Lifecycle event',
    triggerReason: 'Joined the organization',
    slaBreached: false,
    steps: [
      {
        nodeId: 'br0',
        label: 'Wait for User',
        approver: 'System',
        decision: 'auto-rejected',
        at: '2026-08-10T09:20:01.000Z',
        duration: '20m 1s',
        note: 'User not found in Okta after 5 attempts — retry limit exceeded.',
      },
    ],
    grants: [],
  },
  // ---- Failed at Assign Resources: two grants did not land; the rest did.
  {
    id: 'wfrun-3095',
    policyId: 'wf-birthright-joiner',
    reference: 'WF-3095',
    startedAt: '2026-08-11T10:00:00.000Z',
    completedAt: '2026-08-11T10:00:19.000Z',
    outcome: 'failed',
    duration: '19s',
    requesterId: 'o-daniel',
    targetUserId: 'o-daniel',
    request: 'Joiner · Daniel White · Sales',
    trigger: 'Lifecycle event',
    triggerReason: 'Joined the Sales department',
    slaBreached: false,
    steps: [
      foundUser('2026-08-11T10:00:01.000Z'),
      {
        nodeId: 'br1',
        label: 'Assign Resources',
        approver: 'System',
        decision: 'assigned',
        at: '2026-08-11T10:00:19.000Z',
        duration: '18s',
        note: '11 of 13 granted · 2 failed',
      },
    ],
    grants: birthrightGrants('o-daniel', '2026-08-11T10:00:12.000Z', {
      Member: 'Slack API rate limit exceeded (HTTP 429). Automatic retry scheduled in 45 minutes.',
      Requester: 'ServiceNow rejected the request (HTTP 409): a user with this email already exists.',
    }),
  },
  // ---- Failed at Delay: the identity was deactivated during the wait, so the run stopped.
  {
    id: 'wfrun-3096',
    policyId: 'wf-birthright-joiner',
    reference: 'WF-3096',
    startedAt: '2026-08-12T08:00:00.000Z',
    completedAt: '2026-08-12T16:42:00.000Z',
    outcome: 'failed',
    duration: '8h 42m',
    requesterId: 'o-grace',
    targetUserId: 'o-grace',
    request: 'Joiner · Grace Lee · Customer Success',
    trigger: 'Lifecycle event',
    triggerReason: 'Joined the organization',
    slaBreached: false,
    steps: [
      foundUser('2026-08-12T08:00:01.000Z'),
      {
        nodeId: 'br1',
        label: 'Assign Resources',
        approver: 'System',
        decision: 'assigned',
        at: '2026-08-12T08:00:13.000Z',
        duration: '12s',
        note: 'All Employees',
      },
      {
        nodeId: 'br2',
        label: 'Delay',
        approver: 'System',
        decision: 'rejected',
        at: '2026-08-12T16:42:00.000Z',
        duration: '8h 41m',
        note: 'The identity was deactivated during the wait, so the run was stopped before the next block.',
      },
    ],
    grants: birthrightGrants('o-grace', '2026-08-12T08:00:13.000Z'),
  },
  // ---- Failed at Notification: the welcome email bounced.
  {
    id: 'wfrun-3097',
    policyId: 'wf-birthright-joiner',
    reference: 'WF-3097',
    startedAt: '2026-08-13T07:30:00.000Z',
    completedAt: '2026-08-14T07:30:20.000Z',
    outcome: 'failed',
    duration: '1d',
    requesterId: 'o-sofia',
    targetUserId: 'o-sofia',
    request: 'Joiner · Sofia Rossi · Product',
    trigger: 'Lifecycle event',
    triggerReason: 'Joined the Product department',
    slaBreached: false,
    steps: [
      foundUser('2026-08-13T07:30:01.000Z'),
      {
        nodeId: 'br1',
        label: 'Assign Resources',
        approver: 'System',
        decision: 'assigned',
        at: '2026-08-13T07:30:13.000Z',
        duration: '12s',
        note: 'All Employees',
      },
      {
        nodeId: 'br2',
        label: 'Delay',
        approver: 'System',
        decision: 'waited',
        at: '2026-08-14T07:30:13.000Z',
        duration: '1d',
        note: 'Waited 1 day',
      },
      {
        nodeId: 'br3',
        label: 'Notification',
        approver: 'System',
        decision: 'rejected',
        at: '2026-08-14T07:30:20.000Z',
        duration: '7s',
        note: 'Mailbox not found (550 5.1.1) — the address bounced.',
      },
    ],
    grants: birthrightGrants('o-sofia', '2026-08-13T07:30:13.000Z'),
  },
];

// ---- What each run recorded when it ran ----------------------------------------------------

/** The policies the birthright joiner's Assign Resources attaches, in the workflow's order. */
const BIRTHRIGHT_JOINER_POLICIES = [
  'br-all-employees',
  'br-people-ops',
  'br-engineering',
  'br-london-office',
  'br-finance',
  'br-eng-managers',
  'br-analytics-cc310',
  'br-security',
  'br-contractor',
  'br-legacy-sales',
];

/** A stable number from a string, for demo ids that read the same on every load. */
function hashOf(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h;
}

/** Same derivation as the drawer's `runVersion`: no per-run version is stored in this prototype. */
const versionOf = (runId: string) => `v${(hashOf(runId) % 3) + 1}`;

/**
 * Each attached policy, evaluated for one identity: inactive or deleted policies are skipped
 * first; a policy with no eligibility groups applies to everyone; otherwise the first matching
 * group applies it. A miss caused by an attribute the identity has no value for is reported as
 * "attribute missing" — a data problem, not a no — and every group's first failing condition is
 * kept so the run can say expected against actual.
 */
function evaluatePolicies(identityId: string, policyIds: string[]): PolicyEvaluation[] {
  const attrs = eligibilityAttributesOf(identityId);
  return policyIds.map((policyId) => {
    const policy = seededBirthrightPolicy(policyId);
    if (!policy) return { policyId, policyName: policyId, result: 'skipped', reason: 'deleted' };
    const base = { policyId, policyName: policy.name };
    if (policy.status !== 'active') return { ...base, result: 'skipped', reason: 'inactive' };
    const r = evaluateEligibility(seededBirthrightEligibility(policyId), attrs);
    if (r.unrestricted) return { ...base, result: 'applied', reason: 'no-criteria' };
    if (r.matchedGroup) return { ...base, result: 'applied', reason: 'matched', matchedGroup: r.matchedGroup };
    const failed = r.groups.flatMap((g) => {
      const miss = g.conditions.find((c) => !c.passed);
      return miss ? [{ group: g.group, attribute: miss.label, expected: miss.expected, actual: miss.actual }] : [];
    });
    return { ...base, result: 'skipped', reason: r.missing.length ? 'attribute-missing' : 'not-eligible', failed };
  });
}

const EVENT_CODE: Record<string, string> = { Joiner: 'identity.joiner', Mover: 'identity.mover', Leaver: 'identity.leaver' };

/** The trigger as received: an HR reconciliation delta from Workday, and the identity at that moment. */
function eventRecordOf(run: ApprovalRun): RunEventRecord {
  const u = userIdentities.find((x) => x.id === run.targetUserId);
  const profile = identityProfile(run.targetUserId);
  const manager = identityManager(run.targetUserId);
  const n = hashOf(run.id);
  return {
    eventId: `evt-${(n % 0xffffff).toString(16).padStart(6, '0')}${(hashOf(`${run.id}:e`) % 0xffff).toString(16)}`,
    event: EVENT_CODE[run.request.split(' · ')[0]] ?? 'identity.joiner',
    source: 'Workday',
    detectedBy: 'Reconciliation delta',
    syncId: `recon-${8800 + (n % 90)}`,
    sourceRecord: `WD-${profile?.employeeId.replace(/\D/g, '') ?? String(100000 + (n % 900000))}`,
    receivedAt: run.startedAt,
    workflowVersion: versionOf(run.id),
    snapshot: {
      name: u?.name ?? null,
      email: u?.email || null,
      employeeId: profile?.employeeId ?? null,
      department: u?.department || null,
      jobTitle: u?.jobTitle || null,
      location: profile?.location ?? null,
      employeeType: profile?.employeeType ?? null,
      costCenter: profile?.costCenter ?? null,
      manager: manager?.name ?? null,
      managerEmail: manager?.email ?? null,
    },
  };
}

// Recorded once, as the runs are built — the record a real engine writes when the run happens.
for (const run of WORKFLOW_RUNS) {
  run.eventRecord = eventRecordOf(run);
  if (run.policyId !== 'wf-birthright-joiner') continue;
  for (const step of run.steps) {
    if (step.nodeId === 'br1') step.policyEvaluation = evaluatePolicies(run.targetUserId, BIRTHRIGHT_JOINER_POLICIES);
  }
}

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

/** The block a failed run stopped on — its last step. Null for a run that did not fail. */
export function failedStepOf(run: ApprovalRun): ApprovalRun['steps'][number] | null {
  return run.outcome === 'failed' ? run.steps[run.steps.length - 1] ?? null : null;
}

/** Failures a retry cannot fix: the target already holds the account, so it needs linking. */
export const NOT_RETRYABLE = /already exists|HTTP 409/i;

/**
 * Why Retry would not help this run, or null when it would. Only when every failed grant is one a
 * retry cannot fix — a single fixable grant is still worth retrying.
 */
export function retryBlockedReason(run: ApprovalRun): string | null {
  const failed = run.grants.filter((g) => g.result === 'failed');
  if (run.outcome !== 'failed' || failed.length === 0) return null;
  return failed.every((g) => NOT_RETRYABLE.test(g.detail ?? ''))
    ? 'The account already exists in the application, so retrying would fail the same way. Link the existing account in Correlation, then retry.'
    : null;
}

/**
 * Retry a failed run from the block it stopped on. The run is resumed, not copied: same ID, same
 * workflow version, the next attempt. Blocks that finished keep their result and are not run
 * again — access already granted is not granted twice, a delay already waited is not waited again.
 * In Assign Resources only the grants that failed are sent again.
 */
export function retryWorkflowRun(failedId: string): ApprovalRun | null {
  const run = WORKFLOW_RUNS.find((r) => r.id === failedId);
  if (!run || run.outcome !== 'failed' || run.steps.length === 0) return null;

  const last = run.steps.length - 1;
  run.attempt = (run.attempt ?? 1) + 1;
  run.retriedAt = new Date().toISOString();
  run.outcome = 'running';
  run.completedAt = null;
  run.duration = null;
  run.steps = run.steps.map((step, i) =>
    i === last ? { ...step, decision: 'pending', at: null, duration: null, note: `Attempt ${run.attempt} in progress` } : step,
  );
  run.grants = run.grants.map((g) =>
    g.result === 'failed' && !NOT_RETRYABLE.test(g.detail ?? '')
      ? { ...g, result: 'pending', detail: 'Retry submitted to the connector' }
      : g,
  );
  return run;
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
