/**
 * Connection events — the API calls IGA makes against an application.
 *
 * One event is one call: what triggers it, which stored credentials it uses,
 * and how to read the answer. Events reference an authorization by id rather
 * than carrying credentials of their own, so rotating a secret in one place
 * fixes every call that uses it.
 *
 * `eventStatus` is derived, never stored: a status you can save is a status that
 * can disagree with the record it describes.
 *
 * Hybrid persistence, same contract as the other stores.
 */
import { catalogApps, appProfileFor } from './seed';

export const EVENT_KINDS = [
  {
    value: 'accounts-fetch',
    label: 'Accounts Fetch',
    direction: 'inbound',
    description: 'Import app accounts from this application into the product.',
  },
  {
    value: 'entitlements-fetch',
    label: 'Entitlements Fetch',
    direction: 'inbound',
    description: 'Import groups and entitlements from this application.',
  },
  {
    value: 'account-create',
    label: 'Account Create',
    direction: 'outbound',
    description: 'Create an account when the product grants access.',
  },
  {
    value: 'account-update',
    label: 'Account Update',
    direction: 'outbound',
    description: 'Update an account when its profile or access changes.',
  },
  {
    value: 'account-delete',
    label: 'Account Delete',
    direction: 'outbound',
    description: 'Disable or delete an account when the product revokes access.',
  },
  {
    value: 'group-create',
    label: 'Group Create',
    direction: 'outbound',
    description: 'Create a group in this application.',
  },
  {
    value: 'group-update',
    label: 'Group Update',
    direction: 'outbound',
    description: 'Update a group in this application.',
  },
  {
    value: 'group-delete',
    label: 'Group Delete',
    direction: 'outbound',
    description: 'Remove a group from this application.',
  },
  {
    value: 'account-entitlement-assignment',
    label: 'Account Entitlement Assignment',
    direction: 'outbound',
    description: 'Grant an entitlement to an account.',
  },
  {
    value: 'account-entitlement-revocation',
    label: 'Account Entitlement Revocation',
    direction: 'outbound',
    description: 'Remove an entitlement from an account.',
  },
] as const;
/**
 * SCIM/UMAPI does not expose HTTP calls. The three resources a SCIM client
 * actually sends — users, groups, and who is in which group — are the whole
 * catalog, unlabeled by direction.
 */
export const SCIM_EVENT_KINDS = [
  { value: 'accounts-fetch', label: 'User Import', description: 'App accounts this application pushes into the product.' },
  { value: 'entitlements-fetch', label: 'Group Import', description: 'Groups this application pushes into the product.' },
  { value: 'group-membership', label: 'Group Membership', description: 'Membership of each imported group.' },
] as const;
export type EventKind =
  | (typeof EVENT_KINDS)[number]['value']
  | (typeof SCIM_EVENT_KINDS)[number]['value'];
export type EventDirection = (typeof EVENT_KINDS)[number]['direction'];

const KIND_ALIASES: Record<string, EventKind> = {
  'user-import': 'accounts-fetch',
  'user-create': 'account-create',
  'user-update': 'account-update',
  'user-deactivate': 'account-delete',
  'group-import': 'group-create',
  'entitlement-import': 'entitlements-fetch',
  // Every event fetches exactly one resource. The combined fetch was retired; its calls
  // were account calls that happened to also return entitlements, so they become that.
  'accounts-entitlements-fetch': 'accounts-fetch',
};

export function eventKindMeta(kind: EventKind) {
  return (
    EVENT_KINDS.find((k) => k.value === kind) ??
    SCIM_EVENT_KINDS.find((k) => k.value === kind) ??
    EVENT_KINDS[0]
  );
}

/** Label on the SCIM event catalog; falls back to the REST name. */
export function scimEventLabel(kind: EventKind): string {
  return SCIM_EVENT_KINDS.find((k) => k.value === kind)?.label ?? eventKindMeta(kind).label;
}

export function normalizeEventKind(kind: string): EventKind {
  if (kind in KIND_ALIASES) return KIND_ALIASES[kind];
  if (EVENT_KINDS.some((k) => k.value === kind)) return kind as EventKind;
  if (SCIM_EVENT_KINDS.some((k) => k.value === kind)) return kind as EventKind;
  return EVENT_KINDS[0].value;
}

