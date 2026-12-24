/**
 * The risk score of an internal user identity, 0–100 (PDR-0018, BR-RISK-001).
 *
 * The worst problem sets where the score starts, then points from four categories raise it:
 *
 *   score = start + (100 − start) × points ÷ 100
 *
 *   Access & Entitlement Posture   65   SoD violations 30, high-risk access 25, peer outliers 10
 *   Activity & Drift               20   unused accounts 10, out-of-band access 10
 *   Governance & Review Hygiene    10   overdue reviews
 *   Identity & Lifecycle Context    5   no active manager
 *
 * Adding points alone hid a severe problem: one Critical SoD violation read as Medium. Starting from
 * the worst one keeps it visible, and the points still rank people who share the same worst problem.
 *
 * The level names and bands are the shared ones in `@/lib/risk`. To add a factor, add it to
 * `RISK_FACTORS`, return its reasons from `reasonsFor` and give it points in `pointsOf`. The
 * maximums must still add up to 100.
 */
import { riskTier, type RiskTier } from '@/lib/risk';
import { CAMPAIGN_DUE, listCampaignDecisions } from './campaign-decisions';
import { getAppAccountDetail, getUserIdentityDetail, listWorkforceIdentities } from './directory';
import { getManagerOverrides, resolveManagerId } from './manager-assignment';
import { isLiveGrant, listAllOobChanges, oobEntitlementRisk, type OobChange } from './out-of-band';
import { PEER_MIN_COHORT, accessOf, isSmallCohort, peerGroupStats, peerGroupsOf, type PeerStat } from './peer-groups';
import { daysSinceSignIn } from './sign-in-activity';
import { failedRevocationIds, listReviews, shownRules } from './sod';
import type { SodReview } from './sod-types';

export type RiskFactorId = 'sod' | 'access' | 'peer' | 'unused' | 'oob' | 'reviews' | 'manager';
export type RiskCategoryId = 'access' | 'activity' | 'governance' | 'lifecycle';

export const UNUSED_AFTER_DAYS = 90;

const SOD_POINTS: Record<RiskTier, number> = { critical: 24, high: 16, medium: 8, low: 4 };
const SOD_FURTHER = 3;
/** Unused accounts and out-of-band access: by the most powerful access involved. */
const POWER_POINTS: Record<RiskTier, number> = { critical: 6, high: 4, medium: 1, low: 1 };
const REVIEW_POINTS = 5;
const MANAGER_POINTS = 5;
const ACCESS_WEIGHT = { critical: 3, high: 1 } as const;
const PEER_WEIGHT = { extreme: 3, rare: 1 } as const;

/** Steps: from this much weight, this many points. So 27 risky items never look the same as 6. */
type Steps = [from: number, points: number][];
const ACCESS_STEPS: Steps = [[1, 5], [3, 10], [6, 15], [12, 20], [24, 25]];
const PEER_STEPS: Steps = [[1, 2], [3, 4], [8, 6], [20, 8], [40, 10]];
const stepPoints = (weight: number, steps: Steps) => steps.reduce((p, [from, points]) => (weight >= from ? points : p), 0);
const stepsInWords = (steps: Steps) =>
  steps.map(([from, points], i) => `${i === steps.length - 1 ? `${from} or more` : `${from} to ${steps[i + 1][0] - 1}`} adds ${points}`).join(', ');

export const RISK_CATEGORIES: { id: RiskCategoryId; label: string }[] = [
  { id: 'access', label: 'Access & Entitlement Posture' },
  { id: 'activity', label: 'Activity & Drift' },
  { id: 'governance', label: 'Governance & Review Hygiene' },
  { id: 'lifecycle', label: 'Identity & Lifecycle Context' },
];

