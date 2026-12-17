/**
 * Every review item of a campaign, whatever its type: who reviews it, what it is, and what was
 * decided. The campaign analysis and outcome pages read this one shape, so every type reports the
 * same way.
 *
 * - Entitlement Owner: each owner, the people holding each entitlement they own.
 * - User Manager: each manager, the accounts and entitlements of each direct report.
 * - Application Owner: each application owner, every account and entitlement in the application.
 * - Role Owner: each role owner, every member of each role they own.
 * - Orphan Account: the reviewer, every account in scope that is linked to no user identity.
 * - Custom: each user's manager, the user's accounts in the campaign's applications.
 *
 * Decisions: the reviewer persona's own decisions are read from the review store, the same one the
 * reviewer screens write to. Prototype: the other reviewers have no screens, so their progress and
 * decisions are derived from the ids, stable across reloads, and a completed campaign is fully
 * decided.
 */
import type { Certification } from '@/data/certifications';
import {
  getAppAccountDetail,
  getBusinessRoleDetail,
  getTechnicalRoleDetail,
  getUserIdentity,
  listAppAccounts,
  listBusinessRoleRows,
  listTechnicalRoleRows,
  listUserIdentities,
  applicationOwners,
  type AppAccountRow,
} from '@/data/directory';
import { managerIdOf } from '@/data/identity-managers';
import { ownerAssignments, reviewState, signedInReviewer, type OwnerDecision } from '@/data/entitlement-owner-review';
import { accessOf, accountItemId, entitlementItemId, REVIEW_TYPES, type ReviewTypeId } from '@/data/user-access-items';
import { managerReview } from '@/data/user-manager-review';
import { seedOf } from '@/lib/seed';

export type AccessType = 'Account' | 'Entitlement' | 'Technical Role' | 'Business Role' | 'License';

export interface CampaignItem {
  id: string;
  reviewerId: string;
  reviewerName: string;
  /** Whose access it is: the user identity, or the account when it is linked to none. */
  subjectName: string;
  subjectEmail?: string;
  /** The account is linked to no user identity, so the subject is the account itself. */
  unlinked?: boolean;
  accessType: AccessType;
  accessName: string;
  applicationId?: string;
  applicationName?: string;
  /** Entitlement items sit under an account item; deciding the account settles them too. */
  parentId?: string;
  /** For account and entitlement items: whose account it is, the account, and the entitlement. */
  identityId?: string;
  accountId?: string;
  entitlementId?: string;
  decision?: OwnerDecision;
  decidedAt?: string;
  /** Conditional approve: the day the access ends (`YYYY-MM-DD`). */
  validUntil?: string;
  comment?: string;
}

export interface CampaignReviewer {
  id: string;
  name: string;
  email: string;
  items: CampaignItem[];
  decided: number;
  /** The reviewer submitted their decisions; nothing more can change. */
  locked: boolean;
}


const nameOf = (id: string) => getUserIdentity(id)?.name ?? id;

/** Account plus entitlement items for one account, reviewed by one person. */
function accountItems(reviewerId: string, a: AppAccountRow): Omit<CampaignItem, 'reviewerName'>[] {
  const subjectName = a.identityName ?? a.accountName;
  const acct: Omit<CampaignItem, 'reviewerName'> = {
    id: accountItemId(a.id),
    reviewerId,
    subjectName,
    subjectEmail: a.email || undefined,
    unlinked: !a.identityName || undefined,
    accessType: 'Account',
    accessName: a.accountName,
    applicationId: a.applicationId,
    applicationName: a.applicationName,
    identityId: a.identityId ?? undefined,
    accountId: a.id,
  };
  const ents = (getAppAccountDetail(a.id)?.entitlements ?? []).map((e) => ({
    id: entitlementItemId(a.id, e.id),
    reviewerId,
    subjectName,
    subjectEmail: a.email || undefined,
    unlinked: !a.identityName || undefined,
    accessType: 'Entitlement' as const,
    accessName: e.name,
    applicationId: a.applicationId,
    applicationName: a.applicationName,
    parentId: acct.id,
    identityId: a.identityId ?? undefined,
    accountId: a.id,
    entitlementId: e.id,
  }));
  return [acct, ...ents];
}

