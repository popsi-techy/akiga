/**
 * External onboarding: the identity types a tenant recognizes, and the requests people make to bring
 * an external person (a contractor, a vendor, a partner) in.
 *
 * An identity type sets how long its people can have access (a default and a maximum, or no limit),
 * whether an end user can onboard its people, who may do that, and which form its requests fill in. A request creates the person as inactive; their sponsor approves it, and the
 * access starts on the start date and ends on the end date.
 *
 * Hybrid persistence: the seed primes an empty store on first visit, then localStorage is the source
 * of truth. Screens call these functions; they never touch storage themselves.
 */
import { userIdentities } from '@/data/seed';
import { CURRENT_END_USER } from '@/data/current-end-user';
import {
  STANDARD_FORM_ID,
  activeVersion,
  deleteOnboardingForm,
  activateFormVersion,
  ensureActiveForm,
  getOnboardingForm,
  type FormField,
} from '@/data/onboarding-forms';

const STORE_KEY = 'iga.externalOnboarding.v1';
const SEED_VERSION = 3;

export type IdentityClass = 'internal' | 'external';

/**
 * Only an Active type can be given to people. A new type open for onboarding is a Draft until it is set
 * up and activated; an Inactive one is closed to new people, and those who have it keep their access.
 */
export type IdentityTypeStatus = 'draft' | 'active' | 'inactive';

export interface OnboardingPerson {
  id: string;
  name: string;
  email: string;
  title?: string;
}

export interface IdentityType {
  id: string;
  name: string;
  status: IdentityTypeStatus;
  identityClass: IdentityClass;
  description: string;
  /** No end date: the access lasts until someone removes it. */
  permanent: boolean;
  /** Days of access a request gets when it names no end date. */
  defaultDays: number;
  /** The longest a request can ask for, in days. */
  maxDays: number;
  /** Whether end users can onboard people as this type. */
  onboarding: boolean;
  /** Who may onboard this type. Administrators always can. */
  requesters: OnboardingPerson[];
  /** The prebuilt form behind Version 1 of its onboarding form. */
  globalFormId: string;
  updatedAt: string;
}

export type IdentityTypeDraft = Omit<IdentityType, 'id' | 'status' | 'updatedAt'>;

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
  decision?: {
    at: string;
    by: string;
    note?: string;
    /** The dates in the request, kept when the sponsor approved different ones. */
    askedFor?: { startDate: string; endDate: string };
  };
}

export type OnboardingDraft = Omit<OnboardingRequest, 'id' | 'reference' | 'requestedBy' | 'submittedAt' | 'status' | 'decision' | 'form'>;

/** The version a request was filled in against, copied. */
export interface SubmittedForm {
  version: number;
  fields: FormField[];
}

/** A type's onboarding form, with every version. Null until one is chosen. */
export const onboardingFormOf = (t: IdentityType) => getOnboardingForm(t.id);

/** The version a type's requests use today, if one is active. */
export function typeForm(t: IdentityType): SubmittedForm | undefined {
  const f = onboardingFormOf(t);
  const v = f && activeVersion(f);
  return v ? { version: v.number, fields: v.fields } : undefined;
}

/** The fields a type's requests ask for today. */
export const typeFields = (t: IdentityType | undefined): FormField[] => ((t && typeForm(t)?.fields) || []);

/** The fields a request was filled in against: its own copy, or the type's form today for older requests. */
export function requestFields(r: OnboardingRequest, t: IdentityType | undefined): FormField[] {
  return r.form?.fields ?? typeFields(t);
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
  const inUse: Omit<IdentityType, 'status'>[] = [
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
      globalFormId: 'contractor',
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
      globalFormId: 'vendor',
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
      globalFormId: 'partner',
      updatedAt: stamp,
    },
    {
      id: 'it-auditor',
      name: 'External Auditor',
      identityClass: 'external',
      description: 'Auditors from an outside firm during an audit engagement.',
      permanent: false,
      defaultDays: 30,
      maxDays: 90,
      onboarding: true,
      requesters: [person('o-priya')],
      globalFormId: 'auditor',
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
      globalFormId: STANDARD_FORM_ID,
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
      globalFormId: STANDARD_FORM_ID,
      updatedAt: stamp,
    },
  ];
  const types = inUse.map<IdentityType>((t) => ({ ...t, status: 'active' }));

  const amelia = person('u-amelia');
  const req = (r: Omit<OnboardingRequest, 'requestedBy'> & { requestedBy?: OnboardingPerson }): OnboardingRequest => {
    // Each keeps the form it was filled in with, like a real one.
    const t = types.find((x) => x.id === r.typeId);
    return { requestedBy: amelia, form: t && typeForm(t), ...r };
  };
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
    // Saved before types had a status: all of them were in use.
    const older = Object.values(parsed.types).filter((t) => !t.status);
    if (older.length) {
      older.forEach((t) => {
        t.status = 'active';
        if (t.identityClass === 'external') ensureActiveForm(t.id, t.globalFormId);
      });
      window.localStorage.setItem(STORE_KEY, JSON.stringify(parsed));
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
  const before = store.types[typeId];
  // A type nobody is onboarded as has nothing to set up. One that needs a form starts as a Draft,
  // also when it was internal until now.
  const isNew = !before || (before.identityClass === 'internal' && draft.identityClass === 'external');
  const setUp = draft.identityClass === 'external' && draft.onboarding;
  const status: IdentityTypeStatus = isNew ? (setUp ? 'draft' : 'active') : before.status === 'draft' && !setUp ? 'active' : before.status;
  const next: IdentityType = { ...draft, id: typeId, status, updatedAt: new Date().toISOString() };
  store.types[typeId] = next;
  writeStore(store);
  return next;
}

