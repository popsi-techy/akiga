/**
 * Governance Analytics V2 — where a section's rows and charts come from.
 *
 * Nowhere in `governance-analytics-v2.ts`. That file declares what a section *is* — its
 * columns, its filters, its charts — and this one fills it from the product's own domain
 * data: the same entitlements, accounts, applications and SoD findings the Directory and
 * SoD screens read. A report that invented its own numbers would contradict the screens a
 * reader checks it against, and that contradiction is the one thing an evidence artifact
 * cannot survive.
 *
 * Deterministic: no `Math.random`, no `Date.now`. The same report renders the same numbers
 * on the server and in the browser, and twice in a row.
 */
import { riskTier, RISK_TIER_LABEL, type RiskTier } from '@/lib/risk';
import { formatDate, formatDateTime } from '@/lib/datetime';
import {
  applicationAccountable,
  entityAccountable,
  getAppAccountDetail,
  getBusinessRoleDetail,
  getEntitlementDetail,
  getTechnicalRoleDetail,
  listAppAccounts,
  listApplications,
  listBusinessRoleRows,
  listEntitlementRows,
  listGoverningTeams,
  listTechnicalRoleRows,
  listUserIdentities,
  type AccountableParty,
  type EntitlementRow,
  type UserIdentityRow,
} from './directory';
import { ownerAddedAt, teamAddedAt, type OwnedEntityType } from './entity-owners';
import { appAccounts, type IdentityStatus } from './seed';
import { IDENTITY_LOCATIONS, identityLocation } from './identity-locations';
import { managerIdOf, managerIds } from './identity-managers';
import { getBirthrightPolicy, listBirthrightPolicies } from './birthright';
import { lastSyncAt, listObjectSyncRuns } from './reconciliation';
import { getApprovalPolicy, listApprovalPolicies } from './approval-policies';
import type { PolicyNode } from './automation-types';
import {
  INTERVAL_LABEL,
  TYPE_LABEL,
  STATUS_LABEL as CERTIFICATION_STATUS_LABEL,
  listCertifications,
  type Certification,
} from './certifications';
import { listReviews, reviewerStatusOf, ruleState } from './sod';
import { getReviewCampaign } from './reviewer-certification';
import { listSodPolicies } from './sod-policies';
import { ENTITY_STATUS_LABEL, entitlementStatus, roleStatus } from './entity-status';
import { CAMPAIGN_DUE, listCampaignDecisions } from './campaign-decisions';
import { accessById, riskApprovers, sodAccess, sodReviewSeed, sodReviewers } from './sod-seed';
import {
  INSIGHTS_SECTION_ID,
  MULTI_SEPARATOR,
  OVERVIEW_SECTION_ID,
  isPinnedSection,
  sectionDefById,
  type ReportOrganization,
  type ReportSectionV2,
  SECTION_CATALOGUE,
  SECTION_CATEGORY_ORDER,
  type SectionCategory,
  type SectionDef,
  type SectionFilterSource,
} from './governance-analytics-v2';

export interface DerivedRow {
  /** Stable within a section — `DataTable` keys on it. */
  id: string;
  /** Column id → cell value. `risk` cells carry the score so the chip can tier it. */
  [columnId: string]: string | number;
}

export interface DerivedChart {
  id: string;
  title: string;
  shape: 'donut' | 'bar';
  data: { label: string; value: number; color: string }[];
}

export interface DerivedKpi {
  id: string;
  label: string;
  value: string;
  hint?: string;
}

export interface DerivedSection {
  def: SectionDef;
  rows: DerivedRow[];
  charts: DerivedChart[];
  /** What the reader narrowed to, printed under the section title. Empty when nothing. */
  filterSummary: string;
  /** Headline figures — Overview is a KPI grid, not a table. */
  kpis?: DerivedKpi[];
  /** What needs attention — Insights is a list of findings, not a table. */
  insights?: DerivedInsight[];
  /**
   * This section's own finding, when it has one. Read once here and shown twice — in the
   * Insights list and at the top of the section — so the two can never disagree.
   */
  insight?: DerivedInsight;
}

/**
 * One finding, as the Insights section prints it.
 *
 * Written the way a reviewer reads a finding: the headline is the finding with its number
 * ("4 critical policy violations"), the description says what it means and what to do,
 * and `from` names the section it was read off so the reader can go and check.
 */
export interface DerivedInsight {
  id: string;
  /** danger: act now · warning: watch it · success: in good shape. */
  tone: 'danger' | 'warning' | 'success';
  title: string;
  /** What was found and why it matters — the evidence, with the worst example named. */
  description: string;
  /** What to do about it, as one instruction. Absent when there is nothing to do. */
  action?: string;
  /** The section the finding came from — its title, as the report prints it. */
  from: string;
}

/** Risk tiers as chart marks — the readable red / orange / yellow / blue (`status.*.mark`). */
const RISK_COLOR: Record<RiskTier, string> = {
  low: 'var(--ds-color-status-info-mark)',
  medium: 'var(--ds-color-status-warning-mark)',
  high: 'var(--ds-color-status-caution-mark)',
  critical: 'var(--ds-color-status-danger-mark)',
};

/** How an entitlement can reach a person, in the order a grant is explained. */
const ROUTES = ['Direct', 'Via business role', 'Via technical role', 'Birthright'] as const;

/** The entitlements this report is about, before any section's own filters. */
function scopedEntitlements(org: ReportOrganization): EntitlementRow[] {
  const all = listEntitlementRows();
  if (org.scope === 'application' && org.value) {
    return all.filter((e) => e.applicationName === org.value);
  }
  // Department and governance-team scoping narrow *people*, not the permission catalogue —
  // every permission still exists, so the honest read is the full catalogue for both.
  return all;
}

/**
 * How many accounts hold this permission.
 *
 * Through `getEntitlementDetail`, which owns the account↔entitlement join — an
 * `AppAccountRow` deliberately does not carry its entitlement ids, and reproducing the
 * join here would be a second answer to a question the Directory already answers.
 */
function holdersOf(e: EntitlementRow): number {
  return getEntitlementDetail(e.id)?.accounts.length ?? 0;
}

/**
 * How many separation-of-duties rules a permission takes part in.
 *
 * Joined on name + application rather than on an id, because the SoD module carries its own
 * access catalogue: the two seeds describe the same permissions and do not share keys. A
 * permission the SoD catalogue has never heard of scores 0, which is the honest answer —
 * "no rule mentions it", not "no rule is broken".
 *
 * Counted as distinct rule *codes*, not instances. The same conflict firing for eleven
 * people is one rule the permission breaks, and reporting eleven would make a widely-held
 * permission look like a worse control failure than a rare one.
 */
const SOD_ACCESS_BY_KEY = new Map(
  sodAccess.map((a) => [`${a.name.toLowerCase()}|${a.appName.toLowerCase()}`, a.id]),
);

const SOD_CODES_BY_ACCESS = (() => {
  const byAccess = new Map<string, Set<string>>();
  for (const review of sodReviewSeed) {
    for (const rule of review.rules) {
      for (const accessId of rule.accessIds) {
        const codes = byAccess.get(accessId) ?? new Set<string>();
        codes.add(rule.code);
        byAccess.set(accessId, codes);
      }
    }
  }
  return byAccess;
})();

function ruleBreaksOf(e: EntitlementRow): number {
  const accessId = SOD_ACCESS_BY_KEY.get(`${e.name.toLowerCase()}|${e.applicationName.toLowerCase()}`);
  return accessId ? (SOD_CODES_BY_ACCESS.get(accessId)?.size ?? 0) : 0;
}

// ---- section 1: how people got their access ---------------------------

/**
 * Every entitlement each user identity holds, the app account it sits on, and how it got
 * there. Checked in the order a grant is explained: a business role the person holds, then
 * a technical role, then an active birthright policy that hands it out — and only when none
 * of them covers it, a direct assignment. "Assigned through" names the role or policy, so a
 * reviewer can go from a grant to the thing to change.
 */
function deriveAccessDistribution(def: SectionDef, cfg: ReportSectionV2, org: ReportOrganization): DerivedSection {
  const routes = filterSetOf(cfg, 'route');
  const riskFilter = filterOf(cfg, 'risk');

  const people = new Map(listUserIdentities().map((u) => [u.id, u]));
  const entitlements = new Map(scopedEntitlements(org).map((e) => [e.id, e]));
  const roles = listRoleFacts();

  // person → the roles that grant each entitlement, business roles first.
  const viaRole = new Map<string, { route: string; name: string }>();
  for (const type of ['Business role', 'Technical role'] as const) {
    for (const role of roles.filter((r) => r.roleType === type)) {
      for (const m of role.members) {
        for (const eid of role.permissionIds) {
          const key = `${m.id}|${eid}`;
          if (!viaRole.has(key)) viaRole.set(key, { route: type === 'Business role' ? 'Via business role' : 'Via technical role', name: role.name });
        }
      }
    }
  }
  const viaBirthright = new Map<string, string>();
  for (const p of listBirthrightPolicies()) {
    if (p.status !== 'active') continue;
    for (const e of getBirthrightPolicy(p.id)?.entitlements ?? []) if (!viaBirthright.has(e.id)) viaBirthright.set(e.id, p.name);
  }

  const rows: DerivedRow[] = [];
  for (const a of appAccounts) {
    const person = a.identityId ? people.get(a.identityId) : undefined;
    if (!person) continue;
    if (!inScope(org, { department: person.department })) continue;
    for (const eid of a.entitlementIds) {
      const e = entitlements.get(eid);
      if (!e || !matchesTier(riskFilter, e.risk)) continue;
      const role = viaRole.get(`${person.id}|${eid}`);
      const policy = role ? undefined : viaBirthright.get(eid);
      const route = role?.route ?? (policy ? 'Birthright' : 'Direct');
      if (routes && !routes.has(route)) continue;
      rows.push({
        id: `${a.id}:${eid}`,
        user: person.name,
        userEmail: person.email,
        // The account as the application knows it — its email, not a local username.
        account: a.email,
        permission: e.name,
        app: e.applicationName,
        route,
        source: role?.name ?? policy ?? '—',
        risk: e.risk,
      });
    }
  }
  rows.sort((x, y) => String(x.user).localeCompare(String(y.user)) || String(x.app).localeCompare(String(y.app)));

  const riskBuckets = new Map<RiskTier, number>();
  for (const r of rows) {
    const t = riskTier(Number(r.risk));
    riskBuckets.set(t, (riskBuckets.get(t) ?? 0) + 1);
  }

  return {
    def,
    rows,
    charts: [
      {
        id: 'by-route',
        title: 'Access by Assignment Method',
        shape: 'donut',
        data: ROUTES.map((route, i) => ({
          label: route,
          value: rows.filter((r) => r.route === route).length,
          color: ROUTE_COLORS[i % ROUTE_COLORS.length],
        })).filter((d) => d.value > 0),
      },
      {
        id: 'by-risk',
        title: 'Access by Risk Level',
        shape: 'bar',
        data: (['critical', 'high', 'medium', 'low'] as RiskTier[])
          .filter((t) => riskBuckets.has(t))
          .map((t) => ({ label: RISK_TIER_LABEL[t], value: riskBuckets.get(t) ?? 0, color: RISK_COLOR[t] })),
      },
    ],
    filterSummary: summariseFilters(def, cfg),
  };
}

/** Access routes are categories, not verdicts — the chart series, in route order. */
const ROUTE_COLORS = [
  'var(--ds-color-chart-series1)',
  'var(--ds-color-chart-series2)',
  'var(--ds-color-chart-series3)',
  'var(--ds-color-chart-series4)',
];

