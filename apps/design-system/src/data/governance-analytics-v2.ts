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
  entire: 'By organisation',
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
  entire: 'Organisation',
  department: 'Department',
  application: 'Application',
  governanceTeam: 'Governance team',
};

/** The one value an organisation-wide scope can take. */
export const WHOLE_ORGANISATION = 'Whole organisation';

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
  { id: 'fy-2026', label: 'Financial year 2026', covers: span('2026-04-01', '2027-03-31') },
  { id: 'fy-2025', label: 'Financial year 2025', covers: span('2025-04-01', '2026-03-31') },
  { id: 'q1-2026', label: 'Quarter 1, 2026', covers: span('2026-04-01', '2026-06-30') },
  { id: 'q2-2026', label: 'Quarter 2, 2026', covers: span('2026-07-01', '2026-09-30') },
  { id: 'q3-2026', label: 'Quarter 3, 2026', covers: span('2026-10-01', '2026-12-31') },
  { id: 'last-90', label: 'Last 90 days', covers: 'Rolling, from the day the report runs' },
  { id: 'all-time', label: 'All time', covers: 'Everything on record' },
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
  | 'Applications'
  | 'People'
  | 'Roles'
  | 'Access certification'
  | 'Oversight'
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
}

export type SectionFilterSource = 'applications' | 'sodPolicies' | 'reviewers';

export interface SectionColumnDef {
  id: string;
  header: string;
  /**
   * `num` and `risk` are right-aligned; `risk` renders through `RiskScoreChip`, `status`
   * through `StatusChip`. `owner` is a name that reads as a gap when it is "Nobody".
   */
  type: 'text' | 'num' | 'risk' | 'status' | 'owner';
}

/** The filter every risk-scored section offers, in the same words everywhere. */
const RISK_LEVEL_FILTER: SectionFilterDef = {
  id: 'risk',
  label: 'Risk level',
  values: ['All', 'Critical', 'High', 'Medium', 'Low'],
};

const ROLE_TYPE_FILTER: SectionFilterDef = {
  id: 'roleType',
  label: 'Role type',
  values: ['All', 'Business role', 'Technical role'],
};

