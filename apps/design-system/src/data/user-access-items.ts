/**
 * Everything one user identity holds, as a manager reviews it (PDR-0010).
 *
 * The rule behind the model: **access is decided where it is granted.** A role, an account, a direct
 * entitlement assignment and a license are grants, and each is decided once. An entitlement that only
 * a role brings is not a decision of its own: it is listed so the reviewer sees it, and it follows the
 * role. Because one entitlement can have several grants, rejecting one does not always remove it;
 * `rejectEffect` says what goes and what stays, given the decisions made so far.
 *
 * To review a new type of access, add it to `REVIEW_TYPES` and return its items from `accessOf`.
 * The list, tabs, counts, bulk decisions and summary read from there.
 */
import { grantPathsOf, type GrantPath } from '@/data/access-grants';
import { getAppAccountDetail, listEntitlementRows, type AppAccountRow } from '@/data/directory';
import type { OwnerDecision, OwnerDecisionRecord } from '@/data/entitlement-owner-review';
import { listLicensedApplications } from '@/data/license-governance';
import { businessRoles, technicalRoles } from '@/data/seed';
import { daysSinceSignIn } from '@/data/sign-in-activity';

export type ReviewTypeId = 'business-role' | 'technical-role' | 'account' | 'entitlement' | 'license';

/** The types of access a manager reviews, in the order they are listed. */
export const REVIEW_TYPES: { id: ReviewTypeId; label: string; plural: string }[] = [
  { id: 'business-role', label: 'Business Role', plural: 'Business Roles' },
  { id: 'technical-role', label: 'Technical Role', plural: 'Technical Roles' },
  { id: 'account', label: 'Account', plural: 'Accounts' },
  { id: 'entitlement', label: 'Entitlement', plural: 'Entitlements' },
  { id: 'license', label: 'License', plural: 'Licenses' },
];

export const accountItemId = (accountId: string) => `acct:${accountId}`;
export const entitlementItemId = (accountId: string, entitlementId: string) => `ent:${accountId}:${entitlementId}`;
export const roleItemId = (roleId: string, identityId: string) => `role:${roleId}:${identityId}`;
export const licenseItemId = (assignmentId: string) => `lic:${assignmentId}`;

export interface AccessItem {
  id: string;
  type: ReviewTypeId;
  name: string;
  description: string;
  risk?: number;
  /** Not set on a role, which can reach several applications. */
  applicationId?: string;
  applicationName?: string;
  accountId?: string;
  accountName?: string;
  /** The account it sits on. Rejecting the account removes it too. */
  parentId?: string;
  /** Roles: the role. */
  roleId?: string;
  /** Entitlements: which one. */
  entitlementId?: string;
  /** Accounts and licenses: days since the account last signed in. */
  inactiveDays?: number;
  /** False when only a role brings it: it follows the role and is not decided here. */
  decidable: boolean;
}

/** One entitlement the person has, with every way it reaches them. */
export interface AccessUnit {
  entitlementId: string;
  name: string;
  risk: number;
  applicationId: string;
  applicationName: string;
  /** Empty when a role brings it to an application where the person has no account yet. */
  accountId: string;
  paths: GrantPath[];
}

export interface ReviewedApplication {
  id: string;
  name: string;
}

export interface UserAccess {
  identityId: string;
  items: AccessItem[];
  units: AccessUnit[];
  applications: ReviewedApplication[];
}

export type Decisions = Record<string, OwnerDecisionRecord>;

/** Every entitlement a business role brings: its own, and those of its technical roles. */
const businessRoleEntitlements = (r: (typeof businessRoles)[number]) => [
  ...new Set([...r.entitlementIds, ...r.technicalRoleIds.flatMap((t) => technicalRoles.find((x) => x.id === t)?.entitlementIds ?? [])]),
];

/** The technical roles a business role includes. */
export const technicalRolesIn = (businessRoleId: string) =>
  (businessRoles.find((r) => r.id === businessRoleId)?.technicalRoleIds ?? []).flatMap((id) => {
    const t = technicalRoles.find((x) => x.id === id);
    return t ? [{ id: t.id, name: t.name }] : [];
  });

/** The technical role inside a business role that brings an entitlement; null when the role has it itself. */
export const broughtBy = (businessRoleId: string, entitlementId: string) => {
  const role = businessRoles.find((r) => r.id === businessRoleId);
  if (!role || role.entitlementIds.includes(entitlementId)) return null;
  return technicalRoles.find((t) => role.technicalRoleIds.includes(t.id) && t.entitlementIds.includes(entitlementId))?.name ?? null;
};

/**
 * What a person holds in the campaign's applications. A role is in scope when it grants something in
 * one of them; all it grants is then listed, because the decision applies to the whole role.
 */
