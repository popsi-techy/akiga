/**
 * Peer groups — people who share attributes (department, location, job title, employee type),
 * and how common each piece of access is among them.
 *
 * The question it answers for a reviewer: "is this access normal for someone like this person?"
 * An entitlement most of the peers hold is routine; one almost nobody holds deserves a look.
 * Each item a member holds is classified by its peer share — the percentage of the group's
 * members who hold it:
 *
 *   75–100%  Common           green
 *   50–75%   Uncommon         yellow
 *   25–50%   Rare             orange
 *    0–25%   Extreme Outlier  red
 *
 * Members are derived from attributes (never assigned by hand), so a group follows its
 * criteria as people join, move and leave. Groups are seeded; "Sync" recomputes them.
 */
import { getAppAccountDetail, getUserIdentityDetail, listWorkforceIdentities, type UserIdentityRow } from './directory';
import { identityProfile } from './identity-profile';

export type PeerClass = 'common' | 'uncommon' | 'rare' | 'extreme';

export const PEER_CLASS: Record<PeerClass, { value: string; label: string; intent: 'success' | 'warning' | 'caution' | 'danger' }> = {
  common: { value: 'COMMON', label: 'Common', intent: 'success' },
  uncommon: { value: 'UNCOMMON', label: 'Uncommon', intent: 'warning' },
  rare: { value: 'RARE', label: 'Rare', intent: 'caution' },
  extreme: { value: 'EXTREME_OUTLIER', label: 'Extreme Outlier', intent: 'danger' },
};
/** Most worrying first — the order every list sorts by. */
export const PEER_CLASS_ORDER: PeerClass[] = ['extreme', 'rare', 'uncommon', 'common'];

export function peerClassOf(share: number): PeerClass {
  if (share >= 75) return 'common';
  if (share >= 50) return 'uncommon';
  if (share >= 25) return 'rare';
  return 'extreme';
}

/**
 * Fewest members a group needs before its percentages mean much: with four people, one holder
 * is already 25%. Below this a group is "low confidence" — still shown, but flagged, and kept
 * out of the headline outlier count and the risk score.
 */
export const PEER_MIN_COHORT = 5;
export const isSmallCohort = (members: number) => members < PEER_MIN_COHORT;

export type PeerAttribute = 'department' | 'location' | 'jobTitle' | 'employeeType';
export const PEER_ATTRIBUTE_LABEL: Record<PeerAttribute, string> = {
  department: 'Department',
  location: 'Location',
  jobTitle: 'Job Title',
  employeeType: 'Employee Type',
};

export interface PeerCriterion {
  attribute: PeerAttribute;
  value: string;
}

export interface PeerGroup {
  id: string;
  name: string;
  /** Every criterion must match (AND). */
  criteria: PeerCriterion[];
  /** Which group a reviewer sees first when a person belongs to several. */
  priority: 'high' | 'medium' | 'low';
  active: boolean;
  lastComputedAt: string;
}

const COMPUTED_AT = '2026-10-28T03:30:00.000Z';

const SEED: PeerGroup[] = [
  { id: 'pg-engineering-blr', name: 'Engineering · Bangalore', criteria: [{ attribute: 'department', value: 'Engineering' }, { attribute: 'location', value: 'Bangalore' }], priority: 'high', active: true, lastComputedAt: COMPUTED_AT },
  { id: 'pg-engineering', name: 'Engineering', criteria: [{ attribute: 'department', value: 'Engineering' }], priority: 'high', active: true, lastComputedAt: COMPUTED_AT },
  { id: 'pg-finance', name: 'Finance', criteria: [{ attribute: 'department', value: 'Finance' }], priority: 'high', active: true, lastComputedAt: COMPUTED_AT },
  { id: 'pg-it', name: 'IT', criteria: [{ attribute: 'department', value: 'IT' }], priority: 'medium', active: true, lastComputedAt: COMPUTED_AT },
  { id: 'pg-new-york', name: 'New York Office', criteria: [{ attribute: 'location', value: 'New York' }], priority: 'medium', active: true, lastComputedAt: COMPUTED_AT },
  { id: 'pg-bangalore', name: 'Bangalore Office', criteria: [{ attribute: 'location', value: 'Bangalore' }], priority: 'medium', active: true, lastComputedAt: COMPUTED_AT },
  { id: 'pg-full-time', name: 'Full-time Employees', criteria: [{ attribute: 'employeeType', value: 'Full-time' }], priority: 'low', active: true, lastComputedAt: COMPUTED_AT },
];

let groups: PeerGroup[] = SEED.map((g) => ({ ...g, criteria: g.criteria.map((c) => ({ ...c })) }));

function attributeOf(person: UserIdentityRow, attribute: PeerAttribute): string | undefined {
  if (attribute === 'department') return person.department || undefined;
  if (attribute === 'jobTitle') return person.jobTitle || undefined;
  const p = identityProfile(person.id);
  return attribute === 'location' ? p?.location : p?.employeeType;
}

