/**
 * Out-of-Band Detection — changes made directly in an application, outside IGA, that a sync found.
 *
 * Each application chooses what to watch (attribute edits, accounts created or disabled,
 * entitlements granted, revoked or created) and who hears about it. Every change a sync finds is
 * held Open until someone decides: accept it into IGA, or revert it in the application. A revert
 * is a provisioning task (Reverting), which ends Reverted or Revert Failed; a failed revert can be
 * retried.
 *
 * Prototype: changes are seeded per application from its accounts, entitlements and sync history
 * on first read, stable across reloads, then kept in this browser with the settings.
 */
import { applicationIsIdentitySource, getApplicationDetail, listUserIdentities } from '@/data/directory';
import { listObjectSyncRuns } from '@/data/reconciliation';
import { IGA_ATTRIBUTES } from '@/data/connection-events';
import { listCustomAttributes } from '@/data/custom-attributes';
import { seedOf } from '@/lib/seed';

/* ------------------------------------------------------------------ change types */

export type OobChangeType =
  | 'attribute-changed'
  | 'account-created'
  | 'account-disabled'
  | 'entitlement-granted'
  | 'entitlement-revoked'
  | 'entitlement-created';

export type OobSubject = 'account' | 'entitlement';

export interface OobChangeTypeMeta {
  id: OobChangeType;
  subject: OobSubject;
  /** The settings switch and the notification row. */
  label: string;
  /** One line under the switch: what counts as this change. */
  description: string;
  /** The Change column and the drawer summary. */
  changeLabel: string;
}

export const OOB_CHANGE_TYPES: OobChangeTypeMeta[] = [
  {
    id: 'attribute-changed',
    subject: 'account',
    label: 'Account attribute changes',
    description: 'An attribute on an account is edited in the application.',
    changeLabel: 'Attribute Changed',
  },
  {
    id: 'account-created',
    subject: 'account',
    label: 'Accounts created',
    description: 'An account appears that IGA did not provision.',
    changeLabel: 'Account Created',
  },
  {
    id: 'account-disabled',
    subject: 'account',
    label: 'Accounts disabled',
    description: 'An active account is disabled in the application.',
    changeLabel: 'Account Disabled',
  },
  {
    id: 'entitlement-granted',
    subject: 'entitlement',
    label: 'Entitlements granted',
    description: 'An account gains an entitlement that IGA did not assign.',
    changeLabel: 'Entitlement Granted',
  },
  {
    id: 'entitlement-revoked',
    subject: 'entitlement',
    label: 'Entitlements revoked',
    description: 'An account loses an entitlement that IGA assigned.',
    changeLabel: 'Entitlement Revoked',
  },
  {
    id: 'entitlement-created',
    subject: 'entitlement',
    label: 'Entitlements created',
    description: 'A new entitlement appears in the application.',
    changeLabel: 'Entitlement Created',
  },
];

export const oobTypeMeta = (t: OobChangeType) => OOB_CHANGE_TYPES.find((m) => m.id === t)!;

/* ------------------------------------------------------------------ decisions */

/**
 * `accept` takes the change into IGA. Every other decision undoes it in the application through a
 * provisioning task: `revert` puts back what was there, `disable` and `delete` remove an account
 * (or entitlement) nobody provisioned.
 */
export type OobDecision = 'accept' | 'revert' | 'disable' | 'delete';

export interface OobDecisionOption {
  id: OobDecision;
  label: string;
  /** What happens, in one line under the option. */
  description: string;
}

