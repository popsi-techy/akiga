/**
 * User identities created by hand — from Add User Identity or a CSV import.
 *
 * The seed directory is fixed; this store holds what an admin adds and merges into
 * `directory.ts` and `identity-profile.ts` at read time, so a new person appears in the
 * Workforce list, opens on their own page, and joins the peer groups their attributes match.
 * Same hybrid contract as the other stores: localStorage, read after mount, every access
 * guarded so a bad value cannot throw.
 */

/** Which consoles a person can open. Everyone gets End User; Admin and Reviewer are added. */
export type ConsoleAccess = 'admin' | 'reviewer' | 'endUser';
export const CONSOLE_ACCESS: { value: ConsoleAccess; label: string; description: string }[] = [
  { value: 'endUser', label: 'End User', description: 'Request access and see their own.' },
  { value: 'reviewer', label: 'Reviewer', description: 'Review access in certifications and requests.' },
  { value: 'admin', label: 'Admin', description: 'Configure and govern the whole tenant.' },
];

export const EMPLOYEE_TYPES = ['Full-time', 'Part-time', 'Intern', 'Contingent Worker'] as const;

export interface CreateIdentityInput {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  employeeId?: string;
  employeeType?: string;
  jobTitle?: string;
  department?: string;
  location?: string;
  company?: string;
  managerId?: string;
  consoleAccess: ConsoleAccess[];
  /** Email a link to set a password, instead of setting one now. */
  sendInvite: boolean;
}

export interface CreatedIdentity extends CreateIdentityInput {
  id: string;
  createdAt: string;
}

const STORE_KEY = 'iga.createdIdentities.v1';
const hasWindow = () => typeof window !== 'undefined';

function read(): CreatedIdentity[] {
  if (!hasWindow()) return [];
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    const parsed = raw ? (JSON.parse(raw) as CreatedIdentity[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(list: CreatedIdentity[]) {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(list));
}

export function listCreatedIdentities(): CreatedIdentity[] {
  return read();
}

export function getCreatedIdentity(id: string): CreatedIdentity | null {
  return read().find((c) => c.id === id) ?? null;
}

export function createUserIdentity(input: CreateIdentityInput): CreatedIdentity {
  const created: CreatedIdentity = {
    ...input,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    username: input.username.trim(),
    // Emails are stored lowercase, so the same address never becomes two identities.
    email: input.email.trim().toLowerCase(),
    // End User is everyone's floor; the form cannot take it away.
    consoleAccess: Array.from(new Set<ConsoleAccess>(['endUser', ...input.consoleAccess])),
    id: `o-new-${Math.random().toString(36).slice(2, 10)}`,
    createdAt: new Date().toISOString(),
  };
  write([created, ...read()]);
  return created;
}

/** Is this email (or username) already taken? Checked against what callers pass plus the store. */
export function isTakenBy(value: string, existing: string[]): boolean {
  const v = value.trim().toLowerCase();
  if (!v) return false;
  return existing.some((e) => e.toLowerCase() === v) || read().some((c) => c.email.toLowerCase() === v || c.username.toLowerCase() === v);
}
