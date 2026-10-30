/**
 * Orphan account lifecycle — what happened to each account that was found without an owner.
 *
 *   Orphan    no user identity owns it yet (derived: the account has no identity)
 *   Resolved  it was an orphan and has since been linked to its owner
 *   Ignored   known and accepted without an owner — a backup or batch service account
 *   Deleted   removed from the application; kept here for the record
 *
 * Resolved, Ignored and Deleted are recorded here with when they happened; Orphan is never
 * stored, it is simply an unowned account with no other record. Also remembers when each
 * application was last synced for orphans (Manual Sync). Persists in this browser.
 */

export type OrphanStatus = 'orphan' | 'resolved' | 'ignored' | 'deleted';
type Recorded = Exclude<OrphanStatus, 'orphan'>;

export const ORPHAN_STATUS: Record<OrphanStatus, { label: string; intent: 'warning' | 'success' | 'neutral' | 'danger' }> = {
  orphan: { label: 'Orphan', intent: 'warning' },
  resolved: { label: 'Resolved', intent: 'success' },
  ignored: { label: 'Ignored', intent: 'neutral' },
  deleted: { label: 'Deleted', intent: 'danger' },
};

interface Entry {
  status: Recorded;
  at: string;
}

/** A realistic starting mix: one service account accepted, one test user removed, one fixed. */
const SEED: Record<string, Entry> = {
  'aa-entra-svc-backup': { status: 'ignored', at: '2026-09-14T10:20:00.000Z' },
  'aa-entra-test-user': { status: 'deleted', at: '2026-09-02T08:05:00.000Z' },
  'aa-catherine-aws': { status: 'resolved', at: '2026-08-21T12:40:00.000Z' },
};

const STORE_KEY = 'iga.orphanStatus.v1';
const hasWindow = () => typeof window !== 'undefined';

interface Store {
  entries: Record<string, Entry | null>;
  lastSync: Record<string, string>;
}

function read(): Store {
  const empty: Store = { entries: {}, lastSync: {} };
  if (!hasWindow()) return empty;
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Store) : empty;
    return { entries: parsed.entries ?? {}, lastSync: parsed.lastSync ?? {} };
  } catch {
    return empty;
  }
}

function write(store: Store) {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

function entryOf(accountId: string): Entry | null {
  const stored = read().entries;
  if (accountId in stored) return stored[accountId];
  return SEED[accountId] ?? null;
}

/** An account's place in the lifecycle, or null when it was never an orphan. */
export function orphanStatusOf(account: { id: string; identityId: string | null }): OrphanStatus | null {
  const entry = entryOf(account.id);
  if (entry) {
    // A resolved account that lost its owner again is an orphan again.
    if (entry.status === 'resolved' && !account.identityId) return 'orphan';
    return entry.status;
  }
  return account.identityId ? null : 'orphan';
}

export function orphanStatusAt(accountId: string): string | null {
  return entryOf(accountId)?.at ?? null;
}

/** Record a status; `orphan` clears the record, since an orphan is derived. */
export function setOrphanStatus(accountId: string, status: OrphanStatus): void {
  const store = read();
  store.entries[accountId] = status === 'orphan' ? null : { status, at: new Date().toISOString() };
  write(store);
}

export function isAccountDeleted(accountId: string): boolean {
  return entryOf(accountId)?.status === 'deleted';
}

export function lastOrphanSync(applicationId: string): string | null {
  return read().lastSync[applicationId] ?? null;
}

export function recordOrphanSync(applicationIds: string[]): void {
  const store = read();
  const now = new Date().toISOString();
  for (const id of applicationIds) store.lastSync[id] = now;
  write(store);
}
