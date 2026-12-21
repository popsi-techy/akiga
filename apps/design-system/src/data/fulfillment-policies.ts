/**
 * Provisioning Policies (PDR-0017): one policy per group of applications for both directions of a
 * change. Its Task Assignment says who carries out a provisioning task that a person has to do
 * manually (PDR-0004); its Out-of-Band Review says which changes made outside IGA are held for review,
 * and who reviews each kind (PDR-0005). Not who approves access: that is the Approval Policy.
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
import {
  applicationIsIdentitySource,
  getGovernanceTeam,
  listApplications,
  listGovernanceTeamRows,
} from "./directory";
import { createPolicyStore, type AppPolicy } from "./policy-store";
import type { OobChangeType, OobNotifyRule } from "./out-of-band";

export type OperationGroup =
  "Accounts" | "Entitlements" | "Licenses" | "IAM Groups";

export type OperationId =
  | "account-create"
  | "account-update"
  | "account-delete"
  | "entitlement-create"
  | "entitlement-delete"
  | "entitlement-assign"
  | "entitlement-remove"
  | "license-assign"
  | "license-remove"
  | "group-assign"
  | "group-remove";

export interface FulfillmentOperation {
  id: OperationId;
  label: string;
  group: OperationGroup;
  /** Only a task about an existing entitlement has an entitlement owner to give it to. */
  entitlementOwner: boolean;
}

export const OPERATIONS: FulfillmentOperation[] = [
  {
    id: "account-create",
    label: "Create Account",
    group: "Accounts",
    entitlementOwner: false,
  },
  {
    id: "account-update",
    label: "Update Account",
    group: "Accounts",
    entitlementOwner: false,
  },
  {
    id: "account-delete",
    label: "Delete Account",
    group: "Accounts",
    entitlementOwner: false,
  },
  {
    id: "entitlement-create",
    label: "Create Entitlement",
    group: "Entitlements",
    entitlementOwner: false,
  },
  {
    id: "entitlement-delete",
    label: "Delete Entitlement",
    group: "Entitlements",
    entitlementOwner: true,
  },
  {
    id: "entitlement-assign",
    label: "Assign Entitlement to Account",
    group: "Entitlements",
    entitlementOwner: true,
  },
  {
    id: "entitlement-remove",
    label: "Remove Entitlement from Account",
    group: "Entitlements",
    entitlementOwner: true,
  },
  {
    id: "license-assign",
    label: "Assign License to User",
    group: "Licenses",
    entitlementOwner: false,
  },
  {
    id: "license-remove",
    label: "Remove License from User",
    group: "Licenses",
    entitlementOwner: false,
  },
  {
    id: "group-assign",
    label: "Assign IAM Group to Account",
    group: "IAM Groups",
    entitlementOwner: false,
  },
  {
    id: "group-remove",
    label: "Remove IAM Group from Account",
    group: "IAM Groups",
    entitlementOwner: false,
  },
];

export const OPERATION_GROUPS: OperationGroup[] = [
  "Accounts",
  "Entitlements",
  "Licenses",
  "IAM Groups",
];

/** A relationship to the task's record, resolved to a person when the task is created. */
export const APPLICATION_OWNER = "role:application-owner";
export const USER_MANAGER = "role:user-manager";
export const ENTITLEMENT_OWNER = "role:entitlement-owner";

/** One of the roles above, or a governance team's id. */
export type AssigneeId = string;

const ROLE_LABEL: Record<string, string> = {
  [APPLICATION_OWNER]: "Application Owner",
  [USER_MANAGER]: "User Manager",
  [ENTITLEMENT_OWNER]: "Entitlement Owner",
};

export function assigneeLabel(id: AssigneeId): string {
  return ROLE_LABEL[id] ?? getGovernanceTeam(id)?.name ?? "Deleted Team";
}

export interface AssigneeOption {
  value: AssigneeId;
  label: string;
  description: string;
  group: "Responsible Person" | "Governance Team";
}

const ROLE_DESCRIPTION: Record<string, string> = {
  [APPLICATION_OWNER]: "Owns the application the task is for.",
  [USER_MANAGER]: "Manages the person the task is for.",
  [ENTITLEMENT_OWNER]: "Owns the entitlement the task is about.",
};

