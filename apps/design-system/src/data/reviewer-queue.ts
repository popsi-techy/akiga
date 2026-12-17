/**
 * What waits on the signed-in reviewer, read once for both the list pages and the Dashboard, so a
 * count on the Dashboard is always the count in the list it opens.
 */
import { campaignDueOn, campaignItems, personaReviewerId } from './campaign-review';
import { TYPE_LABEL, listCertifications } from './certifications';
import { accessEndingSoon, accessExpired, listApplications, listSponsoredIdentities, type UserIdentityRow } from './directory';
import { listCompletedReviewRequests, listPendingReviewRequests } from './access-requests';
import type { ReviewRequestRow } from './access-request-types';
import { listMyReviews } from './sod';
import type { MyReviewRow } from './sod-types';
import { reviewState, reviewerEntitlements, signedInReviewer } from './entitlement-owner-review';
import { getOobSettings, listOobChanges, type OobChange } from './out-of-band';
import { getReviewCampaign } from './reviewer-certification';
import { itemsOf, managerReview, verificationOf } from './user-manager-review';

export interface ReviewRow {
  id: string;
  name: string;
  type: string;
  startsOn: string;
  dueOn: string;
  decided: number;
  total: number;
  submitted: boolean;
}

/** The launched certifications assigned to the reviewer, with how far along each one is. */
export function listReviewerCertifications(): ReviewRow[] {
  const owner = listCertifications()
    .filter((c) => c.type === 'entitlement-owner' && c.status === 'launched')
    .map((c): ReviewRow => {
      const me = signedInReviewer(c);
      const items = me ? reviewerEntitlements(c, me.reviewerId).flatMap((e) => e.items) : [];
      const state = reviewState(c.id);
      return {
        id: c.id,
        name: c.name,
        type: 'Entitlement Owner',
        startsOn: c.createdOn,
        dueOn: new Date(Date.parse(c.createdOn) + c.timeline.reviewDurationDays * 86400000).toISOString(),
        decided: items.filter((i) => state.decisions[i.id]).length,
        total: items.length,
        submitted: Boolean(state.submittedAt),
      };
    });
  const managers = listCertifications()
    .filter((c) => c.type === 'user-manager' && c.status === 'launched')
    .map((c): ReviewRow => {
      const review = managerReview(c);
      const verified = verificationOf(c.id);
      const state = reviewState(c.id);
      const totals = (review?.reports ?? [])
        .filter((r) => verified[r.identity.id] === 'mine')
        .reduce((t, r) => {
          const n = itemsOf(r, state.decisions);
          return { total: t.total + n.total, reviewed: t.reviewed + n.reviewed };
        }, { total: 0, reviewed: 0 });
      return {
        id: c.id,
        name: c.name,
        type: 'User Manager',
        startsOn: c.createdOn,
        dueOn: new Date(Date.parse(c.createdOn) + c.timeline.reviewDurationDays * 86400000).toISOString(),
        decided: totals.reviewed,
        total: totals.total,
        submitted: Boolean(state.submittedAt),
      };
    });
  // Application Owner, Role Owner and Orphan Account reviews: the persona's own items.
  const grouped = listCertifications()
    .filter((c) => (c.type === 'application-owner' || c.type === 'role-owner' || c.type === 'orphan-account') && c.status === 'launched')
    .map((c): ReviewRow => {
      const persona = personaReviewerId(c);
      const items = campaignItems(c).filter((i) => i.reviewerId === persona);
      const state = reviewState(c.id);
      const settled = items.filter(
        (i) => state.decisions[i.id] || (i.parentId && state.decisions[i.parentId]?.decision === 'reject'),
      ).length;
      return {
        id: c.id,
        name: c.name,
        type: TYPE_LABEL[c.type],
        startsOn: c.createdOn,
        dueOn: campaignDueOn(c),
        decided: settled,
        total: items.length,
        submitted: Boolean(state.submittedAt),
      };
    });
  const v = getReviewCampaign();
  const verification: ReviewRow = {
    id: v.id,
    name: v.name,
    type: 'Account Verification',
    startsOn: v.startsOn,
    dueOn: v.dueOn,
    decided: v.accounts.filter((a) => a.ownership).length,
    total: v.accounts.length,
    submitted: false,
  };
  return [...managers, ...owner, ...grouped, verification];
}

/**
 * Held changes that name reviewers: a governance team or specific user identities set for the
 * application. Changes left to owners and managers only are on the administrator's Out-of-Band Changes page.
 */
export function listWorkItems(): OobChange[] {
  return listApplications()
    .flatMap((a) => {
      const settings = getOobSettings(a.id);
      if (!settings.detection.enabled) return [];
      return listOobChanges(a.id).filter((c) => {
        const rule = settings.notifications[c.type];
        return Boolean(rule && (rule.teamIds.length || rule.userIds.length));
      });
    })
    .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt));
}

/** Everything waiting on the signed-in reviewer, by queue. */
export interface ReviewerQueue {
  requests: ReviewRequestRow[];
  decided: ReviewRequestRow[];
  certifications: ReviewRow[];
  workItems: OobChange[];
  violations: MyReviewRow[];
  sponsored: UserIdentityRow[];
  /** Sponsored users waiting for the sponsor's approval. */
  sponsorApprovals: number;
}

export const EMPTY_REVIEWER_QUEUE: ReviewerQueue = { requests: [], decided: [], certifications: [], workItems: [], violations: [], sponsored: [], sponsorApprovals: 0 };

/** Only what still needs the reviewer, the earliest due first. */
export function readReviewerQueue(): ReviewerQueue {
  const byDue = <T,>(due: (x: T) => string) => (a: T, b: T) => due(a).localeCompare(due(b));
  const approvals = listSponsoredIdentities().filter((u) => u.status === 'pending-approval');
  const ending = listSponsoredIdentities()
    .filter((u) => accessExpired(u) || accessEndingSoon(u))
    .sort(byDue((u) => u.accessEndsOn ?? ''));
  return {
    requests: listPendingReviewRequests().sort(byDue((r) => r.dueAt)),
    decided: listCompletedReviewRequests(),
    certifications: listReviewerCertifications()
      .filter((c) => !c.submitted)
      .sort(byDue((c) => c.dueOn)),
    workItems: listWorkItems().filter((c) => c.status === 'open'),
    violations: listMyReviews()
      .filter((v) => v.reviewerStatus !== 'completed')
      .sort((a, b) => b.riskScore - a.riskScore),
    sponsored: [...approvals, ...ending],
    sponsorApprovals: approvals.length,
  };
}

/** One number for the console switcher: the sum of the dashboard's tiles. */
export const waitingOnReviewer = (q: ReviewerQueue) =>
  q.requests.length + q.certifications.length + q.workItems.length + q.violations.length + q.sponsorApprovals;
