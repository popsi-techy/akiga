/**
 * Provisioning tasks: each change IGA has to make in an application (create or delete an account,
 * assign or remove an entitlement), where it came from, and how far it got.
 *
 * Every task comes from something already in the product: a joiner, mover or leaver workflow, an
 * access request, an access review that revoked access, an orphan account review, an
 * administrator's manual change, or a change found in the application (out-of-band). Automated tasks go through the application's connector; manual
 * ones wait for someone to make the change and mark it done.
 *
 * Prototype: the seed has no provisioning engine, so the tasks are derived from the directory's
 * app accounts and entitlements, with origins, times and outcomes taken from their ids, stable
 * across reloads. Retrying or completing a task is kept in localStorage.
 */
import { getAppAccountDetail, listAppAccounts, listApplications, listUserIdentities } from '@/data/directory';
import {
  completeGrant,
  completeItemProvisioning,
  grantStateOf,
  listGovernanceRequests,
  retryGrants,
  retryItemProvisioning,
  type GrantState,
} from '@/data/request-governance';
import {
  AUTO_APPROVER,
  INBOUND_OPERATION,
  OOB_RECIPIENTS,
  completeOobRevert,
  getOobSettings,
  listAllOobChanges,
  oobReviewers,
  recipientUnavailable,
  retryOobRevert,
  type OobChange,
  type OobStatus,
} from '@/data/out-of-band';
import { USER_MANAGER, assigneeLabel, resolveAssignees, type OperationId } from '@/data/fulfillment-policies';
import { listReclaimedLicenses } from '@/data/license-governance';
import { seedOf } from '@/lib/seed';

export type TaskOperation =
  | 'Create Account'
  | 'Delete Account'
  | 'Assign Entitlement to Account'
  | 'Remove Entitlement from Account'
  | 'Update Account'
  | 'Disable Account'
  | 'Enable Account'
  | 'Create Entitlement'
  | 'Delete Entitlement'
  | 'Remove License from User';

export type TaskStatus =
  | 'Pending'
  | 'In Progress'
  | 'Provisioned'
  | 'Failed'
  | 'Blocked'
  | 'Waiting on Prerequisite'
  | 'Skipped';

export type TaskMode = 'Automated' | 'Manual';

export type TaskOrigin =
  | 'Joiner Workflow'
  | 'Mover Workflow'
  | 'Leaver Workflow'
  | 'Access Request'
  | 'User Manager Review'
  | 'Entitlement Owner Review'
  | 'Orphan Account Review'
  | 'Manual Change'
  | 'Out-of-Band Change'
  | 'Out-of-Band Change Revert'
  | 'License Reclaim';

export interface ProvisioningTask {
  id: string;
  reference: string;
  origin: TaskOrigin;
  operation: TaskOperation;
  mode: TaskMode;
  status: TaskStatus;
  identityName: string | null;
  /** Empty when the task is about an entitlement on its own. */
  accountName: string;
  accountId: string;
  entitlementName: string | null;
  /** Set on a task that removes a license. */
  licenseName?: string;
  applicationId: string;
  applicationName: string;
  createdAt: string;
  updatedAt: string;
  attempts: number;
  /** Why it failed, is blocked, waits or was skipped: in the reader's words. */
  reason?: string;
  /** Set when someone made the change by hand and marked it completed. */
  completion?: TaskCompletion;
  /** Set on a task an access request created: the request and the cart line it provisions. */
  request?: { id: string; itemId: string; grantId?: string };
  /** Set when the entitlement came with a technical role: a role gets one task per entitlement. */
  technicalRoleName?: string;
  /** Set on a task that came from an out-of-band change. */
  outOfBand?: { applicationId: string; changeId: string };
  /** Out-of-band changes only: whether someone has decided to keep the change. Never the task's status. */
  review?: 'In Review' | 'Reviewed';
}

/** The proof a person gives when they mark a task completed by hand. */
export interface TaskCompletion {
  at: string;
  /** The screenshot's file name: the evidence an auditor asks for. */
  evidence: string;
  note?: string;
}

/** The statuses that still need someone: the four counted at the top of the page. */
export const OPEN_STATUSES: TaskStatus[] = ['Pending', 'Failed', 'Waiting on Prerequisite', 'Blocked'];