/** Who work can be given to. Entitlement Owner only when the operations in question can have one. */
export function assigneeOptions(entitlementOwner: boolean): AssigneeOption[] {
  const roles = [
    APPLICATION_OWNER,
    USER_MANAGER,
    ...(entitlementOwner ? [ENTITLEMENT_OWNER] : []),
  ];
  return [
    ...roles.map((value) => ({
      value,
      label: ROLE_LABEL[value],
      description: ROLE_DESCRIPTION[value],
      group: "Responsible Person" as const,
    })),
    ...listGovernanceTeamRows().map((t) => ({
      value: t.id,
      label: t.name,
      description: t.description,
      group: "Governance Team" as const,
    })),
  ];
}

export type Assignments = Partial<Record<OperationId, AssigneeId[]>>;

/** Which changes made outside IGA are held for review, and who reviews each kind. */
export interface PolicyReviewRules {
  detect: Record<OobChangeType, boolean>;
  watch: "all" | "selected";
  watchedAttributes: string[];
  /** A kind with nobody named goes to the Default Policy's reviewers for it. */
  reviewers: Record<OobChangeType, OobNotifyRule>;
}

export interface FulfillmentPolicy extends AppPolicy {
  assignments: Assignments;
  rules: PolicyReviewRules;
}

/** The one policy kind: Task Assignment and Out-of-Band Review together. */
export type ProvisioningPolicy = FulfillmentPolicy;

const CHANGE_TYPES: OobChangeType[] = [
  "attribute-changed",
  "account-created",
  "account-disabled",
  "entitlement-granted",
  "entitlement-revoked",
  "entitlement-created",
];
const byType = <T>(fn: (t: OobChangeType) => T) =>
  Object.fromEntries(CHANGE_TYPES.map((t) => [t, fn(t)])) as Record<
    OobChangeType,
    T
  >;
const nobody = (): OobNotifyRule => ({
  applicationOwner: false,
  entitlementOwner: false,
  userManager: false,
  teamIds: [],
  userIds: [],
});

/** Review rules: the kinds held for review, everyone else accepted; the teams named review every kind. */
export function reviewRules(
  types: OobChangeType[] = CHANGE_TYPES,
  teamIds: string[] = [],
): PolicyReviewRules {
  return {
    detect: byType((t) => types.includes(t)),
    watch: "all",
    watchedAttributes: [],
    reviewers: byType(() => ({ ...nobody(), teamIds: [...teamIds] })),
  };
}

/** The Default Policy's reviewers: the application owner, and the entitlement owner on access changes. */
const defaultRules = (): PolicyReviewRules => ({
  ...reviewRules(),
  reviewers: byType((t) => ({
    ...nobody(),
    applicationOwner: true,
    entitlementOwner:
      t === "entitlement-granted" || t === "entitlement-revoked",
  })),
});

export const DEFAULT_POLICY_ID = "fp-default";

const everyOperation = (ids: AssigneeId[]): Assignments =>
  Object.fromEntries(OPERATIONS.map((o) => [o.id, [...ids]]));

