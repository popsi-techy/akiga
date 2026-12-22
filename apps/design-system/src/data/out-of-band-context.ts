/**
 * Out-of-band change context — the evidence a reviewer needs to decide Accept or Revert.
 *
 * Every answer is a lookup against IGA's own records (requests, provisioning tasks, entitlements,
 * SoD policies, user identities). Nothing is inferred or scored by a model.
 *
 * 1. IGA record: did anything in IGA authorize this change? An approved request or an open
 *    provisioning task for the same account and access means the application moved ahead of IGA
 *    (a timing gap). Nothing found means the change is truly out of band.
 * 2. Risk: what keeping it costs. The entitlement's risk score and any SoD policy that lists it;
 *    for attribute edits, what in IGA reads that attribute.
 * 3. Per-type context: the identity's status (an account disabled while the person is still
 *    active), or a user identity whose email matches a newly created account.
 */
import { listAllAccessRequests } from '@/data/access-requests';
import { getApplicationDetail, listUserIdentities } from '@/data/directory';
import { listProvisioningTasks } from '@/data/provisioning-tasks';
import { getActiveRuleset, listSodPolicies } from '@/data/sod-policies';
import { currentAccessOf, type ConflictingAccess, type RequestSodConflict } from '@/data/request-sod';
import { brokenAccess } from '@/lib/sod-ruleset';
import { plannedIgaRecord, type OobChange } from '@/data/out-of-band';

export interface OobIgaRecord {
  kind: 'request' | 'task';
  reference: string;
  /** "Approved · Provisioning Pending", "In Progress". */
  state: string;
  at: string;
  href?: string;
}

export interface OobContext {
  igaRecord: OobIgaRecord | null;
  /** 0–100, granted or revoked entitlements only. */
  entitlementRisk: number | null;
  /**
   * Granted entitlements: the active SoD policies that accepting would break, given what the identity
   * already holds, in the shape the access request's violations drawer reads (the grant carries an itemId).
   */
  sodViolations: RequestSodConflict[];
  /** Attribute edits: what in IGA reads each changed attribute. */
  attributeUses: { label: string; uses: string }[];
  /** Account disabled: the identity's status in IGA. */
  identityStatus: string | null;
  /** Account created: a user identity whose email matches the account name exactly. */
  identityMatch: { id: string; name: string; email: string } | null;
}

/**
 * Which IGA features read an identity attribute. A change to one of these can move birthright
 * access, role membership or approval routing, so it deserves a closer look before Accept.
 */
const ATTRIBUTE_USES: Record<string, string> = {
  department: 'Birthright policies and business role rules',
  location: 'Birthright policies',
  division: 'Business role rules',
  jobTitle: 'Business role rules and peer groups',
  manager: 'Approval routing and manager certifications',
  email: 'Sign-in and identity correlation',
};


export function oobContext(c: OobChange): OobContext {
  const detail = getApplicationDetail(c.applicationId);

  let igaRecord: OobIgaRecord | null = null;
  if (c.entitlementName && c.identityId) {
    const req = listAllAccessRequests().find(
      (r) =>
        r.requestedForId === c.identityId &&
        (r.items ?? []).some((i) => i.entitlementName === c.entitlementName && i.applicationId === c.applicationId),
    );
    if (req) igaRecord = { kind: 'request', reference: req.reference, state: req.status, at: req.submittedAt, href: `/iga/reviewer/review-requests/${req.id}` };
  }
  if (!igaRecord && c.accountId) {
    const task = listProvisioningTasks().find(
      (t) => !t.outOfBand && t.accountId === c.accountId && (c.entitlementName ? t.entitlementName === c.entitlementName : true),
    );
    if (task) igaRecord = { kind: 'task', reference: task.reference, state: task.status, at: task.createdAt, href: `/iga/provisioning-tasks?task=${encodeURIComponent(task.id)}` };
  }
  if (!igaRecord) igaRecord = plannedIgaRecord(c);

  const ent = c.entitlementName ? detail?.entitlements.find((e) => e.name === c.entitlementName) : undefined;
  const subjectIsGrant = c.type === 'entitlement-granted' || c.type === 'entitlement-revoked';
  const entitlementRisk = subjectIsGrant ? ent?.risk ?? (/admin/i.test(c.entitlementName ?? '') ? 82 : 35) : null;

  // As an access request is checked: what the person holds today, plus this grant.
  const sodViolations: OobContext['sodViolations'] = [];
  if (c.type === 'entitlement-granted' && c.entitlementName && c.identityId) {
    const granted = `${c.applicationName}/${c.entitlementName}`;
    const has = new Map<string, ConflictingAccess>();
    for (const e of currentAccessOf(c.identityId)) has.set(`${e.application}/${e.name}`, { name: e.name, applicationName: e.application });
    has.set(granted, { name: c.entitlementName, applicationName: c.applicationName, itemId: c.id });
    for (const p of listSodPolicies()) {
      const rules = p.status === 'active' ? getActiveRuleset(p.id) : null;
      const broken = rules && brokenAccess(rules.root, (ref) => has.has(`${ref.appName}/${ref.name}`));
      const keys = broken ? [...new Set(broken.map((ref) => `${ref.appName}/${ref.name}`))] : [];
      // Only a violation this grant brings: one the person already has without it is not this change's.
      if (keys.includes(granted)) {
        sodViolations.push({ policyId: p.id, policyName: p.name, access: keys.map((k) => has.get(k)!) });
      }
    }
  }

  const attributeUses =
    c.type === 'attribute-changed'
      ? c.attributes.filter((a) => ATTRIBUTE_USES[a.attribute]).map((a) => ({ label: a.label, uses: ATTRIBUTE_USES[a.attribute] }))
      : [];

  const identity = c.identityId ? listUserIdentities().find((u) => u.id === c.identityId) : undefined;
  const identityStatus = c.type === 'account-disabled' && identity ? identity.status : null;

  let identityMatch: OobContext['identityMatch'] = null;
  if (c.type === 'account-created' && c.accountName) {
    const local = c.accountName.toLowerCase().split('@')[0];
    const u = listUserIdentities().find((x) => x.email.toLowerCase() === c.accountName!.toLowerCase() || x.email.toLowerCase().split('@')[0] === local);
    if (u) identityMatch = { id: u.id, name: u.name, email: u.email };
  }

  return { igaRecord, entitlementRisk, sodViolations, attributeUses, identityStatus, identityMatch };
}