// ---- section 2: all permissions ---------------------------------------

function deriveAllPermissions(def: SectionDef, cfg: ReportSectionV2, org: ReportOrganization): DerivedSection {
  const appFilter = cfg.filters.application ?? 'All';
  const appSet = filterSetOf(cfg, 'application');
  const minRisk = cfg.filters.minRisk ?? 'All';
  const floor = minRisk === 'All' ? -1 : Number(minRisk);

  const apps = listApplications();

  const statusSet = filterSetOf(cfg, 'status');
  let items = scopedEntitlements(org).filter((e) => e.risk > floor);
  if (appSet) items = items.filter((e) => appSet.has(e.applicationName));
  if (statusSet) items = items.filter((e) => statusSet.has(ENTITY_STATUS_LABEL[entitlementStatus(e.id)]));
  items = [...items].sort((a, b) => b.risk - a.risk);

  const rows: DerivedRow[] = items.map((e) => {
    const app = apps.find((a) => a.id === e.applicationId);
    // The entitlement's own owners — the people and the Governance Teams accountable for it.
    const detail = getEntitlementDetail(e.id);
    const parties = detail ? entityAccountable('entitlement', e.id, detail.entitlement.ownerIds ?? []) : [];
    const names = (kind: 'person' | 'team') =>
      parties.filter((p) => p.kind === kind).map((p) => p.name).join(LIST_SEPARATOR);
    return {
      id: e.id,
      permission: e.name,
      description: e.description || '—',
      app: e.applicationName,
      status: ENTITY_STATUS_LABEL[entitlementStatus(e.id)],
      people: holdersOf(e),
      owners: names('person'),
      teams: names('team'),
      // "Ownership" is whether anyone answers for it — the gap is the point, so it is a
      // status rather than a name nobody can act on when it is missing.
      owner: app && app.ownerCount > 0 ? 'Assigned' : 'Unassigned',
      breaks: ruleBreaksOf(e),
      risk: e.risk,
    };
  });

  const riskBuckets = new Map<RiskTier, number>();
  for (const e of items) {
    const t = riskTier(e.risk);
    riskBuckets.set(t, (riskBuckets.get(t) ?? 0) + 1);
  }

  return {
    def,
    rows,
    charts: [
      {
        id: 'riskiest',
        title: 'Top Entitlements by Risk Score',
        shape: 'bar',
        // Top eight: a ranked bar chart of forty permissions is a wall, and the tail is
        // exactly the part nobody is going to act on.
        // Qualified by application: "Super Admin" exists in three tenants, and an
        // unqualified label would both repeat itself down the axis and collide as a
        // React key.
        data: items.slice(0, 8).map((e) => ({
          label: `${e.name} (${e.applicationName})`,
          value: e.risk,
          color: RISK_COLOR[riskTier(e.risk)],
        })),
      },
      {
        id: 'by-risk',
        title: 'Entitlements by Risk Level',
        shape: 'donut',
        data: (['critical', 'high', 'medium', 'low'] as RiskTier[])
          .filter((t) => riskBuckets.has(t))
          .map((t) => ({ label: RISK_TIER_LABEL[t], value: riskBuckets.get(t) ?? 0, color: RISK_COLOR[t] })),
      },
    ],
    filterSummary: summarize([
      appFilter !== 'All' ? `${def.filters[0].label}: ${appFilter}` : null,
      minRisk !== 'All' ? `${def.filters[1].label}: ${minRisk}` : null,
    ]),
  };
}

const summarize = (parts: (string | null)[]) => parts.filter(Boolean).join(' · ');

// ---- shared pieces for the catalogue's other sections -----------------

type Derive = (def: SectionDef, cfg: ReportSectionV2, org: ReportOrganization) => DerivedSection;

const TIERS: RiskTier[] = ['critical', 'high', 'medium', 'low'];

/** Colours for categories that carry no meaning of their own — status, kind, route. */
/** Categories with no meaning of their own take the design system's chart series — never status hues. */
const CATEGORY_COLORS = [
  'var(--ds-color-chart-series1)',
  'var(--ds-color-chart-series2)',
  'var(--ds-color-chart-series3)',
  'var(--ds-color-chart-series4)',
  'var(--ds-color-chart-series5)',
];

/**
 * Every status word a section can print, and what it asks of the reader. Green is
 * "nothing to do", amber "look at this", red "this is a gap"; lifecycle words that are
 * neither — Scheduled — stay neutral or informational; Draft is amber, not live yet. One map for the table's
 * chip and the donut's slice, so the two never colour the same word differently.
 */
export const STATUS_TONE: Record<string, 'info' | 'success' | 'warning' | 'caution' | 'danger' | 'neutral'> = {
  Assigned: 'success',
  Unassigned: 'warning',
  // Ownership is one question: there is an owner, or there is not. Same words as
  // the Ownership filter, and the same hues as every other gap in this report —
  // green when nothing is missing, red when it is.
  Owned: 'success',
  'No owner': 'danger',
  Active: 'success',
  Inactive: 'neutral',
  Leaving: 'warning',
  Left: 'danger',
  Suspended: 'warning',
  'Awaiting sponsor': 'caution',
  'Awaiting approval': 'caution',
  Draft: 'warning',
  // Review decisions, toned by what they did to access: kept is green, taken away is red,
  // kept with a condition is amber, handed on is blue, and nothing decided yet stays grey.
  Approved: 'success',
  Rejected: 'danger',
  'Conditionally certified': 'warning',
  Reassigned: 'info',
  Linked: 'success',
  Ignored: 'neutral',
  Deleted: 'danger',
  'No action': 'neutral',
  // Campaign states, as the Certifications page tones them: ready = waiting on you
  // (amber), scheduled = starts on its own (blue), launched = in review (orange — the
  // page's brand tone, which has no status twin), completed = green.
  'Ready to Launch': 'warning',
  Scheduled: 'info',
  Launched: 'caution',
  Completed: 'success',
  Removed: 'info',
  'Risk accepted': 'caution',
  // Work states — the review queue's donut. A state is a verdict, so it takes a status hue.
  'Not started': 'neutral',
  'In progress': 'info',
  Done: 'success',
  // Application directory chips: discovery source is informational, authorization
  // is a verdict. Same words the Applications list uses.
  Direct: 'info',
  IAM: 'info',
  PAM: 'info',
  Authorized: 'success',
  'Not authorized': 'warning',
};

/** A count of something, not a score — one colour, so the bars are compared by length. */
const COUNT_COLOR = 'var(--ds-color-status-info-mark)';

/**
 * Option words that were renamed after reports were saved with them. A saved "Given
 * directly" still means Direct, so the old word is read as the new one rather than
 * silently matching nothing.
 */
const LEGACY_VALUE: Record<string, string> = {
  'Given directly': 'Direct',
  'Through a business role': 'Via business role',
  'Through a technical role': 'Via technical role',
  'Given automatically': 'Birthright',
  'One after another': 'Sequential',
  'At the same time': 'Parallel',
  'Depends on the request': 'Conditional',
  'No sign-off': 'No approval',
  'Has work left': 'In progress',
  'All done': 'Completed',
};

/** How a `list` cell joins its names — the renderer splits on it, an export shows it as is. */
export const LIST_SEPARATOR = ', ';

const filterOf = (cfg: ReportSectionV2, id: string) => {
  const v = cfg.filters[id] ?? 'All';
  return v
    .split(MULTI_SEPARATOR)
    .map((part) => LEGACY_VALUE[part] ?? part)
    .join(MULTI_SEPARATOR);
};

/** A multi-select filter's choices, or null when it is not restricting anything. */
const filterSetOf = (cfg: ReportSectionV2, id: string): Set<string> | null => {
  const v = filterOf(cfg, id);
  return v === 'All' ? null : new Set(v.split(MULTI_SEPARATOR));
};

/** Risk level is a multi-select: "All", or the chosen tiers joined — one tier still matches. */
const matchesTier = (filter: string, score: number) =>
  filter === 'All' || filter.split(MULTI_SEPARATOR).includes(RISK_TIER_LABEL[riskTier(score)]);

/**
 * Whether an Ownership filter keeps a row. "Owned" / "No owner" today; "Has an owner" /
 * "Nobody" are what reports saved before the wording was unified still carry.
 */
const matchesOwnership = (filter: string, owned: boolean) =>
  filter === 'All' || (filter === 'No owner' || filter === 'Nobody' ? !owned : owned);

/** "Label: value" for every filter the reader moved off "All", in the def's order. */
function summariseFilters(def: SectionDef, cfg: ReportSectionV2): string {
  return summarize(
    def.filters.map((f) => {
      const v = filterOf(cfg, f.id);
      return v !== 'All' ? `${f.label}: ${v}` : null;
    }),
  );
}

function tierChart(id: string, title: string, shape: 'donut' | 'bar', scores: number[]): DerivedChart {
  const counts = new Map<RiskTier, number>();
  for (const s of scores) counts.set(riskTier(s), (counts.get(riskTier(s)) ?? 0) + 1);
  return {
    id,
    title,
    shape,
    data: TIERS.filter((t) => counts.has(t)).map((t) => ({
      label: RISK_TIER_LABEL[t],
      value: counts.get(t) ?? 0,
      color: RISK_COLOR[t],
    })),
  };
}

/**
 * How often each label occurs. `order` fixes the sequence for a known vocabulary so the
 * legend reads the same in every report; without it, largest first.
 */
function countChart(
  id: string,
  title: string,
  shape: 'donut' | 'bar',
  labels: string[],
  order?: string[],
): DerivedChart {
  const counts = new Map<string, number>();
  for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
  const keys = order
    ? order.filter((k) => counts.has(k))
    : Array.from(counts.keys()).sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || a.localeCompare(b));
  return {
    id,
    title,
    shape,
    data: keys.slice(0, shape === 'bar' ? 8 : keys.length).map((k, i) => ({
      label: k,
      value: counts.get(k) ?? 0,
      color:
        shape === 'bar'
          ? COUNT_COLOR
          : STATUS_TONE[k]
            ? `var(--ds-color-status-${STATUS_TONE[k]}-mark)`
            : CATEGORY_COLORS[i % CATEGORY_COLORS.length],
    })),
  };
}

/** The top eight by a value — a ranked bar chart of everything is a wall. */
function topChart(
  id: string,
  title: string,
  items: { label: string; value: number; risk?: number }[],
): DerivedChart {
  return {
    id,
    title,
    shape: 'bar',
    data: [...items]
      .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
      .slice(0, 8)
      .filter((i) => i.value > 0)
      .map((i) => ({
        label: i.label,
        value: i.value,
        color: i.risk === undefined ? COUNT_COLOR : RISK_COLOR[riskTier(i.risk)],
      })),
  };
}

/** One accountable party as a cell: the first name, and how many more stand behind it. */
/** The individual owners and the Governance Teams, each as a `list` cell. */
function ownerLists(parties: AccountableParty[]): { owners: string; teams: string } {
  const of = (kind: AccountableParty['kind']) =>
    parties.filter((p) => p.kind === kind).map((p) => p.name).join(LIST_SEPARATOR);
  return { owners: of('person'), teams: of('team') };
}

function ownerLabel(parties: AccountableParty[]): string {
  if (parties.length === 0) return NOBODY;
  return parties.length === 1 ? parties[0].name : `${parties[0].name} +${parties.length - 1}`;
}

/** What an ownership cell says when there is no owner — the renderer reads it as a gap. */
export const NOBODY = 'Nobody';

/**
 * A user identity is Active or Inactive in reports. The lifecycle has more states — leaving,
 * left, suspended, awaiting a sponsor — but for "should this person still have access" they
 * all answer the same way, and one more word per state is a legend nobody reads.
 */
