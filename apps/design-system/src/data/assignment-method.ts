/**
 * Assignment Method: how an account came to hold an entitlement, or a user identity a role.
 * One vocabulary for both, so the two tables name and explain it the same way.
 *
 * What IGA recorded comes first: an out-of-band grant that was accepted, an approved access
 * request, an assignment made by an administrator in this browser. The rest of the seed carries
 * its origin in the small tables below, and anything not listed was assigned by an administrator.
 */
import { listAllAccessRequests, requestItems } from '@/data/access-requests';
import { accountEntitlementAssignedAt, hasRecordedAssignment } from '@/data/app-accounts-store';
import { getUserIdentityDetail, grantingRoles } from '@/data/directory';
import { assignedRoleIds } from '@/data/identity-role-assignments';
import { AUTO_APPROVER, listOobChanges, supportsOutOfBand } from '@/data/out-of-band';
import { businessRoles as seedBusinessRoles } from '@/data/seed';
import { formatDate } from '@/lib/datetime';

export type AssignmentMethodKind =
  | 'direct'
  | 'access-request'
  | 'birthright'
  | 'csv-import'
  | 'technical-role'
  | 'business-role'
  | 'inherited'
  | 'out-of-band';

export const ASSIGNMENT_METHOD_LABEL: Record<AssignmentMethodKind, string> = {
  direct: 'Direct Assignment',
  'access-request': 'Access Request',
  birthright: 'Birthright',
  'csv-import': 'CSV Import',
  'technical-role': 'Technical Role',
  'business-role': 'Business Role',
  inherited: 'Parent Entitlement',
  'out-of-band': 'Out-of-Band',
};

export interface AssignmentMethod {
  kind: AssignmentMethodKind;
  label: string;
  /** The record behind it. Methods of one kind carry the same facts, so they make one table. */
  facts: AssignmentFact[];
}

export interface AssignmentFact {
  /** The column header. */
  label: string;
  value: string;
  /** Shown with an avatar: a person (round) or a record (square). Plain text without it. */
  avatar?: 'person' | 'entity';
  /** A second line under the value. */
  note?: string;
  /** A chain of entitlements: the value is its summary, the chain is on hover. */
  path?: { from: NamedRecord; to: NamedRecord; via: NamedRecord[] };
}

interface NamedRecord {
  id: string;
  name: string;
}

const method = (kind: AssignmentMethodKind, facts: AssignmentFact[]): AssignmentMethod => ({ kind, label: ASSIGNMENT_METHOD_LABEL[kind], facts });

/** A parent entitlement that passes this one on, through the entitlements in between. */
export function inheritedMethod(parent: NamedRecord, entitlement: NamedRecord, via: NamedRecord[]): AssignmentMethod {
  return method('inherited', [
    { label: 'Parent Entitlement', value: parent.name, avatar: 'entity' },
    via.length
      ? {
          label: 'Linked Through',
          value: `${via.length} ${via.length === 1 ? 'Entitlement' : 'Entitlements'} in Between`,
          path: { from: parent, to: entitlement, via },
        }
      : { label: 'Linked Through', value: 'Direct Parent' },
  ]);
}

const ADMIN = 'Aman Kumar';
const DAY = 86400000;

type Origin =
  | { kind: 'access-request'; reference: string; approver: string; requestedAt?: string }
  | { kind: 'birthright'; policy: string }
  | { kind: 'csv-import'; file: string };

/** `<accountId>:<entitlementId>` for seeded entitlements that an administrator did not assign. */
const ENTITLEMENT_ORIGIN: Record<string, Origin> = {
  'aa-marcus-oob:ent-oob-admin': { kind: 'access-request', reference: 'AR-1042', approver: 'Henry Taylor' },
  'aa-catherine-oob:ent-oob-auditor': { kind: 'csv-import', file: 'tenant-entitlements.csv' },
  'aa-emily-okta:ent-okta-user': { kind: 'birthright', policy: 'All Employees' },
  'aa-catherine-okta:ent-okta-user': { kind: 'birthright', policy: 'All Employees' },
  'aa-henry-okta:ent-okta-user': { kind: 'birthright', policy: 'All Employees' },
  'aa-hana-sf:ent-sf-api': { kind: 'access-request', reference: 'AR-1057', approver: 'Henry Taylor' },
  'aa-hana-sf:ent-sf-audit-trail': { kind: 'access-request', reference: 'AR-1061', approver: 'Henry Taylor' },
  'aa-hana-sf:ent-sf-knowledge': { kind: 'csv-import', file: 'salesforce-entitlements.csv' },
  'aa-hana-sf:ent-sf-forecast': { kind: 'csv-import', file: 'salesforce-entitlements.csv' },
};

/** `<identityId>:<roleId>` for seeded roles that an administrator did not assign. */
const ROLE_ORIGIN: Record<string, Origin> = {
  'o-emily:tr-workday-hr': { kind: 'birthright', policy: 'People Operations Baseline' },
  'o-daniel:br-sales-rep': { kind: 'birthright', policy: 'Legacy Sales Onboarding' },
  'o-hana:br-sales-rep': { kind: 'access-request', reference: 'AR-1038', approver: 'Henry Taylor' },
  'o-bob:tr-sf-admin': { kind: 'access-request', reference: 'AR-1029', approver: 'Henry Taylor' },
  'o-frank:tr-eng-baseline': { kind: 'csv-import', file: 'technical-role-members.csv' },
};

