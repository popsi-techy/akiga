/**
 * Request Governance — admin operations store.
 *
 * This is the IT / Security console for in-flight access requests, not the
 * end-user inbox or the reviewer queue. Rows carry SLA, live stage, SoD, and
 * provisioning exceptions so an admin can monitor and intervene.
 */
import { requestGovernanceSeed } from './request-governance-seed';
import { formatDateTime } from '@/lib/datetime';
import type { FileAttachment } from '@ds/components';
import type { ApproverType } from './automation-types';

export type ResourceType = 'application' | 'entitlement' | 'role';
export type LifecycleStageId = 'submission' | 'policy' | 'approval' | 'provisioning';
export type StageState = 'pending' | 'current' | 'done' | 'failed' | 'skipped';
export type SlaStatus = 'on_track' | 'at_risk' | 'breached' | 'closed';
export type RequestOrigin = 'end_user' | 'manager' | 'joiner' | 'api';
export type NudgeChannel = 'slack' | 'teams' | 'email';
export type TicketSystem = 'jira' | 'servicenow';
export type QuickOpsFilter = 'provisioning_failed' | 'sla_breached' | 'high_risk';

export interface GovernanceIdentity {
  id: string;
  name: string;
  email: string;
  title?: string;
}

/**
 * How a level with more than one approver is satisfied.
 *
 * The same four rules the approval-policy builder offers, by the same names — a level
 * rendered here should be describable in the words the person who configured it chose.
 */
export type LevelCompletionRule = 'all' | 'anyOne' | 'majority' | 'threshold';

/**
 * What the approval policy does when a level's SLA ends without a decision — the same three
 * choices the workflow builder's "After SLA Expiry" offers. A level is therefore never left
 * "overdue": the rule decides it, or routes it down the SLA Breached path.
 */
export type SlaExpiryAction = 'autoApprove' | 'autoReject' | 'createBranch';

export const SLA_EXPIRY_LABEL: Record<SlaExpiryAction, string> = {
  autoApprove: 'Auto Approve',
  autoReject: 'Auto Reject',
  createBranch: 'SLA Breached Path',
};

/** One person's answer at a level. A level may be waiting on several of these at once. */
export interface ApprovalDecision {
  approver: GovernanceIdentity;
  state: StageState;
  decision?: 'approved' | 'rejected' | 'pending';
  decidedAt?: string;
  /** The justification this approver typed with their decision. */
  note?: string;
  /** Evidence they attached to it — a sign-off, a ticket export, a screenshot. */
  attachments?: FileAttachment[];
}

export interface ApprovalHop {
  id: string;
  label: string;
  /**
   * The level's own approver, for a level that has exactly one.
   *
   * Kept alongside `approvers` rather than replaced by it: most levels are one person,
   * and making every seed record wrap that person in a list would be ceremony for the
   * common case. Read through {@link hopApprovers}, never directly.
   */
  approver: GovernanceIdentity;
  state: StageState;
  decidedAt?: string;
  /** The level's outcome, once the completion rule is satisfied. */
  decision?: 'approved' | 'rejected' | 'pending';
  /** The justification the approver typed with the decision. */
  note?: string;
  /** Evidence attached to the decision — a sign-off, a ticket export, a screenshot. */
  attachments?: FileAttachment[];
  /** Present when the level has more than one approver. */
  approvers?: ApprovalDecision[];
  /** How those approvers satisfy the level. Meaningless for a single approver. */
  completionRule?: LevelCompletionRule;
  /** How many must approve under the `threshold` rule. */
  requiredApprovals?: number;
  /** The email that asked this level. Omitted means it was sent when the level opened. */
  notification?: { status: 'sent' | 'failed'; at?: string };
  /** How the policy chose who to ask: the requester's manager, the application's owner, a team. */
  approverType?: ApproverType;
  /** The full time the policy gives this level to decide. */
  slaHours?: number;
  /** The policy's rule for this level's SLA. Omitted means Auto Reject, the builder's default. */
  afterExpiry?: SlaExpiryAction;
  /** The level the SLA Breached path opens, for `createBranch`. */
  breachPath?: { label: string; approver: GovernanceIdentity; slaHours: number; afterExpiry?: 'autoApprove' | 'autoReject' };
  /** Set once the SLA ended without a decision and the rule above was applied. */
  slaExpired?: { at: string; action: SlaExpiryAction };
  /** This level was opened by the SLA Breached path of the level before it. */
  breachBranch?: boolean;
}

/** A level is settled once it has a decision, or its SLA rule has routed it elsewhere. */
export function levelSettled(hop: ApprovalHop): boolean {
  return hop.decision === 'approved' || hop.decision === 'rejected' || Boolean(hop.slaExpired);
}

/** What the SLA rule did to a level, in a sentence, or null when it never fired. */
export function slaOutcomeText(hop: ApprovalHop): string | null {
  if (!hop.slaExpired) return null;
  if (hop.slaExpired.action === 'autoApprove') return 'Auto-approved by the approval policy when the SLA ended without a decision.';
  if (hop.slaExpired.action === 'autoReject') return 'Auto-rejected by the approval policy when the SLA ended without a decision.';
  return 'No decision within the SLA. Routed to the SLA Breached path.';
}

export interface LifecycleStage {
  id: LifecycleStageId;
  state: StageState;
  startedAt?: string;
  completedAt?: string;
  actor?: GovernanceIdentity;
  note?: string;
  /** (policy stage) The approval policy the request matched. */
  policyId?: string;
  hops?: ApprovalHop[];
}

export interface ProvisioningFailure {
  httpStatus: number;
  code: string;
  connector: 'SCIM' | 'Webhook';
  target: string;
  message: string;
  payload: string;
  occurredAt: string;
}

export interface AuditEvent {
  id: string;
  at: string;
  actor: string;
  action: string;
  detail: string;
}

export type GrantState = 'done' | 'failed' | 'pending' | 'running';

/**
 * One entitlement a technical role gives. Each is granted on its own, in its own application, so
 * one can land while another fails.
 */