const activeLabel = (status: IdentityStatus) => (status === 'active' ? 'Active' : 'Inactive');

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Whether the report's organisation covers this thing.
 *
 * Each section knows which of the three handles it carries — a department on a person,
 * an application, a governance-team charter — and asks only about those. A section that
 * carries none of them (an approval rule is not "in" a department) answers yes, which is
 * the same honest read `scopedEntitlements` gives for the permission catalogue.
 */
function inScope(
  org: ReportOrganization,
  handles: { department?: string; applications?: string[]; governed?: { type: OwnedEntityType; id: string } },
): boolean {
  if (org.scope === 'entire' || !org.value) return true;
  if (org.scope === 'department') return handles.department === undefined || handles.department === org.value;
  if (org.scope === 'application') return !handles.applications || handles.applications.includes(org.value);
  if (!handles.governed) return true;
  return listGoverningTeams(handles.governed.type, handles.governed.id).some((t) => t.name === org.value);
}

// ---- access: accounts violating policies ------------------------------

/** Severity as a reader names it, most serious first — the order of the risk chart too. */
const SEVERITY_LABEL: Record<string, string> = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' };
const SEVERITY_ORDER = ['Critical', 'High', 'Medium', 'Low'];

function deriveViolations(def: SectionDef, cfg: ReportSectionV2, org: ReportOrganization): DerivedSection {
  const policies = filterSetOf(cfg, 'policy');
  const levels = filterSetOf(cfg, 'risk');
  // A violation is as serious as the policy it breaks.
  const severityOf = new Map(listSodPolicies().map((p) => [p.id, SEVERITY_LABEL[p.severity] ?? 'Low']));

  const rows: DerivedRow[] = [];
  for (const review of listReviews()) {
    for (const rule of review.rules) {
      // A resolved rule is access already taken away; an accepted one is still held.
      if (ruleState(review, rule) === 'resolved') continue;
      const accesses = rule.accessIds.map((id) => accessById[id]).filter(Boolean);
      const apps = Array.from(new Set(accesses.map((a) => a.appName)));
      if (!inScope(org, { department: review.userDepartment, applications: apps })) continue;
      const policy = review.policyNames[review.policyIds.indexOf(rule.policyId)] ?? rule.code;
      const severity = severityOf.get(rule.policyId) ?? 'Low';
      if (policies && !policies.has(policy)) continue;
      if (levels && !levels.has(severity)) continue;
      rows.push({
        id: `${review.id}:${rule.id}`,
        person: review.userName,
        personEmail: review.userEmail,
        policy,
        rule: rule.label || rule.code,
        severity,
      });
    }
  }
  rows.sort(
    (a, b) =>
      SEVERITY_ORDER.indexOf(String(a.severity)) - SEVERITY_ORDER.indexOf(String(b.severity)) ||
      String(a.person).localeCompare(String(b.person)),
  );

  return {
    def,
    rows,
    charts: [
      // Users, not violations: one person breaking a policy through three rule pairs is one
      // person to remediate, and counting them three times inflates the policy's bar.
      countChart(
        'by-policy',
        'User identities in violation by SoD policy',
        'bar',
        // One entry per (policy, user) pair — a Map keyed on both, then the policy of each.
        Array.from(new Map(rows.map((r) => [`${r.policy}|${r.person}`, String(r.policy)])).values()),
      ),
      countChart('by-risk', 'Violations by risk level', 'donut', rows.map((r) => String(r.severity)), SEVERITY_ORDER),
    ],
    filterSummary: summariseFilters(def, cfg),
  };
}

// ---- access: SoD policies ----------------------------------------------

/** Policy statuses in the order every status chart reads them. */
const POLICY_STATUSES = ['Active', 'Inactive', 'Draft'];

function deriveSodPolicies(def: SectionDef, cfg: ReportSectionV2): DerivedSection {
  const statusSet = filterSetOf(cfg, 'status');
  const levels = filterSetOf(cfg, 'risk');

  // Open violations per policy: rules still held (not resolved), one per review and rule.
  const open = new Map<string, number>();
  for (const review of listReviews()) {
    for (const rule of review.rules) {
      if (ruleState(review, rule) === 'resolved') continue;
      open.set(rule.policyId, (open.get(rule.policyId) ?? 0) + 1);
    }
  }

  const rows = listSodPolicies()
    .map((p) => ({
      id: p.id,
      policy: p.name,
      status: cap(p.status),
      severity: SEVERITY_LABEL[p.severity] ?? 'Low',
      violations: open.get(p.id) ?? 0,
      updated: formatDateTime(p.updatedOn),
    }))
    .filter((r) => !statusSet || statusSet.has(r.status))
    .filter((r) => !levels || levels.has(r.severity))
    .sort(
      (a, b) =>
        b.violations - a.violations ||
        SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) ||
        a.policy.localeCompare(b.policy),
    );

  return {
    def,
    rows,
    charts: [
      countChart('by-status', 'SoD policies by status', 'donut', rows.map((r) => r.status), POLICY_STATUSES),
      topChart('by-violations', 'Top SoD policies by open violations', rows.map((r) => ({ label: r.policy, value: r.violations }))),
    ],
    filterSummary: summariseFilters(def, cfg),
  };
}

// ---- access: joining rules ---------------------------------------------

/**
 * Who a birthright policy applies to. A policy records what it grants, not who receives
 * it, so its audience is read from what it is for: every employee, a department's people,
 * or the contractors. A policy named after a department covers that department; any other
 * covers nobody until it says who it is for.
 */
function birthrightAudience(policyId: string, policyName: string, people: UserIdentityRow[]): number {
  if (policyId === 'br-all-employees') return people.filter((u) => u.kind === 'internal').length;
  if (policyId === 'br-contractor') return people.filter((u) => u.kind === 'external').length;
  const name = policyName.toLowerCase();
  const department = Array.from(new Set(people.map((u) => u.department))).find((d) => name.includes(d.toLowerCase()));
  return department ? people.filter((u) => u.department === department).length : 0;
}

function deriveJoiningRules(def: SectionDef, cfg: ReportSectionV2): DerivedSection {
  const people = listUserIdentities();
  const statusSet = filterSetOf(cfg, 'status');
  const rows: DerivedRow[] = listBirthrightPolicies()
    .filter((p) => !statusSet || statusSet.has(cap(p.status)))
    .map((p) => {
      const full = getBirthrightPolicy(p.id);
      const permissions = full?.entitlements.length ?? 0;
      const roles = (full?.technicalRoles.length ?? 0) + (full?.businessRoles.length ?? 0);
      return {
        id: p.id,
        policy: p.name,
        status: cap(p.status),
        // How many user identities the policy applies to.
        grants: birthrightAudience(p.id, p.name, people),
        permissions,
        roles,
        updated: formatDateTime(p.updatedAt),
      };
    })
    .sort((a, b) => Number(b.grants) - Number(a.grants));

  return {
    def,
    rows,
    charts: [
      topChart('by-grants', 'User identities per policy', rows.map((r) => ({ label: String(r.policy), value: Number(r.grants) }))),
      countChart('by-status', 'Policies by status', 'donut', rows.map((r) => String(r.status)), POLICY_STATUSES),
    ],
    filterSummary: summariseFilters(def, cfg),
  };
}

// ---- applications -------------------------------------------------------

function scopedApplications(org: ReportOrganization) {
  return listApplications().filter((a) =>
    inScope(org, { applications: [a.name], governed: { type: 'application', id: a.id } }),
  );
}

function deriveApplications(def: SectionDef, cfg: ReportSectionV2, org: ReportOrganization): DerivedSection {
  const types = filterSetOf(cfg, 'appType');
  const authFilter = filterOf(cfg, 'authorization');
  const ownerFilter = filterOf(cfg, 'owner');

  // Unauthorized is every application IGA cannot yet act on — authorization still pending.
  const rows = scopedApplications(org)
    .filter((a) => !types || types.has(a.appType))
    .filter((a) => authFilter === 'All' || (authFilter === 'Authorized') === (a.authorizationStatus === 'authorized'))
    .map((a) => {
      const parties = applicationAccountable(a.id);
      const synced = lastSyncAt(a.id);
      return {
        id: a.id,
        app: a.name,
        appType: a.appType,
        discoverySource: a.discoverySource,
        authorization: a.authorizationStatus === 'authorized' ? 'Authorized' : 'Not authorized',
        // Stated, not dashed: a freshly onboarded application has never synced, and
        // that is the fact rather than a missing one. Same words as the directory.
        lastSynced: synced ? formatDateTime(synced) : 'Never synced',
        people: a.accountCount,
        permissions: a.entitlementCount,
        owner: ownerLabel(parties),
        ...ownerLists(parties),
        primaryOwner: parties[0]?.name ?? NOBODY,
        // Not a column: feeds the ownership chart and finding. A team counts —
        // someone is accountable, or nobody is. A backup is not a third state.
        ownership: parties.length === 0 ? 'No owner' : 'Owned',
      };
    })
    .filter((r) => matchesOwnership(ownerFilter, r.owner !== NOBODY))
    .sort((a, b) => a.app.localeCompare(b.app));

  return {
    def,
    rows,
    charts: [
      countChart('by-ownership', 'Applications by ownership', 'donut', rows.map((r) => r.ownership), OWNERSHIP_ORDER),
      countChart('by-owner', 'Applications per owner', 'bar', rows.map((r) => r.primaryOwner).filter((o) => o !== NOBODY)),
    ],
    filterSummary: summariseFilters(def, cfg),
  };
}

const OWNERSHIP_ORDER = ['No owner', 'Owned'];

// ---- people -------------------------------------------------------------

/** Distinct permissions each person holds, across every account they own. */
function permissionsByIdentity(): Map<string, Set<string>> {
  const held = new Map<string, Set<string>>();
  for (const account of listAppAccounts()) {
    if (!account.identityId) continue;
    const ids = held.get(account.identityId) ?? new Set<string>();
    for (const e of getAppAccountDetail(account.id)?.entitlements ?? []) ids.add(e.id);
    held.set(account.identityId, ids);
  }
  return held;
}

/** Applications each person has an account in — what an application-scoped report reads people by. */
function applicationsByIdentity(): Map<string, string[]> {
  const apps = new Map<string, string[]>();
  for (const a of listAppAccounts()) {
    if (a.identityId) apps.set(a.identityId, [...(apps.get(a.identityId) ?? []), a.applicationName]);
  }
  return apps;
}

/**
 * Managers and the employees who report to them — one row per direct report, grouped by
 * manager, so a manager's team reads as a block. A manager with no reports is not a row.
 */
