/**
 * The part every application policy shares: a named policy with a lifecycle that applications
 * follow. Fulfillment Policies and Out-of-Band Detection Policies add their own settings to it.
 *
 * - An application follows at most one policy of a kind. Adding it to another moves it.
 * - Only an active policy applies. What applies instead is the kind's own rule.
 * - An active policy cannot be deleted.
 *
 * The seed primes an empty store, then localStorage is the source of truth.
 */
export type PolicyStatus = 'draft' | 'active' | 'inactive';

export interface AppPolicy {
  id: string;
  name: string;
  description: string;
  status: PolicyStatus;
  /** The kind's fallback: always active, never deleted, and its applications are never chosen. */
  isDefault?: boolean;
  applicationIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PolicyDetails {
  name: string;
  description: string;
}

export interface PolicyStore<T extends AppPolicy> {
  /** The default policy first, then the most recently changed. */
  list: () => T[];
  get: (id: string) => T | null;
  create: (details: PolicyDetails) => T;
  updateDetails: (id: string, details: PolicyDetails) => T | null;
  /** Changes the kind's own settings. */
  update: (id: string, change: Partial<Omit<T, keyof AppPolicy>>) => T | null;
  setStatus: (id: string, status: PolicyStatus) => T | null;
  addApplications: (id: string, applicationIds: string[]) => T | null;
  removeApplication: (id: string, applicationId: string) => T | null;
  remove: (id: string) => void;
  /** The policy an application was added to, whatever its status. */
  policyOf: (applicationId: string) => T | null;
  /** The policy in force on an application. */
  activePolicyOf: (applicationId: string) => T | null;
}

/** Any policy but the Default Policy. An active one is deactivated as it is deleted (the dialog says so). */
export const canDeletePolicy = (p: AppPolicy) => !p.isDefault;

const hasWindow = () => typeof window !== 'undefined';

export function createPolicyStore<T extends AppPolicy>({
  storeKey,
  idPrefix,
  seed,
  blank,
  requiredId,
  upgrade = (p) => p,
}: {
  storeKey: string;
  idPrefix: string;
  seed: T[];
  /** A new policy's own settings. */
  blank: () => Omit<T, keyof AppPolicy>;
  /** A policy the store cannot be without; a store missing it starts again from the seed. */
  requiredId?: string;
  /** Brings a policy saved in an earlier shape up to date, on read. */
  upgrade?: (p: T) => T;
}): PolicyStore<T> {
  type Store = Record<string, T>;

  const seeded = (): Store => Object.fromEntries(seed.map((p) => [p.id, p]));
  const read = (): Store => {
    if (!hasWindow()) return seeded();
    try {
      const raw = window.localStorage.getItem(storeKey);
      const parsed = raw ? (JSON.parse(raw) as Store | null) : null;
      if (!parsed || (requiredId && !parsed[requiredId])) return seeded();
      return Object.fromEntries(Object.entries(parsed).map(([id, p]) => [id, upgrade(p)]));
    } catch {
      return seeded();
    }
  };
  const write = (store: Store) => {
    if (hasWindow()) window.localStorage.setItem(storeKey, JSON.stringify(store));
  };
  const patch = (id: string, change: Partial<T>): T | null => {
    const store = read();
    if (!store[id]) return null;
    const next = { ...store[id], ...change, updatedAt: new Date().toISOString() };
    write({ ...store, [id]: next });
    return next;
  };
  const trimmed = (d: PolicyDetails) => ({ name: d.name.trim(), description: d.description.trim() });
  const get = (id: string) => read()[id] ?? null;
  const policyOf = (applicationId: string) =>
    Object.values(read()).find((p) => p.applicationIds.includes(applicationId)) ?? null;

  return {
    list: () =>
      Object.values(read()).sort(
        (a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)) || b.updatedAt.localeCompare(a.updatedAt),
      ),
    get,
    create: (details) => {
      const now = new Date().toISOString();
      const policy = {
        ...blank(),
        ...trimmed(details),
        id: `${idPrefix}-${Date.now().toString(36)}`,
        status: 'draft',
        applicationIds: [],
        createdAt: now,
        updatedAt: now,
      } as unknown as T;
      write({ ...read(), [policy.id]: policy });
      return policy;
    },
    updateDetails: (id, details) => patch(id, trimmed(details) as Partial<T>),
    update: (id, change) => patch(id, change as Partial<T>),
    setStatus: (id, status) => (get(id)?.isDefault ? get(id) : patch(id, { status } as Partial<T>)),
    addApplications: (id, applicationIds) => {
      const store = read();
      const policy = store[id];
      if (!policy || policy.isDefault) return policy ?? null;
      const now = new Date().toISOString();
      const next: Store = {};
      for (const p of Object.values(store)) {
        const kept = p.applicationIds.filter((a) => !applicationIds.includes(a));
        next[p.id] = kept.length === p.applicationIds.length ? p : { ...p, applicationIds: kept, updatedAt: now };
      }
      next[id] = { ...policy, applicationIds: [...new Set([...policy.applicationIds, ...applicationIds])], updatedAt: now };
      write(next);
      return next[id];
    },
    removeApplication: (id, applicationId) => {
      const policy = get(id);
      if (!policy) return null;
      return patch(id, { applicationIds: policy.applicationIds.filter((a) => a !== applicationId) } as Partial<T>);
    },
    remove: (id) => {
      const store = read();
      if (!store[id] || !canDeletePolicy(store[id])) return;
      write(Object.fromEntries(Object.entries(store).filter(([pid]) => pid !== id)) as Store);
    },
    policyOf,
    activePolicyOf: (applicationId) => {
      const policy = policyOf(applicationId);
      return policy?.status === 'active' ? policy : null;
    },
  };
}