export interface RoleGrant {
  /** The entitlement's id: unique within the role. */
  id: string;
  name: string;
  appName: string;
  /** Omitted while the entitlement simply follows its line's provisioning stage. */
  state?: GrantState;
  /** When this state was reached. */
  at?: string;
  /** Why it failed, in the reader's words. */
  reason?: string;
  attempts?: number;
  completion?: { at: string; evidence: string; note?: string };
}

/** One catalog thing inside a request — a cart can hold several. */
export interface GovernanceRequestItem {
  id: string;
  resourceType: ResourceType;
  resourceName: string;
  resourceDetail?: string;
  appName?: string;
  appType?: string;
  riskScore?: number;
  sodConflict?: boolean;
  sodSummary?: string;
  currentStage?: LifecycleStageId;
  stages?: LifecycleStage[];
  failure?: ProvisioningFailure;
  /** Connector attempts on the provisioning task. */
  provisioningAttempts?: number;
  /** Set when an administrator made the grant by hand and marked the task completed. */
  provisioningCompletion?: { at: string; evidence: string; note?: string };
  /** A technical role's entitlements, each provisioned by its own task. */
  grants?: RoleGrant[];
  /** When omitted, the request SLA applies to this line. */
  slaDueAt?: string;
}

export interface GovernanceRequest {
  id: string;
  reference: string;
  resourceType: ResourceType;
  resourceName: string;
  resourceDetail?: string;
  appName?: string;
  appType?: string;
  requester: GovernanceIdentity;
  target: GovernanceIdentity;
  origin: RequestOrigin;
  riskScore: number;
  sodConflict: boolean;
  sodSummary?: string;
  submittedAt: string;
  /**
   * Why the requester says they need this, in their own words.
   *
   * On the request rather than on a cart line: a person fills one justification box for
   * the whole basket, and splitting it per line would invent sentences nobody wrote.
   */
  businessJustification?: string;
  /** What the requester filed with the request — a signed approval, a handover note. */
  attachments?: FileAttachment[];
  slaDueAt: string;
  closedAt?: string;
  /** Set when an administrator withdrew the request: nothing still open on it is provisioned. */
  canceled?: { at: string; reason: string };
  currentStage: LifecycleStageId;
  stages: LifecycleStage[];
  failure?: ProvisioningFailure;
  autoEscalate: boolean;
  ticketRef?: string;
  ticketSystem?: TicketSystem;
  proof?: FileAttachment[];
  audit: AuditEvent[];
  /** Cart of resources. When omitted, the top-level resource fields are the only item. */
  items?: GovernanceRequestItem[];
}

export const GOVERNANCE_REVIEWERS: GovernanceIdentity[] = [
  { id: 'u-priya', name: 'Priya Shah', email: 'priya.shah@acme.com', title: 'Access Reviewer' },
  { id: 'u-david', name: 'David Chen', email: 'david.chen@acme.com', title: 'Application Owner' },
  { id: 'u-elena', name: 'Elena Vasquez', email: 'elena.vasquez@acme.com', title: 'Security Analyst' },
  { id: 'u-marcus', name: 'Marcus Webb', email: 'marcus.webb@acme.com', title: 'IT Operations' },
];

export const RESOURCE_TYPE_LABEL: Record<ResourceType, string> = {
  application: 'Application',
  entitlement: 'Entitlement',
  role: 'Technical Role',
};

/** The same nouns over a list of them — a heading, not a tag. */
export const RESOURCE_TYPE_PLURAL: Record<ResourceType, string> = {
  application: 'Applications',
  entitlement: 'Entitlements',
  role: 'Technical Roles',
};

export const STAGE_LABEL: Record<LifecycleStageId, string> = {
  submission: 'Submission',
  policy: 'Policy / SoD Check',
  approval: 'Approval',
  provisioning: 'Provisioning',
};

export const STAGE_SHORT: Record<LifecycleStageId, string> = {
  submission: 'Submit',
  policy: 'Policy',
  approval: 'Approve',
  provisioning: 'Provision',
};

export const LIFECYCLE_ORDER: LifecycleStageId[] = [
  'submission',
  'policy',
  'approval',
  'provisioning',
];

/** The noun printed in the list chip — shorter than `STAGE_LABEL`, not a verb. */
const STAGE_CHIP_NAME: Record<LifecycleStageId, string> = {
  submission: 'Submission',
  policy: 'Policy',
  approval: 'Approval',
  provisioning: 'Provisioning',
};

function approvalHopName(label: string): string {
  if (/approval$/i.test(label)) return label;
  if (label.toLowerCase() === 'application owner') return 'Owner Approval';
  return `${label} Approval`;
}

/**
 * `Stage 2: Policy` — the lifecycle index plus the name a reader can act on.
 *
 * When approval is current and a hop is waiting, the hop is the name
 * (`Stage 3: Owner Approval`) because "Approval" alone does not say who.
 */
export function describeCurrentStage(row: GovernanceRequest): string {
  const n = LIFECYCLE_ORDER.indexOf(row.currentStage) + 1;
  const stage = row.stages.find((s) => s.id === row.currentStage);
  const hop = stage?.hops?.find((h) => h.state === 'current');
  const name = hop ? approvalHopName(hop.label) : STAGE_CHIP_NAME[row.currentStage];
  return `Stage ${n}: ${name}`;
}

export const ORIGIN_LABEL: Record<RequestOrigin, string> = {
  end_user: 'End-user portal',
  manager: 'Manager request',
  joiner: 'Joiner workflow',
  api: 'API',
};

const STORE_KEY = 'iga.requestGovernance.v1';
const SEED_VERSION = 17;

type Store = { version: number; requests: Record<string, GovernanceRequest> };

function seedStore(): Store {
  return {
    version: SEED_VERSION,
    requests: Object.fromEntries(requestGovernanceSeed.map((r) => [r.id, r])),
  };
}