export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
export type HttpMethod = (typeof HTTP_METHODS)[number];

export const BODY_TYPES = ['application/json', 'application/x-www-form-urlencoded', 'text/xml'] as const;

/**
 * Attribute mapping — for each field the application expects, where its value
 * comes from on the IGA side.
 *
 * `source` narrows `igaAttribute`: the families hold different things, and
 * offering every attribute in one flat list is how a group attribute ends up
 * mapped to a user field.
 */
export const ATTRIBUTE_SOURCES = [
  { value: 'user-profile', label: 'User Profile' },
  { value: 'custom-user', label: 'Custom User Field' },
  { value: 'group', label: 'Group' },
  { value: 'group-assignment', label: 'Group Assignment' },
  { value: 'system', label: 'System' },
] as const;
export type AttributeSource = (typeof ATTRIBUTE_SOURCES)[number]['value'];

export const IGA_ATTRIBUTES: Record<AttributeSource, { value: string; label: string }[]> = {
  'user-profile': [
    { value: 'firstName', label: 'First Name' },
    { value: 'lastName', label: 'Last Name' },
    { value: 'displayName', label: 'Display Name' },
    { value: 'email', label: 'Email' },
    { value: 'jobTitle', label: 'Job Title' },
    { value: 'department', label: 'Department' },
    { value: 'location', label: 'Location' },
    { value: 'manager', label: 'Manager' },
    { value: 'status', label: 'Status' },
  ],
  'custom-user': [
    { value: 'employeeId', label: 'Employee ID' },
    { value: 'costCentre', label: 'Cost Center' },
    { value: 'division', label: 'Division' },
    { value: 'startDate', label: 'Start Date' },
  ],
  group: [
    { value: 'groupName', label: 'Group Name' },
    { value: 'groupDescription', label: 'Group Description' },
  ],
  'group-assignment': [
    { value: 'memberIds', label: 'Member IDs' },
    { value: 'memberEmails', label: 'Member Emails' },
  ],
  system: [
    { value: 'externalId', label: 'External ID' },
    { value: 'createdAt', label: 'Created At' },
    { value: 'lastSyncedAt', label: 'Last Synced At' },
    { value: 'terminationDate', label: 'Termination Date' },
  ],
};

export const ATTRIBUTE_TYPES = [
  { value: 'predefined', label: 'Predefined' },
  { value: 'custom', label: 'Custom' },
] as const;
export type MappingAttributeType = (typeof ATTRIBUTE_TYPES)[number]['value'];

/** Every catalogued IGA attribute, one list — Predefined rows pick from this. */
export const ALL_IGA_ATTRIBUTES = Object.values(IGA_ATTRIBUTES).flat();
const IGA_ATTRIBUTE_VALUES = new Set(ALL_IGA_ATTRIBUTES.map((a) => a.value));

export function sourceForIgaAttribute(value: string): AttributeSource {
  for (const source of ATTRIBUTE_SOURCES) {
    if (IGA_ATTRIBUTES[source.value].some((a) => a.value === value)) return source.value;
  }
  return 'custom-user';
}

export function attributeTypeOf(m: Pick<AttributeMapping, 'attributeType' | 'igaAttribute'>): MappingAttributeType {
  if (m.attributeType === 'predefined' || m.attributeType === 'custom') return m.attributeType;
  if (m.igaAttribute !== '' && !IGA_ATTRIBUTE_VALUES.has(m.igaAttribute)) return 'custom';
  return 'predefined';
}

/**
 * Attributes that are a date, and so cannot be read without knowing its shape.
 *
 * Every other attribute is a string IGA passes through. A date is a string that has to
 * parse, and an HR system will send 04/03/2026 meaning either the fourth of March or the
 * third of April — guessing produces a leaver date that is silently months wrong, which is
 * the one attribute where being wrong revokes the wrong person's access.
 *
 * `startDate` under custom-user is the obvious next member; it is not here yet because
 * nothing asked for it, and adding a required field to an attribute people already map
 * would make their finished rows incomplete.
 */