const seed: FulfillmentPolicy[] = [
  {
    id: DEFAULT_POLICY_ID,
    name: "Default Policy",
    description:
      "Covers every application without an active policy of its own.",
    status: "active",
    isDefault: true,
    assignments: {
      ...everyOperation([APPLICATION_OWNER]),
      "license-assign": ["gt-it-admins"],
      "license-remove": ["gt-it-admins"],
      "group-assign": ["gt-it-admins"],
      "group-remove": ["gt-it-admins"],
    },
    rules: defaultRules(),
    applicationIds: [],
    createdAt: "2026-06-01T09:00:00.000Z",
    updatedAt: "2026-11-30T12:50:00.000Z",
  },
  {
    id: "fp-finance",
    name: "Finance Systems",
    description: "Ledger and billing changes are made by the finance team.",
    status: "active",
    assignments: {
      "account-create": ["gt-finance"],
      "account-delete": ["gt-finance", "gt-compliance"],
      "entitlement-assign": [ENTITLEMENT_OWNER, "gt-finance"],
      "entitlement-remove": [ENTITLEMENT_OWNER, "gt-finance"],
    },
    rules: reviewRules(CHANGE_TYPES, ["gt-finance"]),
    applicationIds: ["app-sap", "app-netsuite", "app-workday"],
    createdAt: "2026-07-14T10:15:00.000Z",
    updatedAt: "2026-12-10T05:02:00.000Z",
  },
  {
    id: "fp-engineering",
    name: "Engineering Tools",
    description:
      "IT makes source control and cloud changes; security reviews new access made outside IGA.",
    status: "active",
    assignments: {
      "account-create": ["gt-it-admins"],
      "account-update": ["gt-it-admins"],
      "account-delete": ["gt-it-admins", "gt-secops"],
      "entitlement-remove": ["gt-it-admins", "gt-secops"],
    },
    rules: reviewRules(
      ["account-created", "entitlement-granted", "entitlement-created"],
      ["gt-secops"],
    ),
    applicationIds: ["app-github", "app-aws", "app-jira", "app-okta"],
    createdAt: "2026-08-03T08:40:00.000Z",
    updatedAt: "2026-11-18T14:25:00.000Z",
  },
  {
    id: "fp-customer",
    name: "Customer Systems",
    description: "CRM access set up by the manager of the person who needs it.",
    status: "inactive",
    assignments: {
      "account-create": [USER_MANAGER],
      "entitlement-assign": [USER_MANAGER, ENTITLEMENT_OWNER],
    },
    rules: {
      ...reviewRules(["entitlement-granted"]),
      reviewers: byType(() => ({ ...nobody(), userManager: true })),
    },
    applicationIds: ["app-salesforce", "app-zoho-crm"],
    createdAt: "2026-08-21T11:05:00.000Z",
    updatedAt: "2026-10-09T07:30:00.000Z",
  },
  {
    id: "fp-people",
    name: "People Systems",
    description: "",
    status: "draft",
    assignments: {},
    rules: reviewRules(),
    applicationIds: [],
    createdAt: "2026-12-01T06:02:00.000Z",
    updatedAt: "2026-12-01T06:02:00.000Z",
  },
];

const policyStore = createPolicyStore<FulfillmentPolicy>({
  storeKey: "iga.provisioningPolicies.v1",
  idPrefix: "pp",
  seed,
  // A new policy reviews every kind of change, so activating it never accepts one unseen.
  blank: () => ({ assignments: {}, rules: reviewRules() }),
  upgrade: (p) => ({ ...p, rules: p.rules ?? reviewRules() }),
  // Without the Default Policy there is no fallback.
  requiredId: DEFAULT_POLICY_ID,
});

interface CustomFulfillment {
  inForce: boolean;
  assignments: Assignments;
}

const CUSTOM_KEY = "iga.appFulfillment.v1";

function readCustom(): Record<string, CustomFulfillment> {
  if (typeof window === "undefined") return {};
  try {
    return (
      (JSON.parse(window.localStorage.getItem(CUSTOM_KEY) ?? "null") as Record<
        string,
        CustomFulfillment
      > | null) ?? {}
    );
  } catch {
    return {};
  }
}

function writeCustom(
  applicationId: string,
  change: Partial<CustomFulfillment>,
): void {
  const all = readCustom();
  const current = all[applicationId] ?? { inForce: false, assignments: {} };
  window.localStorage.setItem(
    CUSTOM_KEY,
    JSON.stringify({ ...all, [applicationId]: { ...current, ...change } }),
  );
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
    if (next && !next.isDefault)
      applicationIds
        .filter(customAssignments)
        .forEach((a) => writeCustom(a, { inForce: false }));
    return next;
  },
};

/**
 * Gives an application task assignments of its own. It stays on its policy for out-of-band review.
 * The first time, they start as its active policy's, so nobody's tasks move until the administrator
 * changes something.
 */
export function customizeFulfillment(applicationId: string): void {
  const kept = readCustom()[applicationId]?.assignments;
  const assignments =
    kept ?? policyStore.activePolicyOf(applicationId)?.assignments ?? {};
  writeCustom(applicationId, { inForce: true, assignments });
}

export function saveCustomAssignments(
  applicationId: string,
  assignments: Assignments,
): void {
  writeCustom(applicationId, { inForce: true, assignments });
}

/** Puts an application under a policy. Nothing is added to the Default Policy: it is what is left. */
export function followFulfillmentPolicy(
  applicationId: string,
  policyId: string,
): void {
  if (policyId !== DEFAULT_POLICY_ID) {
    fulfillmentPolicies.addApplications(policyId, [applicationId]);
    return;
  }
  const policy = policyStore.policyOf(applicationId);
  if (policy) policyStore.removeApplication(policy.id, applicationId);
  if (customAssignments(applicationId))
    writeCustom(applicationId, { inForce: false });
}