/** Case-insensitive, so "pune" and "Pune" are one place — the split a free-text field causes. */
const same = (a: string | undefined, b: string) => (a ?? '').trim().toLowerCase() === b.trim().toLowerCase();

export function listPeerGroups(): PeerGroup[] {
  return groups;
}

export function getPeerGroup(id: string): PeerGroup | null {
  return groups.find((g) => g.id === id) ?? null;
}

export function peerGroupMembers(group: PeerGroup): UserIdentityRow[] {
  return listWorkforceIdentities().filter((p) => p.status === 'active' && group.criteria.every((c) => same(attributeOf(p, c.attribute), c.value)));
}

/** The groups a person belongs to, by priority. */
export function peerGroupsOf(identityId: string): PeerGroup[] {
  const person = listWorkforceIdentities().find((p) => p.id === identityId);
  if (!person) return [];
  const rank = { high: 0, medium: 1, low: 2 };
  return groups
    .filter((g) => g.active && g.criteria.every((c) => same(attributeOf(person, c.attribute), c.value)))
    .sort((a, b) => rank[a.priority] - rank[b.priority]);
}

/** Recompute every group now — the demo's Sync. */
export function syncPeerGroups(): PeerGroup[] {
  const now = new Date().toISOString();
  groups = groups.map((g) => ({ ...g, lastComputedAt: now }));
  return groups;
}

// ---- access items ----------------------------------------------------------------------------

export type AccessItemType = 'Application' | 'Entitlement' | 'Technical Role' | 'Business Role';

export interface AccessItem {
  key: string;
  name: string;
  type: AccessItemType;
  /** Where it lives, for an entitlement: its application. */
  context?: string;
  /** Entitlement and role risk, 0–100. Applications carry none. */
  risk?: number;
}

/**
 * Everything a person holds: applications and entitlements through accounts, plus roles. Read
 * fresh each time, so linking or unlinking an account shows up at once.
 */
export function accessOf(identityId: string): AccessItem[] {
  const detail = getUserIdentityDetail(identityId);
  if (!detail) return [];
  const items = new Map<string, AccessItem>();
  for (const account of detail.accounts) {
    items.set(`app:${account.applicationId}`, { key: `app:${account.applicationId}`, name: account.applicationName, type: 'Application' });
    for (const e of getAppAccountDetail(account.id)?.entitlements ?? []) {
      items.set(`ent:${e.id}`, { key: `ent:${e.id}`, name: e.name, type: 'Entitlement', context: e.applicationName, risk: e.risk });
    }
  }
  for (const r of detail.technicalRoles) items.set(`tr:${r.id}`, { key: `tr:${r.id}`, name: r.name, type: 'Technical Role', risk: r.risk });
  for (const r of detail.businessRoles) items.set(`br:${r.id}`, { key: `br:${r.id}`, name: r.name, type: 'Business Role', risk: r.risk });
  return [...items.values()];
}

export interface PeerStat extends AccessItem {
  holders: number;
  members: number;
  /** Percentage of members who hold it, 0–100. */
  share: number;
  peerClass: PeerClass;
}

const byWorry = (a: PeerStat, b: PeerStat) =>
  PEER_CLASS_ORDER.indexOf(a.peerClass) - PEER_CLASS_ORDER.indexOf(b.peerClass) || a.share - b.share || (b.risk ?? 0) - (a.risk ?? 0);

/** Every item any member holds, with how many members hold it — the group's own view. */
export function peerGroupStats(group: PeerGroup): PeerStat[] {
  const members = peerGroupMembers(group);
  const counts = new Map<string, { item: AccessItem; holders: number }>();
  for (const m of members) {
    for (const item of accessOf(m.id)) {
      const hit = counts.get(item.key) ?? { item, holders: 0 };
      hit.holders += 1;
      counts.set(item.key, hit);
    }
  }
  return [...counts.values()]
    .map(({ item, holders }) => {
      const share = members.length ? Math.round((holders / members.length) * 1000) / 10 : 0;
      return { ...item, holders, members: members.length, share, peerClass: peerClassOf(share) };
    })
    .sort(byWorry);
}

/** What one person holds, measured against one of their groups — the reviewer's view. */
export function identityPeerStats(identityId: string, group: PeerGroup): PeerStat[] {
  const stats = new Map(peerGroupStats(group).map((s) => [s.key, s]));
  return accessOf(identityId)
    .map((item) => stats.get(item.key))
    .filter((s): s is PeerStat => Boolean(s))
    .sort(byWorry);
}

/**
 * What the class means for a reviewer, in one short line. The counts sit in Peer Share beside
 * it, so the sentence does not repeat them.
 */
export function peerExplanation(stat: PeerStat, group: PeerGroup): string {
  switch (stat.peerClass) {
    case 'common':
      return `Typical for ${group.name}.`;
    case 'uncommon':
      return 'Not unusual, but not standard for this group.';
    case 'rare':
      return 'Few peers hold this. Confirm the business reason.';
    default:
      return 'Almost no peer holds this. Review it first.';
  }
}
