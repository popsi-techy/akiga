/**
 * Entitlement Owner Review: who reviews what, and what each owner decided.
 *
 * The campaign itself (name, applications, outcomes, timeline) is an ordinary certification in
 * `certifications.ts`. This module answers the two questions that are particular to this type:
 *
 * - Admin, while setting it up: for the chosen applications, which entitlements are held, who
 *   owns each one, and which have no owner (those go to the fallback reviewer).
 * - Reviewer, while working it: the items one owner has to decide, one per person holding one of
 *   their entitlements, and the decisions made so far.
 *
 * Owners are the people the entitlement owner store holds (`entityAccountable`), so a change of
 * owner on the entitlement page changes who reviews it here. Store-backed: read after mount.
 */
import {
  entityAccountable,
  getAppAccountDetail,
  getEntitlementDetail,
  getUserIdentity,
  listAppAccounts,
  listEntitlementRows,
  type EntitlementRow,
} from '@/data/directory';
import type { Certification } from '@/data/certifications';
import { seedOf } from '@/lib/seed';

/** One person (or unlinked account) holding one entitlement: what a reviewer decides on. */
export interface OwnerReviewItem {
  id: string;
  entitlementId: string;
  accountId: string;
  accountName: string;
  identityId: string | null;
  identityName: string | null;
  email: string;
  department: string;
  jobTitle: string;
  /** When the account last used the application. Prototype: derived from the ids. */
  lastUsedAt: string;
}

export interface OwnedEntitlement {
  entitlement: EntitlementRow;
  /** The people who own it; empty when nobody does. */
  ownerIds: string[];
  ownerNames: string[];
  items: OwnerReviewItem[];
}


/**
 * Every entitlement in the campaign's applications that somebody holds, with its owners and its
 * holders. An entitlement nobody holds has nothing to review, so it is left out.
 */
export function ownedEntitlements(applicationIds: string[]): OwnedEntitlement[] {
  const apps = new Set(applicationIds);
  const accounts = new Map(listAppAccounts().map((a) => [a.id, a]));
  return listEntitlementRows()
    .filter((e) => apps.has(e.applicationId))
    .map((entitlement) => {
      const detail = getEntitlementDetail(entitlement.id);
      const owners = detail
        ? entityAccountable('entitlement', entitlement.id, (detail.entitlement as { ownerIds?: string[] }).ownerIds ?? []).filter(
            (p) => p.kind === 'person',
          )
        : [];
      const items = (detail?.accounts ?? []).map((a): OwnerReviewItem => {
        const row = accounts.get(a.id) ?? a;
        const person = row.identityId ? getUserIdentity(row.identityId) : undefined;
        const h = seedOf(`${a.id}:${entitlement.id}`);
        return {
          id: `${entitlement.id}:${a.id}`,
          entitlementId: entitlement.id,
          accountId: a.id,
          accountName: row.accountName,
          identityId: row.identityId,
          identityName: row.identityName,
          email: row.email || person?.email || '',
          department: person?.department || '',
          jobTitle: person?.jobTitle || '',
          lastUsedAt: new Date(Date.UTC(2026, 10, 28) - (h % 120) * 86400000).toISOString(),
        };
      });
      return { entitlement, ownerIds: owners.map((o) => o.id), ownerNames: owners.map((o) => o.name), items };
    })
    .filter((e) => e.items.length > 0)
    .sort((a, b) => b.entitlement.risk - a.entitlement.risk);
}

/** The reviewers of a campaign: each owner with the entitlements and items they will decide. */
export interface OwnerAssignment {
  reviewerId: string;
  reviewerName: string;
  /** True for the fallback reviewer, who decides the entitlements nobody owns. */
  fallback: boolean;
  entitlements: OwnedEntitlement[];
  items: number;
}

export function ownerAssignments(c: Pick<Certification, 'applicationIds' | 'fallbackReviewerId'>): {
  assignments: OwnerAssignment[];
  unowned: OwnedEntitlement[];
} {
  const all = ownedEntitlements(c.applicationIds);
  const byOwner = new Map<string, OwnerAssignment>();
  const add = (id: string, name: string, e: OwnedEntitlement, fallback: boolean) => {
    const key = `${id}:${fallback}`;
    const cur = byOwner.get(key) ?? { reviewerId: id, reviewerName: name, fallback, entitlements: [], items: 0 };
    cur.entitlements.push(e);
    // An owner never reviews their own access, so it is not counted as theirs.
    cur.items += fallback ? e.items.length : e.items.filter((i) => i.identityId !== id).length;
    byOwner.set(key, cur);
  };
  const unowned = all.filter((e) => e.ownerIds.length === 0);
  for (const e of all) e.ownerIds.forEach((id, i) => add(id, e.ownerNames[i], e, false));
  const fallback = c.fallbackReviewerId ? getUserIdentity(c.fallbackReviewerId) : undefined;
  if (fallback) for (const e of unowned) add(fallback.id, fallback.name, e, true);
  const assignments = [...byOwner.values()].sort((a, b) => Number(a.fallback) - Number(b.fallback) || b.items - a.items);
  return { assignments, unowned };
}