const DATE_ATTRIBUTES = new Set(['terminationDate']);

/** Whether this mapping has to declare an incoming date format. */
export const needsDateFormat = (m: Pick<AttributeMapping, 'igaAttribute' | 'expression'>) =>
  m.expression.trim() === '' && DATE_ATTRIBUTES.has(m.igaAttribute);

/**
 * The pattern rendered against one fixed instant, so the reader can see what they typed.
 *
 * Every field of the sample is a different number — March, the 9th, 17:04:05 — so no token
 * can look correct by coincidence. Returns null when the pattern carries no recognisable
 * token at all, which is the case worth saying something about.
 */
const SAMPLE = { yyyy: '2026', yy: '26', MMMM: 'March', MMM: 'Mar', MM: '03', dd: '09', HH: '17', mm: '04', ss: '05' };
const TOKEN = /yyyy|yy|MMMM|MMM|MM|dd|HH|mm|ss/g;

export function formatDateSample(pattern: string): string | null {
  const p = pattern.trim();
  if (p === '' || !TOKEN.test(p)) return null;
  TOKEN.lastIndex = 0;
  return p.replace(TOKEN, (t) => SAMPLE[t as keyof typeof SAMPLE]);
}

export interface AttributeMapping {
  id: string;
  source: AttributeSource;
  /**
   * Predefined picks from the IGA catalog; Custom types a name. Older rows
   * without this field are inferred from whether `igaAttribute` is catalogued.
   */
  attributeType?: MappingAttributeType;
  /** The field name the application expects. */
  applicationField: string;
  /** Which IGA attribute supplies it. Ignored when `expression` is set. */
  igaAttribute: string;
  /** Composes a value from several attributes — supersedes `igaAttribute`. */
  expression: string;
  /**
   * How the source system writes this date — `dd/MM/yyyy`, `yyyy-MM-dd`, and so on. Sync
   * checks the column against it once; a mismatch skips updating this field. Only for
   * `DATE_ATTRIBUTES`; ignored elsewhere.
   */
  dateFormat?: string;
}

/**
 * A row is finished when it names a field, has something to put in it, and — for a date —
 * says how that date is written. A termination date with no format is not a half-finished
 * row, it is a row that will parse wrongly on the first sync.
 */
export const mappingComplete = (m: AttributeMapping) =>
  m.applicationField.trim() !== '' &&
  (m.expression.trim() !== '' || m.igaAttribute !== '') &&
  (!needsDateFormat(m) || (m.dateFormat ?? '').trim() !== '');

export interface ConnectionEvent {
  id: string;
  applicationId: string;
  name: string;
  kind: EventKind;
  /** Which stored authorization this call signs in with. */
  authorizationId: string | null;
  method: HttpMethod;
  url: string;
  headers: string;
  bodyContentType: string;
  body: string;
  // How to read the response.
  successStatusCode: string;
  successMessageKey: string;
  errorMessageKey: string;
  externalIdKey: string;
  priority: number;
  usersKey: string;
  paginate: boolean;
  firstPage: string;
  nextPageKey: string;
  fetchFullRecords: boolean;
  enabled: boolean;
  /** Field-level mapping. The count shown in the table is derived from this. */
  attributes: AttributeMapping[];
  updatedAt: string; // ISO
}

export type EventStatus = 'ready' | 'partial' | 'disabled';

/**
 * What is still missing before this event can run — the same list the status
 * chip is derived from, so the chip and the explanation can never disagree.
 */
export function missingPieces(e: ConnectionEvent): string[] {
  const gaps: string[] = [];
  if (!e.authorizationId) gaps.push('an authorization');
  if (!e.url.trim()) gaps.push('an endpoint');
  if (e.attributes.length === 0) gaps.push('attribute mapping');
  return gaps;
}

export function eventStatus(e: ConnectionEvent): EventStatus {
  if (!e.enabled) return 'disabled';
  return missingPieces(e).length === 0 ? 'ready' : 'partial';
}