const ORIGIN_OPERATIONS: Record<Exclude<TaskOrigin, 'Out-of-Band Change' | 'Out-of-Band Change Revert' | 'License Reclaim'>, TaskOperation[]> = {
  'Joiner Workflow': ['Create Account', 'Assign Entitlement to Account'],
  'Mover Workflow': ['Assign Entitlement to Account', 'Remove Entitlement from Account'],
  'Leaver Workflow': ['Delete Account'],
  'Access Request': ['Assign Entitlement to Account', 'Create Account'],
  'User Manager Review': ['Remove Entitlement from Account'],
  'Entitlement Owner Review': ['Remove Entitlement from Account'],
  'Orphan Account Review': ['Delete Account'],
  'Manual Change': ['Create Account', 'Assign Entitlement to Account'],
};
const ORIGINS = Object.keys(ORIGIN_OPERATIONS) as (keyof typeof ORIGIN_OPERATIONS)[];

const FAILED = [
  'The application rejected the change: the account identifier was not found.',
  'The connector timed out after 3 attempts.',
  'The service account lacks the permission to make this change.',
];
const BLOCKED = [
  'Blocked by an open SoD policy violation on this user identity.',
  'The application connector is paused.',
];


/** A fixed now for the seed, so a reload shows the same queue. */
const SEED_NOW = Date.UTC(2026, 11, 1, 9, 0);