export const RISK_FACTORS: { id: RiskFactorId; category: RiskCategoryId; label: string; max: number; rule: string; example: string }[] = [
  {
    id: 'sod',
    category: 'access',
    label: 'SoD Policy Violations',
    max: 30,
    rule: `The worst open violation adds ${SOD_POINTS.critical} points if Critical, ${SOD_POINTS.high} if High, ${SOD_POINTS.medium} if Medium and ${SOD_POINTS.low} if Low. Each further one adds ${SOD_FURTHER}. An accepted risk counts half until it ends.`,
    example: `One Critical and one High violation add ${SOD_POINTS.critical} + ${SOD_FURTHER}, so ${SOD_POINTS.critical + SOD_FURTHER} points.`,
  },
  {
    id: 'access',
    category: 'access',
    label: 'High-Risk Access',
    max: 25,
    rule: `Each Critical entitlement or role counts as ${ACCESS_WEIGHT.critical} and each High one as ${ACCESS_WEIGHT.high}. A total of ${stepsInWords(ACCESS_STEPS)}.`,
    example: `4 Critical and 3 High items count as ${4 * ACCESS_WEIGHT.critical + 3 * ACCESS_WEIGHT.high}, which adds ${stepPoints(4 * ACCESS_WEIGHT.critical + 3 * ACCESS_WEIGHT.high, ACCESS_STEPS)} points.`,
  },
  {
    id: 'peer',
    category: 'access',
    label: 'Peer Outliers',
    max: 10,
    rule: `Access that fewer than 25% of peers have counts as ${PEER_WEIGHT.extreme}, and fewer than 50% as ${PEER_WEIGHT.rare}. A total of ${stepsInWords(PEER_STEPS)}. Low-risk access, access that is normal in any of the person's peer groups, and groups with fewer than ${PEER_MIN_COHORT} members are left out.`,
    example: `3 items that fewer than 25% of peers have count as ${3 * PEER_WEIGHT.extreme}, which adds ${stepPoints(3 * PEER_WEIGHT.extreme, PEER_STEPS)} points.`,
  },
  {
    id: 'unused',
    category: 'activity',
    label: 'Unused Accounts',
    max: 10,
    rule: `Each account with no sign-in for more than ${UNUSED_AFTER_DAYS} days adds ${POWER_POINTS.critical} points if it has Critical access, ${POWER_POINTS.high} if High and ${POWER_POINTS.low} otherwise.`,
    example: `One unused administrator account and one unused basic account add ${POWER_POINTS.critical + POWER_POINTS.low} points.`,
  },
  {
    id: 'oob',
    category: 'activity',
    label: 'Out-of-Band Access',
    max: 10,
    rule: `Each entitlement granted directly in an application and not yet accepted or removed adds ${POWER_POINTS.critical} points if Critical, ${POWER_POINTS.high} if High and ${POWER_POINTS.low} otherwise.`,
    example: `One High entitlement added directly in the application adds ${POWER_POINTS.high} points until someone accepts or removes it.`,
  },
  { id: 'reviews', category: 'governance', label: 'Overdue Reviews', max: 10, rule: `Each access item past its review date with no decision adds ${REVIEW_POINTS} points.`, example: `Two overdue items add ${2 * REVIEW_POINTS} points. A third adds nothing more.` },
  { id: 'manager', category: 'lifecycle', label: 'No Active Manager', max: 5, rule: `Having no manager, or a disabled one, adds ${MANAGER_POINTS} points. People who lead others and report to nobody are left out.`, example: `When a manager is disabled, everyone who reports to that manager gets ${MANAGER_POINTS} points until a new one is assigned.` },
];

/** One severe problem starts a score here; each further one adds a step, up to the last. */
const SEVERE_START = { first: 50, step: 10, last: 70 } as const;

/** Where the score starts. The first that applies wins. */
export const RISK_STARTS: { start: number; when: string; more?: string }[] = [
  { start: SEVERE_START.first, more: `Each further problem of these kinds starts the score ${SEVERE_START.step} higher, up to ${SEVERE_START.last}.`, when: 'An open Critical SoD violation, an unused account with Critical access, or Critical access granted outside the platform' },
  { start: 25, when: 'Any Critical entitlement or role, an open High SoD violation or an accepted Critical one, an unused account with High access, or High access granted outside the platform' },
  { start: 0, when: 'None of these' },
];

/** One thing that adds risk: a violation, an access item, an account, a change or a review. */
export interface RiskReason {
  id: string;
  name: string;
  /** What it is, or where it is. */
  context: string;
  /** What it counts for: points, or its weight where the factor adds points in steps. */
  points: number;
  /** Its own risk score. For an unused account, that of its most powerful entitlement. */
  risk?: number;
  /** Peer outliers: how rare, and how many peers have it. */
  peer?: PeerStat & { groupName: string };
  /** Unused accounts. */
  inactiveDays?: number;
  applicationId?: string;
  applicationName?: string;
  /** SoD: this violation's risk was accepted, so it counts half. */
  accepted?: boolean;
  /** Out-of-band access: the change behind it. */
  change?: OobChange;
  /** Overdue reviews: when it was due. */
  dueAt?: string;
}

