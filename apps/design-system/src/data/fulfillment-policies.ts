/**
 * Fulfillment Policies: who carries out a provisioning task that a person has to do manually
 * (PDR-0004). Not who approves access; by the time a task exists, the change is already decided.
 *
 * - An application follows one policy, or has custom assignments of its own (PDR-0006). Adding it to a
 *   policy ends its custom assignments, which are kept for when it goes back to them.
 * - An operation with nobody assigned falls back to the Default Policy, and so does every
 *   application whose own policy is a draft or inactive.
 * - The Default Policy has nothing behind it, so each of its operations always has someone. It is
 *   always active and cannot be deleted.
 *
 * What it shares with the other application policies lives in `policy-store.ts`.
 */
import { getGovernanceTeam, listApplications, listGovernanceTeamRows } from './directory';
import { createPolicyStore, type AppPolicy } from './policy-store';

export type OperationGroup = 'Accounts' | 'Entitlements' | 'Licenses' | 'IAM Groups';

export type OperationId =
  | 'account-create'
  | 'account-update'
  | 'account-delete'
  | 'entitlement-create'
  | 'entitlement-delete'
  | 'entitlement-assign'
  | 'entitlement-remove'
  | 'license-assign'
  | 'license-remove'
  | 'group-assign'
  | 'group-remove';

export interface FulfillmentOperation {
  id: OperationId;
  label: string;
  group: OperationGroup;
  /** Only a task about an existing entitlement has an entitlement owner to give it to. */
  entitlementOwner: boolean;
}

export const OPERATIONS: FulfillmentOperation[] = [
  { id: 'account-create', label: 'Create Account', group: 'Accounts', entitlementOwner: false },
  { id: 'account-update', label: 'Update Account', group: 'Accounts', entitlementOwner: false },
  { id: 'account-delete', label: 'Delete Account', group: 'Accounts', entitlementOwner: false },
  { id: 'entitlement-create', label: 'Create Entitlement', group: 'Entitlements', entitlementOwner: false },
  { id: 'entitlement-delete', label: 'Delete Entitlement', group: 'Entitlements', entitlementOwner: true },
  { id: 'entitlement-assign', label: 'Assign Entitlement to Account', group: 'Entitlements', entitlementOwner: true },
  { id: 'entitlement-remove', label: 'Remove Entitlement from Account', group: 'Entitlements', entitlementOwner: true },
  { id: 'license-assign', label: 'Assign License to User', group: 'Licenses', entitlementOwner: false },
  { id: 'license-remove', label: 'Remove License from User', group: 'Licenses', entitlementOwner: false },
  { id: 'group-assign', label: 'Assign IAM Group to Account', group: 'IAM Groups', entitlementOwner: false },
  { id: 'group-remove', label: 'Remove IAM Group from Account', group: 'IAM Groups', entitlementOwner: false },
];

export const OPERATION_GROUPS: OperationGroup[] = ['Accounts', 'Entitlements', 'Licenses', 'IAM Groups'];

/** A relationship to the task's record, resolved to a person when the task is created. */
export const APPLICATION_OWNER = 'role:application-owner';
export const USER_MANAGER = 'role:user-manager';
export const ENTITLEMENT_OWNER = 'role:entitlement-owner';

/** One of the roles above, or a governance team's id. */
export type AssigneeId = string;

const ROLE_LABEL: Record<string, string> = {
  [APPLICATION_OWNER]: 'Application Owner',
  [USER_MANAGER]: 'User Manager',
  [ENTITLEMENT_OWNER]: 'Entitlement Owner',
};

export function assigneeLabel(id: AssigneeId): string {
  return ROLE_LABEL[id] ?? getGovernanceTeam(id)?.name ?? 'Deleted Team';
}

export interface AssigneeOption {
  value: AssigneeId;
  label: string;
  description: string;
  group: 'Responsible Person' | 'Governance Team';
}

const ROLE_DESCRIPTION: Record<string, string> = {
  [APPLICATION_OWNER]: 'Owns the application the task is for.',
  [USER_MANAGER]: 'Manages the person the task is for.',
  [ENTITLEMENT_OWNER]: 'Owns the entitlement the task is about.',
};

