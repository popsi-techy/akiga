/**
 * Governance Analytics V2 — the report model, its section catalogue, and the store.
 *
 * ## What changed from V1, and why
 *
 * V1 configured a report as *scope + filters + plots + sections*: four axes, three of
 * which were global. A reader adding "risk above 75" could not say whether it applied to
 * the permissions table, the charts, or everything — so the answer was "everything", and a
 * filter that belonged to one table silently rewrote the rest of the document.
 *
 * V2 moves configuration **into the section**. A report is four decisions —
 * name, description, *what part of the organisation*, *what period* — and then a list of
 * sections, each of which brings its own columns, its own filters and its own charts. The
 * two organisation-and-period answers are the only things that apply to the whole
 * document, which is exactly the pair a reader would expect to.
 *
 * ## The catalogue is data, not code
 *
 * A section is declared here — its key, its columns, the filters it offers, the charts it
 * draws — and rendered generically. Adding a section is an entry in `SECTION_CATALOGUE`,
 * not a new component, and the configuration screen and the edit dock both pick it up
 * without being told. Overview is the exception that looks at its siblings: it recaps
 * every other included section rather than reading the Directory itself.
 */

import { formatDate } from '@/lib/datetime';

const STORE_KEY = 'iga.governance-analytics-v2.v1';
const SEED_VERSION = 2;

// ---- organisation ------------------------------------------------------

/**
 * What part of the organisation the report is about.
 *
 * `entire` carries no value; the rest name one. Kept as a discriminated pair rather than a
 * free-text scope so a report can never claim to be about a department that does not exist.
 */
export type OrganizationScope = 'entire' | 'department' | 'application' | 'governanceTeam';

export const ORGANIZATION_LABEL: Record<OrganizationScope, string> = {
  entire: 'By organization',
  department: 'By department',
  application: 'By application',
  governanceTeam: 'By governance team',
};

export interface ReportOrganization {
  scope: OrganizationScope;
  /** Empty for `entire`, required for the rest. */
  value: string;
}

/**
 * The same four scopes as nouns.
 *
 * `ORGANIZATION_LABEL` is written for a picker ("By department"), and stripping the "By "
 * off it leaves a lowercase noun mid-sentence — "department: Engineering". A label that
 * reads correctly in a menu and one that reads correctly in a column are two strings, so
 * they are two records.
 */
export const ORGANIZATION_NOUN: Record<OrganizationScope, string> = {
  entire: 'Organization',
  department: 'Department',
  application: 'Application',
  governanceTeam: 'Governance team',
};

/** The one value an organisation-wide scope can take. */
export const WHOLE_ORGANISATION = 'Whole organization';

export function describeOrganization(org: ReportOrganization): string {
  if (org.scope === 'entire') return WHOLE_ORGANISATION;
  return org.value ? `${ORGANIZATION_NOUN[org.scope]}: ${org.value}` : ORGANIZATION_LABEL[org.scope];
}

// ---- timeline ----------------------------------------------------------

/**
 * The period the report covers.
 *
 * A fixed list rather than a date range picker: governance reporting runs on the
 * organisation's own calendar, and a reader asked for "Q1 2026" should not have to know
 * which two dates that is — nor should two readers disagree about it.
 */
export interface TimelineOption {
  id: string;
  label: string;
  /** The plain-English span, printed under the report title. */
  covers: string;
}

/** A fixed period, in the house date format (lib/datetime) — never a hand-typed date. */
const span = (start: string, end: string) => `${formatDate(start)} – ${formatDate(end)}`;

export const TIMELINE_OPTIONS: TimelineOption[] = [
  { id: 'fy-2026', label: 'Financial Year 2026', covers: span('2026-04-01', '2027-03-31') },
  { id: 'fy-2025', label: 'Financial Year 2025', covers: span('2025-04-01', '2026-03-31') },
  { id: 'q1-2026', label: 'Quarter 1, 2026', covers: span('2026-04-01', '2026-06-30') },
  { id: 'q2-2026', label: 'Quarter 2, 2026', covers: span('2026-07-01', '2026-09-30') },
  { id: 'q3-2026', label: 'Quarter 3, 2026', covers: span('2026-10-01', '2026-12-31') },
  { id: 'last-90', label: 'Last 90 Days', covers: 'Rolling, from the day the report runs' },
  { id: 'all-time', label: 'All Time', covers: 'Everything on record' },
];

export const timelineById = (id: string) => TIMELINE_OPTIONS.find((t) => t.id === id) ?? null;

// ---- the section catalogue --------------------------------------------

/**
 * `Identity` and `Governance` name template-gallery rows; the rest group catalogue
 * sections. One union because both are read as the overline above a group.
 */
export type SectionCategory =
  | 'Report'
  | 'Access'
  | 'Identities'
  | 'Resources'
  | 'Roles'
  | 'Access certification'
  | 'Policies'
  | 'Identity'
  | 'Governance';

/** The recap that opens a report — not a Directory table of its own. */
export const OVERVIEW_SECTION_ID = 'overview';

/** What needs attention, read off the other included sections — sits under Overview. */
export const INSIGHTS_SECTION_ID = 'insights';

/**
 * Sections that open the document in a fixed order and cannot be moved: Overview (the
 * numbers), then Insights (what the numbers mean). Both look at their siblings rather
 * than at the Directory, so they have to come before the sections they summarise.
 */
export const PINNED_SECTION_IDS = [OVERVIEW_SECTION_ID, INSIGHTS_SECTION_ID] as const;
export const isPinnedSection = (id: string) => (PINNED_SECTION_IDS as readonly string[]).includes(id);

/** One filter a section offers. `values[0]` is the default and always means "no filter". */
export interface SectionFilterDef {
  id: string;
  label: string;
  values: string[];
  /** Values come from the tenant rather than this file — applications, SoD policies, reviewers. */
  dynamic?: SectionFilterSource;
  /**
   * What the "no filter" option reads as — "All types", "Any status" — when a bare "All"
   * would not say what it is all of. The stored value stays `values[0]`.
   */
  allLabel?: string;
  /**
   * Several values at once. Stored as one string so a saved report keeps its shape:
   * `values[0]` ("All") when nothing is chosen, otherwise the choices joined by
   * {@link MULTI_SEPARATOR} — which also reads correctly in the filter summary.
   */
  multiple?: boolean;
}