export interface RiskFactor {
  id: RiskFactorId;
  category: RiskCategoryId;
  label: string;
  max: number;
  points: number;
  /** What those points add to this score. The start and every factor's `adds` make the score exactly. */
  adds: number;
  /** Heaviest first. */
  reasons: RiskReason[];
}

/** Something to do, and the score once it is done. */
export interface RiskFix {
  id: string;
  factor: RiskFactorId;
  label: string;
  /** The score once this alone is done. */
  score: number;
  /** What it removes. */
  gone: RiskReason[];
}

export interface IdentityRisk {
  score: number;
  tier: RiskTier;
  factors: RiskFactor[];
  /** The points of every factor together, out of 100. */
  points: number;
  start: number;
  /** What set the start, e.g. "1 Critical SoD violation". Empty when it starts at 0. */
  startReasons: string[];
  /** The heaviest reasons in words, most important first. */
  topReasons: string[];
  /** Up to five, the largest drop first. */
  fixes: RiskFix[];
  /** The score once all of these are done. Not the sum of their drops: several can share one cause. */
  after: (fixes: RiskFix[]) => number;
}

type Reasons = Record<RiskFactorId, RiskReason[]>;

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const tierOf = (r: RiskReason) => riskTier(r.risk ?? 0);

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

const total = (rows: RiskReason[]) => rows.reduce((n, r) => n + r.points, 0);

function pointsOf(id: RiskFactorId, rows: RiskReason[]): number {
  if (id === 'access') return stepPoints(total(rows), ACCESS_STEPS);
  if (id === 'peer') return stepPoints(total(rows), PEER_STEPS);
  if (id !== 'sod') return total(rows);
  const [worst, ...rest] = [...rows].sort((a, b) => b.points - a.points);
  return worst ? worst.points + rest.reduce((n, r) => n + SOD_FURTHER * (r.accepted ? 0.5 : 1), 0) : 0;
}

/** Where the score starts and what set it, in the order of RISK_STARTS. Every severe problem counts, not only the worst. */
function startOf(r: Reasons): { start: number; because: string[] } {
  const of = (rows: RiskReason[], tier: RiskTier) => rows.filter((x) => tierOf(x) === tier).length;
  const open = r.sod.filter((x) => !x.accepted);
  const accepted = r.sod.filter((x) => x.accepted);
  const severe: [number, string, string][] = [
    [of(open, 'critical'), 'Critical SoD violation', 'Critical SoD violations'],
    [of(r.unused, 'critical'), 'unused account with Critical access', 'unused accounts with Critical access'],
    [of(r.oob, 'critical'), 'Critical out-of-band grant', 'Critical out-of-band grants'],
  ];
  const n = severe.reduce((sum, [found]) => sum + found, 0);
  if (n) {
    const { first, step, last } = SEVERE_START;
    return { start: Math.min(last, first + step * (n - 1)), because: severe.filter(([found]) => found).map((s) => count(...s)) };
  }
  const serious = (
    [
      [of(open, 'high'), 'High SoD violation', 'High SoD violations'],
      [of(accepted, 'critical'), 'accepted Critical SoD violation', 'accepted Critical SoD violations'],
      [of(r.access, 'critical'), 'Critical access item', 'Critical access items'],
      [of(r.unused, 'high'), 'unused account with High access', 'unused accounts with High access'],
      [of(r.oob, 'high'), 'High out-of-band grant', 'High out-of-band grants'],
    ] as [number, string, string][]
  ).find(([found]) => found);
  return serious ? { start: 25, because: [count(...serious)] } : { start: 0, because: [] };
}

/** Splits a whole number by weight into whole numbers that still add up to it. */
function split(whole: number, weights: number[]): number[] {
  const sum = weights.reduce((n, w) => n + w, 0) || 1;
  const exact = weights.map((w) => (whole * w) / sum);
  const parts = exact.map(Math.floor);
  const byRemainder = exact.map((e, i) => [e - parts[i], i]).sort((a, b) => b[0] - a[0]);
  for (let left = whole - parts.reduce((n, p) => n + p, 0), i = 0; left > 0; left--, i++) parts[byRemainder[i][1]] += 1;
  return parts;
}

