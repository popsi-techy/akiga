/**
 * Links between entitlements of one application: nested (child) entitlements.
 *
 * A link runs from a parent to a child and says one of three things:
 * - **Gives access to**: holding the parent grants the child. The child is effective access
 *   for every account holding the parent, without being assigned.
 * - **Requires**: the parent can only be held while the child is. Assigning the parent without
 *   the child, or revoking the child while the parent stays, is flagged.
 * - **Must be held together**: the two are assigned and revoked as a pair.
 *
 * Only "gives access to" grants anything; the other two are checks. Links never cross
 * applications, never point at themselves and never duplicate.
 *
 * A loop of "gives access to" is allowed, because connectors import them from real systems (a
 * group nested back into its own member), but it is never hidden: everything in a loop grants
 * everything else in it, so its members are peers, not parent and child. The hierarchy draws them
 * side by side as one group, and an account holding any of them gets a finding.
 *
 * The whole feature is switched by General Settings > Nested Entitlements; off hides the links
 * and stops the checks, and links already saved are kept.
 */
import { getAppAccountDetail, listEntitlementRows, type EntitlementRow } from '@/data/directory';

export type LinkKind = 'gives' | 'requires' | 'together';

export interface EntitlementLink {
  id: string;
  parentId: string;
  childId: string;
  kind: LinkKind;
  createdAt: string;
}

export const LINK_LABEL: Record<LinkKind, string> = {
  gives: 'Gives Access To',
  requires: 'Requires',
  together: 'Must Be Held Together',
};

/** The verb drawn on a graph edge, read parent → child. */
export const LINK_VERB: Record<LinkKind, string> = {
  gives: 'gives access',
  requires: 'requires',
  together: 'held together',
};

export const LINK_HELP: Record<LinkKind, string> = {
  gives: 'Holding the parent grants the child. The child shows as effective access, not assigned.',
  requires: 'The parent can only be held while the child is. Assigning it without the child is flagged.',
  together: 'The two are assigned and revoked as a pair. Holding one without the other is flagged.',
};

// v2 adds the seeded Salesforce permission-set hierarchy, v3 Zoho CRM, v4 the CPQ Admin loop, v5 the Okta admin roles. A new
// key each time, so a browser that saved links under an older one starts from the full seed.
const KEY = 'iga.entitlement-links.v5';

