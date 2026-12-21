/**
 * The risk score of an internal user identity, 0–100 (PDR-0012, BR-RISK-001).
 *
 * Four factors add points, and each stops at its own maximum, so the score can always be explained
 * by what is in it and no single factor fills it alone:
 *
 *   SoD policy violations     up to 40   by severity; an accepted risk counts half until it ends
 *   High-risk access   up to 25   entitlements and roles with a Critical or High risk score
 *   Peer outliers      up to 20   access that is unusual in every peer group of the person
 *   Unused accounts    up to 15   no sign-in for more than 90 days
 *
 * The level names and bands are the shared ones in `@/lib/risk`. To add a factor, add it to
 * `RISK_FACTORS` and return its reasons from `reasonsFor`; the score, the cards and the explanation
 * read from there. The maximums must still add up to 100.
 */
import { riskTier, type RiskTier } from '@/lib/risk';
import { getUserIdentityDetail } from './directory';
import { PEER_MIN_COHORT, accessOf, isSmallCohort, peerGroupStats, peerGroupsOf, type PeerStat } from './peer-groups';
import { daysSinceSignIn } from './sign-in-activity';
import { failedRevocationIds, listReviews, shownRules } from './sod';
import type { SodReview } from './sod-types';

export type RiskFactorId = 'sod' | 'access' | 'peer' | 'unused';

export const UNUSED_AFTER_DAYS = 90;

const SOD_POINTS = { critical: 30, high: 20, medium: 10, low: 5 } as const;
const ACCESS_POINTS = { critical: 6, high: 2 } as const;
const PEER_POINTS = { extreme: 3, rare: 1 } as const;
const UNUSED_POINTS = 5;

export const RISK_FACTORS: { id: RiskFactorId; label: string; max: number; rule: string }[] = [
  {
    id: 'sod',
    label: 'SoD Policy Violations',
    max: 40,
    rule: `Each open violation adds ${SOD_POINTS.critical} points if Critical, ${SOD_POINTS.high} if High, ${SOD_POINTS.medium} if Medium and ${SOD_POINTS.low} if Low. An accepted risk counts half until it ends.`,
  },
  {
    id: 'access',
    label: 'High-Risk Access',
    max: 25,
    rule: `Each entitlement or role adds ${ACCESS_POINTS.critical} points if its risk score is Critical and ${ACCESS_POINTS.high} if it is High.`,
  },
  {
    id: 'peer',
    label: 'Peer Outliers',
    max: 20,
    rule: `Access that fewer than 25% of peers have adds ${PEER_POINTS.extreme} points, and fewer than 50% adds ${PEER_POINTS.rare}. Low-risk access, and access that is normal in any of the person's peer groups, adds nothing. Groups with fewer than ${PEER_MIN_COHORT} members are left out.`,
  },
  { id: 'unused', label: 'Unused Accounts', max: 15, rule: `Each account with no sign-in for more than ${UNUSED_AFTER_DAYS} days adds ${UNUSED_POINTS} points.` },
];

/** One thing that adds points: a violation, an access item or an account. */
export interface RiskReason {
  id: string;
  name: string;
  /** What it is, or where it is. */
  context: string;
  points: number;
  /** Its own risk score, when it has one. */
  risk?: number;
  /** Peer outliers: how rare, and how many peers have it. */
  peer?: PeerStat & { groupName: string };
  /** Unused accounts. */
  inactiveDays?: number;
  applicationId?: string;
  applicationName?: string;
  /** SoD: this violation's risk was accepted, so it counts half. */
  accepted?: boolean;
}

export interface RiskFactor {
  id: RiskFactorId;
  label: string;
  max: number;
  points: number;
  /** Most points first. */
  reasons: RiskReason[];
}

export interface IdentityRisk {
  score: number;
  tier: RiskTier;
  factors: RiskFactor[];
}

/** An acceptance still running: permanent, or with its end date ahead. */
const stillAccepted = (review: SodReview) => {
  const accepted = Object.values(review.acceptedRules);
  return accepted.length > 0 && accepted.every((a) => a.duration === 'permanent' || (a.untilAt ? Date.parse(a.untilAt) : Date.parse(a.at) + a.duration * 86_400_000) > Date.now());
};