export const OOB_DECISIONS: Record<OobChangeType, OobDecisionOption[]> = {
  'attribute-changed': [
    { id: 'accept', label: 'Accept', description: 'IGA takes the new value.' },
    { id: 'revert', label: 'Revert', description: 'The application is set back to the old value.' },
  ],
  'account-created': [
    { id: 'accept', label: 'Accept', description: 'The account is kept and linked to a user identity.' },
    { id: 'disable', label: 'Disable', description: 'The account is kept but disabled in the application.' },
    { id: 'delete', label: 'Delete', description: 'The account is deleted from the application.' },
  ],
  'account-disabled': [
    { id: 'accept', label: 'Accept', description: 'The account stays disabled.' },
    { id: 'revert', label: 'Re-enable', description: 'The account is enabled again in the application.' },
  ],
  'entitlement-granted': [
    { id: 'accept', label: 'Keep', description: 'The account keeps the entitlement, and IGA records it.' },
    { id: 'revert', label: 'Revoke', description: 'The entitlement is removed from the account.' },
  ],
  'entitlement-revoked': [
    { id: 'accept', label: 'Accept Removal', description: 'The account goes without the entitlement.' },
    { id: 'revert', label: 'Re-grant', description: 'The entitlement is assigned to the account again.' },
  ],
  'entitlement-created': [
    { id: 'accept', label: 'Add to Catalog', description: 'The entitlement joins this application’s catalog.' },
    { id: 'delete', label: 'Delete', description: 'The entitlement is deleted from the application.' },
  ],
};

/** The decisions every one of these change types offers — what a bulk resolve can apply. */
export function sharedDecisions(types: OobChangeType[]): OobDecisionOption[] {
  const unique = [...new Set(types)];
  if (unique.length === 0) return [];
  if (unique.length === 1) return OOB_DECISIONS[unique[0]];
  const ids = unique.map((t) => new Set(OOB_DECISIONS[t].map((o) => o.id)));
  const common = (['accept', 'revert'] as OobDecision[]).filter((id) => ids.every((s) => s.has(id)));
  return common.map((id) =>
    id === 'accept'
      ? { id, label: 'Accept', description: 'Each change is taken into IGA as it is.' }
      : { id, label: 'Revert', description: 'Each change is undone in the application.' },
  );
}

export const decisionLabel = (type: OobChangeType, d: OobDecision) => OOB_DECISIONS[type].find((o) => o.id === d)?.label ?? d;

/* ------------------------------------------------------------------ changes */

export type OobStatus = 'open' | 'accepted' | 'reverting' | 'reverted' | 'revert-failed';

export const OOB_STATUS_LABEL: Record<OobStatus, string> = {
  open: 'Open',
  accepted: 'Accepted',
  reverting: 'Reverting',
  reverted: 'Reverted',
  'revert-failed': 'Revert Failed',
};

export interface OobAttributeChange {
  attribute: string;
  label: string;
  from: string | null;
  to: string | null;
}

/** The provisioning task that undoes a change in the application. */
export interface OobRevertTask {
  id: string;
  reference: string;
  operation: string;
  createdAt: string;
  updatedAt: string;
  attempts: number;
  /** Why it failed, in the reader's words. */
  reason?: string;
}

export interface OobResolution {
  decision: OobDecision;
  /** Attribute changes only: the decision for each attribute, by attribute id. */
  attributeDecisions?: Record<string, 'accept' | 'revert'>;
  /** Attribute changes only: a justification per attribute, by attribute id, when each was justified on its own. */
  attributeJustifications?: Record<string, string>;
  /** Account created, accepted: the user identity it was linked to. */
  linkedIdentity?: { id: string; name: string };
  justification: string;
  by: string;
  at: string;
  /** Resolved with others in one bulk decision. */
  bulk?: boolean;
}

export interface OobChange {
  id: string;
  applicationId: string;
  applicationName: string;
  type: OobChangeType;
  detectedAt: string;
  /** The sync run that found it. */
  syncRun: { id: string; event: string; at: string } | null;
  accountId: string | null;
  accountName: string | null;
  accountEmail: string | null;
  identityId: string | null;
  identityName: string | null;
  entitlementName: string | null;
  entitlementDescription: string | null;
  /** Attribute changes only. */
  attributes: OobAttributeChange[];
  status: OobStatus;
  resolution?: OobResolution;
  task?: OobRevertTask;
  /** A revert in flight settles at this time (prototype: the connector call). */
  settlesAt?: string;
}

