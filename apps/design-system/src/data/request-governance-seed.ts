import type { FileAttachment } from '@ds/components';
import type { ApproverType } from './automation-types';
import type {
  ApprovalDecision,
  ApprovalHop,
  AuditEvent,
  GovernanceIdentity,
  GovernanceRequest,
  GovernanceRequestItem,
  LevelCompletionRule,
  LifecycleStage,
  LifecycleStageId,
  ProvisioningFailure,
  ResourceType,
  RoleGrant,
} from './request-governance';

/**
 * Six requests: one still moving and one finished for each kind of resource an access
 * request can be about — application, entitlement, technical role.
 *
 * The catalogue used to hold fourteen, which was a lot of rows saying the same few things.
 * What a demo store has to cover is the **shapes** the screens draw, and there are only
 * six: three resource types × in-flight or closed. Every extra row after that is another
 * name to read past.
 *
 * Every request carries **two lines of its own type**, because the board's whole premise is
 * a cart whose lines move independently — a single-line request never exercises the rail,
 * the per-line canvas or the "1 pending" count. Within each cart one line is usually ahead
 * of the other, which is the case the request-level status has to summarise.
 *
 * Approval chains vary on purpose: some levels are one person, some are a group under one
 * of the policy builder's completion rules (`anyOne`, `all`, `majority`, `threshold`), and
 * one chain runs four levels deep. A level whose rule closed before everyone answered keeps
 * the people it passed over, because "any one of two" still owes the reader the second
 * name.
 */

/**
 * Evidence filed with an approval decision.
 *
 * A real one-page PDF rather than a placeholder string: the attachment field can preview
 * what it is given, and a decision whose "signed approval" opens to nothing is a worse
 * demo than no attachment at all.
 */
const PDF_DATA_URL =
  'data:application/pdf;base64,JVBERi0xLjEKMSAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgMiAwIFI+PmVuZG9iagoyIDAgb2JqCjw8L1R5cGUvUGFnZXMvS2lkc1szIDAgUl0vQ291bnQgMT4+ZW5kb2JqCjMgMCBvYmoKPDwvVHlwZS9QYWdlL01lZGlhQm94WzAgMCAzMDAgMTQ0XT4+ZW5kb2JqCnhyZWYKMCA0CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAwOSAwMDAwMCBuIAowMDAwMDAwMDU4IDAwMDAwIG4gCjAwMDAwMDAxMTUgMDAwMDAgbiAKdHJhaWxlcgo8PC9TaXplIDQvUm9vdCAxIDAgUj4+CnN0YXJ0eHJlZgoxNzYKJSVFT0Y=';

const evidence = (id: string, name: string, size: number, addedAt: string): FileAttachment => ({
  id,
  name,
  size,
  mimeType: 'application/pdf',
  kind: 'pdf',
  dataUrl: PDF_DATA_URL,
  addedAt,
});

/** Machine steps take seconds. Spelling each one out invented a precision nobody chose. */
const after = (iso: string, seconds: number): string =>
  new Date(new Date(iso).getTime() + seconds * 1000).toISOString();

/**
 * A request replayed so that `asOf` is the moment the store is seeded. Only for one with a level
 * that is still asking: its SLA has to be ahead of the reader, or the policy's rule would already
 * have decided it. Every date moves by the same amount, so what a level took still agrees with
 * the SLA it was given.
 */
function replayedAt<T>(asOf: string, record: T): T {
  const shift = Date.now() - new Date(asOf).getTime();
  return JSON.parse(JSON.stringify(record), (_key, value) =>
    typeof value === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(value) ? new Date(new Date(value).getTime() + shift).toISOString() : value,
  ) as T;
}

/** How the policy chose each level's approver, by the level's name. The rest go to a team. */
const APPROVER_TYPE_BY_LEVEL: Record<string, ApproverType> = {
  Manager: 'requesterManager',
  'Application Owner': 'applicationOwner',
  'Data Owner': 'resourceOwner',
  'HR Verification': 'user',
};

/** A level with the policy settings it ran under: a day for a manager, longer when several must answer. */
function underPolicy(hop: ApprovalHop): ApprovalHop {
  const several = hop.completionRule === 'all' || hop.completionRule === 'threshold';
  return {
    ...hop,
    approverType: hop.approverType ?? APPROVER_TYPE_BY_LEVEL[hop.label] ?? 'governanceTeam',
    slaHours: hop.slaHours ?? (hop.label === 'Manager' ? 24 : several ? 72 : 48),
  };
}

// ---- the cast ----------------------------------------------------------

const amelia: GovernanceIdentity = {
  id: 'u-amelia',
  name: 'Amelia Ford',
  email: 'amelia.ford@acme.com',
  title: 'Access Reviewer',
};
const mohammed: GovernanceIdentity = {
  id: 'u-mohammed',
  name: 'Mohammed Ali',
  email: 'mohammed.ali@acme.com',
  title: 'VP of Engineering',
};
const jessica: GovernanceIdentity = {
  id: 'u-jessica',
  name: 'Jessica Liu',
  email: 'jessica.liu@acme.com',
  title: 'UX Designer',
};
const ananya: GovernanceIdentity = {
  id: 'u-ananya',
  name: 'Ananya Patel',
  email: 'ananya.patel@acme.com',
  title: 'Data Scientist',
};
const priya: GovernanceIdentity = {
  id: 'u-priya',
  name: 'Priya Shah',
  email: 'priya.shah@acme.com',
  title: 'Access Reviewer',
};
const david: GovernanceIdentity = {
  id: 'u-david',
  name: 'David Chen',
  email: 'david.chen@acme.com',
  title: 'Application Owner',
};
const elena: GovernanceIdentity = {
  id: 'u-elena',
  name: 'Elena Vasquez',
  email: 'elena.vasquez@acme.com',
  title: 'Security Analyst',
};
const marcus: GovernanceIdentity = {
  id: 'u-marcus',
  name: 'Marcus Webb',
  email: 'marcus.webb@acme.com',
  title: 'IT Operations',
};
const noah: GovernanceIdentity = {
  id: 'u-noah',
  name: 'Noah Okonkwo',
  email: 'noah.okonkwo@acme.com',
  title: 'Finance Analyst',
};
const leila: GovernanceIdentity = {
  id: 'u-leila',
  name: 'Leila Hassan',
  email: 'leila.hassan@acme.com',
  title: 'HR Business Partner',
};

function audit(id: string, at: string, actor: string, action: string, detail: string): AuditEvent {
  return { id, at, actor, action, detail };
}

function stages(partial: Partial<Record<LifecycleStage['id'], LifecycleStage>>): LifecycleStage[] {
  const order: LifecycleStage['id'][] = ['submission', 'policy', 'approval', 'provisioning'];
  return order.map((id) => partial[id] ?? { id, state: 'pending' });
}

