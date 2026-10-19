/**
 * Application insights — the governance and risk reading of one application, for its
 * Overview: who holds access nobody accounts for, who holds privileged access, which
 * combinations conflict, when it was last reviewed, and what has happened lately.
 *
 * Every application has insights, computed from its own accounts, entitlements and
 * reconciliation. A profile below adds what nothing models yet — today only Microsoft
 * Entra ID has one (review schedule, an SoD rule, admin events).
 *
 * Every count is computed from records, never typed in: accounts and roles from the
 * Directory seed, resource totals and sync outcomes from reconciliation. What is not
 * modelled anywhere yet — the review schedule and a few
 * administrative events — lives in the profile, and is labelled as such.
 *
 * Deterministic by id (no `Math.random`), so the server and the client agree.
 */
import { appAccounts, userIdentities } from './seed';
import { ENTRA_APP_ID, PRIVILEGED_RISK } from './entra-accounts';
import { discoveredApplications, listObjectSyncRuns, objectTypeStats, type ObjectTypeId } from './reconciliation';
import { getApplicationDetail, listApplications } from './directory';

interface InsightProfile {
  review: {
    cadence: string;
    lastCampaign: string;
    lastCompletedAt: string;
    reviewedPct: number;
    revoked: number;
    nextDueAt: string;
  };
  /** A conflicting pair of roles: holding both lets one person grant themselves anything. */
  sodRule: { name: string; roles: [string, string] };
  /** Administrative events that are not syncs (syncs come from reconciliation). */
  events: { at: string; actor: string; text: string; kind: ActivityKind }[];
}

const PROFILES: Record<string, InsightProfile> = {
  [ENTRA_APP_ID]: {
    review: {
      cadence: 'Quarterly',
      lastCampaign: 'Entra privileged roles — Q3 2026',
      lastCompletedAt: '2026-07-30T16:20:00.000Z',
      reviewedPct: 96,
      revoked: 3,
      nextDueAt: '2026-10-28T00:00:00.000Z',
    },
    sodRule: {
      name: 'User Administrator + Privileged Role Administrator',
      roles: ['ent-entra-user-admin', 'ent-entra-pra'],
    },
    events: [
      { at: '2026-08-09T09:12:00.000Z', actor: 'Catherine Brown', kind: 'grant', text: 'Assigned Global Administrator to Liam Turner' },
      { at: '2026-08-05T14:30:00.000Z', actor: 'Marcus Lee', kind: 'config', text: 'Changed the Accounts Fetch schedule to daily' },
      { at: '2026-07-30T16:20:00.000Z', actor: 'Security Operations', kind: 'review', text: 'Completed the Entra privileged roles — Q3 2026 review' },
      { at: '2026-07-22T11:05:00.000Z', actor: 'Catherine Brown', kind: 'revoke', text: 'Revoked Exchange Administrator from Daniel White' },
    ],
  },
};

export type ActivityKind = 'sync' | 'sync-failed' | 'grant' | 'revoke' | 'config' | 'review';

export interface ApplicationInsights {
  /** Null when no review schedule is known for the application. */
  review: InsightProfile['review'] | null;
  accounts: number;
  orphanAccounts: number;
  /** Accounts still enabled for identities that are inactive or suspended. */
  leaverAccounts: { count: number; names: string[] };
  /** Accounts by days since last sign-in. */
  dormancy: { recent: number; idle: number; dormant: number };
  privileged: { roles: number; holders: number };
  sod: { violations: number; rule: string };
  /** Only when the connector reconciles licences. */
  licenses: { seats: number; inUse: number; wasted: number } | null;
  /** Only when the connector reconciles applications. */
  discovered: { onboarded: number; notOnboarded: number } | null;
  /** Resources whose latest sync failed. */
  failedResources: { id: ObjectTypeId; label: string; at: string }[];
  activity: { id: string; at: string; actor: string; text: string; kind: ActivityKind }[];
}

const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** Days since an account last signed in — fixed per account. */
function daysSinceSignIn(accountId: string, gone: boolean): number {
  if (gone) return 120 + (hash(accountId) % 200);
  const h = hash(accountId) % 100;
  // Most of a tenant signs in daily; a tail drifts.
  return h < 82 ? h % 14 : h < 94 ? 31 + (h % 50) : 95 + (h % 120);
}

