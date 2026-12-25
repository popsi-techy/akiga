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
import {
  applicationIsIdentitySource,
  getAppAccountDetail,
  getApplicationDetail,
  listApplications,
  listUserIdentities,
} from "@/data/directory";
import {
  addAccountEntitlements,
  removeAccountEntitlement,
} from "@/data/app-accounts-store";
import { listObjectSyncRuns, type SyncTrigger } from "@/data/reconciliation";
import {
  ALL_IGA_ATTRIBUTES,
  IGA_ATTRIBUTES,
  OOB_TEST_APP_ID,
  listConnectionEvents,
  type EventKind,
} from "@/data/connection-events";
import { listCustomAttributes } from "@/data/custom-attributes";
import { singleReviewers } from "@/data/out-of-band-policies";
import {
  DEFAULT_POLICY_ID,
  followPolicyFor,
  fulfillmentPolicies,
  oobReviewersFromAssignments,
  policyInForce,
  policyUsesOf,
  type PolicyUse,
} from "@/data/fulfillment-policies";
import { seedOf } from "@/lib/seed";
import { catalogApps } from "@/data/seed";

/* ------------------------------------------------------------------ change types */

export type OobChangeType =
  | "attribute-changed"
  | "account-created"
  | "account-disabled"
  | "entitlement-granted"
  | "entitlement-revoked"
  | "entitlement-created";

export type OobSubject = "account" | "entitlement";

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
    id: "attribute-changed",
    subject: "account",
    label: "Account attribute changes",
    description: "An attribute on an account is edited in the application.",
    changeLabel: "Account Attribute Changed",
  },
  {
    id: "account-created",
    subject: "account",
    label: "Accounts created",
    description: "An account appears that the product did not provision.",
    changeLabel: "Account Created",
  },
  {
    id: "account-disabled",
    subject: "account",
    label: "Accounts disabled",
    description: "An active account is disabled in the application.",
    changeLabel: "Account Disabled",
  },
  {
    id: "entitlement-granted",
    subject: "entitlement",
    label: "Entitlements granted",
    description: "An account gains an entitlement that the product did not assign.",
    changeLabel: "Entitlement Granted",
  },
  {
    id: "entitlement-revoked",
    subject: "entitlement",
    label: "Entitlements revoked",
    description: "An account loses an entitlement that the product assigned.",
    changeLabel: "Entitlement Revoked",
  },
  {
    id: "entitlement-created",
    subject: "entitlement",
    label: "Entitlements created",
    description: "A new entitlement appears in the application.",
    changeLabel: "Entitlement Created",
  },
];

export const oobTypeMeta = (t: OobChangeType) =>
  OOB_CHANGE_TYPES.find((m) => m.id === t)!;

/* ------------------------------------------------------------------ decisions */

/**
 * `accept` takes the change into IGA. Every other decision undoes it in the application through a
 * provisioning task: `revert` puts back what was there, `disable` and `delete` remove an account
 * (or entitlement) nobody provisioned.
 */
export type OobDecision = "accept" | "revert" | "disable" | "delete";

export interface OobDecisionOption {
  id: OobDecision;
  label: string;
  /** What happens, in one line under the option. */
  description: string;
}

// One vocabulary for every change: Accept or Revert. The description says what that does
// for this change type (a created item is reverted by deleting it).
export const OOB_DECISIONS: Record<OobChangeType, OobDecisionOption[]> = {
  "attribute-changed": [
    { id: "accept", label: "Accept", description: "The product takes the new value." },
    {
      id: "revert",
      label: "Revert",
      description: "The application is set back to the old value.",
    },
  ],
  "account-created": [
    {
      id: "accept",
      label: "Accept",
      description: "The account is kept and linked to a user identity.",
    },
    {
      id: "delete",
      label: "Revert",
      description: "The account is deleted from the application.",
    },
  ],
  "account-disabled": [
    {
      id: "accept",
      label: "Accept",
      description: "The account stays disabled.",
    },
    {
      id: "revert",
      label: "Revert",
      description: "The account is enabled again in the application.",
    },
  ],
  "entitlement-granted": [
    {
      id: "accept",
      label: "Accept",
      description: "The account keeps the entitlement, and the product records it.",
    },
    {
      id: "revert",
      label: "Revert",
      description: "The entitlement is removed from the account.",
    },
  ],
  "entitlement-revoked": [
    {
      id: "accept",
      label: "Accept",
      description: "The account goes without the entitlement.",
    },
    {
      id: "revert",
      label: "Revert",
      description: "The entitlement is assigned to the account again.",
    },
  ],
  "entitlement-created": [
    {
      id: "accept",
      label: "Accept",
      description: "The entitlement joins this application’s catalog.",
    },
    {
      id: "delete",
      label: "Revert",
      description: "The entitlement is deleted from the application.",
    },
  ],
};

/** The decisions every one of these change types offers — what a bulk resolve can apply. */
export function sharedDecisions(types: OobChangeType[]): OobDecisionOption[] {
  const unique = [...new Set(types)];
  if (unique.length === 0) return [];
  if (unique.length === 1) return OOB_DECISIONS[unique[0]];
  const ids = unique.map((t) => new Set(OOB_DECISIONS[t].map((o) => o.id)));
  const common = (["accept", "revert"] as OobDecision[]).filter((id) =>
    ids.every((s) => s.has(id)),
  );
  return common.map((id) =>
    id === "accept"
      ? {
          id,
          label: "Accept",
          description: "Each change is taken into the product as it is.",
        }
      : {
          id,
          label: "Revert",
          description: "Each change is undone in the application.",
        },
  );
}

export const decisionLabel = (type: OobChangeType, d: OobDecision) =>
  OOB_DECISIONS[type].find((o) => o.id === d)?.label ?? d;

/* ------------------------------------------------------------------ changes */

export type OobStatus =
  "open" | "accepted" | "reverting" | "reverted" | "revert-failed";

export const OOB_STATUS_LABEL: Record<OobStatus, string> = {
  open: "Pending",
  accepted: "Accepted",
  reverting: "Reverting",
  reverted: "Reverted",
  "revert-failed": "Revert Failed",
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
  attributeDecisions?: Record<string, "accept" | "revert">;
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
  /** `trigger` is optional: changes saved before it was recorded read as Auto. */
  syncRun: {
    id: string;
    event: string;
    at: string;
    trigger?: SyncTrigger;
  } | null;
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
  if (c.type === "attribute-changed")
    return c.attributes.length === 1
      ? c.attributes[0].label
      : `${c.attributes.length} attributes`;
  if (oobTypeMeta(c.type).subject === "entitlement")
    return c.entitlementName ?? "";
  if (c.type === "account-created") return "Not linked to a user identity";
  return "Disabled in the application";
}

/* ------------------------------------------------------------------ attributes */

export interface WatchableAttribute {
  id: string;
  label: string;
  group: "standard" | "custom";
}

/** What an attribute-change rule can watch: the profile attributes, then the tenant's own. */
export function watchableAttributes(): WatchableAttribute[] {
  const standard = IGA_ATTRIBUTES["user-profile"].map((a) => ({
    id: a.value,
    label: a.label,
    group: "standard" as const,
  }));
  const customUser = IGA_ATTRIBUTES["custom-user"].map((a) => ({
    id: a.value,
    label: a.label,
    group: "custom" as const,
  }));
  const tenant = listCustomAttributes().map((a) => ({
    id: a.attributeName,
    label: a.displayName,
    group: "custom" as const,
  }));
  const seen = new Set<string>();
  return [...standard, ...customUser, ...tenant].filter((a) =>
    seen.has(a.id) ? false : (seen.add(a.id), true),
  );
}