/** "2 attributes", "Finance-Admins": the Details column. */
export function changeDetails(c: OobChange): string {
  if (c.type === 'attribute-changed') return c.attributes.length === 1 ? c.attributes[0].label : `${c.attributes.length} attributes`;
  if (oobTypeMeta(c.type).subject === 'entitlement') return c.entitlementName ?? '';
  if (c.type === 'account-created') return 'Not linked to a user identity';
  return 'Disabled in the application';
}

/* ------------------------------------------------------------------ attributes */

export interface WatchableAttribute {
  id: string;
  label: string;
  group: 'standard' | 'custom';
}

/** What an attribute-change rule can watch: the profile attributes, then the tenant's own. */
export function watchableAttributes(): WatchableAttribute[] {
  const standard = IGA_ATTRIBUTES['user-profile'].map((a) => ({ id: a.value, label: a.label, group: 'standard' as const }));
  const customUser = IGA_ATTRIBUTES['custom-user'].map((a) => ({ id: a.value, label: a.label, group: 'custom' as const }));
  const tenant = listCustomAttributes().map((a) => ({ id: a.attributeName, label: a.displayName, group: 'custom' as const }));
  const seen = new Set<string>();
  return [...standard, ...customUser, ...tenant].filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)));
}

/* ------------------------------------------------------------------ settings */

export type OobRecipient = 'applicationOwner' | 'entitlementOwner' | 'userManager';

export const OOB_RECIPIENTS: { id: OobRecipient; label: string }[] = [
  { id: 'applicationOwner', label: 'Application Owner' },
  { id: 'entitlementOwner', label: 'Entitlement Owner' },
  { id: 'userManager', label: 'User Manager' },
];

/** Why a recipient cannot be told about a change type, or null when it can. */
export function recipientUnavailable(type: OobChangeType, r: OobRecipient): string | null {
  if (r === 'entitlementOwner' && oobTypeMeta(type).subject === 'account') return 'Account changes have no entitlement owner';
  if (r === 'entitlementOwner' && type === 'entitlement-created') return 'A new entitlement has no owner yet';
  if (r === 'userManager' && type === 'account-created') return 'An unknown account has no user, so no manager';
  if (r === 'userManager' && type === 'entitlement-created') return 'A new entitlement belongs to no user';
  return null;
}

export interface OobNotifyRule {
  applicationOwner: boolean;
  entitlementOwner: boolean;
  userManager: boolean;
  teamIds: string[];
  userIds: string[];
}

export interface OobDetectionSettings {
  enabled: boolean;
  detect: Record<OobChangeType, boolean>;
  watch: 'all' | 'selected';
  watchedAttributes: string[];
}

export interface OobSettings {
  detection: OobDetectionSettings;
  notifications: Record<OobChangeType, OobNotifyRule>;
  updatedAt?: string;
}

const allTypes = <T>(fn: (t: OobChangeType) => T) =>
  Object.fromEntries(OOB_CHANGE_TYPES.map((m) => [m.id, fn(m.id)])) as Record<OobChangeType, T>;

export function defaultOobSettings(): OobSettings {
  return {
    detection: { enabled: true, detect: allTypes(() => true), watch: 'all', watchedAttributes: [] },
    notifications: allTypes((t) => ({
      applicationOwner: true,
      entitlementOwner: t === 'entitlement-granted' || t === 'entitlement-revoked',
      userManager: false,
      teamIds: [],
      userIds: [],
    })),
  };
}

/* ------------------------------------------------------------------ store */

interface AppStore {
  settings?: OobSettings;
  changes?: OobChange[];
}
type Store = Record<string, AppStore>;

const STORE_KEY = 'iga.out-of-band.v1';
const hasWindow = () => typeof window !== 'undefined';
const CURRENT_ADMIN = 'Aman Kumar';
/** How long a revert takes in the prototype before it settles. */
const REVERT_MS = 6000;
const HOUR = 3600000;

function read(): Store {
  if (!hasWindow()) return {};
  try {
    return (JSON.parse(window.localStorage.getItem(STORE_KEY) ?? '{}') as Store) ?? {};
  } catch {
    return {};
  }
}

