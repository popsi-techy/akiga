/**
 * Access request types — reviewer-facing access requests (entitlement,
 * application, role) awaiting approval, plus the end-user draft that
 * becomes a reviewer queue item on submit.
 */
export type AccessRequestType = 'entitlement' | 'application' | 'role';
export type AccessRequestStatus = 'draft' | 'pending' | 'approved' | 'rejected';
export type AccessDurationKind = 'permanent' | 'temporary';
export type ReviewRecommendation = 'approve' | 'reject' | 'review';
export type AccessRequestRiskSeverity = 'low' | 'medium' | 'high' | 'critical';
export type BeneficiaryKind = 'self' | 'other';
/** End-user table projection — expired is derived, completed maps from approved, and
 *  partial is a finished request where some items failed to provision (see item outcomes). */
export type EndUserRequestStatus = 'draft' | 'pending' | 'completed' | 'partial' | 'expired' | 'rejected';

export interface AccessRequestItem {
  entitlementId: string;
  entitlementName: string;
  applicationId: string;
  applicationName: string;
  description?: string;
  risk?: number;
  accessDurationKind: AccessDurationKind;
  accessDurationUntil?: string;
  /** Time on `accessDurationUntil` the access ends, 24-hour `HH:MM`. Empty means 23:59. */
  accessDurationUntilTime?: string;
  /**
   * Set when the item extends access the person already has: when that access ends today (ISO).
   * Absent means new access.
   */
  extendsFrom?: string;
  /**
   * The decision/processing result for this item. A finished request can mix outcomes —
   * some items approved, others rejected, others failed to provision — so the status
   * lives per item. When absent, the item inherits the request-level outcome.
   */
  outcome?: 'approved' | 'provisioned' | 'rejected' | 'failed';
  /**
   * The reviewer's note recorded when they took that decision — why this item was
   * approved or rejected. Distinct from the request-level `businessJustification`, which
   * is the reason the requester gave at submission.
   */
  decisionNote?: string;
  /**
   * What happened to this item, oldest first: requested, each approval stage, then granted or
   * failed. Absent on older requests, where `itemTimeline` derives it from the request.
   */
  events?: AccessRequestItemEvent[];
}

export type AccessRequestItemEventKind = 'requested' | 'extension' | 'approved' | 'rejected' | 'granted' | 'failed';

export interface AccessRequestItemEvent {
  kind: AccessRequestItemEventKind;
  /** ISO time it happened. */
  at: string;
  /** Who did it, when a person did. */
  by?: string;
  /** The approval stage, e.g. "Stage 1 · Manager Approval". */
  stage?: string;
  /** What the approver wrote. */
  note?: string;
  /** One more line: the dates an extension moves between, or why it failed. */
  detail?: string;
}

export type AccessRequestAttachmentKind = 'pdf' | 'word' | 'image';

export interface AccessRequestAttachment {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  kind: AccessRequestAttachmentKind;
  dataUrl: string;
  addedAt: string;
  status?: 'uploading' | 'success' | 'failed';
  error?: string;
}

export interface AccessRequestDecision {
  action: 'approved' | 'rejected';
  justification: string;
  decidedAt: string;
  decidedBy: string;
}

export interface CurrentAccess {
  /** When it was first granted (ISO). */
  grantedAt: string;
  /** When it ends today (ISO). */
  endsAt: string;
}

export interface AccessRequest {
  id: string;
  reference: string;
  type: AccessRequestType;
  status: AccessRequestStatus;
  itemName: string;
  itemDescription?: string;
  appId?: string;
  appName?: string;
  entitlementCode?: string;
  roleCode?: string;
  /** Entitlement context — e.g. the page or module the access applies to. */
  resourceContext?: string;
  requestedForId: string;
  requestedForName: string;
  requestedForEmail: string;
  requestedForTitle?: string;
  requestedById: string;
  requestedByName: string;
  requestedByEmail: string;
  requestedByTitle?: string;
  /** Current approval stage shown in the detail header. */
  approvalStage?: string;
  itemRiskScore?: number;
  itemRiskSeverity?: AccessRequestRiskSeverity;
  /** SoD policy violations detected for this request (feeds the recommendation copy). */
  sodViolationCount?: number;
  /**
   * The person has no account on the application yet, so approving creates one, with the
   * application's default Baseline Access on top of what was requested.
   */
  createsAccount?: boolean;
  /**
   * The access the person already holds, when the request extends it rather than asking for new
   * access: what the reviewer weighs before giving more time.
   */
  currentAccess?: CurrentAccess;
  /** Opens step 2 in the V2 layout: applications on the left, their entitlements on the right. */
  splitLayout?: boolean;
  submittedAt: string;
  dueAt: string;
  accessDurationKind: AccessDurationKind;
  accessDurationUntil?: string;
  businessJustification: string;
  /** Optional catalog reason chosen on preview (alongside free-text justification). */
  justificationReason?: string;
  /** Supporting files attached with the justification (PDF, Word, image). */
  attachments?: AccessRequestAttachment[];
  recommendation: ReviewRecommendation;
  recommendationSummary: string;
  decision?: AccessRequestDecision;
  /** Cart of entitlements — populated by the end-user create flow. */
  items?: AccessRequestItem[];
  /** Applications chosen on the items step, even before an entitlement is added. */
  applicationIds?: string[];
  /** When the request itself lapses if it is still pending. */
  expiresAt?: string;
  beneficiaryKind?: BeneficiaryKind;
}

/** List projection for the reviewer queue table. */
export interface ReviewRequestRow {
  id: string;
  reference: string;
  type: AccessRequestType;
  itemName: string;
  accessDurationLabel: string;
  requestedForName: string;
  requestedForEmail: string;
  requestedByName: string;
  submittedAt: string;
  dueAt: string;
  status: AccessRequestStatus;
}

/** List projection for the end-user "All Requests" table. */
export interface EndUserRequestRow {
  id: string;
  reference: string;
  type: AccessRequestType;
  requestedForName: string;
  requestedForEmail: string;
  requestedForTitle?: string;
  requestedByName: string;
  requestedByEmail: string;
  requestedByTitle?: string;
  items: AccessRequestItem[];
  submittedAt: string;
  expiresAt: string;
  status: EndUserRequestStatus;
}