/** Every role in scope, technical and business, with its members and owners. */
export function rolesOf(ids: string[]) {
  const wanted = new Set(ids);
  const tech = listTechnicalRoleRows()
    .filter((r) => wanted.has(r.id))
    .map((r) => {
      const d = getTechnicalRoleDetail(r.id);
      return { ...r, kind: 'Technical Role' as const, ownerIds: d?.role.ownerIds ?? [], members: d?.members ?? [] };
    });
  const biz = listBusinessRoleRows()
    .filter((r) => wanted.has(r.id))
    .map((r) => {
      const d = getBusinessRoleDetail(r.id);
      return { ...r, kind: 'Business Role' as const, ownerIds: d?.role.ownerIds ?? [], members: d?.members ?? [] };
    });
  return [...tech, ...biz];
}

const ACCESS_TYPE = Object.fromEntries(REVIEW_TYPES.map((t) => [t.id, t.label])) as Record<ReviewTypeId, AccessType>;

/** The same items the manager decides: roles, accounts, direct entitlements and licenses. */
function managerItems(apps: Set<string>): Omit<CampaignItem, 'reviewerName'>[] {
  const accounts = listAppAccounts().filter((a) => a.identityId && !a.orphan && (apps.size === 0 || apps.has(a.applicationId)));
  return listUserIdentities().flatMap((u) => {
    const manager = managerIdOf(u.id);
    const own = accounts.filter((a) => a.identityId === u.id);
    if (!manager) return [];
    return accessOf(u.id, own, apps)
      .items.filter((i) => i.decidable)
      .map((i) => ({
        id: i.id,
        reviewerId: manager,
        subjectName: u.name,
        subjectEmail: u.email,
        accessType: ACCESS_TYPE[i.type],
        accessName: i.name,
        applicationId: i.applicationId,
        applicationName: i.applicationName,
        parentId: i.parentId,
        identityId: u.id,
        accountId: i.accountId,
        entitlementId: i.entitlementId,
      }));
  });
}

/** The items of a campaign before any decision, by type. */
function baseItems(c: Certification): Omit<CampaignItem, 'reviewerName'>[] {
  const apps = new Set(c.applicationIds);
  const inApps = (a: AppAccountRow) => apps.size === 0 || apps.has(a.applicationId);
  switch (c.type) {
    case 'entitlement-owner': {
      // The same assignment the owner screens use, so the counts agree.
      return ownerAssignments(c).assignments.flatMap((as) =>
        as.entitlements.flatMap((e) =>
          e.items
            .filter((i) => as.fallback || i.identityId !== as.reviewerId)
            .map((i) => ({
              id: i.id,
              reviewerId: as.reviewerId,
              subjectName: i.identityName ?? i.accountName,
              subjectEmail: i.email || undefined,
              accessType: 'Entitlement' as const,
              accessName: e.entitlement.name,
              applicationId: e.entitlement.applicationId,
              applicationName: e.entitlement.applicationName,
            })),
        ),
      );
    }
    case 'user-manager':
    case 'custom': {
      // A completed campaign keeps the scope it ran with: accounts and their entitlements.
      if (c.type === 'user-manager' && c.status !== 'completed') return managerItems(apps);
      const users = c.type === 'custom' && c.userIds.length ? new Set(c.userIds) : null;
      return listAppAccounts()
        .filter((a) => a.identityId && !a.orphan && inApps(a) && (!users || users.has(a.identityId)))
        .flatMap((a) => {
          const manager = managerIdOf(a.identityId as string) ?? (c.type === 'custom' ? 'o-catherine' : null);
          return manager ? accountItems(manager, a) : [];
        });
    }
    case 'application-owner': {
      return listAppAccounts()
        .filter((a) => apps.has(a.applicationId))
        .flatMap((a) => {
          const owner = applicationOwners(a.applicationId)[0]?.id ?? c.fallbackReviewerId;
          return owner && owner !== a.identityId ? accountItems(owner, a) : [];
        });
    }
    case 'role-owner': {
      return rolesOf(c.roleIds ?? []).flatMap((r) => {
        const owner = r.ownerIds[0];
        if (!owner) return [];
        return r.members
          .filter((m) => m.id !== owner)
          .map((m) => ({
            id: `role:${r.id}:${m.id}`,
            reviewerId: owner,
            subjectName: m.name,
            subjectEmail: m.email,
            accessType: r.kind,
            accessName: r.name,
          }));
      });
    }
    case 'orphan-account': {
      const reviewer = c.orphanReviewerId;
      if (!reviewer) return [];
      return listAppAccounts()
        .filter((a) => a.orphan && inApps(a))
        .map((a) => ({
          id: `orphan:${a.id}`,
          reviewerId: reviewer,
          subjectName: a.accountName,
          subjectEmail: a.email || undefined,
          accessType: 'Account' as const,
          accessName: a.accountName,
          applicationId: a.applicationId,
          applicationName: a.applicationName,
        }));
    }
    default:
      return [];
  }
}