export const emptyEvent = (
  applicationId: string,
  kind: EventKind = EVENT_KINDS[0].value,
): Omit<ConnectionEvent, 'id' | 'updatedAt'> => ({
  applicationId,
  name: eventKindMeta(kind).label,
  kind,
  authorizationId: null,
  method: 'GET',
  url: '',
  headers: '',
  bodyContentType: 'application/json',
  body: '{}',
  successStatusCode: '200',
  successMessageKey: '',
  errorMessageKey: '',
  externalIdKey: '',
  priority: 1,
  // Empty, not a guess: a default path reads as configured when it is not. The admin
  // types it from the application's documentation.
  usersKey: '',
  paginate: false,
  firstPage: '1',
  // Empty for the same reason as the records path.
  nextPageKey: '',
  fetchFullRecords: false,
  enabled: true,
  attributes: [],
});

const STORE_KEY = 'iga.connectionEvents.v1';
const SEED_VERSION = 8;

interface Store {
  version?: number;
  events: Record<string, ConnectionEvent>;
}

const hasWindow = () => typeof window !== 'undefined';

/**
 * Applications that already have credentials get a working user import and a
 * half-finished deactivate — so both the ready and partially-configured states
 * are reachable without editing anything. Fixed timestamp, deterministic ids.
 */
/**
 * What a working accounts import has: a nested response read through `data.users`, with
 * the identifier, status and name mapped. Kept apart so the store migration can bring older
 * seeded imports up to it.
 */
const SEEDED_IMPORT = {
  successMessageKey: 'message',
  errorMessageKey: 'error.message',
  externalIdKey: 'id',
  usersKey: 'data.users',
  paginate: true,
  nextPageKey: 'meta.nextPageToken',
  attributes: [
    { id: 'm6', source: 'system' as const, applicationField: 'id', igaAttribute: 'externalId', expression: '' },
    { id: 'm7', source: 'user-profile' as const, applicationField: 'status', igaAttribute: 'status', expression: '' },
    { id: 'm4', source: 'user-profile' as const, applicationField: 'displayName', igaAttribute: 'displayName', expression: '' },
    { id: 'm1', source: 'user-profile' as const, applicationField: 'emails[0].value', igaAttribute: 'email', expression: '' },
    { id: 'm2', source: 'user-profile' as const, applicationField: 'name.givenName', igaAttribute: 'firstName', expression: '' },
    { id: 'm3', source: 'user-profile' as const, applicationField: 'name.familyName', igaAttribute: 'lastName', expression: '' },
    { id: 'm5', source: 'user-profile' as const, applicationField: 'title', igaAttribute: 'jobTitle', expression: '' },
  ],
};