/** Who work can be given to. Entitlement Owner only when the operations in question can have one. */
export function assigneeOptions(entitlementOwner: boolean): AssigneeOption[] {
  const roles = [APPLICATION_OWNER, USER_MANAGER, ...(entitlementOwner ? [ENTITLEMENT_OWNER] : [])];
  return [
    ...roles.map((value) => ({ value, label: ROLE_LABEL[value], description: ROLE_DESCRIPTION[value], group: 'Responsible Person' as const })),
    ...listGovernanceTeamRows().map((t) => ({ value: t.id, label: t.name, description: t.description, group: 'Governance Team' as const })),
  ];
}

export type Assignments = Partial<Record<OperationId, AssigneeId[]>>;

export interface FulfillmentPolicy extends AppPolicy {
  assignments: Assignments;
}

export const DEFAULT_POLICY_ID = 'fp-default';

const everyOperation = (ids: AssigneeId[]): Assignments => Object.fromEntries(OPERATIONS.map((o) => [o.id, [...ids]]));

const seed: FulfillmentPolicy[] = [
  {
    id: DEFAULT_POLICY_ID,
    name: 'Default Policy',
    description: 'Covers every application without an active policy of its own.',
    status: 'active',
    isDefault: true,
    assignments: {
      ...everyOperation([APPLICATION_OWNER]),
      'license-assign': ['gt-it-admins'],
      'license-remove': ['gt-it-admins'],
      'group-assign': ['gt-it-admins'],
      'group-remove': ['gt-it-admins'],
    },
    applicationIds: [],
    createdAt: '2026-06-01T09:00:00.000Z',
    updatedAt: '2026-11-30T12:50:00.000Z',
  },
  {
    id: 'fp-finance',
    name: 'Finance Systems',
    description: 'Ledger and billing changes are made by the finance team.',
    status: 'active',
    assignments: {
      'account-create': ['gt-finance'],
      'account-delete': ['gt-finance', 'gt-compliance'],
      'entitlement-assign': [ENTITLEMENT_OWNER, 'gt-finance'],
      'entitlement-remove': [ENTITLEMENT_OWNER, 'gt-finance'],
    },
    applicationIds: ['app-sap', 'app-netsuite'],
    createdAt: '2026-07-14T10:15:00.000Z',
    updatedAt: '2026-12-10T05:02:00.000Z',
  },
  {
    id: 'fp-engineering',
    name: 'Engineering Tools',
    description: 'Source control and cloud changes go to IT, with security on removals.',
    status: 'active',
    assignments: {
      'account-create': ['gt-it-admins'],
      'account-update': ['gt-it-admins'],
      'account-delete': ['gt-it-admins', 'gt-secops'],
      'entitlement-remove': ['gt-it-admins', 'gt-secops'],
    },
    applicationIds: ['app-github', 'app-aws', 'app-jira'],
    createdAt: '2026-08-03T08:40:00.000Z',
    updatedAt: '2026-11-18T14:25:00.000Z',
  },
  {
    id: 'fp-customer',
    name: 'Customer Systems',
    description: 'CRM access set up by the manager of the person who needs it.',
    status: 'inactive',
    assignments: {
      'account-create': [USER_MANAGER],
      'entitlement-assign': [USER_MANAGER, ENTITLEMENT_OWNER],
    },
    applicationIds: ['app-salesforce'],
    createdAt: '2026-08-21T11:05:00.000Z',
    updatedAt: '2026-10-09T07:30:00.000Z',
  },
  {
    id: 'fp-people',
    name: 'People Systems',
    description: '',
    status: 'draft',
    assignments: {},
    applicationIds: [],
    createdAt: '2026-12-01T06:02:00.000Z',
    updatedAt: '2026-12-01T06:02:00.000Z',
  },
];

const policyStore = createPolicyStore<FulfillmentPolicy>({
  storeKey: 'iga.fulfillmentPolicies.v1',
  idPrefix: 'fp',
  seed,
  blank: () => ({ assignments: {} }),
  // Without the Default Policy there is no fallback.
  requiredId: DEFAULT_POLICY_ID,
});

