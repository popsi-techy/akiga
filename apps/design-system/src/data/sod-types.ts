/**
 * SoD Resolution domain types — shared by the Admin (Risk) and Reviewer
 * (SoD Resolution) consoles. A "rule" is a conflicting access combination the
 * user holds; resolving = removing any one access in the combination, or
 * accepting the risk. Decisions are staged on the review until submission.
 */
export type Severity = 'low' | 'medium' | 'high' | 'critical';
export type AccessType = 'entitlement' | 'technicalRole' | 'businessRole';

export interface SodAccess {
  id: string;
  name: string; // e.g. "Read Access"
  appId: string;
  appName: string; // e.g. "Google Workspace"
  type: AccessType;
  detail?: string; // e.g. "GL · GL.Journal_Post"
  description?: string; // canonical display: what the access grants
  risk?: number; // canonical 0–100 Risk Score
}

/**
 * Draft → Active → Inactive.
 *
 * `draft` has never been enforced; `inactive` was and no longer is. Keeping them
 * apart matters at audit: "never switched on" and "deliberately switched off"
 * are different answers to the same question, and collapsing them into one
 * "not active" state loses the one an auditor actually asks about.
 */
export type SodPolicyStatus = 'draft' | 'active' | 'inactive';

export interface SodPolicy {
  id: string;
  name: string; // "Finance SoD Policy"
  severity: Severity;
  description: string;
  status: SodPolicyStatus;
  /** ISO instants. Formatted for display at the call site, always in UTC. */
  createdOn: string;
  updatedOn: string;
}

// ---- Ruleset -----------------------------------------------------------

export type SodCombinator = 'AND' | 'OR';

/**
 * One piece of access in a rule — an entitlement or a technical role.
 *
 * No business roles: a business role is a job description, and an SoD rule that
 * names one is really a statement about the entitlements inside it. Writing the
 * rule against the job title hides which permissions actually conflict, which is
 * the one thing the reviewer needs when the conflict fires.
 */
export interface SodAccessRef {
  kind: 'access';
  /** Node id, unique within the ruleset — not the access id (the same access may appear twice). */
  id: string;
  accessId: string;
  accessType: 'entitlement' | 'technicalRole';
  name: string;
  /** Empty for technical roles, which are not scoped to one application. */
  appName?: string;
}

/**
 * A boolean group. `AND` means every child must be held, `OR` means any one.
 *
 * Nesting is what lets one expression carry a two-sided conflict — the classic
 * "(raise a payment OR create a vendor) AND (approve a payment)" — without the
 * model needing a special notion of sides.
 */
export interface SodRuleGroup {
  kind: 'group';
  id: string;
  combinator: SodCombinator;
  children: SodRuleNode[];
}

export type SodRuleNode = SodRuleGroup | SodAccessRef;

/**
 * A saved ruleset.
 *
 * Versioned rather than edited in place once the policy is live: an SoD policy
 * is a control, and "what was this checking on the day that violation fired?"
 * is unanswerable if the rule was overwritten. A draft policy has no such
 * history to protect, so its single version is edited in place.
 */
export interface SodRulesetVersion {
  version: number;
  state: 'active' | 'superseded';
  root: SodRuleGroup;
  savedOn: string;
  savedBy: string;
  /** Why this version exists — captured when superseding a live ruleset. */
  note?: string;
}

/** A conflicting access combination (per-user rule instance). */
export interface SodRule {
  id: string; // instance id, unique within a review
  code: string; // "SOD-XAPP-004"
  label: string; // "Read Access + Account Edit"
  policyId: string;
  accessIds: string[]; // the conflicting accesses (≥2)
}

export type ReviewStatus = 'unassigned' | 'assigned' | 'inProgress' | 'completed' | 'overdue';
/**
 * Reviewer-facing status (derived from the same record).
 *
 * `revising` is transient and never returned by `reviewerStatusOf` — it is a
 * view-level state for a submitted resolution being amended, so the header can
 * distinguish "Completed" from "Completed, currently being changed".
 */
export type ReviewerStatus = 'notStarted' | 'inProgress' | 'completed' | 'revising';

export interface RevocationAttempt extends RevocationResult {
  accessId: string;
}

export interface RevocationResult {
  status: 'revoked' | 'failed' | 'inProgress';
  /** When the platform finished (or last tried) the revocation. */
  at: string;
  /** Why it failed, as the target application reported it. */
  error?: string;
}