export function accessOf(identityId: string, accounts: AppAccountRow[], apps: Set<string>): UserAccess {
  const inScope = (applicationId: string) => apps.size === 0 || apps.has(applicationId);
  const entById = new Map(listEntitlementRows().map((e) => [e.id, e]));
  const items: AccessItem[] = [];
  const units = new Map<string, AccessUnit>();
  const accountIn = new Map(accounts.map((a) => [a.applicationId, a.id]));

  const addUnit = (entitlementId: string, accountId: string) => {
    const e = entById.get(entitlementId);
    if (!e || units.has(entitlementId)) return;
    units.set(entitlementId, {
      entitlementId,
      name: e.name,
      risk: e.risk,
      applicationId: e.applicationId,
      applicationName: e.applicationName,
      accountId,
      paths: grantPathsOf(identityId, accountId, entitlementId),
    });
  };

  const addRole = (type: 'business-role' | 'technical-role', r: { id: string; name: string; description: string; risk: number }, entitlementIds: string[]) => {
    if (!entitlementIds.some((id) => inScope(entById.get(id)?.applicationId ?? ''))) return;
    items.push({ id: roleItemId(r.id, identityId), type, name: r.name, description: r.description, risk: r.risk, roleId: r.id, decidable: true });
    for (const id of entitlementIds) addUnit(id, accountIn.get(entById.get(id)?.applicationId ?? '') ?? '');
  };
  for (const r of businessRoles) if (r.memberIds.includes(identityId)) addRole('business-role', r, businessRoleEntitlements(r));
  for (const r of technicalRoles) if (r.memberIds.includes(identityId)) addRole('technical-role', r, r.entitlementIds);

  const licenses = listLicensedApplications().flatMap((a) => a.licenses.flatMap((l) => l.holders.map((h) => ({ ...h, description: l.description }))));

  for (const a of accounts) {
    const detail = getAppAccountDetail(a.id)?.entitlements ?? [];
    for (const e of detail) addUnit(e.id, a.id);
    const on = { applicationId: a.applicationId, applicationName: a.applicationName, accountId: a.id, accountName: a.accountName };
    const inactiveDays = daysSinceSignIn(a.id, false);
    items.push({ ...on, id: accountItemId(a.id), type: 'account', name: a.accountName, description: a.email, inactiveDays, decidable: true });
    // Direct assignments first, then what only a role brings to this application.
    const here = [...units.values()].filter((u) => u.accountId === a.id).map((u) => ({ u, direct: u.paths.some((p) => p.kind === 'direct') }));
    for (const { u, direct } of here.sort((x, y) => Number(y.direct) - Number(x.direct) || y.u.risk - x.u.risk)) {
      items.push({
        ...on,
        id: entitlementItemId(a.id, u.entitlementId),
        type: 'entitlement',
        name: u.name,
        description: entById.get(u.entitlementId)?.description ?? '',
        risk: u.risk,
        entitlementId: u.entitlementId,
        parentId: direct ? accountItemId(a.id) : undefined,
        decidable: direct,
      });
    }
    for (const l of licenses.filter((x) => x.accountId === a.id)) {
      items.push({ ...on, id: licenseItemId(l.id), type: 'license', name: l.licenseName, description: l.description, inactiveDays, parentId: accountItemId(a.id), decidable: true });
    }
  }
  return {
    identityId,
    items,
    units: [...units.values()],
    applications: accounts.filter((a, i) => accounts.findIndex((x) => x.applicationId === a.applicationId) === i).map((a) => ({ id: a.applicationId, name: a.applicationName })),
  };
}

/* ------------------------------------------------------------------ what decisions do */

const rejected = (d: Decisions, id: string | undefined) => Boolean(id && d[id]?.decision === 'reject');

/** The review item behind a path, so a decision on one can be traced to the other. */
export const itemOfPath = (access: UserAccess, unit: AccessUnit, p: GrantPath): AccessItem | undefined =>
  access.items.find((i) => i.id === (p.kind === 'direct' ? entitlementItemId(unit.accountId, unit.entitlementId) : roleItemId(p.sourceId, access.identityId)));

/** The paths that still grant an entitlement after these decisions. */
export function survivingPaths(access: UserAccess, unit: AccessUnit, d: Decisions): GrantPath[] {
  return unit.paths.filter(
    (p) =>
      !p.ended &&
      (p.kind === 'direct'
        ? !rejected(d, entitlementItemId(unit.accountId, unit.entitlementId)) && !rejected(d, accountItemId(unit.accountId))
        : !rejected(d, roleItemId(p.sourceId, access.identityId))),
  );
}

/** The roles that still need an account after these decisions: while one stays, so does the account. */
export function rolesKeepingAccount(access: UserAccess, accountId: string, d: Decisions): GrantPath[] {
  const paths = access.units
    .filter((u) => u.accountId === accountId)
    .flatMap((u) => survivingPaths(access, u, d))
    .filter((p) => p.kind !== 'direct');
  return paths.filter((p, i) => paths.findIndex((x) => x.sourceId === p.sourceId) === i);
}