const SEED: EntitlementLink[] = [
  { id: 'lnk-aws-1', parentId: 'ent-aws-admin', childId: 'ent-aws-power', kind: 'gives', createdAt: '2026-09-02T10:00:00.000Z' },
  { id: 'lnk-aws-2', parentId: 'ent-aws-power', childId: 'ent-aws-ro', kind: 'gives', createdAt: '2026-09-02T10:05:00.000Z' },
  { id: 'lnk-gh-1', parentId: 'ent-gh-org-admin', childId: 'ent-gh-maintain', kind: 'gives', createdAt: '2026-09-04T09:00:00.000Z' },
  { id: 'lnk-gh-2', parentId: 'ent-gh-maintain', childId: 'ent-gh-write', kind: 'gives', createdAt: '2026-09-04T09:02:00.000Z' },
  { id: 'lnk-sf-1', parentId: 'ent-sf-admin', childId: 'ent-sf-sales', kind: 'gives', createdAt: '2026-09-08T14:00:00.000Z' },
  { id: 'lnk-sf-2', parentId: 'ent-sf-admin', childId: 'ent-sf-service', kind: 'gives', createdAt: '2026-09-08T14:01:00.000Z' },
  { id: 'lnk-okta-1', parentId: 'ent-okta-admin', childId: 'ent-okta-ro', kind: 'gives', createdAt: '2026-09-10T08:30:00.000Z' },
  { id: 'lnk-okta-2', parentId: 'ent-okta-admin', childId: 'ent-okta-app-admin', kind: 'gives', createdAt: '2026-09-10T08:31:00.000Z' },
  { id: 'lnk-okta-3', parentId: 'ent-okta-admin', childId: 'ent-okta-report-admin', kind: 'gives', createdAt: '2026-09-10T08:32:00.000Z' },
  { id: 'lnk-okta-4', parentId: 'ent-okta-org-admin', childId: 'ent-okta-group-admin', kind: 'gives', createdAt: '2026-09-10T08:33:00.000Z' },
  { id: 'lnk-okta-5', parentId: 'ent-okta-group-admin', childId: 'ent-okta-helpdesk', kind: 'gives', createdAt: '2026-09-10T08:34:00.000Z' },
  { id: 'lnk-okta-6', parentId: 'ent-okta-org-admin', childId: 'ent-okta-user', kind: 'gives', createdAt: '2026-09-10T08:35:00.000Z' },
  { id: 'lnk-sap-1', parentId: 'ent-sap-pay', childId: 'ent-sap-vendor', kind: 'requires', createdAt: '2026-09-12T11:00:00.000Z' },
  { id: 'lnk-sap-2', parentId: 'ent-sap-journal', childId: 'ent-sap-report', kind: 'together', createdAt: '2026-09-12T11:05:00.000Z' },
  // Salesforce permission sets: the deep, tangled hierarchy. Five levels from System Administrator
  // down to Chatter Free User; diamonds (Report Viewer and Chatter Free User are each reached by
  // two paths); a child with two parents (Data Cloud for Marketing Admin); and checks on top.
  { id: 'lnk-sfx-1', parentId: 'ent-sf-admin', childId: 'ent-sf-modify-all', kind: 'gives', createdAt: '2026-10-01T09:00:00.000Z' },
  { id: 'lnk-sfx-2', parentId: 'ent-sf-modify-all', childId: 'ent-sf-view-all', kind: 'gives', createdAt: '2026-10-02T09:00:00.000Z' },
  { id: 'lnk-sfx-3', parentId: 'ent-sf-view-all', childId: 'ent-sf-report-viewer', kind: 'gives', createdAt: '2026-10-03T09:00:00.000Z' },
  { id: 'lnk-sfx-4', parentId: 'ent-sf-admin', childId: 'ent-sf-dc-admin', kind: 'gives', createdAt: '2026-10-04T09:00:00.000Z' },
  { id: 'lnk-sfx-5', parentId: 'ent-sf-admin', childId: 'ent-sf-cpq-admin', kind: 'gives', createdAt: '2026-10-05T09:00:00.000Z' },
  { id: 'lnk-sfx-6', parentId: 'ent-sf-dc-admin', childId: 'ent-sf-dc-architect', kind: 'gives', createdAt: '2026-10-06T09:00:00.000Z' },
  { id: 'lnk-sfx-7', parentId: 'ent-sf-dc-architect', childId: 'ent-sf-dc-specialist', kind: 'gives', createdAt: '2026-10-07T09:00:00.000Z' },
  { id: 'lnk-sfx-8', parentId: 'ent-sf-dc-specialist', childId: 'ent-sf-dc-user', kind: 'gives', createdAt: '2026-10-08T09:00:00.000Z' },
  { id: 'lnk-sfx-9', parentId: 'ent-sf-dc-user', childId: 'ent-sf-chatter', kind: 'gives', createdAt: '2026-10-09T09:00:00.000Z' },
  { id: 'lnk-sfx-10', parentId: 'ent-sf-dc-admin', childId: 'ent-sf-dcm-admin', kind: 'gives', createdAt: '2026-10-10T09:00:00.000Z' },
  { id: 'lnk-sfx-11', parentId: 'ent-sf-mc-admin', childId: 'ent-sf-dcm-admin', kind: 'gives', createdAt: '2026-10-11T09:00:00.000Z' },
  { id: 'lnk-sfx-12', parentId: 'ent-sf-dcm-admin', childId: 'ent-sf-dcm-manager', kind: 'gives', createdAt: '2026-10-12T09:00:00.000Z' },
  { id: 'lnk-sfx-13', parentId: 'ent-sf-dcm-manager', childId: 'ent-sf-dcm-specialist', kind: 'gives', createdAt: '2026-10-13T09:00:00.000Z' },
  { id: 'lnk-sfx-14', parentId: 'ent-sf-dcm-specialist', childId: 'ent-sf-dcm-data-aware', kind: 'gives', createdAt: '2026-10-14T09:00:00.000Z' },
  { id: 'lnk-sfx-15', parentId: 'ent-sf-dcm-data-aware', childId: 'ent-sf-dc-user', kind: 'gives', createdAt: '2026-10-15T09:00:00.000Z' },
  { id: 'lnk-sfx-16', parentId: 'ent-sf-dcm-manager', childId: 'ent-sf-report-builder', kind: 'gives', createdAt: '2026-10-16T09:00:00.000Z' },
  { id: 'lnk-sfx-17', parentId: 'ent-sf-report-builder', childId: 'ent-sf-report-viewer', kind: 'gives', createdAt: '2026-10-17T09:00:00.000Z' },
  { id: 'lnk-sfx-18', parentId: 'ent-sf-mc-admin', childId: 'ent-sf-mc-user', kind: 'gives', createdAt: '2026-10-18T09:00:00.000Z' },
  { id: 'lnk-sfx-19', parentId: 'ent-sf-mc-user', childId: 'ent-sf-chatter', kind: 'gives', createdAt: '2026-10-19T09:00:00.000Z' },
  { id: 'lnk-sfx-20', parentId: 'ent-sf-cpq-admin', childId: 'ent-sf-cpq-user', kind: 'gives', createdAt: '2026-10-20T09:00:00.000Z' },
  { id: 'lnk-sfx-21', parentId: 'ent-sf-sales', childId: 'ent-sf-cpq-user', kind: 'gives', createdAt: '2026-10-21T09:00:00.000Z' },
  { id: 'lnk-sfx-22', parentId: 'ent-sf-sales', childId: 'ent-sf-report-viewer', kind: 'gives', createdAt: '2026-10-22T09:00:00.000Z' },
  { id: 'lnk-sfx-23', parentId: 'ent-sf-service', childId: 'ent-sf-chatter', kind: 'gives', createdAt: '2026-10-23T09:00:00.000Z' },
  { id: 'lnk-sfx-24', parentId: 'ent-sf-admin', childId: 'ent-sf-mfa', kind: 'requires', createdAt: '2026-10-24T09:00:00.000Z' },
  { id: 'lnk-sfx-25', parentId: 'ent-sf-dc-admin', childId: 'ent-sf-mfa', kind: 'requires', createdAt: '2026-10-25T09:00:00.000Z' },
  { id: 'lnk-sfx-26', parentId: 'ent-sf-mc-admin', childId: 'ent-sf-mfa', kind: 'requires', createdAt: '2026-10-26T09:00:00.000Z' },
  { id: 'lnk-sfx-27', parentId: 'ent-sf-modify-all', childId: 'ent-sf-api', kind: 'requires', createdAt: '2026-10-27T09:00:00.000Z' },
  { id: 'lnk-sfx-28', parentId: 'ent-sf-mc-user', childId: 'ent-sf-dc-user', kind: 'together', createdAt: '2026-10-28T09:00:00.000Z' },
  // Zoho CRM. Profiles bundle permissions: Administrator holds every risky one, the Sales Manager
  // profile the pipeline ones. Roles form the data-sharing hierarchy, where a role sees the records
  // of every role under it: CEO, then VP Sales, then Regional Sales Manager, then Sales
  // Representative, with Support Lead as a second branch. A manager role is only held with the
  // manager profile.
  // A loop, as a connector would import it: CPQ Admin was set to include System Administrator, which
  // already includes CPQ Admin. The two now grant each other, so they are peers.
  { id: 'lnk-sfx-loop', parentId: 'ent-sf-cpq-admin', childId: 'ent-sf-admin', kind: 'gives', createdAt: '2026-11-20T10:00:00.000Z' },
  { id: 'lnk-zc-1', parentId: 'ent-zc-admin', childId: 'ent-zc-manage-users', kind: 'gives', createdAt: '2026-11-03T09:00:00.000Z' },
  { id: 'lnk-zc-2', parentId: 'ent-zc-admin', childId: 'ent-zc-mass-delete', kind: 'gives', createdAt: '2026-11-03T09:01:00.000Z' },
  { id: 'lnk-zc-3', parentId: 'ent-zc-admin', childId: 'ent-zc-export', kind: 'gives', createdAt: '2026-11-03T09:02:00.000Z' },
  { id: 'lnk-zc-4', parentId: 'ent-zc-admin', childId: 'ent-zc-import', kind: 'gives', createdAt: '2026-11-03T09:03:00.000Z' },
  { id: 'lnk-zc-5', parentId: 'ent-zc-admin', childId: 'ent-zc-forecasts', kind: 'gives', createdAt: '2026-11-03T09:04:00.000Z' },
  { id: 'lnk-zc-6', parentId: 'ent-zc-sales-manager', childId: 'ent-zc-export', kind: 'gives', createdAt: '2026-11-03T09:05:00.000Z' },
  { id: 'lnk-zc-7', parentId: 'ent-zc-sales-manager', childId: 'ent-zc-import', kind: 'gives', createdAt: '2026-11-03T09:06:00.000Z' },
  { id: 'lnk-zc-8', parentId: 'ent-zc-sales-manager', childId: 'ent-zc-forecasts', kind: 'gives', createdAt: '2026-11-03T09:07:00.000Z' },
  { id: 'lnk-zc-9', parentId: 'ent-zc-role-ceo', childId: 'ent-zc-role-vp-sales', kind: 'gives', createdAt: '2026-11-04T09:00:00.000Z' },
  { id: 'lnk-zc-10', parentId: 'ent-zc-role-vp-sales', childId: 'ent-zc-role-rsm', kind: 'gives', createdAt: '2026-11-04T09:01:00.000Z' },
  { id: 'lnk-zc-11', parentId: 'ent-zc-role-rsm', childId: 'ent-zc-role-rep', kind: 'gives', createdAt: '2026-11-04T09:02:00.000Z' },
  { id: 'lnk-zc-12', parentId: 'ent-zc-role-ceo', childId: 'ent-zc-role-support', kind: 'gives', createdAt: '2026-11-04T09:03:00.000Z' },
  { id: 'lnk-zc-13', parentId: 'ent-zc-role-rsm', childId: 'ent-zc-sales-manager', kind: 'requires', createdAt: '2026-11-04T09:04:00.000Z' },
];