const OWNER_FILTER: SectionFilterDef = {
  id: 'owner',
  label: 'Ownership',
  values: ['All', 'Has an owner', 'Nobody'],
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
    subtitle: 'Headline metrics for this report, summarising its overall governance posture across all included sections.',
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
    id: 'access-distribution',
    category: 'Access',
    title: 'Access Provisioning Methods',
    subtitle: 'Distribution of granted access by provisioning method, from access requests to automated birthright grants.',
    rowNoun: ['way access was given', 'ways access was given'],
    description: 'How access was granted — directly, through roles, or automatically — and the risk of each method.',
    columns: [
      { id: 'route', header: 'How it was given', type: 'text' },
      { id: 'grants', header: 'Times given', type: 'num' },
      { id: 'people', header: 'People', type: 'num' },
      { id: 'apps', header: 'Apps', type: 'num' },
      { id: 'risk', header: 'Risk', type: 'risk' },
    ],
    filters: [
      {
        id: 'route',
        label: 'How access was given',
        values: ['All', 'Given directly', 'Through a business role', 'Through a technical role', 'Given automatically'],
      },
      { id: 'risk', label: 'Entitlement risk', values: ['All', 'Critical', 'High', 'Medium', 'Low'] },
    ],
    charts: [
      { id: 'by-route', title: 'Access by Provisioning Method', shape: 'donut' },
      { id: 'by-risk', title: 'Access by Risk Level', shape: 'bar' },
    ],
    defaultOn: true,
  },
  {
    id: 'high-risk-entitlements',
    category: 'Access',
    title: 'Entitlement Inventory',
    subtitle: 'All entitlements in scope with their risk level and owner, highlighting unowned high-risk access.',
    rowNoun: ['entitlement', 'entitlements'],
    description: 'All entitlements in scope, with their risk score, owner, and the number of people who hold them.',
    columns: [
      { id: 'permission', header: 'Entitlement', type: 'text' },
      { id: 'app', header: 'App', type: 'text' },
      { id: 'people', header: 'People', type: 'num' },
      { id: 'owner', header: 'Risk Owner', type: 'status' },
      { id: 'breaks', header: 'Rule breaks', type: 'num' },
      { id: 'risk', header: 'Owner Risk', type: 'risk' },
    ],
    filters: [
      { id: 'application', label: 'Application', values: ['All'], dynamic: 'applications' },
      { id: 'minRisk', label: 'Risk score above', values: ['All', '25', '50', '75', '90'] },
    ],
    charts: [
      { id: 'riskiest', title: 'Riskiest Entitlements', shape: 'bar' },
      { id: 'by-risk', title: 'Entitlements by Risk Level', shape: 'donut' },
    ],
    defaultOn: true,
  },
  {
    id: 'access-violations',
    category: 'Access',
    title: 'Policy Violations',
    subtitle: 'Accounts holding conflicting access that violates separation-of-duties policies and requires formal review or remediation.',
    rowNoun: ['rule break', 'rule breaks'],
    description: 'Accounts that hold a combination of access forbidden by a separation-of-duties policy.',
    columns: [
      { id: 'person', header: 'Person', type: 'text' },
      { id: 'policy', header: 'Rule broken', type: 'text' },
      { id: 'app', header: 'App', type: 'text' },
      { id: 'permission', header: 'Entitlement', type: 'text' },
      { id: 'risk', header: 'Risk', type: 'risk' },
    ],
    filters: [{ id: 'policy', label: 'Rule broken', values: ['All'], dynamic: 'sodPolicies' }, RISK_LEVEL_FILTER],
    charts: [
      { id: 'by-policy', title: 'Breaks by Rule', shape: 'bar' },
      { id: 'by-risk', title: 'Breaks by Risk Level', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'birthright-policies',
    category: 'Access',
    title: 'Birthright Rules',
    subtitle: 'Birthright rules that provision access automatically on joining, with the entitlements each rule grants.',
    rowNoun: ['joining rule', 'joining rules'],
    description: 'Joining (birthright) rules and the entitlements and roles each one grants.',
    // The spec asked for a Conditions column; birthright rules carry no conditions yet,
    // so the honest split of "how much it gives away" is permissions versus roles.
    columns: [
      { id: 'policy', header: 'Rule', type: 'text' },
      { id: 'status', header: 'Status', type: 'status' },
      { id: 'grants', header: 'Gives away', type: 'num' },
      { id: 'permissions', header: 'Entitlements', type: 'num' },
      { id: 'roles', header: 'Roles', type: 'num' },
      { id: 'updated', header: 'Last changed', type: 'text' },
    ],
    filters: [{ id: 'status', label: 'Status', values: ['All', 'Active', 'Draft'] }],
    charts: [
      { id: 'by-grants', title: 'What Each Rule Gives Away', shape: 'bar' },
      { id: 'by-status', title: 'Rules by Status', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'application-overview',
    category: 'Applications',
    title: 'Application Inventory',
    subtitle: 'All applications in scope with their owner and risk level, showing where risk concentrates.',
    rowNoun: ['app', 'apps'],
    description: 'All applications in scope, with their owner, accounts, entitlements and highest risk.',
    columns: [
      { id: 'app', header: 'App', type: 'text' },
      { id: 'people', header: 'Accounts', type: 'num' },
      { id: 'permissions', header: 'Entitlements', type: 'num' },
      { id: 'owner', header: 'Owner', type: 'owner' },
      { id: 'risk', header: 'Highest risk', type: 'risk' },
    ],
    filters: [OWNER_FILTER, RISK_LEVEL_FILTER],
    charts: [
      { id: 'riskiest', title: 'Riskiest Apps', shape: 'bar' },
      { id: 'by-risk', title: 'Apps by Risk Level', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'application-ownership',
    category: 'Applications',
    title: 'Application Ownership',
    subtitle: 'Primary and backup owner assigned to each application, establishing clear accountability for access decisions.',
    rowNoun: ['app', 'apps'],
    description: 'The owner and backup owner of each application, and when it was last certified.',
    columns: [
      { id: 'app', header: 'App', type: 'text' },
      { id: 'owner', header: 'Owner', type: 'owner' },
      { id: 'backup', header: 'Backup', type: 'owner' },
      { id: 'lastReview', header: 'Last checked', type: 'text' },
      { id: 'status', header: 'Status', type: 'status' },
    ],
    filters: [{ id: 'status', label: 'Status', values: ['All', 'Covered', 'No backup', 'Nobody'] }],
    charts: [
      { id: 'by-status', title: 'Apps by Ownership', shape: 'donut' },
      { id: 'by-owner', title: 'Apps per Owner', shape: 'bar' },
    ],
    defaultOn: false,
  },
  {
    id: 'identity-overview',
    category: 'People',
    title: 'User Inventory',
    subtitle: 'All users in scope with their status and the volume of access they hold.',
    rowNoun: ['person', 'people'],
    description: 'All users in scope, with their status, risk score and number of entitlements.',
    columns: [
      { id: 'person', header: 'Person', type: 'text' },
      { id: 'email', header: 'Email', type: 'text' },
      { id: 'status', header: 'Status', type: 'status' },
      { id: 'permissions', header: 'Entitlements', type: 'num' },
      { id: 'risk', header: 'Risk', type: 'risk' },
    ],
    filters: [
      {
        id: 'status',
        label: 'Status',
        values: ['All', 'Active', 'Inactive', 'Leaving', 'Left', 'Suspended', 'Awaiting sponsor', 'Awaiting approval'],
      },
      { id: 'kind', label: 'Kind of person', values: ['All', 'Employee', 'External'] },
    ],
    charts: [
      { id: 'by-status', title: 'People by Status', shape: 'donut' },
      { id: 'riskiest', title: 'Riskiest People', shape: 'bar' },
    ],
    defaultOn: false,
  },
  {
    id: 'orphan-accounts',
    category: 'People',
    title: 'Orphan Accounts',
    subtitle: 'Application accounts not linked to any identity, typically left by leavers and requiring review.',
    rowNoun: ['orphan account', 'orphan accounts'],
    description: 'Application accounts that are not linked to any identity.',
    // "Found on" is not recorded for an account, so the column that says how much an
    // orphan can do — the permissions it still holds — takes its place.
    columns: [
      { id: 'account', header: 'Account', type: 'text' },
      { id: 'app', header: 'App', type: 'text' },
      { id: 'owner', header: 'App owner', type: 'owner' },
      { id: 'permissions', header: 'Entitlements', type: 'num' },
      { id: 'risk', header: 'Risk', type: 'risk' },
    ],
    filters: [{ id: 'application', label: 'Application', values: ['All'], dynamic: 'applications' }, RISK_LEVEL_FILTER],
    charts: [
      { id: 'by-app', title: 'Orphans by App', shape: 'bar' },
      { id: 'by-risk', title: 'Orphans by Risk Level', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'business-role-overview',
    category: 'Roles',
    title: 'Business Role Inventory',
    subtitle: 'Business roles with their member counts and risk level, identifying oversized or high-risk roles.',
    rowNoun: ['business role', 'business roles'],
    description: 'All business roles, with their members, entitlements, owner and risk.',
    columns: [
      { id: 'role', header: 'Business role', type: 'text' },
      { id: 'people', header: 'People', type: 'num' },
      { id: 'permissions', header: 'Entitlements', type: 'num' },
      { id: 'owner', header: 'Owner', type: 'owner' },
      { id: 'risk', header: 'Risk', type: 'risk' },
    ],
    filters: [OWNER_FILTER, RISK_LEVEL_FILTER],
    charts: [
      { id: 'largest', title: 'Most-held Business Roles', shape: 'bar' },
      { id: 'by-risk', title: 'Business Roles by Risk Level', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'technical-role-overview',
    category: 'Roles',
    title: 'Technical Role Inventory',
    subtitle: 'Technical roles with the applications they provision access to and the risk each carries.',
    rowNoun: ['technical role', 'technical roles'],
    description: 'All technical roles, with their applications, members, entitlements, owner and risk.',
    columns: [
      { id: 'role', header: 'Technical role', type: 'text' },
      { id: 'app', header: 'App', type: 'text' },
      { id: 'people', header: 'People', type: 'num' },
      { id: 'permissions', header: 'Entitlements', type: 'num' },
      { id: 'owner', header: 'Owner', type: 'owner' },
      { id: 'risk', header: 'Risk', type: 'risk' },
    ],
    filters: [{ id: 'application', label: 'Application', values: ['All'], dynamic: 'applications' }, RISK_LEVEL_FILTER],
    charts: [
      { id: 'largest', title: 'Most-held Technical Roles', shape: 'bar' },
      { id: 'by-risk', title: 'Technical Roles by Risk Level', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'role-membership',
    category: 'Roles',
    title: 'Role Membership',
    subtitle: 'Members of each role and their assignment method, whether by request or automated rule.',
    rowNoun: ['role membership', 'role memberships'],
    description: 'The members of each role and how the role was assigned to them.',
    // "Since" is not recorded on a membership; the role's type is, and it is the half of
    // "how they got it" a reader needs to read the route column.
    columns: [
      { id: 'person', header: 'Person', type: 'text' },
      { id: 'role', header: 'Role', type: 'text' },
      { id: 'roleType', header: 'Role type', type: 'text' },
      { id: 'route', header: 'How they got it', type: 'text' },
      { id: 'status', header: 'Status', type: 'status' },
    ],
    filters: [
      ROLE_TYPE_FILTER,
      {
        id: 'route',
        label: 'How they got it',
        values: ['All', 'Given directly', 'Through a business role', 'Given automatically'],
      },
    ],
    charts: [
      { id: 'by-route', title: 'Memberships by Assignment Method', shape: 'donut' },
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
      { id: 'owner', header: 'Owner', type: 'owner' },
      { id: 'team', header: 'Team responsible', type: 'owner' },
      { id: 'lastReview', header: 'Last checked', type: 'text' },
      { id: 'status', header: 'Status', type: 'status' },
    ],
    filters: [ROLE_TYPE_FILTER, { id: 'status', label: 'Status', values: ['All', 'Covered', 'Team only', 'Nobody'] }],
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
    subtitle: 'Roles with no assigned members that still grant access and are candidates for decommissioning.',
    rowNoun: ['empty role', 'empty roles'],
    description: 'Roles with no members, and the entitlements they still grant.',
    columns: [
      { id: 'role', header: 'Role', type: 'text' },
      { id: 'roleType', header: 'Role type', type: 'text' },
      { id: 'permissions', header: 'Entitlements', type: 'num' },
      { id: 'risk', header: 'Risk', type: 'risk' },
    ],
    filters: [ROLE_TYPE_FILTER, RISK_LEVEL_FILTER],
    charts: [
      { id: 'tied-up', title: 'Entitlements Tied Up', shape: 'bar' },
      { id: 'by-risk', title: 'Empty Roles by Risk Level', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'review-rounds',
    category: 'Access certification',
    title: 'Certification Campaigns',
    subtitle: 'Access certification campaigns run in this period, with scope and current status of each.',
    rowNoun: ['campaign', 'campaigns'],
    description: 'All certification campaigns, with their scope, schedule, due date and status.',
    columns: [
      { id: 'round', header: 'Campaign', type: 'text' },
      { id: 'covers', header: 'Covers', type: 'text' },
      { id: 'repeats', header: 'Repeats', type: 'text' },
      { id: 'due', header: 'Due', type: 'text' },
      { id: 'status', header: 'Status', type: 'status' },
    ],
    filters: [
      { id: 'status', label: 'Status', values: ['All', 'Draft', 'Ready to Launch', 'Scheduled', 'Launched', 'Completed'] },
      {
        id: 'repeats',
        label: 'Repeats',
        values: ['All', 'One time', 'Weekly', 'Monthly', 'Quarterly', 'Half-yearly', 'Yearly'],
      },
    ],
    charts: [
      { id: 'by-status', title: 'Campaigns by Status', shape: 'donut' },
      { id: 'by-repeat', title: 'How Often They Run', shape: 'bar' },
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
      { id: 'done', header: 'Done', type: 'num' },
      { id: 'outstanding', header: 'Still to do', type: 'num' },
      { id: 'overdue', header: 'Overdue', type: 'num' },
    ],
    filters: [{ id: 'progress', label: 'Progress', values: ['All', 'Has work left', 'All done'] }],
    charts: [
      { id: 'outstanding', title: 'Still to Do by Reviewer', shape: 'bar' },
      { id: 'by-state', title: 'Reviews by State', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'review-decisions',
    category: 'Access certification',
    title: 'Review Decisions',
    subtitle: 'Reviewer decisions, such as access removed or risk accepted, and the access each affected.',
    rowNoun: ['decision', 'decisions'],
    description: 'Decisions made by reviewers, and the people and access they affected.',
    columns: [
      { id: 'person', header: 'Person', type: 'text' },
      { id: 'permission', header: 'Entitlement', type: 'text' },
      { id: 'decision', header: 'Decision', type: 'status' },
      { id: 'reviewer', header: 'Reviewer', type: 'text' },
      { id: 'decidedOn', header: 'Decided', type: 'text' },
    ],
    filters: [{ id: 'decision', label: 'Decision', values: ['All', 'Removed', 'Risk accepted'] }],
    charts: [
      { id: 'by-decision', title: 'Decisions', shape: 'donut' },
      { id: 'by-reviewer', title: 'Decisions by Reviewer', shape: 'bar' },
    ],
    defaultOn: false,
  },
  {
    id: 'governance-team-coverage',
    category: 'Oversight',
    title: 'Reviewer Assignments',
    subtitle: 'Open review items and the reviewer assigned to each, ensuring no item is unassigned.',
    rowNoun: ['item waiting', 'items waiting'],
    description: 'Open review items and the reviewer assigned to each. Filter by reviewer to see their queue.',
    columns: [
      { id: 'item', header: 'Item', type: 'text' },
      { id: 'kind', header: 'Kind', type: 'text' },
      { id: 'campaign', header: 'Campaign', type: 'text' },
      { id: 'due', header: 'Due', type: 'text' },
      { id: 'reviewer', header: 'Reviewer', type: 'owner' },
    ],
    filters: [
      { id: 'reviewer', label: 'Reviewer', values: ['All'], dynamic: 'reviewers' },
      { id: 'kind', label: 'Kind', values: ['All', 'Policy violation', 'Certification'] },
    ],
    charts: [
      { id: 'by-reviewer', title: 'Pending Items by Reviewer', shape: 'bar' },
      { id: 'by-kind', title: 'Pending Items by Type', shape: 'donut' },
    ],
    defaultOn: false,
  },
  {
    id: 'approval-policies',
    category: 'Oversight',
    title: 'Approval Rules',
    subtitle: 'Approval steps required before access is granted, and the approver responsible for each step.',
    rowNoun: ['approval rule', 'approval rules'],
    description: 'Approval rules, the sign-offs each one requires, and its status.',
    // No Self-approval column: an approval policy does not model it, and a column that
    // printed the same guess on every row would read as a control nobody configured.
    columns: [
      { id: 'policy', header: 'Rule', type: 'text' },
      { id: 'kind', header: 'Kind', type: 'text' },
      { id: 'stages', header: 'Sign-offs', type: 'num' },
      { id: 'status', header: 'Status', type: 'status' },
      { id: 'updated', header: 'Last changed', type: 'text' },
    ],
    filters: [
      { id: 'status', label: 'Status', values: ['All', 'Active', 'Draft'] },
      { id: 'kind', label: 'Kind', values: ['All', 'One after another', 'At the same time', 'Depends on the request', 'No sign-off'] },
    ],
    charts: [
      { id: 'by-kind', title: 'Rules by Kind', shape: 'donut' },
      { id: 'by-stages', title: 'Sign-offs per Rule', shape: 'bar' },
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
  { id: 'dateRange', label: 'Date range' },
  { id: 'sectionsIncluded', label: 'Sections included' },
  { id: 'reportId', label: 'Report ID' },
  { id: 'createdBy', label: 'Created by' },
  { id: 'createdOn', label: 'Created on' },
  { id: 'lastEditedBy', label: 'Last edited by' },
  { id: 'lastEditedOn', label: 'Last edited on' },
  { id: 'generatedBy', label: 'Generated by' },
  { id: 'generatedOn', label: 'Generated on' },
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
      'Approved for anyone, inside or outside the organisation. Typically system documentation and published policy summaries.',
  },
  {
    id: 'internal',
    label: 'Internal',
    intent: 'info',
    guidance:
      'For employees only and not shared outside the organisation. Typically standard department summaries and baseline access lists.',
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
      'Highest sensitivity, limited to named individuals. Typically SoD violations, privileged credential usage and executive risk highlights.',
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
      'How access reached a part of the organisation over a period, and what that access carries.',
    category: 'Access',
    covers: ['Overview of included sections', 'How access was given', 'Every entitlement', 'Risk levels', 'Rule breaks'],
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

/** Categories in gallery order — the rail's rows, and the grid's headings. */
export const REPORT_TEMPLATE_CATEGORIES: SectionCategory[] = ['Access', 'Identity', 'Governance'];

export const CATEGORY_HEADING: Record<SectionCategory, string> = {
  Report: 'Report templates',
  Access: 'Access templates',
  Applications: 'Application templates',
  People: 'People templates',
  Roles: 'Role templates',
  'Access certification': 'Certification templates',
  Oversight: 'Oversight templates',
  Identity: 'Identity templates',
  Governance: 'Governance templates',
};