// ---- one person's answer ----------------------------------------------

const approvedBy = (
  approver: GovernanceIdentity,
  decidedAt: string,
  note?: string,
  attachments?: FileAttachment[],
): ApprovalDecision => ({ approver, state: 'done', decision: 'approved', decidedAt, note, attachments });

const waitingOn = (approver: GovernanceIdentity): ApprovalDecision => ({
  approver,
  state: 'current',
  decision: 'pending',
});

/** Asked, then the level closed under its rule before they got to it. */
const passedOver = (approver: GovernanceIdentity): ApprovalDecision => ({
  approver,
  state: 'skipped',
  decision: 'pending',
});

// ---- one level ---------------------------------------------------------

/** A level one person decides: their answer is the level's. */
function level(id: string, label: string, d: ApprovalDecision): ApprovalHop {
  return {
    id,
    label,
    approver: d.approver,
    state: d.state,
    decision: d.decision,
    decidedAt: d.decidedAt,
    note: d.note,
    attachments: d.attachments,
  };
}

/**
 * A level a group decides, under one of the policy builder's completion rules.
 *
 * `closedAt` is stated rather than derived. A seed records what happened; re-deriving "did
 * the rule close, and on which answer" here would be a second copy of
 * `requiredApprovalCount`, living in the fixtures, free to disagree with the one the
 * product reads.
 */
function groupLevel(spec: {
  id: string;
  label: string;
  rule: LevelCompletionRule;
  /** How many must approve. Only the `threshold` rule needs it spelled out. */
  requiredApprovals?: number;
  approvers: ApprovalDecision[];
  /** When the rule was satisfied. Omit while the level is still asking. */
  closedAt?: string;
}): ApprovalHop {
  return {
    id: spec.id,
    label: spec.label,
    approver: spec.approvers[0].approver,
    state: spec.closedAt ? 'done' : 'current',
    decision: spec.closedAt ? 'approved' : 'pending',
    decidedAt: spec.closedAt,
    approvers: spec.approvers,
    completionRule: spec.rule,
    requiredApprovals: spec.requiredApprovals,
  };
}

// ---- what each technical role gives -------------------------------------

const grant = (id: string, name: string, appName: string): RoleGrant => ({ id, name, appName });

const AWS_READ = grant('ent-aws-ro', 'ReadOnlyAccess', 'AWS');
const AWS_POWER = grant('ent-aws-power', 'PowerUserAccess', 'AWS');
const AWS_ADMIN = grant('ent-aws-admin', 'AdministratorAccess', 'AWS');
const GH_WRITE = grant('ent-gh-write', 'Write', 'GitHub');
const GH_MAINTAIN = grant('ent-gh-maintain', 'Maintain', 'GitHub');
const OKTA_USER = grant('ent-okta-user', 'Standard User', 'Okta');
const OKTA_READ = grant('ent-okta-ro', 'Read-only Admin', 'Okta');
const SNOW_CHANGE = grant('ent-snow-change', 'Change Approver', 'ServiceNow');
const SNOW_FULFILLER = grant('ent-snow-fulfiller', 'Fulfiller', 'ServiceNow');
const JIRA_PROJECT = grant('ent-jira-project', 'Project Admin', 'Jira');
const JIRA_CONTRIB = grant('ent-jira-contrib', 'Contributor', 'Jira');

/** The entitlements in each requested role. Roles the directory also has keep its list. */
const ROLE_GRANTS: Record<string, RoleGrant[]> = {
  'IAM Administrator': [grant('ent-okta-admin', 'Super Admin', 'Okta'), AWS_ADMIN],
  'Engineering Baseline': [GH_WRITE, OKTA_USER],
  'ITSM Operations': [SNOW_CHANGE, SNOW_FULFILLER],
  'DevOps Access': [AWS_POWER, GH_MAINTAIN, AWS_ADMIN],
  'Source Code Contributor': [GH_WRITE, JIRA_CONTRIB],
  'Data Platform': [AWS_READ, grant('ent-sf-service', 'Service Cloud User', 'Salesforce')],
  'Analytics Platform': [grant('ent-flake-sys', 'SYSADMIN', 'Snowflake'), grant('ent-flake-read', 'Analyst Read', 'Snowflake')],
  'Cloud Viewer': [AWS_READ, OKTA_USER],
  'Change Management': [SNOW_CHANGE, JIRA_CONTRIB],
  'Service Desk Support': [SNOW_FULFILLER, grant('ent-okta-helpdesk', 'Help Desk Admin', 'Okta')],
  'Project Administration': [JIRA_PROJECT, JIRA_CONTRIB],
  'Project Contributor': [JIRA_CONTRIB, OKTA_USER],
  'Repository Management': [GH_MAINTAIN, GH_WRITE],
  'Production Administrator': [AWS_ADMIN, AWS_POWER, SNOW_CHANGE],
  'SRE On-Call': [
    AWS_READ,
    GH_WRITE,
    SNOW_FULFILLER,
    JIRA_CONTRIB,
    OKTA_USER,
    AWS_POWER,
    GH_MAINTAIN,
    SNOW_CHANGE,
    JIRA_PROJECT,
    OKTA_READ,
  ],
};

// ---- one cart line -----------------------------------------------------

/**
 * A cart line with **its own** lifecycle record.
 *
 * Lines in one cart move at their own pace, and until now only the request carried stages:
 * a line at a different stage got the request's list re-stated, which kept the identity and
 * dropped everything recorded on it, so the canvas had nothing to draw. Each line now owns
 * its submission, policy, approval and provisioning entries, which is what lets two lines
 * of the same request show two genuinely different flows.
 */