function writeStore(store: Store): Store {
  if (typeof window !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(store));
  return store;
}

/** Apply the policy's SLA rule to one line, as many times as its levels keep expiring. */
function expireLine(row: GovernanceRequest, item: GovernanceRequestItem, now: number): boolean {
  let changed = false;
  for (let guard = 0; guard < 6; guard++) {
    const stages = item.stages;
    const approval = stages?.find((s) => s.id === 'approval');
    const hop = approval?.hops?.find((h) => h.state === 'current');
    if (!stages || !approval || approval.state !== 'current' || !hop || !item.slaDueAt) return changed;
    const due = new Date(item.slaDueAt).getTime();
    if (Number.isNaN(due) || due > now) return changed;

    const at = item.slaDueAt;
    const action: SlaExpiryAction = hop.afterExpiry ?? 'autoReject';
    const branch = action === 'createBranch' ? hop.breachPath : undefined;
    const applied: SlaExpiryAction = action === 'createBranch' && !branch ? 'autoReject' : action;
    hop.slaExpired = { at, action: applied };
    hop.decidedAt = at;
    // Nobody is still asked at this level: the rule answered for them.
    for (const d of hop.approvers ?? []) if (!d.decision || d.decision === 'pending') d.state = 'skipped';
    const prov = stages.find((s) => s.id === 'provisioning');
    let detail: string;
    if (branch) {
      hop.state = 'skipped';
      approval.hops!.push({
        id: `${hop.id}-breach`,
        label: branch.label,
        approver: branch.approver,
        state: 'current',
        decision: 'pending',
        afterExpiry: branch.afterExpiry ?? 'autoReject',
        breachBranch: true,
        approverType: 'user',
        slaHours: branch.slaHours,
      });
      item.slaDueAt = new Date(due + branch.slaHours * 36e5).toISOString();
      detail = `${hop.label} on ${item.resourceName} had no decision within the SLA. Routed to the SLA Breached path: ${branch.label}.`;
    } else {
      const approve = applied === 'autoApprove';
      hop.state = 'done';
      hop.decision = approve ? 'approved' : 'rejected';
      approval.state = 'done';
      approval.completedAt = at;
      if (prov) {
        prov.state = approve ? 'current' : 'skipped';
        if (approve) prov.startedAt = at;
      }
      if (approve) item.currentStage = 'provisioning';
      detail = `${hop.label} on ${item.resourceName} had no decision within the SLA. ${approve ? 'Auto-approved' : 'Auto-rejected'} by the approval policy.`;
    }
    row.audit.unshift({ id: `aud-sla-${hop.id}`, at, actor: 'System', action: 'SLA expired', detail });
    // The request wears its lead line's stages.
    if (row.items?.[0]?.id === item.id) {
      row.stages = structuredClone(stages);
      row.currentStage = item.currentStage ?? row.currentStage;
      row.slaDueAt = item.slaDueAt;
    }
    changed = true;
  }
  return changed;
}

/**
 * The SLA clock, run. Every read sweeps the open lines and applies each expired level's
 * rule, so the store never holds a level that is merely "overdue".
 */
function sweepExpiredSlas(store: Store, now = Date.now()): boolean {
  let changed = false;
  for (const row of Object.values(store.requests)) {
    if (row.closedAt || row.canceled) continue;
    for (const item of row.items ?? []) if (expireLine(row, item, now)) changed = true;
    if (changed && (row.items ?? []).every((i) => itemIsComplete(row, i))) {
      row.closedAt = row.audit[0]?.at ?? new Date(now).toISOString();
    }
  }
  if (changed) for (const row of Object.values(store.requests)) row.audit.sort((a, b) => b.at.localeCompare(a.at));
  return changed;
}

function readStore(): Store {
  if (typeof window === 'undefined') {
    const s = seedStore();
    sweepExpiredSlas(s);
    return s;
  }
  let store: Store;
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Store) : null;
    store = parsed?.requests && parsed.version === SEED_VERSION ? parsed : seedStore();
  } catch {
    store = seedStore();
  }
  sweepExpiredSlas(store);
  return writeStore(store);
}

function mutate(id: string, fn: (row: GovernanceRequest) => GovernanceRequest): GovernanceRequest | null {
  const store = readStore();
  const current = store.requests[id];
  if (!current) return null;
  const next = fn(structuredClone(current));
  store.requests[id] = next;
  writeStore(store);
  return next;
}

function stamp(actor: string, action: string, detail: string): AuditEvent {
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
    actor,
    action,
    detail,
  };
}

const ADMIN = 'Aman Kumar';