function seedTasks(): ProvisioningTask[] {
  const tasks: ProvisioningTask[] = [];
  const accounts = listAppAccounts();
  accounts.forEach((account, ai) => {
    const ents = getAppAccountDetail(account.id)?.entitlements ?? [];
    // One or two tasks per account, so the queue covers every application.
    const count = 1 + (seedOf(account.id) % 2);
    for (let k = 0; k < count; k++) {
      const h = seedOf(`${account.id}:task:${k}`);
      // Only an orphan (no identity) can come from an orphan account review, and only from it.
      const linkedOrigins = ORIGINS.filter((x) => x !== 'Orphan Account Review');
      const origin = account.orphan ? 'Orphan Account Review' : linkedOrigins[h % linkedOrigins.length];
      const ops = ORIGIN_OPERATIONS[origin];
      const operation = ops[(h >>> 3) % ops.length];
      const entitlement = operation.includes('Entitlement') ? (ents[h % Math.max(ents.length, 1)]?.name ?? null) : null;
      const mode: TaskMode = origin === 'Manual Change' || h % 5 === 0 ? 'Manual' : 'Automated';
      const roll = (h >>> 5) % 100;
      const status: TaskStatus =
        roll < 40
          ? 'Provisioned'
          : roll < 54
            ? 'Pending'
            : roll < 59
              ? 'In Progress'
              : roll < 74
                ? 'Failed'
                : roll < 84
                  ? 'Blocked'
                  : roll < 92
                    ? 'Waiting on Prerequisite'
                    : 'Skipped';
      const created = SEED_NOW - ((h % (21 * 24)) + ai) * 3600000;
      const reason =
        status === 'Failed'
          ? mode === 'Manual'
            ? `The ${account.applicationName} owner reported that the change could not be made.`
            : FAILED[h % FAILED.length]
          : status === 'Blocked'
            ? BLOCKED[h % BLOCKED.length]
            : status === 'Waiting on Prerequisite'
              ? `Waits for Create Account on ${account.applicationName} to finish first.`
              : status === 'Skipped'
                ? 'Nothing to do: the application already had the change.'
                : status === 'Pending' && mode === 'Manual'
                  ? `Waits for the ${account.applicationName} owner to make the change and mark it completed.`
                  : undefined;
      tasks.push({
        id: `pt-${account.id}-${k}`,
        reference: `PT-${String(10000 + (h % 90000))}`,
        origin,
        operation,
        mode,
        status,
        // An orphan is an account linked to no identity, whatever the seed's name field says.
        identityName: account.orphan ? null : account.identityName,
        accountName: account.accountName,
        accountId: account.id,
        entitlementName: entitlement,
        applicationId: account.applicationId,
        applicationName: account.applicationName,
        createdAt: new Date(created).toISOString(),
        updatedAt: new Date(created + ((h % 90) + 1) * 60000).toISOString(),
        attempts: status === 'Failed' ? 3 : status === 'Provisioned' ? 1 + (h % 2) : status === 'Pending' ? 0 : 1,
        reason,
      });
    }
  });
  return tasks.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** The task id for an access-request line. */
export function requestTaskId(itemId: string, grantId?: string): string {
  return grantId ? `pt-${itemId}-${grantId}` : `pt-${itemId}`;
}

/**
 * The tasks access requests created: one per approved cart line that reached provisioning, or for
 * a technical role one per entitlement it gives, since each lands in its own application.
 * They are read from the request store, not the seed, so a retry or a hand completion on
 * either page shows on both.
 */
const GRANT_STATUS: Record<GrantState, TaskStatus> = {
  done: 'Provisioned',
  failed: 'Failed',
  pending: 'Pending',
  running: 'In Progress',
};

function requestTasks(): ProvisioningTask[] {
  const apps = listApplications();
  const tasks: ProvisioningTask[] = [];
  for (const row of listGovernanceRequests()) {
    for (const item of row.items ?? []) {
      const stage = item.stages?.find((st) => st.id === 'provisioning');
      if (!stage || (stage.state !== 'done' && stage.state !== 'failed' && stage.state !== 'current')) continue;
      const status: TaskStatus = stage.state === 'done' ? 'Provisioned' : stage.state === 'failed' ? 'Failed' : 'In Progress';
      const applicationName = item.resourceType === 'application' ? item.resourceName : item.appName ?? '';
      const createdAt = stage.startedAt ?? row.submittedAt;
      if (item.grants?.length) {
        for (const grant of item.grants) {
          const state = grantStateOf(item, grant);
          if (!state) continue;
          tasks.push(
            withAssignees({
              id: requestTaskId(item.id, grant.id),
              reference: `PT-${String(10000 + (seedOf(`${item.id}-${grant.id}`) % 90000))}`,
              origin: 'Access Request',
              operation: 'Assign Entitlement to Account',
              // A pending one waits for a person; the connector does the rest on its own.
              mode: state === 'pending' ? 'Manual' : 'Automated',
              status: GRANT_STATUS[state],
              identityName: row.target.name,
              accountName: row.target.email.split('@')[0],
              accountId: '',
              entitlementName: grant.name,
              technicalRoleName: item.resourceName,
              applicationId: apps.find((a) => a.name === grant.appName)?.id ?? '',
              applicationName: grant.appName,
              createdAt,
              updatedAt: grant.at ?? stage.completedAt ?? createdAt,
              attempts: grant.attempts ?? 1,
              reason: state === 'failed' ? grant.reason : undefined,
              completion: grant.completion,
              request: { id: row.id, itemId: item.id, grantId: grant.id },
            }),
          );
        }
        continue;
      }
      tasks.push({
        id: requestTaskId(item.id),
        reference: `PT-${String(10000 + (seedOf(item.id) % 90000))}`,
        origin: 'Access Request',
        operation: item.resourceType === 'application' ? 'Create Account' : 'Assign Entitlement to Account',
        mode: 'Automated',
        status,
        identityName: row.target.name,
        accountName: row.target.email.split('@')[0],
        accountId: '',
        entitlementName: item.resourceType === 'application' ? null : item.resourceName,
        applicationId: apps.find((a) => a.name === applicationName)?.id ?? '',
        applicationName,
        createdAt,
        updatedAt: (status === 'Failed' ? item.failure?.occurredAt : stage.completedAt) ?? createdAt,
        attempts: item.provisioningAttempts ?? 1,
        reason: status === 'Failed' ? item.failure?.message : undefined,
        completion: item.provisioningCompletion,
        request: { id: row.id, itemId: item.id },
      });
    }
  }
  return tasks;
}

const OOB_REVERT_STATUS: Partial<Record<OobStatus, TaskStatus>> = {
  reverting: 'In Progress',
  reverted: 'Provisioned',
  'revert-failed': 'Failed',
};

/** Who a pending out-of-band change waits for: "Application Owner, Finance Approvers or 2 others". */
function oobReviewerNames(c: OobChange): string {
  const r = oobReviewers(getOobSettings(c.applicationId));
  const people = new Map(listUserIdentities().map((u) => [u.id, u.name]));
  const names = [
    ...OOB_RECIPIENTS.filter((x) => r[x.id] && !recipientUnavailable(c.type, x.id)).map((x) => x.label),
    ...r.teamIds.map(assigneeLabel),
    ...r.userIds.flatMap((id) => people.get(id) ?? []),
  ];
  if (names.length === 0) return 'an administrator';
  const more = names.length - 2;
  return more > 1 ? `${names.slice(0, 2).join(', ')} or ${more} others` : names.join(' or ');
}

/** Where the review of an out-of-band change stands, in a sentence. */
function oobReviewNote(c: OobChange): string {
  const made = `This change was made in ${c.applicationName}, outside the product.`;
  const r = c.resolution;
  if (!r) return `${made} Its review is in progress: it waits for ${oobReviewerNames(c)} to accept or revert it.`;
  if (r.by === AUTO_APPROVER) return `${made} It was accepted automatically.`;
  return `${made} ${r.by} reviewed it and ${c.task ? 'chose to revert it' : 'accepted it'}.`;
}

/**
 * The tasks of out-of-band changes, read from that store so both pages agree. The change is already
 * in the application, so its task is Provisioned whatever its review says; `review` carries the
 * hint. Reverting it is a second change to the application, so a second task.
 */
function outOfBandTasks(): ProvisioningTask[] {
  return listAllOobChanges().flatMap((change) => {
    const about = {
      identityName: change.identityName,
      accountName: change.accountName ?? '',
      accountId: change.accountId ?? '',
      entitlementName: change.entitlementName,
      applicationId: change.applicationId,
      applicationName: change.applicationName,
      outOfBand: { applicationId: change.applicationId, changeId: change.id },
    };
    const found: ProvisioningTask = {
      ...about,
      id: `pt-${change.id}-found`,
      reference: `PT-${String(10000 + (seedOf(`oob-found:${change.id}`) % 90000))}`,
      origin: 'Out-of-Band Change',
      operation: INBOUND_OPERATION[change.type],
      mode: 'Manual',
      status: 'Provisioned',
      createdAt: change.detectedAt,
      updatedAt: change.resolution?.at ?? change.detectedAt,
      attempts: 0,
      reason: oobReviewNote(change),
      review: change.status === 'open' ? 'In Review' : 'Reviewed',
    };
    const status = OOB_REVERT_STATUS[change.status];
    if (!change.task || !status) return [found];
    return [
      found,
      {
        ...about,
        id: change.task.id,
        reference: change.task.reference,
        origin: 'Out-of-Band Change Revert' as const,
        operation: change.task.operation as TaskOperation,
        mode: 'Automated' as const,
        status,
        createdAt: change.task.createdAt,
        updatedAt: change.task.updatedAt,
        attempts: change.task.attempts,
        reason: change.task.reason,
      },
    ];
  });
}

/** The tasks that took a license back, read from License Governance so both pages agree. */
function licenseTasks(): ProvisioningTask[] {
  return listReclaimedLicenses().map((c) => ({
    id: `pt-license-${c.id}`,
    reference: `PT-${String(10000 + (seedOf(`license:${c.id}`) % 90000))}`,
    origin: 'License Reclaim',
    operation: 'Remove License from User',
    mode: 'Automated',
    status: 'Provisioned',
    identityName: c.identityName,
    accountName: c.accountName,
    accountId: c.accountId,
    entitlementName: null,
    licenseName: c.licenseName,
    applicationId: c.applicationId,
    applicationName: c.applicationName,
    createdAt: c.decision.at,
    updatedAt: c.decision.at,
    attempts: 1,
  }));
}

/* ------------------------------------------------------------------ actions, kept locally */

interface Override {
  status: TaskStatus;
  updatedAt: string;
  attempts?: number;
  reason?: string;
  completion?: TaskCompletion;
}

const STORE_KEY = 'iga.provisioning-tasks.v1';
const hasWindow = () => typeof window !== 'undefined';

function readOverrides(): Record<string, Override> {
  if (!hasWindow()) return {};
  try {
    return (JSON.parse(window.localStorage.getItem(STORE_KEY) ?? '{}') as Record<string, Override>) ?? {};
  } catch {
    return {};
  }
}

function writeOverride(id: string, o: Override) {
  if (!hasWindow()) return;
  const all = readOverrides();
  all[id] = o;
  window.localStorage.setItem(STORE_KEY, JSON.stringify(all));
}

/** The fulfillment-policy operation each task is. Disabling or enabling an account updates it. */
const FULFILLMENT_OPERATION: Record<TaskOperation, OperationId> = {
  'Create Account': 'account-create',
  'Delete Account': 'account-delete',
  'Update Account': 'account-update',
  'Disable Account': 'account-update',
  'Enable Account': 'account-update',
  'Assign Entitlement to Account': 'entitlement-assign',
  'Remove Entitlement from Account': 'entitlement-remove',
  'Create Entitlement': 'entitlement-create',
  'Delete Entitlement': 'entitlement-delete',
  'Remove License from User': 'license-remove',
};

/** A pending manual task names who its fulfillment policy gives it to. */
function withAssignees(t: ProvisioningTask): ProvisioningTask {
  if (t.mode !== 'Manual' || t.status !== 'Pending') return t;
  // An orphan account has no user identity, so no user manager to wait for.
  const who = resolveAssignees(t.applicationId, FULFILLMENT_OPERATION[t.operation]).filter(
    (a) => a !== USER_MANAGER || t.identityName,
  );
  if (who.length === 0) return t;
  return {
    ...t,
    reason: `Waits for ${who.map(assigneeLabel).join(' or ')} to make the change in ${t.applicationName} and mark it completed.`,
  };
}

/** Every task, newest first, with what an administrator has done to it since. */
export function listProvisioningTasks(): ProvisioningTask[] {
  const overrides = readOverrides();
  const seeded = seedTasks().map((t) => {
    const o = overrides[t.id];
    return o ? { ...t, ...o, reason: o.reason } : withAssignees(t);
  });
  return [...requestTasks(), ...outOfBandTasks(), ...licenseTasks(), ...seeded].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** The tasks an access-request line created, once it reached provisioning: one, or one per entitlement of a role. */
export function getRequestProvisioningTasks(itemId: string): ProvisioningTask[] {
  return requestTasks().filter((t) => t.request?.itemId === itemId);
}

/** Retry several failed tasks of one technical role in one go. */
export function retryRoleTasks(tasks: ProvisioningTask[]): void {
  const request = tasks[0]?.request;
  if (!request) return;
  retryGrants(request.id, request.itemId, tasks.flatMap((t) => t.request?.grantId ?? []));
}

/**
 * Retry a failed task. Prototype: the connector call succeeds, so the task is
 * provisioned, one attempt more.
 */
export function retryTask(task: ProvisioningTask): void {
  if (task.request) {
    if (task.request.grantId) retryRoleTasks([task]);
    else retryItemProvisioning(task.request.id, task.request.itemId);
    return;
  }
  if (task.outOfBand) {
    retryOobRevert(task.outOfBand.applicationId, task.outOfBand.changeId);
    return;
  }
  writeOverride(task.id, { status: 'Provisioned', updatedAt: new Date().toISOString(), attempts: task.attempts + 1 });
}

/**
 * A change made by hand in the application: record it as provisioned, with the screenshot that
 * proves it and an optional note.
 */
export function completeTask(task: ProvisioningTask, evidence: string, note?: string): void {
  if (task.request) {
    if (task.request.grantId) completeGrant(task.request.id, task.request.itemId, task.request.grantId, evidence, note);
    else completeItemProvisioning(task.request.id, task.request.itemId, evidence, note);
    return;
  }
  if (task.outOfBand) {
    completeOobRevert(task.outOfBand.applicationId, task.outOfBand.changeId);
    return;
  }
  const at = new Date().toISOString();
  writeOverride(task.id, {
    status: 'Provisioned',
    updatedAt: at,
    attempts: task.attempts,
    completion: { at, evidence, note: note?.trim() || undefined },
  });
}

/**
 * A manual change that could not be made in the application: record it as failed, with the
 * reason. No evidence: there is no change to show. A failed task can still be completed later.
 */
export function failTask(task: ProvisioningTask, reason: string): void {
  writeOverride(task.id, {
    status: 'Failed',
    updatedAt: new Date().toISOString(),
    attempts: task.attempts,
    reason: `Marked as failed manually: ${reason.trim()}`,
  });
}

/** Whether a task's change was made outside IGA and still waits for someone to accept or revert it. */
export const canReview = (t: ProvisioningTask) => t.review === 'In Review';

/** Whether a task can be retried (the connector tries again) or completed (done by hand). */
// A blocked task is not retried: its cause (an SoD policy violation, a paused connector) has to be cleared first.
export const canRetry = (t: ProvisioningTask) => t.mode === 'Automated' && t.status === 'Failed';
// A failed task can always be finished by hand, as in the product; a pending one only when it is manual.
export const canComplete = (t: ProvisioningTask) => t.status === 'Failed' || (t.mode === 'Manual' && t.status === 'Pending');
// Only a pending manual task is failed by hand; request and out-of-band tasks fail in their own flows.
export const canFail = (t: ProvisioningTask) => t.mode === 'Manual' && t.status === 'Pending' && !t.request && !t.outOfBand;
