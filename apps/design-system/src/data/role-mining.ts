/**
 * Role Mining: finds people who have the same access and suggests a technical role for it (PDR-0013).
 *
 * The calculation is fixed rules, so a run can be explained:
 *   1. Access nearly everyone has is set aside as common access. It belongs in a birthright policy.
 *   2. People are grouped by how much of their remaining access is the same.
 *   3. In each group, an entitlement joins the role when enough of the group has it (minimum coverage).
 *   4. A person stays when they have at least half of the role. Small groups and small roles are dropped.
 * Everyone left over is an outlier. Runs and decisions persist in this browser.
 */
import { listEntitlementRows, listTechnicalRoleRows, getTechnicalRoleDetail, type EntitlementRow } from './directory';
import { addCreatedRole } from './created-roles';
import { CURRENT_ACCOUNT } from './current-account';
import { fromToday } from './demo-dates';
import { setOwners } from './entity-owners';
import { assignRoles } from './identity-role-assignments';
import { minedPopulation, type MinedPerson } from './role-mining-population';
import { getActiveRuleset, listSodPolicies } from './sod-policies';
import type { SodRuleNode } from './sod-types';
import { getSystemSettings } from './system-settings';

export type { MinedPerson };

/** Access held by this share of everyone is common, not specific to a role. */
export const COMMON_ACCESS_PERCENT = 80;
/** How alike two groups must be, on average, to be joined. */
const SAME_GROUP = 0.42;
/** An attribute describes a group when this percentage of its members has it. */
const SHARED_ATTRIBUTE = 60;
/** An existing role is worth comparing when this percentage of both is the same. */
const SIMILAR_ROLE = 40;
/** Below this, an entitlement belongs to one or two people and is not worth offering. */
const WORTH_OFFERING = 15;

export interface MiningCriteria {
  minCoverage: number;
  minEntitlements: number;
  minIdentities: number;
}

export interface MiningRun {
  id: string;
  ranAt: string;
  ranBy: string;
  /** Empty means every application. */
  applicationIds: string[];
  criteria: MiningCriteria;
}

export type SuggestionStatus = 'pending' | 'created' | 'rejected';

export interface RoleEntitlement extends EntitlementRow {
  holders: number;
  /** Percentage of the group that has it. */
  coverage: number;
  /** Reaches the minimum coverage. */
  suggested: boolean;
  included: boolean;
}

export interface RoleMember extends MinedPerson {
  /** How many of the included entitlements they have. */
  has: number;
  /** Included entitlements they do not have, so the role would add them. */
  gains: RoleEntitlement[];
  included: boolean;
}

export interface SharedAttribute {
  label: 'Job Title' | 'Department' | 'Location';
  value: string;
  percent: number;
}

export interface SimilarRole {
  id: string;
  name: string;
  /** Of every entitlement in either role, the percentage in both. */
  percent: number;
  /** In the suggestion only. */
  missing: string[];
  /** In the existing role only. */
  extra: string[];
}

interface Decision {
  status: Exclude<SuggestionStatus, 'pending'>;
  by: string;
  at: string;
  reason?: string;
  roleId?: string;
  roleName?: string;
}

export interface RoleSuggestion {
  id: string;
  name: string;
  status: SuggestionStatus;
  decision?: Decision;
  entitlements: RoleEntitlement[];
  members: RoleMember[];
  included: { entitlements: RoleEntitlement[]; members: RoleMember[] };
  shared: SharedAttribute[];
  /** Of every included person and entitlement pair, the percentage that already exists. */
  strength: number;
  /** The riskiest included entitlement. */
  risk: number;
  /** Direct assignments the role would take the place of. */
  replaces: number;
  /** Assignments people would get that they do not have today. */
  adds: number;
  similar: SimilarRole[];
  conflicts: { id: string; name: string; access: string[] }[];
}

export interface Outlier extends MinedPerson {
  /** Entitlements in scope that are not common access. */
  access: EntitlementRow[];
  closest: { id: string; name: string; percent: number } | null;
}

