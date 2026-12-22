/**
 * External onboarding: the identity types a tenant recognizes, and the requests people make to bring
 * an external person (a contractor, a vendor, a partner) in.
 *
 * An identity type sets how long its people can have access (a default and a maximum, or no limit),
 * whether it can be onboarded from the end-user console, who may do that, and the extra details its
 * request form asks for. A request creates the person as inactive; their sponsor approves it, and the
 * access starts on the start date and ends on the end date.
 *
 * Hybrid persistence: the seed primes an empty store on first visit, then localStorage is the source
 * of truth. Screens call these functions; they never touch storage themselves.
 */
import { userIdentities } from '@/data/seed';
import { CURRENT_END_USER } from '@/data/access-requests';
import { activeFields, activeVersion, getOnboardingForm, type FormField } from '@/data/onboarding-forms';

const STORE_KEY = 'iga.externalOnboarding.v1';
const SEED_VERSION = 2;

export type IdentityClass = 'internal' | 'external';

export interface OnboardingPerson {
  id: string;
  name: string;
  email: string;
  title?: string;
}

export interface IdentityType {
  id: string;
  name: string;
  identityClass: IdentityClass;
  description: string;
  /** No end date: the access lasts until someone removes it. */
  permanent: boolean;
  /** Days of access a request gets when it names no end date. */
  defaultDays: number;
  /** The longest a request can ask for, in days. */
  maxDays: number;
  /** Whether people can be onboarded as this type from the end-user console. */
  onboarding: boolean;
  /** Who may onboard this type. Administrators always can. */
  requesters: OnboardingPerson[];
  /** The onboarding form its requests fill in (its Active version), from the form library. */
  formId: string | null;
  updatedAt: string;
}

export type IdentityTypeDraft = Omit<IdentityType, 'id' | 'updatedAt'>;

export type OnboardingStatus = 'pending' | 'active' | 'rejected' | 'withdrawn';

export interface OnboardingRequest {
  id: string;
  reference: string;
  typeId: string;
  firstName: string;
  lastName: string;
  email: string;
  company: string;
  /** `YYYY-MM-DD` */
  startDate: string;
  /** `YYYY-MM-DD` */
  endDate: string;
  sponsor: OnboardingPerson;
  justification: string;
  /** The form's extra details, by field id. */
  details: Record<string, string>;
  /** The form as it was when the request was made, so later edits never change the request. */
  form?: SubmittedForm;
  requestedBy: OnboardingPerson;
  submittedAt: string;
  status: OnboardingStatus;
  /** When the sponsor approved or rejected it, or the requester withdrew it. */
  decision?: { at: string; by: string; note?: string };
}

export type OnboardingDraft = Omit<OnboardingRequest, 'id' | 'reference' | 'requestedBy' | 'submittedAt' | 'status' | 'decision' | 'form'>;

export interface SubmittedForm {
  formId: string;
  name: string;
  version: number;
  fields: FormField[];
}

/** The fields a type's requests ask for today. */
export const typeFields = (t: IdentityType | undefined): FormField[] => activeFields(t?.formId);

/** The fields a request was filled in against: its own copy, or the type's form today for older requests. */
export function requestFields(r: OnboardingRequest, t: IdentityType | undefined): FormField[] {
  return r.form?.fields ?? typeFields(t);
}

/** A copy of the type's form as it stands, kept on the request. */
export function snapshotForm(t: IdentityType | undefined): SubmittedForm | undefined {
  const form = getOnboardingForm(t?.formId);
  const v = activeVersion(form);
  return form && v ? { formId: form.id, name: form.name, version: v.number, fields: v.fields } : undefined;
}

interface Store {
  version: number;
  types: Record<string, IdentityType>;
  requests: Record<string, OnboardingRequest>;
}

const hasWindow = () => typeof window !== 'undefined';
const DAY = 86400000;

/** The people a picker offers: everyone internal, and the signed-in end user. */
export function onboardingPeople(): OnboardingPerson[] {
  const internal = userIdentities
    .filter((u) => u.kind === 'internal' && u.status === 'active')
    .map((u) => ({ id: u.id, name: u.name, email: u.email, title: u.jobTitle || undefined }));
  return [{ id: CURRENT_END_USER.id, name: CURRENT_END_USER.name, email: CURRENT_END_USER.email, title: CURRENT_END_USER.title }, ...internal];
}

const person = (id: string): OnboardingPerson => onboardingPeople().find((p) => p.id === id)!;

