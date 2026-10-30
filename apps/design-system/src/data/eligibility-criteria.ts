/**
 * Emergency Access eligibility criteria — who may request an emergency profile.
 * Groups are OR'd together; conditions within a group are AND'd. Operator is
 * always Equals.
 */
import { listUsers } from './directory';
import { listBusinessRoles } from './catalog';
import { userIdentities } from './seed';

export type EligibilityAttribute =
  | 'specificUser'
  | 'businessRole'
  | 'location'
  | 'jobTitle'
  | 'department'
  | 'company'
  | 'employeeId'
  | 'username'
  | 'manager'
  | 'costCenter'
  | 'employeeType';

export interface EligibilityCondition {
  id: string;
  attribute?: EligibilityAttribute;
  operator: 'equals';
  value?: string;
}

export interface EligibilityGroup {
  id: string;
  /** Display name; defaults to "Group N" when created. */
  name: string;
  conditions: EligibilityCondition[];
  /** ISO timestamp of last create/update. */
  updatedAt: string;
}

export interface EligibilityAttributeOption {
  value: EligibilityAttribute | string;
  label: string;
  /** Non-selectable section header in the Attribute Select. */
  section?: boolean;
}

let _seq = 0;
function eid(prefix: string): string {
  _seq += 1;
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}${_seq}`;
}

export function newEligibilityCondition(): EligibilityCondition {
  return { id: eid('ec'), operator: 'equals' };
}

export function emptyEligibilityGroup(defaultName = 'Group 1'): EligibilityGroup {
  return {
    id: eid('eg'),
    name: defaultName,
    conditions: [newEligibilityCondition()],
    updatedAt: new Date().toISOString(),
  };
}

/** Stamp `updatedAt` to now — call when persisting create/edit. */
export function touchEligibilityGroup(group: EligibilityGroup): EligibilityGroup {
  return { ...group, updatedAt: new Date().toISOString() };
}

export function isEligibilityConditionValid(c: EligibilityCondition): boolean {
  return Boolean(c.attribute && c.operator === 'equals' && c.value?.trim());
}

export function isEligibilityGroupValid(g: EligibilityGroup): boolean {
  return Boolean(g.name?.trim()) && g.conditions.length > 0 && g.conditions.every(isEligibilityConditionValid);
}

/** Display name for a group, with fallback for legacy groups missing `name`. */
export function eligibilityGroupDisplayName(group: EligibilityGroup, index: number): string {
  return group.name?.trim() || `Group ${index + 1}`;
}

/** Attribute Select options — Specific User / Business Role, then Requester Attributes. */
export const ELIGIBILITY_ATTRIBUTE_OPTIONS: EligibilityAttributeOption[] = [
  { value: 'specificUser', label: 'Specific User' },
  { value: 'businessRole', label: 'Business Role' },
  { value: '__section_requester', label: 'Requester Attributes', section: true },
  { value: 'location', label: 'Location' },
  { value: 'jobTitle', label: 'Job Title' },
  { value: 'department', label: 'Department' },
  { value: 'company', label: 'Company' },
  { value: 'employeeId', label: 'Employee ID' },
  { value: 'username', label: 'Username' },
  { value: 'manager', label: 'Manager' },
  { value: 'costCenter', label: 'Cost Center' },
  { value: 'employeeType', label: 'Employee Type' },
];

/** Selectable (non-section) attribute options for the Attribute dropdown. */
export function eligibilityAttributeSelectOptions(): { value: string; label: string; disabled?: boolean }[] {
  return ELIGIBILITY_ATTRIBUTE_OPTIONS.map((o) => ({
    value: o.value,
    label: o.label,
    disabled: Boolean(o.section),
  }));
}

const ATTR_LABEL: Record<EligibilityAttribute, string> = {
  specificUser: 'Specific user',
  businessRole: 'Business role',
  location: 'Location',
  jobTitle: 'Job title',
  department: 'Department',
  company: 'Company',
  employeeId: 'Employee ID',
  username: 'Username',
  manager: 'Manager',
  costCenter: 'Cost center',
  employeeType: 'Employee type',
};

export function eligibilityAttributeLabel(attr?: EligibilityAttribute): string {
  return attr ? ATTR_LABEL[attr] : 'Attribute';
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

const FIXTURE = {
  location: ['New York', 'London', 'Bangalore', 'Berlin', 'Remote', 'San Francisco'],
  company: ['Acme Corp', 'Acme International', 'Acme Labs'],
  employeeId: ['EMP-1001', 'EMP-1002', 'EMP-1042', 'EMP-2088', 'EMP-3310'],
  username: ['liam.turner', 'marcus.lee', 'priya.sharma', 'bob.smith', 'hana.kim'],
  manager: ['Priya Sharma', 'Hana Kim', 'Emily Davis', 'Marcus Lee', 'Olivia Martin'],
  costCenter: ['CC-100', 'CC-200', 'CC-310', 'CC-450', 'CC-900'],
  employeeType: ['Full-time', 'Contractor', 'Intern', 'Part-time'],
};

/** Value options for a given attribute (id+label for entity picks; plain strings otherwise). */
export function valuesForEligibilityAttribute(
  attribute: EligibilityAttribute | undefined,
): { value: string; label: string }[] {
  if (!attribute) return [];
  if (attribute === 'specificUser') {
    return listUsers().map((u) => ({ value: u.id, label: u.name }));
  }
  if (attribute === 'businessRole') {
    return listBusinessRoles().map((r) => ({ value: r.id, label: r.name }));
  }
  if (attribute === 'department') {
    return uniqueSorted(userIdentities.map((u) => u.department)).map((v) => ({ value: v, label: v }));
  }
  if (attribute === 'jobTitle') {
    return uniqueSorted(userIdentities.map((u) => u.jobTitle)).map((v) => ({ value: v, label: v }));
  }
  const list = FIXTURE[attribute as keyof typeof FIXTURE] ?? [];
  return list.map((v) => ({ value: v, label: v }));
}

/** Resolve a stored value to a display label (entity ids → names). */
export function eligibilityValueLabel(attribute: EligibilityAttribute | undefined, value?: string): string {
  if (!value) return '';
  if (!attribute) return value;
  const hit = valuesForEligibilityAttribute(attribute).find((o) => o.value === value);
  return hit?.label ?? value;
}

/** Chip text, e.g. "Department = Engineering". */
export function eligibilityConditionText(c: EligibilityCondition): string {
  const left = eligibilityAttributeLabel(c.attribute);
  const right = eligibilityValueLabel(c.attribute, c.value) || '…';
  return `${left} = ${right}`;
}

/** Fallback for groups created before `updatedAt` existed (stable demo stamp). */
const LEGACY_UPDATED_AT = '2020-08-12T12:23:00.000Z';

/**
 * Seeded groups, so the populated state of this feature is reachable without
 * building one by hand.
 *
 * Nothing used to seed this, which meant every profile opened on the empty state
 * and the whole populated Eligibility tab — the group cards, the bulk-select bar,
 * the search — could only be seen by walking a drawer with two selects. That is a
 * cost paid by anyone reviewing the screen, not just the person who built it.
 *
 * Two profiles, deliberately different shapes: one group with a single condition,
 * and a profile with two groups where one carries two conditions (an AND) — which
 * is what exercises the card's condition preview and the "matching any group"
 * copy. Timestamps are fixed instants, like every other seed here, so nothing
 * re-renders differently between server and client.
 */
const SEEDED_GROUPS: Record<string, EligibilityGroup[]> = {
  'ea-bitbucket-prod': [
    {
      id: 'eg-bitbucket-1',
      name: 'Platform engineers',
      updatedAt: '2026-07-14T09:20:00.000Z',
      conditions: [{ id: 'ec-bb-1', attribute: 'department', operator: 'equals', value: 'Engineering' }],
    },
  ],
  'ea-github-staging': [
    {
      id: 'eg-github-1',
      name: 'Engineering leads',
      updatedAt: '2026-07-28T15:05:00.000Z',
      conditions: [
        { id: 'ec-gh-1', attribute: 'department', operator: 'equals', value: 'Engineering' },
        { id: 'ec-gh-2', attribute: 'jobTitle', operator: 'equals', value: 'Engineering Manager' },
      ],
    },
    {
      id: 'eg-github-2',
      name: 'IT administrators',
      updatedAt: '2026-08-03T11:40:00.000Z',
      conditions: [{ id: 'ec-gh-3', attribute: 'department', operator: 'equals', value: 'IT' }],
    },
  ],
};

/**
 * In-memory eligibility store keyed by emergency-access profile id.
 *
 * Seeded from `SEEDED_GROUPS` with a deep copy, so an edit in one session cannot
 * reach back and mutate the seed for the next one.
 */
const store = new Map<string, EligibilityGroup[]>(
  Object.entries(SEEDED_GROUPS).map(([id, groups]) => [
    id,
    groups.map((g) => ({ ...g, conditions: g.conditions.map((c) => ({ ...c })) })),
  ]),
);

export function getEligibilityGroups(eaId: string): EligibilityGroup[] {
  const groups = store.get(eaId) ?? [];
  // Migrate legacy groups that predate `name` / `updatedAt`.
  return groups.map((g, i) => ({
    ...g,
    name: g.name?.trim() || `Group ${i + 1}`,
    updatedAt: g.updatedAt || LEGACY_UPDATED_AT,
    conditions: g.conditions.map((c) => ({ ...c })),
  }));
}

export function setEligibilityGroups(eaId: string, groups: EligibilityGroup[]): EligibilityGroup[] {
  const next = groups.map((g, i) => ({
    ...g,
    name: g.name?.trim() || `Group ${i + 1}`,
    updatedAt: g.updatedAt || LEGACY_UPDATED_AT,
    conditions: g.conditions.map((c) => ({ ...c })),
  }));
  store.set(eaId, next);
  return next;
}

// ---- Birthright policies -------------------------------------------------

/**
 * The same groups, deciding who a birthright policy grants to. When a workflow applies the
 * policy, an identity receives its access only if it matches at least one group; a policy with
 * no groups grants to everyone the workflow runs for.
 */
const SEEDED_BIRTHRIGHT_GROUPS: Record<string, EligibilityGroup[]> = {
  // Employees, not everyone: a contractor or intern joining gets none of the employee baseline.
  'br-all-employees': [
    {
      id: 'eg-br-all-1',
      name: 'Full-time employees',
      updatedAt: '2026-06-02T09:00:00.000Z',
      conditions: [{ id: 'ec-br-all-1', attribute: 'employeeType', operator: 'equals', value: 'Full-time' }],
    },
    {
      id: 'eg-br-all-2',
      name: 'Part-time employees',
      updatedAt: '2026-06-02T09:00:00.000Z',
      conditions: [{ id: 'ec-br-all-2', attribute: 'employeeType', operator: 'equals', value: 'Part-time' }],
    },
  ],
  'br-people-ops': [
    {
      id: 'eg-br-people-1',
      name: 'People team',
      updatedAt: '2026-08-01T10:00:00.000Z',
      conditions: [{ id: 'ec-br-people-1', attribute: 'department', operator: 'equals', value: 'People' }],
    },
  ],
  'br-engineering': [
    {
      id: 'eg-br-eng-1',
      name: 'Engineering',
      updatedAt: '2026-07-20T09:00:00.000Z',
      conditions: [{ id: 'ec-br-eng-1', attribute: 'department', operator: 'equals', value: 'Engineering' }],
    },
  ],
  'br-london-office': [
    {
      id: 'eg-br-lon-1',
      name: 'London office',
      updatedAt: '2026-07-24T09:00:00.000Z',
      conditions: [{ id: 'ec-br-lon-1', attribute: 'location', operator: 'equals', value: 'London' }],
    },
  ],
  'br-finance': [
    {
      id: 'eg-br-fin-1',
      name: 'Finance',
      updatedAt: '2026-07-25T09:00:00.000Z',
      conditions: [{ id: 'ec-br-fin-1', attribute: 'department', operator: 'equals', value: 'Finance' }],
    },
  ],
  'br-eng-managers': [
    {
      id: 'eg-br-mgr-1',
      name: 'Engineering managers',
      updatedAt: '2026-07-26T09:00:00.000Z',
      conditions: [
        { id: 'ec-br-mgr-1', attribute: 'department', operator: 'equals', value: 'Engineering' },
        { id: 'ec-br-mgr-2', attribute: 'jobTitle', operator: 'equals', value: 'Engineering Manager' },
      ],
    },
  ],
  'br-analytics-cc310': [
    {
      id: 'eg-br-cc-1',
      name: 'Analytics cost center',
      updatedAt: '2026-07-27T09:00:00.000Z',
      conditions: [{ id: 'ec-br-cc-1', attribute: 'costCenter', operator: 'equals', value: 'CC-310' }],
    },
  ],
  'br-security': [
    {
      id: 'eg-br-sec-1',
      name: 'Security',
      updatedAt: '2026-07-28T09:00:00.000Z',
      conditions: [{ id: 'ec-br-sec-1', attribute: 'department', operator: 'equals', value: 'Security' }],
    },
  ],
  'br-contractor': [
    {
      id: 'eg-br-con-1',
      name: 'Contractors',
      updatedAt: '2026-07-22T14:30:00.000Z',
      conditions: [{ id: 'ec-br-con-1', attribute: 'employeeType', operator: 'equals', value: 'Contractor' }],
    },
  ],
};

const birthrightStore = new Map<string, EligibilityGroup[]>(
  Object.entries(SEEDED_BIRTHRIGHT_GROUPS).map(([id, groups]) => [
    id,
    groups.map((g) => ({ ...g, conditions: g.conditions.map((c) => ({ ...c })) })),
  ]),
);

/** A policy's groups as seeded — what a seeded run was evaluated against. */
export function seededBirthrightEligibility(policyId: string): EligibilityGroup[] {
  return (SEEDED_BIRTHRIGHT_GROUPS[policyId] ?? []).map((g) => ({ ...g, conditions: g.conditions.map((c) => ({ ...c })) }));
}

export function getBirthrightEligibility(policyId: string): EligibilityGroup[] {
  return (birthrightStore.get(policyId) ?? []).map((g) => ({ ...g, conditions: g.conditions.map((c) => ({ ...c })) }));
}

export function setBirthrightEligibility(policyId: string, groups: EligibilityGroup[]): EligibilityGroup[] {
  const next = groups.map((g, i) => ({
    ...g,
    name: g.name?.trim() || `Group ${i + 1}`,
    conditions: g.conditions.map((c) => ({ ...c })),
  }));
  birthrightStore.set(policyId, next);
  return getBirthrightEligibility(policyId);
}

// ---- Evaluation ------------------------------------------------------------

/** What an identity holds for each attribute criteria can read; a missing key means no value. */
export type EligibilityAttributes = Partial<Record<EligibilityAttribute, string>>;

/** One condition as it was checked: what it wanted, what the identity had. */
export interface ConditionCheck {
  attribute: EligibilityAttribute;
  label: string;
  expected: string;
  /** The identity's value, as a label; null when it has none. */
  actual: string | null;
  passed: boolean;
}

export interface GroupCheck {
  group: string;
  matched: boolean;
  conditions: ConditionCheck[];
}

export interface EligibilityResult {
  /** No groups at all: the policy applies to everyone. */
  unrestricted: boolean;
  /** The first group that matched, by name. */
  matchedGroup: string | null;
  groups: GroupCheck[];
  /** Attributes a condition needed that the identity had no value for. */
  missing: EligibilityAttribute[];
}

/**
 * Check an identity against eligibility groups: OR between groups, AND within one, Equals only.
 * `specificUser` compares ids; every other attribute compares the stored value.
 */
export function evaluateEligibility(groups: EligibilityGroup[], attrs: EligibilityAttributes): EligibilityResult {
  const missing = new Set<EligibilityAttribute>();
  const checks: GroupCheck[] = groups.map((g, i) => {
    const conditions = g.conditions
      .filter((c) => c.attribute)
      .map((c) => {
        const attribute = c.attribute!;
        const have = attrs[attribute];
        if (have === undefined) missing.add(attribute);
        return {
          attribute,
          label: eligibilityAttributeLabel(attribute),
          expected: eligibilityValueLabel(attribute, c.value),
          actual: have === undefined ? null : eligibilityValueLabel(attribute, have),
          passed: have !== undefined && have === c.value,
        };
      });
    return { group: eligibilityGroupDisplayName(g, i), matched: conditions.every((c) => c.passed), conditions };
  });
  return {
    unrestricted: groups.length === 0,
    matchedGroup: checks.find((c) => c.matched)?.group ?? null,
    groups: checks,
    missing: [...missing],
  };
}