export interface MiningResult {
  suggestions: RoleSuggestion[];
  outliers: Outlier[];
  common: (EntitlementRow & { holders: number; percent: number })[];
  people: number;
  covered: number;
}

interface Edits {
  /** Entitlements whose inclusion differs from the suggestion. */
  entitlements: string[];
  /** People taken out. */
  members: string[];
}
interface Store {
  runs: MiningRun[];
  decisions: Record<string, Decision>;
  edits: Record<string, Edits>;
}

// ---- Store -----------------------------------------------------------
const STORE_KEY = 'iga.roleMining.v1';
const keyOf = (runId: string, suggestionId: string) => `${runId}/${suggestionId}`;

/** Past runs. They are built on read, so they stay recent; only new runs and decisions are stored. */
const seedRuns = (): MiningRun[] => [
  { id: 'rm-tenant', ranAt: fromToday(-2, '05:30'), ranBy: 'Schedule', applicationIds: [], criteria: { minCoverage: 74, minEntitlements: 3, minIdentities: 4 } },
  { id: 'rm-sales', ranAt: fromToday(-9, '10:15'), ranBy: 'Henry Taylor', applicationIds: ['app-salesforce', 'app-zoho-crm'], criteria: { minCoverage: 74, minEntitlements: 2, minIdentities: 4 } },
  { id: 'rm-cloud', ranAt: fromToday(-17, '05:30'), ranBy: 'Schedule', applicationIds: ['app-aws'], criteria: { minCoverage: 74, minEntitlements: 3, minIdentities: 4 } },
  { id: 'rm-finance', ranAt: fromToday(-24, '14:40'), ranBy: 'Hana Kim', applicationIds: ['app-sap', 'app-netsuite'], criteria: { minCoverage: 80, minEntitlements: 2, minIdentities: 5 } },
];

function read(): Store {
  const empty: Store = { runs: [], decisions: {}, edits: {} };
  if (typeof window === 'undefined') return empty;
  try {
    return { ...empty, ...(JSON.parse(window.localStorage.getItem(STORE_KEY) ?? '{}') as Partial<Store>) };
  } catch {
    return empty;
  }
}
const write = (s: Store) => window.localStorage.setItem(STORE_KEY, JSON.stringify(s));

// ---- Grouping --------------------------------------------------------
interface Group {
  people: MinedPerson[];
  /** Entitlement id → how many of the group have it. */
  counts: Map<string, number>;
}
interface Grouping {
  /** Everyone with access in scope beyond common access. */
  people: MinedPerson[];
  access: Map<string, string[]>;
  groups: MinedPerson[][];
  common: { id: string; holders: number; percent: number }[];
}

const percentOf = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);
const groupings = new Map<string, Grouping>();

/** Steps 1 and 2. They depend on the scope only, so moving a threshold does not repeat them. */
function groupPeople(applicationIds: string[]): Grouping {
  const key = [...applicationIds].sort().join(',');
  const cached = groupings.get(key);
  if (cached) return cached;

  const everyone = minedPopulation();
  const appOf = new Map(listEntitlementRows().map((e) => [e.id, e.applicationId]));
  const inScope = (id: string) => appOf.has(id) && (!applicationIds.length || applicationIds.includes(appOf.get(id)!));

  const held = new Map<string, number>();
  for (const p of everyone) for (const id of p.entitlementIds) if (inScope(id)) held.set(id, (held.get(id) ?? 0) + 1);
  const common = [...held].map(([id, holders]) => ({ id, holders, percent: percentOf(holders, everyone.length) })).filter((c) => c.percent >= COMMON_ACCESS_PERCENT);
  const commonIds = new Set(common.map((c) => c.id));

  const access = new Map(everyone.map((p) => [p.id, p.entitlementIds.filter((id) => inScope(id) && !commonIds.has(id))]));
  const people = everyone.filter((p) => access.get(p.id)!.length > 0);

  // Average-linkage grouping on the share of access two people have in common.
  const alike = (a: string[], b: string[]) => {
    const both = a.filter((x) => b.includes(x)).length;
    return both / (a.length + b.length - both);
  };
  const groups = people.map((p) => [p]);
  const sim = people.map((a) => people.map((b) => alike(access.get(a.id)!, access.get(b.id)!)));
  let live = people.map((_, i) => i);
  for (;;) {
    let best = SAME_GROUP;
    let pair: [number, number] | null = null;
    for (let x = 0; x < live.length; x += 1) {
      const row = sim[live[x]];
      for (let y = x + 1; y < live.length; y += 1) {
        if (row[live[y]] > best) {
          best = row[live[y]];
          pair = [live[x], live[y]];
        }
      }
    }
    if (!pair) break;
    const [i, j] = pair;
    const ni = groups[i].length;
    const nj = groups[j].length;
    for (const k of live) {
      if (k === i || k === j) continue;
      const joined = (ni * sim[i][k] + nj * sim[j][k]) / (ni + nj);
      sim[i][k] = joined;
      sim[k][i] = joined;
    }
    groups[i] = [...groups[i], ...groups[j]];
    live = live.filter((k) => k !== j);
  }

  const result = { people, access, groups: live.map((i) => groups[i]), common };
  groupings.set(key, result);
  return result;
}