/** OutOfBandTest: inbound fetches mapped wide, and most outbound calls, so revert readiness shows both states. */
export const OOB_TEST_APP_ID = 'app-oob-test';
const OOB_TEST_EVENTS: ConnectionEvent[] = (() => {
  const app = OOB_TEST_APP_ID;
  const base = (kind: EventKind, id: string, method: HttpMethod, url: string, attributes: AttributeMapping[], minute: number): ConnectionEvent => ({
    ...emptyEvent(app, kind),
    id: `evt-${app}-${id}`,
    authorizationId: `auth-${app}`,
    method,
    url: `https://api.outofbandtest.example.com/v2${url}`,
    successMessageKey: 'message',
    errorMessageKey: 'error.message',
    externalIdKey: 'id',
    attributes,
    updatedAt: `2026-07-15T09:${String(minute).padStart(2, '0')}:00.000Z`,
  });
  const m = (id: string, source: AttributeSource, applicationField: string, igaAttribute: string): AttributeMapping => ({ id, source, applicationField, igaAttribute, expression: '' });
  const userFields = [
    m('o2', 'user-profile', 'status', 'status'),
    m('o3', 'user-profile', 'displayName', 'displayName'),
    m('o4', 'user-profile', 'email', 'email'),
    m('o5', 'user-profile', 'firstName', 'firstName'),
    m('o6', 'user-profile', 'lastName', 'lastName'),
    m('o7', 'user-profile', 'title', 'jobTitle'),
    m('o8', 'user-profile', 'department', 'department'),
    m('o9', 'user-profile', 'office', 'location'),
    m('o10', 'user-profile', 'managerEmail', 'manager'),
    m('o11', 'custom-user', 'costCenter', 'costCentre'),
    m('o12', 'custom-user', 'employeeNumber', 'employeeId'),
  ];
  return [
    { ...base('accounts-fetch', 'import', 'GET', '/users', [m('o1', 'system', 'id', 'externalId'), ...userFields], 0), name: 'Accounts Fetch', usersKey: 'data.users', paginate: true, nextPageKey: 'meta.nextPageToken' },
    {
      ...base('entitlements-fetch', 'entitlements', 'GET', '/roles', [m('e1', 'system', 'id', 'externalId'), m('e2', 'group', 'name', 'groupName'), m('e3', 'group', 'description', 'groupDescription'), m('e4', 'group-assignment', 'members[].email', 'memberEmails')], 1),
      name: 'Entitlements Fetch',
      usersKey: 'data.roles',
      paginate: true,
      nextPageKey: 'meta.nextPageToken',
    },
    base('account-create', 'create', 'POST', '/users', userFields, 2),
    base('account-update', 'update', 'PATCH', '/users/{id}', userFields, 3),
    base('account-delete', 'delete', 'DELETE', '/users/{id}', [m('d1', 'system', 'id', 'externalId')], 4),
    base('account-entitlement-assignment', 'assign', 'POST', '/users/{id}/roles', [m('a1', 'system', 'id', 'externalId'), m('a2', 'group', 'roleId', 'groupName')], 5),
    // No revocation and no role delete: those reverts become manual provisioning tasks.
  ];
})();

const seed: ConnectionEvent[] = [
  ...OOB_TEST_EVENTS,
  ...catalogApps
  .filter((app) => app.id !== OOB_TEST_APP_ID && appProfileFor(app.id).authorizationStatus === 'authorized')
  .flatMap((app) => [
    {
      ...emptyEvent(app.id),
      ...SEEDED_IMPORT,
      id: `evt-${app.id}-import`,
      name: 'Accounts Fetch',
      kind: 'accounts-fetch' as const,
      authorizationId: `auth-${app.id}`,
      method: 'GET' as const,
      url: `https://api.${app.id.replace('app-', '')}.example.com/v1/users`,
      updatedAt: '2026-07-28T09:05:00.000Z',
    },
    /*
      The entitlements the seeded sync history brings in ("Entitlement Fetch" runs) need a
      call that reads them. Without it Run sync rightly refused Entitlements — "No fetch
      call is configured" — beside a resources table already holding them.
    */
    {
      ...emptyEvent(app.id),
      id: `evt-${app.id}-entitlements`,
      name: 'Entitlements Fetch',
      kind: 'entitlements-fetch' as const,
      authorizationId: `auth-${app.id}`,
      method: 'GET' as const,
      url: `https://api.${app.id.replace('app-', '')}.example.com/v1/groups`,
      successMessageKey: 'message',
      errorMessageKey: 'error.message',
      externalIdKey: 'id',
      usersKey: 'data.groups',
      paginate: true,
      nextPageKey: 'meta.nextPageToken',
      attributes: [
        { id: 'e1', source: 'system' as const, applicationField: 'id', igaAttribute: 'externalId', expression: '' },
        { id: 'e2', source: 'user-profile' as const, applicationField: 'name', igaAttribute: 'displayName', expression: '' },
      ],
      updatedAt: '2026-07-28T09:05:30.000Z',
    },
    {
      ...emptyEvent(app.id),
      id: `evt-${app.id}-deactivate`,
      name: 'Deactivate leaver',
      kind: 'account-delete' as const,
      authorizationId: `auth-${app.id}`,
      method: 'POST' as const,
      url: '',
      priority: 2,
      updatedAt: '2026-07-28T09:06:00.000Z',
    },
  ]),
];

function seedStore(): Store {
  const events: Record<string, ConnectionEvent> = {};
  for (const e of seed) events[e.id] = structuredClone(e);
  return { version: SEED_VERSION, events };
}

