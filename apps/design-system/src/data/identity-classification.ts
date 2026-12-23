import { getIdentityType, listIdentityTypes, type IdentityType } from '@/data/external-onboarding';

/**
 * Identity classification — how users imported from a connected application are
 * typed on the way in. One default covers the whole source; rules override it when
 * a single feed carries more than one category (contractors alongside employees).
 *
 * Hybrid persistence, same contract as the other connector stores.
 */

const typeLabel = (t: IdentityType) => (t.identityClass === 'external' ? `${t.name} (External)` : t.name);

/** Every active identity type in System Settings, internal first: the types an application can give people. */
export const classificationTypeOptions = (): { value: string; label: string }[] =>
  listIdentityTypes()
    .filter((t) => t.status === 'active')
    .sort((a, b) => Number(a.identityClass === 'external') - Number(b.identityClass === 'external'))
    .map((t) => ({ value: t.id, label: typeLabel(t) }));

export const classificationTypeLabel = (id: string): string => {
  const t = getIdentityType(id);
  return t ? typeLabel(t) : id;
};

/** Saved before types came from System Settings, when the list was fixed. */
const LEGACY_IDS: Record<string, string> = {
  workforce: 'it-employee',
  contractor: 'it-contractor',
  vendor: 'it-vendor',
  partner: 'it-partner',
};

/** A saved type as it stands today: '' once it is deleted or not active, so the admin is asked for another. */
const currentTypeId = (saved: string): string => {
  const id = LEGACY_IDS[saved] ?? saved;
  return getIdentityType(id)?.status === 'active' ? id : '';
};

export const CLASSIFICATION_OPERATORS = [
  { value: 'equals', label: 'Equals' },
  { value: 'contains', label: 'Contains' },
] as const;

export type ClassificationOperator = (typeof CLASSIFICATION_OPERATORS)[number]['value'];

export interface ClassificationRule {
  id: string;
  operator: ClassificationOperator;
  value: string;
  /** An identity type's id, or '' when none is chosen. */
  identityType: string;
}

export interface IdentityClassification {
  applicationId: string;
  /** Used when no rule matches — and for every record when there are no rules. */
  defaultIdentityType: string;
  /** Source attribute every rule reads — e.g. userType. */
  classifyBasedOn: string;
  rules: ClassificationRule[];
  updatedAt: string;
}

const STORE_KEY = 'iga.identityClassification.v1';

interface Store {
  byApp: Record<string, IdentityClassification>;
}

const hasWindow = () => typeof window !== 'undefined';

const empty = (applicationId: string): IdentityClassification => ({
  applicationId,
  defaultIdentityType: '',
  classifyBasedOn: '',
  rules: [],
  updatedAt: new Date().toISOString(),
});

function readStore(): Store {
  if (!hasWindow()) return { byApp: {} };
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return { byApp: {} };
    const parsed = JSON.parse(raw) as Store;
    return parsed?.byApp && typeof parsed.byApp === 'object' ? parsed : { byApp: {} };
  } catch {
    return { byApp: {} };
  }
}

function writeStore(store: Store) {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

export function getIdentityClassification(applicationId: string): IdentityClassification {
  const saved = readStore().byApp[applicationId];
  if (!saved) return empty(applicationId);
  return {
    ...saved,
    defaultIdentityType: currentTypeId(saved.defaultIdentityType),
    rules: saved.rules.map((r) => ({ ...r, identityType: currentTypeId(r.identityType) })),
  };
}

/** The applications that give people this type, by default or by a rule. */
export function applicationsClassifyingAs(typeId: string): string[] {
  return Object.keys(readStore().byApp).filter((id) => {
    const c = getIdentityClassification(id);
    return c.defaultIdentityType === typeId || c.rules.some((r) => r.identityType === typeId);
  });
}

export function saveIdentityClassification(
  input: Omit<IdentityClassification, 'updatedAt'>,
): IdentityClassification {
  const record: IdentityClassification = { ...input, updatedAt: new Date().toISOString() };
  const store = readStore();
  store.byApp[input.applicationId] = record;
  writeStore(store);
  return record;
}

export const blankClassificationRule = (i: number): ClassificationRule => ({
  id: `cr-${Date.now().toString(36)}-${i}`,
  operator: 'equals',
  value: '',
  identityType: '',
});
