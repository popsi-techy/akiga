/**
 * User Manager Review: a manager confirms who reports to them, then reviews each report's
 * accounts and the entitlements on them.
 *
 * The campaign is an ordinary certification in `certifications.ts`; decisions are kept in the same
 * store as an Entitlement Owner Review (`decideItems`), keyed by item: an account is
 * `acct:<accountId>`, an entitlement on it `ent:<accountId>:<entitlementId>`. What is particular to
 * this type is the verification step, kept here.
 *
 * Reporting lines come from `identity-managers.ts`. Store-backed: read after mount.
 */
import { managerIdOf, managerIds } from '@/data/identity-managers';
import {
  getAppAccountDetail,
  getUserIdentity,
  listAppAccounts,
  listUserIdentities,
  type AppAccountRow,
  type EntitlementRow,
  type UserIdentityRow,
} from '@/data/directory';
import type { Certification } from '@/data/certifications';
import type { OwnerDecisionRecord } from '@/data/entitlement-owner-review';

export interface ReportAccount {
  account: AppAccountRow;
  entitlements: EntitlementRow[];
}

export interface DirectReport {
  identity: UserIdentityRow;
  accounts: ReportAccount[];
}

export const accountItemId = (accountId: string) => `acct:${accountId}`;
export const entitlementItemId = (accountId: string, entitlementId: string) => `ent:${accountId}:${entitlementId}`;

/** A report's accounts in the campaign's applications, each with its entitlements. */
function accountsOf(identityId: string, apps: Set<string>): ReportAccount[] {
  return listAppAccounts()
    .filter((a) => a.identityId === identityId && (apps.size === 0 || apps.has(a.applicationId)))
    .map((account) => ({ account, entitlements: getAppAccountDetail(account.id)?.entitlements ?? [] }));
}

/**
 * The manager whose review the reviewer persona is looking at, and their direct reports.
 * Prototype: the persona has no signed-in identity, so it is the manager with the most reports
 * holding access in the campaign's applications.
 */
export function managerReview(c: Certification): { managerId: string; managerName: string; reports: DirectReport[] } | null {
  const apps = new Set(c.applicationIds);
  const people = listUserIdentities();
  const candidates = managerIds().map((managerId) => {
    const reports = people
      .filter((p) => managerIdOf(p.id) === managerId)
      .map((identity) => ({ identity, accounts: accountsOf(identity.id, apps) }));
    return { managerId, reports, weight: reports.filter((r) => r.accounts.length > 0).length };
  });
  const best = candidates.sort((a, b) => b.weight - a.weight)[0];
  if (!best) return null;
  return { managerId: best.managerId, managerName: getUserIdentity(best.managerId)?.name ?? '', reports: best.reports };
}

/**
 * Whether an item counts as reviewed: decided, or an entitlement on an account that was rejected
 * (rejecting the account takes its entitlements with it).
 */
export function itemsOf(report: DirectReport, decisions: Record<string, OwnerDecisionRecord>): { total: number; reviewed: number } {
  let total = 0;
  let reviewed = 0;
  for (const { account, entitlements } of report.accounts) {
    total += 1 + entitlements.length;
    const accountDecision = decisions[accountItemId(account.id)]?.decision;
    if (accountDecision) reviewed += 1;
    for (const e of entitlements) {
      if (accountDecision === 'reject' || decisions[entitlementItemId(account.id, e.id)]) reviewed += 1;
    }
  }
  return { total, reviewed };
}

/* ------------------------------------------------------------------ verification */

export type Ownership = 'mine' | 'not-mine';

interface VerificationStore {
  version: number;
  campaigns: Record<string, Record<string, Ownership>>;
}

const STORE_KEY = 'iga.user-manager-review.v1';
const VERSION = 1;
const hasWindow = () => typeof window !== 'undefined';

function readStore(): VerificationStore {
  if (!hasWindow()) return { version: VERSION, campaigns: {} };
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORE_KEY) ?? 'null') as VerificationStore | null;
    if (parsed?.version === VERSION && parsed.campaigns) return parsed;
  } catch {
    /* a corrupt store starts over */
  }
  return { version: VERSION, campaigns: {} };
}

/** Whether each report belongs to the manager, as they confirmed it. */
export function verificationOf(campaignId: string): Record<string, Ownership> {
  return readStore().campaigns[campaignId] ?? {};
}

/** Records (or with `null` clears) whether these user identities report to the manager. */
export function setOwnership(campaignId: string, identityIds: string[], ownership: Ownership | null): Record<string, Ownership> {
  const s = readStore();
  const cur = s.campaigns[campaignId] ?? {};
  for (const id of identityIds) {
    if (ownership) cur[id] = ownership;
    else delete cur[id];
  }
  s.campaigns[campaignId] = cur;
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
  return { ...cur };
}