function tally(people: MinedPerson[], access: Map<string, string[]>): Group {
  const counts = new Map<string, number>();
  for (const p of people) for (const id of access.get(p.id)!) counts.set(id, (counts.get(id) ?? 0) + 1);
  return { people, counts };
}

/** Steps 3 and 4 for one group: who and what makes the role, or null when it is too small. */
function shape(people: MinedPerson[], access: Map<string, string[]>, c: MiningCriteria): { group: Group; core: string[] } | null {
  const coreOf = (g: Group) => [...g.counts].filter(([, n]) => (n / g.people.length) * 100 >= c.minCoverage).map(([id]) => id);
  const first = tally(people, access);
  const draft = coreOf(first);
  if (!draft.length) return null;
  // Leaving people out changes the coverage, so the role is settled once more without them.
  const group = tally(people.filter((p) => access.get(p.id)!.filter((id) => draft.includes(id)).length * 2 >= draft.length), access);
  const core = coreOf(group);
  return core.length >= c.minEntitlements && group.people.length >= c.minIdentities ? { group, core } : null;
}

const shapesOf = (g: Grouping, c: MiningCriteria) =>
  g.groups
    .map((people) => shape(people, g.access, c))
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .sort((a, b) => b.group.people.length - a.group.people.length);

/** What a run would find, for the form: cheap enough to show while the reader changes a number. */
export function previewRun(applicationIds: string[], criteria: MiningCriteria) {
  const g = groupPeople(applicationIds);
  const shapes = shapesOf(g, criteria);
  return { roles: shapes.length, covered: shapes.reduce((n, s) => n + s.group.people.length, 0), people: g.people.length };
}

// ---- Results ---------------------------------------------------------
function sharedAttributes(people: MinedPerson[]): SharedAttribute[] {
  const top = (label: SharedAttribute['label'], pick: (p: MinedPerson) => string): SharedAttribute => {
    const counts = new Map<string, number>();
    for (const p of people) if (pick(p)) counts.set(pick(p), (counts.get(pick(p)) ?? 0) + 1);
    const [value, n] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
    return { label, value, percent: percentOf(n, people.length) };
  };
  return [top('Job Title', (p) => p.jobTitle), top('Department', (p) => p.department), top('Location', (p) => p.location)].filter((a) => a.value && a.percent >= SHARED_ATTRIBUTE);
}

/** The access that breaks an SoD rule when one person has all of `names`, or null. */
function broken(node: SodRuleNode, names: Set<string>): string[] | null {
  if (node.kind !== 'group') return names.has(`${node.appName}/${node.name}`) ? [`${node.name} (${node.appName})`] : null;
  const parts = node.children.map((c) => broken(c, names));
  if (node.combinator === 'OR') return parts.find(Boolean) ?? null;
  return parts.length && parts.every(Boolean) ? (parts as string[][]).flat() : null;
}