/* ------------------------------------------------------------------ settings */

export type OobRecipient =
  "applicationOwner" | "entitlementOwner" | "userManager";

export const OOB_RECIPIENTS: { id: OobRecipient; label: string }[] = [
  { id: "applicationOwner", label: "Application Owner" },
  { id: "entitlementOwner", label: "Entitlement Owner" },
  { id: "userManager", label: "User Manager" },
];

/** Why a recipient cannot be told about a change type, or null when it can. */
export function recipientUnavailable(
  type: OobChangeType,
  r: OobRecipient,
): string | null {
  if (r === "entitlementOwner" && oobTypeMeta(type).subject === "account")
    return "Account changes have no entitlement owner";
  if (r === "entitlementOwner" && type === "entitlement-created")
    return "A new entitlement has no owner yet";
  if (r === "userManager" && type === "account-created")
    return "An unknown account has no user, so no manager";
  if (r === "userManager" && type === "entitlement-created")
    return "A new entitlement belongs to no user";
  return null;
}

export interface OobNotifyRule {
  applicationOwner: boolean;
  entitlementOwner: boolean;
  userManager: boolean;
  teamIds: string[];
  userIds: string[];
}

export type OobDetectionScope = "all" | "custom";

export interface OobDetectionSettings {
  /**
   * The application reviews by rules of its own instead of its Provisioning Policy's (PDR-0017).
   * Without it, the application's policy decides, or the Default Policy when it has none.
   */
  custom?: boolean;
  /**
   * Which changes a sync holds (PDR-0022): `custom` follows `detect`, `watch` and `watchedAttributes`
   * below; without it, every change is held.
   */
  scope?: OobDetectionScope;
  /** Detection is turned off on the application: every change is accepted. The choice above is kept. */
  off?: boolean;
  /** Whether anything is detected. Set up per fetch event, it is on when either subject is. */
  enabled: boolean;
  /** Set up per fetch event (Manage Connections): accounts and entitlements switch on separately. */
  subjects?: Record<OobSubject, boolean>;
  /** When the first sync after turning detection on set the baseline; nothing before it is flagged. */
  baselineAt?: Record<OobSubject, string | undefined>;
  /**
   * Inbound change approval, set on the Policies tab: `auto` approves every change found on sync;
   * `manage` holds the types marked in `detect` (Requires Review) and approves the rest.
   */
  policy?: "auto" | "manage";
  /**
   * Set once the change types to review are saved from the Approval for Out-of-Band Changes drawer.
   * Until then, turning review on starts with none chosen, so the admin picks them.
   */
  reviewConfigured?: boolean;
  /** Requires Review per change type, under the `manage` policy. Kept while the policy is `auto`. */
  detect: Record<OobChangeType, boolean>;
  watch: "all" | "selected";
  watchedAttributes: string[];
}

/** What needs review, and by whom: the part an application sets itself or takes from a policy. */
export interface OobReviewRules {
  detect: Record<OobChangeType, boolean>;
  watch: "all" | "selected";
  watchedAttributes: string[];
  /** One set of reviewers for every change type. */
  reviewers: OobNotifyRule;
}

export interface OobSettings {
  detection: OobDetectionSettings;
  /** Who reviews, by change type. The same set for every type: read it with `oobReviewers`. */
  notifications: Record<OobChangeType, OobNotifyRule>;
  updatedAt?: string;
}

const allTypes = <T>(fn: (t: OobChangeType) => T) =>
  Object.fromEntries(OOB_CHANGE_TYPES.map((m) => [m.id, fn(m.id)])) as Record<
    OobChangeType,
    T
  >;

/** The one set of reviewers an application has. */
export const oobReviewers = (s: OobSettings): OobNotifyRule =>
  singleReviewers(s.notifications);

