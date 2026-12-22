/**
 * Claiming an out-of-band change assigned to a group. A change whose application names a
 * governance team goes to every member; one member claims it to work on it, and from then on the
 * others see who has it. A change assigned to a person directly needs no claim.
 *
 * Kept apart from the change store: a claim is who is working on it, not part of the change.
 */
import { governanceTeams, userIdentities } from './seed';
import { getOobSettings, OOB_RECIPIENTS, recipientUnavailable, type OobChange } from './out-of-band';

const STORE_KEY = 'iga.oobClaims.v1';

/** The signed-in reviewer. */
export const SIGNED_IN_REVIEWER = { id: 'o-priya', name: 'Priya Sharma' };

/**
 * The teams the signed-in reviewer sits in. The prototype puts them in every team but Compliance,
 * so the queue shows both a team they can claim for and one they can only read.
 */
const REVIEWER_TEAM_IDS = new Set(governanceTeams.filter((t) => t.id !== 'gt-compliance').map((t) => t.id));
const isMember = (team: { id: string; memberIds: string[] }, me: string) =>
  team.memberIds.includes(me) || (me === SIGNED_IN_REVIEWER.id && REVIEWER_TEAM_IDS.has(team.id));

export interface OobClaim {
  byId: string;
  byName: string;
  at: string;
}

interface Store {
  seeded: boolean;
  claims: Record<string, OobClaim>;
}

const hasWindow = () => typeof window !== 'undefined';

function read(): Store {
  if (!hasWindow()) return { seeded: false, claims: {} };
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as Store) : { seeded: false, claims: {} };
  } catch {
    return { seeded: false, claims: {} };
  }
}

function write(s: Store) {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
}

export interface OobAssignment {
  /** Responsible persons, by label: Application Owner, User Manager. */
  roles: string[];
  teams: { id: string; name: string; memberIds: string[] }[];
  users: { id: string; name: string }[];
}

/** Who the change is assigned to by its application's settings: teams and named people. */
export function assignmentOf(c: OobChange): OobAssignment {
  const rule = getOobSettings(c.applicationId).notifications[c.type];
  return {
    roles: rule ? OOB_RECIPIENTS.filter((r) => rule[r.id] && !recipientUnavailable(c.type, r.id)).map((r) => r.label) : [],
    teams: (rule?.teamIds ?? []).flatMap((id) => {
      const t = governanceTeams.find((g) => g.id === id);
      return t ? [{ id: t.id, name: t.name, memberIds: t.reviewerIds }] : [];
    }),
    users: (rule?.userIds ?? []).flatMap((id) => {
      const u = userIdentities.find((x) => x.id === id);
      return u ? [{ id: u.id, name: u.name }] : [];
    }),
  };
}

export const claimOf = (id: string): OobClaim | undefined => read().claims[id];

/**
 * A claim is needed whenever more than one person could act on the change: a team, or more than
 * one named person or responsible person. With exactly one, it goes straight to them.
 */
export function needsClaim(c: OobChange): boolean {
  const a = assignmentOf(c);
  return a.teams.length > 0 || a.users.length + a.roles.length > 1;
}

/**
 * Where the signed-in reviewer stands on a change:
 * `direct` theirs alone, so no claim is needed; `mine` claimed by them; `other` claimed by someone
 * else; `claimable` waiting for one of the people it goes to, them included; `none` not theirs.
 */
export type ClaimState = 'direct' | 'mine' | 'other' | 'claimable' | 'none';

export function claimState(c: OobChange, me = SIGNED_IN_REVIEWER.id): ClaimState {
  const a = assignmentOf(c);
  const claim = claimOf(c.id);
  if (claim) return claim.byId === me ? 'mine' : 'other';
  // The prototype's reviewer stands in for the responsible persons (owner, manager) too.
  const eligible = a.users.some((u) => u.id === me) || a.teams.some((t) => isMember(t, me)) || a.roles.length > 0;
  if (!eligible) return 'none';
  if (!needsClaim(c)) return 'direct';
  return c.status === 'open' ? 'claimable' : 'none';
}

/** A decision can be made: assigned by name, or claimed by the reader. */
export const canDecide = (s: ClaimState) => s === 'direct' || s === 'mine';

export function claimChanges(ids: string[]) {
  const s = read();
  const at = new Date().toISOString();
  for (const id of ids) if (!s.claims[id]) s.claims[id] = { byId: SIGNED_IN_REVIEWER.id, byName: SIGNED_IN_REVIEWER.name, at };
  write(s);
}

/** Hands a claimed change back to the team. Only the reviewer who claimed it can. */
export function releaseClaim(id: string) {
  const s = read();
  if (s.claims[id]?.byId === SIGNED_IN_REVIEWER.id) delete s.claims[id];
  write(s);
}

/**
 * First look only: a few team changes are already claimed by a teammate, so the queue shows both
 * sides of a claim. Changes made later are left alone.
 */
export function seedClaims(changes: OobChange[]) {
  const s = read();
  if (s.seeded) return;
  const teamOpen = changes.filter((c) => c.status === 'open' && needsClaim(c));
  const henry = userIdentities.find((u) => u.id === 'o-henry');
  const at = '2026-12-21T10:30:00.000Z';
  teamOpen.forEach((c, i) => {
    if (henry && (i === 1 || i === 4)) s.claims[c.id] = { byId: henry.id, byName: henry.name, at };
    if (i === 2) s.claims[c.id] = { byId: SIGNED_IN_REVIEWER.id, byName: SIGNED_IN_REVIEWER.name, at };
  });
  s.seeded = true;
  write(s);
}