function read(): EntitlementLink[] {
  if (typeof window === 'undefined') return SEED;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as EntitlementLink[]) : SEED;
  } catch {
    return SEED;
  }
}

function write(links: EntitlementLink[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(links));
  } catch {
    /* storage blocked: the change lasts until the page is left */
  }
}

export const listLinks = (): EntitlementLink[] => read();

const entById = () => new Map(listEntitlementRows().map((e) => [e.id, e]));

export interface LinkedEntitlement {
  link: EntitlementLink;
  entitlement: EntitlementRow;
}

/** The direct parents (links into it) and children (links out of it) of one entitlement. */
export function linksOf(id: string): { parents: LinkedEntitlement[]; children: LinkedEntitlement[] } {
  const ents = entById();
  const links = read();
  const pick = (l: EntitlementLink, other: string) => {
    const entitlement = ents.get(other);
    return entitlement ? [{ link: l, entitlement }] : [];
  };
  return {
    parents: links.filter((l) => l.childId === id).flatMap((l) => pick(l, l.parentId)),
    children: links.filter((l) => l.parentId === id).flatMap((l) => pick(l, l.childId)),
  };
}

/** Whether `to` is reachable from `from` along "gives access to" links. */
function reaches(links: EntitlementLink[], from: string, to: string): boolean {
  const seen = new Set<string>();
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift() as string;
    if (cur === to) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    for (const l of links) if (l.kind === 'gives' && l.parentId === cur) queue.push(l.childId);
  }
  return false;
}

