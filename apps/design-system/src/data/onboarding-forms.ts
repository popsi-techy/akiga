/**
 * Onboarding forms: the extra details a request to onboard an external person asks for.
 *
 * Each external identity type has one form, and the form has versions, like a workflow. Version 1 is
 * the System version: a prebuilt form that comes with the product, never changed or deleted. Every
 * edit goes into a single Draft (the next version number) and counts only once it is activated,
 * which makes the old Active version Inactive. One version at most is Active: what requests ask today.
 * A new type's form is a Draft until someone activates it, so choosing a form never turns it on.
 *
 * A submitted request keeps a copy of the fields it was filled in against, so changing or removing a
 * field never changes an old request.
 *
 * Hybrid persistence, as everywhere: the seed primes an empty store, then localStorage rules.
 */

const STORE_KEY = 'iga.onboardingForms.v1';
const SEED_VERSION = 3;

export type FormFieldType =
  | 'text'
  | 'long-text'
  | 'number'
  | 'email'
  | 'phone'
  | 'dropdown'
  | 'multi-select'
  | 'radio'
  | 'checkbox'
  | 'date'
  | 'date-range'
  | 'file'
  /** Not a question: a heading that starts a group of fields. `label` is the heading, `helpText` a line under it. */
  | 'section';

export type FormFieldGroup = 'Text' | 'Choice' | 'Date' | 'Other' | 'Layout';

/** The field library, in the order the builder lists it. `hint` is the one line under each type. */
export const FORM_FIELD_TYPES: { value: FormFieldType; label: string; group: FormFieldGroup; hint: string }[] = [
  { value: 'text', label: 'Short Text', group: 'Text', hint: 'A name, an ID, a code' },
  { value: 'long-text', label: 'Long Text', group: 'Text', hint: 'A few sentences' },
  { value: 'number', label: 'Number', group: 'Text', hint: 'Hours, a rate, a count' },
  { value: 'email', label: 'Email', group: 'Text', hint: 'Checked for a valid address' },
  { value: 'phone', label: 'Phone', group: 'Text', hint: 'A contact number' },
  { value: 'dropdown', label: 'Dropdown', group: 'Choice', hint: 'Pick one from a list' },
  { value: 'multi-select', label: 'Multi-select', group: 'Choice', hint: 'Pick several from a list' },
  { value: 'radio', label: 'Radio Group', group: 'Choice', hint: 'Pick one, all shown' },
  { value: 'checkbox', label: 'Checkbox', group: 'Choice', hint: 'A yes or no, or an agreement' },
  { value: 'date', label: 'Date', group: 'Date', hint: 'One day' },
  { value: 'date-range', label: 'Date Range', group: 'Date', hint: 'A from and to date' },
  { value: 'file', label: 'File Upload', group: 'Other', hint: 'A contract, an ID, a form' },
  { value: 'section', label: 'Section', group: 'Layout', hint: 'A heading that groups the fields under it' },
];

export const fieldTypeLabel = (t: FormFieldType) => FORM_FIELD_TYPES.find((x) => x.value === t)?.label ?? t;

/** Types the requester picks from a list the admin writes. */
export const hasOptions = (t: FormFieldType) => t === 'dropdown' || t === 'multi-select' || t === 'radio';

/** Types that take an example inside the empty field. */
export const hasPlaceholder = (t: FormFieldType) => ['text', 'long-text', 'number', 'email', 'phone'].includes(t);

/** Types that take the whole row unless the admin halves them. */
const FULL_BY_DEFAULT: FormFieldType[] = ['long-text', 'radio', 'checkbox', 'date-range', 'file', 'multi-select'];
export const isFullWidth = (f: Pick<FormField, 'type' | 'width'>) =>
  f.type === 'section' || (f.width ? f.width === 'full' : FULL_BY_DEFAULT.includes(f.type));

/** A section heading, not a question: it takes no answer and is not counted as a field. */
export const isSection = (f: Pick<FormField, 'type'>) => f.type === 'section';
/** The fields that ask something, without section headings. Counts and answers use these. */
export const questionFields = <T extends Pick<FormField, 'type'>>(fields: T[]) => fields.filter((f) => !isSection(f));

export type FileKind = 'pdf' | 'word' | 'image';
export type DateRule = 'any' | 'future' | 'past';
/** The icon beside a section heading, from a short set that matches the request drawer's own sections. */
export type SectionIcon = 'details' | 'work' | 'location' | 'access' | 'documents' | 'billing' | 'contact' | 'security';