function readStore(): Store {
  if (!hasWindow()) return seedStore();
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) {
      const seeded = seedStore();
      window.localStorage.setItem(STORE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as Store;
    if (!parsed || typeof parsed !== 'object' || !parsed.events) return seedStore();
    if (parsed.version !== SEED_VERSION) {
      // Adds seeded calls a stored copy is missing — v5: the Entitlements fetch.
      for (const e of seed) if (!parsed.events[e.id]) parsed.events[e.id] = structuredClone(e);
      // v6: sentence case. Seeded calls still carrying the old Title Case default take the new
      // name; a name someone typed is left alone.
      // v7: Title Case for names (ADR-0028) — undoes v6's sentence case on seeded and default names.
      for (const e of Object.values(parsed.events)) {
        e.name = e.name.replace(/^(Accounts|Entitlements) fetch(?= \d+$|$)/, (_, w) => `${w} Fetch`);
      }
      // v4: seeded imports take the current seeded shape (nested `data.users` response,
      // identifier, status and name mapped).
      if ((parsed.version ?? 0) < 4) {
        for (const e of seed) {
          if (e.kind === 'accounts-fetch' && parsed.events[e.id]) {
            parsed.events[e.id] = { ...parsed.events[e.id], ...structuredClone(SEEDED_IMPORT) };
          }
        }
      }
      for (const e of Object.values(parsed.events)) {
        e.kind = normalizeEventKind(e.kind);
      }
      parsed.version = SEED_VERSION;
      window.localStorage.setItem(STORE_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    return seedStore();
  }
}

function writeStore(s: Store) {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
}

export function listConnectionEvents(applicationId: string): ConnectionEvent[] {
  return Object.values(readStore().events)
    .filter((e) => e.applicationId === applicationId)
    .sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name));
}

/** The first configured call of this kind for an application, if any. */
export function getConnectionEventByKind(
  applicationId: string,
  kind: EventKind,
): ConnectionEvent | null {
  return listConnectionEvents(applicationId).find((e) => e.kind === kind) ?? null;
}

/** Returns an existing fetch event or creates a disabled stub the mapping UI can save into. */
export function ensureConnectionEventForKind(
  applicationId: string,
  kind: EventKind,
): ConnectionEvent {
  const existing = getConnectionEventByKind(applicationId, kind);
  if (existing) return existing;
  return saveConnectionEvent({
    ...emptyEvent(applicationId, kind),
    name: eventKindMeta(kind).label,
    enabled: false,
  });
}

const makeId = () => `evt-${Math.random().toString(36).slice(2, 10)}`;

export function saveConnectionEvent(
  input: Omit<ConnectionEvent, 'id' | 'updatedAt'> & { id?: string },
): ConnectionEvent {
  const store = readStore();
  const id = input.id ?? makeId();
  const record: ConnectionEvent = { ...input, id, updatedAt: new Date().toISOString() };
  store.events[id] = record;
  writeStore(store);
  return record;
}

/**
 * Saves the API call itself — request, response and advanced settings — as the backend's
 * first call does. The stored attribute mapping is left untouched.
 */
export function saveApiCall(
  input: Omit<ConnectionEvent, 'id' | 'updatedAt' | 'attributes'> & { id?: string },
): ConnectionEvent {
  const existing = input.id ? readStore().events[input.id] : undefined;
  return saveConnectionEvent({ ...input, attributes: existing?.attributes ?? [] });
}

/**
 * Saves the attribute mapping of an API call that already exists, as the backend's second
 * call does. Returns null when the call has not been saved yet.
 */
export function saveAttributeMapping(id: string, attributes: AttributeMapping[]): ConnectionEvent | null {
  const existing = readStore().events[id];
  if (!existing) return null;
  return saveConnectionEvent({ ...existing, attributes });
}

/* ------------------------------------------------------ default mappings */

/**
 * The mapping a SCIM event is auto-filled with when the connection is made — the shipped
 * connector default. A tenant can reset back to it, or promote their own edits to be the
 * default from then on (kept per application + event in localStorage, overriding this).
 */