/** Why a link cannot be made, or null when it can. */
export function linkProblem(parentId: string, childId: string, kind: LinkKind): string | null {
  if (parentId === childId) return 'An entitlement cannot be linked to itself.';
  const ents = entById();
  const p = ents.get(parentId);
  const c = ents.get(childId);
  if (!p || !c) return 'Select an entitlement.';
  if (p.applicationId !== c.applicationId) return 'Links are only between entitlements of the same application.';
  const links = read();
  if (links.some((l) => l.parentId === parentId && l.childId === childId)) return `${p.name} and ${c.name} are already linked.`;
  // The reverse of an existing link is only a loop of grants; anything else would be two
  // contradicting links between one pair.
  const reverse = links.find((l) => l.parentId === childId && l.childId === parentId);
  if (reverse && !(reverse.kind === 'gives' && kind === 'gives')) return `${p.name} and ${c.name} are already linked.`;
  return null;
}

/** What a link that can be made will also do: close a loop of grants. Null when it does not. */
export function linkWarning(parentId: string, childId: string, kind: LinkKind): string | null {
  if (kind !== 'gives' || !reaches(read(), childId, parentId)) return null;
  const ents = entById();
  const p = ents.get(parentId)?.name ?? parentId;
  const c = ents.get(childId)?.name ?? childId;
  return `${c} already gives access to ${p}, so this makes a loop: the two will grant each other and show as peers. Accounts that hold either get a finding.`;
}

