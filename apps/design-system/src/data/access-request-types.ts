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
/** Why a submitted request never reached a decision — it can be resubmitted. */
export type AccessRequestFailureReason = 'incomplete-info' | 'reviewer-timeout';
export const ACCESS_REQUEST_FAILURE_LABEL: Record<AccessRequestFailureReason, string> = {
  'incomplete-info': 'Incomplete information',
  'reviewer-timeout': 'Reviewer timeout',
};
/** End-user table projection — expired is derived, completed maps from approved,
 *  failed is a submitted request that carries a failure reason. */
export type EndUserRequestStatus = 'draft' | 'pending' | 'completed' | 'expired' | 'rejected' | 'failed';

export interface AccessRequestItem {
  entitlementId: string;
  entitlementName: string;
  applicationId: string;
  applicationName: string;
  description?: string;
  risk?: number;
  accessDurationKind: AccessDurationKind;
  accessDurationUntil?: string;
  /**
   * The reviewer's decision on this item. A completed request can mix outcomes — some
   * items approved, others rejected — so the status lives per item. When absent, the
   * item inherits the request-level outcome.
   */
  outcome?: 'approved' | 'rejected';
  /**
   * The reviewer's note recorded when they took that decision — why this item was
   * approved or rejected. Distinct from the request-level `businessJustification`, which
   * is the reason the requester gave at submission.
   */
  decisionNote?: string;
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
  /** SoD violations detected for this request (feeds the recommendation copy). */
  sodViolationCount?: number;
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
  /** Set when a submitted request failed to reach a decision — surfaces the Resubmit flow. */
  failureReason?: AccessRequestFailureReason;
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
  items: AccessRequestItem[];
  submittedAt: string;
  expiresAt: string;
  status: EndUserRequestStatus;
}