function write(store: Store) {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

/** Whether out-of-band changes apply: an authoritative identity source is where changes start. */
export function supportsOutOfBand(applicationId: string): boolean {
  return !applicationIsIdentitySource(applicationId);
}

export function getOobSettings(applicationId: string): OobSettings {
  const s = read()[applicationId]?.settings;
  if (!s) return defaultOobSettings();
  const d = defaultOobSettings();
  return {
    detection: { ...d.detection, ...s.detection, detect: { ...d.detection.detect, ...s.detection?.detect } },
    notifications: { ...d.notifications, ...s.notifications },
    updatedAt: s.updatedAt,
  };
}

export function saveOobDetection(applicationId: string, detection: OobDetectionSettings): OobSettings {
  const store = read();
  const next: OobSettings = { ...getOobSettings(applicationId), detection, updatedAt: new Date().toISOString() };
  store[applicationId] = { ...store[applicationId], settings: next };
  write(store);
  return next;
}

export function saveOobNotifications(applicationId: string, notifications: Record<OobChangeType, OobNotifyRule>): OobSettings {
  const store = read();
  const next: OobSettings = { ...getOobSettings(applicationId), notifications, updatedAt: new Date().toISOString() };
  store[applicationId] = { ...store[applicationId], settings: next };
  write(store);
  return next;
}

/* ------------------------------------------------------------------ seed */

const ATTRIBUTE_VALUES: { attribute: string; label: string; from: string | null; to: string | null }[] = [
  { attribute: 'department', label: 'Department', from: 'Sales', to: 'Finance' },
  { attribute: 'jobTitle', label: 'Job Title', from: 'Account Executive', to: 'Finance Analyst' },
  { attribute: 'location', label: 'Location', from: 'London', to: 'Dublin' },
  { attribute: 'manager', label: 'Manager', from: 'Priya Sharma', to: 'Daniel White' },
  { attribute: 'email', label: 'Email', from: 'j.doe@akiga.com', to: 'john.doe@akiga.com' },
  { attribute: 'costCentre', label: 'Cost Center', from: 'CC-4100', to: 'CC-5200' },
  { attribute: 'division', label: 'Division', from: null, to: 'Treasury' },
];

const UNKNOWN_ACCOUNTS = ['svc-backup-02', 'temp.admin', 'jsmith-test', 'vendor.support'];
const NEW_ENTITLEMENTS: [string, string][] = [
  ['Billing-SuperAdmins', 'Created in the application console; full billing control.'],
  ['Reports-Export', 'Created by an application administrator for data exports.'],
];
const FALLBACK_ENTITLEMENTS = [
  { name: 'Super Admin', description: 'Full administrative control of the tenant.' },
  { name: 'Groups Admin', description: 'Creates groups and manages their members.' },
  { name: 'Shared Drive Manager', description: 'Manages shared drives and their sharing settings.' },
];
const FAILED_REASONS = ['The application rejected the change: the account is locked.', 'The connector timed out after 3 attempts.'];

/**
 * The plan for one application's seed: what kind of change, and where it stands. Mostly Open, so
 * the list has work in it; one of every resolved state, so each is visible.
 */
const PLAN: { type: OobChangeType; status: OobStatus; decision?: OobDecision }[] = [
  { type: 'attribute-changed', status: 'open' },
  { type: 'entitlement-granted', status: 'open' },
  { type: 'account-created', status: 'open' },
  { type: 'attribute-changed', status: 'open' },
  { type: 'entitlement-revoked', status: 'open' },
  { type: 'account-disabled', status: 'open' },
  { type: 'entitlement-created', status: 'open' },
  { type: 'entitlement-granted', status: 'revert-failed', decision: 'revert' },
  { type: 'attribute-changed', status: 'accepted', decision: 'accept' },
  { type: 'entitlement-granted', status: 'reverted', decision: 'revert' },
  { type: 'account-created', status: 'reverted', decision: 'delete' },
  { type: 'entitlement-revoked', status: 'accepted', decision: 'accept' },
];

/**
 * Seeded IGA records for the demo: the first granted entitlement has an approved request still
 * waiting to provision (the application admin went ahead of IGA), the second attribute edit has
 * an update task in progress. Every other change has nothing in IGA, so both outcomes show.
 */
const PLANNED_RECORDS: Record<number, { kind: 'request' | 'task'; state: string }> = {
  1: { kind: 'request', state: 'Approved · Provisioning Pending' },
  3: { kind: 'task', state: 'In Progress' },
};

export function plannedIgaRecord(c: OobChange): { kind: 'request' | 'task'; reference: string; state: string; at: string } | null {
  const i = Number(c.id.slice(c.id.lastIndexOf('-') + 1));
  const plan = PLANNED_RECORDS[i];
  if (!plan || c.status !== 'open') return null;
  const n = 1000 + (seedOf(`oob-record:${c.id}`) % 9000);
  return {
    kind: plan.kind,
    reference: plan.kind === 'request' ? `AR-${n}` : `PT-${n}`,
    state: plan.state,
    at: new Date(Date.parse(c.detectedAt) - 26 * HOUR).toISOString(),
  };
}

const JUSTIFICATIONS: Record<'accept' | 'revert', string> = {
  accept: 'Confirmed with the application owner; the change was approved through a change ticket.',
  revert: 'Not requested through IGA and no business reason was given.',
};

export function revertOperation(type: OobChangeType, decision: OobDecision): string {
  if (type === 'attribute-changed') return 'Update Account';
  if (type === 'account-created') return decision === 'disable' ? 'Disable Account' : 'Delete Account';
  if (type === 'account-disabled') return 'Enable Account';
  if (type === 'entitlement-granted') return 'Remove Entitlement from Account';
  if (type === 'entitlement-revoked') return 'Assign Entitlement to Account';
  return 'Delete Entitlement';
}

const taskReference = (id: string) => `PT-${String(10000 + (seedOf(`oob:${id}`) % 90000))}`;

function seedChanges(applicationId: string): OobChange[] {
  if (!supportsOutOfBand(applicationId)) return [];
  const detail = getApplicationDetail(applicationId);
  if (!detail) return [];
  const runs = listObjectSyncRuns(applicationId).filter((r) => r.outcome === 'success');
  if (runs.length === 0) return [];
  /*
    An application whose demo data carries no accounts or entitlements (a catalog app with sync
    history only) still shows the feature: its accounts are drawn from active user identities and its
    entitlements from a small stand-in set, so every change type and status can be seen.
  */
  const ownLinked = detail.accounts.filter((a) => !a.orphan && a.identityId);
  const linked: { id: string | null; accountName: string; email: string; identityId: string | null; identityName: string | null }[] =
    ownLinked.length > 0
      ? ownLinked
      : listUserIdentities()
          .filter((u) => u.status === 'active')
          .slice(0, 8)
          .map((u) => ({ id: null, accountName: u.email, email: '', identityId: u.id, identityName: u.name }));
  const ents: { name: string; description: string }[] = detail.entitlements.length > 0 ? detail.entitlements : FALLBACK_ENTITLEMENTS;
  if (linked.length === 0) return [];

  return PLAN.flatMap((p, i) => {
    const h = seedOf(`${applicationId}:oob:${i}`);
    const run = runs[Math.min(runs.length - 1, Math.floor(i / 3))];
    const detectedAt = new Date(Date.parse(run.at) - (h % 50) * 60000).toISOString();
    const account = linked[h % linked.length];
    const ent = ents.length ? ents[(h >>> 4) % ents.length] : null;
    const id = `oob-${applicationId}-${i}`;
    const base: OobChange = {
      id,
      applicationId,
      applicationName: detail.app.name,
      type: p.type,
      detectedAt,
      syncRun: { id: run.id, event: run.event, at: run.at },
      accountId: account.id,
      accountName: account.accountName,
      accountEmail: account.email || null,
      identityId: account.identityId,
      identityName: account.identityName,
      entitlementName: null,
      entitlementDescription: null,
      attributes: [],
      status: p.status,
    };

    if (p.type === 'attribute-changed') {
      const n = 1 + (h % 3);
      const start = (h >>> 3) % ATTRIBUTE_VALUES.length;
      base.attributes = Array.from({ length: n }, (_, k) => ATTRIBUTE_VALUES[(start + k) % ATTRIBUTE_VALUES.length]);
    } else if (p.type === 'account-created') {
      const name = UNKNOWN_ACCOUNTS[(h >>> 2) % UNKNOWN_ACCOUNTS.length];
      Object.assign(base, { accountId: null, accountName: name, accountEmail: null, identityId: null, identityName: null });
    } else if (p.type === 'entitlement-created') {
      const [name, description] = NEW_ENTITLEMENTS[h % NEW_ENTITLEMENTS.length];
      Object.assign(base, { accountId: null, accountName: null, accountEmail: null, identityId: null, identityName: null });
      base.entitlementName = name;
      base.entitlementDescription = description;
    } else if (p.type === 'entitlement-granted' || p.type === 'entitlement-revoked') {
      if (!ent) return [];
      base.entitlementName = ent.name;
      base.entitlementDescription = ent.description;
    }

    if (p.decision) {
      const at = new Date(Date.parse(detectedAt) + ((h % 20) + 2) * HOUR).toISOString();
      const kind = p.decision === 'accept' ? 'accept' : 'revert';
      base.resolution = {
        decision: p.decision,
        ...(p.type === 'attribute-changed'
          ? { attributeDecisions: Object.fromEntries(base.attributes.map((a) => [a.attribute, kind])) }
          : null),
        justification: JUSTIFICATIONS[kind],
        by: CURRENT_ADMIN,
        at,
      };
      if (kind === 'revert') {
        base.task = {
          id: `pt-${id}`,
          reference: taskReference(id),
          operation: revertOperation(p.type, p.decision),
          createdAt: at,
          updatedAt: new Date(Date.parse(at) + 4 * 60000).toISOString(),
          attempts: p.status === 'revert-failed' ? 3 : 1,
          reason: p.status === 'revert-failed' ? FAILED_REASONS[h % FAILED_REASONS.length] : undefined,
        };
      }
    }
    return [base];
  });
}

/** A revert whose connector call has had time to finish is Reverted. */
function settle(changes: OobChange[]): { changes: OobChange[]; moved: boolean } {
  const now = Date.now();
  let moved = false;
  const next = changes.map((c) => {
    if (c.status !== 'reverting' || !c.settlesAt || Date.parse(c.settlesAt) > now) return c;
    moved = true;
    return { ...c, status: 'reverted' as const, settlesAt: undefined, task: c.task && { ...c.task, updatedAt: c.settlesAt } };
  });
  return { changes: next, moved };
}

function changesFor(store: Store, applicationId: string): OobChange[] {
  const stored = store[applicationId]?.changes;
  // An empty stored list was saved before this application had a seed; seed it now.
  return stored && stored.length > 0 ? stored : seedChanges(applicationId);
}

/** Every change found in this application, newest first. */
export function listOobChanges(applicationId: string): OobChange[] {
  const store = read();
  const { changes, moved } = settle(changesFor(store, applicationId));
  if (moved || !store[applicationId]?.changes?.length) {
    store[applicationId] = { ...store[applicationId], changes };
    write(store);
  }
  return [...changes].sort((a, b) => b.detectedAt.localeCompare(a.detectedAt));
}

export function countOpenOobChanges(applicationId: string): number {
  return listOobChanges(applicationId).filter((c) => c.status === 'open').length;
}

/** Whether a revert is still in flight, so the list should look again shortly. */
export const hasRevertInFlight = (changes: OobChange[]) => changes.some((c) => c.status === 'reverting');

export interface OobResolveInput {
  decision: OobDecision;
  justification: string;
  attributeDecisions?: Record<string, 'accept' | 'revert'>;
  /** Per-attribute justifications; `justification` then carries them joined, for lists and exports. */
  attributeJustifications?: Record<string, string>;
  linkedIdentityId?: string;
  /** Bulk: each change's own decision and justification, by change id; overrides the shared ones. */
  perChange?: Record<string, { decision: OobDecision; justification: string }>;
}

function resolveOne(c: OobChange, input: OobResolveInput, at: string, bulk: boolean): OobChange {
  const attributeDecisions =
    c.type === 'attribute-changed'
      ? (input.attributeDecisions ??
        Object.fromEntries(c.attributes.map((a) => [a.attribute, input.decision === 'accept' ? 'accept' : 'revert'])))
      : undefined;
  const reverts = c.type === 'attribute-changed' ? Object.values(attributeDecisions ?? {}).includes('revert') : input.decision !== 'accept';
  const identity =
    c.type === 'account-created' && input.decision === 'accept' && input.linkedIdentityId
      ? listUserIdentities().find((u) => u.id === input.linkedIdentityId)
      : undefined;
  const decision: OobDecision = c.type === 'attribute-changed' ? (reverts ? 'revert' : 'accept') : input.decision;
  return {
    ...c,
    ...(identity ? { identityId: identity.id, identityName: identity.name } : null),
    status: reverts ? 'reverting' : 'accepted',
    settlesAt: reverts ? new Date(Date.parse(at) + REVERT_MS).toISOString() : undefined,
    resolution: {
      decision,
      attributeDecisions,
      attributeJustifications:
        c.type === 'attribute-changed' && input.attributeJustifications
          ? Object.fromEntries(Object.entries(input.attributeJustifications).map(([k, v]) => [k, v.trim()]))
          : undefined,
      linkedIdentity: identity ? { id: identity.id, name: identity.name } : undefined,
      justification: input.justification.trim(),
      by: CURRENT_ADMIN,
      at,
      bulk: bulk || undefined,
    },
    task: reverts
      ? { id: `pt-${c.id}`, reference: taskReference(c.id), operation: revertOperation(c.type, decision), createdAt: at, updatedAt: at, attempts: 1 }
      : undefined,
  };
}

/** Decide one or more Open changes with the same decision and justification. */
export function resolveOobChanges(applicationId: string, ids: string[], input: OobResolveInput): OobChange[] {
  const store = read();
  const at = new Date().toISOString();
  const wanted = new Set(ids);
  const bulk = ids.length > 1;
  const changes = changesFor(store, applicationId).map((c) =>
    wanted.has(c.id) && c.status === 'open'
      ? resolveOne(c, input.perChange?.[c.id] ? { ...input, ...input.perChange[c.id] } : input, at, bulk)
      : c,
  );
  store[applicationId] = { ...store[applicationId], changes };
  write(store);
  return changes.filter((c) => wanted.has(c.id));
}

/** Try a failed revert again. */
export function retryOobRevert(applicationId: string, id: string): void {
  const store = read();
  const at = new Date().toISOString();
  const changes = changesFor(store, applicationId).map((c) =>
    c.id === id && c.status === 'revert-failed' && c.task
      ? {
          ...c,
          status: 'reverting' as const,
          settlesAt: new Date(Date.parse(at) + REVERT_MS).toISOString(),
          task: { ...c.task, attempts: c.task.attempts + 1, updatedAt: at, reason: undefined },
        }
      : c,
  );
  store[applicationId] = { ...store[applicationId], changes };
  write(store);
}

/** A failed revert finished by hand in the application. */
export function completeOobRevert(applicationId: string, id: string): void {
  const store = read();
  const at = new Date().toISOString();
  const changes = changesFor(store, applicationId).map((c) =>
    c.id === id && c.status === 'revert-failed' && c.task ? { ...c, status: 'reverted' as const, task: { ...c.task, updatedAt: at, reason: undefined } } : c,
  );
  store[applicationId] = { ...store[applicationId], changes };
  write(store);
}

/** Every revert task across applications that have been read, for the Provisioning Tasks queue. */
export function listOobRevertTasks(): { change: OobChange; task: OobRevertTask }[] {
  const store = read();
  return Object.keys(store).flatMap((appId) =>
    settle(store[appId].changes ?? []).changes.flatMap((c) => (c.task ? [{ change: c, task: c.task }] : [])),
  );
}