function line(spec: {
  id: string;
  resourceType: ResourceType;
  resourceName: string;
  resourceDetail: string;
  /** Where the resource lives. Omitted for a technical role, which spans applications. */
  appName?: string;
  appType?: string;
  riskScore: number;
  sodConflict?: boolean;
  sodSummary?: string;
  slaDueAt: string;
  submittedAt: string;
  submittedBy: GovernanceIdentity;
  policyNote: string;
  /** The approval policy the request matched, which set the levels below. */
  policyId: string;
  hops: ApprovalHop[];
  /** When the grant landed in the target system. Omit while the line is still moving. */
  provisionedAt?: string;
  /** A role whose entitlements did not all land: how each of those stands, by entitlement id. */
  grantStates?: Record<string, Pick<RoleGrant, 'state' | 'at' | 'reason' | 'attempts'>>;
  /** The connector refused the grant: the line was approved but the access never landed. */
  provisioningFailure?: ProvisioningFailure;
}): GovernanceRequestItem {
  const settled =
    spec.hops.length > 0 &&
    spec.hops.every((h) => h.decision === 'approved' || h.decision === 'rejected');
  const approvalStartedAt = after(spec.submittedAt, 26);
  const approvalClosedAt = settled ? spec.hops[spec.hops.length - 1].decidedAt : undefined;
  const currentStage: LifecycleStageId = settled ? 'provisioning' : 'approval';

  return {
    id: spec.id,
    resourceType: spec.resourceType,
    resourceName: spec.resourceName,
    resourceDetail: spec.resourceDetail,
    appName: spec.appName,
    appType: spec.appType,
    riskScore: spec.riskScore,
    sodConflict: spec.sodConflict ?? false,
    sodSummary: spec.sodSummary,
    slaDueAt: spec.slaDueAt,
    currentStage,
    failure: spec.provisioningFailure,
    grants:
      spec.resourceType === 'role'
        ? ROLE_GRANTS[spec.resourceName]?.map((g) => ({ ...g, ...(spec.grantStates && { state: 'done' as const, at: spec.provisionedAt }), ...spec.grantStates?.[g.id] }))
        : undefined,
    provisioningAttempts: spec.provisioningFailure ? 3 : spec.provisionedAt ? 1 : undefined,
    stages: stages({
      submission: {
        id: 'submission',
        state: 'done',
        startedAt: spec.submittedAt,
        completedAt: after(spec.submittedAt, 8),
        actor: spec.submittedBy,
      },
      policy: {
        id: 'policy',
        state: 'done',
        startedAt: after(spec.submittedAt, 8),
        completedAt: approvalStartedAt,
        note: spec.policyNote,
        policyId: spec.policyId,
      },
      approval: {
        id: 'approval',
        state: settled ? 'done' : 'current',
        startedAt: approvalStartedAt,
        completedAt: approvalClosedAt,
        hops: spec.hops.map(underPolicy),
      },
      provisioning: spec.provisioningFailure
        ? {
            id: 'provisioning',
            state: 'failed',
            startedAt: approvalClosedAt,
            note: spec.provisioningFailure.message,
          }
        : spec.grantStates
        ? {
            id: 'provisioning',
            state: Object.values(spec.grantStates).some((g) => g.state === 'failed') ? 'failed' : 'current',
            startedAt: approvalClosedAt,
            completedAt: undefined,
          }
        : spec.provisionedAt
        ? {
            id: 'provisioning',
            state: 'done',
            startedAt: approvalClosedAt,
            completedAt: spec.provisionedAt,
          }
        : settled
          ? { id: 'provisioning', state: 'current', startedAt: approvalClosedAt }
          : { id: 'provisioning', state: 'pending' },
    }),
  };
}

/**
 * A request built from its lines.
 *
 * The lead line is the one still furthest back, and the request wears its stages: a cart is
 * only as far along as the line holding it up, and the header claiming "Provisioning" while
 * a line sits unapproved is the summary contradicting the list under it.
 */
function request(spec: {
  id: string;
  requester: GovernanceIdentity;
  target: GovernanceIdentity;
  origin: GovernanceRequest['origin'];
  submittedAt: string;
  businessJustification: string;
  attachments?: FileAttachment[];
  closedAt?: string;
  autoEscalate?: boolean;
  items: [GovernanceRequestItem, ...GovernanceRequestItem[]];
  audit: AuditEvent[];
}): GovernanceRequest {
  const lead = spec.items[0];
  return {
    id: spec.id,
    reference: spec.id.replace('rg-', 'RG-'),
    resourceType: lead.resourceType,
    resourceName: lead.resourceName,
    resourceDetail: lead.resourceDetail,
    appName: lead.appName,
    appType: lead.appType,
    requester: spec.requester,
    target: spec.target,
    origin: spec.origin,
    riskScore: Math.max(...spec.items.map((i) => i.riskScore ?? 0)),
    sodConflict: spec.items.some((i) => i.sodConflict),
    sodSummary: spec.items.find((i) => i.sodSummary)?.sodSummary,
    submittedAt: spec.submittedAt,
    businessJustification: spec.businessJustification,
    attachments: spec.attachments,
    slaDueAt: lead.slaDueAt ?? spec.submittedAt,
    closedAt: spec.closedAt,
    currentStage: lead.currentStage ?? 'approval',
    stages: lead.stages ?? [],
    autoEscalate: spec.autoEscalate ?? false,
    audit: spec.audit,
    items: spec.items,
  };
}

// ---- applications ------------------------------------------------------

const rg2401 = request({
  id: 'rg-2401',
  requester: ananya,
  target: ananya,
  origin: 'end_user',
  submittedAt: '2026-09-10T09:05:00.000Z',
  businessJustification:
    'Taking over the revenue reporting pack this quarter. I need the CRM and the warehouse together — the pack joins pipeline data to the billing extract, and reading one without the other tells me nothing.',
  audit: [
    audit('a-2401-4', '2026-09-11T09:20:00.000Z', 'Connector', 'Provisioning failed', 'Snowflake account was not created: the connector timed out.'),
    audit('a-2401-3', '2026-09-11T09:15:00.000Z', 'David Chen', 'Level approved', 'Snowflake — application owner.'),
    audit('a-2401-2', '2026-09-10T11:40:00.000Z', 'Mohammed Ali', 'Level approved', 'Manager approved both lines.'),
    audit('a-2401-1', '2026-09-10T09:05:00.000Z', 'Ananya Patel', 'Request submitted', 'Salesforce and Snowflake for Ananya Patel.'),
  ],
  items: [
    line({
      id: 'rg-2401-salesforce',
      resourceType: 'application',
      resourceName: 'Salesforce',
      resourceDetail: 'Production org access to the pipeline and forecast objects, including opportunity edits and quarterly forecast submissions for the sales team.',
      appName: 'Salesforce',
      appType: 'Salesforce',
      riskScore: 72,
      // Three days from the manager's answer.
      slaDueAt: '2026-09-13T11:40:00.000Z',
      submittedAt: '2026-09-10T09:05:00.000Z',
      submittedBy: ananya,
      policyNote: 'High risk. No SoD conflict against the finance policy pack.',
      policyId: 'ap-finance-apps',
      hops: [
        level(
          'hop-2401-sf-1',
          'Manager',
          approvedBy(
            mohammed,
            '2026-09-10T11:40:00.000Z',
            'Ananya owns the revenue pack this quarter. Production org only, no admin objects.',
          ),
        ),
        // Two owners, either of whom can clear it — and neither has yet, which is the
        // state a rail card has to read as "waiting on someone", not "half done".
        {
          ...groupLevel({
            id: 'hop-2401-sf-2',
            label: 'Application Owner',
            rule: 'anyOne',
            approvers: [waitingOn(david), waitingOn(marcus)],
          }),
          slaHours: 72,
          afterExpiry: 'autoReject',
        },
      ],
    }),
    line({
      id: 'rg-2401-snowflake',
      resourceType: 'application',
      resourceName: 'Snowflake',
      resourceDetail: 'Analytics warehouse REPORTING role with read access to curated finance and product schemas, used for dashboards and scheduled reports.',
      appName: 'Snowflake',
      appType: 'Snowflake',
      riskScore: 44,
      slaDueAt: '2026-09-15T17:00:00.000Z',
      submittedAt: '2026-09-10T09:05:00.000Z',
      submittedBy: ananya,
      policyNote: 'Medium risk. Read-only warehouse role.',
      policyId: 'ap-joiner-access',
      hops: [
        level('hop-2401-sn-1', 'Manager', approvedBy(mohammed, '2026-09-10T11:42:00.000Z', 'Same pack, same quarter.')),
        level(
          'hop-2401-sn-2',
          'Application Owner',
          approvedBy(david, '2026-09-11T09:15:00.000Z', 'REPORTING role only. No warehouse resize rights.'),
        ),
      ],
      provisioningFailure: {
        httpStatus: 504,
        code: 'gateway_timeout',
        connector: 'Webhook',
        target: 'Snowflake · acme-analytics',
        message: 'The Snowflake connector timed out after 30 seconds while creating the ananya.patel account. The warehouse did not respond.',
        payload: '{ "name": "ananya.patel", "default_role": "REPORTING" }',
        occurredAt: '2026-09-11T09:20:00.000Z',
      },
    }),
  ],
});