/** How much of a violation still counts: all of it while open, half while accepted, none once resolved. */
function openShare(review: SodReview): number {
  if (!review.submission || failedRevocationIds(review).length) return 1;
  if (!Object.keys(review.acceptedRules).length) return 0;
  return stillAccepted(review) ? 0.5 : 1;
}

/**
 * Reads the scores of many identities, loading what they share once. Make one per read: it holds
 * what the stores said when it was made. Browser only, because SoD decisions live there.
 */
export function riskReader() {
  const reviews = new Map<string, SodReview[]>();
  for (const r of listReviews()) reviews.set(r.userEmail.toLowerCase(), [...(reviews.get(r.userEmail.toLowerCase()) ?? []), r]);
  const groupStats = new Map<string, Map<string, PeerStat>>();

  const reasonsFor = (identityId: string, email: string): Record<RiskFactorId, RiskReason[]> => {
    const access = accessOf(identityId);

    const sod = (reviews.get(email.toLowerCase()) ?? []).flatMap((r): RiskReason[] => {
      const share = openShare(r);
      if (!share) return [];
      const accepted = share < 1;
      return [{ id: r.id, name: r.policyNames.join(', '), context: [`${shownRules(r).length} conflicting ${shownRules(r).length === 1 ? 'combination' : 'combinations'}`, accepted ? 'Risk accepted' : ''].filter(Boolean).join(' · '), points: SOD_POINTS[riskTier(r.riskScore)] * share, risk: r.riskScore, accepted }];
    });

    const risky = access.flatMap((i): RiskReason[] => {
      const tier = riskTier(i.risk ?? 0);
      if (tier !== 'critical' && tier !== 'high') return [];
      return [{ id: i.key, name: i.name, context: [i.type, i.context].filter(Boolean).join(' · '), points: ACCESS_POINTS[tier], risk: i.risk }];
    });

    // Each item at its most common: what a whole department has is not odd because the company lacks it.
    const closest = new Map<string, PeerStat & { groupName: string }>();
    for (const group of peerGroupsOf(identityId)) {
      const stats = groupStats.get(group.id) ?? new Map(peerGroupStats(group).map((s) => [s.key, s]));
      groupStats.set(group.id, stats);
      for (const i of access) {
        const s = stats.get(i.key);
        if (!s || isSmallCohort(s.members)) continue;
        const seen = closest.get(i.key);
        if (!seen || s.share > seen.share) closest.set(i.key, { ...s, groupName: group.name });
      }
    }
    const peer = [...closest.values()].flatMap((s): RiskReason[] => {
      // Rare but harmless access is not a risk, so Low-risk items and bare applications add nothing.
      if ((s.peerClass !== 'extreme' && s.peerClass !== 'rare') || riskTier(s.risk ?? 0) === 'low') return [];
      return [{ id: s.key, name: s.name, context: [s.type, s.context].filter(Boolean).join(' · '), points: PEER_POINTS[s.peerClass], risk: s.risk, peer: s }];
    });

    const unused = (getUserIdentityDetail(identityId)?.accounts ?? []).flatMap((a): RiskReason[] => {
      const inactiveDays = daysSinceSignIn(a.id, false);
      if (inactiveDays <= UNUSED_AFTER_DAYS) return [];
      return [{ id: a.id, name: a.accountName, context: a.applicationName, points: UNUSED_POINTS, inactiveDays, applicationId: a.applicationId, applicationName: a.applicationName }];
    });

    return { sod, access: risky, peer, unused };
  };

  return (identityId: string, email: string): IdentityRisk => {
    const reasons = reasonsFor(identityId, email);
    const factors = RISK_FACTORS.map(({ id, label, max }): RiskFactor => ({
      id,
      label,
      max,
      points: Math.min(max, reasons[id].reduce((n, r) => n + r.points, 0)),
      reasons: [...reasons[id]].sort((a, b) => b.points - a.points || (a.peer?.share ?? 0) - (b.peer?.share ?? 0) || (b.risk ?? 0) - (a.risk ?? 0) || (b.inactiveDays ?? 0) - (a.inactiveDays ?? 0)),
    }));
    const score = Math.round(factors.reduce((n, f) => n + f.points, 0));
    return { score, tier: riskTier(score), factors };
  };
}