function deriveManagerReports(def: SectionDef, cfg: ReportSectionV2, org: ReportOrganization): DerivedSection {
  const managers = filterSetOf(cfg, 'manager');
  const departments = filterSetOf(cfg, 'department');
  const statusFilter = filterOf(cfg, 'identityStatus');
  const held = permissionsByIdentity();
  const appsOf = applicationsByIdentity();
  const people = listUserIdentities();
  const nameOf = new Map(people.map((u) => [u.id, u.name]));
  const emailOf = new Map(people.map((u) => [u.id, u.email]));
  const statusOf = new Map(people.map((u) => [u.id, activeLabel(u.status)]));
  const departmentOf = new Map(people.map((u) => [u.id, u.department]));

  const rows = people
    .map((u) => ({ u, managerId: managerIdOf(u.id) }))
    .filter(({ managerId }) => managerId !== null)
    .filter(({ u }) => inScope(org, { department: u.department, applications: appsOf.get(u.id) ?? [] }))
    .map(({ u, managerId }) => ({
      id: `${managerId}:${u.id}`,
      manager: nameOf.get(managerId!) ?? managerId!,
      managerEmail: emailOf.get(managerId!) ?? '',
      managerStatus: statusOf.get(managerId!) ?? 'Inactive',
      person: u.name,
      personEmail: u.email,
      // The manager's department — the column and the Manager department filter both read it.
      department: departmentOf.get(managerId!) ?? '',
      status: activeLabel(u.status),
      permissions: held.get(u.id)?.size ?? 0,
    }))
    .filter((r) => !managers || managers.has(r.manager))
    .filter((r) => !departments || departments.has(r.department))
    .filter((r) => statusFilter === 'All' || (statusFilter === 'Active') === (r.status === 'Active'))
    .sort((a, b) => a.manager.localeCompare(b.manager) || a.person.localeCompare(b.person));

  return {
    def,
    rows,
    charts: [
      countChart('by-manager', 'Direct reports per manager', 'bar', rows.map((r) => r.manager)),
      countChart('by-status', 'Direct reports by status', 'donut', rows.map((r) => r.status), ['Active', 'Inactive']),
    ],
    filterSummary: summariseFilters(def, cfg),
  };
}

function deriveIdentities(def: SectionDef, cfg: ReportSectionV2, org: ReportOrganization): DerivedSection {
  const statusFilter = filterOf(cfg, 'status');
  const departments = filterSetOf(cfg, 'department');
  const locations = filterSetOf(cfg, 'location');
  const appsOf = applicationsByIdentity();
  // Roles each user identity is a member of, counted by kind.
  const roleCount = new Map<string, { technical: number; business: number }>();
  for (const role of listRoleFacts()) {
    for (const m of role.members) {
      const c = roleCount.get(m.id) ?? { technical: 0, business: 0 };
      if (role.roleType === 'Technical role') c.technical += 1;
      else c.business += 1;
      roleCount.set(m.id, c);
    }
  }

  const people = listUserIdentities()
    .filter((u) => inScope(org, { department: u.department, applications: appsOf.get(u.id) ?? [] }))
    // Active is active; Inactive is everyone who is not — left, leaving, suspended or not yet started.
    .filter((u) => statusFilter === 'All' || (statusFilter === 'Active') === (u.status === 'active'))
    .filter((u) => !departments || departments.has(u.department))
    .filter((u) => !locations || locations.has(identityLocation(u.id)));

  const rows = people
    .map((u) => ({
      id: u.id,
      person: u.name,
      personEmail: u.email,
      status: activeLabel(u.status),
      accounts: appsOf.get(u.id)?.length ?? 0,
      technicalRoles: roleCount.get(u.id)?.technical ?? 0,
      businessRoles: roleCount.get(u.id)?.business ?? 0,
    }))
    .sort((a, b) => a.person.localeCompare(b.person));

  return {
    def,
    rows,
    charts: [
      countChart('by-status', 'User identities by status', 'donut', rows.map((r) => r.status), ['Active', 'Inactive']),
    ],
    filterSummary: summariseFilters(def, cfg),
  };
}

/**
 * When an orphan account was detected: the account sync that brought it in with no identity
 * to correlate to. An account does not record this itself, so it is read from the
 * application's reconciliation history — the successful runs that touched accounts, one
 * fixed per account so the same orphan always reads the same date.
 */
function orphanDetectedAt(accountId: string, applicationId: string): string {
  const runs = listObjectSyncRuns(applicationId)
    .filter((r) => r.outcome !== 'failed' && r.changes.some((c) => c.type === 'accounts'))
    .sort((a, b) => a.at.localeCompare(b.at));
  if (runs.length === 0) return '\u2014';
  const h = [...accountId].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  return formatDateTime(runs[h % runs.length].at);
}

function deriveOrphans(def: SectionDef, cfg: ReportSectionV2, org: ReportOrganization): DerivedSection {
  const appSet = filterSetOf(cfg, 'application');

  const rows = listAppAccounts()
    .filter((a) => a.orphan)
    .filter((a) => inScope(org, { applications: [a.applicationName], governed: { type: 'application', id: a.applicationId } }))
    .filter((a) => !appSet || appSet.has(a.applicationName))
    .map((a) => {
      const entitlements = getAppAccountDetail(a.id)?.entitlements ?? [];
      return {
        id: a.id,
        // Avatar, name and email like every person cell. Orphans often carry only a login
        // (svc-backup@acme.onmicrosoft.com), so its local part stands in for the name.
        account: a.accountName.includes('@') && !a.email ? a.accountName.split('@')[0] : a.accountName,
        accountEmail: a.email || (a.accountName.includes('@') ? a.accountName : ''),
        app: a.applicationName,
        // Nobody owns the account; whoever owns the app is the one who has to claim or close it.
        owner: ownerLabel(applicationAccountable(a.applicationId)),
        permissions: entitlements.length,
        detected: orphanDetectedAt(a.id, a.applicationId),
      };
    })
    // The accounts that can still do something come first.
    .sort((a, b) => b.permissions - a.permissions || a.account.localeCompare(b.account));

  return {
    def,
    rows,
    charts: [
      countChart('by-app', 'Orphan accounts by application', 'bar', rows.map((r) => r.app)),
      // The orphans that can do the most, by name — same id so saved reports keep the chart.
      topChart(
        'by-access',
        'Top orphan accounts by entitlements',
        rows.map((r) => ({ label: String(r.account), value: r.permissions })),
      ),
    ],
    filterSummary: summariseFilters(def, cfg),
  };
}

// ---- roles --------------------------------------------------------------

/**
 * Every role, both kinds, in one shape.
 *
 * A business role grants its own permissions *and* everything its technical roles grant,
 * so its permission count is the union — counting only the direct ones would make the
 * broadest roles look the narrowest.
 */
interface RoleFacts {
  id: string;
  name: string;
  roleType: 'Business role' | 'Technical role';
  ownedType: OwnedEntityType;
  risk: number;
  members: UserIdentityRow[];
  permissionIds: Set<string>;
  applications: string[];
  parties: AccountableParty[];
  /** Technical roles only: the business roles that bundle it. */
  bundledBy: string[];
}

function listRoleFacts(): RoleFacts[] {
  const technical = listTechnicalRoleRows().flatMap((row) => {
    const d = getTechnicalRoleDetail(row.id);
    if (!d) return [];
    return [{ row, d }];
  });
  const business = listBusinessRoleRows().flatMap((row) => {
    const d = getBusinessRoleDetail(row.id);
    if (!d) return [];
    return [{ row, d }];
  });
  const techById = new Map(technical.map((t) => [t.row.id, t]));

  const facts: RoleFacts[] = [];
  for (const { row, d } of business) {
    const ents = [...d.entitlements];
    for (const tid of d.role.technicalRoleIds) ents.push(...(techById.get(tid)?.d.entitlements ?? []));
    facts.push({
      id: row.id,
      name: row.name,
      roleType: 'Business role',
      ownedType: 'business-role',
      risk: row.risk,
      members: d.members,
      permissionIds: new Set(ents.map((e) => e.id)),
      applications: Array.from(new Set(ents.map((e) => e.applicationName))).sort(),
      parties: entityAccountable('business-role', row.id, d.role.ownerIds),
      bundledBy: [],
    });
  }
  for (const { row, d } of technical) {
    facts.push({
      id: row.id,
      name: row.name,
      roleType: 'Technical role',
      ownedType: 'technical-role',
      risk: row.risk,
      members: d.members,
      permissionIds: new Set(d.entitlements.map((e) => e.id)),
      applications: Array.from(new Set(d.entitlements.map((e) => e.applicationName))).sort(),
      parties: entityAccountable('technical-role', row.id, d.role.ownerIds),
      bundledBy: business.filter((b) => b.d.role.technicalRoleIds.includes(row.id)).map((b) => b.row.id),
    });
  }
  return facts;
}

const roleInScope = (org: ReportOrganization, r: RoleFacts) =>
  inScope(org, { applications: r.applications, governed: { type: r.ownedType, id: r.id } }) &&
  (org.scope !== 'department' || !org.value || r.members.some((m) => m.department === org.value));

/** One cell for "which app": a technical role usually lives in one, sometimes spans a few. */
const appLabel = (apps: string[]) =>
  apps.length === 0 ? '—' : apps.length <= 2 ? apps.join(', ') : `${apps[0]} +${apps.length - 1}`;

function deriveRoleOverview(roleType: RoleFacts['roleType'], label: string): Derive {
  return (def, cfg, org) => {
    const ownerFilter = filterOf(cfg, 'owner');
    const appSet = filterSetOf(cfg, 'application');
    const riskFilter = filterOf(cfg, 'risk');
    const statusSet = filterSetOf(cfg, 'status');

    const roles = listRoleFacts()
      .filter((r) => r.roleType === roleType && roleInScope(org, r))
      .filter((r) => matchesOwnership(ownerFilter, r.parties.length > 0))
      .filter((r) => !appSet || r.applications.some((a) => appSet.has(a)))
      .filter((r) => matchesTier(riskFilter, r.risk))
      .filter((r) => !statusSet || statusSet.has(ENTITY_STATUS_LABEL[roleStatus(r.id)]))
      .sort((a, b) => b.risk - a.risk || a.name.localeCompare(b.name));

    // Business role → the technical roles it bundles, read from the technical side.
    const bundles = new Map<string, string[]>();
    for (const t of listRoleFacts().filter((f) => f.roleType === 'Technical role')) {
      for (const bid of t.bundledBy) bundles.set(bid, [...(bundles.get(bid) ?? []), t.name]);
    }

    const rows: DerivedRow[] = roles.map((r) => ({
      id: r.id,
      role: r.name,
      status: ENTITY_STATUS_LABEL[roleStatus(r.id)],
      techRoles: (bundles.get(r.id) ?? []).join(LIST_SEPARATOR),
      app: appLabel(r.applications),
      people: r.members.length,
      permissions: r.permissionIds.size,
      owner: ownerLabel(r.parties),
      ...ownerLists(r.parties),
      risk: r.risk,
    }));

    return {
      def,
      rows,
      charts: [
        topChart('largest', `Largest ${label}`, roles.map((r) => ({ label: r.name, value: r.members.length }))),
        tierChart('by-risk', `${label} by Risk Level`, 'donut', roles.map((r) => r.risk)),
      ],
      filterSummary: summariseFilters(def, cfg),
    };
  };
}

const MEMBERSHIP_ROUTES = ['Direct', 'Via business role', 'Birthright'];