function scoreOf(reasons: Reasons) {
  const factors = RISK_FACTORS.map(({ id, category, label, max }): RiskFactor => ({
    id,
    category,
    label,
    max,
    points: Math.round(Math.min(max, pointsOf(id, reasons[id]))),
    adds: 0,
    reasons: reasons[id],
  }));
  const points = factors.reduce((n, f) => n + f.points, 0);
  const { start, because } = startOf(reasons);
  const score = Math.round(start + ((100 - start) * points) / 100);
  const adds = split(score - start, factors.map((f) => f.points));
  return { factors: factors.map((f, i) => ({ ...f, adds: adds[i] })), points, start, startReasons: because, score };
}

/** The heaviest reasons in words. What set the start always leads. */
function topReasonsOf(r: Reasons, startReasons: string[]): string[] {
  const startReason = startReasons.join(' ');
  const critical = r.access.filter((x) => tierOf(x) === 'critical').length;
  const risky = critical || r.access.length;
  const lines = [
    ...startReasons,
    r.sod.length && !startReason.includes('SoD') ? count(r.sod.length, 'SoD violation', 'SoD violations') : '',
    risky && !startReason.includes('access item') ? count(risky, `${critical ? 'Critical' : 'High'} access item`, `${critical ? 'Critical' : 'High'} access items`) : '',
    r.oob.length && !startReason.includes('out-of-band') ? count(r.oob.length, 'out-of-band grant', 'out-of-band grants') : '',
    r.reviews.length ? count(r.reviews.length, 'overdue review', 'overdue reviews') : '',
    r.unused.length && !startReason.includes('unused') ? count(r.unused.length, 'unused account', 'unused accounts') : '',
    r.manager.length ? 'No active manager' : '',
    r.peer.length ? count(r.peer.length, 'peer outlier', 'peer outliers') : '',
  ];
  return lines.filter(Boolean).slice(0, 3);
}

/**
 * What lowers the score most. Each option removes only its own reasons, so the score shown is what
 * the action is sure to bring; revoking access that also counts elsewhere can bring it lower.
 */
function fixesOf(reasons: Reasons, score: number): RiskFix[] {
  const without = (factor: RiskFactorId, gone: RiskReason[]) => scoreOf({ ...reasons, [factor]: reasons[factor].filter((r) => !gone.includes(r)) }).score;
  const fixes: RiskFix[] = [];
  const add = (factor: RiskFactorId, gone: RiskReason[], label: string) => fixes.push({ id: `${factor}:${gone[0].id}`, factor, label, score: without(factor, gone), gone });

  for (const r of reasons.sod.filter((x) => !x.accepted)) add('sod', [r], `Resolve the ${r.name} violation`);
  // Points for access come in steps, so one removal may change nothing: offer the smallest group that does.
  for (let n = 1; n <= reasons.access.length; n++) {
    const gone = reasons.access.slice(0, n);
    if (without('access', gone) >= score) continue;
    const kind = gone.every((g) => tierOf(g) === 'critical') ? 'Critical' : 'high-risk';
    add('access', gone, n === 1 ? `Remove ${gone[0].name}` : n === 2 ? `Remove ${gone[0].name} and ${gone[1].name}` : `Remove the ${n} riskiest ${kind} access items`);
    break;
  }
  for (const r of reasons.unused) add('unused', [r], `Disable the unused ${r.applicationName} account`);
  // Powerful grants one by one; the everyday ones are a single job.
  const everyday = reasons.oob.filter((r) => tierOf(r) !== 'critical' && tierOf(r) !== 'high');
  for (const r of reasons.oob) if (!everyday.includes(r) || everyday.length === 1) add('oob', [r], `Revert ${r.name} in ${r.applicationName}`);
  if (everyday.length > 1) add('oob', everyday, `Revert ${everyday.length} lower-risk out-of-band grants`);
  for (const r of reasons.reviews) add('reviews', [r], `Complete the overdue review of the ${r.name}`);
  for (const r of reasons.manager) add('manager', [r], 'Assign an active manager');
  return fixes.filter((f) => f.score < score).sort((a, b) => a.score - b.score).slice(0, 5);
}

/**
 * Reads the scores of many identities, loading what they share once. Make one per read: it holds
 * what the stores said when it was made. Browser only, because SoD decisions live there.
 */