/** What a set of entitlements means: the policies it breaks and the roles that already cover most of it. */
function compare(entitlements: EntitlementRow[], ownRoleId?: string): Pick<RoleSuggestion, 'conflicts' | 'similar'> {
  const names = new Set(entitlements.map((e) => `${e.applicationName}/${e.name}`));
  const conflicts = listSodPolicies().flatMap((p) => {
    const rules = p.status === 'active' ? getActiveRuleset(p.id) : null;
    const access = rules && broken(rules.root, names);
    return access ? [{ id: p.id, name: p.name, access: [...new Set(access)] }] : [];
  });
  const ids = entitlements.map((e) => e.id);
  const similar = listTechnicalRoleRows()
    .filter((r) => r.id !== ownRoleId)
    .flatMap((r): SimilarRole[] => {
      const theirs = getTechnicalRoleDetail(r.id)?.entitlements ?? [];
      const both = theirs.filter((e) => ids.includes(e.id)).length;
      const percent = percentOf(both, new Set([...ids, ...theirs.map((e) => e.id)]).size);
      if (percent < SIMILAR_ROLE) return [];
      return [
        {
          id: r.id,
          name: r.name,
          percent,
          missing: entitlements.filter((e) => !theirs.some((t) => t.id === e.id)).map((e) => e.name),
          extra: theirs.filter((e) => !ids.includes(e.id)).map((e) => e.name),
        },
      ];
    })
    .sort((a, b) => b.percent - a.percent);
  return { conflicts, similar };
}

export function listMiningRuns(): MiningRun[] {
  return [...read().runs, ...seedRuns()].sort((a, b) => b.ranAt.localeCompare(a.ranAt));
}

export const getMiningRun = (id: string): MiningRun | undefined => listMiningRuns().find((r) => r.id === id);