function deriveRoleMembership(def: SectionDef, cfg: ReportSectionV2, org: ReportOrganization): DerivedSection {
  const typeFilter = filterOf(cfg, 'roleType');
  const routes = filterSetOf(cfg, 'route');
  const identityFilter = filterOf(cfg, 'identityStatus');
  const roles = listRoleFacts();
  const byId = new Map(roles.map((r) => [r.id, r]));

  // A role an active joining rule hands out reached its members automatically.
  const automatic = new Set<string>();
  for (const p of listBirthrightPolicies()) {
    if (p.status !== 'active') continue;
    const full = getBirthrightPolicy(p.id);
    for (const r of [...(full?.technicalRoles ?? []), ...(full?.businessRoles ?? [])]) automatic.add(r.id);
  }

  const routeOfMember = (role: RoleFacts, personId: string) => {
    if (automatic.has(role.id)) return 'Birthright';
    const viaBusiness = role.bundledBy.some((bid) => byId.get(bid)?.members.some((m) => m.id === personId));
    return viaBusiness ? 'Via business role' : 'Direct';
  };

  const rows: DerivedRow[] = [];
  for (const role of roles) {
    if (typeFilter !== 'All' && role.roleType !== typeFilter) continue;
    if (!inScope(org, { applications: role.applications, governed: { type: role.ownedType, id: role.id } })) continue;
    for (const m of role.members) {
      if (!inScope(org, { department: m.department })) continue;
      if (identityFilter !== 'All' && (identityFilter === 'Active') !== (m.status === 'active')) continue;
      const route = routeOfMember(role, m.id);
      if (routes && !routes.has(route)) continue;
      rows.push({
        id: `${role.id}:${m.id}`,
        person: m.name,
        personEmail: m.email,
        role: role.name,
        roleType: role.roleType,
        route,
        status: activeLabel(m.status),
      });
    }
  }
  rows.sort((a, b) => String(a.role).localeCompare(String(b.role)) || String(a.person).localeCompare(String(b.person)));

  return {
    def,
    rows,
    charts: [
      countChart('by-route', 'Assignments by method', 'donut', rows.map((r) => String(r.route)), MEMBERSHIP_ROUTES),
      countChart('largest', 'Largest roles', 'bar', rows.map((r) => String(r.role))),
    ],
    filterSummary: summariseFilters(def, cfg),
  };
}

/** When a role's current ownership was last set: the latest of its owners' and teams' dates. */
function lastAssignedAt(r: RoleFacts): string {
  const stamps = r.parties.map((p) =>
    p.kind === 'team' ? teamAddedAt(r.ownedType, r.id, p.id) : ownerAddedAt(r.ownedType, r.id, p.id),
  );
  const latest = stamps.filter(Boolean).sort().pop();
  return latest ? formatDateTime(latest) : '\u2014';
}

function deriveRoleOwnership(def: SectionDef, cfg: ReportSectionV2, org: ReportOrganization): DerivedSection {
  const typeFilter = filterOf(cfg, 'roleType');
  const ownerFilter = filterOf(cfg, 'owner');

  const rows = listRoleFacts()
    .filter((r) => roleInScope(org, r))
    .filter((r) => typeFilter === 'All' || r.roleType === typeFilter)
    .map((r) => {
      const people = r.parties.filter((p) => p.kind === 'person');
      const teams = r.parties.filter((p) => p.kind === 'team');
      return {
        id: r.id,
        role: r.name,
        roleType: r.roleType,
        owner: ownerLabel(people),
        team: ownerLabel(teams),
        ...ownerLists(r.parties),
        assignedAt: lastAssignedAt(r),
        // Same as Applications per Owner: the first accountable party, person or team.
        primaryOwner: r.parties[0]?.name ?? NOBODY,
        // A governance team is an owner. The only gap is a role with neither.
        status: r.parties.length === 0 ? 'No owner' : 'Owned',
      };
    })
    .filter((r) => matchesOwnership(ownerFilter, r.status === 'Owned'))
    .sort((a, b) => OWNERSHIP_ORDER.indexOf(a.status) - OWNERSHIP_ORDER.indexOf(b.status) || a.role.localeCompare(b.role));

  return {
    def,
    rows,
    charts: [
      countChart('by-status', 'Roles by ownership', 'donut', rows.map((r) => r.status), OWNERSHIP_ORDER),
      countChart('by-owner', 'Roles per owner', 'bar', rows.map((r) => r.primaryOwner).filter((o) => o !== NOBODY)),
    ],
    filterSummary: summariseFilters(def, cfg),
  };
}

function deriveUnusedRoles(def: SectionDef, cfg: ReportSectionV2, org: ReportOrganization): DerivedSection {
  const typeFilter = filterOf(cfg, 'roleType');
  const riskFilter = filterOf(cfg, 'risk');

  // Department scope is skipped on purpose: an empty role has no members to place in one.
  const roles = listRoleFacts()
    .filter((r) => r.members.length === 0)
    .filter((r) => inScope(org, { applications: r.applications, governed: { type: r.ownedType, id: r.id } }))
    .filter((r) => typeFilter === 'All' || r.roleType === typeFilter)
    .filter((r) => matchesTier(riskFilter, r.risk))
    .sort((a, b) => b.risk - a.risk || a.name.localeCompare(b.name));

  return {
    def,
    rows: roles.map((r) => ({
      id: r.id,
      role: r.name,
      roleType: r.roleType,
      members: r.members.length,
      permissions: r.permissionIds.size,
      risk: r.risk,
    })),
    charts: [
      topChart('tied-up', 'Entitlements per empty role', roles.map((r) => ({ label: r.name, value: r.permissionIds.size, risk: r.risk }))),
      tierChart('by-risk', 'Empty roles by risk level', 'donut', roles.map((r) => r.risk)),
    ],
    filterSummary: summariseFilters(def, cfg),
  };
}

// ---- access certification ----------------------------------------------

const DAY_MS = 86_400_000;

/** When reviewers have to be finished by — the launch plus the review window. */
function certificationDue(c: Certification): string {
  if (c.status === 'completed') return 'Finished';
  if (c.status === 'draft' || c.status === 'readyToLaunch') return 'Not launched';
  const start = c.timeline.launchOn ?? c.updatedOn;
  if (!c.timeline.reviewDurationDays) return '—';
  return formatDate(new Date(new Date(start).getTime() + c.timeline.reviewDurationDays * DAY_MS).toISOString());
}

const certificationApps = (c: Certification) =>
  Array.from(new Set(c.applicationIds.map((id) => listApplications().find((a) => a.id === id)?.name ?? id)));

function certificationCovers(c: Certification): string {
  const apps = certificationApps(c);
  if (apps.length > 0) return appLabel(apps);
  if (c.userIds.length > 0) return `${c.userIds.length} ${c.userIds.length === 1 ? 'user identity' : 'user identities'}`;
  return 'Everyone';
}

function deriveCertifications(def: SectionDef, cfg: ReportSectionV2, org: ReportOrganization): DerivedSection {
  const statuses = filterSetOf(cfg, 'status');
  const types = filterSetOf(cfg, 'campaignType');

  const certs = listCertifications()
    .filter((c) => inScope(org, { applications: certificationApps(c) }))
    .filter((c) => !statuses || statuses.has(CERTIFICATION_STATUS_LABEL[c.status]))
    .filter((c) => !types || types.has(TYPE_LABEL[c.type]))
    .sort((a, b) => b.updatedOn.localeCompare(a.updatedOn));

  return {
    def,
    rows: certs.map((c) => ({
      id: c.id,
      round: c.name,
      campaignType: TYPE_LABEL[c.type],
      covers: certificationCovers(c),
      repeats: INTERVAL_LABEL[c.timeline.interval],
      due: certificationDue(c),
      status: CERTIFICATION_STATUS_LABEL[c.status],
    })),
    charts: [
      countChart(
        'by-status',
        'Campaigns by status',
        'donut',
        certs.map((c) => CERTIFICATION_STATUS_LABEL[c.status]),
        Object.values(CERTIFICATION_STATUS_LABEL),
      ),
      countChart(
        'by-repeat',
        'Campaigns by frequency',
        'bar',
        certs.map((c) => INTERVAL_LABEL[c.timeline.interval]),
        Object.values(INTERVAL_LABEL),
      ),
    ],
    filterSummary: summariseFilters(def, cfg),
  };
}

/**
 * The reviews that have a named reviewer and an outcome — policy-violation reviews.
 *
 * Certification campaigns record who *kind* of reviewer runs them (managers, permission
 * owners) but not per-person progress, so the person-level sections read the violation
 * queue, which does. Scoped by the reviewed person's department.
 */
function scopedReviews(org: ReportOrganization) {
  return listReviews().filter((r) => {
    const apps = r.rules.flatMap((rule) => rule.accessIds.map((id) => accessById[id]?.appName ?? ''));
    return inScope(org, { department: r.userDepartment, applications: apps });
  });
}

function deriveReviewerProgress(def: SectionDef, cfg: ReportSectionV2, org: ReportOrganization): DerivedSection {
  const progressFilter = filterOf(cfg, 'progress');
  const reviews = scopedReviews(org);

  const byReviewer = new Map<string, { assigned: number; done: number; overdue: number; last: string }>();
  for (const r of reviews) {
    const who = r.assignedReviewerName ?? NOBODY;
    const b = byReviewer.get(who) ?? { assigned: 0, done: 0, overdue: 0, last: '' };
    const done = Boolean(r.submission);
    b.assigned += 1;
    if (done) b.done += 1;
    if (!done && r.status === 'overdue') b.overdue += 1;
    // The latest decision on this review: its submission, or a risk accepted before it.
    for (const at of [r.submission?.at, ...Object.values(r.acceptedRules).map((a) => a.at)]) {
      if (at && at > b.last) b.last = at;
    }
    byReviewer.set(who, b);
  }

  const rows = Array.from(byReviewer.entries())
    .map(([reviewer, b]) => ({
      id: reviewer,
      reviewer,
      assigned: b.assigned,
      done: b.done,
      outstanding: b.assigned - b.done,
      overdue: b.overdue,
      lastDecision: b.last ? formatDateTime(b.last) : '—',
    }))
    .filter((r) => progressFilter === 'All' || (progressFilter === 'Completed') === (r.outstanding === 0))
    .sort((a, b) => b.outstanding - a.outstanding || a.reviewer.localeCompare(b.reviewer));

  const included = new Set(rows.map((r) => r.reviewer));
  const states = reviews
    .filter((r) => included.has(r.assignedReviewerName ?? NOBODY))
    .map((r) => REVIEW_STATE_LABEL[reviewerStatusOf(r)]);

  return {
    def,
    rows,
    charts: [
      topChart('outstanding', 'Pending reviews by reviewer', rows.map((r) => ({ label: r.reviewer, value: r.outstanding }))),
      countChart('by-state', 'Reviews by status', 'donut', states, ['Not started', 'In progress', 'Done']),
    ],
    filterSummary: summariseFilters(def, cfg),
  };
}

const REVIEW_STATE_LABEL: Record<ReturnType<typeof reviewerStatusOf>, string> = {
  notStarted: 'Not started',
  inProgress: 'In progress',
  completed: 'Done',
  revising: 'In progress',
};

/** The certification decision vocabulary, in the order a reader scans it. */
// ---- reviews at the resource level (shared by Review Decisions and Reviewer Assignments)

const SOD_ACCESS_TYPE: Record<string, string> = {
  entitlement: 'Entitlement',
  technicalRole: 'Technical role',
  businessRole: 'Business role',
};

const sodAccessLabel = (id: string) => {
  const a = accessById[id];
  return a ? `${a.name} (${a.appName})` : id;
};

/** One label, or the distinct labels joined when a rule pairs different kinds of access. */
const sodAccessTypeOf = (ids: string[]) =>
  Array.from(new Set(ids.map((id) => SOD_ACCESS_TYPE[accessById[id]?.type ?? 'entitlement']))).join(LIST_SEPARATOR);

/** Reviewer emails for the avatar cell: user identities, then SoD reviewers and risk approvers. */
function reviewerEmails(): Map<string, string> {
  return new Map<string, string>([
    ...listUserIdentities().map((u) => [u.name, u.email] as [string, string]),
    ...[...sodReviewers, ...riskApprovers].map((p) => [p.name, p.email ?? ''] as [string, string]),
  ]);
}

/**
 * Certification campaign decisions as report rows. Each row is one reviewed resource —
 * entitlement, role, app account or orphan account — and the user identity it belongs
 * to. An orphan account belongs to whoever it was linked to, or to nobody yet.
 */
