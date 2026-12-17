/**
 * App accounts created manually on an application.
 *
 * Seed catalog accounts stay immutable; this store holds admin-authored
 * records and merges into `directory.ts` at read time.
 */

const STORE_KEY = 'iga.customAppAccounts.v1';

/** What kind of login an account is — a person's, a non-human service's, or an elevated one. */
export type AppAccountType = 'User' | 'Service' | 'Privileged';
export const APP_ACCOUNT_TYPES: AppAccountType[] = ['User', 'Service', 'Privileged'];

/** Whether the account can sign in — a lifecycle status. */
export type AppAccountStatus = 'Active' | 'Disabled';
export const APP_ACCOUNT_STATUSES: AppAccountStatus[] = ['Active', 'Disabled'];

export interface CreateAppAccountInput {
  accountName: string;
  email: string;
  applicationId: string;
  identityId: string | null;
  firstName?: string;
  lastName?: string;
  accountType?: AppAccountType;
  status?: AppAccountStatus;
}

export interface StoredAppAccount extends CreateAppAccountInput {
  id: string;
  entitlementIds: string[];
  createdAt: string;
  /** Set when the account was edited after it was created. */
  updatedAt?: string;
}

/** An edit to a seeded account — kept beside it, since the seed itself is fixed. */
export interface AppAccountEdit {
  accountName: string;
  email: string;
  firstName: string;
  lastName: string;
  accountType: AppAccountType;
  /** Absent on edits saved before accounts had a status — read as Active. */
  status?: AppAccountStatus;
  updatedAt: string;
}

interface Store {
  accounts: Record<string, StoredAppAccount>;
  /** Edits to seeded accounts, by id. Merged over the seed at read time. */
  edits?: Record<string, AppAccountEdit>;
  /** Entitlements added to a seeded account by hand, by account id. Merged over the seed. */
  grants?: Record<string, string[]>;
  /** Seeded entitlements taken off a seeded account by hand, by account id. */
  revoked?: Record<string, string[]>;
  /**
   * The user identity a seeded account was linked to (or unlinked from — `null`) by hand,
   * by account id. Merged over the seed's `identityId`.
   */
  links?: Record<string, string | null>;
  /** When each entitlement was assigned by hand, by account id then entitlement id. */
  assignedAt?: Record<string, Record<string, string>>;
}

const hasWindow = () => typeof window !== 'undefined';
const emptyStore = (): Store => ({ accounts: {} });

function readStore(): Store {
  if (!hasWindow()) return emptyStore();
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Store;
    if (!parsed?.accounts || typeof parsed.accounts !== 'object') return emptyStore();
    return parsed;
  } catch {
    return emptyStore();
  }
}

function writeStore(s: Store) {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
}

const makeId = () => `aa-new-${Math.random().toString(36).slice(2, 10)}`;