export function setIdentityTypeStatus(id: string, status: 'active' | 'inactive') {
  const store = readStore();
  if (!store.types[id]) return;
  store.types[id] = { ...store.types[id], status, updatedAt: new Date().toISOString() };
  writeStore(store);
}

/** Activates a version of its form. A type still being set up becomes Active with it. */
export function activateTypeForm(id: string, versionId: string) {
  activateFormVersion(id, versionId);
  if (readStore().types[id]?.status === 'draft') setIdentityTypeStatus(id, 'active');
}

/** Open for onboarding, with no form for requesters to fill in. */
export const needsForm = (t: IdentityType) => t.identityClass === 'external' && t.onboarding && !typeForm(t);

/** Its onboarding form goes with it. */
export function deleteIdentityType(id: string) {
  deleteOnboardingForm(id);
  const store = readStore();
  delete store.types[id];
  writeStore(store);
}

/** The types the signed-in end user may onboard: active and open for onboarding, with them as a requester. */
export function onboardableTypes(personId = CURRENT_END_USER.id): IdentityType[] {
  return listIdentityTypes().filter((t) => t.status === 'active' && t.onboarding && !needsForm(t) && t.identityClass === 'external' && t.requesters.some((r) => r.id === personId));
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
    form: store.types[draft.typeId] ? typeForm(store.types[draft.typeId]) : undefined,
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

/** Sample requests whose person is already in the directory, so they are not listed twice. */
const ALREADY_IN_DIRECTORY = new Set(['onb-001', 'onb-002', 'onb-003']);

/** The requests that stand for a person of their own: everyone asked for, except withdrawn requests. */
export function onboardedPeople(): OnboardingRequest[] {
  return listOnboardingRequests().filter((r) => r.status !== 'withdrawn' && !ALREADY_IN_DIRECTORY.has(r.id));
}

/**
 * The sponsor's decision, saved on the request so the requester sees it. Without dates, an approval keeps
 * the requested ones. False when the request is no longer waiting.
 */
export function decideOnboardingRequest(
  id: string,
  decision: 'approved' | 'rejected',
  opts: { startsOn?: string; endsOn?: string; note?: string } = {},
): boolean {
  const store = readStore();
  const r = store.requests[id];
  if (!r || r.status !== 'pending') return false;
  const approved = decision === 'approved';
  const startDate = (approved && opts.startsOn) || r.startDate;
  const endDate = (approved && opts.endsOn) || r.endDate;
  const changed = startDate !== r.startDate || endDate !== r.endDate;
  store.requests[id] = {
    ...r,
    startDate,
    endDate,
    status: approved ? 'active' : 'rejected',
    decision: {
      at: new Date().toISOString(),
      by: r.sponsor.name,
      note: opts.note,
      ...(changed ? { askedFor: { startDate: r.startDate, endDate: r.endDate } } : {}),
    },
  };
  writeStore(store);
  return true;
}

/** A new sponsor takes over the request, so a waiting one names the right person. */
export function setOnboardingSponsor(id: string, sponsorId: string) {
  const store = readStore();
  const r = store.requests[id];
  const sponsor = onboardingPeople().find((p) => p.id === sponsorId);
  if (!r || !sponsor) return;
  store.requests[id] = { ...r, sponsor };
  writeStore(store);
}

/** The last day access can end when it starts on `start`, or undefined when the type sets no limit. */
export function latestEndDate(typeId: string, start: string): string | undefined {
  const t = getIdentityType(typeId);
  return t && !t.permanent && start ? addDays(start, t.maxDays - 1) : undefined;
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