function campaignResourceRows(org: ReportOrganization): DerivedRow[] {
  const identities = new Map(listUserIdentities().map((u) => [u.id, u]));
  const accounts = new Map(listAppAccounts().map((a) => [a.id, a]));
  const loginOf = (identityId: string, application: string) =>
    listAppAccounts().find((x) => x.identityId === identityId && x.applicationName === application)?.accountName;
  const rows: DerivedRow[] = [];
  for (const d of listCampaignDecisions()) {
    const reviewer = identities.get(d.reviewerId);
    const owner = d.identityId ? identities.get(d.identityId) : undefined;
    let resource: string;
    let app: string | undefined;
    if (d.resource.type === 'Orphan account') {
      const acc = accounts.get(d.resource.accountId);
      if (!acc) continue;
      resource = `${acc.accountName} (${acc.applicationName})`;
      app = acc.applicationName;
    } else if (d.resource.type === 'App account') {
      app = d.resource.application;
      resource = `${(owner && loginOf(owner.id, app)) || owner?.email || 'Account'} (${app})`;
    } else {
      resource = d.resource.name;
      app = d.resource.name.match(/\(([^)]+)\)$/)?.[1];
    }
    if (app && !inScope(org, { applications: [app] })) continue;
    const due = CAMPAIGN_DUE[d.campaign];
    rows.push({
      id: d.id,
      person: owner?.name ?? '',
      personEmail: owner?.email ?? '',
      permission: resource,
      accessType: d.resource.type,
      campaign: d.campaign,
      campaignType: TYPE_LABEL[d.campaignType],
      decision: d.decision,
      reviewer: reviewer?.name ?? NOBODY,
      reviewerEmail: reviewer?.email ?? '',
      decidedOn: d.decidedAt ? formatDate(d.decidedAt) : '—',
      at: d.decidedAt ?? '',
      due: due ? formatDate(due) : '—',
      sortKey: due ?? '9999',
    });
  }
  return rows;
}

const CAMPAIGN_TYPES = ['User Manager', 'Entitlement Owner', 'Application Owner', 'Role Owner', 'Orphan Account', 'Custom', 'SoD review'];

const DECISIONS = ['Approved', 'Rejected', 'Conditionally certified', 'Reassigned', 'Linked', 'Ignored', 'Deleted', 'No action'];

function deriveDecisions(def: SectionDef, cfg: ReportSectionV2, org: ReportOrganization): DerivedSection {
  const decisions = filterSetOf(cfg, 'decision');
  const campaignTypes = filterSetOf(cfg, 'campaignType');
  const emailByName = new Map(listUserIdentities().map((u) => [u.name, u.email]));
  const reviewerEmail = reviewerEmails();
  const accessLabel = sodAccessLabel;
  const accessTypeOf = sodAccessTypeOf;

  const rows: DerivedRow[] = [];
  for (const r of scopedReviews(org)) {
    if (!r.submission) continue;
    const reviewer = r.assignedReviewerName ?? '—';
    const sodCampaign = `SoD review: ${r.policyNames[0] ?? 'SoD policy'}`;
    for (const id of r.removedAccessIds) {
      rows.push({
        id: `${r.id}:rm:${id}`,
        person: r.userName,
        personEmail: r.userEmail,
        permission: accessLabel(id),
        accessType: accessTypeOf([id]),
        campaign: sodCampaign,
        campaignType: 'SoD review',
        // A conflicting grant taken away is the reviewer rejecting that access.
        decision: 'Rejected',
        reviewer,
        reviewerEmail: reviewerEmail.get(reviewer) ?? '',
        decidedOn: formatDate(r.submission.at),
        at: r.submission.at,
      });
    }
    for (const [ruleId, accepted] of Object.entries(r.acceptedRules)) {
      const rule = r.rules.find((x) => x.id === ruleId);
      rows.push({
        id: `${r.id}:ok:${ruleId}`,
        person: r.userName,
        personEmail: r.userEmail,
        permission: rule ? rule.accessIds.map(accessLabel).join(' + ') : ruleId,
        accessType: rule ? accessTypeOf(rule.accessIds) : 'Entitlement',
        campaign: sodCampaign,
        campaignType: 'SoD review',
        // Kept despite the conflict, on the reviewer's justification — certified with a condition.
        decision: 'Conditionally certified',
        reviewer: accepted.approverName || reviewer,
        reviewerEmail: reviewerEmail.get(accepted.approverName || reviewer) ?? '',
        decidedOn: formatDate(accepted.at || r.submission.at),
        at: accepted.at || r.submission.at,
      });
    }
  }
  /*
    The access certification reviewer's inbox: certify is Approved, revoke is Rejected,
    "not mine" hands the account to someone else (Reassigned), and an account nobody has
    touched yet is No action — the gap a certification report exists to show.
  */
  const campaign = getReviewCampaign();
  for (const a of campaign.accounts) {
    if (!inScope(org, { applications: [a.applicationName] })) continue;
    const decision =
      a.ownership === 'not-mine'
        ? 'Reassigned'
        : a.entitlementDecision === 'certify'
          ? 'Approved'
          : a.entitlementDecision === 'revoke'
            ? 'Rejected'
            : 'No action';
    // "Not mine" is a decision on the app account — whether the user identity belongs in the
    // application at all — so the access is the application; the rest decide the entitlement.
    const onAccount = decision === 'Reassigned';
    rows.push({
      id: `${campaign.id}:${a.id}`,
      person: a.name,
      personEmail: emailByName.get(a.name) ?? '',
      permission: onAccount
        ? `${listAppAccounts().find((x) => x.identityName === a.name && x.applicationName === a.applicationName)?.accountName ?? a.name} (${a.applicationName})`
        : `${a.entitlementName} (${a.applicationName})`,
      accessType: onAccount ? 'App account' : 'Entitlement',
      campaign: campaign.name,
      campaignType: TYPE_LABEL['entitlement-owner'],
      decision,
      reviewer: campaign.reviewerRole,
      reviewerEmail: reviewerEmail.get(campaign.reviewerRole) ?? '',
      decidedOn: decision === 'No action' ? '—' : formatDate(a.lastModified),
      at: decision === 'No action' ? campaign.startsOn : a.lastModified,
    });
  }

  rows.push(...campaignResourceRows(org));

  const filtered = rows
    .filter((r) => !decisions || decisions.has(String(r.decision)))
    .filter((r) => !campaignTypes || campaignTypes.has(String(r.campaignType)))
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));

  return {
    def,
    rows: filtered,
    charts: [
      countChart('by-decision', 'Decisions by outcome', 'donut', filtered.map((r) => String(r.decision)), DECISIONS),
      countChart('by-reviewer', 'Decisions by reviewer', 'bar', filtered.map((r) => String(r.reviewer))),
    ],
    filterSummary: summariseFilters(def, cfg),
  };
}

// ---- oversight ------------------------------------------------------------

/** Who a certification's reviewers are, in the words the certification wizard uses. */
function certificationReviewers(c: Certification): string {
  const who = [
    c.reviewers.manager ? 'Managers' : null,
    c.reviewers.entitlementOwners ? 'Entitlement owners' : null,
    c.reviewers.governanceTeams ? 'Governance teams' : null,
  ].filter(Boolean) as string[];
  return who.length ? who.join(', ') : NOBODY;
}

/** Everything open and waiting on somebody — open violation reviews and running campaigns. */
/**
 * Reviews still waiting on a decision, one row per resource — the same shape as Review
 * Decisions: SoD conflicts not yet resolved, and certification decisions still at No action.
 */
function waitingItems(org: ReportOrganization): DerivedRow[] {
  const reviewerEmail = reviewerEmails();
  const rows: DerivedRow[] = [];
  for (const r of scopedReviews(org)) {
    if (r.submission) continue;
    const reviewer = r.assignedReviewerName ?? NOBODY;
    for (const rule of r.rules) {
      if (ruleState(r, rule) === 'resolved') continue;
      rows.push({
        id: `${r.id}:${rule.id}`,
        person: r.userName,
        personEmail: r.userEmail,
        permission: rule.accessIds.map(sodAccessLabel).join(' + '),
        accessType: sodAccessTypeOf(rule.accessIds),
        campaign: `SoD review: ${r.policyNames[r.policyIds.indexOf(rule.policyId)] ?? r.policyNames[0] ?? 'SoD policy'}`,
        campaignType: 'SoD review',
        reviewer,
        reviewerEmail: reviewerEmail.get(reviewer) ?? '',
        due: formatDate(r.dueDate),
        sortKey: r.dueDate ?? '9999',
      });
    }
  }
  // The Entitlement Owner campaign: entitlements nobody has certified or revoked yet.
  const campaign = getReviewCampaign();
  for (const a of campaign.accounts) {
    if (a.entitlementDecision || a.ownership === 'not-mine') continue;
    if (!inScope(org, { applications: [a.applicationName] })) continue;
    rows.push({
      id: `${campaign.id}:${a.id}`,
      person: a.name,
      personEmail: reviewerEmail.get(a.name) ?? '',
      permission: `${a.entitlementName} (${a.applicationName})`,
      accessType: 'Entitlement',
      campaign: campaign.name,
      campaignType: TYPE_LABEL['entitlement-owner'],
      reviewer: campaign.reviewerRole,
      reviewerEmail: '',
      due: formatDate(campaign.dueOn),
      sortKey: campaign.dueOn,
    });
  }
  rows.push(...campaignResourceRows(org).filter((r) => r.decision === 'No action'));
  return rows.sort((a, b) => String(a.sortKey).localeCompare(String(b.sortKey)));
}

function deriveWhoReviewsWhat(def: SectionDef, cfg: ReportSectionV2, org: ReportOrganization): DerivedSection {
  const reviewers = filterSetOf(cfg, 'reviewer');
  const campaignTypes = filterSetOf(cfg, 'campaignType');
  const rows = waitingItems(org)
    .filter((r) => !reviewers || reviewers.has(String(r.reviewer)))
    .filter((r) => !campaignTypes || campaignTypes.has(String(r.campaignType)));

  return {
    def,
    rows,
    charts: [
      countChart('by-reviewer', 'Pending reviews by reviewer', 'bar', rows.map((r) => String(r.reviewer))),
      countChart('by-kind', 'Pending reviews by campaign type', 'donut', rows.map((r) => String(r.campaignType)), CAMPAIGN_TYPES),
    ],
    filterSummary: summariseFilters(def, cfg),
  };
}

const APPROVAL_KINDS = ['Sequential', 'Parallel', 'Conditional', 'No approval'];

/** Sign-off rounds on the longest path — alternatives in a condition are not added up. */
function signOffs(seq: PolicyNode[]): number {
  return seq.reduce((n, node) => {
    if (node.type === 'approvalLevel' || node.type === 'parallelBranch') return n + 1;
    if (node.type === 'conditionalBranch') return n + Math.max(0, ...(node.branches ?? []).map((b) => signOffs(b.seq)));
    return n;
  }, 0);
}

function approvalKind(seq: PolicyNode[]): string {
  if (seq.some((n) => n.type === 'conditionalBranch')) return 'Conditional';
  if (seq.some((n) => n.type === 'parallelBranch')) return 'Parallel';
  return signOffs(seq) > 0 ? 'Sequential' : 'No approval';
}

function deriveApprovalRules(def: SectionDef, cfg: ReportSectionV2): DerivedSection {
  const statusSet = filterSetOf(cfg, 'status');

  const rows: DerivedRow[] = listApprovalPolicies()
    .map((p) => {
      const root = getApprovalPolicy(p.id)?.root ?? [];
      return {
        id: p.id,
        policy: p.policyName,
        kind: approvalKind(root),
        stages: signOffs(root),
        status: cap(p.status),
        updated: formatDateTime(p.updatedAt),
      };
    })
    .filter((r) => !statusSet || statusSet.has(String(r.status)));

  return {
    def,
    rows,
    charts: [
      countChart('by-kind', 'Policies by approval type', 'donut', rows.map((r) => String(r.kind)), APPROVAL_KINDS),
      topChart('by-stages', 'Approval steps per policy', rows.map((r) => ({ label: String(r.policy), value: Number(r.stages) }))),
    ],
    filterSummary: summariseFilters(def, cfg),
  };
}

