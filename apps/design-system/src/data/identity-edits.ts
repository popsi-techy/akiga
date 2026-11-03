/**
 * Edits to a user identity's profile — name, email, job title, department — made from the
 * Workforce list.
 *
 * The seed is the HR feed; an admin correcting a record here is stored as an overlay so a
 * refresh does not undo it. Same hybrid contract as the manager assignments beside it: the
 * seed is pure (safe on the server and first client render), the overlay is read from
 * localStorage after mount, and every access is wrapped so a bad value cannot throw.
 */
import type { UserIdentityRow } from './directory';
import type { IdentityStatus } from './seed';
import { identityProfile } from './identity-profile';
import { getCreatedIdentity } from './identity-create';

export interface IdentityEdit {
  name?: string;
  email?: string;
  jobTitle?: string;
  department?: string;
  username?: string;
  employeeId?: string;
  employeeType?: string;
  location?: string;
  company?: string;
  /** Set when an admin disables (or re-enables) the identity from its page. */
  status?: IdentityStatus;
  /** When the status was last changed here, and by whom — ISO instant and display name. */
  statusAt?: string;
  statusBy?: string;
  /** What the identity held when it was disabled, for the record shown while it stays disabled. */
  removedAccess?: { accounts: number; technicalRoles: number; businessRoles: number };
  /** When the record was last edited here — ISO instant. */
  updatedAt?: string;
}

const STORE_KEY = 'iga.identityEdits.v1';
const hasWindow = () => typeof window !== 'undefined';

export function getIdentityEdits(): Record<string, IdentityEdit> {
  if (!hasWindow()) return {};
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, IdentityEdit>) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveIdentityEdit(id: string, edit: Omit<IdentityEdit, 'updatedAt'>): void {
  if (!hasWindow()) return;
  const all = getIdentityEdits();
  all[id] = { ...all[id], ...edit, updatedAt: new Date().toISOString() };
  window.localStorage.setItem(STORE_KEY, JSON.stringify(all));
}

/** The row with any stored edit laid over it. */
export function applyIdentityEdit<T extends UserIdentityRow>(row: T, edits: Record<string, IdentityEdit>): T {
  const e = edits[row.id];
  if (!e) return row;
  return {
    ...row,
    name: e.name ?? row.name,
    email: e.email ?? row.email,
    jobTitle: e.jobTitle ?? row.jobTitle,
    department: e.department ?? row.department,
    status: e.status ?? row.status,
    updatedAt: e.updatedAt ?? row.updatedAt,
  };
}

/** The profile fields outside the row (username and the HR attributes), with any edit laid over. */
export interface EditableProfile {
  username: string;
  employeeId: string;
  employeeType: string;
  location: string;
  company: string;
}

export function editableProfile(row: UserIdentityRow, edits: Record<string, IdentityEdit>): EditableProfile {
  const p = identityProfile(row.id);
  const e = edits[row.id] ?? {};
  return {
    username: e.username ?? getCreatedIdentity(row.id)?.username ?? row.email.split('@')[0],
    employeeId: e.employeeId ?? p?.employeeId ?? '',
    employeeType: e.employeeType ?? p?.employeeType ?? '',
    location: e.location ?? p?.location ?? '',
    company: e.company ?? p?.company ?? '',
  };
}