export function riskReader() {
  const reviews = new Map<string, SodReview[]>();
  for (const r of listReviews()) reviews.set(r.userEmail.toLowerCase(), [...(reviews.get(r.userEmail.toLowerCase()) ?? []), r]);
  const groupStats = new Map<string, Map<string, PeerStat>>();
  const grants = new Map<string, OobChange[]>();
  for (const c of listAllOobChanges()) if (c.identityId && isLiveGrant(c)) grants.set(c.identityId, [...(grants.get(c.identityId) ?? []), c]);
  const people = listWorkforceIdentities();
  const disabled = new Set(people.filter((p) => p.status === 'inactive').map((p) => p.id));
  const overrides = getManagerOverrides();
  const leads = new Set(people.map((p) => resolveManagerId(p.id, overrides)));

  const reasonsFor = (identityId: string, email: string): Reasons => {
    const access = accessOf(identityId);

    const sod = (reviews.get(email.toLowerCase()) ?? []).flatMap((r): RiskReason[] => {
      const share = openShare(r);
      if (!share) return [];
      const accepted = share < 1;
      return [{ id: r.id, name: r.policyNames.join(', '), context: [count(shownRules(r).length, 'conflicting combination', 'conflicting combinations'), accepted ? 'Risk accepted' : ''].filter(Boolean).join(' · '), points: SOD_POINTS[riskTier(r.riskScore)] * share, risk: r.riskScore, accepted }];
    });

    const risky = access.flatMap((i): RiskReason[] => {
      const tier = riskTier(i.risk ?? 0);
      if (tier !== 'critical' && tier !== 'high') return [];
      return [{ id: i.key, name: i.name, context: [i.type, i.context].filter(Boolean).join(' · '), points: ACCESS_WEIGHT[tier], risk: i.risk }];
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
      return [{ id: s.key, name: s.name, context: [s.type, s.context].filter(Boolean).join(' · '), points: PEER_WEIGHT[s.peerClass], risk: s.risk, peer: s }];
    });

    const unused = (getUserIdentityDetail(identityId)?.accounts ?? []).flatMap((a): RiskReason[] => {
      const inactiveDays = daysSinceSignIn(a.id, false);
      if (inactiveDays <= UNUSED_AFTER_DAYS) return [];
      const risk = Math.max(0, ...(getAppAccountDetail(a.id)?.entitlements ?? []).map((e) => e.risk));
      return [{ id: a.id, name: a.accountName, context: a.applicationName, points: POWER_POINTS[riskTier(risk)], risk, inactiveDays, applicationId: a.applicationId, applicationName: a.applicationName }];
    });

    const oob = (grants.get(identityId) ?? []).map((c): RiskReason => {
      const risk = oobEntitlementRisk(c);
      return { id: c.id, name: c.entitlementName ?? '', context: c.applicationName, points: POWER_POINTS[riskTier(risk)], risk, applicationId: c.applicationId, applicationName: c.applicationName, change: c };
    });

    const overdue = listCampaignDecisions().flatMap((d): RiskReason[] => {
      const dueAt = CAMPAIGN_DUE[d.campaign];
      if (d.identityId !== identityId || d.decidedAt || !dueAt || Date.parse(dueAt) > Date.now()) return [];
      const r = d.resource;
      const name = r.type === 'App account' ? `${r.application} account` : r.type === 'Orphan account' ? 'Linked account' : r.name;
      return [{ id: d.id, name, context: d.campaign, points: REVIEW_POINTS, dueAt }];
    });

    const managerId = resolveManagerId(identityId, overrides);
    const unmanaged = managerId ? disabled.has(managerId) : !leads.has(identityId);
    const manager: RiskReason[] = unmanaged ? [{ id: identityId, name: 'Manager', context: managerId ? 'The manager is disabled' : 'No manager assigned', points: MANAGER_POINTS }] : [];

    const heaviest = (rows: RiskReason[]) =>
      [...rows].sort((a, b) => b.points - a.points || (a.peer?.share ?? 0) - (b.peer?.share ?? 0) || (b.risk ?? 0) - (a.risk ?? 0) || (b.inactiveDays ?? 0) - (a.inactiveDays ?? 0));
    return { sod: heaviest(sod), access: heaviest(risky), peer: heaviest(peer), unused: heaviest(unused), oob: heaviest(oob), reviews: overdue, manager };
  };

  return (identityId: string, email: string): IdentityRisk => {
    const reasons = reasonsFor(identityId, email);
    const result = scoreOf(reasons);
    const after = (fixes: RiskFix[]) => {
      const left = { ...reasons };
      for (const f of fixes) left[f.factor] = left[f.factor].filter((r) => !f.gone.includes(r));
      return scoreOf(left).score;
    };
    return { ...result, tier: riskTier(result.score), topReasons: topReasonsOf(reasons, result.startReasons), fixes: fixesOf(reasons, result.score), after };
  };
}

