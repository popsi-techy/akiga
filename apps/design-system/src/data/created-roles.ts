/**
 * Technical roles created in the product, today only from Role Mining. They sit on top of the seeded
 * roles and persist in this browser; `directory.ts` merges the two, so every screen sees one list.
 */
export interface CreatedRole {
  id: string;
  name: string;
  description: string;
  risk: number;
  entitlementIds: string[];
  memberIds: string[];
  ownerIds: string[];
  createdAt: string;
}

const STORE_KEY = 'iga.createdRoles.v1';

export function listCreatedRoles(): CreatedRole[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(window.localStorage.getItem(STORE_KEY) ?? '[]') as CreatedRole[];
  } catch {
    return [];
  }
}

export function addCreatedRole(role: CreatedRole): void {
  window.localStorage.setItem(STORE_KEY, JSON.stringify([...listCreatedRoles(), role]));
}