const direct = (at: string) =>
  method('direct', [
    { label: 'Assigned By', value: ADMIN, avatar: 'person' },
    { label: 'Assigned On', value: formatDate(at) },
  ]);

/** A role that brings something with it: an entitlement, or (a business role) a technical role. */
const fromRole = (kind: 'technical' | 'business', role: { name: string }, through?: string) =>
  method(`${kind}-role`, [
    // A business role that grants it only through one of its technical roles says which.
    { label: ASSIGNMENT_METHOD_LABEL[`${kind}-role`], value: role.name, avatar: 'entity', note: through ? `Through ${through}` : undefined },
  ]);

function fromOrigin(o: Origin, at: string): AssignmentMethod {
  const on = formatDate(at);
  if (o.kind === 'access-request')
    return method(o.kind, [
      { label: 'Request', value: o.reference },
      { label: 'Requested On', value: formatDate(o.requestedAt ?? new Date(Date.parse(at) - 2 * DAY).toISOString()) },
      { label: 'Approved By', value: o.approver, avatar: 'person' },
      { label: 'Approved On', value: on },
    ]);
  if (o.kind === 'birthright')
    return method(o.kind, [
      { label: 'Birthright Policy', value: o.policy, avatar: 'entity' },
      { label: 'Assigned On', value: on },
    ]);
  return method(o.kind, [
    { label: 'File', value: o.file },
    { label: 'Imported On', value: on },
  ]);
}

/**
 * Every method by which an account holds each of its entitlements, except through a parent
 * entitlement, which the table works out from what else is assigned. Read the records once, then
 * ask per entitlement.
 */
export function accountAssignmentMethods(account: {
  id: string;
  applicationId: string;
  identityId: string | null;
  identityName: string | null;
}): (entitlementId: string, entitlementName: string) => AssignmentMethod[] {
  const outOfBand = supportsOutOfBand(account.applicationId)
    ? listOobChanges(account.applicationId).filter((c) => c.type === 'entitlement-granted' && c.status === 'accepted' && c.accountId === account.id)
    : [];
  const requests = account.identityName
    ? listAllAccessRequests().filter((r) => r.status === 'approved' && r.requestedForName === account.identityName && r.decision)
    : [];

  return (entitlementId, entitlementName) => {
    const at = accountEntitlementAssignedAt(account.id, entitlementId);
    const recorded = hasRecordedAssignment(account.id, entitlementId);
    const roles = grantingRoles(account.identityId, entitlementId).map((r) =>
      fromRole(r.kind, r, r.through),
    );

    // Assigned again in IGA after the change was accepted: that assignment is how it is held now.
    const change = outOfBand.find((c) => c.entitlementName === entitlementName && c.resolution && (!recorded || at <= c.resolution.at));
    if (change?.resolution) {
      const { by, at: decidedAt } = change.resolution;
      return [
        method('out-of-band', [
          { label: 'Application', value: change.applicationName },
          { label: 'Detected On', value: formatDate(change.detectedAt) },
          by === AUTO_APPROVER ? { label: 'Accepted By', value: 'Automatic' } : { label: 'Accepted By', value: by, avatar: 'person' },
          { label: 'Accepted On', value: formatDate(decidedAt) },
        ]),
        ...roles,
      ];
    }
    if (recorded) return [direct(at), ...roles];

    const request = requests.find((r) =>
      requestItems(r).some((i) => i.entitlementId === entitlementId && i.applicationId === account.applicationId && i.outcome !== 'rejected'),
    );
    if (request?.decision)
      return [
        fromOrigin({ kind: 'access-request', reference: request.reference, approver: request.decision.decidedBy, requestedAt: request.submittedAt }, request.decision.decidedAt),
        ...roles,
      ];

    const origin = ENTITLEMENT_ORIGIN[`${account.id}:${entitlementId}`];
    if (origin) return [fromOrigin(origin, at), ...roles];
    return roles.length ? roles : [direct(at)];
  };
}

/** A stable assignment date and time per person and role (the prototype records none for these). */
export function roleAssignedAt(identityId: string, roleId: string): string {
  let h = 0;
  for (const ch of identityId + roleId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  // A working-hours time on that day, in 5-minute steps (8:00 AM to 5:55 PM).
  const minutes = 8 * 60 + ((h >>> 8) % 120) * 5;
  return new Date(Date.UTC(2026, 0, 1) + (h % 220) * 86400000 + minutes * 60000).toISOString();
}

/** Every method by which a user identity holds each role of one kind. */
export function roleAssignmentMethods(identityId: string, kind: 'technical' | 'business'): (roleId: string) => AssignmentMethod[] {
  const assigned = new Set(assignedRoleIds(identityId, kind));
  const held = new Set(kind === 'technical' ? (getUserIdentityDetail(identityId)?.businessRoles ?? []).map((r) => r.id) : []);
  const bundles = seedBusinessRoles.filter((r) => held.has(r.id));
  return (roleId) => {
    const at = roleAssignedAt(identityId, roleId);
    const through = bundles
      .filter((b) => b.technicalRoleIds.includes(roleId))
      .map((b) => fromRole('business', b));
    if (assigned.has(roleId)) return [direct(at), ...through];
    const origin = ROLE_ORIGIN[`${identityId}:${roleId}`];
    if (origin) return [fromOrigin(origin, at), ...through];
    return through.length ? through : [direct(at)];
  };
}