/** The applications a policy covers, as ids. Applications deleted since are left out. */
export function coveredApplicationIds(policy: FulfillmentPolicy): string[] {
  const ids = listApplications().map((a) => a.id);
  if (!policy.isDefault)
    return ids.filter((id) => policy.applicationIds.includes(id));
  return ids.filter((id) => !fulfillmentPolicies.activePolicyOf(id));
}

/** What an application can follow a Provisioning Policy for: its tasks, and its changes made outside IGA. */
export type PolicyUse = "fulfillment" | "oob";

/** Whether an application follows this policy for out-of-band changes (an identity source has none). */
function followsForOob(policy: FulfillmentPolicy, applicationId: string): boolean {
  if (applicationIsIdentitySource(applicationId) || oobCustomAssignments(applicationId)) return false;
  const chosen = oobPolicyOf(applicationId);
  if (!policy.isDefault) return chosen?.id === policy.id;
  // An inactive policy is not in force, so its applications fall back to the Default Policy.
  return !chosen || chosen.id === policy.id || chosen.status !== "active";
}

/** What an application follows this policy for: Fulfillment, Out-of-Band Changes, or both. */
export function policyUsesOf(policy: FulfillmentPolicy, applicationId: string): PolicyUse[] {
  return [
    ...(coveredApplicationIds(policy).includes(applicationId) ? (["fulfillment"] as const) : []),
    ...(followsForOob(policy, applicationId) ? (["oob"] as const) : []),
  ];
}

/**
 * Changes what an application follows a policy for. A use it stops following falls back to the Default
 * Policy; one left out of `change` stays as it is. Out-of-band changes are pinned, so moving its tasks
 * does not quietly move them too. The Default Policy is what is left, so it cannot be set here.
 */
export function setPolicyUses(
  policyId: string,
  applicationId: string,
  change: Partial<Record<PolicyUse, boolean>>,
): void {
  const policy = fulfillmentPolicies.get(policyId);
  if (!policy || policy.isDefault) return;
  const before = policyUsesOf(policy, applicationId);
  const oobBefore = oobCustomAssignments(applicationId) ? null : oobPolicyOf(applicationId);
  const pinned = Boolean(readOob()[applicationId]?.policyId);
  if (change.fulfillment !== undefined && change.fulfillment !== before.includes("fulfillment"))
    followFulfillmentPolicy(applicationId, change.fulfillment ? policyId : DEFAULT_POLICY_ID);
  if (applicationIsIdentitySource(applicationId)) return;
  const wantOob = change.oob ?? before.includes("oob");
  if (wantOob) followOobPolicy(applicationId, policyId);
  else if (before.includes("oob")) followOobPolicy(applicationId, DEFAULT_POLICY_ID);
  else if (!pinned && oobBefore) followOobPolicy(applicationId, oobBefore.id);
}

/** Every application that follows this policy for either use, as ids. */
export function applicationsUsing(policy: FulfillmentPolicy): string[] {
  const tasks = new Set(coveredApplicationIds(policy));
  return listApplications()
    .map((a) => a.id)
    .filter((id) => tasks.has(id) || followsForOob(policy, id));
}

/** The policy in force for an application: its own active policy, or the Default Policy. */
export function policyInForce(applicationId: string): FulfillmentPolicy | null {
  return (
    fulfillmentPolicies.activePolicyOf(applicationId) ??
    fulfillmentPolicies.get(DEFAULT_POLICY_ID)
  );
}

export const reviewedCount = (p: Pick<FulfillmentPolicy, "rules">) =>
  CHANGE_TYPES.filter((t) => p.rules.detect[t]).length;

export const assignedCount = (p: Pick<FulfillmentPolicy, "assignments">) =>
  OPERATIONS.filter((o) => p.assignments[o.id]?.length).length;

/** Sets who each of these operations goes to. Emptying one is refused on the Default Policy. */
export function assignOperations(
  id: string,
  changes: Assignments,
): FulfillmentPolicy | null {
  const policy = fulfillmentPolicies.get(id);
  if (
    !policy ||
    (policy.isDefault && Object.values(changes).some((to) => to.length === 0))
  )
    return policy;
  return fulfillmentPolicies.update(id, {
    assignments: { ...policy.assignments, ...changes },
  });
}