/**
 * Whose review the reviewer persona is looking at. Prototype: the persona has no signed-in
 * identity, so it is the owner with the most to decide in the campaign: the review a demo
 * should open on.
 */
export function signedInReviewer(c: Certification): OwnerAssignment | null {
  return ownerAssignments(c).assignments[0] ?? null;
}

/**
 * The entitlements one reviewer decides: the ones they own, or the unowned ones as fallback.
 *
 * A reviewer never certifies their own access: an owner who also holds the entitlement would be
 * approving themselves, which an auditor reads as no review at all. Their own item is left out
 * here (`selfExcluded` counts it) and goes to the fallback reviewer instead.
 */
export function reviewerEntitlements(c: Certification, reviewerId: string): (OwnedEntitlement & { selfExcluded: number })[] {
  return ownerAssignments(c)
    .assignments.filter((a) => a.reviewerId === reviewerId)
    .flatMap((a) => a.entitlements)
    .filter((e, i, all) => all.findIndex((x) => x.entitlement.id === e.entitlement.id) === i)
    .map((e) => {
      const items = e.items.filter((i) => i.identityId !== reviewerId);
      return { ...e, items, selfExcluded: e.items.length - items.length };
    })
    .filter((e) => e.items.length > 0);
}

/* ------------------------------------------------------------------ decisions */

/**
 * As in the product: keep it, take it away, or hand the decision to someone better placed. An
 * orphan account is instead deleted, linked to the user identity it belongs to, or ignored.
 */
export type OwnerDecision = 'approve' | 'conditional' | 'reject' | 'reassign' | 'delete' | 'link' | 'ignore';

export interface OwnerDecisionRecord {
  decision: OwnerDecision;
  /** Why: required on every decision, so the record answers it for an auditor. */
  comment?: string;
  /** Reassign only: who decides instead. */
  reassignedTo?: { id: string; name: string };
  /** Conditional approve only: the day the access ends (`YYYY-MM-DD`). */
  validUntil?: string;
  at: string;
}

interface DecisionStore {
  version: number;
  campaigns: Record<string, { decisions: Record<string, OwnerDecisionRecord>; submittedAt?: string }>;
}

const STORE_KEY = 'iga.entitlement-owner-review.v1';
const VERSION = 2;
const hasWindow = () => typeof window !== 'undefined';

function readStore(): DecisionStore {
  if (!hasWindow()) return { version: VERSION, campaigns: {} };
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORE_KEY) ?? 'null') as DecisionStore | null;
    if (parsed?.version === VERSION && parsed.campaigns) return parsed;
  } catch {
    /* a corrupt store starts over */
  }
  return { version: VERSION, campaigns: {} };
}

function writeStore(s: DecisionStore) {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
}

export function reviewState(campaignId: string): { decisions: Record<string, OwnerDecisionRecord>; submittedAt?: string } {
  return readStore().campaigns[campaignId] ?? { decisions: {} };
}

/** Records one decision for many items; `null` clears them back to undecided. */
export function decideItems(
  campaignId: string,
  itemIds: string[],
  decision: OwnerDecision | null,
  comment?: string,
  reassignedTo?: { id: string; name: string },
  validUntil?: string,
) {
  const s = readStore();
  const cur = s.campaigns[campaignId] ?? { decisions: {} };
  for (const id of itemIds) {
    if (decision)
      cur.decisions[id] = {
        decision,
        comment: comment?.trim() || undefined,
        reassignedTo: decision === 'reassign' || decision === 'link' ? reassignedTo : undefined,
        validUntil: decision === 'conditional' ? validUntil : undefined,
        at: new Date().toISOString(),
      };
    else delete cur.decisions[id];
  }
  s.campaigns[campaignId] = cur;
  writeStore(s);
  return cur;
}

/** Locks the reviewer's decisions: nothing more can change, and the outcomes are carried out. */
export function submitReview(campaignId: string) {
  const s = readStore();
  const cur = s.campaigns[campaignId] ?? { decisions: {} };
  cur.submittedAt = new Date().toISOString();
  s.campaigns[campaignId] = cur;
  writeStore(s);
  return cur;
}

/** When the account last used the application, as a whole number of days ago. */
export function daysSince(iso: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - Date.parse(iso)) / 86400000));
}

/** Prototype helper: the account record behind an item, for its detail. */
export const itemAccount = (item: OwnerReviewItem) => getAppAccountDetail(item.accountId);
