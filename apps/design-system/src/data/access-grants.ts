/**
 * How a user identity holds an entitlement: the paths that grant it, and how long each lasts.
 *
 * An entitlement can reach an account three ways: assigned directly to the account, through a
 * technical role the user identity holds, or through a business role (directly, or through one of
 * the business role's technical roles). Each path can be time-bound. A reviewer needs this to
 * decide well: rejecting a direct assignment removes the access only when no other path still
 * grants it.
 *
 * The paths are derived from the seed (accounts, technical roles, business roles). The dates are
 * seeded below for the model user identity, Liam Turner, so the review shows every case.
 */
import { appAccounts, businessRoles, technicalRoles } from '@/data/seed';

export type GrantKind = 'direct' | 'technical-role' | 'business-role';

export interface GrantPath {
  kind: GrantKind;
  /** The role that grants it; empty for a direct assignment. */
  sourceId: string;
  /** The role's name, or the account's for a direct assignment. */
  sourceName: string;
  /** When the path stops granting the access (ISO). None = no end date. */
  validUntil?: string;
  /** The path has already ended. */
  ended: boolean;
}

/**
 * Seeded validity per path: `<identityId>:<entitlementId>:<sourceId or 'direct'>`.
 * Liam Turner, AWS:
 *  - PowerUserAccess: direct until Dec 31, 2026; DevOps Access until Jun 30, 2027; Cloud Engineer until Mar 31, 2027 (both live)
 *    (so rejecting the direct assignment leaves the access in place through both roles).
 *  - AdministratorAccess: direct, no end date; DevOps Access and Cloud Engineer (through DevOps Access)
 *    both ended Nov 27 (so the only live path is the direct one, and rejecting removes the access).
 *  - ReadOnlyAccess: no direct assignment, only Cloud Engineer (so the reviewer cannot reject or
 *    conditionally approve it here: the access ends only by acting on the role).
 */
const VALIDITY: Record<string, string> = {
  'o-liam:ent-aws-power:direct': '2026-12-31T23:59:00.000Z',
  'o-liam:ent-aws-power:tr-devops': '2027-06-30T23:59:00.000Z',
  'o-liam:ent-aws-power:br-cloud-engineer': '2027-03-31T23:59:00.000Z',
  'o-liam:ent-aws-admin:tr-devops': '2026-11-27T23:59:00.000Z',
  'o-liam:ent-aws-admin:br-cloud-engineer': '2026-11-27T23:59:00.000Z',
};

/**
 * Entitlements that sit on the account only because a role provisioned them: there is no direct
 * assignment behind them, so the account holding the entitlement is not itself a path.
 */
const ROLE_ONLY = new Set<string>(['o-liam:ent-aws-ro']);

const path = (identityId: string, entitlementId: string, kind: GrantKind, sourceId: string, sourceName: string, now: number): GrantPath => {
  const validUntil = VALIDITY[`${identityId}:${entitlementId}:${sourceId || 'direct'}`];
  return { kind, sourceId, sourceName, validUntil, ended: validUntil ? Date.parse(validUntil) < now : false };
};

/** Every path that grants this entitlement to the user identity through this account. */
export function grantPathsOf(identityId: string, accountId: string, entitlementId: string, now = Date.now()): GrantPath[] {
  const paths: GrantPath[] = [];
  const account = appAccounts.find((a) => a.id === accountId);
  if (account?.entitlementIds.includes(entitlementId) && !ROLE_ONLY.has(`${identityId}:${entitlementId}`)) paths.push(path(identityId, entitlementId, 'direct', '', account.accountName, now));
  for (const r of technicalRoles) {
    if (r.memberIds.includes(identityId) && r.entitlementIds.includes(entitlementId)) paths.push(path(identityId, entitlementId, 'technical-role', r.id, r.name, now));
  }
  for (const r of businessRoles) {
    if (!r.memberIds.includes(identityId)) continue;
    const viaRole = r.technicalRoleIds.some((t) => technicalRoles.find((x) => x.id === t)?.entitlementIds.includes(entitlementId));
    if (r.entitlementIds.includes(entitlementId) || viaRole) paths.push(path(identityId, entitlementId, 'business-role', r.id, r.name, now));
  }
  return paths;
}