const SCIM_DEFAULT_MAPPINGS: Partial<Record<EventKind, Omit<AttributeMapping, 'id'>[]>> = {
  'accounts-fetch': [
    { source: 'user-profile', applicationField: 'userName', igaAttribute: 'email', expression: '' },
    { source: 'user-profile', applicationField: 'givenName', igaAttribute: 'firstName', expression: '' },
    { source: 'user-profile', applicationField: 'familyName', igaAttribute: 'lastName', expression: '' },
    { source: 'user-profile', applicationField: 'displayName', igaAttribute: '', expression: '[firstName] + " " + [lastName]' },
    { source: 'user-profile', applicationField: 'title', igaAttribute: 'jobTitle', expression: '' },
    { source: 'system', applicationField: 'externalId', igaAttribute: 'externalId', expression: '' },
  ],
};

/** Fields most user directories and SCIM servers expose — the fallback suggestions. */
const STANDARD_USER_FIELDS = [
  'id',
  'externalId',
  'userName',
  'email',
  'givenName',
  'familyName',
  'displayName',
  'title',
  'department',
  'manager',
  'employeeNumber',
  'phoneNumber',
  'active',
  'status',
  'createdAt',
  'lastLoginAt',
];

export interface AppFieldSuggestion {
  value: string;
  group: string;
  hint?: string;
}

/**
 * App attribute suggestions for a mapping row, in the order a reader trusts them: what
 * the call's response actually returned, then what this application already maps
 * elsewhere, then the connector default, then the standard user fields. Suggestions
 * only — the field still takes anything typed.
 */
export function suggestedAppFields(
  applicationId: string,
  kind?: EventKind,
  detected: { field: string; sample?: string }[] = [],
): AppFieldSuggestion[] {
  const out: AppFieldSuggestion[] = [];
  const seen = new Set<string>();
  const add = (value: string, group: string, hint?: string) => {
    const v = value.trim();
    if (!v || seen.has(v)) return;
    seen.add(v);
    out.push({ value: v, group, hint });
  };
  for (const d of detected) add(d.field, 'Detected in response', d.sample);
  for (const e of listConnectionEvents(applicationId)) {
    for (const m of e.attributes) add(m.applicationField, 'Used in this application', e.name);
  }
  for (const m of (kind && SCIM_DEFAULT_MAPPINGS[kind]) || []) add(m.applicationField, 'Connector default');
  for (const f of STANDARD_USER_FIELDS) add(f, 'Standard user fields');
  return out;
}

const DEFAULTS_KEY = 'iga.scimDefaultMappings.v1';
const defaultsKey = (applicationId: string, kind: EventKind) => `${applicationId}:${kind}`;

function readDefaultOverrides(): Record<string, AttributeMapping[]> {
  if (!hasWindow()) return {};
  try {
    const raw = window.localStorage.getItem(DEFAULTS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, AttributeMapping[]>) : {};
  } catch {
    return {};
  }
}

/** The default mapping for an event — the tenant's promoted default, else the shipped one. */
export function getDefaultMapping(applicationId: string, kind: EventKind): AttributeMapping[] {
  const override = readDefaultOverrides()[defaultsKey(applicationId, kind)];
  const base: (AttributeMapping | Omit<AttributeMapping, 'id'>)[] =
    override ?? SCIM_DEFAULT_MAPPINGS[kind] ?? [];
  // Fresh ids so editor rows stay independent of the stored default.
  return base.map((m, i) => ({ ...m, id: `def-${i}-${Math.random().toString(36).slice(2, 7)}` }));
}

/** Promote a mapping to be this event's default from now on. */
export function setDefaultMapping(
  applicationId: string,
  kind: EventKind,
  attributes: AttributeMapping[],
): void {
  if (!hasWindow()) return;
  const all = readDefaultOverrides();
  all[defaultsKey(applicationId, kind)] = attributes.map((m) => ({ ...m }));
  window.localStorage.setItem(DEFAULTS_KEY, JSON.stringify(all));
}

export function deleteConnectionEvent(id: string): void {
  const store = readStore();
  delete store.events[id];
  writeStore(store);
}