/** Section id → how its content is built. Overview is handled before this is consulted. */
const DERIVERS: Record<string, Derive> = {
  'access-distribution': deriveAccessDistribution,
  'high-risk-entitlements': deriveAllPermissions,
  'access-violations': deriveViolations,
  'sod-policies': deriveSodPolicies,
  'birthright-policies': deriveJoiningRules,
  'application-overview': deriveApplications,
  'identity-overview': deriveIdentities,
  'manager-reports': deriveManagerReports,
  'orphan-accounts': deriveOrphans,
  'business-role-overview': deriveRoleOverview('Business role', 'Business roles'),
  'technical-role-overview': deriveRoleOverview('Technical role', 'Technical roles'),
  'role-membership': deriveRoleMembership,
  'role-ownership': deriveRoleOwnership,
  'unused-roles': deriveUnusedRoles,
  'review-rounds': deriveCertifications,
  'reviewer-progress': deriveReviewerProgress,
  'review-decisions': deriveDecisions,
  'governance-team-coverage': deriveWhoReviewsWhat,
  'approval-policies': deriveApprovalRules,
};

const formatCount = (n: number) => n.toLocaleString('en-US');

function sumCol(rows: DerivedRow[], id: string) {
  return rows.reduce((n, r) => n + Number(r[id] || 0), 0);
}

function sectionCfg(siblings: ReportSectionV2[], id: string): ReportSectionV2 {
  return siblings.find((s) => s.id === id) ?? { id, enabled: true, filters: {}, hiddenCharts: [] };
}

/**
 * One headline figure per section the report includes, read off that section's own rows
 * and filters — so a card and the section below it always agree. Cards follow the
 * sections' order: by category (SECTION_CATEGORY_ORDER), then catalogue order.
 */
const count = (rows: DerivedRow[], keep: (r: DerivedRow) => boolean = () => true) =>
  formatCount(rows.filter(keep).length);
const sum = (rows: DerivedRow[], key: string) => formatCount(rows.reduce((n, r) => n + (Number(r[key]) || 0), 0));

/** Every user identity in the report's scope, as the Identities section derives them. */
const identitiesInScope = (org: ReportOrganization) =>
  sectionDefById('identity-overview')
    ? deriveIdentities(sectionDefById('identity-overview')!, { id: 'identity-overview', enabled: true, filters: {}, hiddenCharts: [] }, org).rows
    : [];

const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '—');

const SECTION_KPI: Record<string, { label: string; value: (rows: DerivedRow[], org: ReportOrganization) => string }> = {
  'identity-overview': { label: 'User Identities', value: (rows) => count(rows) },
  'manager-reports': { label: 'Managers', value: (rows) => formatCount(new Set(rows.map((r) => r.manager)).size) },
  'application-overview': { label: 'Applications', value: (rows) => count(rows) },
  // The section lists every entitlement in scope; the Overview gives the total, and the
  // section itself breaks out the high-risk ones.
  'high-risk-entitlements': { label: 'Entitlements', value: (rows) => count(rows) },
  'orphan-accounts': { label: 'Orphan Accounts', value: (rows) => count(rows) },
  'business-role-overview': { label: 'Business Roles', value: (rows) => count(rows) },
  'technical-role-overview': { label: 'Technical Roles', value: (rows) => count(rows) },
  // Not the membership count: the people roles miss entirely — their access is all direct.
  'role-membership': {
    label: 'User Identities Without a Role',
    value: (_rows, org) =>
      formatCount(identitiesInScope(org).filter((r) => !Number(r.technicalRoles) && !Number(r.businessRoles)).length),
  },
  'role-ownership': { label: 'Roles Without an Owner', value: (rows) => count(rows, (r) => r.status === 'No owner') },
  'unused-roles': { label: 'Empty Roles', value: (rows) => count(rows) },
  // Not the raw grant count: the share granted outside roles and joining rules is the figure an
  // auditor acts on (the section's own insight flags it).
  'access-distribution': {
    label: 'Directly Assigned Access',
    value: (rows) => pct(rows.filter((r) => r.route === 'Direct').length, rows.length),
  },
  'access-violations': { label: 'SoD Policy Violations', value: (rows) => count(rows) },
  'sod-policies': { label: 'Active SoD Policies', value: (rows) => count(rows, (r) => r.status === 'Active') },
  'birthright-policies': { label: 'Active Birthright Policies', value: (rows) => count(rows, (r) => r.status === 'Active') },
  'approval-policies': { label: 'Active Approval Policies', value: (rows) => count(rows, (r) => r.status === 'Active') },
  'review-rounds': { label: 'Launched Campaigns', value: (rows) => count(rows, (r) => r.status === 'Launched') },
  'reviewer-progress': { label: 'Overdue Reviews', value: (rows) => sum(rows, 'overdue') },
  // Not how many decisions were made: how often a review actually removed access.
  'review-decisions': {
    label: 'Revoke Rate',
    value: (rows) => {
      const decided = rows.filter((r) => r.decision !== 'No action');
      return pct(decided.filter((r) => r.decision === 'Rejected').length, decided.length);
    },
  },
  'governance-team-coverage': { label: 'Pending Reviews', value: (rows) => count(rows) },
};

function deriveOverview(
  def: SectionDef,
  siblings: ReportSectionV2[],
  org: ReportOrganization,
): DerivedSection {
  const rank = (c: string) => {
    const i = (SECTION_CATEGORY_ORDER as string[]).indexOf(c);
    return i < 0 ? SECTION_CATEGORY_ORDER.length : i;
  };
  const catalogueIndex = (id: string) => SECTION_CATALOGUE.findIndex((d) => d.id === id);
  const included = siblings
    .filter((s) => s.enabled && SECTION_KPI[s.id])
    .map((s) => ({ cfg: s, def: sectionDefById(s.id) }))
    .filter((x): x is { cfg: ReportSectionV2; def: SectionDef } => x.def !== null)
    .sort((a, b) => rank(a.def.category) - rank(b.def.category) || catalogueIndex(a.def.id) - catalogueIndex(b.def.id));

  const kpis: DerivedKpi[] = [];
  for (const { cfg } of included) {
    const derived = deriveContentSection(cfg, org);
    if (!derived) continue;
    const k = SECTION_KPI[cfg.id];
    kpis.push({ id: cfg.id, label: k.label, value: k.value(derived.rows, org) });
  }
  return { def, rows: [], charts: [], filterSummary: '', kpis };
}

/** A section that reads Directory data — never Overview, so Overview cannot recurse. */
function deriveContentSection(cfg: ReportSectionV2, org: ReportOrganization): DerivedSection | null {
  const def = sectionDefById(cfg.id);
  if (!def || def.id === OVERVIEW_SECTION_ID) return null;
  const derived = DERIVERS[def.id]?.(def, cfg, org);
  if (!derived) return null;
  const draft = INSIGHT_RULES[derived.def.id]?.(derived);
  return {
    ...derived,
    insight: draft ? { ...draft, id: derived.def.id, from: derived.def.title } : undefined,
  };
}

// ---- entry point -------------------------------------------------------

/**
 * Build one section's content.
 *
 * `siblings` is the report's section list so Overview can recap the others. Content
 * sections ignore it. Returns null for a section id the catalogue no longer knows — a
 * stored report outliving a section it referenced should lose that block, not the whole
 * document.
 */
export function deriveSection(
  cfg: ReportSectionV2,
  org: ReportOrganization,
  siblings: ReportSectionV2[] = [],
): DerivedSection | null {
  const def = sectionDefById(cfg.id);
  if (!def) return null;
  if (def.id === OVERVIEW_SECTION_ID) return deriveOverview(def, siblings, org);
  if (def.id === INSIGHTS_SECTION_ID) return deriveInsights(def, siblings, org);
  return deriveContentSection(cfg, org);
}

// ---- insights ---------------------------------------------------------------

const plural = (n: number, one: string, many: string) => `${formatCount(n)} ${n === 1 ? one : many}`;
const isHot = (score: unknown) => {
  const t = riskTier(Number(score));
  return t === 'critical' || t === 'high';
};
const isCritical = (score: unknown) => riskTier(Number(score)) === 'critical';
const distinct = (rows: DerivedRow[], col: string) => new Set(rows.map((r) => String(r[col]))).size;
const riskiest = (rows: DerivedRow[]) => [...rows].sort((a, b) => Number(b.risk) - Number(a.risk))[0];

type InsightDraft = Omit<DerivedInsight, 'id' | 'from'>;

/**
 * How each section turns into a finding. A rule reads only the rows the section already
 * derived — the same rows the reader sees in its table — so an insight can never claim
 * something the section below it does not show.
 *
 * Thresholds are deliberate: red is for exposure someone has to remove (critical access
 * nobody answers for, people who left still holding access, conflicts at critical risk);
 * amber is for gaps that are real but not urgent; green says the check ran and passed.
 * A rule returns null when its section has nothing worth a card — silence, not a filler
 * "all good", for sections whose good state is just the absence of a number.
 */