function seedStore(): Store {
  const stamp = '2026-12-01T09:00:00.000Z';
  const types: IdentityType[] = [
    {
      id: 'it-contractor',
      name: 'Contractor',
      identityClass: 'external',
      description: 'People hired through a staffing agency for a fixed project.',
      permanent: false,
      defaultDays: 120,
      maxDays: 180,
      onboarding: true,
      requesters: [person('u-amelia'), person('o-priya'), person('o-marcus')],
      formId: 'form-contractor',
      updatedAt: stamp,
    },
    {
      id: 'it-vendor',
      name: 'Vendor',
      identityClass: 'external',
      description: 'People from a company that supplies a product or service under contract.',
      permanent: false,
      defaultDays: 365,
      maxDays: 730,
      onboarding: true,
      requesters: [person('u-amelia'), person('o-nathan')],
      formId: 'form-vendor',
      updatedAt: stamp,
    },
    {
      id: 'it-partner',
      name: 'Partner',
      identityClass: 'external',
      description: 'People from a partner company who work with your teams.',
      permanent: false,
      defaultDays: 365,
      maxDays: 730,
      onboarding: true,
      requesters: [],
      formId: 'form-partner',
      updatedAt: stamp,
    },
    {
      id: 'it-customer',
      name: 'Customer',
      identityClass: 'external',
      description: 'Customers who sign in to your customer-facing applications.',
      permanent: true,
      defaultDays: 0,
      maxDays: 0,
      onboarding: false,
      requesters: [],
      formId: null,
      updatedAt: stamp,
    },
    {
      id: 'it-employee',
      name: 'Employee',
      identityClass: 'internal',
      description: 'People on the payroll, created from the HR source.',
      permanent: true,
      defaultDays: 0,
      maxDays: 0,
      onboarding: false,
      requesters: [],
      formId: null,
      updatedAt: stamp,
    },
  ];

  const amelia = person('u-amelia');
  const req = (r: Omit<OnboardingRequest, 'requestedBy'> & { requestedBy?: OnboardingPerson }): OnboardingRequest => ({ requestedBy: amelia, ...r });
  const requests: OnboardingRequest[] = [
    req({
      id: 'onb-005',
      reference: 'ONB-005',
      typeId: 'it-contractor',
      firstName: 'Asha',
      lastName: 'Verma',
      email: 'asha.verma@acme-staffing.com',
      company: 'Acme Staffing',
      startDate: '2027-01-05',
      endDate: '2027-04-30',
      sponsor: person('o-catherine'),
      justification: 'The Q1 data migration project needs two more engineers.',
      details: { agency: 'Acme Staffing', location: 'Pune', po: 'PO-48213', scope: 'Data warehouse, read only' },
      submittedAt: '2026-12-21T10:12:00.000Z',
      status: 'pending',
    }),
    req({
      id: 'onb-004',
      reference: 'ONB-004',
      typeId: 'it-contractor',
      firstName: 'David',
      lastName: 'Mathew',
      email: 'david.mathew@acme-staffing.com',
      company: 'Acme Staffing',
      startDate: '2027-01-05',
      endDate: '2027-06-30',
      sponsor: person('o-catherine'),
      justification: 'The Q1 data migration project needs two more engineers.',
      details: { agency: 'Acme Staffing', location: 'Pune', po: 'PO-48214' },
      submittedAt: '2026-12-21T10:20:00.000Z',
      status: 'pending',
    }),
    req({
      id: 'onb-003',
      reference: 'ONB-003',
      typeId: 'it-vendor',
      firstName: 'Jonas',
      lastName: 'Berg',
      email: 'jonas.berg@apex-partners.no',
      company: 'Apex Partners',
      startDate: '2026-12-15',
      endDate: '2027-03-01',
      sponsor: person('o-marcus'),
      justification: 'Platform consulting for the Okta rollout.',
      details: { contract: 'VC-2207', service: 'Okta rollout consulting' },
      submittedAt: '2026-12-09T08:30:00.000Z',
      status: 'rejected',
      decision: { at: '2026-12-10T11:05:00.000Z', by: 'Marcus Lee', note: 'The rollout ends in January. Ask for access until Jan 31 instead.' },
    }),
    req({
      id: 'onb-002',
      reference: 'ONB-002',
      typeId: 'it-vendor',
      firstName: 'Mei',
      lastName: 'Chen',
      email: 'mei.chen@brightpath.io',
      company: 'Brightpath',
      startDate: '2026-11-20',
      endDate: '2027-02-17',
      sponsor: person('o-nathan'),
      justification: 'Data migration support for the Snowflake move.',
      details: { contract: 'VC-2190', service: 'Data migration support' },
      submittedAt: '2026-11-18T14:02:00.000Z',
      status: 'active',
      decision: { at: '2026-11-19T09:40:00.000Z', by: 'Nathan Green' },
    }),
    req({
      id: 'onb-001',
      reference: 'ONB-001',
      typeId: 'it-partner',
      firstName: 'Lena',
      lastName: 'Vogt',
      email: 'lena.vogt@partnerhub.de',
      company: 'PartnerHub',
      startDate: '2026-11-01',
      endDate: '2026-11-02',
      sponsor: person('o-grace'),
      justification: 'Joint support pilot with PartnerHub.',
      details: { program: 'Support Pilot' },
      submittedAt: '2026-10-20T16:22:00.000Z',
      status: 'withdrawn',
      decision: { at: '2026-10-24T10:00:00.000Z', by: 'Amelia Ford', note: 'The pilot was called off.' },
    }),
  ];

  return {
    version: SEED_VERSION,
    types: Object.fromEntries(types.map((t) => [t.id, t])),
    requests: Object.fromEntries(requests.map((r) => [r.id, r])),
  };
}