export const MULTI_SEPARATOR = ', ';

export type SectionFilterSource =
  | 'applications'
  | 'appTypes'
  | 'departments'
  | 'locations'
  | 'managers'
  | 'sodPolicies'
  | 'reviewers';

export interface SectionColumnDef {
  id: string;
  header: string;
  /**
   * `num` and `risk` are right-aligned; `risk` renders through `RiskScoreChip`, `status`
   * through `StatusChip`. `owner` is a name that reads as a gap when it is "Nobody".
   */
  /**
   * `person`: avatar, name and email — the row carries the email under `<id>Email`.
   * `list`: several names joined by ", " — shown as the first name and `+n`, exported in full.
   * `severity`: a level with no score (Critical/High/Medium/Low) — an SoD policy's severity.
   */
  type: 'text' | 'num' | 'risk' | 'status' | 'owner' | 'person' | 'list' | 'severity';
  /**
   * Fixed width in px. Set it on a wide table so a name-and-email cell is not squeezed to
   * an ellipsis; when the widths outgrow the section the table scrolls sideways instead.
   */
  width?: number;
}

/** The filter every risk-scored section offers, in the same words everywhere. */
const RISK_LEVEL_FILTER: SectionFilterDef = {
  id: 'risk',
  label: 'Risk Level',
  values: ['All', 'Critical', 'High', 'Medium', 'Low'],
  allLabel: 'All risk levels',
  multiple: true,
};

const ROLE_TYPE_FILTER: SectionFilterDef = {
  id: 'roleType',
  label: 'Role Type',
  values: ['All', 'Business role', 'Technical role'],
};

/** Status of a catalogue entity (entitlement, role): in use, or kept but no longer granted. */
const ENTITY_STATUS_FILTER: SectionFilterDef = {
  id: 'status',
  label: 'Status',
  values: ['All', 'Active', 'Inactive'],
  allLabel: 'Any status',
  multiple: true,
};

/** Status of a policy — the same three states on approval, birthright and SoD policies. */
const POLICY_STATUS_FILTER: SectionFilterDef = {
  id: 'status',
  label: 'Status',
  values: ['All', 'Active', 'Inactive', 'Draft'],
  allLabel: 'Any status',
  multiple: true,
};

/** The one Ownership filter — every section that filters by owner uses this, same words. */
const OWNER_FILTER: SectionFilterDef = {
  id: 'owner',
  label: 'Ownership',
  values: ['All', 'Owned', 'No owner'],
  allLabel: 'Any ownership',
};

export interface SectionChartDef {
  id: string;
  title: string;
  shape: 'donut' | 'bar';
}

export interface SectionDef {
  id: string;
  category: SectionCategory;
  /** The reader-facing name — plain English, not the key. */
  title: string;
  description: string;
  columns: SectionColumnDef[];
  filters: SectionFilterDef[];
  charts: SectionChartDef[];
  /** What one row is, singular then plural — the section's summary line counts in it. */
  rowNoun: [string, string];
  /**
   * The fixed line under the section's title in a report — what the section is, in about
   * fourteen words, so every header carries the same weight. Not the tooltip `description`.
   */
  subtitle: string;
  /** Whether a new report includes it without being asked. */
  defaultOn: boolean;
}

/**
 * The sections V2 ships with.
 *
 * Overview sits first and default-on: it recaps every other included section. The Access
 * blocks carry the columns, filters and charts the specification names. Titles are
 * plain English — "All Entitlements", not "high-risk-entitlements" — because the key is
 * for the URL and the store, and the reader of a governance report is not reading keys.
 */