export function defaultOobSettings(): OobSettings {
  return {
    detection: {
      enabled: true,
      detect: allTypes(() => true),
      watch: "all",
      watchedAttributes: [],
    },
    notifications: allTypes((t) => ({
      applicationOwner: true,
      entitlementOwner:
        t === "entitlement-granted" || t === "entitlement-revoked",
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
  /** The seed the stored grants were made with; an older one is refreshed once (see `calmGrants`). */
  grantSeed?: number;
}
type Store = Record<string, AppStore>;

const STORE_KEY = "iga.out-of-band.v1";
const hasWindow = () => typeof window !== "undefined";
const CURRENT_ADMIN = "Aman Kumar";
/** How long a revert takes in the prototype before it settles. */
const REVERT_MS = 6000;
const HOUR = 3600000;

function read(): Store {
  if (!hasWindow()) return {};
  try {
    return (
      (JSON.parse(window.localStorage.getItem(STORE_KEY) ?? "{}") as Store) ??
      {}
    );
  } catch {
    return {};
  }
}

function write(store: Store) {
  if (hasWindow())
    window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

/** Whether out-of-band changes apply: an authoritative identity source is where changes start. */
export function supportsOutOfBand(applicationId: string): boolean {
  return !applicationIsIdentitySource(applicationId);
}

/** Settings saved when each change type had its own reviewers become one set for all of them. */
const sameForAll = (n: Record<OobChangeType, OobNotifyRule>) => {
  const reviewers = singleReviewers(n);
  return allTypes(() => reviewers);
};

/** The application's own settings, whether or not a policy is in force over them. */
function ownOobSettings(applicationId: string): OobSettings {
  const s = read()[applicationId]?.settings;
  const d =
    applicationId === OOB_TEST_APP_ID
      ? oobTestDefaults()
      : defaultOobSettings();
  // A newly onboarded application starts with review off: changes are accepted automatically
  // until the admin turns review on. The seeded demo applications keep review on.
  if (!catalogApps.some((a) => a.id === applicationId))
    d.detection = { ...d.detection, enabled: false, policy: "auto" };
  if (!s) return { ...d, notifications: sameForAll(d.notifications) };
  return {
    detection: {
      ...d.detection,
      ...s.detection,
      detect: { ...d.detection.detect, ...s.detection?.detect },
    },
    notifications: sameForAll({ ...d.notifications, ...s.notifications }),
    updatedAt: s.updatedAt,
  };
}

/** Whether the application reviews by rules of its own, not its Provisioning Policy's. */
export const oobUsesOwnRules = (applicationId: string) =>
  Boolean(ownOobSettings(applicationId).detection.custom);

/**
 * The settings in force (PDR-0017). Review is never switched off: the application's own rules when it
 * has them, or else its active Provisioning Policy's, or the Default Policy's. A kind of change the
 * rules do not hold is accepted automatically; one held with nobody named goes to the Default
 * Policy's reviewers for it.
 */
export function getOobSettings(applicationId: string): OobSettings {
  const own = ownOobSettings(applicationId);
  const managed = {
    ...own.detection,
    enabled: true,
    subjects: { account: true, entitlement: true },
    policy: "manage" as const,
  };
  // An application's own task assignments already cover its out-of-band changes, so it has no
  // separate review rules: custom means custom assignments, the same as for provisioning tasks.
  if (!supportsOutOfBand(applicationId)) return { ...own, detection: managed };
  // Every change found outside IGA is held, unless the application detects only some (PDR-0022). It
  // goes to whoever the same operation is assigned to.
  const policy = policyInForce(applicationId, "oob");
  return {
    detection: {
      ...managed,
      ...getOobDetectionScope(applicationId).rules,
      // Off holds nothing new. `enabled` stays on, so changes already waiting keep their reviewers.
      ...(oobDetectionIsOn(applicationId) ? {} : { detect: allTypes(() => false) }),
    },
    notifications: oobReviewersFromAssignments(applicationId),
    updatedAt: policy?.updatedAt ?? own.updatedAt,
  };
}

const reviewerCount = (r: OobNotifyRule | undefined) =>
  r
    ? Number(r.applicationOwner) +
      Number(r.entitlementOwner) +
      Number(r.userManager) +
      r.teamIds.length +
      r.userIds.length
    : 0;

/**
 * Choosing which changes are detected is not confirmed yet (PDR-0022). `false` removes the setting
 * everywhere and detects every change; saved choices are kept but not used.
 */
export const OOB_DETECTION_ENABLED: boolean = true;

/** The part of detection an application chooses for itself: kinds of change, and attributes. */
export type OobDetectionRules = Pick<
  OobDetectionSettings,
  "detect" | "watch" | "watchedAttributes"
>;

const everyChange = (): OobDetectionRules => ({
  detect: allTypes(() => true),
  watch: "all",
  watchedAttributes: [],
});

/** Whether an application detects every change or only some, and which. */
export function getOobDetectionScope(applicationId: string): {
  scope: OobDetectionScope;
  rules: OobDetectionRules;
} {
  const d = ownOobSettings(applicationId).detection;
  if (!OOB_DETECTION_ENABLED || d.scope !== "custom")
    return { scope: "all", rules: everyChange() };
  return {
    scope: "custom",
    rules: {
      detect: d.detect,
      watch: d.watch,
      watchedAttributes: d.watchedAttributes,
    },
  };
}

/** Whether an application detects out-of-band changes at all. On unless an administrator turned it off. */
export const oobDetectionIsOn = (applicationId: string): boolean =>
  !OOB_DETECTION_ENABLED || !ownOobSettings(applicationId).detection.off;

/** Turns detection on or off. What it detects is kept, and so are changes already waiting. */
export function setOobDetectionOn(applicationId: string, on: boolean): void {
  saveOobDetection(applicationId, { ...ownOobSettings(applicationId).detection, off: !on });
}

/** Every kind and every attribute chosen is All Changes. Changes already waiting are not touched. */
export function saveOobDetectionRules(
  applicationId: string,
  rules: OobDetectionRules,
): void {
  const all =
    rules.watch === "all" && OOB_CHANGE_TYPES.every((t) => rules.detect[t.id]);
  saveOobDetection(applicationId, {
    ...ownOobSettings(applicationId).detection,
    ...rules,
    scope: all ? "all" : "custom",
  });
}

export function saveOobDetection(
  applicationId: string,
  detection: OobDetectionSettings,
): OobSettings {
  const store = read();
  const next: OobSettings = {
    ...ownOobSettings(applicationId),
    detection,
    updatedAt: new Date().toISOString(),
  };
  store[applicationId] = { ...store[applicationId], settings: next };
  write(store);
  return next;
}

export function saveOobNotifications(
  applicationId: string,
  notifications: Record<OobChangeType, OobNotifyRule>,
): OobSettings {
  const store = read();
  const next: OobSettings = {
    ...ownOobSettings(applicationId),
    notifications,
    updatedAt: new Date().toISOString(),
  };
  store[applicationId] = { ...store[applicationId], settings: next };
  write(store);
  return next;
}

/* ------------------------------------------------------------------ per-event setup */

/**
 * Inbound detection runs on every application's fetch syncs; what needs review is set on its
 * Policies tab (PDR-0006). The standalone Out-of-Band Change Detection section is
 * no longer shown; the argument stays so one app can opt out again if needed.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const oobSetOnEvents = (_applicationId: string) => true;

/** The fetch event whose syncs find each subject's changes. */
export const OOB_SUBJECT_EVENT: Record<OobSubject, EventKind> = {
  account: "accounts-fetch",
  entitlement: "entitlements-fetch",
};
export const oobSubjectOfEvent = (kind: EventKind): OobSubject | null =>
  kind === "accounts-fetch"
    ? "account"
    : kind === "entitlements-fetch"
      ? "entitlement"
      : null;
export const OOB_SUBJECT_LABEL: Record<OobSubject, string> = {
  account: "Accounts",
  entitlement: "Entitlements",
};

/** The attributes an account fetch maps, the only ones a change can be compared on. */
export function mappedWatchableAttributes(
  applicationId: string,
): WatchableAttribute[] {
  const fetch = listConnectionEvents(applicationId).find(
    (e) => e.kind === "accounts-fetch",
  );
  if (!fetch) return [];
  const label = new Map(ALL_IGA_ATTRIBUTES.map((a) => [a.value, a.label]));
  const seen = new Set<string>();
  return fetch.attributes
    .filter((m) => m.source === "user-profile" || m.source === "custom-user")
    .filter(
      (m) =>
        m.igaAttribute &&
        m.igaAttribute !== "status" &&
        !seen.has(m.igaAttribute) &&
        (seen.add(m.igaAttribute), true),
    )
    .map((m) => ({
      id: m.igaAttribute,
      label: label.get(m.igaAttribute) ?? m.igaAttribute,
      group: m.source === "custom-user" ? "custom" : "standard",
    }));
}

/** The outbound call a reverting decision needs; without it the revert is a manual task. */
export function revertEventKind(
  type: OobChangeType,
  decision: OobDecision,
): EventKind | null {
  if (decision === "accept") return null;
  if (type === "attribute-changed") return "account-update";
  if (type === "account-created")
    return decision === "disable" ? "account-update" : "account-delete";
  if (type === "account-disabled") return "account-update";
  if (type === "entitlement-granted") return "account-entitlement-revocation";
  if (type === "entitlement-revoked") return "account-entitlement-assignment";
  return "group-delete";
}

/** Each reverting decision of a subject's change types, and whether the application can run it. */
export function revertReadiness(applicationId: string, subject: OobSubject) {
  const events = listConnectionEvents(applicationId);
  return OOB_CHANGE_TYPES.filter((t) => t.subject === subject).flatMap((t) =>
    OOB_DECISIONS[t.id]
      .filter((d) => d.id !== "accept")
      .map((d) => {
        const kind = revertEventKind(t.id, d.id)!;
        const event = events.find(
          (e) => e.kind === kind && e.enabled && e.url.trim() !== "",
        );
        return { type: t.id, decision: d, kind, ready: Boolean(event) };
      }),
  );
}

/** Saves one subject's part of the setup: its switch, its change types, its watch-list and reviewers. */
export function saveOobSubjectSettings(
  applicationId: string,
  subject: OobSubject,
  part: {
    on: boolean;
    detect: Partial<Record<OobChangeType, boolean>>;
    watch?: "all" | "selected";
    watchedAttributes?: string[];
    reviewers: Partial<Record<OobChangeType, OobNotifyRule>>;
  },
): OobSettings {
  const store = read();
  const cur = ownOobSettings(applicationId);
  const subjects = {
    account: false,
    entitlement: false,
    ...cur.detection.subjects,
    [subject]: part.on,
  };
  const wasOn = cur.detection.subjects?.[subject] ?? false;
  const detection: OobDetectionSettings = {
    ...cur.detection,
    subjects,
    enabled: subjects.account || subjects.entitlement,
    detect: { ...cur.detection.detect, ...part.detect },
    watch: part.watch ?? cur.detection.watch,
    watchedAttributes:
      part.watchedAttributes ?? cur.detection.watchedAttributes,
    // Turning a subject on again starts a new baseline at its next sync.
    baselineAt: {
      account: undefined,
      entitlement: undefined,
      ...cur.detection.baselineAt,
      ...(part.on && !wasOn ? { [subject]: undefined } : null),
    },
  };
  const next: OobSettings = {
    ...cur,
    detection,
    notifications: { ...cur.notifications, ...part.reviewers },
    updatedAt: new Date().toISOString(),
  };
  store[applicationId] = { ...store[applicationId], settings: next };
  write(store);
  return next;
}

function oobTestDefaults(): OobSettings {
  const d = defaultOobSettings();
  return {
    detection: {
      enabled: true,
      custom: true,
      policy: "manage",
      subjects: { account: true, entitlement: true },
      detect: allTypes(() => true),
      watch: "all",
      watchedAttributes: [
        "jobTitle",
        "department",
        "manager",
        "location",
        "costCentre",
      ],
      baselineAt: {
        account: "2026-07-16T10:00:00.000Z",
        entitlement: "2026-07-16T10:05:00.000Z",
      },
    },
    notifications: {
      ...d.notifications,
      "attribute-changed": {
        applicationOwner: true,
        entitlementOwner: false,
        userManager: true,
        teamIds: [],
        userIds: [],
      },
      "account-created": {
        applicationOwner: true,
        entitlementOwner: false,
        userManager: false,
        teamIds: ["gt-app-owners"],
        userIds: ["o-catherine"],
      },
      "account-disabled": {
        applicationOwner: true,
        entitlementOwner: false,
        userManager: true,
        teamIds: [],
        userIds: [],
      },
      "entitlement-granted": {
        applicationOwner: true,
        entitlementOwner: true,
        userManager: false,
        teamIds: ["gt-app-owners"],
        userIds: ["o-catherine"],
      },
      "entitlement-revoked": {
        applicationOwner: false,
        entitlementOwner: true,
        userManager: true,
        teamIds: [],
        userIds: [],
      },
      "entitlement-created": {
        applicationOwner: true,
        entitlementOwner: false,
        userManager: false,
        teamIds: [],
        userIds: ["o-catherine"],
      },
    },
  };
}

/* ------------------------------------------------------------------ out-of-band change approval */

export type OobApprovalPolicy = "auto" | "manage";

/** The policy in force: an older setup without one manages when detection was on. */
export const oobApprovalPolicy = (s: OobSettings): OobApprovalPolicy =>
  s.detection.policy ?? (s.detection.enabled ? "manage" : "auto");

/** Whether a change type is held for review, or approved automatically. */
export const oobRequiresReview = (s: OobSettings, t: OobChangeType) =>
  oobApprovalPolicy(s) === "manage" && Boolean(s.detection.detect[t]);

/** Saved on past decisions, so the value stays as it was. Never shown. */
export const AUTO_APPROVER = "Inbound Change Approval";

/** Pending changes a setup would approve on save: those whose type it no longer reviews. */
export function oobPendingToAutoApprove(
  applicationId: string,
  s: Pick<OobDetectionSettings, "policy" | "detect">,
): OobChange[] {
  const reviewed = (t: OobChangeType) =>
    s.policy === "manage" && Boolean(s.detect[t]);
  return listOobChanges(applicationId).filter(
    (c) => c.status === "open" && !reviewed(c.type),
  );
}

/**
 * Saves the approval setup. Detection always runs, so every change is recorded: types that require
 * review are held as Pending; the rest, including any already pending, are accepted by the policy.
 */
export function saveOobApproval(
  applicationId: string,
  part: OobReviewRules & { policy: OobApprovalPolicy },
  /** True when saved from the drawer: the change types to review are now the admin's choice. */
  configured = false,
): OobSettings {
  const toApprove = new Set(
    oobPendingToAutoApprove(applicationId, part).map((c) => c.id),
  );
  const store = read();
  const cur = ownOobSettings(applicationId);
  const detection: OobDetectionSettings = {
    ...cur.detection,
    custom: true,
    enabled: true,
    subjects: { account: true, entitlement: true },
    policy: part.policy,
    reviewConfigured: cur.detection.reviewConfigured || configured,
    detect: part.detect,
    watch: part.watch,
    watchedAttributes: part.watchedAttributes,
  };
  const at = new Date().toISOString();
  const changes = changesFor(store, applicationId).map((c) =>
    toApprove.has(c.id)
      ? {
          ...c,
          status: "accepted" as const,
          resolution: {
            decision: "accept" as const,
            justification: `Approved automatically: ${oobTypeMeta(c.type).changeLabel} changes do not require review.`,
            by: AUTO_APPROVER,
            at,
          },
        }
      : c,
  );
  store[applicationId] = {
    ...store[applicationId],
    settings: {
      ...cur,
      detection,
      notifications: allTypes(() => part.reviewers),
      updatedAt: at,
    },
    changes,
  };
  write(store);
  applyAccepted(changes.filter((c) => toApprove.has(c.id)));
  return store[applicationId].settings!;
}

/**
 * Gives an application review rules of its own. The first time, they start as the rules in force,
 * so nothing changes until the administrator edits them. Pending changes stay pending.
 */
export function customizeOob(applicationId: string): void {
  const own = ownOobSettings(applicationId);
  const start = own.detection.reviewConfigured
    ? own
    : getOobSettings(applicationId);
  saveOobDetection(applicationId, {
    ...start.detection,
    custom: true,
    reviewConfigured: true,
    policy: "manage",
  });
  if (!own.detection.reviewConfigured)
    saveOobNotifications(applicationId, sameForAll(start.notifications));
}

/**
 * Puts an application under a Provisioning Policy for one job: its manual tasks, or its out-of-band
 * changes. The Default Policy is the absence of one.
 */
export function followProvisioningPolicy(
  applicationId: string,
  policyId: string,
  use: PolicyUse,
): void {
  followPolicyFor(applicationId, policyId, use);
  if (use !== "oob") return;
  const own = ownOobSettings(applicationId);
  if (own.detection.custom)
    saveOobDetection(applicationId, { ...own.detection, custom: false });
}

/**
 * Changes what an application follows a policy for. A job taken off it goes to the Default Policy; one
 * left out of `change` stays as it is.
 */
export function setProvisioningPolicyUses(
  applicationId: string,
  policyId: string,
  change: Partial<Record<PolicyUse, boolean>>,
): void {
  const policy = fulfillmentPolicies.get(policyId);
  if (!policy || policy.isDefault) return;
  const now = policyUsesOf(policy, applicationId);
  for (const use of ["oob", "fulfillment"] as const) {
    const on = change[use];
    if (on === undefined || on === now.includes(use)) continue;
    if (use === "oob" && !supportsOutOfBand(applicationId)) continue;
    followProvisioningPolicy(applicationId, on ? policyId : DEFAULT_POLICY_ID, use);
  }
}

/* ------------------------------------------------------------------ seed */

const ATTRIBUTE_VALUES: {
  attribute: string;
  label: string;
  from: string | null;
  to: string | null;
}[] = [
  {
    attribute: "department",
    label: "Department",
    from: "Sales",
    to: "Finance",
  },
  {
    attribute: "jobTitle",
    label: "Job Title",
    from: "Account Executive",
    to: "Finance Analyst",
  },
  { attribute: "location", label: "Location", from: "London", to: "Dublin" },
  {
    attribute: "manager",
    label: "Manager",
    from: "Priya Sharma",
    to: "Daniel White",
  },
  {
    attribute: "email",
    label: "Email",
    from: "j.doe@akiga.com",
    to: "john.doe@akiga.com",
  },
  {
    attribute: "costCentre",
    label: "Cost Center",
    from: "CC-4100",
    to: "CC-5200",
  },
  { attribute: "division", label: "Division", from: null, to: "Treasury" },
];

const UNKNOWN_ACCOUNTS = [
  "svc-backup-02",
  "temp.admin",
  "jsmith-test",
  "vendor.support",
];
const NEW_ENTITLEMENTS: [string, string][] = [
  [
    "Billing-SuperAdmins",
    "Created in the application console; full billing control.",
  ],
  [
    "Reports-Export",
    "Created by an application administrator for data exports.",
  ],
];
const FALLBACK_ENTITLEMENTS = [
  {
    name: "Super Admin",
    risk: 92,
    description: "Full administrative control of the tenant.",
  },
  {
    name: "Groups Admin",
    risk: 44,
    description: "Creates groups and manages their members.",
  },
  {
    name: "Shared Drive Manager",
    risk: 30,
    description: "Manages shared drives and their sharing settings.",
  },
];
/** Statuses in which access granted outside the platform is still live in the application. */
const GRANT_LIVE = new Set<OobStatus>(["open", "reverting", "revert-failed"]);
const FAILED_REASONS = [
  "The application rejected the change: the account is locked.",
  "The connector timed out after 3 attempts.",
];

/**
 * The plan for one application's seed: what kind of change, and where it stands. Mostly Open, so
 * the list has work in it; one of every resolved state, so each is visible.
 */
const PLAN: {
  type: OobChangeType;
  status: OobStatus;
  decision?: OobDecision;
}[] = [
  { type: "attribute-changed", status: "open" },
  { type: "entitlement-granted", status: "open" },
  { type: "account-created", status: "open" },
  { type: "attribute-changed", status: "open" },
  { type: "entitlement-revoked", status: "open" },
  { type: "account-disabled", status: "open" },
  { type: "entitlement-created", status: "open" },
  { type: "entitlement-granted", status: "revert-failed", decision: "revert" },
  { type: "attribute-changed", status: "accepted", decision: "accept" },
  { type: "entitlement-granted", status: "reverted", decision: "revert" },
  { type: "account-created", status: "reverted", decision: "delete" },
  { type: "entitlement-revoked", status: "accepted", decision: "accept" },
];

/**
 * Seeded IGA records for the demo: the first granted entitlement has an approved request still
 * waiting to provision (the application admin went ahead of IGA), the second attribute edit has
 * an update task in progress. Every other change has nothing in IGA, so both outcomes show.
 */
const PLANNED_RECORDS: Record<
  number,
  { kind: "request" | "task"; state: string }
> = {
  1: { kind: "request", state: "Approved · Provisioning Pending" },
  3: { kind: "task", state: "In Progress" },
};

/** OutOfBandTest: Bob's Tenant Admin grant has an approved request; Marcus's title edit an update task. */
const OOB_TEST_RECORDS: Record<
  number,
  { kind: "request" | "task"; state: string }
> = {
  6: { kind: "request", state: "Approved · Provisioning Pending" },
  0: { kind: "task", state: "In Progress" },
};

export function plannedIgaRecord(
  c: OobChange,
): {
  kind: "request" | "task";
  reference: string;
  state: string;
  at: string;
} | null {
  const i = Number(c.id.slice(c.id.lastIndexOf("-") + 1));
  const plan = (
    c.applicationId === OOB_TEST_APP_ID ? OOB_TEST_RECORDS : PLANNED_RECORDS
  )[i];
  if (!plan || c.status !== "open") return null;
  const n = 1000 + (seedOf(`oob-record:${c.id}`) % 9000);
  return {
    kind: plan.kind,
    reference: plan.kind === "request" ? `AR-${n}` : `PT-${n}`,
    state: plan.state,
    at: new Date(Date.parse(c.detectedAt) - 26 * HOUR).toISOString(),
  };
}

const JUSTIFICATIONS: Record<"accept" | "revert", string> = {
  accept:
    "Confirmed with the application owner; the change was approved through a change ticket.",
  revert: "Not requested through the product and no business reason was given.",
};

export function revertOperation(
  type: OobChangeType,
  decision: OobDecision,
): string {
  if (type === "attribute-changed") return "Update Account";
  if (type === "account-created")
    return decision === "disable" ? "Disable Account" : "Delete Account";
  if (type === "account-disabled") return "Enable Account";
  if (type === "entitlement-granted") return "Remove Entitlement from Account";
  if (type === "entitlement-revoked") return "Assign Entitlement to Account";
  return "Delete Entitlement";
}

/** What was done in the application, as the operation IGA would have run. */
export const INBOUND_OPERATION = {
  "attribute-changed": "Update Account",
  "account-created": "Create Account",
  "account-disabled": "Disable Account",
  "entitlement-granted": "Assign Entitlement to Account",
  "entitlement-revoked": "Remove Entitlement from Account",
  "entitlement-created": "Create Entitlement",
} as const satisfies Record<OobChangeType, string>;

/**
 * The change's own ID, to quote, search for or link to it. A change is not a provisioning task, so it
 * has its own prefix; reverting it creates a task with a PT reference of its own.
 */
export const oobReference = (c: { id: string }) =>
  `OOB-${String(10000 + (seedOf(`oob-ref:${c.id}`) % 90000))}`;

const taskReference = (id: string) =>
  `PT-${String(10000 + (seedOf(`oob:${id}`) % 90000))}`;

type Planned = {
  type: OobChangeType;
  status: OobStatus;
  decision?: OobDecision;
  account?: string;
  newAccount?: string;
  entitlement?: string;
  newEntitlement?: [string, string];
  attributes?: OobAttributeChange[];
  reason?: string;
  /** When a sync found it. Without one, the time of a run in the application's sync history. */
  foundAt?: string;
};

const att = (
  attribute: string,
  label: string,
  from: string | null,
  to: string | null,
): OobAttributeChange => ({ attribute, label, from, to });

/** OutOfBandTest: every change type and state, on its own accounts and entitlements, values that agree with them. */
const OOB_TEST_PLAN: Planned[] = [
  {
    type: "attribute-changed",
    status: "open",
    account: "aa-marcus-oob",
    attributes: [
      att(
        "jobTitle",
        "Job Title",
        "IT Administrator",
        "Senior IT Administrator",
      ),
      att("department", "Department", "IT", "Security"),
    ],
  },
  {
    type: "attribute-changed",
    status: "open",
    account: "aa-bob-oob",
    attributes: [
      att("manager", "Manager", "hana.kim@acme.com", "priya.sharma@acme.com"),
    ],
  },
  {
    type: "attribute-changed",
    status: "open",
    account: "aa-frank-oob",
    attributes: [
      att("department", "Department", "Engineering", "Platform"),
      att("location", "Location", "Berlin", "Remote"),
      att("costCentre", "Cost Center", "CC-3100", "CC-4200"),
    ],
  },
  { type: "account-created", status: "open", newAccount: "svc-deploy-bot" },
  { type: "account-created", status: "open", newAccount: "temp.contractor01" },
  { type: "account-disabled", status: "open", account: "aa-emily-oob" },
  {
    type: "entitlement-granted",
    status: "open",
    account: "aa-bob-oob",
    entitlement: "ent-oob-admin",
  },
  {
    type: "entitlement-granted",
    status: "open",
    account: "aa-grace-oob",
    entitlement: "ent-oob-billing",
  },
  {
    type: "entitlement-granted",
    status: "open",
    account: "aa-frank-oob",
    entitlement: "ent-oob-api",
  },
  {
    type: "entitlement-revoked",
    status: "open",
    account: "aa-catherine-oob",
    entitlement: "ent-oob-auditor",
  },
  {
    type: "entitlement-revoked",
    status: "open",
    account: "aa-priya-oob",
    entitlement: "ent-oob-editor",
  },
  {
    type: "entitlement-created",
    status: "open",
    newEntitlement: [
      "Data Export Admin",
      "Created in the tenant console; exports every workspace.",
    ],
  },
  {
    type: "entitlement-created",
    status: "open",
    newEntitlement: [
      "Legacy-Superusers",
      "Created by a script during a data migration.",
    ],
  },
  {
    type: "attribute-changed",
    status: "accepted",
    decision: "accept",
    account: "aa-sofia-oob",
    attributes: [
      att("jobTitle", "Job Title", "Product Manager", "Senior Product Manager"),
    ],
  },
  {
    type: "entitlement-granted",
    status: "reverted",
    decision: "revert",
    account: "aa-nathan-oob",
    entitlement: "ent-oob-user-admin",
  },
  {
    type: "entitlement-granted",
    status: "revert-failed",
    decision: "revert",
    account: "aa-hana-oob",
    entitlement: "ent-oob-editor",
    reason: "The application rejected the change: the account is locked.",
  },
  {
    type: "account-created",
    status: "reverted",
    decision: "delete",
    newAccount: "test-user-99",
  },
  {
    type: "account-disabled",
    status: "accepted",
    decision: "accept",
    account: "aa-orphan-oob",
  },
  {
    type: "entitlement-revoked",
    status: "accepted",
    decision: "accept",
    account: "aa-sofia-oob",
    entitlement: "ent-oob-viewer",
  },
  // Why Marcus's account holds User Admin: its Assignment Method is Out-of-Band.
  {
    type: "entitlement-granted",
    status: "accepted",
    decision: "accept",
    account: "aa-marcus-oob",
    entitlement: "ent-oob-user-admin",
  },
  // Found this week, so they lead Out-of-Band Changes and Provisioning Tasks.
  {
    type: "entitlement-granted",
    status: "open",
    account: "aa-nathan-oob",
    entitlement: "ent-oob-billing",
    foundAt: "2026-12-17T04:12:00.000Z",
  },
  {
    type: "account-created",
    status: "open",
    newAccount: "agency.designer",
    foundAt: "2026-12-17T04:10:00.000Z",
  },
  {
    type: "attribute-changed",
    status: "open",
    account: "aa-priya-oob",
    attributes: [
      att(
        "jobTitle",
        "Job Title",
        "Engineering Manager",
        "Director of Engineering",
      ),
    ],
    foundAt: "2026-12-16T10:35:00.000Z",
  },
  {
    type: "entitlement-revoked",
    status: "open",
    account: "aa-hana-oob",
    entitlement: "ent-oob-viewer",
    foundAt: "2026-12-16T10:33:00.000Z",
  },
  {
    type: "entitlement-created",
    status: "open",
    newEntitlement: [
      "Invoice Approver",
      "Created in the tenant console; approves invoices over the limit.",
    ],
    foundAt: "2026-12-15T11:05:00.000Z",
  },
  // Hana already holds Billing Admin: Auditor on top breaks the OutOfBandTest Billing Policy.
  {
    type: "entitlement-granted",
    status: "open",
    account: "aa-hana-oob",
    entitlement: "ent-oob-auditor",
    foundAt: "2026-12-17T09:20:00.000Z",
  },
];

/** Marks OutOfBandTest's own seed, so a list stored before it existed is seeded again. */
const OOB_TEST_ID_PREFIX = "oob-app-oob-test-v3-";

function seedOobTestChanges(): OobChange[] {
  const applicationId = OOB_TEST_APP_ID;
  const detail = getApplicationDetail(applicationId);
  if (!detail) return [];
  const runs = listObjectSyncRuns(applicationId).filter(
    (r) => r.outcome === "success",
  );
  if (runs.length === 0) return [];
  // Each change is found by the fetch that reads its subject, so "Found By" always agrees with it.
  const fetches = (name: string, prefix: string) => {
    const exact = runs.filter((r) => r.event === name);
    return exact.length
      ? exact
      : runs.filter((r) => r.event.startsWith(prefix));
  };
  const accountRuns = fetches("Accounts Fetch", "Account");
  const entitlementRuns = fetches("Entitlements Fetch", "Entitlement");
  const used = { account: 0, entitlement: 0 };
  return OOB_TEST_PLAN.map((p, i) => {
    const subject = oobTypeMeta(p.type).subject;
    const pool = (subject === "account" ? accountRuns : entitlementRuns).length
      ? subject === "account"
        ? accountRuns
        : entitlementRuns
      : runs;
    const run =
      pool[Math.min(pool.length - 1, Math.floor(used[subject]++ / 3))];
    const h = seedOf(`${applicationId}:oob:${i}`);
    const detectedAt =
      p.foundAt ??
      new Date(Date.parse(run.at) + ((h % 4) + 1) * 60000).toISOString();
    const syncedAt = p.foundAt
      ? new Date(Date.parse(p.foundAt) - 2 * 60000).toISOString()
      : run.at;
    const acc = p.account
      ? detail.accounts.find((a) => a.id === p.account)
      : undefined;
    const ent = p.entitlement
      ? detail.entitlements.find((e) => e.id === p.entitlement)
      : undefined;
    const id = `${OOB_TEST_ID_PREFIX}${i}`;
    const c: OobChange = {
      id,
      applicationId,
      applicationName: detail.app.name,
      type: p.type,
      detectedAt,
      syncRun: {
        id: run.id,
        event: run.event,
        at: syncedAt,
        trigger: run.trigger,
      },
      accountId: acc?.id ?? null,
      accountName: acc?.accountName ?? p.newAccount ?? null,
      accountEmail: acc?.email ?? null,
      identityId: acc?.identityId ?? null,
      identityName: acc?.identityName ?? null,
      entitlementName: ent?.name ?? p.newEntitlement?.[0] ?? null,
      entitlementDescription: ent?.description ?? p.newEntitlement?.[1] ?? null,
      attributes: p.attributes ?? [],
      status: p.status,
    };
    if (p.decision) {
      const at = new Date(
        Date.parse(detectedAt) + ((h % 20) + 2) * HOUR,
      ).toISOString();
      const kind = p.decision === "accept" ? "accept" : "revert";
      c.resolution = {
        decision: p.decision,
        ...(p.type === "attribute-changed"
          ? {
              attributeDecisions: Object.fromEntries(
                c.attributes.map((a) => [a.attribute, kind]),
              ),
            }
          : null),
        justification: JUSTIFICATIONS[kind],
        by: CURRENT_ADMIN,
        at,
      };
      if (kind === "revert") {
        c.task = {
          id: `pt-${id}`,
          reference: taskReference(id),
          operation: revertOperation(p.type, p.decision),
          createdAt: at,
          updatedAt: new Date(Date.parse(at) + 4 * 60000).toISOString(),
          attempts: p.status === "revert-failed" ? 3 : 1,
          reason: p.reason,
        };
      }
    }
    return c;
  });
}

function seedChanges(applicationId: string): OobChange[] {
  if (applicationId === OOB_TEST_APP_ID) return seedOobTestChanges();
  if (!supportsOutOfBand(applicationId)) return [];
  const detail = getApplicationDetail(applicationId);
  if (!detail) return [];
  const runs = listObjectSyncRuns(applicationId).filter(
    (r) => r.outcome === "success",
  );
  if (runs.length === 0) return [];
  /*
    An application whose demo data carries no accounts or entitlements (a catalog app with sync
    history only) still shows the feature: its accounts are drawn from active user identities and its
    entitlements from a small stand-in set, so every change type and status can be seen.
  */
  const ownLinked = detail.accounts.filter((a) => !a.orphan && a.identityId);
  const linked: {
    id: string | null;
    accountName: string;
    email: string;
    identityId: string | null;
    identityName: string | null;
  }[] =
    ownLinked.length > 0
      ? ownLinked
      : listUserIdentities()
          .filter((u) => u.status === "active")
          .slice(0, 8)
          .map((u) => ({
            id: null,
            accountName: u.email,
            email: "",
            identityId: u.id,
            identityName: u.name,
          }));
  const ents: { name: string; description: string; risk: number }[] =
    detail.entitlements.length > 0
      ? detail.entitlements
      : FALLBACK_ENTITLEMENTS;
  if (linked.length === 0) return [];
  // A grant nobody has decided on yet is everyday access: in a real company, powerful access given
  // directly in the application is the exception, and it makes a person High on its own (PDR-0018).
  const calmest = Math.min(...ents.map((e) => e.risk));
  const everyday = ents.filter((e) => e.risk < Math.max(50, calmest + 1));

  const planned = PLAN.flatMap((p, i) => {
    const h = seedOf(`${applicationId}:oob:${i}`);
    const run = runs[Math.min(runs.length - 1, Math.floor(i / 3))];
    const detectedAt = new Date(
      Date.parse(run.at) - (h % 50) * 60000,
    ).toISOString();
    const account = linked[h % linked.length];
    const pool =
      p.type === "entitlement-granted" && GRANT_LIVE.has(p.status)
        ? everyday
        : ents;
    const ent = pool.length ? pool[(h >>> 4) % pool.length] : null;
    const id = `oob-${applicationId}-${i}`;
    const base: OobChange = {
      id,
      applicationId,
      applicationName: detail.app.name,
      type: p.type,
      detectedAt,
      syncRun: {
        id: run.id,
        event: run.event,
        at: run.at,
        trigger: run.trigger,
      },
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

    if (p.type === "attribute-changed") {
      const n = 1 + (h % 3);
      const start = (h >>> 3) % ATTRIBUTE_VALUES.length;
      base.attributes = Array.from(
        { length: n },
        (_, k) => ATTRIBUTE_VALUES[(start + k) % ATTRIBUTE_VALUES.length],
      );
    } else if (p.type === "account-created") {
      const name = UNKNOWN_ACCOUNTS[(h >>> 2) % UNKNOWN_ACCOUNTS.length];
      Object.assign(base, {
        accountId: null,
        accountName: name,
        accountEmail: null,
        identityId: null,
        identityName: null,
      });
    } else if (p.type === "entitlement-created") {
      const [name, description] = NEW_ENTITLEMENTS[h % NEW_ENTITLEMENTS.length];
      Object.assign(base, {
        accountId: null,
        accountName: null,
        accountEmail: null,
        identityId: null,
        identityName: null,
      });
      base.entitlementName = name;
      base.entitlementDescription = description;
    } else if (
      p.type === "entitlement-granted" ||
      p.type === "entitlement-revoked"
    ) {
      if (!ent) return [];
      base.entitlementName = ent.name;
      base.entitlementDescription = ent.description;
    }

    if (p.decision) {
      const at = new Date(
        Date.parse(detectedAt) + ((h % 20) + 2) * HOUR,
      ).toISOString();
      const kind = p.decision === "accept" ? "accept" : "revert";
      base.resolution = {
        decision: p.decision,
        ...(p.type === "attribute-changed"
          ? {
              attributeDecisions: Object.fromEntries(
                base.attributes.map((a) => [a.attribute, kind]),
              ),
            }
          : null),
        justification: JUSTIFICATIONS[kind],
        by: CURRENT_ADMIN,
        at,
      };
      if (kind === "revert") {
        base.task = {
          id: `pt-${id}`,
          reference: taskReference(id),
          operation: revertOperation(p.type, p.decision),
          createdAt: at,
          updatedAt: new Date(Date.parse(at) + 4 * 60000).toISOString(),
          attempts: p.status === "revert-failed" ? 3 : 1,
          reason:
            p.status === "revert-failed"
              ? FAILED_REASONS[h % FAILED_REASONS.length]
              : undefined,
        };
      }
    }
    return [base];
  });
  return planned;
}

/** A revert whose connector call has had time to finish is Reverted. */
function settle(changes: OobChange[]): {
  changes: OobChange[];
  moved: boolean;
} {
  const now = Date.now();
  let moved = false;
  const next = changes.map((c) => {
    if (
      c.status !== "reverting" ||
      !c.settlesAt ||
      Date.parse(c.settlesAt) > now
    )
      return c;
    moved = true;
    return {
      ...c,
      status: "reverted" as const,
      settlesAt: undefined,
      task: c.task && { ...c.task, updatedAt: c.settlesAt },
    };
  });
  return { changes: next, moved };
}

function changesFor(store: Store, applicationId: string): OobChange[] {
  const stored = store[applicationId]?.changes;
  // An empty stored list was saved before this application had a seed; seed it now.
  if (
    applicationId === OOB_TEST_APP_ID &&
    stored?.length &&
    !stored.some((c) => c.id.startsWith(OOB_TEST_ID_PREFIX))
  )
    return seedChanges(applicationId);
  if (applicationId === OOB_TEST_APP_ID && stored?.length) {
    // Changes added to the demo since it was stored join it; decisions already made are kept.
    const known = new Set(stored.map((c) => c.id));
    const missing =
      known.size < OOB_TEST_PLAN.length
        ? seedChanges(applicationId).filter((c) => !known.has(c.id))
        : [];
    return missing.length ? [...stored, ...missing] : stored;
  }
  return stored && stored.length > 0 ? stored : seedChanges(applicationId);
}

const GRANT_SEED = 2;

/**
 * Changes stored in this browser before the seed gave out everyday access take the new entitlement,
 * once. Only grants nobody has decided on: every decision made here is kept.
 */
function calmGrants(
  store: Store,
  applicationId: string,
  changes: OobChange[],
): OobChange[] {
  if (!store[applicationId]?.changes?.length) return changes;
  if (store[applicationId].grantSeed === GRANT_SEED) return changes;
  const seeded = new Map(seedChanges(applicationId).map((c) => [c.id, c]));
  return changes.map((c) => {
    const s = seeded.get(c.id);
    if (
      !s ||
      c.type !== "entitlement-granted" ||
      c.status !== s.status ||
      !GRANT_LIVE.has(c.status)
    )
      return c;
    return {
      ...c,
      entitlementName: s.entitlementName,
      entitlementDescription: s.entitlementDescription,
    };
  });
}

/** Every change found in this application, newest first. */
export function listOobChanges(applicationId: string): OobChange[] {
  const store = read();
  const { changes, moved } = settle(
    calmGrants(store, applicationId, changesFor(store, applicationId)),
  );
  if (
    moved ||
    store[applicationId]?.changes !== changes ||
    store[applicationId]?.grantSeed !== GRANT_SEED
  ) {
    store[applicationId] = {
      ...store[applicationId],
      changes,
      grantSeed: GRANT_SEED,
    };
    write(store);
  }
  return [...changes].sort((a, b) => b.detectedAt.localeCompare(a.detectedAt));
}

export function countOpenOobChanges(applicationId: string): number {
  return listOobChanges(applicationId).filter((c) => c.status === "open")
    .length;
}

/** Whether a revert is still in flight, so the list should look again shortly. */
export const hasRevertInFlight = (changes: OobChange[]) =>
  changes.some((c) => c.status === "reverting");

export interface OobResolveInput {
  decision: OobDecision;
  justification: string;
  attributeDecisions?: Record<string, "accept" | "revert">;
  /** Per-attribute justifications; `justification` then carries them joined, for lists and exports. */
  attributeJustifications?: Record<string, string>;
  linkedIdentityId?: string;
  /** Bulk: each change's own decision and justification, by change id; overrides the shared ones. */
  perChange?: Record<string, { decision: OobDecision; justification: string }>;
}

function resolveOne(
  c: OobChange,
  input: OobResolveInput,
  at: string,
  bulk: boolean,
): OobChange {
  const attributeDecisions =
    c.type === "attribute-changed"
      ? (input.attributeDecisions ??
        Object.fromEntries(
          c.attributes.map((a) => [
            a.attribute,
            input.decision === "accept" ? "accept" : "revert",
          ]),
        ))
      : undefined;
  const reverts =
    c.type === "attribute-changed"
      ? Object.values(attributeDecisions ?? {}).includes("revert")
      : input.decision !== "accept";
  const identity =
    c.type === "account-created" &&
    input.decision === "accept" &&
    input.linkedIdentityId
      ? listUserIdentities().find((u) => u.id === input.linkedIdentityId)
      : undefined;
  const decision: OobDecision =
    c.type === "attribute-changed"
      ? reverts
        ? "revert"
        : "accept"
      : input.decision;
  return {
    ...c,
    ...(identity
      ? { identityId: identity.id, identityName: identity.name }
      : null),
    status: reverts ? "reverting" : "accepted",
    settlesAt: reverts
      ? new Date(Date.parse(at) + REVERT_MS).toISOString()
      : undefined,
    resolution: {
      decision,
      attributeDecisions,
      attributeJustifications:
        c.type === "attribute-changed" && input.attributeJustifications
          ? Object.fromEntries(
              Object.entries(input.attributeJustifications).map(([k, v]) => [
                k,
                v.trim(),
              ]),
            )
          : undefined,
      linkedIdentity: identity
        ? { id: identity.id, name: identity.name }
        : undefined,
      justification: input.justification.trim(),
      by: CURRENT_ADMIN,
      at,
      bulk: bulk || undefined,
    },
    task: reverts
      ? {
          id: `pt-${c.id}`,
          reference: taskReference(c.id),
          operation: revertOperation(c.type, decision),
          createdAt: at,
          updatedAt: at,
          attempts: 1,
        }
      : undefined,
  };
}

/**
 * What accepting a change does to the account in IGA: it gains the entitlement that was granted in
 * the application, or loses the one that was revoked there. Dated by the decision, which is how
 * its Assignment Method knows it came from this change.
 */
function applyAccepted(changes: OobChange[]): void {
  for (const c of changes) {
    if (c.status !== "accepted" || !c.accountId || !c.resolution) continue;
    if (c.type !== "entitlement-granted" && c.type !== "entitlement-revoked")
      continue;
    const entitlement = getApplicationDetail(
      c.applicationId,
    )?.entitlements.find((e) => e.name === c.entitlementName);
    const held = getAppAccountDetail(c.accountId)?.entitlements.map(
      (e) => e.id,
    );
    if (!entitlement || !held) continue;
    if (c.type === "entitlement-granted")
      addAccountEntitlements(
        c.accountId,
        [entitlement.id],
        held,
        c.resolution.at,
      );
    else if (held.includes(entitlement.id))
      removeAccountEntitlement(c.accountId, entitlement.id);
  }
}

/** Decide one or more Open changes with the same decision and justification. */
export function resolveOobChanges(
  applicationId: string,
  ids: string[],
  input: OobResolveInput,
): OobChange[] {
  const store = read();
  const at = new Date().toISOString();
  const wanted = new Set(ids);
  const bulk = ids.length > 1;
  const changes = changesFor(store, applicationId).map((c) =>
    wanted.has(c.id) && c.status === "open"
      ? resolveOne(
          c,
          input.perChange?.[c.id]
            ? { ...input, ...input.perChange[c.id] }
            : input,
          at,
          bulk,
        )
      : c,
  );
  store[applicationId] = { ...store[applicationId], changes };
  write(store);
  // Only what was decided now: `at` is this call's own time.
  applyAccepted(
    changes.filter((c) => wanted.has(c.id) && c.resolution?.at === at),
  );
  return changes.filter((c) => wanted.has(c.id));
}

/** Try a failed revert again. */
export function retryOobRevert(applicationId: string, id: string): void {
  const store = read();
  const at = new Date().toISOString();
  const changes = changesFor(store, applicationId).map((c) =>
    c.id === id && c.status === "revert-failed" && c.task
      ? {
          ...c,
          status: "reverting" as const,
          settlesAt: new Date(Date.parse(at) + REVERT_MS).toISOString(),
          task: {
            ...c.task,
            attempts: c.task.attempts + 1,
            updatedAt: at,
            reason: undefined,
          },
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
    c.id === id && c.status === "revert-failed" && c.task
      ? {
          ...c,
          status: "reverted" as const,
          task: { ...c.task, updatedAt: at, reason: undefined },
        }
      : c,
  );
  store[applicationId] = { ...store[applicationId], changes };
  write(store);
}

/** Applications a sync can find changes in: connected, and not where identities come from. */
export const listOobApplications = () =>
  listApplications().filter(
    (a) => a.externalProvisioning === "enabled" && supportsOutOfBand(a.id),
  );

/** Changes found in every one of them, newest first. */
export const listAllOobChanges = (): OobChange[] =>
  listOobApplications()
    .flatMap((a) => listOobChanges(a.id))
    .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt));

/** Access granted outside the platform that is still live: not decided on, or not removed yet. */
export const isLiveGrant = (c: OobChange) =>
  c.type === "entitlement-granted" && GRANT_LIVE.has(c.status);

/** The risk score of the entitlement a change is about. 0 when the application no longer lists it. */
export function oobEntitlementRisk(c: OobChange): number {
  const own = getApplicationDetail(c.applicationId)?.entitlements ?? [];
  const found = [...own, ...(own.length ? [] : FALLBACK_ENTITLEMENTS)].find(
    (e) => e.name === c.entitlementName,
  );
  return found?.risk ?? 0;
}