const rg2402 = request({
  id: 'rg-2402',
  requester: leila,
  target: jessica,
  origin: 'joiner',
  submittedAt: '2026-08-26T08:30:00.000Z',
  businessJustification:
    'Day-one tooling for Jessica, starting Monday on the design team. Standard joiner bundle for the role.',
  audit: [
    audit('a-2402-4', '2026-08-28T15:12:00.000Z', 'Connector', 'Provisioning failed', 'Slack account was not created: a deactivated account already uses the username.'),
    audit('a-2402-3', '2026-08-27T10:35:00.000Z', 'Connector', 'Provisioning complete', 'Google Workspace account created.'),
    audit('a-2402-2', '2026-08-27T10:30:00.000Z', 'Marcus Webb', 'Level approved', 'IT Operations cleared the joiner bundle.'),
    audit('a-2402-1', '2026-08-26T08:30:00.000Z', 'Leila Hassan', 'Request submitted', 'Google Workspace and Slack for Jessica Liu.'),
  ],
  items: [
    line({
      id: 'rg-2402-workspace',
      resourceType: 'application',
      resourceName: 'Google Workspace',
      resourceDetail: 'Mail, calendar and shared drive for day-to-day collaboration, including access to team drives and company-wide calendar resources.',
      appName: 'Google Workspace',
      appType: 'Google Workspace',
      riskScore: 28,
      slaDueAt: '2026-08-31T17:00:00.000Z',
      submittedAt: '2026-08-26T08:30:00.000Z',
      submittedBy: leila,
      policyNote: 'Low risk. Matches the design joiner profile.',
      policyId: 'ap-joiner-access',
      hops: [
        level('hop-2402-gw-1', 'Manager', approvedBy(mohammed, '2026-08-26T12:05:00.000Z', 'Standard joiner bundle.')),
        level(
          'hop-2402-gw-2',
          'IT Operations',
          approvedBy(
            marcus,
            '2026-08-27T10:30:00.000Z',
            'License assigned from the design pool. Mailbox set up ahead of Monday.',
            [evidence('att-2402-1', 'joiner-checklist-jliu.pdf', 31400, '2026-08-27T10:28:00.000Z')],
          ),
        ),
      ],
      provisionedAt: '2026-08-27T10:35:00.000Z',
    }),
    line({
      id: 'rg-2402-slack',
      resourceType: 'application',
      resourceName: 'Slack',
      resourceDetail: 'Workspace member with access to public channels, direct messages and shared channels with approved partner organizations.',
      appName: 'Slack',
      appType: 'Slack',
      riskScore: 18,
      slaDueAt: '2026-08-31T17:00:00.000Z',
      submittedAt: '2026-08-26T08:30:00.000Z',
      submittedBy: leila,
      policyNote: 'Low risk. Auto-approved profile, manager confirmation only.',
      policyId: 'ap-joiner-access',
      hops: [level('hop-2402-sl-1', 'Manager', approvedBy(mohammed, '2026-08-26T12:06:00.000Z', 'Same bundle.'))],
      provisioningFailure: {
        httpStatus: 409,
        code: 'user_exists',
        connector: 'SCIM',
        target: 'Slack · acme-workspace',
        message: 'Slack already has a deactivated account for jessica.liu, so SCIM could not create a new one. Reactivate it in Slack, or remove it first.',
        payload: '{ "userName": "jessica.liu", "active": true }',
        occurredAt: '2026-08-28T15:12:00.000Z',
      },
    }),
  ],
});

// ---- entitlements ------------------------------------------------------