export const SECTION_CATALOGUE: SectionDef[] = [
  {
    id: OVERVIEW_SECTION_ID,
    category: 'Report',
    title: 'Overview',
    subtitle: 'Headline metrics for this report, summarizing its overall governance posture across all included sections.',
    rowNoun: ['figure', 'figures'],
    description:
      'Key figures from every section included in the report, for the selected scope and date range.',
    columns: [],
    filters: [],
    charts: [],
    defaultOn: true,
  },
  {
    id: INSIGHTS_SECTION_ID,
    category: 'Report',
    title: 'Insights',
    subtitle: 'Findings from included sections, ranked by severity so the most critical risks appear first.',
    rowNoun: ['insight', 'insights'],
    description:
      'Findings from the included sections, listed by severity: critical first, then those that need attention, then healthy areas.',
    columns: [],
    filters: [],
    charts: [],
    defaultOn: true,
  },
  {
    id: 'identity-overview',
    category: 'Identities',
    title: 'User Identity',
    subtitle: 'All user identities in scope, whether each is active, and the volume of access they hold.',
    rowNoun: ['user identity', 'user identities'],
    description: 'All user identities in scope, with their status and how many app accounts and roles each holds.',
    columns: [
      { id: 'person', header: 'User Identity', type: 'person' },
      { id: 'status', header: 'Status', type: 'status' },
      { id: 'accounts', header: 'App Accounts', type: 'num' },
      { id: 'technicalRoles', header: 'Technical Roles', type: 'num' },
      { id: 'businessRoles', header: 'Business Roles', type: 'num' },
    ],
    filters: [
      { id: 'status', label: 'Status', values: ['All', 'Active', 'Inactive'], allLabel: 'Any status' },
      { id: 'department', label: 'Department', values: ['All'], dynamic: 'departments', allLabel: 'All departments', multiple: true },
      { id: 'location', label: 'Location', values: ['All'], dynamic: 'locations', allLabel: 'All locations', multiple: true },
    ],
    charts: [
      { id: 'by-status', title: 'User Identities by Status', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'manager-reports',
    category: 'Identities',
    title: 'Manager Reports',
    subtitle: 'Each manager with the employees who report to them, and the department and status of each report.',
    rowNoun: ['direct report', 'direct reports'],
    description: 'Managers and their direct reports, with each report\u2019s department and status.',
    columns: [
      // The manager's department and status first, then the direct report's status — each
      // header says whose it is.
      { id: 'manager', header: 'Manager', type: 'person' },
      { id: 'department', header: 'Manager Department', type: 'text' },
      { id: 'managerStatus', header: 'Manager Status', type: 'status' },
      { id: 'person', header: 'Direct Report', type: 'person' },
      { id: 'status', header: 'Direct Report Status', type: 'status' },
    ],
    filters: [
      { id: 'manager', label: 'Manager', values: ['All'], dynamic: 'managers', allLabel: 'All managers', multiple: true },
      { id: 'department', label: 'Manager Department', values: ['All'], dynamic: 'departments', allLabel: 'All departments', multiple: true },
      // Same split as User Identity's Status: Inactive is everyone who is not active.
      { id: 'identityStatus', label: 'User Identity Status', values: ['All', 'Active', 'Inactive'], allLabel: 'Any status' },
    ],
    charts: [
      { id: 'by-manager', title: 'Direct Reports per Manager', shape: 'bar' },
      { id: 'by-status', title: 'Direct Reports by Status', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'application-overview',
    category: 'Resources',
    title: 'Applications',
    subtitle: 'All applications in scope with their owners, accounts and entitlements, showing where ownership is missing.',
    rowNoun: ['application', 'applications'],
    description: 'All applications in scope, with their owners, accounts and entitlements.',
    columns: [
      // Pixel widths on every column, so a nine-column section scrolls instead of
      // crushing the headers into each other.
      { id: 'app', header: 'Application', type: 'text', width: 180 },
      // Same facts, same words, as the Applications directory: type, how it was
      // found, whether IGA may act on it, and when the connector last looked.
      { id: 'appType', header: 'App Type', type: 'text', width: 150 },
      { id: 'discoverySource', header: 'Discovery Source', type: 'status', width: 156 },
      { id: 'authorization', header: 'Authorization Status', type: 'status', width: 176 },
      { id: 'lastSynced', header: 'Last Synced', type: 'text', width: 188 },
      { id: 'people', header: 'Accounts', type: 'num', width: 100 },
      { id: 'permissions', header: 'Entitlements', type: 'num', width: 124 },
      { id: 'owners', header: 'Individual Owners', type: 'list', width: 160 },
      { id: 'teams', header: 'Governance Teams', type: 'list', width: 168 },
    ],
    filters: [
      { id: 'appType', label: 'Application Type', values: ['All'], dynamic: 'appTypes', allLabel: 'All types', multiple: true },
      { id: 'authorization', label: 'Authorization', values: ['All', 'Authorized', 'Not authorized'], allLabel: 'Any status' },
      OWNER_FILTER,
    ],
    charts: [
      { id: 'by-ownership', title: 'Applications by Ownership', shape: 'donut' },
      { id: 'by-owner', title: 'Applications per Owner', shape: 'bar' },
    ],
    defaultOn: false,
  },
  {
    id: 'high-risk-entitlements',
    category: 'Resources',
    title: 'Entitlements',
    subtitle: 'All entitlements in scope with their risk level and owner, highlighting unowned high-risk access.',
    rowNoun: ['entitlement', 'entitlements'],
    description: 'All entitlements in scope, with their risk score, owner, and the number of user identities who hold them.',
    columns: [
      { id: 'permission', header: 'Entitlement', type: 'text', width: 190 },
      { id: 'description', header: 'Description', type: 'text', width: 260 },
      { id: 'app', header: 'Application', type: 'text', width: 160 },
      { id: 'status', header: 'Status', type: 'status', width: 110 },
      // Counts the accounts holding it — an orphan account holds access too, with no user.
      { id: 'people', header: 'App Accounts', type: 'num', width: 120 },
      { id: 'owners', header: 'Individual Owners', type: 'list', width: 170 },
      { id: 'teams', header: 'Governance Teams', type: 'list', width: 170 },
      { id: 'risk', header: 'Risk', type: 'risk', width: 120 },
    ],
    filters: [
      { id: 'application', label: 'Application', values: ['All'], dynamic: 'applications', allLabel: 'All applications', multiple: true },
      ENTITY_STATUS_FILTER,
      { id: 'minRisk', label: 'Risk Score Above', values: ['All', '25', '50', '75', '90'] },
    ],
    charts: [
      { id: 'riskiest', title: 'Top Entitlements by Risk Score', shape: 'bar' },
      { id: 'by-risk', title: 'Entitlements by Risk Level', shape: 'donut' },
    ],
    defaultOn: true,
  },
  {
    id: 'orphan-accounts',
    category: 'Resources',
    title: 'Orphan Accounts',
    subtitle: 'Application accounts not linked to any identity, typically left by leavers and requiring review.',
    rowNoun: ['orphan account', 'orphan accounts'],
    description: 'Application accounts that are not linked to any identity.',
    columns: [
      { id: 'account', header: 'App Account', type: 'person' },
      { id: 'app', header: 'Application', type: 'text' },
      { id: 'permissions', header: 'Entitlements', type: 'num', width: 130 },
      // When reconciliation first brought the account in with no identity to correlate to.
      { id: 'detected', header: 'Detected On', type: 'text', width: 210 },
    ],
    filters: [{ id: 'application', label: 'Application', values: ['All'], dynamic: 'applications', allLabel: 'All applications', multiple: true }],
    charts: [
      { id: 'by-app', title: 'Orphan Accounts by Application', shape: 'bar' },
      { id: 'by-access', title: 'Top Orphan Accounts by Entitlements', shape: 'bar' },
    ],
    defaultOn: false,
  },
  {
    id: 'business-role-overview',
    category: 'Roles',
    title: 'Business Roles',
    subtitle: 'Business roles with their user identity counts and risk level, identifying oversized or high-risk roles.',
    rowNoun: ['business role', 'business roles'],
    description: 'All business roles, with their user identities, entitlements, owners and risk.',
    columns: [
      { id: 'role', header: 'Business Role', type: 'text', width: 190 },
      { id: 'status', header: 'Status', type: 'status', width: 110 },
      // The technical roles the business role bundles — first one named, the rest as +n.
      { id: 'techRoles', header: 'Technical Roles', type: 'list', width: 200 },
      { id: 'people', header: 'User Identities', type: 'num', width: 130 },
      { id: 'permissions', header: 'Entitlements', type: 'num', width: 120 },
      { id: 'owners', header: 'Individual Owners', type: 'list', width: 170 },
      { id: 'teams', header: 'Governance Teams', type: 'list', width: 170 },
      { id: 'risk', header: 'Risk', type: 'risk' },
    ],
    filters: [ENTITY_STATUS_FILTER, OWNER_FILTER, RISK_LEVEL_FILTER],
    charts: [
      { id: 'largest', title: 'Largest Business Roles', shape: 'bar' },
      { id: 'by-risk', title: 'Business Roles by Risk Level', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'technical-role-overview',
    category: 'Roles',
    title: 'Technical Roles',
    subtitle: 'Technical roles with their user identities, entitlements, owners and the risk each carries.',
    rowNoun: ['technical role', 'technical roles'],
    description: 'All technical roles, with their user identities, entitlements, owners and risk.',
    columns: [
      { id: 'role', header: 'Technical Role', type: 'text' },
      { id: 'status', header: 'Status', type: 'status', width: 110 },
      { id: 'people', header: 'User Identities', type: 'num' },
      { id: 'permissions', header: 'Entitlements', type: 'num' },
      { id: 'owners', header: 'Individual Owners', type: 'list', width: 170 },
      { id: 'teams', header: 'Governance Teams', type: 'list', width: 170 },
      { id: 'risk', header: 'Risk', type: 'risk' },
    ],
    filters: [ENTITY_STATUS_FILTER, OWNER_FILTER, RISK_LEVEL_FILTER],
    charts: [
      { id: 'largest', title: 'Largest Technical Roles', shape: 'bar' },
      { id: 'by-risk', title: 'Technical Roles by Risk Level', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'role-membership',
    category: 'Roles',
    title: 'Role Assignments',
    subtitle: 'Who is assigned each role and the assignment method, whether by request or automated rule.',
    rowNoun: ['role assignment', 'role assignments'],
    description: 'Who is assigned each role, and the method that assigned it.',
    // "Since" is not recorded on a membership; the role's type is, and it is the half of
    // "how they got it" a reader needs to read the route column.
    columns: [
      { id: 'person', header: 'User Identity', type: 'person' },
      { id: 'role', header: 'Role', type: 'text' },
      { id: 'roleType', header: 'Role Type', type: 'text' },
      { id: 'route', header: 'Assignment Method', type: 'text' },
      { id: 'status', header: 'Status', type: 'status' },
    ],
    filters: [
      ROLE_TYPE_FILTER,
      {
        id: 'route',
        label: 'Assignment Method',
        values: ['All', 'Direct', 'Via business role', 'Birthright'],
        allLabel: 'All methods',
        multiple: true,
      },
      // Same split as User Identity's Status: Inactive is everyone who is not active.
      { id: 'identityStatus', label: 'User Identity Status', values: ['All', 'Active', 'Inactive'], allLabel: 'Any status' },
    ],
    charts: [
      { id: 'by-route', title: 'Assignments by Method', shape: 'donut' },
      { id: 'largest', title: 'Largest Roles', shape: 'bar' },
    ],
    defaultOn: false,
  },
  {
    id: 'role-ownership',
    category: 'Roles',
    title: 'Role Ownership',
    subtitle: 'The accountable owner of each role, with unowned roles flagged for assignment and follow-up.',
    rowNoun: ['role', 'roles'],
    description: 'The owner and responsible team for each role, including roles without an owner.',
    columns: [
      { id: 'role', header: 'Role', type: 'text' },
      { id: 'roleType', header: 'Role Type', type: 'text', width: 140 },
      { id: 'owners', header: 'Individual Owners', type: 'list', width: 170 },
      { id: 'teams', header: 'Governance Teams', type: 'list', width: 170 },
      // When the current ownership was last set — the most recent owner or team added.
      { id: 'assignedAt', header: 'Assigned On', type: 'text', width: 210 },
      // Owned / No owner — named Ownership, since a role's Status is now Active / Inactive.
      { id: 'status', header: 'Ownership', type: 'status' },
    ],
    filters: [ROLE_TYPE_FILTER, OWNER_FILTER],
    charts: [
      { id: 'by-status', title: 'Roles by Ownership', shape: 'donut' },
      { id: 'by-owner', title: 'Roles per Owner', shape: 'bar' },
    ],
    defaultOn: false,
  },
  {
    id: 'unused-roles',
    category: 'Roles',
    title: 'Empty Roles',
    subtitle: 'Roles with no assigned user identities that still grant access and are candidates for decommissioning.',
    rowNoun: ['empty role', 'empty roles'],
    description: 'Roles with no user identities, and the entitlements they still grant.',
    columns: [
      { id: 'role', header: 'Role', type: 'text' },
      { id: 'roleType', header: 'Role Type', type: 'text' },
      // Always 0 here — it is the column that says why the role is in this list.
      { id: 'members', header: 'User Identities', type: 'num' },
      { id: 'permissions', header: 'Entitlements', type: 'num' },
      { id: 'risk', header: 'Risk', type: 'risk' },
    ],
    filters: [ROLE_TYPE_FILTER, RISK_LEVEL_FILTER],
    charts: [
      { id: 'tied-up', title: 'Entitlements per Empty Role', shape: 'bar' },
      { id: 'by-risk', title: 'Empty Roles by Risk Level', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'access-distribution',
    category: 'Access',
    title: 'Access by Assignment Method',
    subtitle: 'Every entitlement each user identity holds, the account it sits on, and how it was assigned.',
    rowNoun: ['access grant', 'access grants'],
    description: 'What access each user identity has and how they got it — directly, through a role, or by a birthright policy.',
    columns: [
      { id: 'user', header: 'User Identity', type: 'person', width: 260 },
      { id: 'account', header: 'App Account', type: 'text', width: 260 },
      { id: 'permission', header: 'Entitlement', type: 'text', width: 170 },
      // The entitlement's own risk score, beside the entitlement it describes.
      { id: 'risk', header: 'Risk Score', type: 'risk', width: 120 },
      { id: 'app', header: 'Application', type: 'text', width: 170 },
      { id: 'route', header: 'Assignment Method', type: 'text', width: 170 },
      { id: 'source', header: 'Assigned Through', type: 'text', width: 170 },
    ],
    filters: [
      {
        id: 'route',
        label: 'Assignment Method',
        values: ['All', 'Direct', 'Via business role', 'Via technical role', 'Birthright'],
        allLabel: 'All methods',
        multiple: true,
      },
      { id: 'risk', label: 'Entitlement Risk', values: ['All', 'Critical', 'High', 'Medium', 'Low'], allLabel: 'All risk levels', multiple: true },
    ],
    charts: [
      { id: 'by-route', title: 'Access by Assignment Method', shape: 'donut' },
      { id: 'by-risk', title: 'Access by Risk Level', shape: 'bar' },
    ],
    defaultOn: true,
  },
  {
    id: 'access-violations',
    category: 'Access',
    title: 'SoD Policy Violations',
    subtitle: 'Accounts holding conflicting access that violates separation-of-duties policies and requires formal review or remediation.',
    rowNoun: ['SoD policy violation', 'SoD policy violations'],
    description: 'Accounts that hold a combination of access forbidden by a separation-of-duties policy.',
    columns: [
      { id: 'person', header: 'User Identity', type: 'person' },
      { id: 'policy', header: 'SoD Policy', type: 'text' },
      { id: 'rule', header: 'Rule Violated', type: 'text' },
      // The policy's severity — the risk the policy itself carries, not one entitlement's score.
      { id: 'severity', header: 'Risk', type: 'severity', width: 120 },
    ],
    filters: [{ id: 'policy', label: 'SoD Policy', values: ['All'], dynamic: 'sodPolicies', allLabel: 'All SoD policies', multiple: true }, RISK_LEVEL_FILTER],
    charts: [
      { id: 'by-policy', title: 'User Identities in Violation by SoD Policy', shape: 'bar' },
      { id: 'by-risk', title: 'Violations by Risk Level', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'sod-policies',
    category: 'Policies',
    title: 'SoD Policies',
    subtitle: 'Separation-of-duties policies, whether each is active, and the open violations each one has found.',
    rowNoun: ['SoD policy', 'SoD policies'],
    description: 'SoD policies with their status, risk, open violations and when each was last changed.',
    columns: [
      { id: 'policy', header: 'SoD Policy', type: 'text' },
      { id: 'status', header: 'Status', type: 'status', width: 110 },
      { id: 'severity', header: 'Risk', type: 'severity', width: 120 },
      { id: 'violations', header: 'Open Violations', type: 'num', width: 150 },
      { id: 'updated', header: 'Last Modified', type: 'text', width: 210 },
    ],
    filters: [POLICY_STATUS_FILTER, RISK_LEVEL_FILTER],
    charts: [
      { id: 'by-status', title: 'SoD Policies by Status', shape: 'donut' },
      { id: 'by-violations', title: 'Top SoD Policies by Open Violations', shape: 'bar' },
    ],
    defaultOn: false,
  },
  {
    id: 'birthright-policies',
    category: 'Policies',
    title: 'Birthright Policies',
    subtitle: 'Birthright policies that provision access automatically on joining, with the entitlements each policy grants.',
    rowNoun: ['birthright policy', 'birthright policies'],
    description: 'Birthright policies and the entitlements and roles each one grants.',
    // The spec asked for a Conditions column; birthright rules carry no conditions yet,
    // so the honest split of "how much it gives away" is permissions versus roles.
    columns: [
      { id: 'policy', header: 'Policy', type: 'text' },
      { id: 'status', header: 'Status', type: 'status' },
      { id: 'grants', header: 'User Identities', type: 'num' },
      { id: 'permissions', header: 'Entitlements', type: 'num' },
      { id: 'roles', header: 'Roles', type: 'num' },
      { id: 'updated', header: 'Last Modified', type: 'text' },
    ],
    filters: [POLICY_STATUS_FILTER],
    charts: [
      { id: 'by-grants', title: 'User Identities per Policy', shape: 'bar' },
      { id: 'by-status', title: 'Policies by Status', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'approval-policies',
    category: 'Policies',
    title: 'Approval Policies',
    subtitle: 'Approval steps required before access is granted, and the approver responsible for each step.',
    rowNoun: ['approval policy', 'approval policies'],
    description: 'Approval policies, the sign-offs each one requires, and its status.',
    // No Self-approval column: an approval policy does not model it, and a column that
    // printed the same guess on every row would read as a control nobody configured.
    columns: [
      { id: 'policy', header: 'Policy', type: 'text' },
      { id: 'kind', header: 'Approval Type', type: 'text' },
      { id: 'stages', header: 'Approval Steps', type: 'num' },
      { id: 'status', header: 'Status', type: 'status' },
      { id: 'updated', header: 'Last Modified', type: 'text' },
    ],
    filters: [
      POLICY_STATUS_FILTER,
    ],
    charts: [
      { id: 'by-kind', title: 'Policies by Approval Type', shape: 'donut' },
      { id: 'by-stages', title: 'Approval Steps per Policy', shape: 'bar' },
    ],
    defaultOn: false,
  },
  {
    id: 'review-rounds',
    category: 'Access certification',
    title: 'Access Certification Campaigns',
    subtitle: 'Access certification campaigns run in this period, with the schedule and current status of each.',
    rowNoun: ['campaign', 'campaigns'],
    description: 'All certification campaigns, with their type, schedule, due date and status.',
    columns: [
      { id: 'round', header: 'Campaign', type: 'text' },
      { id: 'campaignType', header: 'Campaign Type', type: 'text' },
      { id: 'repeats', header: 'Frequency', type: 'text' },
      { id: 'due', header: 'Due Date', type: 'text' },
      { id: 'status', header: 'Status', type: 'status' },
    ],
    filters: [
      {
        id: 'status',
        label: 'Status',
        values: ['All', 'Draft', 'Ready to Launch', 'Scheduled', 'Launched', 'Completed'],
        allLabel: 'All statuses',
        multiple: true,
      },
      {
        id: 'campaignType',
        label: 'Campaign Type',
        values: ['All', 'User Manager', 'Entitlement Owner', 'Application Owner', 'Role Owner', 'Orphan Account', 'Custom'],
        allLabel: 'All types',
        multiple: true,
      },
    ],
    charts: [
      { id: 'by-status', title: 'Campaigns by Status', shape: 'donut' },
      { id: 'by-repeat', title: 'Campaigns by Frequency', shape: 'bar' },
    ],
    defaultOn: false,
  },
  {
    id: 'reviewer-progress',
    category: 'Access certification',
    title: 'Reviewer Progress',
    subtitle: 'Completed and pending reviews for each reviewer, identifying who is behind on certification deadlines.',
    rowNoun: ['reviewer', 'reviewers'],
    description: 'Assigned, completed, pending and overdue reviews for each reviewer.',
    columns: [
      { id: 'reviewer', header: 'Reviewer', type: 'owner' },
      { id: 'assigned', header: 'Assigned', type: 'num' },
      { id: 'done', header: 'Completed', type: 'num' },
      { id: 'outstanding', header: 'Pending', type: 'num' },
      { id: 'overdue', header: 'Overdue', type: 'num' },
      // When the reviewer last decided anything — a submitted review or an accepted risk.
      { id: 'lastDecision', header: 'Last Decision', type: 'text', width: 210 },
    ],
    filters: [{ id: 'progress', label: 'Progress', values: ['All', 'In progress', 'Completed'] }],
    charts: [
      { id: 'outstanding', title: 'Pending Reviews by Reviewer', shape: 'bar' },
      { id: 'by-state', title: 'Reviews by Status', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'review-decisions',
    category: 'Access certification',
    title: 'Review Decisions',
    subtitle: 'Reviewer decisions — approved, rejected, conditionally certified, reassigned or not yet acted on — and the access each affected.',
    rowNoun: ['decision', 'decisions'],
    description: 'Decisions made by reviewers, and the user identities and access they affected.',
    columns: [
      // One row per reviewed resource. The user identity is whose resource it is — for an
      // orphan account, whoever it was linked to; empty ("No user identity") until then.
      { id: 'person', header: 'User Identity', type: 'person' },
      // The resource decided on: an entitlement, a role, an app account, or an orphan account.
      { id: 'permission', header: 'Reviewed Resource', type: 'text' },
      { id: 'accessType', header: 'Resource Type', type: 'text', width: 150 },
      { id: 'decision', header: 'Decision', type: 'status' },
      // The campaign the decision was made in and its type. SoD reviews are not scheduled
      // campaigns, so they read as the SoD review of the policy that raised them.
      { id: 'campaign', header: 'Campaign', type: 'text' },
      { id: 'campaignType', header: 'Campaign Type', type: 'text', width: 160 },
      { id: 'reviewer', header: 'Reviewer', type: 'person' },
      { id: 'decidedOn', header: 'Decision Date', type: 'text' },
    ],
    filters: [
      {
        id: 'decision',
        label: 'Decision',
        values: ['All', 'Approved', 'Rejected', 'Conditionally certified', 'Reassigned', 'Linked', 'Ignored', 'Deleted', 'No action'],
        allLabel: 'All decisions',
        multiple: true,
      },
      {
        id: 'campaignType',
        label: 'Campaign Type',
        values: ['All', 'User Manager', 'Entitlement Owner', 'Application Owner', 'Role Owner', 'Orphan Account', 'Custom', 'SoD review'],
        allLabel: 'All types',
        multiple: true,
      },
    ],
    charts: [
      { id: 'by-decision', title: 'Decisions by Outcome', shape: 'donut' },
      { id: 'by-reviewer', title: 'Decisions by Reviewer', shape: 'bar' },
    ],
    defaultOn: false,
  },
  {
    id: 'governance-team-coverage',
    category: 'Access certification',
    title: 'Reviewer Assignments',
    subtitle: 'Open reviews and the reviewer assigned to each, ensuring no review is unassigned.',
    rowNoun: ['pending review', 'pending reviews'],
    description: 'Open reviews and the reviewer assigned to each. Filter by reviewer to see their queue.',
    columns: [
      // Same shape as Review Decisions: one row per resource still waiting on a decision —
      // not yet reviewed, so the column is "Resource under review", not "Reviewed resource".
      { id: 'person', header: 'User Identity', type: 'person' },
      { id: 'permission', header: 'Resource Under Review', type: 'text' },
      { id: 'accessType', header: 'Resource Type', type: 'text', width: 150 },
      { id: 'campaign', header: 'Campaign', type: 'text' },
      { id: 'campaignType', header: 'Campaign Type', type: 'text', width: 160 },
      { id: 'reviewer', header: 'Reviewer', type: 'person' },
      { id: 'due', header: 'Due Date', type: 'text', width: 130 },
    ],
    filters: [
      { id: 'reviewer', label: 'Reviewer', values: ['All'], dynamic: 'reviewers', allLabel: 'All reviewers', multiple: true },
      {
        id: 'campaignType',
        label: 'Campaign Type',
        values: ['All', 'User Manager', 'Entitlement Owner', 'Application Owner', 'Role Owner', 'Orphan Account', 'Custom', 'SoD review'],
        allLabel: 'All types',
        multiple: true,
      },
    ],
    charts: [
      { id: 'by-reviewer', title: 'Pending Reviews by Reviewer', shape: 'bar' },
      { id: 'by-kind', title: 'Pending Reviews by Campaign Type', shape: 'donut' },
    ],
    defaultOn: false,
  },
];

export const sectionDefById = (id: string) => SECTION_CATALOGUE.find((s) => s.id === id) ?? null;

// ---- the report --------------------------------------------------------

/** One section as this report configures it: whether it runs, where it sits, its filters. */
export interface ReportSectionV2 {
  id: string;
  enabled: boolean;
  /** Filter id → chosen value. Absent means the default, which is "no filter". */
  filters: Record<string, string>;
  /** Chart ids the reader has switched off. */
  hiddenCharts: string[];
}

export type ReportV2Status = 'draft' | 'ready';

/**
 * The particulars a report can print under its title, in print order. The order is the
 * layout: the first half fills the left column, the rest the right.
 */
export const REPORT_DETAIL_FIELDS = [
  { id: 'scope', label: 'Scope' },
  { id: 'dateRange', label: 'Date Range' },
  { id: 'sectionsIncluded', label: 'Sections Included' },
  { id: 'reportId', label: 'Report ID' },
  { id: 'createdBy', label: 'Created By' },
  { id: 'createdOn', label: 'Created On' },
  { id: 'lastEditedBy', label: 'Last Edited By' },
  { id: 'lastEditedOn', label: 'Last Edited On' },
  { id: 'generatedBy', label: 'Generated By' },
  { id: 'generatedOn', label: 'Generated On' },
] as const;

export type ReportDetailField = (typeof REPORT_DETAIL_FIELDS)[number]['id'];

/** Whether the report prints its details block, and which fields it leaves out. */
export interface ReportDetailsConfig {
  enabled: boolean;
  /** Stored as what is left out, so a field added later shows up on existing reports. */
  hidden: ReportDetailField[];
}

export const DEFAULT_REPORT_DETAILS: ReportDetailsConfig = { enabled: true, hidden: [] };

/**
 * How sensitive a report is, printed as a chip beside its title. Least to most
 * restricted; `guidance` says who may read it and what typically carries that level.
 */
export const CLASSIFICATION_LEVELS = [
  {
    id: 'public',
    label: 'Public',
    intent: 'neutral',
    guidance:
      'Approved for anyone, inside or outside the organization. Typically system documentation and published policy summaries.',
  },
  {
    id: 'internal',
    label: 'Internal',
    intent: 'info',
    guidance:
      'For employees only and not shared outside the organization. Typically standard department summaries and baseline access lists.',
  },
  {
    id: 'confidential',
    label: 'Confidential',
    intent: 'warning',
    guidance:
      'Limited to roles with a business need. Typically SOC 2 audit evidence, manager assignment logs and entitlement lists.',
  },
  {
    id: 'restricted',
    label: 'Restricted',
    intent: 'danger',
    guidance:
      'Highest sensitivity, limited to named individuals. Typically SoD policy violations, privileged credential usage and executive risk highlights.',
  },
] as const;

export type ClassificationLevel = (typeof CLASSIFICATION_LEVELS)[number]['id'];

/** Whether the report carries a classification chip, and which level. */
export interface ReportClassification {
  enabled: boolean;
  level: ClassificationLevel;
}

export const DEFAULT_REPORT_CLASSIFICATION: ReportClassification = { enabled: true, level: 'internal' };

export interface ReportV2 {
  id: string;
  name: string;
  description: string;
  organization: ReportOrganization;
  timelineId: string;
  /** Order is the array order — there is no `order` field to disagree with it. */
  sections: ReportSectionV2[];
  createdBy: string;
  /** Who generated it. Absent on reports from before this was recorded. */
  generatedBy?: string;
  /** When it was generated. Absent on older reports — read as `createdAt`. */
  generatedAt?: string;
  /** Who last saved a change to it, and when. Absent until the first Save changes. */
  editedBy?: string;
  editedAt?: string;
  /** Print the organisation's logo in the header. Absent means on — the default. */
  showLogo?: boolean;
  /** The details block under the title. Absent means on, every field shown. */
  details?: ReportDetailsConfig;
  /** The classification chip beside the title. Absent means on, at Internal. */
  classification?: ReportClassification;
  createdAt: string;
  updatedAt: string;
  status: ReportV2Status;
}

/** A blank report, with every default-on section already in it. */
export function draftReport(): Omit<ReportV2, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    name: '',
    description: '',
    organization: { scope: 'entire', value: '' },
    timelineId: 'fy-2026',
    sections: SECTION_CATALOGUE.filter((s) => s.defaultOn).map((s) => ({
      id: s.id,
      enabled: true,
      filters: {},
      hiddenCharts: [],
    })),
    createdBy: CURRENT_REPORT_USER,
    showLogo: true,
    status: 'draft',
  };
}

// ---- store -------------------------------------------------------------

interface Store {
  version: number;
  reports: Record<string, ReportV2>;
}

const hasWindow = () => typeof window !== 'undefined';

/**
 * One sample report, so the gallery's "View a sample report" has something real to open
 * and the list is not empty on a first visit.
 */
function seedStore(): Store {
  const now = '2026-09-01T09:00:00.000Z';
  const sample: ReportV2 = {
    id: 'gar-sample',
    name: 'Access Posture — Engineering',
    description: 'How access reached the Engineering department this financial year, and what it carries.',
    organization: { scope: 'department', value: 'Engineering' },
    timelineId: 'fy-2026',
    // The Access Posture template's sections, not the whole catalogue — the sample is one
    // thought-through report, and the rest of the catalogue is a different set of questions.
    sections: SECTION_CATALOGUE.filter((s) => s.defaultOn).map((s) => ({
      id: s.id,
      enabled: true,
      filters: {},
      hiddenCharts: [],
    })),
    createdBy: CURRENT_REPORT_USER,
    createdAt: now,
    updatedAt: now,
    status: 'ready',
  };
  return { version: SEED_VERSION, reports: { [sample.id]: sample } };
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
    if (!parsed?.reports || parsed.version !== SEED_VERSION) {
      const s = seedStore();
      window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
      return s;
    }
    return parsed;
  } catch {
    return seedStore();
  }
}

function writeStore(s: Store) {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
}

/** Newest first — a report list is read from the top. */
export function listReportsV2(): ReportV2[] {
  return Object.values(readStore().reports).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getReportV2(id: string): ReportV2 | null {
  return readStore().reports[id] ?? null;
}

export const SAMPLE_REPORT_ID = 'gar-sample';

/** Who is signed in, as reports record it. The prototype has one user. */
export const CURRENT_REPORT_USER = 'Aman Kumar';

/** Who last generated a report — its creator, for reports saved before this was kept. */
export const lastGeneratedBy = (report: Pick<ReportV2, 'createdBy' | 'generatedBy'>) =>
  report.generatedBy ?? report.createdBy;

/** When a report was generated — its creation, for reports saved before this was kept. */
export const lastGeneratedAt = (report: Pick<ReportV2, 'createdAt' | 'generatedAt'>) =>
  report.generatedAt ?? report.createdAt;

/**
 * The last saved edit, or null if there has been none.
 *
 * Reports from before `editedAt` was kept still carry the truth in `updatedAt`: if it moved
 * past `createdAt`, someone saved a change, and the only person who could have is the
 * one recorded as last touching it.
 */
export function lastEdit(
  report: Pick<ReportV2, 'createdAt' | 'updatedAt' | 'createdBy' | 'generatedBy' | 'editedBy' | 'editedAt'>,
): { by: string; at: string } | null {
  if (report.editedAt) return { by: report.editedBy ?? report.createdBy, at: report.editedAt };
  if (report.updatedAt !== report.createdAt) return { by: report.generatedBy ?? report.createdBy, at: report.updatedAt };
  return null;
}

/**
 * The report's human reference — "RPT-2026-0892" — what someone quotes in an email or an
 * audit request. Derived from the stored id and creation year so it is stable across
 * renders without adding a field every stored report would need migrating to.
 */
export function reportReference(report: Pick<ReportV2, 'id' | 'createdAt'>): string {
  let h = 0;
  for (let i = 0; i < report.id.length; i += 1) h = (h * 31 + report.id.charCodeAt(i)) >>> 0;
  return `RPT-${report.createdAt.slice(0, 4)}-${String(h % 10000).padStart(4, '0')}`;
}

/** "Financial year 2026" reads as a picker label; in a report header it is "FY 2026". */
export function shortTimelineLabel(label: string): string {
  return label.replace(/^Financial year /, 'FY ');
}

export function createReportV2(input: Omit<ReportV2, 'id' | 'createdAt' | 'updatedAt'>): ReportV2 {
  const store = readStore();
  const now = new Date().toISOString();
  const report: ReportV2 = {
    ...input,
    id: `gar-${Math.random().toString(36).slice(2, 9)}`,
    createdAt: now,
    updatedAt: now,
  };
  store.reports[report.id] = report;
  writeStore(store);
  return report;
}

export function updateReportV2(id: string, patch: Partial<Omit<ReportV2, 'id'>>): ReportV2 | null {
  const store = readStore();
  const current = store.reports[id];
  if (!current) return null;
  const next: ReportV2 = { ...current, ...patch, updatedAt: new Date().toISOString() };
  store.reports[id] = next;
  writeStore(store);
  return next;
}

export function deleteReportV2(id: string): void {
  const store = readStore();
  delete store.reports[id];
  writeStore(store);
}

/**
 * Move a section one place up or down.
 *
 * Lives here rather than in the component because order *is* the array, so the reorder and
 * the persistence are the same operation — a component that spliced its own copy would be
 * one render away from disagreeing with the store.
 */
export function moveSection(sections: ReportSectionV2[], id: string, direction: -1 | 1): ReportSectionV2[] {
  if (isPinnedSection(id)) return sections;
  const from = sections.findIndex((s) => s.id === id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= sections.length) return sections;
  if (isPinnedSection(sections[to]?.id ?? '')) return sections;
  const next = [...sections];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** Move a section to an arbitrary index — what a drag ends with. */
export function reorderSection(sections: ReportSectionV2[], from: number, to: number): ReportSectionV2[] {
  if (from === to || from < 0 || to < 0 || from >= sections.length || to >= sections.length) return sections;
  if (isPinnedSection(sections[from]?.id ?? '') || isPinnedSection(sections[to]?.id ?? '')) return sections;
  const next = [...sections];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

// ---- the template gallery ---------------------------------------------

/**
 * What the create flow offers before a report exists.
 *
 * A template is not a section — it is a whole report someone has already thought through,
 * and the gallery is the same shape as the workflow and email ones so a reader meets one
 * idea rather than three. Only one is built; the rest hold their place, because the set of
 * reports the product intends to answer is itself information.
 */
export type ReportTemplateStatus = 'available' | 'comingSoon';

export interface ReportTemplateV2 {
  id: string;
  name: string;
  description: string;
  category: SectionCategory;
  /** The questions it answers — chips in the preview. */
  covers: string[];
  status: ReportTemplateStatus;
  /** The stored report this opens. Only set on `available` templates. */
  reportId?: string;
}

export const REPORT_TEMPLATES_V2: ReportTemplateV2[] = [
  {
    id: 'access-posture',
    name: 'Access Posture',
    description:
      'How access reached a part of the organization over a period, and what that access carries.',
    category: 'Access',
    covers: ['Overview of included sections', 'Access by assignment method', 'Entitlements', 'Risk levels', 'SoD policy violations'],
    status: 'available',
    reportId: 'gar-sample',
  },
  {
    id: 'joiner-mover-leaver',
    name: 'Joiner, Mover, Leaver',
    description:
      'What people arrived with, what changed when they moved, and what was left behind when they left.',
    category: 'Identity',
    covers: ['Access at joining', 'Access after a move', 'Leftover access'],
    status: 'comingSoon',
  },
];

/** Section groups in the order the report editor lists them. */
export const SECTION_CATEGORY_ORDER: SectionCategory[] = [
  'Report',
  'Identities',
  'Resources',
  'Roles',
  'Access',
  'Policies',
  'Access certification',
];

/** Categories in gallery order — the rail's rows, and the grid's headings. */
export const REPORT_TEMPLATE_CATEGORIES: SectionCategory[] = ['Access', 'Identity', 'Governance'];

export const CATEGORY_HEADING: Record<SectionCategory, string> = {
  Report: 'Report templates',
  Access: 'Access templates',
  Identities: 'User identity templates',
  Resources: 'Resource templates',
  Roles: 'Role templates',
  'Access certification': 'Certification templates',
  Policies: 'Policy templates',
  Identity: 'Identity templates',
  Governance: 'Governance templates',
};
