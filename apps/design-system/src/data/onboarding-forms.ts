/**
 * Onboarding forms: the extra details a request to onboard an external person asks for, kept in
 * one library so one form can serve several identity types and change without editing each type.
 *
 * A form has versions. Exactly one can be Active: it is what requesters fill in. Changes go into a
 * single Draft (the next version number) and reach requesters only once it is published, which
 * makes the old Active version Inactive. A submitted request keeps a copy of the fields it was
 * filled in against, so changing or removing a field never changes an old request.
 *
 * Hybrid persistence, as everywhere: the seed primes an empty store, then localStorage rules.
 */

const STORE_KEY = 'iga.onboardingForms.v1';
const SEED_VERSION = 1;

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
  status: FormVersionStatus;
  fields: FormField[];
  author: string;
  createdAt: string;
  updatedAt: string;
  activatedAt?: string;
}

export interface OnboardingForm {
  id: string;
  name: string;
  description: string;
  /** Newest first. */
  versions: FormVersion[];
  createdAt: string;
  updatedAt: string;
}

interface Store {
  version: number;
  forms: Record<string, OnboardingForm>;
}

const AUTHOR = 'Amelia Ford';
const hasWindow = () => typeof window !== 'undefined';
const newId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 10)}`;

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
  const agency: FormField = { id: 'agency', label: 'Staffing Agency', type: 'text', placeholder: 'e.g. Acme Staffing', required: false };
  const po: FormField = { id: 'po', label: 'PO Number', type: 'text', placeholder: 'e.g. PO-48213', required: true };
  const location: FormField = {
    id: 'location',
    label: 'Work Location',
    type: 'dropdown',
    options: ['Pune', 'Bengaluru', 'Remote'],
    required: false,
  };
  const scope: FormField = {
    id: 'scope',
    label: 'Access Scope',
    type: 'long-text',
    placeholder: 'e.g. Data warehouse, read only',
    required: false,
  };
  const forms: OnboardingForm[] = [
    {
      id: 'form-contractor',
      name: 'Contractor Onboarding',
      description: 'For people hired through a staffing agency for a fixed project.',
      versions: [
        v(3, 'active', '2026-12-01T09:00:00.000Z', [agency, location, po, scope]),
        v(2, 'inactive', '2026-10-14T11:30:00.000Z', [agency, { ...location, type: 'text', options: undefined, placeholder: 'e.g. Pune' }, po]),
        v(1, 'inactive', '2026-08-02T08:15:00.000Z', [agency, po]),
      ],
      createdAt: '2026-08-02T08:15:00.000Z',
      updatedAt: '2026-12-01T09:00:00.000Z',
    },
    {
      id: 'form-vendor',
      name: 'Vendor Onboarding',
      description: 'For people from a company that supplies a product or service under contract.',
      versions: [
        v(1, 'active', '2026-09-10T10:00:00.000Z', [
          { id: 'contract', label: 'Vendor Contract ID', type: 'text', placeholder: 'e.g. VC-2207', required: true },
          { id: 'service', label: 'Service Provided', type: 'text', placeholder: 'e.g. Data migration support', required: false },
        ]),
      ],
      createdAt: '2026-09-10T10:00:00.000Z',
      updatedAt: '2026-09-10T10:00:00.000Z',
    },
    {
      id: 'form-partner',
      name: 'Partner Onboarding',
      description: 'For people from a partner company who work with your teams.',
      versions: [
        v(1, 'active', '2026-09-22T13:40:00.000Z', [
          { id: 'program', label: 'Partner Program', type: 'dropdown', options: ['Reseller', 'Technology', 'Support Pilot'], required: false },
        ]),
      ],
      createdAt: '2026-09-22T13:40:00.000Z',
      updatedAt: '2026-09-22T13:40:00.000Z',
    },
    {
      id: 'form-auditor',
      name: 'External Auditor Onboarding',
      description: 'For auditors from an outside firm during an audit engagement.',
      versions: [
        v(1, 'draft', '2026-12-18T15:05:00.000Z', [
          { id: 'firm', label: 'Audit Firm', type: 'text', placeholder: 'e.g. Ernst & Young', required: true },
          { id: 'engagement', label: 'Engagement Letter ID', type: 'text', placeholder: 'e.g. EL-2027-04', required: true },
          { id: 'fieldwork', label: 'Fieldwork Ends', type: 'date', required: false },
        ]),
      ],
      createdAt: '2026-12-18T15:05:00.000Z',
      updatedAt: '2026-12-18T15:05:00.000Z',
    },
  ];
  return { version: SEED_VERSION, forms: Object.fromEntries(forms.map((f) => [f.id, f])) };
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
    // The seeded Work Location once had help text the form does not need. Drop it from stores
    // saved before, without resetting forms people made.
    let changed = false;
    Object.values(parsed.forms).forEach((f) =>
      f.versions.forEach((ver) =>
        ver.fields.forEach((fl) => {
          if (
            (fl.id === 'location' && fl.helpText === 'Where they will work from.') ||
            (fl.id === 'scope' && fl.helpText === 'The systems and level of access the work needs.')
          ) {
            delete fl.helpText;
            changed = true;
          }
        }),
      ),
    );
    if (changed) window.localStorage.setItem(STORE_KEY, JSON.stringify(parsed));
    return parsed;
  } catch {
    return seedStore();
  }
}

function writeStore(store: Store) {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

function mutate(formId: string, fn: (f: OnboardingForm) => void): OnboardingForm | undefined {
  const store = readStore();
  const form = store.forms[formId];
  if (!form) return undefined;
  fn(form);
  form.versions.sort((a, b) => b.number - a.number);
  form.updatedAt = new Date().toISOString();
  writeStore(store);
  return form;
}

// ---- reading -----------------------------------------------------------------

export function listOnboardingForms(): OnboardingForm[] {
  return Object.values(readStore().forms).sort((a, b) => a.name.localeCompare(b.name));
}

export function getOnboardingForm(id: string | null | undefined): OnboardingForm | undefined {
  return id ? readStore().forms[id] : undefined;
}

export const activeVersion = (f: OnboardingForm | undefined) => f?.versions.find((v) => v.status === 'active');
export const draftVersion = (f: OnboardingForm | undefined) => f?.versions.find((v) => v.status === 'draft');
export const nextVersionNumber = (f: OnboardingForm) => Math.max(0, ...f.versions.map((v) => v.number)) + 1;

/** What requesters fill in today: the Active version's fields, or none. */
export function activeFields(formId: string | null | undefined): FormField[] {
  return activeVersion(getOnboardingForm(formId))?.fields ?? [];
}

export function formNameTaken(name: string, exceptId?: string): boolean {
  const n = name.trim().toLowerCase();
  return Object.values(readStore().forms).some((f) => f.id !== exceptId && f.name.toLowerCase() === n);
}

/** Why a field is not ready to publish, or null. */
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

/** A new form, starting empty or from a copy of another form's latest fields. Its first version is a draft. */
export function createOnboardingForm(input: { name: string; description: string; fields?: FormField[] }): OnboardingForm {
  const store = readStore();
  const fields = input.fields ?? [];
  const now = new Date().toISOString();
  const form: OnboardingForm = {
    id: newId('form'),
    name: input.name.trim(),
    description: input.description.trim(),
    versions: [{ id: 'v1', number: 1, status: 'draft', fields: structuredClone(fields), author: AUTHOR, createdAt: now, updatedAt: now }],
    createdAt: now,
    updatedAt: now,
  };
  store.forms[form.id] = form;
  writeStore(store);
  return form;
}

export function updateFormDetails(id: string, details: { name: string; description: string }) {
  return mutate(id, (f) => {
    f.name = details.name.trim();
    f.description = details.description.trim();
  });
}

export function deleteOnboardingForm(id: string) {
  const store = readStore();
  delete store.forms[id];
  writeStore(store);
}

/** Saves the fields as the form's one Draft, opening the next version if there is none yet. */
export function saveFormDraft(formId: string, fields: FormField[]) {
  return mutate(formId, (f) => {
    const now = new Date().toISOString();
    const draft = draftVersion(f);
    if (draft) {
      draft.fields = structuredClone(fields);
      draft.updatedAt = now;
    } else {
      const n = nextVersionNumber(f);
      f.versions.push({ id: `v${n}`, number: n, status: 'draft', fields: structuredClone(fields), author: AUTHOR, createdAt: now, updatedAt: now });
    }
  });
}

/** Publishes the Draft: it becomes Active and the old Active version Inactive. */
export function publishFormDraft(formId: string) {
  return mutate(formId, (f) => {
    const draft = draftVersion(f);
    if (!draft) return;
    const now = new Date().toISOString();
    f.versions.forEach((v) => {
      if (v.status === 'active') v.status = 'inactive';
    });
    draft.status = 'active';
    draft.activatedAt = now;
    draft.updatedAt = now;
  });
}

/** Makes an Inactive version Active again as it was, without a new version. */
export function reactivateFormVersion(formId: string, versionId: string) {
  return mutate(formId, (f) => {
    const target = f.versions.find((v) => v.id === versionId);
    if (!target || target.status !== 'inactive') return;
    f.versions.forEach((v) => {
      if (v.status === 'active') v.status = 'inactive';
    });
    target.status = 'active';
    target.activatedAt = new Date().toISOString();
  });
}

/** Deletes a Draft or an Inactive version. The Active one stays. */
export function deleteFormVersion(formId: string, versionId: string) {
  return mutate(formId, (f) => {
    f.versions = f.versions.filter((v) => v.id !== versionId || v.status === 'active');
  });
}

/** Starting points on the Create Form page. A template only fills in the first draft's fields. */
export interface FormTemplate {
  id: string;
  name: string;
  summary: string;
  audience: string;
  fields: FormField[];
}

export const FORM_TEMPLATES: FormTemplate[] = [
  {
    id: 'tpl-contractor',
    name: 'Contractor Onboarding',
    summary: 'For people hired through a staffing agency for a fixed project.',
    audience: 'Contractor',
    fields: [
      { id: 'sec-engagement', label: 'Engagement', type: 'section', icon: 'work', required: false },
      { id: 'agency', label: 'Staffing Agency', type: 'text', placeholder: 'e.g. Acme Staffing', required: false },
      { id: 'location', label: 'Work Location', type: 'dropdown', options: ['Pune', 'Bengaluru', 'Remote'], required: false },
      { id: 'po', label: 'PO Number', type: 'text', placeholder: 'e.g. PO-48213', required: true },
      { id: 'sec-access', label: 'Access Needed', type: 'section', icon: 'access', required: false },
      {
        id: 'scope',
        label: 'Access Scope',
        type: 'long-text',
        placeholder: 'e.g. Data warehouse, read only',
        required: false,
      },
    ],
  },
];