const rg2403 = request({
  id: 'rg-2403',
  requester: noah,
  target: noah,
  origin: 'end_user',
  submittedAt: '2026-09-07T09:40:00.000Z',
  businessJustification:
    'Covering the vendor payment runs for the September close while Priya is on leave. The conflicting Vendor Maintain access on my account is already queued for removal on the 30th.',
  attachments: [evidence('att-2403-req-1', 'close-calendar-september.pdf', 52100, '2026-09-07T09:38:00.000Z')],
  audit: [
    audit('a-2403-4', '2026-09-09T11:15:00.000Z', 'Priya Shah', 'Level approved', 'Finance exception board — 1 of 2 required approvals.'),
    audit('a-2403-3', '2026-09-08T10:20:00.000Z', 'Elena Vasquez', 'Level approved', 'Security review cleared under any-one-of-two.'),
    audit('a-2403-2', '2026-09-07T13:05:00.000Z', 'Mohammed Ali', 'Level approved', 'Manager approved for the September close.'),
    audit('a-2403-1', '2026-09-07T09:40:00.000Z', 'Noah Okonkwo', 'Request submitted', 'Payment Release and Bank Master Data on SAP S/4HANA Finance.'),
  ],
  items: [
    line({
      id: 'rg-2403-payment-release',
      resourceType: 'entitlement',
      resourceName: 'Payment Release',
      resourceDetail: 'Release outgoing vendor payments from the payment run after approval, including urgent same-day transfers above the standard limit.',
      appName: 'SAP S/4HANA Finance',
      appType: 'SAP',
      riskScore: 85,
      sodConflict: true,
      sodSummary: 'Conflicts with Vendor Maintain, already held on the same account.',
      // The exception board's SLA ended on the 11th with one of two approvals in, and the
      // policy's rule for that level is Auto Reject: the line closed as rejected.
      slaDueAt: '2026-09-11T10:20:00.000Z',
      submittedAt: '2026-09-07T09:40:00.000Z',
      submittedBy: noah,
      policyNote: 'SoD conflict with Vendor Maintain. Routed to the finance exception chain.',
      policyId: 'ap-finance-apps',
      hops: [
        level(
          'hop-2403-pr-1',
          'Manager',
          approvedBy(mohammed, '2026-09-07T13:05:00.000Z', 'Needed for the September close. Time-boxed to the 30th.'),
        ),
        // Closed on the first answer, with the second person kept — "No longer required"
        // is a fact about the ask, and dropping Amelia would hide that she was asked.
        groupLevel({
          id: 'hop-2403-pr-2',
          label: 'Security Review',
          rule: 'anyOne',
          closedAt: '2026-09-08T10:20:00.000Z',
          approvers: [
            approvedBy(
              elena,
              '2026-09-08T10:20:00.000Z',
              'Compensating control agreed: Vendor Maintain is removed on 30 Sep and the pair is monitored until then.',
              [evidence('att-2403-1', 'compensating-control.pdf', 58900, '2026-09-08T10:18:00.000Z')],
            ),
            passedOver(amelia),
          ],
        }),
        {
          ...groupLevel({
            id: 'hop-2403-pr-3',
            label: 'Finance Exception Board',
            rule: 'threshold',
            requiredApprovals: 2,
            approvers: [
              approvedBy(
                priya,
                '2026-09-09T11:15:00.000Z',
                'Satisfied with the removal date. Please confirm the payment ceiling stays at the current limit.',
              ),
              waitingOn(david),
              waitingOn(marcus),
            ],
          }),
          afterExpiry: 'autoReject',
        },
      ],
    }),
    line({
      id: 'rg-2403-bank-master',
      resourceType: 'entitlement',
      resourceName: 'Bank Master Data',
      resourceDetail: 'Create and change vendor bank details, including account numbers and routing codes that the payment run sends money to.',
      appName: 'SAP S/4HANA Finance',
      appType: 'SAP',
      riskScore: 64,
      slaDueAt: '2026-09-13T11:20:00.000Z',
      submittedAt: '2026-09-07T09:40:00.000Z',
      submittedBy: noah,
      policyNote: 'High risk. No conflict on this line.',
      policyId: 'ap-privileged',
      hops: [
        // The long chain in the store: six levels already answered and one still asking, so the
        // canvas has a run of middle levels to fold between the policy and the open level.
        level('hop-2403-bm-1', 'Manager', approvedBy(mohammed, '2026-09-07T13:06:00.000Z', 'Same close, same window.')),
        level('hop-2403-bm-2', 'Application Owner', approvedBy(david, '2026-09-07T15:30:00.000Z', 'Scoped to the vendor bank fields only.')),
        level('hop-2403-bm-3', 'Data Owner', approvedBy(priya, '2026-09-08T09:10:00.000Z', 'Bank data changes stay under dual control.')),
        groupLevel({
          id: 'hop-2403-bm-4',
          label: 'Treasury Review',
          rule: 'anyOne',
          closedAt: '2026-09-08T14:45:00.000Z',
          approvers: [approvedBy(marcus, '2026-09-08T14:45:00.000Z', 'Payment ceiling unchanged.'), passedOver(amelia)],
        }),
        level('hop-2403-bm-5', 'HR Verification', approvedBy(leila, '2026-09-09T10:05:00.000Z', 'Leave cover for Priya confirmed until 30 Sep.')),
        level('hop-2403-bm-6', 'Compliance Review', approvedBy(amelia, '2026-09-10T11:20:00.000Z', 'Time-boxed grant with removal on 30 Sep.')),
        // Its rule is Auto Approve: when the SLA ended the line went on to provisioning.
        { ...level('hop-2403-bm-7', 'Security Review', waitingOn(elena)), slaHours: 72, afterExpiry: 'autoApprove' },
      ],
    }),
  ],
});

const rg2404 = request({
  id: 'rg-2404',
  requester: jessica,
  target: jessica,
  origin: 'end_user',
  submittedAt: '2026-08-31T07:22:00.000Z',
  businessJustification:
    'Picking up the release rota for the onboarding service from September. I need to push branches and to ship the builds I cut.',
  audit: [
    audit('a-2404-5', '2026-09-02T16:40:00.000Z', 'Connector', 'Provisioning failed', 'PROD_DEPLOY was not granted on GitHub: the connector token lacks the admin:org scope.'),
    audit('a-2404-4', '2026-08-31T10:20:00.000Z', 'Connector', 'Provisioning complete', 'Write granted on GitHub.'),
    audit('a-2404-3', '2026-09-02T14:05:00.000Z', 'Marcus Webb', 'Level approved', 'Release board — second of two required approvals.'),
    audit('a-2404-2', '2026-09-01T09:30:00.000Z', 'David Chen', 'Level approved', 'Release board — first of two required approvals.'),
    audit('a-2404-1', '2026-08-31T07:22:00.000Z', 'Jessica Liu', 'Request submitted', 'PROD_DEPLOY and Write on GitHub.'),
  ],
  items: [
    line({
      id: 'rg-2404-prod-deploy',
      resourceType: 'entitlement',
      resourceName: 'PROD_DEPLOY',
      resourceDetail: 'Ship production releases through the deployment pipeline, including approving the final promotion from staging to production.',
      appName: 'GitHub',
      appType: 'GitHub',
      riskScore: 67,
      slaDueAt: '2026-09-04T17:00:00.000Z',
      submittedAt: '2026-08-31T07:22:00.000Z',
      submittedBy: jessica,
      policyNote: 'High risk. Cleared against the GitHub production policy pack.',
      policyId: 'ap-privileged',
      hops: [
        level(
          'hop-2404-pd-1',
          'Manager',
          approvedBy(mohammed, '2026-08-31T10:15:00.000Z', 'Jessica takes the release rota from 1 Sep.'),
        ),
        // Both must answer, and they did so a day apart — which is exactly the case a
        // single timestamp at the top of a level could not tell the truth about.
        groupLevel({
          id: 'hop-2404-pd-2',
          label: 'Release Board',
          rule: 'all',
          closedAt: '2026-09-02T14:05:00.000Z',
          approvers: [
            approvedBy(
              david,
              '2026-09-01T09:30:00.000Z',
              'Scoped to the onboarding service repositories. Payments stays out of it.',
              [evidence('att-2404-1', 'release-scope-onboarding.pdf', 47300, '2026-09-01T09:28:00.000Z')],
            ),
            approvedBy(
              marcus,
              '2026-09-02T14:05:00.000Z',
              'Deploy window and rollback runbook confirmed with the on-call rota.',
            ),
          ],
        }),
      ],
      provisioningFailure: {
        httpStatus: 403,
        code: 'insufficient_scope',
        connector: 'SCIM',
        target: 'GitHub · acme-engineering',
        message: 'The GitHub connector token lacks the admin:org scope needed to add jessica.liu to the prod-deployers team.',
        payload: '{ "op": "add", "path": "members", "value": [{ "value": "jessica.liu" }] }',
        occurredAt: '2026-09-02T16:40:00.000Z',
      },
    }),
    line({
      id: 'rg-2404-write',
      resourceType: 'entitlement',
      resourceName: 'Write',
      resourceDetail: 'Push to repositories and open pull requests on the team projects, without permission to merge into protected branches.',
      appName: 'GitHub',
      appType: 'GitHub',
      riskScore: 45,
      slaDueAt: '2026-09-04T17:00:00.000Z',
      submittedAt: '2026-08-31T07:22:00.000Z',
      submittedBy: jessica,
      policyNote: 'Medium risk. Standard for the engineering profile.',
      policyId: 'ap-joiner-access',
      hops: [
        level('hop-2404-wr-1', 'Manager', approvedBy(mohammed, '2026-08-31T10:16:00.000Z', 'Same rota.')),
      ],
      provisionedAt: '2026-08-31T10:20:00.000Z',
    }),
  ],
});

