/**
 * Provisioning Policies (PDR-0017): one policy per group of applications for both directions of a
 * change. Its Task Assignment says who carries out a provisioning task that a person has to do
 * manually (PDR-0004); its Out-of-Band Review says which changes made outside IGA are held for review,
 * and who reviews each kind (PDR-0005). Not who approves access: that is the Approval Policy.
 *
 * - An application follows a policy for each of the two jobs, the same one or different ones, or the
 *   Default Policy (PDR-0023). There are no assignments of an application's own: only policies apply.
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
  getUserIdentity,
  listApplications,
  listGovernanceTeamRows,
  listUserIdentities,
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
  /** One line on what the task does, under its name on the Configure tab. */
  description: string;
  /** Only a task about an existing entitlement has an entitlement owner to give it to. */
  entitlementOwner: boolean;
}

export const OPERATIONS: FulfillmentOperation[] = [
  {
    id: "account-create",
    label: "Create Account",
    description: "Creates a new account for a user in the application.",
    group: "Accounts",
    entitlementOwner: false,
  },
  {
    id: "account-update",
    label: "Update Account",
    description: "Changes an account's attributes in the application.",
    group: "Accounts",
    entitlementOwner: false,
  },
  {
    id: "account-delete",
    label: "Delete Account",
    description: "Removes an account from the application.",
    group: "Accounts",
    entitlementOwner: false,
  },
  {
    id: "entitlement-assign",
    label: "Assign Entitlement to Account",
    description: "Gives an account an entitlement in the application.",
    group: "Accounts",
    entitlementOwner: true,
  },
  {
    id: "entitlement-remove",
    label: "Remove Entitlement from Account",
    description: "Takes an entitlement away from an account in the application.",
    group: "Accounts",
    entitlementOwner: true,
  },
  {
    id: "entitlement-create",
    label: "Create Entitlement",
    description: "Creates a new entitlement in the application.",
    group: "Entitlements",
    entitlementOwner: false,
  },
  {
    id: "entitlement-delete",
    label: "Delete Entitlement",
    description: "Removes an entitlement from the application.",
    group: "Entitlements",
    entitlementOwner: true,
  },
  {
    id: "license-assign",
    label: "Assign License to User",
    description: "Gives a user a license in the application.",
    group: "Licenses",
    entitlementOwner: false,
  },
  {
    id: "license-remove",
    label: "Remove License from User",
    description: "Takes a license away from a user in the application.",
    group: "Licenses",
    entitlementOwner: false,
  },
  {
    id: "group-assign",
    label: "Assign IAM Group to Account",
    description: "Adds an account to an IAM group in the application.",
    group: "IAM Groups",
    entitlementOwner: false,
  },
  {
    id: "group-remove",
    label: "Remove IAM Group from Account",
    description: "Removes an account from an IAM group in the application.",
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

/** One of the roles above, a governance team's id, or a user identity's id. */
export type AssigneeId = string;

const ROLE_LABEL: Record<string, string> = {
  [APPLICATION_OWNER]: "Application Owner",
  [USER_MANAGER]: "User Manager",
  [ENTITLEMENT_OWNER]: "Entitlement Owner",
};

export function assigneeLabel(id: AssigneeId): string {
  return ROLE_LABEL[id] ?? getGovernanceTeam(id)?.name ?? getUserIdentity(id)?.name ?? "Deleted Assignee";
}

export interface AssigneeOption {
  value: AssigneeId;
  label: string;
  description: string;
  group: "Responsible Person" | "Governance Team" | "User Identity";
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
    ...listUserIdentities()
      .filter((u) => u.status === "active")
      .map((u) => ({
        value: u.id,
        label: u.name,
        description: u.email,
        group: "User Identity" as const,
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
  /** Who reviews every change made outside IGA. Nobody named goes to the Default Policy's reviewers. */
  oobReviewers?: AssigneeId[];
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
    oobReviewers: [APPLICATION_OWNER],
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
    oobReviewers: ["gt-finance", "gt-it-admins", APPLICATION_OWNER],
    applicationIds: ["app-sap", "app-netsuite", "app-workday"],
    createdAt: "2026-07-14T10:15:00.000Z",
    updatedAt: "2026-12-10T05:02:00.000Z",
  },
  {
    id: "fp-engineering",
    name: "Engineering Tools",
    description:
      "IT makes source control and cloud changes; security reviews new access made outside the product.",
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
    oobReviewers: ["gt-secops"],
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
    oobReviewers: [USER_MANAGER],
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

export const fulfillmentPolicies = policyStore;

/* ------------------------------------------------------------------ which policy, for which job */

/** What an application follows a Provisioning Policy for: its manual tasks, or its out-of-band changes. */
export type PolicyUse = "fulfillment" | "oob";

/**
 * The policy for manual tasks is the one listing the application (`applicationIds`). The policy for
 * out-of-band changes is kept here. Unset, it is the same as for the tasks.
 */
const OOB_POLICY_KEY = "iga.appOobPolicy.v1";

function readOobPolicies(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(OOB_POLICY_KEY) ?? "null") ?? {};
  } catch {
    return {};
  }
}

/** Applications that can have out-of-band changes: connected, and not an identity source. */
function applicationsWithOob(): Set<string> {
  return new Set(
    listApplications()
      .filter((a) => a.externalProvisioning === "enabled" && !applicationIsIdentitySource(a.id))
      .map((a) => a.id),
  );
}

export const applicationHasOob = (applicationId: string): boolean => applicationsWithOob().has(applicationId);

/** The policy chosen for a job, whatever its status. A deleted one leaves the Default Policy. */
export function chosenPolicyFor(applicationId: string, use: PolicyUse): FulfillmentPolicy | null {
  const oob = use === "oob" ? readOobPolicies()[applicationId] : undefined;
  return (
    (oob ? fulfillmentPolicies.get(oob) : fulfillmentPolicies.policyOf(applicationId)) ??
    fulfillmentPolicies.get(DEFAULT_POLICY_ID)
  );
}

/** The policy in force for a job: the chosen one while it is active, or the Default Policy. */
export function policyInForce(applicationId: string, use: PolicyUse): FulfillmentPolicy | null {
  const chosen = chosenPolicyFor(applicationId, use);
  return chosen?.status === "active" ? chosen : fulfillmentPolicies.get(DEFAULT_POLICY_ID);
}

/** Puts an application under a policy for one job. The other job keeps the policy it has. */
export function followPolicyFor(applicationId: string, policyId: string, use: PolicyUse): void {
  // Written down for either job: until then it would move along with the tasks.
  const oob = use === "oob" ? policyId : (chosenPolicyFor(applicationId, "oob")?.id ?? DEFAULT_POLICY_ID);
  window.localStorage.setItem(OOB_POLICY_KEY, JSON.stringify({ ...readOobPolicies(), [applicationId]: oob }));
  if (use === "oob") return;
  // Nothing is added to the Default Policy: it is what is left.
  if (policyId !== DEFAULT_POLICY_ID) {
    fulfillmentPolicies.addApplications(policyId, [applicationId]);
    return;
  }
  const policy = fulfillmentPolicies.policyOf(applicationId);
  if (policy) fulfillmentPolicies.removeApplication(policy.id, applicationId);
}

/** Which jobs an application follows this policy for, out-of-band changes first as on its Policies tab. */
export function policyUsesOf(policy: FulfillmentPolicy, applicationId: string): PolicyUse[] {
  const uses: PolicyUse[] = applicationHasOob(applicationId) ? ["oob", "fulfillment"] : ["fulfillment"];
  // An inactive policy keeps its applications listed, and the Default Policy covers them meanwhile.
  const of = policy.isDefault ? policyInForce : chosenPolicyFor;
  return uses.filter((use) => of(applicationId, use)?.id === policy.id);
}

/** The applications a policy covers for either job, as ids. Applications deleted since are left out. */
export function coveredApplicationIds(policy: FulfillmentPolicy): string[] {
  const withOob = applicationsWithOob();
  const of = policy.isDefault ? policyInForce : chosenPolicyFor;
  return listApplications()
    .map((a) => a.id)
    .filter((id) => of(id, "fulfillment")?.id === policy.id || (withOob.has(id) && of(id, "oob")?.id === policy.id));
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

/** Who a task goes to: the application's active policy, then the Default Policy. */
export function resolveAssignees(
  applicationId: string,
  operationId: OperationId,
): AssigneeId[] {
  const own =
    fulfillmentPolicies.activePolicyOf(applicationId)?.assignments[operationId];
  return own?.length
    ? own
    : (fulfillmentPolicies.get(DEFAULT_POLICY_ID)?.assignments[operationId] ??
        []);
}

/* ------------------------------------------------------------------ out-of-band reviewers */

/** Who reviews a policy's out-of-band changes: its own reviewers, or the Default Policy's. */
export function oobReviewersOf(policy: FulfillmentPolicy | null): AssigneeId[] {
  const own = policy?.oobReviewers ?? [];
  return own.length ? own : (fulfillmentPolicies.get(DEFAULT_POLICY_ID)?.oobReviewers ?? [APPLICATION_OWNER]);
}

/** Sets who reviews a policy's out-of-band changes. The Default Policy always needs someone. */
export function setOobReviewers(id: string, reviewers: AssigneeId[]): FulfillmentPolicy | null {
  const policy = fulfillmentPolicies.get(id);
  if (!policy || (policy.isDefault && reviewers.length === 0)) return policy;
  return fulfillmentPolicies.update(id, { oobReviewers: reviewers });
}

/** Who reviews each kind of change made outside IGA: the reviewers of the policy in force. */
export function oobReviewersFromAssignments(
  applicationId: string,
): Record<OobChangeType, OobNotifyRule> {
  const to = oobReviewersOf(policyInForce(applicationId, "oob"));
  return byType(() => {
    return {
      applicationOwner: to.includes(APPLICATION_OWNER),
      entitlementOwner: to.includes(ENTITLEMENT_OWNER),
      userManager: to.includes(USER_MANAGER),
      teamIds: to.filter((id) => !id.startsWith("role:")),
      userIds: [],
    };
  });
}