interface CustomFulfillment {
  inForce: boolean;
  assignments: Assignments;
}

const CUSTOM_KEY = 'iga.appFulfillment.v1';

function readCustom(): Record<string, CustomFulfillment> {
  if (typeof window === 'undefined') return {};
  try {
    return (JSON.parse(window.localStorage.getItem(CUSTOM_KEY) ?? 'null') as Record<string, CustomFulfillment> | null) ?? {};
  } catch {
    return {};
  }
}

function writeCustom(applicationId: string, change: Partial<CustomFulfillment>): void {
  const all = readCustom();
  const current = all[applicationId] ?? { inForce: false, assignments: {} };
  window.localStorage.setItem(CUSTOM_KEY, JSON.stringify({ ...all, [applicationId]: { ...current, ...change } }));
}

/** An application's custom assignments, or null while it follows a policy. */
export function customAssignments(applicationId: string): Assignments | null {
  const own = readCustom()[applicationId];
  return own?.inForce ? own.assignments : null;
}

export const fulfillmentPolicies: typeof policyStore = {
  ...policyStore,
  addApplications: (id, applicationIds) => {
    const next = policyStore.addApplications(id, applicationIds);
    if (next && !next.isDefault) applicationIds.filter(customAssignments).forEach((a) => writeCustom(a, { inForce: false }));
    return next;
  },
};

/**
 * Takes an application off its policy and onto assignments of its own. The first time, they start as
 * its active policy's, so nobody's tasks move until the administrator changes something.
 */
export function customizeFulfillment(applicationId: string): void {
  const kept = readCustom()[applicationId]?.assignments;
  const assignments = kept ?? policyStore.activePolicyOf(applicationId)?.assignments ?? {};
  const policy = policyStore.policyOf(applicationId);
  if (policy) policyStore.removeApplication(policy.id, applicationId);
  writeCustom(applicationId, { inForce: true, assignments });
}

export function saveCustomAssignments(applicationId: string, assignments: Assignments): void {
  writeCustom(applicationId, { inForce: true, assignments });
}

/** Puts an application under a policy. Nothing is added to the Default Policy: it is what is left. */
export function followFulfillmentPolicy(applicationId: string, policyId: string): void {
  if (policyId !== DEFAULT_POLICY_ID) {
    fulfillmentPolicies.addApplications(policyId, [applicationId]);
    return;
  }
  const policy = policyStore.policyOf(applicationId);
  if (policy) policyStore.removeApplication(policy.id, applicationId);
  if (customAssignments(applicationId)) writeCustom(applicationId, { inForce: false });
}

/** The applications a policy covers, as ids. Applications deleted since are left out. */
export function coveredApplicationIds(policy: FulfillmentPolicy): string[] {
  const ids = listApplications().map((a) => a.id);
  if (!policy.isDefault) return ids.filter((id) => policy.applicationIds.includes(id));
  return ids.filter((id) => !customAssignments(id) && !fulfillmentPolicies.activePolicyOf(id));
}

export const assignedCount = (p: Pick<FulfillmentPolicy, 'assignments'>) => OPERATIONS.filter((o) => p.assignments[o.id]?.length).length;

/** Sets who each of these operations goes to. Emptying one is refused on the Default Policy. */
export function assignOperations(id: string, changes: Assignments): FulfillmentPolicy | null {
  const policy = fulfillmentPolicies.get(id);
  if (!policy || (policy.isDefault && Object.values(changes).some((to) => to.length === 0))) return policy;
  return fulfillmentPolicies.update(id, { assignments: { ...policy.assignments, ...changes } });
}

/** Who a task goes to: the application's custom assignments or active policy, then the Default Policy. */
export function resolveAssignees(applicationId: string, operationId: OperationId): AssigneeId[] {
  const own = (customAssignments(applicationId) ?? fulfillmentPolicies.activePolicyOf(applicationId)?.assignments)?.[operationId];
  return own?.length ? own : (fulfillmentPolicies.get(DEFAULT_POLICY_ID)?.assignments[operationId] ?? []);
}
