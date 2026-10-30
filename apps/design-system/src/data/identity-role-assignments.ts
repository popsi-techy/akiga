/**
 * Roles assigned to a user identity from its own page (Technical Roles / Business Roles tab →
 * Assign). The seed's role membership stays as it is; these are added on top of it, and persist
 * in this browser like the prototype's other edits.
 */

export type RoleKind = 'technical' | 'business';

interface Store {
  /** identityId → role ids, per kind. */
  technical: Record<string, string[]>;
  business: Record<string, string[]>;
}

const STORE_KEY = 'iga.identityRoleAssignments.v1';
const EMPTY: Store = { technical: {}, business: {} };

function read(): Store {
  if (typeof window === 'undefined') return EMPTY;
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Store) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

function write(store: Store) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

/** Role ids assigned to this identity from its page, for one kind. */
export function assignedRoleIds(identityId: string, kind: RoleKind): string[] {
  return read()[kind][identityId] ?? [];
}

/** Adds roles to an identity; ones it already has are ignored. */
export function assignRoles(identityId: string, kind: RoleKind, roleIds: string[]): void {
  const store = read();
  const current = new Set(store[kind][identityId] ?? []);
  for (const id of roleIds) current.add(id);
  write({ ...store, [kind]: { ...store[kind], [identityId]: [...current] } });
}