// ---- technical roles ---------------------------------------------------
// No `appName`: a technical role bundles access that can span applications, so naming one
// of them would claim a scope the role does not have.

const rg2405 = request({
  id: 'rg-2405',
  requester: priya,
  target: ananya,
  origin: 'manager',
  submittedAt: '2026-09-11T08:00:00.000Z',
  businessJustification:
    'Ananya is taking over identity administration while the platform team is reorganised. She needs the administrator role, the engineering baseline that goes under it, and the tools the team uses to handle changes and incidents.',
  audit: [
    audit('a-2405-4', '2026-09-12T09:45:00.000Z', 'Elena Vasquez', 'Level approved', 'Security board — 1 of 2 required approvals.'),
    audit('a-2405-3', '2026-09-11T10:26:00.000Z', 'Connector', 'Provisioning complete', 'Engineering Baseline and 11 other items granted.'),
    audit('a-2405-2', '2026-09-11T10:20:00.000Z', 'Mohammed Ali', 'Level approved', 'Manager approved all 13 items.'),
    audit('a-2405-1', '2026-09-11T08:00:00.000Z', 'Priya Shah', 'Request submitted', 'IAM Administrator, Engineering Baseline and 11 other items for Ananya Patel.'),
  ],
  items: [
    line({
      id: 'rg-2405-iam-admin',
      resourceType: 'role',
      resourceName: 'IAM Administrator',
      resourceDetail: 'Manage identities, roles and access policies across the directory, including creating administrators and changing sign-in rules.',
      riskScore: 88,
      // The board's SLA ended a few hours ago; its rule opens the SLA Breached path.
      slaDueAt: '2026-09-13T10:20:00.000Z',
      submittedAt: '2026-09-11T08:00:00.000Z',
      submittedBy: priya,
      policyNote: 'Critical risk. Routed to the security board under the privileged-role policy.',
      policyId: 'ap-privileged',
      hops: [
        level(
          'hop-2405-iam-1',
          'Manager',
          approvedBy(mohammed, '2026-09-11T10:20:00.000Z', 'Agreed as part of the platform handover.'),
        ),
        // Majority of three: two answers close it, one is in. The board is still asking.
        {
          ...groupLevel({
            id: 'hop-2405-iam-2',
            label: 'Security Board',
            rule: 'majority',
            approvers: [
              approvedBy(
                elena,
                '2026-09-12T09:45:00.000Z',
                'Hardware key already enforced on the account. Re-attest at the Q4 certification.',
              ),
              waitingOn(david),
              waitingOn(marcus),
            ],
          }),
          slaHours: 48,
          afterExpiry: 'createBranch',
          breachPath: { label: 'Security Escalation', approver: amelia, slaHours: 48, afterExpiry: 'autoReject' },
        },
      ],
    }),
    line({
      id: 'rg-2405-eng-baseline',
      resourceType: 'role',
      resourceName: 'Engineering Baseline',
      resourceDetail: 'Baseline engineering access to repositories, CI pipelines and the internal docs wiki that every engineer receives on joining.',
      riskScore: 24,
      slaDueAt: '2026-09-16T12:00:00.000Z',
      submittedAt: '2026-09-11T08:00:00.000Z',
      submittedBy: priya,
      policyNote: 'Low risk. Baseline role for the engineering profile.',
      policyId: 'ap-joiner-access',
      hops: [
        level('hop-2405-eb-1', 'Manager', approvedBy(mohammed, '2026-09-11T10:21:00.000Z', 'Baseline goes with the role.')),
      ],
      provisionedAt: '2026-09-11T10:26:00.000Z',
    }),
    line({
      id: 'rg-2405-itsm',
      resourceType: 'role',
      resourceName: 'ITSM Operations',
      resourceDetail: 'Approve changes and fulfill service requests in the IT service desk, including work assigned to the identity team.',
      riskScore: 44,
      slaDueAt: '2026-09-16T12:00:00.000Z',
      submittedAt: '2026-09-11T08:00:00.000Z',
      submittedBy: priya,
      policyNote: 'Medium risk. Standard for the platform team.',
      policyId: 'ap-joiner-access',
      hops: [
        level('hop-2405-itsm-1', 'Manager', approvedBy(mohammed, '2026-09-11T10:22:00.000Z', 'Needed for identity change requests.')),
      ],
      provisionedAt: '2026-09-11T10:26:00.000Z',
    }),
    line({
      id: 'rg-2405-devops',
      resourceType: 'role',
      resourceName: 'DevOps Access',
      resourceDetail: 'Run delivery pipelines and manage the infrastructure that the identity services are deployed on.',
      riskScore: 74,
      slaDueAt: '2026-09-16T12:00:00.000Z',
      submittedAt: '2026-09-11T08:00:00.000Z',
      submittedBy: priya,
      policyNote: 'High risk. Standard for the platform team.',
      policyId: 'ap-joiner-access',
      hops: [
        level('hop-2405-devops-1', 'Manager', approvedBy(mohammed, '2026-09-11T10:23:00.000Z', 'Same access as the rest of the team.')),
      ],
      provisionedAt: '2026-09-11T10:26:00.000Z',
    }),
    line({
      id: 'rg-2405-gh-write',
      resourceType: 'role',
      resourceName: 'Source Code Contributor',
      resourceDetail: 'Push to repositories and open pull requests on the team projects, without permission to merge into protected branches.',
      riskScore: 45,
      slaDueAt: '2026-09-16T12:00:00.000Z',
      submittedAt: '2026-09-11T08:00:00.000Z',
      submittedBy: priya,
      policyNote: 'Medium risk. Standard for the engineering profile.',
      policyId: 'ap-joiner-access',
      hops: [
        level('hop-2405-gh-write-1', 'Manager', approvedBy(mohammed, '2026-09-11T10:24:00.000Z', 'Needed for the policy repository.')),
      ],
      provisionedAt: '2026-09-11T10:26:00.000Z',
    }),
    line({
      id: 'rg-2405-data',
      resourceType: 'role',
      resourceName: 'Data Platform',
      resourceDetail: 'Query the data warehouse and open the reporting tools the platform team uses for access reviews.',
      riskScore: 56,
      slaDueAt: '2026-09-16T12:00:00.000Z',
      submittedAt: '2026-09-11T08:00:00.000Z',
      submittedBy: priya,
      policyNote: 'Medium risk. Standard for the platform team.',
      policyId: 'ap-joiner-access',
      hops: [
        level('hop-2405-data-1', 'Manager', approvedBy(mohammed, '2026-09-11T10:24:00.000Z', 'Needed for access reporting.')),
      ],
      provisionedAt: '2026-09-11T10:26:00.000Z',
    }),
    line({
      id: 'rg-2405-analytics',
      resourceType: 'role',
      resourceName: 'Analytics Platform',
      resourceDetail: 'Manage the warehouse and publish curated datasets for the reports other teams rely on.',
      riskScore: 52,
      slaDueAt: '2026-09-16T12:00:00.000Z',
      submittedAt: '2026-09-11T08:00:00.000Z',
      submittedBy: priya,
      policyNote: 'Medium risk. Standard for the platform team.',
      policyId: 'ap-joiner-access',
      hops: [
        level('hop-2405-analytics-1', 'Manager', approvedBy(mohammed, '2026-09-11T10:24:00.000Z', 'Needed for access reporting.')),
      ],
      provisionedAt: '2026-09-11T10:26:00.000Z',
    }),
    line({
      id: 'rg-2405-aws-ro',
      resourceType: 'role',
      resourceName: 'Cloud Viewer',
      resourceDetail: 'View resources and settings in every AWS account, without permission to change anything.',
      riskScore: 22,
      slaDueAt: '2026-09-16T12:00:00.000Z',
      submittedAt: '2026-09-11T08:00:00.000Z',
      submittedBy: priya,
      policyNote: 'Low risk. Standard for the platform team.',
      policyId: 'ap-joiner-access',
      hops: [
        level('hop-2405-aws-ro-1', 'Manager', approvedBy(mohammed, '2026-09-11T10:25:00.000Z', 'View only.')),
      ],
      provisionedAt: '2026-09-11T10:26:00.000Z',
    }),
    line({
      id: 'rg-2405-snow-change',
      resourceType: 'role',
      resourceName: 'Change Management',
      resourceDetail: 'Approve normal and emergency change requests raised against identity services.',
      riskScore: 54,
      slaDueAt: '2026-09-16T12:00:00.000Z',
      submittedAt: '2026-09-11T08:00:00.000Z',
      submittedBy: priya,
      policyNote: 'Medium risk. Standard for the platform team.',
      policyId: 'ap-joiner-access',
      hops: [
        level('hop-2405-snow-change-1', 'Manager', approvedBy(mohammed, '2026-09-11T10:25:00.000Z', 'Takes over approvals from the previous lead.')),
      ],
      provisionedAt: '2026-09-11T10:26:00.000Z',
    }),
    line({
      id: 'rg-2405-snow-fulfiller',
      resourceType: 'role',
      resourceName: 'Service Desk Support',
      resourceDetail: 'Work on and resolve service tickets assigned to the identity team.',
      riskScore: 28,
      slaDueAt: '2026-09-16T12:00:00.000Z',
      submittedAt: '2026-09-11T08:00:00.000Z',
      submittedBy: priya,
      policyNote: 'Low risk. Standard for the platform team.',
      policyId: 'ap-joiner-access',
      hops: [
        level('hop-2405-snow-fulfiller-1', 'Manager', approvedBy(mohammed, '2026-09-11T10:25:00.000Z', 'Same access as the rest of the team.')),
      ],
      provisionedAt: '2026-09-11T10:26:00.000Z',
    }),
    line({
      id: 'rg-2405-jira-project',
      resourceType: 'role',
      resourceName: 'Project Administration',
      resourceDetail: 'Set up workflows and boards for the identity project.',
      riskScore: 38,
      slaDueAt: '2026-09-16T12:00:00.000Z',
      submittedAt: '2026-09-11T08:00:00.000Z',
      submittedBy: priya,
      policyNote: 'Medium risk. Standard for the platform team.',
      policyId: 'ap-joiner-access',
      hops: [
        level('hop-2405-jira-project-1', 'Manager', approvedBy(mohammed, '2026-09-11T10:25:00.000Z', 'Ananya will run the project board.')),
      ],
      provisionedAt: '2026-09-11T10:26:00.000Z',
    }),
    line({
      id: 'rg-2405-jira-contrib',
      resourceType: 'role',
      resourceName: 'Project Contributor',
      resourceDetail: 'Create issues, comment on them and move them through the workflow.',
      riskScore: 12,
      slaDueAt: '2026-09-16T12:00:00.000Z',
      submittedAt: '2026-09-11T08:00:00.000Z',
      submittedBy: priya,
      policyNote: 'Low risk. Standard for the platform team.',
      policyId: 'ap-joiner-access',
      hops: [
        level('hop-2405-jira-contrib-1', 'Manager', approvedBy(mohammed, '2026-09-11T10:25:00.000Z', 'Same access as the rest of the team.')),
      ],
      provisionedAt: '2026-09-11T10:26:00.000Z',
    }),
    line({
      id: 'rg-2405-gh-maintain',
      resourceType: 'role',
      resourceName: 'Repository Management',
      resourceDetail: 'Manage repository settings and releases without full administrator rights.',
      riskScore: 52,
      slaDueAt: '2026-09-16T12:00:00.000Z',
      submittedAt: '2026-09-11T08:00:00.000Z',
      submittedBy: priya,
      policyNote: 'Medium risk. Standard for the platform team.',
      policyId: 'ap-joiner-access',
      hops: [
        level('hop-2405-gh-maintain-1', 'Manager', approvedBy(mohammed, '2026-09-11T10:25:00.000Z', 'Needed for the policy repository.')),
      ],
      provisionedAt: '2026-09-11T10:26:00.000Z',
    }),
  ],
});

