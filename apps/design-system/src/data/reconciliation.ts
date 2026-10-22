/**
 * Reconciliation — the record of the connector pulling an application's accounts
 * and entitlements into IGA, and what changed each time it did.
 *
 * The totals are not invented: they are the application's real account and
 * entitlement counts from the Directory, and the history walks *backwards* from
 * them, subtracting each run's net change. A row therefore states the total as
 * it stood after that sync, and the oldest row plus every delta lands exactly on
 * today's number — so the table can be read as an account of how the current
 * figure was arrived at, not as decoration.
 *
 * Deterministic by application id: no `Date.now()` or `Math.random()`, so the
 * server and the client render the same history.
 */
import {
  applicationDiscoverySource,
  applicationIsAuthorized,
  getApplicationDetail,
} from './directory';
import { committedSyncRuns } from './sync-preview';

export type SyncTrigger = 'manual' | 'auto';
export type SyncOutcome = 'success' | 'failed';

/**
 * What an event may change in the resource it acts on: add and remove (a fetch), add only
 * (a create), or nothing (an update edits in place, so no totals move).
 */
type Effect = 'addRemove' | 'addOnly' | 'none';

/**
 * What one run reconciled. `applications` exists only on an IAM or PAM connection — see
 * `reconcilesApplications`.
 */
export type SyncCollection = 'accounts' | 'entitlements' | 'applications';

/** One account, entitlement or discovered application, as a run's change list names it. */
export interface SyncItem {
  id: string;
  name: string;
  /** Second line — the email for an account, the description for anything else. */
  detail: string;
}

export interface SyncDelta {
  /** Total after this run. */
  total: number;
  added: number;
  removed: number;
  /** The `added` of them, named. */
  addedItems: SyncItem[];
  /** The `removed` of them, named. Gone from the application, so these are not
   *  in the Directory today — they only exist in the runs that took them out. */
  removedItems: SyncItem[];
  /** There before this run and still there after it: `total - added` of them. */
  unchangedItems: SyncItem[];
}

export interface ReconciliationSummary {
  accounts: { total: number; added: number; removed: number };
  entitlements: { total: number; added: number; removed: number };
  /** Present only on an IAM or PAM connection. */
  applications?: { total: number; added: number; removed: number };
  /** Null when the application has never synced — a freshly onboarded one. */
  lastSync: { outcome: SyncOutcome; at: string; trigger: ObjectSyncRun['trigger'] } | null;
}

/** The clock this module reasons from. Fixed, so history never shifts under a reload. */
const NOW = Date.parse('2026-08-12T00:34:00.000Z');

/** FNV-1a — a stable seed from the application id. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32 — small, deterministic, good enough for sample data. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Names for the things a run took away.
 *
 * They cannot be drawn from the Directory: the Directory holds what the
 * application has now, and these are precisely what it no longer has. The pool
 * is small and plainly synthetic on purpose — a leaver, a service account
 * nobody renewed, a role that outlived its project — which is the shape of what
 * actually falls out of a connector between runs.
 */
const RETIRED_ACCOUNTS: readonly [string, string][] = [
  ['dana.whitfield', 'dana.whitfield@acme.com'],
  ['svc-legacy-sync', 'No email'],
  ['omar.haddad', 'omar.haddad@acme.com'],
  ['contractor-42', 'No email'],
  ['tomas.novak', 'tomas.novak@acme.com'],
  ['svc-batch-import', 'No email'],
  ['kelly.moore', 'kelly.moore@acme.com'],
  ['j.okafor', 'joy.okafor@acme.com'],
  ['temp-analyst', 'No email'],
  ['r.iyer', 'ravi.iyer@acme.com'],
];

