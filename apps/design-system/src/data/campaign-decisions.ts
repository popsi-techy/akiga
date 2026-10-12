/**
 * Reviewer decisions from access certification campaigns, one row per reviewed resource.
 *
 * Every campaign type reviews a different kind of resource, so a decision is about a resource —
 * never "an entitlement" by assumption — and the user identity the resource belongs to:
 *
 *   User Manager       — a direct report's entitlements, roles and app accounts
 *   Entitlement Owner  — one entitlement, across the user identities holding it
 *   Application Owner  — app accounts in one application (and their entitlements)
 *   Role Owner         — technical or business role assignments
 *   Custom             — any mix
 *   Orphan Account     — an app account with no user identity. The reviewer links it to a
 *                        user identity (who it then belongs to), ignores it, or deletes it.
 *
 * Ids resolve against the directory when a report reads them, so names, emails and
 * account logins never drift from the records they point at.
 */
import type { CertificationTypeId } from './certifications';

/**
 * Access decisions: Approved / Rejected / Conditionally certified / Reassigned.
 * Orphan account decisions: Linked (to a user identity) / Ignored (kept, left unlinked —
 * e.g. a service account) / Deleted. No action on either until the reviewer decides.
 */
export type DecisionOutcome =
  | 'Approved'
  | 'Rejected'
  | 'Conditionally certified'
  | 'Reassigned'
  | 'Linked'
  | 'Ignored'
  | 'Deleted'
  | 'No action';
export type ReviewedResourceType = 'Entitlement' | 'Technical role' | 'Business role' | 'App account' | 'Orphan account';

/** What was reviewed. App accounts are named by their login, read from the directory. */
export type ReviewedResource =
  | { type: 'Entitlement' | 'Technical role' | 'Business role'; name: string }
  | { type: 'App account'; application: string }
  | { type: 'Orphan account'; accountId: string };

export interface CampaignDecision {
  id: string;
  campaign: string;
  campaignType: CertificationTypeId;
  resource: ReviewedResource;
  /**
   * The user identity the resource belongs to. On an orphan account review that is the user
   * identity it was linked to — null while it is unlinked or after it is rejected.
   */
  identityId: string | null;
  decision: DecisionOutcome;
  /** Reviewer's user identity id. */
  reviewerId: string;
  /** ISO instant; null while nothing has been decided. */
  decidedAt: string | null;
}

const ENG = 'Engineering team review — Q3';
const SF = 'Salesforce application owner review';
const ROLES = 'Role certification — Q3';
const FIN = 'Finance access review — Q3';
const ORPHAN = 'Orphan account cleanup — Q3';