const INSIGHT_RULES: Record<string, (d: DerivedSection) => InsightDraft | null> = {
  'access-violations': ({ rows }) => {
    if (rows.length === 0) {
      return {
        tone: 'success',
        title: 'No Policy Violations',
        description: 'No account holds a combination of access that a separation-of-duties policy forbids.',
      };
    }
    const critical = rows.filter((r) => r.severity === 'Critical').length;
    const people = distinct(rows, 'person');
    // Rows are sorted most severe first.
    const worst = rows[0];
    const evidence = `${plural(people, 'user identity holds', 'user identities hold')} conflicting access, with ${plural(rows.length, 'violation', 'violations')} in total. Most severe: ${worst.person} violates ${worst.rule} (${worst.policy}).`;
    if (critical >= 3) {
      return {
        tone: 'danger',
        title: `${plural(critical, 'critical policy violation', 'critical policy violations')}`,
        description: evidence,
        action: 'Remove the conflicting access, or record a risk acceptance with an expiry date, before the next audit.',
      };
    }
    return {
      tone: 'warning',
      title: `${plural(rows.length, 'policy violation', 'policy violations')} to resolve`,
      description: evidence,
      action: 'Review each conflict and remove any access that is no longer required.',
    };
  },

  'high-risk-entitlements': ({ rows }) => {
    const unownedCritical = rows.filter((r) => isCritical(r.risk) && r.owner === 'Unassigned');
    const unownedHot = rows.filter((r) => isHot(r.risk) && r.owner === 'Unassigned');
    if (unownedCritical.length > 0) {
      const top = riskiest(unownedCritical);
      return {
        tone: 'danger',
        title: `${plural(unownedCritical.length, 'critical entitlement has', 'critical entitlements have')} no owner`,
        description: `${top.permission} in ${top.app} has no assigned owner. Entitlements without an owner cannot be certified and are excluded from access reviews.`,
        action: 'Assign an owner before the next certification campaign.',
      };
    }
    if (unownedHot.length > 0) {
      return {
        tone: 'warning',
        title: `${plural(unownedHot.length, 'high-risk entitlement has', 'high-risk entitlements have')} no owner`,
        description: 'These entitlements are excluded from access reviews until an owner is assigned.',
        action: 'Assign an owner to each entitlement.',
      };
    }
    const hot = rows.filter((r) => isHot(r.risk)).length;
    return hot > 0
      ? {
          tone: 'success',
          title: 'Every high-risk entitlement has an owner',
          description: `All ${formatCount(hot)} high and critical entitlements have an assigned owner.`,
        }
      : null;
  },

  'access-distribution': ({ rows }) => {
    const direct = rows.filter((r) => r.route === 'Direct');
    if (direct.length === 0) return null;
    const share = Math.round((direct.length / rows.length) * 100);
    if (share < 40) return null;
    return direct.some((r) => isHot(r.risk))
      ? {
          tone: 'warning',
          title: `${share}% of access is directly assigned`,
          description: 'Direct grants bypass roles and joining rules, and this is the highest-risk method in scope.',
          action: 'Move recurring direct grants into roles so they can be reviewed together.',
        }
      : {
          tone: 'success',
          title: `${share}% of access is directly assigned, at low risk`,
          description: 'Most access is granted individually, but none of it is high risk.',
        };
  },

  'orphan-accounts': ({ rows }) => {
    if (rows.length === 0) {
      return { tone: 'success', title: 'No Orphan Accounts', description: 'Every account is linked to an identity.' };
    }
    // Rows are sorted by entitlements held, most first.
    const holding = rows.filter((r) => Number(r.permissions) > 0);
    if (holding.length > 0) {
      const top = holding[0];
      return {
        tone: 'danger',
        title: `${plural(holding.length, 'orphan account still holds', 'orphan accounts still hold')} access`,
        description: `${top.account} in ${top.app} is not linked to any identity and still holds ${plural(Number(top.permissions), 'entitlement', 'entitlements')}. Unowned accounts are a common target for misuse.`,
        action: 'Link each account to its owner, or disable it.',
      };
    }
    return {
      tone: 'warning',
      title: `${plural(rows.length, 'orphan account', 'orphan accounts')}`,
      description: 'These accounts are not linked to any identity. None holds any entitlements.',
      action: 'Link each account to its owner, or disable it.',
    };
  },

  'manager-reports': ({ rows }) => {
    const stale = rows.filter((r) => r.status !== 'Active' && Number(r.permissions) > 0);
    if (stale.length > 0) {
      const affected = new Set(stale.map((r) => r.manager)).size;
      return {
        tone: 'danger',
        title: `${plural(stale.length, 'inactive report still has', 'inactive reports still have')} access`,
        description: `${stale[0].person}, who reports to ${stale[0].manager}, is ${String(stale[0].status).toLowerCase()} but still holds ${plural(Number(stale[0].permissions), 'entitlement', 'entitlements')}${affected > 1 ? `; ${affected} managers are affected` : ''}.`,
        action: 'Ask each manager to confirm or remove access for reports who are no longer active.',
      };
    }
    return null;
  },

  'identity-overview': ({ rows }) => {
    const stale = rows.filter((r) => r.status === 'Inactive' && Number(r.accounts) > 0);
    if (stale.length > 0) {
      const n = Number(stale[0].accounts);
      return {
        tone: 'danger',
        title: `${plural(stale.length, 'inactive user identity still has', 'inactive user identities still have')} access`,
        description: `${stale[0].person} is inactive but still has ${plural(n, 'app account', 'app accounts')}.`,
        action: 'Disable the app accounts of inactive user identities, or confirm each one is still required.',
      };
    }
    return { tone: 'success', title: 'Only active user identities have access', description: 'No inactive user identity holds an app account.' };
  },

  'application-overview': ({ rows }) => {
    const unowned = rows.filter((r) => r.ownership === 'No owner');
    if (unowned.length > 0) {
      return {
        tone: 'danger',
        title: `${plural(unowned.length, 'app has', 'apps have')} no owner`,
        description: `${unowned.map((r) => r.app).slice(0, 3).join(', ')}${unowned.length > 3 ? ' and others' : ''} ${unowned.length === 1 ? 'has' : 'have'} no owner to approve or review access.`,
        action: 'Assign an owner to each application.',
      };
    }
    return { tone: 'success', title: 'Every app has an owner', description: 'All applications in scope have an owner.' };
  },

  'business-role-overview': (d) => roleOwnerRule(d, 'business role', 'business roles'),
  'technical-role-overview': (d) => roleOwnerRule(d, 'technical role', 'technical roles'),

  'role-membership': ({ rows }) => {
    const stale = rows.filter((r) => r.status !== 'Active');
    if (stale.length === 0) return null;
    return {
      tone: 'danger',
      title: `${plural(stale.length, 'role is', 'roles are')} held by inactive user identities`,
      description: `${stale[0].person} (${String(stale[0].status).toLowerCase()}) still holds ${stale[0].role}.`,
      action: 'Remove role assignments when a user identity leaves or is suspended.',
    };
  },

  'role-ownership': ({ rows }) => {
    const unowned = rows.filter((r) => r.status === 'No owner');
    if (unowned.length > 0) {
      return {
        tone: 'danger',
        title: `${plural(unowned.length, 'role has', 'roles have')} no owner`,
        description: `${unowned[0].role} has no assigned owner, so no one is accountable for the access it grants.`,
        action: 'Assign an owner before the next review.',
      };
    }
    return { tone: 'success', title: 'Every role has an owner', description: 'All roles in scope have an owner.' };
  },

  'unused-roles': ({ rows }) => {
    if (rows.length === 0) return { tone: 'success', title: 'No Empty Roles', description: 'Every role has at least one user identity.' };
    const permissions = sumCol(rows, 'permissions');
    return {
      tone: 'warning',
      title: `${plural(rows.length, 'role has', 'roles have')} no user identities`,
      description: `Together they still grant ${plural(permissions, 'entitlement', 'entitlements')}.`,
      action: 'Retire unused roles so they cannot be assigned by mistake.',
    };
  },

  'reviewer-progress': ({ rows }) => {
    const overdue = sumCol(rows, 'overdue');
    const left = sumCol(rows, 'outstanding');
    if (overdue > 0) {
      const late = [...rows].sort((a, b) => Number(b.overdue) - Number(a.overdue))[0];
      return {
        tone: 'danger',
        title: `${plural(overdue, 'review is', 'reviews are')} overdue`,
        description: `${overdue === 1 ? `It is assigned to ${late.reviewer}.` : `${late.reviewer} has the most overdue reviews.`} Access under review remains active until a decision is made.`,
        action: 'Escalate or reassign overdue reviews.',
      };
    }
    if (left > 0) {
      return {
        tone: 'warning',
        title: `${plural(left, 'review is', 'reviews are')} pending`,
        description: 'None is overdue yet.',
        action: 'Send reminders to reviewers before the due date.',
      };
    }
    return { tone: 'success', title: 'All Reviews Are Complete', description: 'Every assigned review has been completed.' };
  },

  'review-decisions': ({ rows }) => {
    const pending = rows.filter((r) => r.decision === 'No action').length;
    const conditional = rows.filter((r) => r.decision === 'Conditionally certified').length;
    if (pending > 0) {
      return {
        tone: 'danger',
        title: `${plural(pending, 'item has', 'items have')} no decision yet`,
        description: 'Access nobody has reviewed stays in place by default.',
        action: 'Follow up with reviewers before the campaign is due.',
      };
    }
    if (conditional === 0) return null;
    return {
      tone: 'warning',
      title: `${plural(conditional, 'item was', 'items were')} conditionally certified`,
      description: 'Conditional certifications leave the access in place until the condition is met.',
      action: 'Confirm each has a justification and an expiry date.',
    };
  },

  'governance-team-coverage': ({ rows }) => {
    const unassigned = rows.filter((r) => r.reviewer === NOBODY).length;
    if (unassigned === 0) return null;
    return {
      tone: 'danger',
      title: `${plural(unassigned, 'review has', 'reviews have')} no reviewer`,
      description:
        unassigned === 1
          ? 'Without a reviewer, this review will pass its due date unresolved.'
          : 'Without a reviewer, these reviews will pass their due dates unresolved.',
      action: 'Assign a reviewer.',
    };
  },

  'approval-policies': ({ rows }) => {
    const ungated = rows.filter((r) => r.status === 'Active' && r.kind === 'No approval');
    if (ungated.length === 0) return null;
    return {
      tone: 'danger',
      title: `${plural(ungated.length, 'active approval policy requires', 'active approval policies require')} no approval`,
      description: `${ungated[0].policy} grants access without any approval.`,
      action: 'Add an approval step, or confirm that automatic approval is intended.',
    };
  },

  'review-rounds': ({ rows }) =>
    rows.length === 0
      ? {
          tone: 'warning',
          title: 'No Certification Campaigns',
          description: 'No access was certified in this period.',
          action: 'Schedule a campaign, starting with the highest-risk access.',
        }
      : null,
};

function roleOwnerRule({ rows }: DerivedSection, one: string, many: string): InsightDraft | null {
  const unowned = rows.filter((r) => r.owner === NOBODY && isHot(r.risk));
  if (unowned.length === 0) return null;
  return {
    tone: 'warning',
    title: `${plural(unowned.length, `high-risk ${one} has`, `high-risk ${many} have`)} no owner`,
    description: `${unowned[0].role} grants high-risk access but has no assigned owner.`,
    action: 'Assign an owner.',
  };
}

const TONE_ORDER: Record<DerivedInsight['tone'], number> = { danger: 0, warning: 1, success: 2 };

/**
 * Sections whose finding another section already makes, more fully — when both are in the
 * report, only the fuller one speaks. Empty since Application Ownership folded into
 * Applications; kept for the next pair.
 */
const SUPERSEDED_BY: Record<string, string> = {};

/**
 * The findings across every included section, most urgent first. Reads only the sections
 * the reader chose — a section left out of the report has nothing to say here.
 */
function deriveInsights(def: SectionDef, siblings: ReportSectionV2[], org: ReportOrganization): DerivedSection {
  const insights: DerivedInsight[] = [];
  const included = new Set(siblings.filter((c) => c.enabled !== false).map((c) => c.id));
  for (const cfg of siblings) {
    if (cfg.enabled === false || isPinnedSection(cfg.id)) continue;
    if (SUPERSEDED_BY[cfg.id] && included.has(SUPERSEDED_BY[cfg.id])) continue;
    const insight = deriveContentSection(cfg, org)?.insight;
    if (insight) insights.push(insight);
  }
  // Stable within a tone: report order, so the cards follow the document below them.
  insights.sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]);
  return { def, rows: [], charts: [], filterSummary: '', insights };
}

/** The values a `dynamic` filter offers, from the tenant's own data rather than the catalogue. */
export function dynamicFilterValues(kind: SectionFilterSource): string[] {
  const sorted = (values: string[]) => ['All', ...Array.from(new Set(values)).sort()];
  if (kind === 'applications') return sorted(listEntitlementRows().map((e) => e.applicationName));
  if (kind === 'appTypes') return sorted(listApplications().map((a) => a.appType));
  if (kind === 'departments') return sorted(listUserIdentities().map((u) => u.department));
  if (kind === 'managers') {
    const nameOf = new Map(listUserIdentities().map((u) => [u.id, u.name]));
    return sorted(managerIds().map((id) => nameOf.get(id) ?? id));
  }
  if (kind === 'locations') return sorted([...IDENTITY_LOCATIONS]);
  if (kind === 'sodPolicies') return sorted(listSodPolicies().map((p) => p.name));
  // Whoever something is actually waiting on — a reviewer with an empty queue is not a choice.
  if (kind === 'reviewers') return sorted(waitingItems({ scope: 'entire', value: '' }).map((r) => String(r.reviewer)));
  return ['All'];
}