const RETIRED_ENTITLEMENTS: readonly [string, string][] = [
  ['Legacy Reporting', 'Retired reporting role from the previous finance stack.'],
  ['Sandbox Admin', 'Administration of the decommissioned sandbox tenant.'],
  ['Contractor Access', 'Time-boxed access granted for the Q1 migration.'],
  ['Deprecated API Role', 'Machine role for the v1 API, switched off with it.'],
  ['Migration Operator', 'Ran the cutover jobs; removed once cutover finished.'],
  ['Temporary Elevation', 'Break-glass elevation that expired on schedule.'],
  ['Beta Feature Access', 'Early access to features now generally available.'],
  ['Archived Project Lead', 'Lead on a project that has since been closed out.'],
];

/**
 * The applications an IAM federates, or a vault holds credentials for.
 *
 * Unlike accounts and entitlements, this inventory is not read from the Directory. The
 * Directory has no parent/child relation between applications — an application discovered
 * through Entra is not recorded as belonging to Entra — so there is nothing to count. Until
 * that relation exists, the list is generated from the connection's id: stable per
 * application, plainly synthetic, and the same on the server and the client.
 *
 * Written as federated SaaS because IAM is the only category that can be onboarded today.
 * A vault's downstream systems are infrastructure rather than SaaS, so a PAM type shipping
 * should bring its own pool rather than borrow this one.
 */
const DISCOVERED_APPLICATIONS: readonly [string, string][] = [
  ['Salesforce', 'CRM for the revenue org · SAML'],
  ['Slack', 'Workspace messaging · SCIM'],
  ['Atlassian Cloud', 'Jira and Confluence · SCIM'],
  ['Workday', 'HR and payroll · SAML'],
  ['ServiceNow', 'ITSM and change management · SCIM'],
  ['Box', 'File storage and sharing · SAML'],
  ['Zoom', 'Meetings and webinars · SAML'],
  ['Zendesk', 'Support ticketing · SCIM'],
  ['Datadog', 'Monitoring and alerting · SAML'],
  ['Figma', 'Design and prototyping · SCIM'],
  ['Notion', 'Docs and wiki · SAML'],
  ['Snowflake', 'Analytics warehouse · SCIM'],
];

/** Applications that dropped out of the connection between runs. */
const RETIRED_APPLICATIONS: readonly [string, string][] = [
  ['Trello', 'Federation removed when the team moved to Jira.'],
  ['Dropbox', 'Retired in favour of the standard file store.'],
  ['Lucidchart', 'License not renewed at the end of the term.'],
  ['Skype for Business', 'Decommissioned with the telephony migration.'],
  ['BambooHR', 'Replaced by the HR system of record.'],
  ['Hootsuite', 'Consolidated into the marketing suite.'],
];

/**
 * Whether this application has downstream systems to reconcile.
 *
 * An IAM federates applications and a vault fronts them; a direct application is the leaf
 * — it has accounts and entitlements and nothing underneath. Asking the Directory rather
 * than the connector keeps one answer to "what kind of connection is this", which the
 * Applications list, the setup checklist and this module all need.
 */
export function reconcilesApplications(applicationId: string): boolean {
  const source = applicationDiscoverySource(applicationId);
  return source === 'IAM' || source === 'PAM';
}

/**
 * The applications this connection holds today, deterministic per id.
 *
 * Sized from its own seed rather than the history walk's, so the inventory is fixed before
 * any run is generated — the walk subtracts backwards from it, exactly as it does from the
 * Directory's account and entitlement totals.
 */