export function miningResult(run: MiningRun): MiningResult {
  const store = read();
  const grouping = groupPeople(run.applicationIds);
  const rows = new Map(listEntitlementRows().map((e) => [e.id, e]));
  const used = new Map<string, number>();

  const suggestions = shapesOf(grouping, run.criteria).map(({ group, core }): RoleSuggestion => {
    // The group's first person identifies it: the snapshot is fixed, so the id is too.
    const id = group.people[0].id;
    const key = keyOf(run.id, id);
    const edits = store.edits[key];
    const entitlements = [...group.counts]
      .filter(([eid, n]) => core.includes(eid) || percentOf(n, group.people.length) >= WORTH_OFFERING)
      .map(([eid, holders]): RoleEntitlement => {
        const suggested = core.includes(eid);
        return {
          ...rows.get(eid)!,
          holders,
          coverage: percentOf(holders, group.people.length),
          suggested,
          included: edits?.entitlements.includes(eid) ? !suggested : suggested,
        };
      })
      .sort((a, b) => b.coverage - a.coverage || a.name.localeCompare(b.name));
    const picked = entitlements.filter((e) => e.included);
    const members = group.people
      .map((p): RoleMember => {
        const gains = picked.filter((e) => !p.entitlementIds.includes(e.id));
        return { ...p, gains, has: picked.length - gains.length, included: !edits?.members.includes(p.id) };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
    const people = members.filter((m) => m.included);

    // Named after the group as found, so leaving someone out never renames the suggestion.
    const title = sharedAttributes(group.people)[0];
    const base = title ? `${title.value} Access` : `${rows.get(core[0])!.applicationName} Access`;
    const seen = (used.get(base) ?? 0) + 1;
    used.set(base, seen);
    const adds = people.reduce((n, m) => n + m.gains.length, 0);
    const pairs = people.length * picked.length;
    const decision = store.decisions[key];
    return {
      id,
      name: decision?.roleName ?? (seen > 1 ? `${base} ${seen}` : base),
      status: decision?.status ?? 'pending',
      decision,
      entitlements,
      members,
      included: { entitlements: picked, members: people },
      shared: sharedAttributes(people),
      strength: percentOf(pairs - adds, pairs),
      risk: Math.max(0, ...picked.map((e) => e.risk)),
      replaces: pairs - adds,
      adds,
      ...compare(picked, decision?.roleId),
    };
  });

  const placed = new Set(suggestions.flatMap((s) => s.members.map((m) => m.id)));
  const outliers = grouping.people
    .filter((p) => !placed.has(p.id))
    .map((p): Outlier => {
      const mine = grouping.access.get(p.id)!;
      const near = suggestions
        .map((s) => {
          const core = s.entitlements.filter((e) => e.suggested);
          return { id: s.id, name: s.name, percent: percentOf(core.filter((e) => mine.includes(e.id)).length, core.length) };
        })
        .sort((a, b) => b.percent - a.percent)[0];
      return { ...p, access: mine.map((id) => rows.get(id)!), closest: near?.percent ? near : null };
    });

  return {
    suggestions,
    outliers,
    common: grouping.common.map((c) => ({ ...rows.get(c.id)!, holders: c.holders, percent: c.percent })),
    people: grouping.people.length,
    covered: placed.size,
  };
}

// ---- Actions ---------------------------------------------------------
export function defaultCriteria(): MiningCriteria {
  const s = getSystemSettings().roleMining;
  return { minCoverage: s.minCoveragePercent, minEntitlements: s.minEntitlementsPerRole, minIdentities: s.minAccountsPerRole };
}

export const roleMiningEnabled = () => getSystemSettings().roleMining.enabled;

export function startMiningRun(applicationIds: string[], criteria: MiningCriteria): MiningRun {
  const store = read();
  const run: MiningRun = { id: `rm-${Date.now()}`, ranAt: new Date().toISOString(), ranBy: CURRENT_ACCOUNT.name, applicationIds, criteria };
  write({ ...store, runs: [run, ...store.runs] });
  return run;
}

/** Sets which entitlements or people a pending suggestion includes. */
export function editSuggestion(runId: string, s: RoleSuggestion, change: { entitlements?: string[]; members?: string[] }): void {
  const store = read();
  const key = keyOf(runId, s.id);
  const before = store.edits[key] ?? { entitlements: [], members: [] };
  const { entitlements, members } = change;
  const after: Edits = {
    entitlements: entitlements ? s.entitlements.filter((e) => e.suggested !== entitlements.includes(e.id)).map((e) => e.id) : before.entitlements,
    members: members ? s.members.filter((m) => !members.includes(m.id)).map((m) => m.id) : before.members,
  };
  write({ ...store, edits: { ...store.edits, [key]: after } });
}

function decide(runId: string, id: string, decision: Omit<Decision, 'by' | 'at'>): void {
  const store = read();
  write({ ...store, decisions: { ...store.decisions, [keyOf(runId, id)]: { ...decision, by: CURRENT_ACCOUNT.name, at: new Date().toISOString() } } });
}

export const rejectSuggestion = (runId: string, id: string, reason: string) => decide(runId, id, { status: 'rejected', reason });

export function reopenSuggestion(runId: string, id: string): void {
  const store = read();
  const decisions = { ...store.decisions };
  delete decisions[keyOf(runId, id)];
  write({ ...store, decisions });
}

export const roleNameTaken = (name: string) => listTechnicalRoleRows().some((r) => r.name.toLowerCase() === name.trim().toLowerCase());

/** Creates the technical role. People get it only when `assign` is on. Returns the role's id. */
export function createRoleFromSuggestion(
  runId: string,
  s: RoleSuggestion,
  input: { name: string; description: string; ownerIds: string[]; assign: boolean },
): string {
  const id = `tr-mined-${Date.now()}`;
  const name = input.name.trim();
  addCreatedRole({
    id,
    name,
    description: input.description.trim(),
    risk: s.risk,
    entitlementIds: s.included.entitlements.map((e) => e.id),
    memberIds: input.assign ? s.included.members.map((m) => m.id) : [],
    ownerIds: input.ownerIds,
    createdAt: new Date().toISOString(),
  });
  // Through the owner store, so the owner is dated today like any other.
  setOwners('technical-role', id, input.ownerIds, []);
  if (input.assign) for (const m of s.included.members) if (m.inDirectory) assignRoles(m.id, 'technical', [id]);
  decide(runId, s.id, { status: 'created', roleId: id, roleName: name });
  return id;
}