export interface FormField {
  /** Stable across versions: a request's answers are keyed by it. */
  id: string;
  label: string;
  type: FormFieldType;
  /** Shown under the field. */
  helpText?: string;
  /** Shown inside the empty field: "e.g. PO-48213". */
  placeholder?: string;
  /** Dropdown, multi-select and radio group. */
  options?: string[];
  required: boolean;
  /** Half or full row on the form. Omit for the type's default. */
  width?: 'half' | 'full';
  /** Short and long text: the length allowed. */
  minLength?: number;
  maxLength?: number;
  /** Number: the range allowed. */
  min?: number;
  max?: number;
  /** Date and date range: which days can be picked. */
  dateRule?: DateRule;
  /** File upload: what it takes and how many. */
  fileKinds?: FileKind[];
  maxFiles?: number;
  /** Section: the icon beside its heading. */
  icon?: SectionIcon;
}

/** Asked on every onboarding request, whatever the form. Shown locked in the builder. */
export const ALWAYS_ASKED = ['Identity Type', 'First Name', 'Last Name', 'Work Email', 'Company', 'Start Date', 'End Date', 'Sponsor', 'Justification'];

export type FormVersionStatus = 'active' | 'inactive' | 'draft';

export interface FormVersion {
  id: string;
  number: number;
  /** Version 1, from a prebuilt form. It cannot be edited or deleted. */
  system?: boolean;
  status: FormVersionStatus;
  fields: FormField[];
  author: string;
  createdAt: string;
  updatedAt: string;
  activatedAt?: string;
}

/** One identity type's form. */
export interface OnboardingForm {
  typeId: string;
  /** Newest first. */
  versions: FormVersion[];
}

interface Store {
  version: number;
  /** By identity type id. */
  forms: Record<string, OnboardingForm>;
}