export function discoveredApplications(applicationId: string): SyncItem[] {
  if (!reconcilesApplications(applicationId)) return [];
  const seed = rng(hash(`${applicationId}:discovered`));
  // Four at the low end: a connection worth making federates more than a couple.
  const n = 4 + Math.floor(seed() * (DISCOVERED_APPLICATIONS.length - 3));
  const from = Math.floor(seed() * DISCOVERED_APPLICATIONS.length);
  return Array.from({ length: n }, (_, k) => {
    const [name, detail] = DISCOVERED_APPLICATIONS[(from + k) % DISCOVERED_APPLICATIONS.length];
    return { id: `${applicationId}-app-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name, detail };
  });
}

/** `n` names from a pool, starting at `from`, so no two runs report the same loss. */
function retired(
  pool: readonly [string, string][],
  applicationId: string,
  from: number,
  n: number,
): SyncItem[] {
  return Array.from({ length: n }, (_, k) => {
    const i = (from + k) % pool.length;
    const [name, detail] = pool[i];
    return { id: `${applicationId}-gone-${from + k}`, name, detail };
  });
}

/** `n` items from `list`, starting at `from` and wrapping. `n <= list.length`. */
function slice<T>(list: T[], from: number, n: number): T[] {
  if (list.length === 0) return [];
  return Array.from({ length: n }, (_, k) => list[(from + k) % list.length]);
}

/**
 * Whether this application has a sync history at all.
 *
 * Factored out of `listObjectSyncRuns` so `lastSyncAt` can answer without walking ten runs,
 * and — more to the point — so the two can never disagree about whether an application
 * has ever synced.
 */
export function hasSyncHistory(applicationId: string): boolean {
  const detail = getApplicationDetail(applicationId);
  if (!detail) return false;
  /*
    A newly onboarded application has nothing to reconcile against yet — unless it is an
    IAM or a vault, whose first job is finding what it fronts. Discovering seven
    applications and importing no accounts is a real state for a freshly connected IAM,
    and the honest reading of one whose account import has not been set up.
  */
  if (
    detail.accounts.length === 0 &&
    detail.entitlements.length === 0 &&
    discoveredApplications(applicationId).length === 0
  ) {
    return false;
  }
  /*
    Nor has one IGA has never been able to sign in to — an application cannot show "no
    authorization" and a sync history on the same screen, and only one of those can be true.

    Asked through `applicationIsAuthorized`, which reads "signed in, *or* no connector is
    required", rather than by counting authorization records. Counting them made an
    application with provisioning off fail a test it can never pass: there is no connector
    to hold a credential, so the count is zero by definition, and the tab reported "Never
    run" beside the four accounts it actually holds.
  */
  if (!applicationIsAuthorized(applicationId)) return false;
  return true;
}

/**
 * When this application last synced, or null if it never has.
 *
 * Each application is offset back from the module clock by its own amount, because they
 * do not share a schedule. Without the offset every history started at exactly `NOW`,
 * so every application in the directory reported the same last-sync instant to the
 * minute — which reads as a broken column rather than as ten systems on ten timers.
 *
 * Seeded separately from the walk's own stream, so adding this moved the timestamps
 * without disturbing the counts and outcomes the walk had already produced.
 */
export function lastSyncAt(applicationId: string): string | null {
  if (!hasSyncHistory(applicationId)) return null;
  const jitter = rng(hash(`${applicationId}:last-sync`));
  // Up to three days back, to the minute: long enough to space the rows out, short
  // enough that a synced application still reads as recently synced.
  const minutesAgo = Math.floor(jitter() * 3 * 24 * 60);
  return new Date(NOW - minutesAgo * 60 * 1000).toISOString();
}

/**
 * The last-sync position other screens read (Overview, setup checklist), taken from the same
 * resource history the Reconciliation tab shows — so "Last sync · Failed" on the Overview can
 * never disagree with the tab it links to.
 */
export function reconciliationSummary(applicationId: string): ReconciliationSummary {
  const runs = listObjectSyncRuns(applicationId);
  const last = runs[0] ?? null;
  const stats = objectTypeStats(applicationId);
  const stat = (id: ObjectTypeId) => {
    const s = stats.find((x) => x.type.id === id);
    return { total: s?.total ?? 0, added: s?.added ?? 0, removed: s?.removed ?? 0 };
  };
  return {
    accounts: stat('accounts'),
    entitlements: stat('entitlements'),
    // Present exactly when the connector reconciles applications (an IAM or a vault).
    ...(stats.some((s) => s.type.id === 'applications') ? { applications: stat('applications') } : {}),
    lastSync: last ? { outcome: last.outcome, at: last.at, trigger: last.trigger } : null,
  };
}

// ---- object types (Entra-aligned, demo on Microsoft Entra ID) -----------------------

/**
 * What a connector can reconcile, as a list rather than a fixed pair.
 *
 * Accounts and entitlements were hard-coded as one card and one history column each, which
 * does not survive a connector that also brings groups, memberships and licences — eight to
 * ten types would mean eight to ten cards and a history too wide to read. Microsoft Entra's
 * provisioning model is the reference: object types are *rows* (its "statistics to date"),
 * and each run is one event against one type (its provisioning log), so adding a type adds a
 * row and never a column.
 *
 * Every application uses this model. What it reconciles comes from its connector: accounts
 * and entitlements for a direct application, applications as well for an IAM or a vault, and
 * more where a connector declares them (`CONNECTOR_RESOURCES`).
 */
export type ObjectTypeId = 'applications' | 'accounts' | 'entitlements' | 'groups' | 'memberships' | 'licenses';

export interface ObjectTypeDef {
  id: ObjectTypeId;
  label: string;
  noun: string;
  /** Headers of the change drawer's two columns. */
  nameHeader: string;
  detailHeader: string;
  /** The events that act on this type, and what each may change. */
  events: { name: string; effect: Effect }[];
}

export const OBJECT_TYPES: Record<ObjectTypeId, ObjectTypeDef> = {
  applications: {
    id: 'applications',
    label: 'Applications',
    noun: 'application',
    nameHeader: 'Application',
    detailHeader: 'Integration',
    events: [{ name: 'Application Discovery', effect: 'addRemove' }],
  },
  accounts: {
    id: 'accounts',
    label: 'Accounts',
    noun: 'account',
    nameHeader: 'Account',
    detailHeader: 'Email',
    events: [
      { name: 'Accounts Fetch', effect: 'addRemove' },
      { name: 'Account Create', effect: 'addOnly' },
      { name: 'Account Update', effect: 'none' },
    ],
  },
  entitlements: {
    id: 'entitlements',
    label: 'Entitlements',
    noun: 'entitlement',
    nameHeader: 'Entitlement',
    detailHeader: 'Description',
    events: [{ name: 'Entitlements Fetch', effect: 'addRemove' }],
  },
  groups: {
    id: 'groups',
    label: 'Groups',
    noun: 'group',
    nameHeader: 'Group',
    detailHeader: 'Description',
    events: [{ name: 'Groups Fetch', effect: 'addRemove' }],
  },
  memberships: {
    id: 'memberships',
    label: 'Memberships',
    noun: 'membership',
    nameHeader: 'Member',
    detailHeader: 'Group',
    events: [{ name: 'Memberships Fetch', effect: 'addRemove' }],
  },
  licenses: {
    id: 'licenses',
    label: 'Licenses',
    noun: 'license',
    nameHeader: 'License',
    detailHeader: 'Description',
    events: [{ name: 'Licenses Fetch', effect: 'addRemove' }],
  },
};

/**
 * Connectors that reconcile more than the default resources. Microsoft Entra ID also brings
 * groups, memberships and licenses (sample data until those collections exist in the
 * Directory).
 */
const CONNECTOR_RESOURCES: Partial<Record<string, ObjectTypeId[]>> = {
  'app-entra': ['applications', 'accounts', 'entitlements', 'groups', 'memberships', 'licenses'],
};

/** The resources this application's connector reconciles, in display order. */
export function objectTypesFor(applicationId: string): ObjectTypeDef[] {
  const ids =
    CONNECTOR_RESOURCES[applicationId] ??
    (reconcilesApplications(applicationId)
      ? (['applications', 'accounts', 'entitlements'] as ObjectTypeId[])
      : (['accounts', 'entitlements'] as ObjectTypeId[]));
  return ids.map((id) => OBJECT_TYPES[id]);
}

/**
 * Events that would act on more than one object type in a single run. Empty on purpose:
 * every connector event fetches exactly one object type (accounts and entitlements are
 * always separate fetches), so a run never carries two. The run shape still holds a list of
 * changes so the history and drawer need no rework if that ever changes.
 */
const MULTI_TYPE_EVENTS: { name: string; effects: Partial<Record<ObjectTypeId, Effect>> }[] = [];

/** What one run did to one object type it touched. */
export interface ObjectChange {
  type: ObjectTypeId;
  delta: SyncDelta;
}

/**
 * One run: one event, and what it changed in each object type it touched. Most events touch
 * one type; a combined event (Account & Entitlement Fetch) touches several. The changes are
 * kept per type and never summed — "3 accounts + 2 entitlements" is not a count of anything.
 */
export interface ObjectSyncRun {
  id: string;
  at: string;
  trigger: SyncTrigger;
  event: string;
  changes: ObjectChange[];
  outcome: SyncOutcome;
  /** Why a failed run was rejected, when it is known — e.g. a CSV row that failed validation. */
  reason?: string;
}

/** One row of "statistics to date". */
export interface ObjectTypeStat {
  type: ObjectTypeDef;
  /** In scope now. */
  total: number;
  /** What the most recent run touching this type moved in it (zero when it failed). */
  added: number;
  removed: number;
  /** That run and its change for this type, so the summary can open it; null if never synced. */
  lastRun: ObjectSyncRun | null;
  lastChange: ObjectChange | null;
}

const GROUPS: readonly [string, string][] = [
  ['All Employees', 'Every full-time employee, maintained from Workday.'],
  ['Finance Team', 'Finance and accounting staff.'],
  ['Engineering', 'Product engineering and platform teams.'],
  ['Sales EMEA', 'Account executives and SDRs in EMEA.'],
  ['IT Administrators', 'Helpdesk and endpoint administrators.'],
  ['Contractors', 'External workers with time-boxed access.'],
  ['Global Admins (PIM)', 'Eligible for Global Administrator through PIM.'],
  ['HR Business Partners', 'HR partners aligned to each business unit.'],
  ['Security Operations', 'SOC analysts and incident responders.'],
  ['Executive Leadership', 'C-suite and their chiefs of staff.'],
];
const RETIRED_GROUPS: readonly [string, string][] = [
  ['Project Atlas', 'Project team disbanded at close-out.'],
  ['Legacy VPN Users', 'Retired with the move to ZTNA.'],
  ['Q1 Migration Squad', 'Temporary team for the tenant migration.'],
  ['Old Marketing', 'Merged into the new Growth group.'],
];
const MEMBERS = ['priya.sharma', 'amelia.ford', 'daniel.white', 'tom.nguyen', 'sara.khan', 'leo.martin', 'mia.chen', 'omar.ali'];
const LICENSES: readonly [string, string][] = [
  ['Microsoft 365 E3', 'Office apps, Exchange, SharePoint and Teams.'],
  ['Microsoft 365 E5', 'E3 plus advanced security and analytics.'],
  ['Entra ID P2', 'Identity protection and Privileged Identity Management.'],
  ['Power BI Pro', 'Self-service analytics and sharing.'],
  ['Visio Plan 2', 'Diagramming for the desktop app.'],
  ['Project Plan 3', 'Project and portfolio management.'],
  ['Teams Phone', 'Cloud calling for Microsoft Teams.'],
  ['Copilot for Microsoft 365', 'AI assistant across the Microsoft 365 apps.'],
];
const RETIRED_LICENSES: readonly [string, string][] = [
  ['Office 365 E1', 'Downgraded tier replaced by E3.'],
  ['Skype for Business Plan 2', 'Retired with the Teams migration.'],
  ['Power Automate per user', 'Not renewed at the end of the term.'],
];
const RETIRED_MEMBERSHIPS: readonly [string, string][] = [
  ['dana.whitfield', 'Finance Team'],
  ['contractor-42', 'Contractors'],
  ['tomas.novak', 'Engineering'],
  ['kelly.moore', 'Sales EMEA'],
  ['r.iyer', 'IT Administrators'],
];

/** Today's holdings of one object type, the point the history walks back from. */
function currentItems(applicationId: string, type: ObjectTypeId): SyncItem[] {
  const detail = getApplicationDetail(applicationId);
  const seed = rng(hash(`${applicationId}:${type}`));
  const take = (pool: readonly [string, string][], min: number) => {
    const n = Math.min(pool.length, min + Math.floor(seed() * (pool.length - min + 1)));
    return pool.slice(0, n).map(([name, d]) => ({ id: `${applicationId}-${type}-${name}`, name, detail: d }));
  };
  switch (type) {
    case 'applications':
      return discoveredApplications(applicationId);
    case 'accounts':
      return (detail?.accounts ?? []).map((a) => ({ id: a.id, name: a.accountName, detail: a.email || 'No email' }));
    case 'entitlements':
      return (detail?.entitlements ?? []).map((e) => ({ id: e.id, name: e.name, detail: e.description }));
    case 'groups':
      return take(GROUPS, 6);
    case 'licenses':
      return take(LICENSES, 4);
    case 'memberships': {
      // Every member of every group this connection holds, so the count reads as the
      // larger collection it is.
      const groups = currentItems(applicationId, 'groups');
      return groups.flatMap((g, gi) =>
        MEMBERS.slice(0, 2 + ((gi * 3) % (MEMBERS.length - 1))).map((m) => ({
          id: `${applicationId}-m-${g.name}-${m}`,
          name: m,
          detail: g.name,
        })),
      );
    }
  }
}

const RETIRED_POOL: Record<ObjectTypeId, readonly [string, string][]> = {
  applications: RETIRED_APPLICATIONS,
  accounts: RETIRED_ACCOUNTS,
  entitlements: RETIRED_ENTITLEMENTS,
  groups: RETIRED_GROUPS,
  memberships: RETIRED_MEMBERSHIPS,
  licenses: RETIRED_LICENSES,
};

const OBJECT_HISTORY_LENGTH = 14;

/**
 * The run history for the object-type model, newest first.
 *
 * Deterministic, and walked backwards from today's holdings
 * so every type's oldest total plus its deltas lands on today's count. A run touches only the
 * object types its event names, each only in the direction the event allows.
 */
export function listObjectSyncRuns(applicationId: string): ObjectSyncRun[] {
  // Runs a person committed from a sync preview lead the history; they are real, recent,
  // and the only history a freshly onboarded application has.
  const committed = committedSyncRuns(applicationId);
  if (!hasSyncHistory(applicationId)) return committed;
  const types = objectTypesFor(applicationId);
  const supported = new Set(types.map((t) => t.id));
  const events: { name: string; effects: Partial<Record<ObjectTypeId, Effect>> }[] = [
    ...types.flatMap((t) => t.events.map((e) => ({ name: e.name, effects: { [t.id]: e.effect } }))),
    ...MULTI_TYPE_EVENTS.filter((e) => (Object.keys(e.effects) as ObjectTypeId[]).every((t) => supported.has(t))),
  ];
  const touches = (e: (typeof events)[number]) => Object.keys(e.effects) as ObjectTypeId[];
  const next = rng(hash(`${applicationId}:objects`));
  const between = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1));

  const state = new Map<ObjectTypeId, SyncItem[]>(types.map((t) => [t.id, currentItems(applicationId, t.id)]));
  const gone = new Map<ObjectTypeId, number>(types.map((t) => [t.id, 0]));
  let at = Date.parse(lastSyncAt(applicationId)!);
  const runs: ObjectSyncRun[] = [];

  // Every type in scope has to have synced successfully at least once — "4 licenses in
  // scope, never synced" contradicts itself. The oldest runs are spent on any type the walk
  // has not yet covered.
  const covered = new Set<ObjectTypeId>();

  for (let i = 0; i < OBJECT_HISTORY_LENGTH; i += 1) {
    const uncovered = types.filter((t) => !covered.has(t.id));
    const mustCover = uncovered.length >= OBJECT_HISTORY_LENGTH - i;
    const pool = mustCover ? events.filter((e) => touches(e).includes(uncovered[0].id)) : events;
    const ev = pool[Math.floor(next() * pool.length)];
    const failedDraw = next() < 0.1;
    // One failure is always seeded on the first page of the history (the third run), so
    // the Failed state, its zeroed modifications and the drawer's failure banner are all
    // visible in the demo — the random draw alone can leave a history with none.
    const seededFailure = i === 2;
    const outcome: SyncOutcome = (failedDraw || seededFailure) && !mustCover ? 'failed' : 'success';

    const changes: ObjectChange[] = touches(ev).map((type) => {
      const effect = ev.effects[type]!;
      const after = state.get(type)!;
      const cap = Math.max(1, Math.round(after.length * 0.2));
      const raw = { added: after.length === 0 ? 0 : between(0, Math.min(cap, after.length)), removed: between(0, cap) };
      const moved =
        outcome === 'failed' || effect === 'none'
          ? { added: 0, removed: 0 }
          : effect === 'addOnly'
            ? { added: raw.added, removed: 0 }
            : raw;
      const addedItems = slice(after, between(0, Math.max(0, after.length - 1)), moved.added);
      const addedIds = new Set(addedItems.map((x) => x.id));
      const unchangedItems = after.filter((x) => !addedIds.has(x.id));
      const removedItems = retired(RETIRED_POOL[type], `${applicationId}-${type}`, gone.get(type)!, moved.removed);

      state.set(type, [...unchangedItems, ...removedItems]);
      gone.set(type, gone.get(type)! + moved.removed);
      if (outcome === 'success') covered.add(type);
      return {
        type,
        delta: { total: after.length, added: moved.added, removed: moved.removed, addedItems, removedItems, unchangedItems },
      };
    });

    runs.push({
      id: `${applicationId}-obj-${i}`,
      at: new Date(at).toISOString(),
      trigger: i === 0 || next() < 0.25 ? 'manual' : 'auto',
      event: ev.name,
      changes,
      outcome,
    });
    at -= between(6, 40) * 60 * 60 * 1000;
  }
  return [...committed, ...runs];
}

const isCommitted = (run: ObjectSyncRun | null) => Boolean(run && run.id.includes('-commit-'));

/** "Statistics to date": one row per object type the connector reconciles. */
export function objectTypeStats(applicationId: string): ObjectTypeStat[] {
  const runs = listObjectSyncRuns(applicationId);
  return objectTypesFor(applicationId).map((type) => {
    const lastRun =
      // The latest attempt, failed or not: the summary states its time, its outcome and what it
      // moved (nothing, when it failed), so the three never contradict each other.
      runs.find((r) => r.changes.some((c) => c.type === type.id)) ?? null;
    const lastChange = lastRun?.changes.find((c) => c.type === type.id) ?? null;
    return {
      type,
      // An IAM that has never run has discovered nothing yet — its inventory is what it
      // *would* find. Accounts and entitlements are real holdings either way (a CSV sets them).
      total: isCommitted(lastRun)
        ? lastChange!.delta.total
        : type.id === 'applications' && runs.length === 0
          ? 0
          : currentItems(applicationId, type.id).length,
      added: lastChange?.delta.added ?? 0,
      removed: lastChange?.delta.removed ?? 0,
      lastRun,
      lastChange,
    };
  });
}
