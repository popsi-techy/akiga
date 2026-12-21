/**
 * The SoD policy violations an access request would cause (PDR-0016): the active policies that become broken,
 * or stay broken, once the person has what they hold today plus what is requested. Rules are read from
 * `sod-policies`, so a policy changed there is checked here at once.
 */
import type { AccessRequest } from '@/data/access-request-types';
import { CURRENT_END_USER } from '@/data/access-requests';
import { getTechnicalRoleDetail } from '@/data/directory';
import { CURRENT_USER_ID, myEntitlements, type MyEntitlement } from '@/data/my-assets';
import { getActiveRuleset, listSodPolicies } from '@/data/sod-policies';
import { brokenAccess } from '@/lib/sod-ruleset';

/** What the person a request is for holds today. Access that has ended is not current. */
export function currentAccessOf(requestedForId: string): MyEntitlement[] {
  // The signed-in end user's assets sit under their directory identity.
  const personId = requestedForId === CURRENT_END_USER.id ? CURRENT_USER_ID : requestedForId;
  return myEntitlements(personId).filter((e) => !e.accessTill || Date.parse(e.accessTill) > Date.now());
}

export interface ConflictingAccess {
  name: string;
  applicationName: string;
  /** The requested item that brings it, or undefined when the person already has it. */
  itemId?: string;
  /** The person has it today and asks to keep it for longer. */
  extended?: boolean;
  /** The requested role that grants it. */
  roleName?: string;
}

export interface RequestSodConflict {
  policyId: string;
  policyName: string;
  access: ConflictingAccess[];
}

export function requestSodConflicts(request: AccessRequest, held: MyEntitlement[]): RequestSodConflict[] {
  const items = request.items ?? [];
  if (!items.length || request.type === 'application') return [];
  const has = new Map<string, ConflictingAccess>();
  const add = (a: ConflictingAccess) => has.set(`${a.applicationName}/${a.name}`, a);
  for (const e of held) add({ name: e.name, applicationName: e.application });
  // Requested last, so access that is being extended counts as part of this request.
  for (const i of items) {
    if (request.type === 'role') {
      for (const e of getTechnicalRoleDetail(i.entitlementId)?.entitlements ?? []) {
        if (!has.has(`${e.applicationName}/${e.name}`)) add({ name: e.name, applicationName: e.applicationName, itemId: i.entitlementId, roleName: i.entitlementName });
      }
    } else {
      add({ name: i.entitlementName, applicationName: i.applicationName, itemId: i.entitlementId, extended: Boolean(i.extendsFrom) });
    }
  }
  return listSodPolicies().flatMap((p) => {
    const rules = p.status === 'active' ? getActiveRuleset(p.id) : null;
    const broken = rules && brokenAccess(rules.root, (ref) => has.has(`${ref.appName}/${ref.name}`));
    if (!broken) return [];
    const access = [...new Set(broken.map((ref) => has.get(`${ref.appName}/${ref.name}`)!))];
    // A violation the person already has, and this request does not touch, is not this request's to report.
    return access.some((a) => a.itemId) ? [{ policyId: p.id, policyName: p.name, access }] : [];
  });
}