/**
 * The entitlements in a loop of grants with this one, itself included, or just itself when it is in
 * no loop. Every member reaches every other along "gives access to" links.
 */
export function loopGroupOf(id: string, links: EntitlementLink[] = read()): string[] {
  const members = new Set<string>([id]);
  for (const l of links) {
    for (const other of [l.parentId, l.childId]) {
      if (!members.has(other) && reaches(links, id, other) && reaches(links, other, id)) members.add(other);
    }
  }
  return [...members];
}

export function addLink(parentId: string, childId: string, kind: LinkKind): EntitlementLink {
  const link: EntitlementLink = {
    id: `lnk-${Date.now().toString(36)}`,
    parentId,
    childId,
    kind,
    createdAt: new Date().toISOString(),
  };
  write([...read(), link]);
  return link;
}

export function removeLink(id: string) {
  write(read().filter((l) => l.id !== id));
}

/** Every entitlement linked to this one, in either direction, at any depth: the hierarchy's size. */
export function hierarchySize(id: string): number {
  const links = read();
  const seen = new Set<string>([id]);
  const queue = [id];
  while (queue.length) {
    const cur = queue.shift() as string;
    for (const l of links) {
      const other = l.parentId === cur ? l.childId : l.childId === cur ? l.parentId : null;
      if (other && !seen.has(other)) {
        seen.add(other);
        queue.push(other);
      }
    }
  }
  return seen.size - 1;
}

// ---- Effective access ------------------------------------------------------------

export interface EffectiveEntry {
  entitlement: EntitlementRow;
  how: 'direct' | 'link';
  /** For access through links: the chain from the directly held entitlement, ending with this one. */
  path: EntitlementRow[];
}

/**
 * Everything an account holds: its directly assigned entitlements, then every entitlement they
 * give access to through links, at any depth, each with the shortest chain that grants it.
 * A directly held entitlement is listed as direct even when a link would also grant it.
 */
export function effectiveAccess(accountId: string): EffectiveEntry[] {
  const detail = getAppAccountDetail(accountId);
  if (!detail) return [];
  const ents = entById();
  const links = read().filter((l) => l.kind === 'gives');
  const direct = detail.entitlements;
  const out: EffectiveEntry[] = direct.map((e) => ({ entitlement: e, how: 'direct', path: [e] }));
  const seen = new Set(direct.map((e) => e.id));
  const queue: EntitlementRow[][] = direct.map((e) => [e]);
  while (queue.length) {
    const path = queue.shift() as EntitlementRow[];
    const tail = path[path.length - 1];
    for (const l of links) {
      if (l.parentId !== tail.id || seen.has(l.childId)) continue;
      const child = ents.get(l.childId);
      if (!child) continue;
      seen.add(child.id);
      const next = [...path, child];
      out.push({ entitlement: child, how: 'link', path: next });
      queue.push(next);
    }
  }
  return out;
}

// ---- Checks ------------------------------------------------------------------------

/**
 * What the links say about an account's assigned entitlements: a held entitlement that requires
 * one it does not hold, or one of a must-be-held-together pair held alone. Read by the account's
 * Effective Access tab, so the problem shows where the access is.
 */
export function linkFindings(accountId: string): string[] {
  const detail = getAppAccountDetail(accountId);
  if (!detail) return [];
  const held = new Set(effectiveAccess(accountId).map((e) => e.entitlement.id));
  const ents = entById();
  const name = (id: string) => ents.get(id)?.name ?? id;
  const out: string[] = [];
  const links = read();
  // A loop grants every member to whoever holds one, so it is named once per loop.
  const named = new Set<string>();
  for (const id of held) {
    if (named.has(id)) continue;
    const group = loopGroupOf(id, links);
    group.forEach((m) => named.add(m));
    if (group.length > 1)
      out.push(`${group.map(name).join(' and ')} grant each other in a loop, so holding any of them gives all of them.`);
  }
  for (const l of links) {
    if (l.kind === 'requires' && held.has(l.parentId) && !held.has(l.childId))
      out.push(`${name(l.parentId)} requires ${name(l.childId)}, which this account does not hold.`);
    if (l.kind === 'together' && held.has(l.parentId) !== held.has(l.childId)) {
      const [has, missing] = held.has(l.parentId) ? [l.parentId, l.childId] : [l.childId, l.parentId];
      out.push(`${name(has)} must be held together with ${name(missing)}, which this account does not hold.`);
    }
  }
  return out;
}