/**
 * The reviewer the reviewer persona is, for each type: the one whose decisions are real. Prototype:
 * the persona has no signed-in identity, so it is the reviewer with the most to decide (the orphan
 * reviewer is named on the campaign).
 */
export function personaReviewerId(c: Certification): string | null {
  if (c.type === 'orphan-account') return c.orphanReviewerId ?? null;
  // The owner and manager screens pick their reviewer their own way; agree with them.
  if (c.type === 'entitlement-owner') return signedInReviewer(c)?.reviewerId ?? null;
  if (c.type === 'user-manager') return managerReview(c)?.managerId ?? null;
  const counts = new Map<string, number>();
  for (const i of baseItems(c)) counts.set(i.reviewerId, (counts.get(i.reviewerId) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

const SEEDED: Record<string, OwnerDecision[]> = {
  orphan: ['delete', 'delete', 'ignore', 'link'],
  access: ['approve', 'approve', 'approve', 'approve', 'reject', 'approve', 'reassign', 'reject', 'approve', 'conditional'],
};

/**
 * Decisions a completed campaign is seeded with, ahead of the derived ones, so its outcome shows a
 * particular case. November's user access review rejected both of Liam Turner's AWS entitlements.
 */
const FIXED: Record<string, Record<string, OwnerDecision | 'not-reviewed' | { conditional: string }>> = {
  'cert-um-nov': {
    [entitlementItemId('aa-liam-aws', 'ent-aws-power')]: 'reject',
    [entitlementItemId('aa-liam-aws', 'ent-aws-admin')]: 'reject',
    [accountItemId('aa-liam-aws')]: 'approve',
    // Every outcome case in one campaign, for the demo: a conditional approval that has already
    // ended (access removed), one still running, an item nobody reviewed, and plain rejections.
    [accountItemId('aa-liam-github')]: 'approve',
    [entitlementItemId('aa-liam-github', 'ent-gh-org-admin')]: { conditional: '2026-12-05' },
    [accountItemId('aa-nathan-aws')]: 'approve',
    [entitlementItemId('aa-nathan-aws', 'ent-aws-ro')]: { conditional: '2027-03-31' },
    [accountItemId('aa-catherine-aws')]: 'not-reviewed',
    [entitlementItemId('aa-catherine-aws', 'ent-aws-ro')]: 'reject',
  },
};

/**
 * A conditional approval keeps the access until a date: 30 to 210 days after the decision, in
 * 30-day steps, so a completed campaign shows some that already ended and some still running.
 */
function withUntil<T extends { decision?: OwnerDecision; decidedAt?: string }>(i: T, h: number, stored?: string): T & { validUntil?: string } {
  if (i.decision !== 'conditional' || !i.decidedAt) return i;
  return { ...i, validUntil: stored ?? new Date(Date.parse(i.decidedAt) + (30 + (h % 7) * 30) * 86400000).toISOString().slice(0, 10) };
}

/** Every item of a campaign with its decision, ready for the analysis and outcome pages. */
export function campaignItems(c: Certification): CampaignItem[] {
  if (c.status !== 'launched' && c.status !== 'completed') return [];
  const store = reviewState(c.id);
  const persona = personaReviewerId(c);
  const base = baseItems(c);
  // How far each other reviewer got: derived from the ids, all the way on a completed campaign.
  const share = (reviewerId: string) => (c.status === 'completed' ? 100 : seedOf(`${c.id}:${reviewerId}`) % 101);
  return base.map((i) => {
    const reviewerName = nameOf(i.reviewerId);
    // A completed campaign predates this browser's decisions: every reviewer's are derived.
    if (i.reviewerId === persona && c.status === 'launched') {
      const d = store.decisions[i.id];
      return withUntil({ ...i, reviewerName, decision: d?.decision, decidedAt: d?.at, comment: d?.comment }, 0, d?.validUntil);
    }
    const h = seedOf(`${c.id}:${i.id}`);
    const fixed = FIXED[c.id]?.[i.id];
    if (fixed === 'not-reviewed') return { ...i, reviewerName };
    if (fixed) {
      const decidedAt = decidedAfter(c, ((h % 96) + 2) * 3600000);
      return typeof fixed === 'object'
        ? { ...i, reviewerName, decision: 'conditional', decidedAt, validUntil: fixed.conditional }
        : { ...i, reviewerName, decision: fixed, decidedAt };
    }
    if (h % 100 >= share(i.reviewerId)) return { ...i, reviewerName };
    const pool = c.type === 'orphan-account' ? SEEDED.orphan : SEEDED.access;
    const decidedAt = decidedAfter(c, ((h % 96) + 2) * 3600000);
    return withUntil({ ...i, reviewerName, decision: pool[h % pool.length], decidedAt }, h);
  });
}

/** The reviewers of a campaign, each with their items, progress and whether they locked. */
export function campaignReviewers(c: Certification): CampaignReviewer[] {
  const items = campaignItems(c);
  const persona = personaReviewerId(c);
  const store = reviewState(c.id);
  const byReviewer = new Map<string, CampaignItem[]>();
  for (const i of items) byReviewer.set(i.reviewerId, [...(byReviewer.get(i.reviewerId) ?? []), i]);
  return [...byReviewer.entries()]
    .map(([id, list]) => {
      // An entitlement under a rejected account counts as decided: the account takes it with it.
      const rejected = new Set(list.filter((i) => i.accessType === 'Account' && i.decision === 'reject').map((i) => i.id));
      const decided = list.filter((i) => i.decision || (i.parentId && rejected.has(i.parentId))).length;
      const all = decided === list.length;
      const locked = id === persona && c.status === 'launched' ? Boolean(store.submittedAt) : c.status === 'completed' || (all && seedOf(`${c.id}:${id}:lock`) % 2 === 0);
      const person = getUserIdentity(id);
      return { id, name: person?.name ?? id, email: person?.email ?? '', items: list, decided, locked };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** A derived decision, some time after the launch and never later than now. */
function decidedAfter(c: Certification, ms: number): string {
  const start = Date.parse(c.createdOn);
  const open = Date.now() - start;
  return new Date(start + (open > 0 ? ms % open : 0)).toISOString();
}

/** When the review window ends: the launch plus the review duration. */
export function campaignDueOn(c: Certification): string {
  return new Date(Date.parse(c.createdOn) + c.timeline.reviewDurationDays * 86400000).toISOString();
}

/** People who could review: every internal user identity. */
export const reviewerCandidates = () => listUserIdentities().filter((u) => u.kind === 'internal');

/**
 * Who would review what, before launch: the wizards show this so the person setting up a review
 * sees the reviewers and the size of each queue it will create.
 */
export function plannedReviewers(c: Certification): { id: string; name: string; email: string; items: number; subjects: number }[] {
  const byReviewer = new Map<string, Omit<CampaignItem, 'reviewerName'>[]>();
  for (const i of baseItems(c)) byReviewer.set(i.reviewerId, [...(byReviewer.get(i.reviewerId) ?? []), i]);
  return [...byReviewer.entries()]
    .map(([id, list]) => {
      const person = getUserIdentity(id);
      return { id, name: person?.name ?? id, email: person?.email ?? '', items: list.length, subjects: new Set(list.map((i) => i.subjectName)).size };
    })
    .sort((a, b) => b.items - a.items || a.name.localeCompare(b.name));
}

/** Applications in scope that have no owner: an Application Owner Review needs someone for them. */
export const unownedApplications = (c: Certification) => c.applicationIds.filter((id) => applicationOwners(id).length === 0);

/** Roles in scope that have no owner: nobody would review their members. */
export const unownedRoles = (c: Certification) => rolesOf(c.roleIds ?? []).filter((r) => r.ownerIds.length === 0);

/** Accounts linked to no user identity, in the applications in scope (all when none is chosen). */
export const orphanAccountsInScope = (c: Certification) =>
  listAppAccounts().filter((a) => a.orphan && (c.applicationIds.length === 0 || c.applicationIds.includes(a.applicationId)));