export function listGovernanceRequests(): GovernanceRequest[] {
  return Object.values(readStore().requests).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export function getGovernanceRequest(id: string): GovernanceRequest | undefined {
  return readStore().requests[id];
}

function legacyItem(row: GovernanceRequest): GovernanceRequestItem {
  return {
    id: `${row.id}-item`,
    resourceType: row.resourceType,
    resourceName: row.resourceName,
    resourceDetail: row.resourceDetail,
    appName: row.appName,
    appType: row.appType,
    riskScore: row.riskScore,
    sodConflict: row.sodConflict,
    sodSummary: row.sodSummary,
    currentStage: row.currentStage,
    stages: row.stages,
    failure: row.failure,
    slaDueAt: row.slaDueAt,
  };
}

/** Every resource on the request — the cart, or the single legacy resource. */
export function requestItems(row: GovernanceRequest): GovernanceRequestItem[] {
  if (row.items && row.items.length > 0) return row.items;
  return [legacyItem(row)];
}

/**
 * The request's stage list, re-stated for a cart line that is at a different stage.
 *
 * A re-stated stage keeps its identity and its new state and **nothing else**. Everything
 * recorded on the request's copy — the note, the actor, the timestamps, the approval hops
 * — was recorded for the state that stage was in on the request, and for a line that is
 * somewhere else it is not merely missing but wrong: carrying the policy stage's
 * "evaluation in progress" onto a line that has already cleared policy prints "Cleared"
 * over a sentence saying it is still running, and carrying decided hops onto a line that
 * has not reached approval shows decisions nobody made.
 *
 * The cost is a bare stage — the canvas says nothing is recorded — which is the honest
 * reading until the seed gives each cart line its own stage records.
 */
function stagesAlignedTo(row: GovernanceRequest, current: LifecycleStageId): LifecycleStage[] {
  const idx = LIFECYCLE_ORDER.indexOf(current);
  return row.stages.map((s) => {
    const i = LIFECYCLE_ORDER.indexOf(s.id);
    const state: StageState = i < idx ? 'done' : i === idx ? 'current' : 'pending';
    return state === s.state ? s : { id: s.id, state };
  });
}

/** Read the request as if this cart line were the only resource — drawer and stage copy. */
export function viewForItem(row: GovernanceRequest, item: GovernanceRequestItem): GovernanceRequest {
  const currentStage = item.currentStage ?? row.currentStage;
  const sodConflict = item.sodConflict ?? row.sodConflict;
  return {
    ...row,
    resourceType: item.resourceType,
    resourceName: item.resourceName,
    resourceDetail: item.resourceDetail,
    appName: item.appName,
    appType: item.appType,
    riskScore: item.riskScore ?? row.riskScore,
    sodConflict,
    sodSummary: sodConflict ? item.sodSummary ?? row.sodSummary : undefined,
    slaDueAt: item.slaDueAt ?? row.slaDueAt,
    currentStage,
    stages: item.stages ?? (item.currentStage ? stagesAlignedTo(row, currentStage) : row.stages),
    failure: item.failure ?? (item.currentStage && item.currentStage !== row.currentStage ? undefined : row.failure),
  };
}

export function getRequestItem(row: GovernanceRequest, itemId: string): GovernanceRequestItem | undefined {
  return requestItems(row).find((i) => i.id === itemId);
}

function itemIsComplete(row: GovernanceRequest, item: GovernanceRequestItem): boolean {
  if (row.closedAt) return true;
  const view = viewForItem(row, item);
  if (itemRejected(view)) return true;
  return view.stages.find((s) => s.id === 'provisioning')?.state === 'done';
}

/** Whether a line ended on a rejection — by an approver, or by the SLA rule. Nothing is provisioned. */
export function itemRejected(view: GovernanceRequest): boolean {
  return approvalLevels(view).some((h) => h.decision === 'rejected');
}

/** Whether a line's access failed to land: its provisioning stage failed. */
export function itemProvisioningFailed(view: GovernanceRequest): boolean {
  return Boolean(view.failure) || view.stages.some((s) => s.id === 'provisioning' && s.state === 'failed');
}

/**
 * Where the cart's lines stand. `open` is every line not yet settled; it splits into `failed`
 * (provisioning failed, needs an administrator) and `pending` (with approvers, or waiting to
 * be provisioned). There is no "overdue": a level whose SLA ends is decided by the policy's
 * rule — approved, rejected, or routed down the SLA Breached path.
 */
export function cartStatusOf(
  row: GovernanceRequest,
): { open: number; failed: number; pending: number; rejected: number; completed: number; total: number } {
  const items = requestItems(row);
  let failed = 0;
  let pending = 0;
  let rejected = 0;
  for (const item of items) {
    const view = viewForItem(row, item);
    if (itemIsComplete(row, item)) {
      if (itemRejected(view)) rejected++;
      continue;
    }
    if (itemProvisioningFailed(view)) failed++;
    else pending++;
  }
  const open = failed + pending;
  return { open, failed, pending, rejected, completed: items.length - open, total: items.length };
}

/**
 * Whether a request still waits on an approver or on provisioning. One whose provisioning failed
 * does not: its approvals are over, so it is listed as completed and its status chip says it failed.
 */
export function requestIsPending(row: GovernanceRequest): boolean {
  return !row.canceled && cartStatusOf(row).pending > 0;
}

/**
 * The cart's status chips, most urgent first — list column and detail header. A finished
 * cart is one Completed chip; an open one gets a chip per state it has lines in.
 */
export function cartStatusChips(row: GovernanceRequest): { label: string; intent: 'success' | 'warning' | 'danger' | 'neutral' }[] {
  if (row.canceled) return [{ label: 'Canceled', intent: 'neutral' }];
  const { open, failed, rejected, total } = cartStatusOf(row);
  if (open === 0) return [rejected === total ? { label: 'Rejected', intent: 'danger' } : { label: 'Completed', intent: 'success' }];
  // Pending split by where the line waits, so the chip names the state in full.
  let awaitingApproval = 0;
  let awaitingProvisioning = 0;
  for (const item of requestItems(row)) {
    if (itemIsComplete(row, item)) continue;
    const view = viewForItem(row, item);
    if (itemProvisioningFailed(view)) continue;
    if (view.currentStage === 'approval') awaitingApproval++;
    else awaitingProvisioning++;
  }
  return [
    failed > 0 ? { label: `${failed} Provisioning Failed`, intent: 'danger' as const } : null,
    awaitingApproval > 0 ? { label: `${awaitingApproval} Pending`, intent: 'warning' as const } : null,
    awaitingProvisioning > 0 ? { label: `${awaitingProvisioning} Pending Provisioning`, intent: 'warning' as const } : null,
  ].filter((c): c is { label: string; intent: 'warning' | 'danger' } => c !== null);
}

/** Every line of a request counted by where it stands, for a breakdown tooltip. Zero counts are left out. */
export function cartBreakdown(row: GovernanceRequest): { label: string; count: number; intent: 'success' | 'warning' | 'danger' | 'neutral' }[] {
  const n = { completed: 0, rejected: 0, failed: 0, approval: 0, provisioning: 0, canceled: 0 };
  for (const item of requestItems(row)) {
    const view = viewForItem(row, item);
    if (itemIsComplete(row, item)) {
      if (itemRejected(view)) n.rejected++;
      else n.completed++;
    } else if (row.canceled) n.canceled++;
    else if (itemProvisioningFailed(view)) n.failed++;
    else if (view.currentStage === 'approval') n.approval++;
    else n.provisioning++;
  }
  return [
    { label: 'Provisioning Failed', count: n.failed, intent: 'danger' as const },
    { label: 'Pending', count: n.approval, intent: 'warning' as const },
    { label: 'Pending Provisioning', count: n.provisioning, intent: 'warning' as const },
    { label: 'Completed', count: n.completed + n.rejected, intent: 'success' as const },
    { label: 'Canceled', count: n.canceled, intent: 'neutral' as const },
  ].filter((r) => r.count > 0);
}

export function slaStatusOf(row: GovernanceRequest, now = Date.now()): SlaStatus {
  // The SLA times approvals. Past approval the clock is stopped, whatever the date.
  if (row.closedAt || row.currentStage !== 'approval') return 'closed';
  const due = new Date(row.slaDueAt).getTime();
  if (now > due) return 'breached';
  const hoursLeft = (due - now) / 36e5;
  if (hoursLeft <= 8) return 'at_risk';
  return 'on_track';
}

/**
 * Whether a finished line beat its clock.
 *
 * `slaStatusOf` answers `closed` once a line is done, which is true and useless: closed is
 * not an SLA outcome, and whether the target was met is the only SLA question a finished
 * line still has. Reads the provisioning stage's own completion rather than the request's
 * `closedAt`, because a cart closes when its last line lands and the others may have
 * landed days earlier.
 */
export function slaSettlement(row: GovernanceRequest): 'on_time' | 'late' | null {
  const finishedAt = row.stages.find((s) => s.id === 'provisioning')?.completedAt ?? row.closedAt;
  if (!finishedAt) return null;
  return new Date(finishedAt).getTime() > new Date(row.slaDueAt).getTime() ? 'late' : 'on_time';
}

export function isProvisioningFailed(row: GovernanceRequest): boolean {
  return row.currentStage === 'provisioning' && Boolean(row.failure) && !row.closedAt;
}

export function isHighRisk(row: GovernanceRequest): boolean {
  return row.sodConflict || row.riskScore >= 50;
}

export function matchesQuickFilter(row: GovernanceRequest, filter: QuickOpsFilter | null): boolean {
  if (!filter) return true;
  if (filter === 'provisioning_failed') return isProvisioningFailed(row);
  if (filter === 'sla_breached') return slaStatusOf(row) === 'breached';
  return isHighRisk(row);
}

export function formatSlaClock(row: GovernanceRequest, now = Date.now()): string {
  if (row.closedAt) return 'Closed';
  if (row.currentStage === 'provisioning') return 'Awaiting provisioning';
  const due = new Date(row.slaDueAt).getTime();
  const diff = Math.abs(due - now);
  const hours = Math.floor(diff / 36e5);
  const minutes = Math.floor((diff % 36e5) / 6e4);
  // Past a day the clock reads in days, the same as `formatElapsed`: "84d 18h", never "2034h".
  const clock = hours >= 24 ? `${Math.floor(hours / 24)}d ${hours % 24}h` : hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  return due >= now ? `${clock} left` : `${clock} overdue`;
}


/**
 * Where one cart line has got to.
 *
 * The rail card, the flow canvas and the stage panel all read this rather than each
 * recomputing "which stage, how far along, how long is left" from the stage array — three
 * answers to one question is how a card ends up disagreeing with the canvas beside it.
 */
export interface ItemFlowProgress {
  /** The request read as if this line were the only resource. */
  view: GovernanceRequest;
  stages: LifecycleStage[];
  /** 1-based position of the stage in play; `null` once the flow has finished. */
  currentStep: number | null;
  doneCount: number;
  total: number;
  complete: boolean;
  failed: boolean;
  slaStatus: SlaStatus;
  slaClock: string;
}

export function itemFlowProgress(
  row: GovernanceRequest,
  item: GovernanceRequestItem,
  now = Date.now(),
): ItemFlowProgress {
  const view = viewForItem(row, item);
  const stages = view.stages;
  // A skipped stage counts as passed: the flow moved on, and a progress bar that stalls on
  // a stage nothing will ever happen at reads as stuck rather than as finished early.
  const doneCount = stages.filter((s) => s.state === 'done' || s.state === 'skipped').length;
  const idx = stages.findIndex((s) => s.state === 'current' || s.state === 'failed');
  return {
    view,
    stages,
    currentStep: idx < 0 ? null : idx + 1,
    doneCount,
    total: stages.length,
    complete: idx < 0 && doneCount === stages.length,
    failed: stages.some((s) => s.state === 'failed'),
    slaStatus: slaStatusOf(view, now),
    slaClock: formatSlaClock(view, now),
  };
}

/**
 * How long something has been open — `45m`, `18h`, `2d 4h`.
 *
 * Coarse on purpose: a stage that opened yesterday is "1d 6h open", not "30h 12m open".
 * The minute matters on an SLA clock, where the number is a deadline; it is noise on an
 * age, where the number is context.
 */
export function formatElapsed(iso?: string, now = Date.now()): string {
  if (!iso) return '';
  const started = new Date(iso).getTime();
  if (Number.isNaN(started)) return '';
  const diff = Math.max(0, now - started);
  const minutes = Math.floor(diff / 6e4);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

/**
 * When something happened on a request, in the house format.
 *
 * Was its own day-first 24-hour local-time build: "26 Aug 2026, 13:35" where the rest of
 * the product said "Aug 26, 2026 · 8:05 AM" for the same instant. Local was also wrong
 * rather than merely different — `getHours()` reads the host's zone on the server and the
 * reader's in the browser, which is the mismatch `lib/datetime` exists to prevent.
 */
export const formatGovDateTime = formatDateTime;

/**
 * Everyone who may decide a level, in one shape.
 *
 * A single-approver level is read as a list of one, so every renderer walks the same
 * structure and none of them has to branch on which of the two fields the seed used.
 */
export function hopApprovers(hop: ApprovalHop): ApprovalDecision[] {
  if (hop.approvers && hop.approvers.length > 0) return hop.approvers;
  return [
    {
      approver: hop.approver,
      state: hop.state,
      decision: hop.decision,
      decidedAt: hop.decidedAt,
      note: hop.note,
      attachments: hop.attachments,
    },
  ];
}

/** How many approvals this level needs before it is satisfied. */
export function requiredApprovalCount(hop: ApprovalHop): number {
  const total = hopApprovers(hop).length;
  if (total <= 1) return 1;
  switch (hop.completionRule ?? 'all') {
    case 'anyOne':
      return 1;
    case 'majority':
      return Math.floor(total / 2) + 1;
    case 'threshold':
      return Math.min(Math.max(hop.requiredApprovals ?? 1, 1), total);
    default:
      return total;
  }
}

/** Every approval level configured on this request, decided or not. */
export function approvalLevels(row: GovernanceRequest): ApprovalHop[] {
  return row.stages.find((s) => s.id === 'approval')?.hops ?? [];
}

/**
 * The approval levels a reader may be shown.
 *
 * Every level that has already decided, plus the one deciding now — and nothing after it.
 * A later level is not a fact yet: an approval chain branches on what the level before it
 * decided (a rejection ends the flow, an SoD conflict inserts a security review, a
 * delegation swaps the approver), so drawing the rest of the ladder would be drawing a
 * route nobody has taken and may never take. The whole chain is only knowable in
 * retrospect, which is exactly when {@link approvalFlowComplete} returns true.
 */
export function visibleApprovalLevels(row: GovernanceRequest): ApprovalHop[] {
  const stage = row.stages.find((s) => s.id === 'approval');
  // Nothing has been asked of anyone yet — the request is still in submission or policy.
  if (!stage || stage.state === 'pending') return [];

  const out: ApprovalHop[] = [];
  for (const hop of stage.hops ?? []) {
    out.push(hop);
    // The SLA Breached path carries on to the level it opened.
    if (hop.slaExpired?.action === 'createBranch') continue;
    if (hop.decision === 'rejected') break;
    if (hop.decision !== 'approved') break;
  }
  return out;
}

/** True once every level has decided — the only time the whole chain is on the page. */
export function approvalFlowComplete(row: GovernanceRequest): boolean {
  const stage = row.stages.find((s) => s.id === 'approval');
  if (!stage || stage.state !== 'done') return false;
  return (stage.hops ?? []).every((h) => levelSettled(h));
}

export function currentApproverOf(row: GovernanceRequest): GovernanceIdentity | undefined {
  const approval = row.stages.find((s) => s.id === 'approval');
  return approval?.hops?.find((h) => h.state === 'current')?.approver ?? approval?.hops?.find((h) => h.decision === 'pending')?.approver;
}

export function canInterveneApproval(row: GovernanceRequest): boolean {
  return !row.closedAt && row.currentStage === 'approval';
}

export function nudgeApprover(
  id: string,
  channel: NudgeChannel,
  /** The approver to remind; defaults to the request's active approver. */
  approver?: GovernanceIdentity,
): GovernanceRequest | null {
  const labels: Record<NudgeChannel, string> = { slack: 'Slack', teams: 'Teams', email: 'Email' };
  return mutate(id, (row) => {
    const who = approver ?? currentApproverOf(row);
    row.audit.unshift(
      stamp(ADMIN, 'Approver nudged', `${labels[channel]} sent to ${who?.name ?? 'the active approver'}.`),
    );
    return row;
  });
}

export function reassignApprover(
  id: string,
  reviewerId: string,
  reason: string,
): GovernanceRequest | null {
  const next = GOVERNANCE_REVIEWERS.find((r) => r.id === reviewerId);
  if (!next) return null;
  return mutate(id, (row) => {
    const previous = currentApproverOf(row);
    const approval = row.stages.find((s) => s.id === 'approval');
    const hop = approval?.hops?.find((h) => h.state === 'current' || h.decision === 'pending');
    if (hop) hop.approver = next;
    row.audit.unshift(
      stamp(
        ADMIN,
        'Approver reassigned',
        `${previous?.name ?? 'Previous reviewer'} → ${next.name}. ${reason.trim()}`,
      ),
    );
    return row;
  });
}

export function forceApprove(id: string, reason: string): GovernanceRequest | null {
  return mutate(id, (row) => {
    const now = new Date().toISOString();
    for (const stage of row.stages) {
      if (stage.id === 'provisioning') {
        stage.state = 'current';
        stage.startedAt = now;
      } else {
        stage.state = stage.state === 'failed' ? 'done' : 'done';
        stage.completedAt = stage.completedAt ?? now;
        if (stage.id === 'approval') {
          for (const hop of stage.hops ?? []) {
            if (hop.decision !== 'approved') {
              hop.decision = 'approved';
              hop.state = 'done';
              hop.decidedAt = now;
              hop.note = hop.note ?? `Admin override: ${reason.trim()}`;
            }
          }
        }
      }
    }
    row.currentStage = 'provisioning';
    row.audit.unshift(stamp(ADMIN, 'Admin override', `Force-approved. ${reason.trim()}`));
    return row;
  });
}

/* ------------------------------------------------------- admin actions on one cart line */

/**
 * Apply a change to one line's stages. The lead line's stages are also the request's own
 * (the row wears them), so a change to the lead line is made to both.
 */
function eachLineStages(row: GovernanceRequest, itemId: string, fn: (stages: LifecycleStage[]) => void) {
  const items = row.items ?? [];
  const item = items.find((i) => i.id === itemId);
  if (item?.stages) fn(item.stages);
  if (!item?.stages || items[0]?.id === itemId) fn(row.stages);
}

/** Hand one approver's pending decision on a level to another reviewer. */
export function reassignItemApprover(
  id: string,
  itemId: string,
  hopId: string,
  fromApproverId: string,
  reviewerId: string,
  reason: string,
): GovernanceRequest | null {
  const next = GOVERNANCE_REVIEWERS.find((r) => r.id === reviewerId);
  if (!next) return null;
  return mutate(id, (row) => {
    let previous: GovernanceIdentity | undefined;
    let label = 'Level';
    eachLineStages(row, itemId, (stages) => {
      const hop = stages.find((st) => st.id === 'approval')?.hops?.find((h) => h.id === hopId);
      if (!hop) return;
      label = hop.label;
      if (hop.approvers?.length) {
        const d = hop.approvers.find((a) => a.approver.id === fromApproverId);
        if (d) {
          previous = d.approver;
          d.approver = next;
        }
      } else if (hop.approver.id === fromApproverId) {
        previous = hop.approver;
        hop.approver = next;
      }
    });
    row.audit.unshift(
      stamp(ADMIN, 'Approver reassigned', `${label}: ${previous?.name ?? 'Previous approver'} → ${next.name}. ${reason.trim()}`),
    );
    return row;
  });
}

/** Approve every undecided level on one line as an administrator, and start its provisioning. */
export function forceApproveItem(id: string, itemId: string, reason: string): GovernanceRequest | null {
  return mutate(id, (row) => {
    const now = new Date().toISOString();
    const item = row.items?.find((i) => i.id === itemId);
    eachLineStages(row, itemId, (stages) => {
      const approval = stages.find((st) => st.id === 'approval');
      for (const hop of approval?.hops ?? []) {
        if (hop.decision === 'approved' || hop.decision === 'rejected') continue;
        hop.decision = 'approved';
        hop.state = 'done';
        hop.decidedAt = now;
        hop.note = `Administrator override: ${reason.trim()}`;
        // Approvers who had not answered are no longer asked.
        for (const d of hop.approvers ?? []) if (!d.decision || d.decision === 'pending') d.state = 'skipped';
      }
      if (approval) {
        approval.state = 'done';
        approval.completedAt = now;
      }
      const prov = stages.find((st) => st.id === 'provisioning');
      if (prov && prov.state === 'pending') {
        prov.state = 'current';
        prov.startedAt = now;
      }
    });
    if (item?.currentStage) item.currentStage = 'provisioning';
    if (!item || row.items?.[0]?.id === itemId) row.currentStage = 'provisioning';
    row.audit.unshift(stamp(ADMIN, 'Administrator override', `${item?.resourceName ?? row.resourceName} force-approved. ${reason.trim()}`));
    return row;
  });
}

/** Send a level past its SLA to the approvers' managers. */
export function escalateItemLevel(id: string, itemId: string, hopLabel: string, note?: string): GovernanceRequest | null {
  return mutate(id, (row) => {
    const item = row.items?.find((i) => i.id === itemId);
    row.audit.unshift(
      stamp(
        ADMIN,
        'Level escalated',
        `${hopLabel} on ${item?.resourceName ?? row.resourceName} escalated to the approvers' managers.${note?.trim() ? ` ${note.trim()}` : ''}`,
      ),
    );
    return row;
  });
}

/** Withdraw the whole request. Lines already provisioned keep their access; the rest stop. */
export function cancelRequest(id: string, reason: string): GovernanceRequest | null {
  return mutate(id, (row) => {
    const now = new Date().toISOString();
    row.canceled = { at: now, reason: reason.trim() };
    row.closedAt = now;
    // Nobody is still asked: every undecided approver on every line is no longer required.
    for (const stages of [row.stages, ...(row.items ?? []).map((i) => i.stages ?? [])]) {
      for (const hop of stages.find((st) => st.id === 'approval')?.hops ?? []) {
        for (const d of hop.approvers ?? []) if (!d.decision || d.decision === 'pending') d.state = 'skipped';
      }
    }
    row.audit.unshift(stamp(ADMIN, 'Request canceled', reason.trim()));
    return row;
  });
}

export function setAutoEscalate(id: string, enabled: boolean): GovernanceRequest | null {
  return mutate(id, (row) => {
    row.autoEscalate = enabled;
    row.audit.unshift(
      stamp(ADMIN, enabled ? 'Auto-alert on' : 'Auto-alert off', 'Reviewer and requester will receive human-readable status updates.'),
    );
    return row;
  });
}

export function retryProvisioning(id: string): GovernanceRequest | null {
  return mutate(id, (row) => {
    const now = new Date().toISOString();
    const stage = row.stages.find((s) => s.id === 'provisioning');
    if (stage) {
      stage.state = 'current';
      stage.startedAt = now;
      stage.note = 'Retry submitted to the connector.';
    }
    const previous = row.failure;
    row.failure = undefined;
    row.audit.unshift(
      stamp(
        ADMIN,
        'Provisioning retried',
        previous ? `Re-triggered ${previous.connector} after ${previous.code}.` : 'Re-triggered the connector.',
      ),
    );
    return row;
  });
}

const STAGE_GRANT_STATE: Partial<Record<StageState, GrantState>> = { done: 'done', failed: 'failed', current: 'running' };

/** Where one of a role's entitlements stands: its own state, else its line's. Undefined before provisioning. */
export function grantStateOf(item: GovernanceRequestItem, grant: RoleGrant): GrantState | undefined {
  const stage = item.stages?.find((s) => s.id === 'provisioning');
  const byStage = stage && STAGE_GRANT_STATE[stage.state];
  return byStage && (grant.state ?? byStage);
}

/**
 * Settle some of a role's entitlements, then restate the line: failed while any failed, in
 * progress while any is left, provisioned once all landed.
 */
function settleGrants(
  id: string,
  itemId: string,
  grantIds: string[],
  action: string,
  detail: (names: string) => string,
  apply: (grant: RoleGrant, now: string) => void,
): GovernanceRequest | null {
  return mutate(id, (row) => {
    const item = row.items?.find((i) => i.id === itemId);
    const stage = item?.stages?.find((s) => s.id === 'provisioning');
    const chosen = item?.grants?.filter((g) => grantIds.includes(g.id)) ?? [];
    if (!item?.grants || !stage || chosen.length === 0) return row;
    const now = new Date().toISOString();
    // Pin every entitlement's own state first, so moving the line does not move the others.
    for (const g of item.grants) {
      g.at ??= stage.completedAt ?? stage.startedAt;
      g.state = grantStateOf(item, g);
    }
    for (const g of chosen) {
      g.state = 'done';
      g.at = now;
      g.reason = undefined;
      apply(g, now);
    }
    const states = item.grants.map((g) => g.state);
    stage.state = states.includes('failed') ? 'failed' : states.every((s) => s === 'done') ? 'done' : 'current';
    stage.completedAt = stage.state === 'done' ? now : undefined;
    if (stage.state !== 'failed') item.failure = undefined;
    // The request wears its lead line's stages.
    if (row.items?.[0]?.id === itemId) {
      row.stages = structuredClone(item.stages!);
      if (stage.state !== 'failed') row.failure = undefined;
    }
    row.audit.unshift(stamp(ADMIN, action, `${item.resourceName}: ${detail(chosen.map((g) => g.name).join(', '))}`));
    if ((row.items ?? []).every((i) => itemIsComplete(row, i))) row.closedAt = now;
    return row;
  });
}

/** Retry some of a role's entitlements. Prototype: the connector call succeeds this time. */
export function retryGrants(id: string, itemId: string, grantIds: string[]): GovernanceRequest | null {
  return settleGrants(id, itemId, grantIds, 'Provisioning retried', (names) => `the connector granted ${names} on retry.`, (g) => {
    g.attempts = (g.attempts ?? 1) + 1;
  });
}

/** Record one entitlement granted by hand, with the screenshot that proves it. */
export function completeGrant(id: string, itemId: string, grantId: string, evidence: string, note?: string): GovernanceRequest | null {
  return settleGrants(
    id,
    itemId,
    [grantId],
    'Provisioning marked completed',
    (names) => `${names} completed manually, with ${evidence} as evidence.`,
    (g, now) => {
      g.completion = { at: now, evidence, note: note?.trim() || undefined };
    },
  );
}

/** Update one cart line's provisioning, leaving the other lines alone. */
function mutateItemProvisioning(
  id: string,
  itemId: string,
  action: string,
  detail: string,
  apply: (item: GovernanceRequestItem, now: string) => void,
): GovernanceRequest | null {
  return mutate(id, (row) => {
    const item = row.items?.find((i) => i.id === itemId);
    if (!item) return row;
    const now = new Date().toISOString();
    item.failure = undefined;
    const stage = item.stages?.find((s) => s.id === 'provisioning');
    if (stage) {
      stage.state = 'done';
      stage.completedAt = now;
      stage.note = undefined;
    }
    apply(item, now);
    // The request wears its lead line's stages, so the lead line moves them too.
    if (row.items?.[0]?.id === itemId) {
      row.failure = undefined;
      const rowStage = row.stages.find((s) => s.id === 'provisioning');
      if (rowStage) {
        rowStage.state = 'done';
        rowStage.completedAt = now;
        rowStage.note = undefined;
      }
    }
    row.audit.unshift(stamp(ADMIN, action, detail));
    // The request closes once every line has landed.
    const open = (row.items ?? []).some((i) => i.stages?.find((s) => s.id === 'provisioning')?.state !== 'done');
    if (!open) row.closedAt = now;
    return row;
  });
}

/** Retry a failed provisioning task. Prototype: the connector call succeeds this time. */
export function retryItemProvisioning(id: string, itemId: string): GovernanceRequest | null {
  return mutateItemProvisioning(id, itemId, 'Provisioning retried', 'The connector granted the access on retry.', (item) => {
    item.provisioningAttempts = (item.provisioningAttempts ?? 1) + 1;
  });
}

/** Record a grant made by hand, with the screenshot that proves it. */
export function completeItemProvisioning(id: string, itemId: string, evidence: string, note?: string): GovernanceRequest | null {
  return mutateItemProvisioning(id, itemId, 'Provisioning marked completed', `Completed manually, with ${evidence} as evidence.`, (item, now) => {
    item.provisioningCompletion = { at: now, evidence, note: note?.trim() || undefined };
  });
}

export function convertToTicket(id: string, system: TicketSystem): GovernanceRequest | null {
  const prefix = system === 'jira' ? 'JIRA' : 'INC';
  const ref = `${prefix}-${1800 + Math.floor(Math.random() * 200)}`;
  return mutate(id, (row) => {
    row.ticketSystem = system;
    row.ticketRef = ref;
    row.audit.unshift(
      stamp(
        ADMIN,
        'Converted to ticket',
        `Opened ${system === 'jira' ? 'Jira' : 'ServiceNow'} ${ref} for the target IT app team.`,
      ),
    );
    return row;
  });
}

export function markManuallyCompleted(id: string, proof: FileAttachment[]): GovernanceRequest | null {
  return mutate(id, (row) => {
    const now = new Date().toISOString();
    row.proof = proof;
    row.closedAt = now;
    row.failure = undefined;
    for (const stage of row.stages) {
      if (stage.state !== 'done') {
        stage.state = 'done';
        stage.completedAt = now;
      }
    }
    row.currentStage = 'provisioning';
    row.audit.unshift(
      stamp(ADMIN, 'Marked complete', `Closed with ${proof.length} proof file${proof.length === 1 ? '' : 's'}.`),
    );
    return row;
  });
}

export function governanceMatches(row: GovernanceRequest, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [
    row.reference,
    row.resourceName,
    row.resourceDetail,
    row.appName,
    RESOURCE_TYPE_LABEL[row.resourceType],
    ...requestItems(row).flatMap((i) => [i.resourceName, i.resourceDetail, i.appName, RESOURCE_TYPE_LABEL[i.resourceType]]),
    row.requester.name,
    row.requester.email,
    row.target.name,
    row.target.email,
    row.ticketRef,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return hay.includes(q);
}
