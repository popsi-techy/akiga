/**
 * Entity owner/reviewer assignment store — one localStorage-backed map keyed by
 * `${entityType}:${entityId}`, seeded from each entity's initial ownerIds. Mirrors
 * the store pattern in `sod.ts`. Owners/reviewers are always User Identity ids.
 */
export type OwnedEntityType =
  | 'application'
  | 'entitlement'
  | 'technical-role'
  | 'business-role'
  | 'governance-team'
  | 'sod-policy';

const STORE_KEY = 'iga.entityOwners.v1';
const SEED_VERSION = 1;

interface Store {
  version: number;
  owners: Record<string, string[]>;
  /** When each owner was added, per entity key: owner id → ISO time. */
  addedAt?: Record<string, Record<string, string>>;
}

const hasWindow = () => typeof window !== 'undefined';
const keyOf = (type: OwnedEntityType, id: string) => `${type}:${id}`;

function seedStore(): Store {
  return { version: SEED_VERSION, owners: {} };
}
function readStore(): Store {
  if (!hasWindow()) return seedStore();
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) {
      const s = seedStore();
      window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
      return s;
    }
    const parsed = JSON.parse(raw) as Store;
    if (!parsed?.owners || parsed.version !== SEED_VERSION) {
      const s = seedStore();
      window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
      return s;
    }
    if (migrateGovernanceTeamKeys(parsed)) window.localStorage.setItem(STORE_KEY, JSON.stringify(parsed));
    return parsed;
  } catch {
    return seedStore();
  }
}
/**
 * Governance Group → Governance Team. The key encodes both the entity type and
 * its id, so a store written before the rename hides its reviewer lists behind
 * `governance-group:gg-*` keys nothing reads any more — the team would silently
 * fall back to seed reviewers. Rewrites the keys instead of dropping the store.
 * Returns whether anything moved. Idempotent.
 */
function migrateGovernanceTeamKeys(s: Store): boolean {
  let moved = false;
  for (const key of Object.keys(s.owners)) {
    if (!key.startsWith('governance-group:')) continue;
    const next = key.replace('governance-group:', 'governance-team:').replace(':gg-', ':gt-');
    s.owners[next] = s.owners[key];
    delete s.owners[key];
    moved = true;
  }
  return moved;
}

function writeStore(s: Store) {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
}

/** Current owner ids for an entity — the stored override, or the seed defaults. */
export function getOwners(type: OwnedEntityType, id: string, seedIds: string[]): string[] {
  const s = readStore();
  return s.owners[keyOf(type, id)] ?? seedIds;
}
/** Persist the full owner set for an entity; returns the saved list. */
/**
 * `previous` is the list the caller was showing — the seed defaults when nothing is stored
 * yet — so only the owners actually added now get today's date.
 */
export function setOwners(type: OwnedEntityType, id: string, ids: string[], previous?: string[]): string[] {
  const s = readStore();
  const key = keyOf(type, id);
  const before = new Set(previous ?? s.owners[key] ?? []);
  const now = new Date().toISOString();
  const added = { ...(s.addedAt?.[key] ?? {}) };
  for (const o of ids) if (!before.has(o) && !added[o]) added[o] = now;
  for (const o of Object.keys(added)) if (!ids.includes(o)) delete added[o];
  s.owners[key] = ids;
  s.addedAt = { ...(s.addedAt ?? {}), [key]: added };
  writeStore(s);
  return ids;
}

/**
 * When an owner was added to an entity. Owners that came with the seed have no record, so
 * they get a fixed date in the first half of 2026 derived from the pair — stable across
 * reloads and the same on the server and the client.
 */
export function ownerAddedAt(type: OwnedEntityType, id: string, ownerId: string): string {
  return stampOrSeed(keyOf(type, id), ownerId);
}

/*
  Governance Teams: the charter relation lives on the team (`team-charter`), so when a team
  was attached is kept here, beside the individual owners' dates, under its own key.
*/
const teamKeyOf = (type: OwnedEntityType, id: string) => `team:${keyOf(type, id)}`;

/** Record that these teams were attached to the entity now. */
export function recordTeamsAdded(type: OwnedEntityType, id: string, teamIds: string[]): void {
  const s = readStore();
  const key = teamKeyOf(type, id);
  const now = new Date().toISOString();
  const added = { ...(s.addedAt?.[key] ?? {}) };
  for (const t of teamIds) added[t] = now;
  s.addedAt = { ...(s.addedAt ?? {}), [key]: added };
  writeStore(s);
}

/** Forget a team's date when it is detached, so re-adding it later starts fresh. */
export function forgetTeamAdded(type: OwnedEntityType, id: string, teamId: string): void {
  const s = readStore();
  const key = teamKeyOf(type, id);
  if (!s.addedAt?.[key]?.[teamId]) return;
  delete s.addedAt[key][teamId];
  writeStore(s);
}

/** When a Governance Team was attached to an entity (seeded teams get a fixed earlier date). */
export function teamAddedAt(type: OwnedEntityType, id: string, teamId: string): string {
  return stampOrSeed(teamKeyOf(type, id), teamId);
}

function stampOrSeed(key: string, memberId: string): string {
  const stored = readStore().addedAt?.[key]?.[memberId];
  if (stored) return stored;
  let h = 2166136261;
  for (const c of `${key}:${memberId}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const start = Date.parse('2026-01-05T09:00:00.000Z');
  return new Date(start + (h % 170) * 86_400_000 + (h % 9) * 3_600_000).toISOString();
}