/** How a score ranks against everyone else with one: how many are lower, of how many. */
export function riskRank(identityId: string, score: number, read = riskReader()): { lower: number; others: number } {
  const others = listWorkforceIdentities().filter((p) => p.id !== identityId && p.status !== 'inactive');
  return { lower: others.filter((p) => read(p.id, p.email).score < score).length, others: others.length };
}

/** What a made-up person has, for the worked examples: how many of each, by the level that matters. */
interface ExampleCase {
  criticalSod?: number;
  highSod?: number;
  acceptedCriticalSod?: number;
  criticalAccess?: number;
  /** Unused accounts with Critical access. That access counts as high-risk access too. */
  unusedAdmin?: number;
  unusedBasic?: number;
  overdueReviews?: number;
  noManager?: boolean;
}

function exampleScore(c: ExampleCase): { score: number; start: number } {
  const many = (n = 0, points: number, risk = 0, accepted = false) => Array.from({ length: n }, (_, i): RiskReason => ({ id: String(i), name: '', context: '', points, risk, accepted }));
  const { score, start } = scoreOf({
    sod: [...many(c.criticalSod, SOD_POINTS.critical, 90), ...many(c.highSod, SOD_POINTS.high, 60), ...many(c.acceptedCriticalSod, SOD_POINTS.critical / 2, 90, true)],
    access: many((c.criticalAccess ?? 0) + (c.unusedAdmin ?? 0), ACCESS_WEIGHT.critical, 90),
    peer: [],
    unused: [...many(c.unusedAdmin, POWER_POINTS.critical, 90), ...many(c.unusedBasic, POWER_POINTS.low, 10)],
    oob: [],
    reviews: many(c.overdueReviews, REVIEW_POINTS),
    manager: many(c.noManager ? 1 : 0, MANAGER_POINTS),
  });
  return { score, start };
}

const example = (who: string, c: ExampleCase) => ({ who, ...exampleScore(c) });

/** Worked examples, scored by the same rules as everyone, so they can never say something else. */
export const RISK_EXAMPLES: { title: string; note: string; cases: { who: string; score: number; start: number }[] }[] = [
  {
    title: 'Only Small Problems',
    note: 'Many small problems never look severe.',
    cases: [
      example('One unused account with basic access', { unusedBasic: 1 }),
      example('One overdue review', { overdueReviews: 1 }),
      example('Two overdue reviews and no manager', { overdueReviews: 2, noManager: true }),
    ],
  },
  {
    title: 'Serious Problems',
    note: 'Powerful access is a risk even when nothing has gone wrong with it.',
    cases: [
      example('One Critical entitlement, such as Global Administrator', { criticalAccess: 1 }),
      example('One High SoD violation', { highSod: 1 }),
      example('Ten Critical entitlements', { criticalAccess: 10 }),
    ],
  },
  {
    title: 'Severe Problems',
    note: 'One severe problem always gives at least High. More of them reach Critical.',
    cases: [
      example('One unused administrator account', { unusedAdmin: 1 }),
      example('One Critical SoD violation', { criticalSod: 1 }),
      example('Two Critical SoD violations', { criticalSod: 2 }),
      example('Three Critical SoD violations', { criticalSod: 3 }),
      example('One Critical SoD violation, one unused administrator account and 10 Critical entitlements', { criticalSod: 1, unusedAdmin: 1, criticalAccess: 10 }),
    ],
  },
];

/** What fixing or accepting a problem does to a score. */
export const RISK_FIX_EXAMPLES: { action: string; before: number; after: number }[] = [
  { action: 'The only problem, a Critical SoD violation, is resolved', before: exampleScore({ criticalSod: 1 }).score, after: exampleScore({}).score },
  { action: 'The same violation is accepted as a risk instead', before: exampleScore({ criticalSod: 1 }).score, after: exampleScore({ acceptedCriticalSod: 1 }).score },
  { action: 'One of two Critical SoD violations is resolved', before: exampleScore({ criticalSod: 2 }).score, after: exampleScore({ criticalSod: 1 }).score },
];
