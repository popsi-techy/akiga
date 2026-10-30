/**
 * Custom attribute schemas — extra fields on identities and accounts that
 * source systems do not already provide. One schema per attribute name.
 *
 * Hybrid persistence: the seed primes an empty store on first visit, then
 * localStorage is the source of truth. Screens call these functions; they never
 * touch storage themselves.
 */

const STORE_KEY = 'iga.customAttributes.v1';
const SEED_VERSION = 3;

export type CustomAttributeFieldType = 'text' | 'date' | 'toggle' | 'number' | 'select';

export const CUSTOM_ATTRIBUTE_FIELD_TYPES: {
  value: CustomAttributeFieldType;
  label: string;
  description: string;
}[] = [
  { value: 'text', label: 'Text Field', description: 'A free-text string.' },
  { value: 'date', label: 'Date Field', description: 'A calendar date.' },
  { value: 'toggle', label: 'Toggle', description: 'A yes / no flag.' },
  { value: 'number', label: 'Number Field', description: 'A numeric value.' },
  { value: 'select', label: 'Select Field', description: 'One value from a fixed list.' },
];

export function customAttributeFieldTypeLabel(type: CustomAttributeFieldType): string {
  return CUSTOM_ATTRIBUTE_FIELD_TYPES.find((t) => t.value === type)?.label ?? type;
}

export interface CustomAttribute {
  id: string;
  displayName: string;
  /** Machine name. Letters, digits, underscore; starts with a letter. Unique. */
  attributeName: string;
  fieldType: CustomAttributeFieldType;
  description: string;
  /** Optional regex applied to text and number values. */
  validationRule: string;
  /** Choices when `fieldType` is `select`. */
  options: string[];
  required: boolean;
  unique: boolean;
  /** Offer this attribute as a matcher when correlating accounts to identities. */
  correlation: boolean;
  /**
   * With correlation on: the order attributes are tried in when several could match an account
   * to an identity. 1 is tried first.
   */
  correlationPriority?: number;
  createdAt: string;
  updatedAt: string;
}

export type CustomAttributeDraft = Omit<CustomAttribute, 'id' | 'createdAt' | 'updatedAt'>;

interface Store {
  version: number;
  attributes: Record<string, CustomAttribute>;
}

const hasWindow = () => typeof window !== 'undefined';

function nowIso() {
  return new Date().toISOString();
}

function newId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function attr(
  partial: Omit<CustomAttribute, 'createdAt' | 'updatedAt'> & { stamp: string },
): CustomAttribute {
  const { stamp, ...rest } = partial;
  return { ...rest, createdAt: stamp, updatedAt: stamp };
}

function seedStore(): Store {
  const stamp = '2026-08-18T10:00:00.000Z';
  // The tenant's own attributes. Predefined fields (username, email, names, employee ID,
  // department, location, company, job title) are not repeated here.
  const list: CustomAttribute[] = [
    attr({
      id: 'ca-floor',
      displayName: 'Floor',
      attributeName: 'Floor',
      fieldType: 'text',
      description: 'The office floor the person works on, for badge and desk access.',
      validationRule: '',
      options: [],
      required: true,
      unique: false,
      correlation: false,
      stamp,
    }),
    attr({
      id: 'ca-termination-date',
      displayName: 'Termination Date',
      attributeName: 'Termination_Date',
      fieldType: 'date',
      description: 'The last working day, when one is known. Drives leaver timing.',
      validationRule: '',
      options: [],
      required: false,
      unique: false,
      correlation: false,
      stamp,
    }),
    attr({
      id: 'ca-work-mode',
      displayName: 'Work Mode',
      attributeName: 'Work_Mode',
      fieldType: 'select',
      description: 'Where the person works from, for site access and remote-access policies.',
      validationRule: '',
      options: ['Onsite', 'Hybrid', 'Remote'],
      required: false,
      unique: false,
      correlation: false,
      stamp,
    }),
    attr({
      id: 'ca-badge-id',
      displayName: 'Badge ID',
      attributeName: 'Badge_ID',
      fieldType: 'text',
      description: 'Physical access badge number. Unique per person, so it can match accounts to identities.',
      validationRule: '^B-[0-9]{4}$',
      options: [],
      required: false,
      unique: true,
      correlation: true,
      correlationPriority: 1,
      stamp,
    }),
  ];
  return {
    version: SEED_VERSION,
    attributes: Object.fromEntries(list.map((a) => [a.id, a])),
  };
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
    if (!parsed?.attributes || parsed.version !== SEED_VERSION) {
      const s = seedStore();
      window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
      return s;
    }
    return parsed;
  } catch {
    return seedStore();
  }
}

function writeStore(s: Store): void {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
}

export const ATTRIBUTE_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_]*$/;

/** Suggest a machine name from a display name. Does not lowercase — operators often keep Title_Case. */
export function suggestAttributeName(displayName: string): string {
  return displayName
    .trim()
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/^[0-9]+/, '');
}

export function parseSelectOptions(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of text.split('\n')) {
    const value = line.trim();
    if (!value || seen.has(value.toLowerCase())) continue;
    seen.add(value.toLowerCase());
    out.push(value);
  }
  return out;
}

export function isValidRegex(pattern: string): boolean {
  if (!pattern.trim()) return true;
  try {
    new RegExp(pattern);
    return true;
  } catch {
    return false;
  }
}

export function emptyCustomAttributeDraft(): CustomAttributeDraft {
  return {
    displayName: '',
    attributeName: '',
    fieldType: 'text',
    description: '',
    validationRule: '',
    options: [],
    required: false,
    unique: false,
    correlation: false,
    correlationPriority: undefined,
  };
}

/** Display-name order, then attribute name. */
export function listCustomAttributes(): CustomAttribute[] {
  return Object.values(readStore().attributes).sort((a, b) =>
    a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' }),
  );
}

export function getCustomAttribute(id: string): CustomAttribute | null {
  return readStore().attributes[id] ?? null;
}

export function attributeNameTaken(attributeName: string, exceptId?: string): boolean {
  const key = attributeName.toLowerCase();
  return listCustomAttributes().some((a) => a.attributeName.toLowerCase() === key && a.id !== exceptId);
}

export function createCustomAttribute(draft: CustomAttributeDraft): CustomAttribute | null {
  if (attributeNameTaken(draft.attributeName)) return null;
  const s = readStore();
  const id = newId('ca');
  const stamp = nowIso();
  const record: CustomAttribute = { ...draft, id, createdAt: stamp, updatedAt: stamp };
  s.attributes[id] = record;
  writeStore(s);
  return record;
}

export function updateCustomAttribute(id: string, draft: CustomAttributeDraft): CustomAttribute | null {
  if (attributeNameTaken(draft.attributeName, id)) return null;
  const s = readStore();
  const existing = s.attributes[id];
  if (!existing) return null;
  const record: CustomAttribute = { ...existing, ...draft, id, updatedAt: nowIso() };
  s.attributes[id] = record;
  writeStore(s);
  return record;
}

export function deleteCustomAttribute(id: string): void {
  const s = readStore();
  delete s.attributes[id];
  writeStore(s);
}