/** Who a task goes to: the application's custom assignments or active policy, then the Default Policy. */
export function resolveAssignees(
  applicationId: string,
  operationId: OperationId,
): AssigneeId[] {
  const own = (customAssignments(applicationId) ??
    fulfillmentPolicies.activePolicyOf(applicationId)?.assignments)?.[
    operationId
  ];
  return own?.length
    ? own
    : (fulfillmentPolicies.get(DEFAULT_POLICY_ID)?.assignments[operationId] ??
        []);
}

/**
 * A change made outside IGA is the same operation as one IGA would carry out, so it goes to the same
 * people: one Task Assignment for both directions, with no separate review setup.
 */
export const OOB_OPERATION: Record<OobChangeType, OperationId> = {
  "attribute-changed": "account-update",
  "account-created": "account-create",
  "account-disabled": "account-delete",
  "entitlement-granted": "entitlement-assign",
  "entitlement-revoked": "entitlement-remove",
  "entitlement-created": "entitlement-create",
};

/* ------------------------------------------------------------------ out-of-band choice */

/**
 * Out-of-band changes are set apart from provisioning tasks on an application: it can follow a
 * different Provisioning Policy for them, or have custom assignments of their own. The settings are
 * the same Task Assignment either way. Unset, it follows the same policy as its provisioning tasks.
 */
interface OobChoice {
  policyId?: string;
  custom?: boolean;
  assignments?: Assignments;
}

const OOB_KEY = "iga.appOobAssignment.v1";

function readOob(): Record<string, OobChoice> {
  if (typeof window === "undefined") return {};
  try {
    return (JSON.parse(window.localStorage.getItem(OOB_KEY) ?? "null") as Record<string, OobChoice> | null) ?? {};
  } catch {
    return {};
  }
}

function writeOob(applicationId: string, change: OobChoice): void {
  const all = readOob();
  window.localStorage.setItem(OOB_KEY, JSON.stringify({ ...all, [applicationId]: { ...all[applicationId], ...change } }));
}

/** The application's own out-of-band assignments, or null while it follows a policy for them. */
export function oobCustomAssignments(applicationId: string): Assignments | null {
  const own = readOob()[applicationId];
  return own?.custom ? (own.assignments ?? {}) : null;
}

/** The policy the application follows for out-of-band changes; null while it uses custom assignments. */
export function oobPolicyOf(applicationId: string): FulfillmentPolicy | null {
  if (oobCustomAssignments(applicationId)) return null;
  const chosen = readOob()[applicationId]?.policyId;
  return (
    (chosen ? fulfillmentPolicies.get(chosen) : null) ??
    fulfillmentPolicies.policyOf(applicationId) ??
    fulfillmentPolicies.get(DEFAULT_POLICY_ID)
  );
}

export function followOobPolicy(applicationId: string, policyId: string): void {
  writeOob(applicationId, { policyId, custom: false });
}

/** Custom out-of-band assignments, starting the first time from the policy it followed for them. */
export function customizeOob(applicationId: string): void {
  const kept = readOob()[applicationId]?.assignments;
  writeOob(applicationId, { custom: true, assignments: kept ?? oobPolicyOf(applicationId)?.assignments ?? {} });
}

export function saveOobCustomAssignments(applicationId: string, assignments: Assignments): void {
  writeOob(applicationId, { custom: true, assignments });
}

/** Who an out-of-band change goes to: custom, or the chosen policy while it is active, then the Default Policy. */
export function resolveOobAssignees(applicationId: string, operationId: OperationId): AssigneeId[] {
  const policy = oobPolicyOf(applicationId);
  const own = (oobCustomAssignments(applicationId) ?? (policy?.status === "active" ? policy.assignments : undefined))?.[operationId];
  return own?.length ? own : (fulfillmentPolicies.get(DEFAULT_POLICY_ID)?.assignments[operationId] ?? []);
}

/** Who reviews each kind of change made outside IGA: whoever that operation is assigned to. */
export function oobReviewersFromAssignments(
  applicationId: string,
): Record<OobChangeType, OobNotifyRule> {
  return byType((t) => {
    const to = resolveOobAssignees(applicationId, OOB_OPERATION[t]);
    return {
      applicationOwner: to.includes(APPLICATION_OWNER),
      entitlementOwner: to.includes(ENTITLEMENT_OWNER),
      userManager: to.includes(USER_MANAGER),
      teamIds: to.filter((id) => !id.startsWith("role:")),
      userIds: [],
    };
  });
}