export const CAMPAIGN_DECISIONS: CampaignDecision[] = [
  // User Manager — Priya reviews her team's access.
  { id: 'cd-eng-1', campaign: ENG, campaignType: 'user-manager', identityId: 'o-frank', resource: { type: 'Entitlement', name: 'Write (GitHub)' }, decision: 'Approved', reviewerId: 'o-priya', decidedAt: '2026-08-04T10:12:00.000Z' },
  { id: 'cd-eng-2', campaign: ENG, campaignType: 'user-manager', identityId: 'o-frank', resource: { type: 'Technical role', name: 'Developer' }, decision: 'Approved', reviewerId: 'o-priya', decidedAt: '2026-08-04T10:14:00.000Z' },
  { id: 'cd-eng-3', campaign: ENG, campaignType: 'user-manager', identityId: 'o-liam', resource: { type: 'App account', application: 'GitHub' }, decision: 'Rejected', reviewerId: 'o-priya', decidedAt: '2026-08-05T08:40:00.000Z' },

  // Application Owner — whether each user identity belongs in Salesforce, and with what.
  { id: 'cd-sf-1', campaign: SF, campaignType: 'application-owner', identityId: 'o-nathan', resource: { type: 'App account', application: 'Salesforce' }, decision: 'Approved', reviewerId: 'o-daniel', decidedAt: '2026-07-29T14:05:00.000Z' },
  { id: 'cd-sf-2', campaign: SF, campaignType: 'application-owner', identityId: 'o-bob', resource: { type: 'Entitlement', name: 'Sales User (Salesforce)' }, decision: 'Rejected', reviewerId: 'o-daniel', decidedAt: '2026-07-29T14:09:00.000Z' },
  { id: 'cd-sf-3', campaign: SF, campaignType: 'application-owner', identityId: 'o-bob', resource: { type: 'App account', application: 'Salesforce' }, decision: 'No action', reviewerId: 'o-daniel', decidedAt: null },

  // Role Owner — role assignments, technical and business.
  { id: 'cd-role-1', campaign: ROLES, campaignType: 'role-owner', identityId: 'o-bob', resource: { type: 'Business role', name: 'Finance Analyst' }, decision: 'Approved', reviewerId: 'o-catherine', decidedAt: '2026-08-11T09:30:00.000Z' },
  { id: 'cd-role-2', campaign: ROLES, campaignType: 'role-owner', identityId: 'o-henry', resource: { type: 'Business role', name: 'IT Service Desk' }, decision: 'Rejected', reviewerId: 'o-catherine', decidedAt: '2026-08-11T09:42:00.000Z' },
  { id: 'cd-role-3', campaign: ROLES, campaignType: 'role-owner', identityId: 'o-nathan', resource: { type: 'Technical role', name: 'Analytics Platform' }, decision: 'Reassigned', reviewerId: 'o-catherine', decidedAt: '2026-08-12T11:03:00.000Z' },

  // Custom — a finance-scoped mix.
  { id: 'cd-fin-1', campaign: FIN, campaignType: 'custom', identityId: 'o-bob', resource: { type: 'Entitlement', name: 'Journal Post (SAP S/4HANA Finance)' }, decision: 'Approved', reviewerId: 'o-hana', decidedAt: '2026-08-18T13:20:00.000Z' },
  { id: 'cd-fin-2', campaign: FIN, campaignType: 'custom', identityId: 'x-tomas', resource: { type: 'Entitlement', name: 'Finance Reporting (SAP S/4HANA Finance)' }, decision: 'Conditionally certified', reviewerId: 'o-hana', decidedAt: '2026-08-18T13:31:00.000Z' },

  // Orphan Account — Link (to the user identity it belongs to), Ignore, or Delete.
  { id: 'cd-orph-1', campaign: ORPHAN, campaignType: 'orphan-account', identityId: null, resource: { type: 'Orphan account', accountId: 'aa-orphan-aws' }, decision: 'Deleted', reviewerId: 'o-marcus', decidedAt: '2026-08-20T16:02:00.000Z' },
  { id: 'cd-orph-2', campaign: ORPHAN, campaignType: 'orphan-account', identityId: null, resource: { type: 'Orphan account', accountId: 'aa-orphan-okta' }, decision: 'Ignored', reviewerId: 'o-marcus', decidedAt: '2026-08-20T16:05:00.000Z' },
  { id: 'cd-orph-3', campaign: ORPHAN, campaignType: 'orphan-account', identityId: 'x-jonas', resource: { type: 'Orphan account', accountId: 'aa-entra-adm-legacy' }, decision: 'Linked', reviewerId: 'o-marcus', decidedAt: '2026-08-21T09:15:00.000Z' },
  { id: 'cd-orph-4', campaign: ORPHAN, campaignType: 'orphan-account', identityId: null, resource: { type: 'Orphan account', accountId: 'aa-entra-test-user' }, decision: 'No action', reviewerId: 'o-marcus', decidedAt: null },
];

/** When each campaign's reviews are due — what a pending decision is waiting against. */
export const CAMPAIGN_DUE: Record<string, string> = {
  [ENG]: '2026-08-15T00:00:00.000Z',
  [SF]: '2026-08-08T00:00:00.000Z',
  [ROLES]: '2026-08-25T00:00:00.000Z',
  [FIN]: '2026-08-31T00:00:00.000Z',
  [ORPHAN]: '2026-08-29T00:00:00.000Z',
};

export function listCampaignDecisions(): CampaignDecision[] {
  return CAMPAIGN_DECISIONS;
}