export interface AcceptedRisk {
  justification: string;
  duration: 30 | 90 | 180 | 'permanent';
  approverId: string;
  approverName: string;
  at: string;
  /**
   * Exact expiry the reviewer chose, as a local wall-clock `YYYY-MM-DDTHH:MM`
   * (no zone). `duration` is only a coarse 30/90/180 bucket and cannot express a
   * time of day. Not a UTC instant on purpose — the date formatters read UTC for
   * hydration determinism, so an instant would display at a shifted hour.
   * Optional: seeded and legacy acceptances carry only a duration.
   */
  untilAt?: string;
}

export interface AuditEntry {
  at: string;
  actor: string;
  action: string;
  detail: string;
  /** Structured resolution data — used for rich audit cards from Resolution started onward. */
  payload?: AuditEntryPayload;
}

export type AuditEntryPayload =
  | {
      type: 'access-revoked';
      accessIds: string[];
      justification: string;
    }
  | {
      type: 'risk-accepted';
      ruleId: string;
      ruleCode: string;
      ruleLabel: string;
      accessIds: string[];
      justification: string;
      duration: AcceptedRisk['duration'];
      approverName: string;
    }
  | {
      type: 'submitted';
      reference: string;
      userName: string;
      policyName: string;
      removedAccessIds: string[];
      removeJustification: string;
      removedRules: Array<{
        ruleId: string;
        ruleCode: string;
        accessIds: string[];
        revokedAccessIds: string[];
      }>;
      acceptedRules: Array<{
        ruleId: string;
        ruleCode: string;
        ruleLabel: string;
        accessIds: string[];
        justification: string;
        duration: AcceptedRisk['duration'];
        approverName: string;
      }>;
    };

export interface SodReview {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  riskScore: number;
  severity: Severity;
  // --- profile (shown in the user-details drawer) ---
  employeeId?: string;
  userTitle?: string;
  userDepartment?: string;
  managerName?: string;
  policyIds: string[];
  policyNames: string[];
  accessHeldIds: string[];
  rules: SodRule[];
  status: ReviewStatus;
  assignedReviewerId?: string;
  assignedReviewerName?: string;
  assignedAt?: string;
  dueDate?: string;
  createdAt: string;
  updatedAt: string;
  // --- staged reviewer decisions ---
  removedAccessIds: string[];
  /** V3 remove-access step justification (persisted on submit). */
  removeJustification?: string;
  /** V3 remove-access step reason, one of the fixed revocation reasons (persisted on submit). */
  removeReason?: string;
  /**
   * Every attempt the platform made to carry out a revocation, oldest first. A reviewer
   * submitting "revoke" is a request; the target app can still refuse it, and a retry adds
   * another attempt. An access with no attempt recorded went through on submission.
   */
  revocationAttempts?: RevocationAttempt[];
  /**
   * Prototype demo only: `attached` puts the Revoke Access reason and justification right
   * under the access list (sticky at the bottom once it scrolls) instead of pinned below.
   */
  workspaceLayout?: 'attached';
  /** V2 (access-centric) resolution: access the reviewer decided to keep. */
  keptAccessIds?: string[];
  acceptedRules: Record<string, AcceptedRisk>;
  overallJustification: string;
  submission?: { reference: string; at: string };
  audit: AuditEntry[];
}

/** Reviewer "My Reviews" row projection. */
export interface MyReviewRow {
  id: string;
  userName: string;
  userEmail: string;
  riskScore: number;
  severity: Severity;
  policyNames: string[];
  ruleCount: number;
  dueDate?: string;
  /** When the review was assigned to the reviewer. */
  assignedAt?: string;
  /** The reviewer who owns the violation. */
  assigneeId?: string;
  assigneeName?: string;
  /** When the violation was first detected (from audit). */
  detectedAt: string;
  /** Present when the review was submitted (history). */
  submittedAt?: string;
  submissionReference?: string;
  reviewerStatus: ReviewerStatus;
  /** Rules where the reviewer accepted residual risk (submitted reviews only). */
  acceptedRiskCount: number;
  /** Access combinations still awaiting a decision. */
  pendingCount: number;
  /** Submitted revocations the target application refused, not yet retried successfully. */
  failedRevocationCount: number;
}

export interface Person {
  id: string;
  name: string;
  title?: string;
  email?: string;
}