const AUTHOR = 'Amelia Ford';
const hasWindow = () => typeof window !== 'undefined';
const newId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 10)}`;

const CONTRACTOR_FIELDS = {
  agency: { id: 'agency', label: 'Staffing Agency', type: 'text', placeholder: 'e.g. Acme Staffing', required: false },
  po: { id: 'po', label: 'PO Number', type: 'text', placeholder: 'e.g. PO-48213', required: true },
  location: { id: 'location', label: 'Work Location', type: 'dropdown', options: ['Pune', 'Bengaluru', 'Remote'], required: false },
  scope: { id: 'scope', label: 'Access Scope', type: 'long-text', placeholder: 'e.g. Data warehouse, read only', required: false },
} satisfies Record<string, FormField>;

/** A form that comes with the product, for a type's Version 1. */
export interface PrebuiltForm {
  id: string;
  name: string;
  description: string;
  fields: FormField[];
}

/** Asks nothing beyond what every request asks. Version 1 of a type we have no form for. */
export const STANDARD_FORM_ID = 'standard';

export const PREBUILT_FORMS: PrebuiltForm[] = [
  {
    id: STANDARD_FORM_ID,
    name: 'Standard Form',
    description: 'Only what every request asks: name, email, dates, sponsor and justification.',
    fields: [],
  },
  {
    id: 'contractor',
    name: 'Contractor Form',
    description: 'For people hired through a staffing agency for a fixed project.',
    fields: [
      { id: 'sec-engagement', label: 'Engagement', type: 'section', icon: 'work', required: false },
      CONTRACTOR_FIELDS.agency,
      CONTRACTOR_FIELDS.location,
      CONTRACTOR_FIELDS.po,
      { id: 'sec-access', label: 'Access Needed', type: 'section', icon: 'access', required: false },
      CONTRACTOR_FIELDS.scope,
    ],
  },
  {
    id: 'vendor',
    name: 'Vendor Form',
    description: 'For people from a company that supplies a product or service under contract.',
    fields: [
      { id: 'contract', label: 'Vendor Contract ID', type: 'text', placeholder: 'e.g. VC-2207', required: true },
      { id: 'service', label: 'Service Provided', type: 'text', placeholder: 'e.g. Data migration support', required: false },
    ],
  },
  {
    id: 'partner',
    name: 'Partner Form',
    description: 'For people from a partner company who work with your teams.',
    fields: [
      { id: 'program', label: 'Partner Program', type: 'dropdown', options: ['Reseller', 'Technology', 'Support Pilot'], required: false },
    ],
  },
  {
    id: 'auditor',
    name: 'External Auditor Form',
    description: 'For auditors from an outside firm during an audit engagement.',
    fields: [
      { id: 'firm', label: 'Audit Firm', type: 'text', placeholder: 'e.g. Ernst & Young', required: true },
      { id: 'engagement', label: 'Engagement Letter ID', type: 'text', placeholder: 'e.g. EL-2027-04', required: true },
    ],
  },
];

export const getPrebuiltForm = (id: string | undefined): PrebuiltForm =>
  PREBUILT_FORMS.find((f) => f.id === id) ?? PREBUILT_FORMS[0];

/** The prebuilt form whose kind the type's name mentions ("IT Contractor"), or the Standard one. */
export const prebuiltFormFor = (typeName: string): PrebuiltForm =>
  PREBUILT_FORMS.find((f) => f.id !== STANDARD_FORM_ID && typeName.toLowerCase().includes(f.id)) ?? PREBUILT_FORMS[0];

/** Version 1 of a type's form: the prebuilt form as it comes. */
function systemForm(typeId: string, prebuiltId: string | undefined, at = new Date().toISOString(), status: 'draft' | 'active' = 'active'): OnboardingForm {
  const fields = structuredClone(getPrebuiltForm(prebuiltId).fields);
  return {
    typeId,
    versions: [{ id: 'v1', number: 1, system: true, status, fields, author: 'System', createdAt: at, updatedAt: at, activatedAt: status === 'active' ? at : undefined }],
  };
}

function seedStore(): Store {
  const v = (n: number, status: FormVersionStatus, at: string, fields: FormField[]): FormVersion => ({
    id: `v${n}`,
    number: n,
    status,
    fields,
    author: AUTHOR,
    createdAt: at,
    updatedAt: at,
    activatedAt: status === 'draft' ? undefined : at,
  });
  const { agency, po, location, scope } = CONTRACTOR_FIELDS;
  const contractor = systemForm('it-contractor', 'contractor', '2026-08-02T08:15:00.000Z');
  contractor.versions[0].status = 'inactive';
  contractor.versions.unshift(
    v(3, 'active', '2026-12-01T09:00:00.000Z', [agency, location, po, scope]),
    v(2, 'inactive', '2026-10-14T11:30:00.000Z', [agency, { ...location, type: 'text', options: undefined, placeholder: 'e.g. Pune' }, po]),
  );
  const auditor = systemForm('it-auditor', 'auditor', '2026-12-01T09:00:00.000Z');
  auditor.versions.unshift(
    v(2, 'draft', '2026-12-18T15:05:00.000Z', [
      ...auditor.versions[0].fields,
      { id: 'fieldwork', label: 'Fieldwork Ends', type: 'date', required: false },
    ]),
  );
  const asTheyCome = [
    ['it-vendor', 'vendor'],
    ['it-partner', 'partner'],
    ['it-customer', STANDARD_FORM_ID],
  ].map(([typeId, prebuiltId]) => systemForm(typeId, prebuiltId, '2026-12-01T09:00:00.000Z'));
  return { version: SEED_VERSION, forms: Object.fromEntries([contractor, auditor, ...asTheyCome].map((f) => [f.typeId, f])) };
}

function readStore(): Store {
  if (!hasWindow()) return seedStore();
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Store) : null;
    if (!parsed?.forms || parsed.version !== SEED_VERSION) {
      const s = seedStore();
      window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
      return s;
    }
    return parsed;
  } catch {
    return seedStore();
  }
}

function writeStore(store: Store) {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

function mutate(typeId: string, fn: (f: OnboardingForm) => void): OnboardingForm | undefined {
  const store = readStore();
  const form = store.forms[typeId];
  if (!form) return undefined;
  fn(form);
  form.versions.sort((a, b) => b.number - a.number);
  writeStore(store);
  return form;
}

// ---- reading -----------------------------------------------------------------

/** A type's form, or null until one is chosen. */
export const getOnboardingForm = (typeId: string): OnboardingForm | null => readStore().forms[typeId] ?? null;

/** What requests use today. None until the first version is activated; after that there is always one. */
export const activeVersion = (f: OnboardingForm): FormVersion | undefined => f.versions.find((v) => v.status === 'active');
export const draftVersion = (f: OnboardingForm) => f.versions.find((v) => v.status === 'draft');
export const nextVersionNumber = (f: OnboardingForm) => Math.max(0, ...f.versions.map((v) => v.number)) + 1;

/** Why a field is not ready to activate, or null. */
export function fieldProblem(f: FormField): string | null {
  if (isSection(f)) return f.label.trim() ? null : 'Every section needs a heading.';
  if (!f.label.trim()) return 'Every field needs a label.';
  const options = (f.options ?? []).map((o) => o.trim()).filter(Boolean);
  if (hasOptions(f.type) && !options.length) return `Add at least one option to ${f.label}.`;
  if (hasOptions(f.type) && new Set(options.map((o) => o.toLowerCase())).size !== options.length) return `${f.label} has the same option twice.`;
  if (f.minLength != null && f.maxLength != null && f.minLength > f.maxLength) return `${f.label}: the shortest length is above the longest.`;
  if (f.min != null && f.max != null && f.min > f.max) return `${f.label}: the lowest number is above the highest.`;
  return null;
}

/** A new field of a type, with sensible defaults so most need only a label. */
export function newField(type: FormFieldType = 'text'): FormField {
  const label = {
    text: 'Short Text',
    'long-text': 'Long Text',
    number: 'Number',
    email: 'Email',
    phone: 'Phone Number',
    dropdown: 'Dropdown',
    'multi-select': 'Multi-select',
    radio: 'Radio Group',
    checkbox: 'I agree to the terms',
    date: 'Date',
    'date-range': 'Date Range',
    file: 'Attachment',
    section: 'New Section',
  }[type];
  const base: FormField = { id: newId('f'), label, type, required: false };
  if (hasOptions(type)) base.options = ['Option 1', 'Option 2'];
  if (type === 'file') {
    base.fileKinds = ['pdf', 'word', 'image'];
    base.maxFiles = 1;
  }
  return base;
}

/** A copy of a field with its own id, for Duplicate. */
export const copyField = (f: FormField): FormField => ({ ...structuredClone(f), id: newId('f'), label: `${f.label} Copy` });

// ---- writing -----------------------------------------------------------------

/**
 * Starts a new type's form from a prebuilt one: its System version, as a Draft. Choosing again starts
 * over; once a version has been activated the form is left alone, and this returns false.
 */
export function startTypeForm(typeId: string, prebuiltId: string): boolean {
  const store = readStore();
  if (store.forms[typeId]?.versions.some((v) => v.activatedAt)) return false;
  store.forms[typeId] = systemForm(typeId, prebuiltId, undefined, 'draft');
  writeStore(store);
  return true;
}

/** Types saved before forms had a Draft start: their prebuilt form was in use from the first day. */
export function ensureActiveForm(typeId: string, prebuiltId: string) {
  const store = readStore();
  if (store.forms[typeId]) return;
  store.forms[typeId] = systemForm(typeId, prebuiltId);
  writeStore(store);
}

export function deleteOnboardingForm(typeId: string) {
  const store = readStore();
  delete store.forms[typeId];
  writeStore(store);
}

/**
 * Saves the fields as the form's one Draft, opening the next version if there is none yet. The
 * System version never changes: an edit to it while it is the Draft opens the next version too.
 */
export function saveFormDraft(typeId: string, fields: FormField[]) {
  return mutate(typeId, (f) => {
    const now = new Date().toISOString();
    const draft = draftVersion(f);
    if (draft?.system && JSON.stringify(draft.fields) === JSON.stringify(fields)) return;
    if (draft?.system) draft.status = 'inactive';
    if (draft && !draft.system) {
      draft.fields = structuredClone(fields);
      draft.updatedAt = now;
    } else {
      const n = nextVersionNumber(f);
      f.versions.push({ id: `v${n}`, number: n, status: 'draft', fields: structuredClone(fields), author: AUTHOR, createdAt: now, updatedAt: now });
    }
  });
}

/** Makes a Draft or an Inactive version the Active one, as it is. The one before it becomes Inactive. */
export function activateFormVersion(typeId: string, versionId: string) {
  return mutate(typeId, (f) => {
    const target = f.versions.find((v) => v.id === versionId);
    if (!target) return;
    f.versions.forEach((v) => {
      if (v.status === 'active') v.status = 'inactive';
    });
    target.status = 'active';
    target.activatedAt = new Date().toISOString();
  });
}

/**
 * Deletes a Draft or an Inactive version. The Active one and the System one stay. Before anything is
 * activated, deleting the Draft makes the System version the Draft again.
 */
export function deleteFormVersion(typeId: string, versionId: string) {
  return mutate(typeId, (f) => {
    f.versions = f.versions.filter((v) => v.id !== versionId || v.status === 'active' || v.system);
    const system = f.versions.find((v) => v.system);
    if (system && !activeVersion(f) && !draftVersion(f)) system.status = 'draft';
  });
}