function readStore(): Store {
  if (!hasWindow()) return seedStore();
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Store) : null;
    if (!parsed?.types || !parsed.requests || parsed.version !== SEED_VERSION) {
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

// ---- identity types --------------------------------------------------------

/** External types first, then internal, each by name. */
export function listIdentityTypes(): IdentityType[] {
  return Object.values(readStore().types).sort(
    (a, b) => (a.identityClass === b.identityClass ? a.name.localeCompare(b.name) : a.identityClass === 'external' ? -1 : 1),
  );
}

export function getIdentityType(id: string): IdentityType | undefined {
  return readStore().types[id];
}

export function identityTypeNameTaken(name: string, exceptId?: string): boolean {
  const n = name.trim().toLowerCase();
  return Object.values(readStore().types).some((t) => t.id !== exceptId && t.name.toLowerCase() === n);
}

export function saveIdentityType(draft: IdentityTypeDraft, id?: string): IdentityType {
  const store = readStore();
  const typeId = id ?? `it-${Math.random().toString(36).slice(2, 10)}`;
  const next: IdentityType = { ...draft, id: typeId, updatedAt: new Date().toISOString() };
  store.types[typeId] = next;
  writeStore(store);
  return next;
}

export function deleteIdentityType(id: string) {
  const store = readStore();
  delete store.types[id];
  writeStore(store);
}

/** How long a type's people can have access: "120 Days, Up to 180" or "No Limit". */
export function accessLengthLabel(t: IdentityType): string {
  if (t.permanent) return 'No Limit';
  return `${t.defaultDays} Days, Up to ${t.maxDays}`;
}

/** The types the signed-in end user may onboard: open for onboarding, with them as a requester. */
export function onboardableTypes(personId = CURRENT_END_USER.id): IdentityType[] {
  return listIdentityTypes().filter((t) => t.onboarding && t.identityClass === 'external' && t.requesters.some((r) => r.id === personId));
}

// ---- onboarding requests -----------------------------------------------------

/** Newest first. */
export function listOnboardingRequests(): OnboardingRequest[] {
  return Object.values(readStore().requests).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export function getOnboardingRequest(id: string): OnboardingRequest | undefined {
  return readStore().requests[id];
}

export function submitOnboardingRequest(draft: OnboardingDraft): OnboardingRequest {
  const store = readStore();
  const n = Object.keys(store.requests).length + 1;
  const reference = `ONB-${String(n).padStart(3, '0')}`;
  const id = `onb-${String(n).padStart(3, '0')}-${Math.random().toString(36).slice(2, 6)}`;
  const me = CURRENT_END_USER;
  const next: OnboardingRequest = {
    ...draft,
    id,
    reference,
    requestedBy: { id: me.id, name: me.name, email: me.email, title: me.title },
    submittedAt: new Date().toISOString(),
    status: 'pending',
    form: snapshotForm(store.types[draft.typeId]),
  };
  store.requests[id] = next;
  writeStore(store);
  return next;
}

export function withdrawOnboardingRequest(id: string, note?: string): OnboardingRequest | undefined {
  const store = readStore();
  const r = store.requests[id];
  if (!r || r.status !== 'pending') return r;
  const next: OnboardingRequest = { ...r, status: 'withdrawn', decision: { at: new Date().toISOString(), by: CURRENT_END_USER.name, note } };
  store.requests[id] = next;
  writeStore(store);
  return next;
}

export const fullName = (r: Pick<OnboardingRequest, 'firstName' | 'lastName'>) => `${r.firstName} ${r.lastName}`.trim();

/** `YYYY-MM-DD`, `n` days after a `YYYY-MM-DD` day. */
export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00.000Z`) + n * DAY).toISOString().slice(0, 10);
}

/** Whole days from one `YYYY-MM-DD` day to another, the end included. */
export function daysSpanned(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00.000Z`) - Date.parse(`${from}T00:00:00.000Z`)) / DAY) + 1;
}