export function applicationInsights(applicationId: string): ApplicationInsights | null {
  // Every application gets the computed reading; the profile only adds what is not modelled
  // anywhere yet (a review schedule, an SoD rule, admin events).
  const detail = getApplicationDetail(applicationId);
  if (!detail) return null;
  const profile: Partial<InsightProfile> = PROFILES[applicationId] ?? {};

  const identityById = new Map(userIdentities.map((i) => [i.id, i]));
  const accounts = appAccounts.filter((a) => a.applicationId === applicationId);
  const isGone = (identityId: string | null) => {
    const status = identityId ? identityById.get(identityId)?.status : null;
    return status === 'inactive' || status === 'suspended';
  };

  const orphanAccounts = accounts.filter((a) => a.identityId === null).length;
  const leavers = accounts.filter((a) => isGone(a.identityId));
  const days = accounts.map((a) => daysSinceSignIn(a.id, a.identityId === null || isGone(a.identityId)));
  const dormancy = {
    recent: days.filter((d) => d <= 30).length,
    idle: days.filter((d) => d > 30 && d <= 90).length,
    dormant: days.filter((d) => d > 90).length,
  };

  const privilegedIds = new Set<string>(detail.entitlements.filter((e) => e.risk >= PRIVILEGED_RISK).map((e) => e.id));
  const heldPrivileged = new Set<string>();
  let holders = 0;
  for (const a of accounts) {
    const p = a.entitlementIds.filter((e) => privilegedIds.has(e));
    p.forEach((e) => heldPrivileged.add(e));
    if (p.length > 0) holders += 1;
  }

  const violations = profile.sodRule
    ? accounts.filter(
        (a) => a.entitlementIds.includes(profile.sodRule!.roles[0]) && a.entitlementIds.includes(profile.sodRule!.roles[1]),
      ).length
    : 0;

  const stats = objectTypeStats(applicationId);
  const has = (id: ObjectTypeId) => stats.some((s) => s.type.id === id);

  // One seat per workforce account and per service account; a seat is wasted when its
  // holder has gone or has not signed in for 90 days.
  const licensed = accounts
    .map((a, i) => ({ a, d: days[i] }))
    .filter(({ a }) => a.identityId === null || identityById.get(a.identityId)?.kind === 'internal');
  const licenses = has('licenses')
    ? {
        seats: licensed.length,
        inUse: licensed.filter(({ d }) => d <= 90).length,
        wasted: licensed.filter(({ d }) => d > 90).length,
      }
    : null;

  const onboardedNames = new Set(listApplications().map((a) => a.name.toLowerCase()));
  const found = discoveredApplications(applicationId);
  const discovered = has('applications')
    ? {
        onboarded: found.filter((f) => onboardedNames.has(f.name.toLowerCase())).length,
        notOnboarded: found.filter((f) => !onboardedNames.has(f.name.toLowerCase())).length,
      }
    : null;

  const failedResources = stats
    .filter((s) => s.lastRun?.outcome === 'failed')
    .map((s) => ({ id: s.type.id, label: s.type.label, at: s.lastRun!.at }));

  const runs = listObjectSyncRuns(applicationId);

  // A sync names its event; the outcome is the status chip beside the time.
  const syncEvents = runs.slice(0, 5).map((r) => ({
    id: r.id,
    at: r.at,
    actor: '',
    text: r.event,
    kind: (r.outcome === 'failed' ? 'sync-failed' : 'sync') as ActivityKind,
  }));
  const adminEvents = (profile.events ?? []).map((e, i) => ({ ...e, id: `${applicationId}-evt-${i}` }));
  const activity = [...syncEvents, ...adminEvents]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 4);

  return {
    review: profile.review ?? null,
    accounts: accounts.length,
    orphanAccounts,
    leaverAccounts: {
      count: leavers.length,
      names: leavers.map((a) => identityById.get(a.identityId!)?.name ?? a.accountName),
    },
    dormancy,
    privileged: { roles: heldPrivileged.size, holders },
    sod: { violations, rule: profile.sodRule?.name ?? '' },
    licenses,
    discovered,
    failedResources,
    activity,
  };
}