export function listStoredAppAccounts(): StoredAppAccount[] {
  return Object.values(readStore().accounts).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function getStoredAppAccount(id: string): StoredAppAccount | null {
  return readStore().accounts[id] ?? null;
}

/** The saved edit of a seeded account, if it was ever edited. */
export function getAppAccountEdit(id: string): AppAccountEdit | null {
  return readStore().edits?.[id] ?? null;
}

/**
 * Save an edit. A created account is updated in place; a seeded one keeps its seed and gets an
 * edit record merged over it on read.
 */
export function updateAppAccount(id: string, input: Omit<AppAccountEdit, 'updatedAt'>): void {
  const now = new Date().toISOString();
  const clean = {
    accountName: input.accountName.trim(),
    email: input.email.trim(),
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    accountType: input.accountType,
    status: input.status,
  };
  const s = readStore();
  if (s.accounts[id]) {
    s.accounts[id] = { ...s.accounts[id], ...clean, updatedAt: now };
  } else {
    s.edits = { ...(s.edits ?? {}), [id]: { ...clean, updatedAt: now } };
  }
  writeStore(s);
}

/**
 * The hand-set owner of a seeded account: an identity id, `null` when it was unlinked, or
 * `undefined` when nobody changed it (the seed stands).
 */
export function getAccountLink(id: string): string | null | undefined {
  const links = readStore().links;
  return links && id in links ? links[id] : undefined;
}

/**
 * Link an account to one workforce user identity, or unlink it (`null`), which makes it an
 * orphan. An account has at most one owner, so linking replaces whoever held it.
 */
export function setAccountIdentity(id: string, identityId: string | null): void {
  const s = readStore();
  if (s.accounts[id]) {
    s.accounts[id] = { ...s.accounts[id], identityId, updatedAt: new Date().toISOString() };
  } else {
    s.links = { ...(s.links ?? {}), [id]: identityId };
  }
  writeStore(s);
}

/**
 * When an entitlement was assigned to an account. A hand-made assignment keeps the time it was
 * made; a seeded one gets a fixed date between June and October 2026, the same on every visit.
 */
export function accountEntitlementAssignedAt(id: string, entitlementId: string): string {
  const stored = readStore().assignedAt?.[id]?.[entitlementId];
  if (stored) return stored;
  let h = 0;
  for (const c of `${id}:${entitlementId}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const day = new Date(Date.UTC(2026, 5, 1, 9 + (h % 8), ((h >>> 3) % 4) * 15));
  day.setUTCDate(day.getUTCDate() + ((h >>> 5) % 150));
  return day.toISOString();
}

/** Whether the assignment was made in this prototype, so its date is a record and not a seeded one. */
export const hasRecordedAssignment = (id: string, entitlementId: string) => Boolean(readStore().assignedAt?.[id]?.[entitlementId]);

/** Entitlements an admin added to a seeded account. Created accounts carry theirs inline. */
export function getAccountGrants(id: string): string[] {
  return readStore().grants?.[id] ?? [];
}

/** Seeded entitlements an admin removed from a seeded account. */
export function getAccountRevocations(id: string): string[] {
  return readStore().revoked?.[id] ?? [];
}

/**
 * Take an entitlement off an account. A created account loses it inline; a seeded one loses an
 * added grant outright, or records the removal of a seeded one, since the seed is fixed.
 */
export function removeAccountEntitlement(id: string, entitlementId: string): void {
  const s = readStore();
  if (s.assignedAt?.[id]?.[entitlementId]) {
    const { [entitlementId]: _gone, ...rest } = s.assignedAt[id];
    s.assignedAt = { ...s.assignedAt, [id]: rest };
  }
  const stored = s.accounts[id];
  if (stored) {
    s.accounts[id] = {
      ...stored,
      entitlementIds: stored.entitlementIds.filter((e) => e !== entitlementId),
      updatedAt: new Date().toISOString(),
    };
  } else if (s.grants?.[id]?.includes(entitlementId)) {
    s.grants = { ...s.grants, [id]: s.grants[id].filter((e) => e !== entitlementId) };
  } else {
    s.revoked = { ...(s.revoked ?? {}), [id]: [...new Set([...(s.revoked?.[id] ?? []), entitlementId])] };
  }
  writeStore(s);
}

/**
 * Give an account more entitlements. Ids it already holds are skipped, so the call is safe to
 * repeat; `held` is what the account holds now (seed plus earlier grants), `at` when it was given.
 */
export function addAccountEntitlements(id: string, entitlementIds: string[], held: string[] = [], at?: string): void {
  const s = readStore();
  const stored = s.accounts[id];
  const now = new Date().toISOString();
  const dated = { ...(s.assignedAt?.[id] ?? {}) };
  for (const e of entitlementIds) if (!dated[e]) dated[e] = at ?? now;
  s.assignedAt = { ...(s.assignedAt ?? {}), [id]: dated };
  if (stored) {
    const next = [...new Set([...stored.entitlementIds, ...entitlementIds])];
    s.accounts[id] = { ...stored, entitlementIds: next, updatedAt: now };
  } else {
    const have = new Set([...held, ...(s.grants?.[id] ?? [])]);
    const added = entitlementIds.filter((e) => !have.has(e));
    s.grants = { ...(s.grants ?? {}), [id]: [...(s.grants?.[id] ?? []), ...added] };
    // Adding back a seeded entitlement that was removed earlier undoes the removal.
    if (s.revoked?.[id]) s.revoked = { ...s.revoked, [id]: s.revoked[id].filter((e) => !entitlementIds.includes(e)) };
  }
  writeStore(s);
}

export function createAppAccount(input: CreateAppAccountInput): StoredAppAccount {
  const now = new Date().toISOString();
  const record: StoredAppAccount = {
    id: makeId(),
    accountName: input.accountName.trim(),
    email: input.email.trim(),
    applicationId: input.applicationId,
    identityId: input.identityId,
    firstName: input.firstName?.trim(),
    lastName: input.lastName?.trim(),
    accountType: input.accountType,
    status: input.status ?? 'Active',
    entitlementIds: [],
    createdAt: now,
  };
  const s = readStore();
  s.accounts[record.id] = record;
  writeStore(s);
  return record;
}
