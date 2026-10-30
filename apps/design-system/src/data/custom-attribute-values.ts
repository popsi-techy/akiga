/**
 * Custom attribute values — what each user identity and app account holds for the tenant's
 * custom attributes (System Settings › Custom Attributes). Values are keyed by the attribute's id
 * and stored as text; a date is `YYYY-MM-DD`, a toggle `true` / `false`.
 *
 * The workforce is seeded with real values; accounts start empty, since an application rarely
 * sends these, and an admin fills them in from Edit. Edits persist in this browser.
 */

export type CustomValues = Record<string, string>;
type Entity = 'identity' | 'account';

/** Seeded values for the workforce, by identity id. Cost centers match the HR profiles. */
const IDENTITY_SEED: Record<string, CustomValues> = {
  'o-liam': { 'ca-floor': '4', 'ca-cost-center': 'CC-100', 'ca-badge-id': 'B-1001' },
  'o-marcus': { 'ca-floor': '2', 'ca-cost-center': 'CC-100', 'ca-badge-id': 'B-1007' },
  'o-frank': { 'ca-floor': '6', 'ca-cost-center': 'CC-310', 'ca-badge-id': 'B-2014' },
  'o-priya': { 'ca-floor': '6', 'ca-cost-center': 'CC-310', 'ca-badge-id': 'B-1120' },
  'o-bob': { 'ca-floor': '3', 'ca-cost-center': 'CC-450', 'ca-badge-id': 'B-3002' },
  'o-nathan': { 'ca-floor': '6', 'ca-cost-center': 'CC-310', 'ca-badge-id': 'B-2101' },
  'o-catherine': { 'ca-floor': '2', 'ca-cost-center': 'CC-100', 'ca-badge-id': 'B-2230' },
  'o-hana': { 'ca-floor': '3', 'ca-cost-center': 'CC-450', 'ca-badge-id': 'B-3001' },
  'o-henry': { 'ca-floor': '2', 'ca-cost-center': 'CC-100', 'ca-badge-id': 'B-1003' },
  'o-grace': { 'ca-floor': '1', 'ca-cost-center': 'CC-200', 'ca-badge-id': 'B-3310' },
  // Leaving at the end of the year: the one termination date in the seed.
  'o-emily': { 'ca-floor': '5', 'ca-badge-id': 'B-1042', 'ca-termination-date': '2026-12-31' },
  'o-olivia': { 'ca-floor': '1', 'ca-cost-center': 'CC-200', 'ca-badge-id': 'B-0417' },
  'o-sofia': { 'ca-floor': '4', 'ca-cost-center': 'CC-900', 'ca-badge-id': 'B-1002' },
  'o-daniel': { 'ca-floor': '3', 'ca-cost-center': 'CC-450', 'ca-badge-id': 'B-2088' },
};

const STORE_KEY = 'iga.customAttributeValues.v1';
const hasWindow = () => typeof window !== 'undefined';

interface Store {
  identity: Record<string, CustomValues>;
  account: Record<string, CustomValues>;
}

function read(): Store {
  const empty: Store = { identity: {}, account: {} };
  if (!hasWindow()) return empty;
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Store) : empty;
    return { identity: parsed.identity ?? {}, account: parsed.account ?? {} };
  } catch {
    return empty;
  }
}

/** The values an identity or account holds: the seed, with anything edited here on top. */
export function getCustomValues(entity: Entity, id: string): CustomValues {
  const seed = entity === 'identity' ? IDENTITY_SEED[id] ?? {} : {};
  return { ...seed, ...(read()[entity][id] ?? {}) };
}

/** Save an identity's or account's values. An empty string clears a value. */
export function setCustomValues(entity: Entity, id: string, values: CustomValues): void {
  if (!hasWindow()) return;
  const store = read();
  store[entity][id] = { ...(store[entity][id] ?? {}), ...values };
  window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
}