/** The rejected account an item goes with, if any. It needs no decision of its own. */
export const settledBy = (access: UserAccess, item: AccessItem, d: Decisions): AccessItem | undefined =>
  item.parentId && rejected(d, item.parentId) ? access.items.find((i) => i.id === item.parentId) : undefined;

/**
 * An item's decision as a list shows it: its own, the rejected account's it sits on, or, for access
 * only a role brings, the outcome of the roles once they are all decided.
 */
export function decisionOf(access: UserAccess, item: AccessItem, d: Decisions): OwnerDecision | undefined {
  if (settledBy(access, item, d)) return 'reject';
  if (item.decidable) return d[item.id]?.decision;
  const unit = unitOf(access, item);
  const roles = unit ? unit.paths.filter((p) => !p.ended).map((p) => itemOfPath(access, unit, p)) : [];
  if (!unit || roles.some((r) => !r || !d[r.id])) return undefined;
  return survivingPaths(access, unit, d).length ? 'approve' : 'reject';
}

export const unitOf = (access: UserAccess, item: AccessItem) => access.units.find((u) => u.entitlementId === item.entitlementId);

/** The entitlements a role brings. */
export const unitsOfRole = (access: UserAccess, roleId: string) => access.units.filter((u) => u.paths.some((p) => p.sourceId === roleId));

export interface RejectEffect {
  removed: AccessUnit[];
  /** Still held, and what keeps it. */
  stays: { unit: AccessUnit; through: GrantPath }[];
  /** The roles that still need a rejected account. */
  accountKeptBy: GrantPath[];
}

/** What rejecting these items would do, on top of the other decisions made so far. */
export function rejectEffect(access: UserAccess, ids: string[], d: Decisions): RejectEffect {
  const before: Decisions = { ...d };
  for (const id of ids) delete before[id];
  const after: Decisions = { ...before };
  for (const id of ids) after[id] = { decision: 'reject', at: '' };
  const removed: AccessUnit[] = [];
  const stays: RejectEffect['stays'] = [];
  for (const unit of access.units) {
    const had = survivingPaths(access, unit, before);
    const has = survivingPaths(access, unit, after);
    if (had.length === has.length) continue;
    if (has.length === 0) removed.push(unit);
    else stays.push({ unit, through: longest(has) });
  }
  const account = ids.map((id) => access.items.find((i) => i.id === id)).find((i) => i?.type === 'account');
  return { removed, stays, accountKeptBy: account?.accountId ? rolesKeepingAccount(access, account.accountId, after) : [] };
}

/** The path that lasts longest: one with no end date, else the latest to end. */
const longest = (paths: GrantPath[]) =>
  [...paths].sort((a, b) => (b.validUntil ?? '9999').localeCompare(a.validUntil ?? '9999'))[0];

/** Items to decide, and how many are settled. */
export function progressOf(access: UserAccess, d: Decisions): { total: number; reviewed: number } {
  const own = access.items.filter((i) => i.decidable);
  return { total: own.length, reviewed: own.filter((i) => decisionOf(access, i, d)).length };
}

export interface ReviewSummary {
  removed: { id: string; name: string; type: ReviewTypeId; applicationName?: string }[];
  stays: { id: string; name: string; type: ReviewTypeId; applicationName?: string; through: GrantPath }[];
  pending: AccessItem[];
  /** Entitlements, accounts, licenses and roles the person keeps. */
  kept: number;
}

/** What the person ends up with, given the decisions so far. Undecided access counts as kept. */
export function summaryOf(access: UserAccess, d: Decisions): ReviewSummary {
  const out: ReviewSummary = { removed: [], stays: [], pending: access.items.filter((i) => i.decidable && !decisionOf(access, i, d)), kept: 0 };
  for (const i of access.items) {
    if (i.type === 'entitlement') continue;
    const row = { id: i.id, name: i.name, type: i.type, applicationName: i.applicationName };
    const gone = decisionOf(access, i, d) === 'reject';
    const keeper = gone && i.type === 'account' ? rolesKeepingAccount(access, i.accountId!, d)[0] : undefined;
    if (keeper) out.stays.push({ ...row, through: keeper });
    else if (gone) out.removed.push(row);
    else out.kept += 1;
  }
  for (const u of access.units) {
    const live = u.paths.filter((p) => !p.ended);
    if (!live.length) continue;
    const left = survivingPaths(access, u, d);
    const row = { id: `unit:${u.entitlementId}`, name: u.name, type: 'entitlement' as const, applicationName: u.applicationName };
    if (!left.length) out.removed.push(row);
    else if (left.length < live.length) out.stays.push({ ...row, through: longest(left) });
    else out.kept += 1;
  }
  return out;
}