const rg2406 = request({
  id: 'rg-2406',
  requester: marcus,
  target: marcus,
  origin: 'end_user',
  submittedAt: '2026-08-24T08:15:00.000Z',
  businessJustification:
    'Taking over the production on-call rotation from 1 Sep. I need administrator access to run the quarterly failover drills and to clear incidents out of hours without waking a second person.',
  attachments: [
    evidence('att-2406-req-1', 'on-call-handover.pdf', 73200, '2026-08-24T08:12:00.000Z'),
    evidence('att-2406-req-2', 'failover-drill-plan.pdf', 39100, '2026-08-24T08:13:00.000Z'),
  ],
  audit: [
    audit('a-2406-5', '2026-08-27T10:05:00.000Z', 'Connector', 'Provisioning complete', 'Production Administrator granted.'),
    audit('a-2406-4', '2026-08-27T09:48:00.000Z', 'Priya Shah', 'Level approved', 'IT Operations — final level.'),
    audit('a-2406-3', '2026-08-26T16:40:00.000Z', 'Elena Vasquez', 'Level approved', 'Security cleared with session recording.'),
    audit('a-2406-6', '2026-08-25T15:34:00.000Z', 'Connector', 'Provisioning failed', 'SRE On-Call: 5 of 10 entitlements granted, 3 failed and 2 are pending.'),
    audit('a-2406-2', '2026-08-25T14:05:00.000Z', 'David Chen', 'Level approved', 'Application owner scoped to the payments boundary.'),
    audit('a-2406-1', '2026-08-24T08:15:00.000Z', 'Marcus Webb', 'Request submitted', 'Production Administrator and SRE On-Call.'),
  ],
  items: [
    line({
      id: 'rg-2406-prod-admin',
      resourceType: 'role',
      resourceName: 'Production Administrator',
      resourceDetail: 'Administer production cloud accounts and run failover drills, including changing network settings and restoring databases from backups.',
      riskScore: 91,
      slaDueAt: '2026-08-31T17:00:00.000Z',
      submittedAt: '2026-08-24T08:15:00.000Z',
      submittedBy: marcus,
      policyNote: 'Critical risk. Four-level chain under the privileged-role policy.',
      policyId: 'ap-privileged',
      // The long chain: four levels, each one person. What a completed audit trail looks
      // like when nothing was delegated and nobody was passed over.
      hops: [
        level(
          'hop-2406-pa-1',
          'Manager',
          approvedBy(
            mohammed,
            '2026-08-24T11:30:00.000Z',
            'Marcus is taking over the on-call rotation from 1 Sep and needs production administration to run the failover drills.',
          ),
        ),
        level(
          'hop-2406-pa-2',
          'Application Owner',
          approvedBy(
            david,
            '2026-08-25T14:05:00.000Z',
            'Scoped to the two production accounts in the payments boundary. Sandbox stays out of it.',
            [evidence('att-2406-1', 'aws-account-scope.pdf', 50400, '2026-08-25T14:02:00.000Z')],
          ),
        ),
        level(
          'hop-2406-pa-3',
          'Security',
          approvedBy(
            elena,
            '2026-08-26T16:40:00.000Z',
            'Hardware key enforced on the account and session recording is on. Re-attest at the Q4 certification.',
            [
              evidence('att-2406-2', 'security-review-CHG-5102.pdf', 67300, '2026-08-26T16:36:00.000Z'),
              evidence('att-2406-3', 'session-recording-policy.pdf', 32100, '2026-08-26T16:38:00.000Z'),
            ],
          ),
        ),
        level(
          'hop-2406-pa-4',
          'IT Operations',
          approvedBy(
            priya,
            '2026-08-27T09:48:00.000Z',
            'Break-glass runbook updated and the rotation calendar reflects the handover. Cleared to provision.',
          ),
        ),
      ],
      provisionedAt: '2026-08-27T10:05:00.000Z',
    }),
    line({
      id: 'rg-2406-sre-oncall',
      resourceType: 'role',
      resourceName: 'SRE On-Call',
      resourceDetail: 'On-call paging, incident command and the public status page, used to coordinate responders and post updates during outages.',
      riskScore: 58,
      slaDueAt: '2026-08-31T17:00:00.000Z',
      submittedAt: '2026-08-24T08:15:00.000Z',
      submittedBy: marcus,
      policyNote: 'Medium risk. Paired with the rotation handover.',
      policyId: 'ap-joiner-access',
      hops: [
        level('hop-2406-so-1', 'Manager', approvedBy(mohammed, '2026-08-24T11:31:00.000Z', 'Same handover.')),
        groupLevel({
          id: 'hop-2406-so-2',
          label: 'Operations Review',
          rule: 'all',
          closedAt: '2026-08-25T15:22:00.000Z',
          approvers: [
            approvedBy(priya, '2026-08-25T09:10:00.000Z', 'Rotation calendar updated from 1 Sep.'),
            approvedBy(david, '2026-08-25T15:22:00.000Z', 'Paging routes moved across. Status page access included.'),
          ],
        }),
      ],
      // Ten entitlements: five landed, two wait for a person, three were refused.
      provisionedAt: '2026-08-25T15:30:00.000Z',
      grantStates: {
        'ent-aws-power': { state: 'failed', at: '2026-08-25T15:34:00.000Z', attempts: 3, reason: 'AWS did not respond within 30 seconds.' },
        'ent-gh-maintain': { state: 'failed', at: '2026-08-25T15:33:00.000Z', attempts: 3, reason: 'The GitHub connection does not have permission to change team roles.' },
        'ent-snow-change': { state: 'failed', at: '2026-08-25T15:32:00.000Z', attempts: 3, reason: 'No ServiceNow account was found for this person.' },
        'ent-jira-project': { state: 'pending', at: '2026-08-25T15:30:00.000Z' },
        'ent-okta-ro': { state: 'pending', at: '2026-08-25T15:30:00.000Z' },
      },
    }),
  ],
});

export const requestGovernanceSeed: GovernanceRequest[] = [
  // 30 hours before the owners' SLA ends.
  replayedAt('2026-09-12T05:40:00.000Z', rg2401),
  rg2402,
  rg2403,
  rg2404,
  // Three hours after the security board's SLA ended.
  replayedAt('2026-09-13T13:20:00.000Z', rg2405),
  rg2406,
];
