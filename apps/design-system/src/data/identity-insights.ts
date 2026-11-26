/**
 * The numbers behind the All Identities dashboard.
 *
 * Every figure is derived from the directory the rest of the product reads —
 * `listUserIdentities`, `listAppAccounts`, the SoD module — so a tile here and the
 * list it links to can never disagree. Nothing is invented, and nothing is
 * expressed as a fraction of a population it does not belong to.
 *
 * ## The rule this file exists to serve
 *
 * **Every number must be listable.** A dashboard tile answers "how many"; the
 * reader's next question is always "which ones". So each figure below travels with
 * the route that shows exactly those rows — a count with no destination is
 * decoration, and the reader ends up rebuilding the filter by hand somewhere else.
 */

import { listUserIdentities, listAppAccounts, listWorkforceIdentities, accessExpired, type AppAccountRow } from './directory';
import { sodReviewSeed } from './sod-seed';
import { NHI_ENABLED, listAiAgents, nhiOwners, nhiSodViolations } from './non-human-identities';
import { orphanStatusOf } from './orphan-status';
import { getManagerOverrides, resolveManagerId } from './manager-assignment';
import { listAllWorkflowRuns } from './workflow-runs';
import type { IdentityStatus } from './seed';

/** Fixed "today", like every seeded module here. */
const TODAY = '2026-08-18';

export interface Segment {
  label: string;
  value: number;
  color: string;
  href?: string;
}

/**
 * The two colours the kind donut is drawn in — deliberately the same intents
 * `IdentityKindChip` uses, so the wedge and the pill for one population are the
 * same colour wherever the reader meets them.
 */
const KIND_FILL = {
  workforce: 'var(--ds-color-status-info-mark)',
  external: 'var(--ds-color-status-caution-mark)',
  nonHuman: 'var(--ds-color-status-success-mark)',
} as const;

const USERS = '/iga/directory/user-identities';
const EXTERNALS = '/iga/directory/external-identities';
const ACCOUNTS = '/iga/directory/app-accounts';
const AGENTS = '/iga/directory/non-human-identities';
const ORPHANS = '/iga/directory/app-accounts?tab=orphans';

/** Still an open orphan: unowned, and not accepted (Ignored) or removed (Deleted). */
const isOpenOrphan = (a: AppAccountRow) => orphanStatusOf(a) === 'orphan';

// ---- population --------------------------------------------------------

export interface Population {
  total: number;
  internal: number;
  external: number;
  active: number;
  inactive: number;
}

export function population(): Population {
  const all = listUserIdentities();
  return {
    total: all.length,
    internal: all.filter((i) => i.kind === 'internal').length,
    external: all.filter((i) => i.kind === 'external').length,
    active: all.filter((i) => i.status === 'active').length,
    inactive: all.filter((i) => i.status !== 'active').length,
  };
}

// ---- exceptions --------------------------------------------------------

/**
 * One thing that is wrong, in the reader's words.
 *
 * `tone` is the severity of the *finding*, not of the objects inside it, and it is
 * what orders the queue. `href` is required by the type: an exception you cannot
 * open is a statement the reader can do nothing about.
 */
export interface Exception {
  id: string;
  label: string;
  /** Why it matters, in one line. Never a restatement of the label. */
  detail: string;
  count: number;
  /**
   * What the count counts, singular and plural.
   *
   * A bare integer beside a finding invites the reader to assume it is always
   * identities. It is not — orphan accounts are accounts and SoD reviews are
   * reviews, drawn from a module with its own population. Naming the noun where
   * the number is printed is what stops "10" being silently read as "10 of your
   * 20 people".
   */
  unit: { one: string; many: string };
  tone: 'danger' | 'caution' | 'warning' | 'neutral';
  href: string;
  /** A few names, so the row is concrete before it is opened. */
  sample: string[];
}

/** The count with its noun, pluralised. */
export function unitLabel(e: Exception): string {
  return e.count === 1 ? e.unit.one : e.unit.many;
}

const SEVERITY_ORDER: Record<Exception['tone'], number> = {
  danger: 0,
  caution: 1,
  warning: 2,
  neutral: 3,
};

export function exceptions(): Exception[] {
  const all = listUserIdentities();
  const accounts = listAppAccounts();

  const ownerless = listAiAgents().filter((a) => a.status === 'active' && nhiOwners(a.id).length === 0);
  const expiredExternals = all.filter((i) => accessExpired(i, TODAY));
  const withAccount = new Set(accounts.filter((a) => a.identityId).map((a) => a.identityId));
  const noAccount = all.filter((i) => i.status === 'active' && !withAccount.has(i.id));
  const inactiveWithAccess = all.filter(
    (i) => i.status !== 'active' && accounts.some((a) => a.identityId === i.id),
  );
  const openSod = sodReviewSeed.filter((r) => r.status !== 'completed');

  const out: Exception[] = [
    {
      id: 'expired-external',
      label: 'External Access Past Its End Date',
      detail: 'Still enabled after the date it was meant to stop. No HR event will close these.',
      count: expiredExternals.length,
      tone: 'danger',
      unit: { one: 'identity', many: 'identities' },
      href: EXTERNALS,
      sample: expiredExternals.map((i) => i.name),
    },
    {
      id: 'inactive-with-access',
      label: 'Inactive Identities Still Holding Accounts',
      detail: 'The person is switched off in the directory, but the access under them is not.',
      count: inactiveWithAccess.length,
      tone: 'danger',
      unit: { one: 'identity', many: 'identities' },
      href: ACCOUNTS,
      sample: inactiveWithAccess.map((i) => i.name),
    },
    {
      id: 'open-sod',
      // Counted as reviews, not identities: the SoD module keeps its own
      // population, and calling these "10 of your 20 identities" would be
      // arithmetic this directory cannot support. `unit` prints the noun beside
      // the number, so the distinction survives without a footnote.
      label: 'Open Separation-Of-Duties Reviews',
      detail: 'Toxic access combinations waiting on a reviewer decision.',
      count: openSod.length,
      tone: 'caution',
      unit: { one: 'review', many: 'reviews' },
      href: '/iga/reviewer/sod-resolution-v3',
      sample: openSod.map((r) => r.userName),
    },
    ...(NHI_ENABLED ? [{
      id: 'ownerless-agent',
      label: 'AI Agents with No Owner',
      detail: 'Nobody is accountable for what the agent does or for reviewing its access.',
      count: ownerless.length,
      tone: 'caution' as const,
      unit: { one: 'agent', many: 'agents' },
      href: AGENTS,
      sample: ownerless.map((a) => a.name),
    }] : []),
    {
      id: 'no-account',
      label: 'Active Identities with No Account Anywhere',
      detail: 'Either provisioning has not run, or the person no longer needs to be here.',
      count: noAccount.length,
      tone: 'neutral',
      unit: { one: 'identity', many: 'identities' },
      href: USERS,
      sample: noAccount.map((i) => i.name),
    },
  ];

  // Only what is actually wrong, worst first. A queue padded with zeroes teaches
  // the reader to skim past it.
  return out
    .filter((e) => e.count > 0)
    .sort((a, b) => SEVERITY_ORDER[a.tone] - SEVERITY_ORDER[b.tone] || b.count - a.count);
}

// ---- the three identity exceptions, as lists ------------------------------

export interface ExceptionPerson {
  id: string;
  name: string;
  /** One fact under the name: the account count, the end date, the department. */
  note: string;
  /** Where the row opens. */
  href: string;
  /** The identity's status, shown as a chip on the right where the card is about status. */
  status?: IdentityStatus;
  /** A short fact on the right, such as how long ago access ended. */
  aside?: string;
  /** The full fact behind `aside`, on hover. */
  title?: string;
  /** Days since access ended: colours the `aside` chip as it ages. */
  daysPast?: number;
}

/**
 * The identity exceptions the All Identities page lists as their own cards: inactive internal
 * identities still holding accounts, external access past its end date, and active internal
 * identities with no account anywhere.
 */
export function identityExceptionLists(): {
  inactiveWithAccounts: ExceptionPerson[];
  expiredExternal: ExceptionPerson[];
  noAccount: ExceptionPerson[];
} {
  const all = listUserIdentities();
  const accounts = listAppAccounts();
  const countFor = (id: string) => accounts.filter((a) => a.identityId === id).length;
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  // Whole days from the end date to the fixed today.
  const daysSince = (iso: string) =>
    Math.max(0, Math.round((Date.parse(`${TODAY}T00:00:00Z`) - Date.parse(`${iso}T00:00:00Z`)) / 86400000));
  const fmt = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  return {
    inactiveWithAccounts: all
      .filter((i) => i.kind === 'internal' && i.status !== 'active' && countFor(i.id) > 0)
      .map((i) => ({ id: i.id, name: i.name, note: plural(countFor(i.id), 'account', 'accounts'), href: `${USERS}/${i.id}`, status: i.status })),
    expiredExternal: all
      .filter((i) => i.kind === 'external' && accessExpired(i, TODAY))
      .map((i) => ({ id: i.id, name: i.name, note: i.email, aside: `${plural(daysSince(i.accessEndsOn as string), 'day', 'days')} ago`, daysPast: daysSince(i.accessEndsOn as string), title: `Ended ${fmt(i.accessEndsOn as string)}`, href: `${EXTERNALS}/${i.id}` })),
    noAccount: all
      .filter((i) => i.kind === 'internal' && i.status === 'active' && countFor(i.id) === 0)
      .map((i) => ({ id: i.id, name: i.name, note: i.department, href: `${USERS}/${i.id}` })),
  };
}

// ---- distribution ------------------------------------------------------

export function byKind(): Segment[] {
  const p = population();
  return [
    { label: 'Internal', value: p.internal, color: KIND_FILL.workforce, href: USERS },
    { label: 'External', value: p.external, color: KIND_FILL.external, href: EXTERNALS },
    ...(NHI_ENABLED ? [{ label: 'Non-Human', value: listAiAgents().length, color: KIND_FILL.nonHuman, href: AGENTS }] : []),
  ];
}

/**
 * Orphan accounts — accounts in a connected system with nobody behind them.
 *
 * Promoted out of the exception queue into a card of their own. They were the one
 * finding in that list not about a person: every other row resolves to someone you
 * can talk to, where an orphan is an account whose owner is the open question.
 */
export function orphanAccounts(limit = 4): { id: string; accountName: string; applicationName: string }[] {
  return listAppAccounts()
    .filter(isOpenOrphan)
    .slice(0, limit)
    .map((a) => ({ id: a.id, accountName: a.accountName, applicationName: a.applicationName }));
}

/** How many there are in total, which is not always how many are shown. */
export function orphanAccountCount(): number {
  return listAppAccounts().filter(isOpenOrphan).length;
}

export { ORPHANS };

// ---- manager coverage --------------------------------------------------

export interface ManagerCoverage {
  /** Active workforce identities — the people who should have a manager. */
  total: number;
  covered: number;
  /** Active, with no manager: nobody to approve their requests or certify their access. */
  missing: { id: string; name: string }[];
  /** Managers who are no longer active but still have active reports. */
  departedManagers: { id: string; name: string; reports: number }[];
}

/**
 * Whether every active person has someone accountable for them. A manager is who approves the
 * person's requests and certifies their access, so a gap here stalls both quietly.
 */
export function managerCoverage(): ManagerCoverage {
  const people = listWorkforceIdentities();
  const byId = new Map(people.map((p) => [p.id, p]));
  const active = people.filter((p) => p.status === 'active');
  const overrides = getManagerOverrides();
  const missing: ManagerCoverage['missing'] = [];
  const reportsOf = new Map<string, number>();
  for (const p of active) {
    const m = resolveManagerId(p.id, overrides);
    if (!m) missing.push({ id: p.id, name: p.name });
    else reportsOf.set(m, (reportsOf.get(m) ?? 0) + 1);
  }
  const departedManagers = [...reportsOf]
    .map(([id, reports]) => ({ id, reports, person: byId.get(id) }))
    .filter((m) => m.person && m.person.status !== 'active')
    .map((m) => ({ id: m.id, name: m.person!.name, reports: m.reports }));
  return { total: active.length, covered: active.length - missing.length, missing, departedManagers };
}

// ---- SoD by population -------------------------------------------------

/**
 * Open Separation-of-Duties conflicts, split by who holds them. Workforce and external are open
 * reviews; AI agents are agents holding a conflicting pair. One scale across the three bars, so
 * the comparison the chart implies is a true one.
 */
export function sodByPopulation(): Segment[] {
  const externals = new Set(listUserIdentities().filter((i) => i.kind === 'external').map((i) => i.name));
  const open = sodReviewSeed.filter((r) => r.status !== 'completed');
  const external = open.filter((r) => externals.has(r.userName)).length;
  const agents = listAiAgents().filter((a) => nhiSodViolations(a.id).length > 0).length;
  return [
    { label: 'Internal', value: open.length - external, color: KIND_FILL.workforce, href: '/iga/reviewer/sod-resolution-v3' },
    { label: 'External', value: external, color: KIND_FILL.external, href: EXTERNALS },
    ...(NHI_ENABLED ? [{ label: 'AI Agents', value: agents, color: KIND_FILL.nonHuman, href: AGENTS }] : []),
  ];
}

// ---- lifecycle ---------------------------------------------------------

export interface LifecycleMonth {
  /** The month, e.g. "August 2026". */
  month: string;
  events: { label: 'Joiners' | 'Movers' | 'Leavers'; count: number }[];
  completed: number;
  inProgress: number;
  /** Runs that stopped, each linking to its workflow's execution history. */
  failed: { id: string; name: string; kind: 'Joiner' | 'Mover' | 'Leaver'; workflowId: string; startedAt: string }[];
}

/** Joiner, mover and leaver runs this month, and the ones that did not finish. */
export function lifecycleThisMonth(): LifecycleMonth {
  const prefix = TODAY.slice(0, 7);
  const runs = listAllWorkflowRuns().filter((r) => r.startedAt.startsWith(prefix));
  const kindOf = (r: (typeof runs)[number]) => r.request.split(' · ')[0];
  const nameOf = (r: (typeof runs)[number]) => r.request.split(' · ')[1] ?? r.reference;
  const month = new Date(`${TODAY}T00:00:00Z`).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return {
    month,
    events: [
      { label: 'Joiners', count: runs.filter((r) => kindOf(r) === 'Joiner').length },
      { label: 'Movers', count: runs.filter((r) => kindOf(r) === 'Mover').length },
      { label: 'Leavers', count: runs.filter((r) => kindOf(r) === 'Leaver').length },
    ],
    completed: runs.filter((r) => r.outcome === 'completed' || r.outcome === 'approved').length,
    inProgress: runs.filter((r) => r.outcome === 'running').length,
    failed: runs
      .filter((r) => r.outcome === 'failed')
      .map((r) => ({
        id: r.id,
        name: nameOf(r),
        kind: kindOf(r) as 'Joiner' | 'Mover' | 'Leaver',
        workflowId: r.policyId,
        startedAt: r.startedAt,
      })),
  };
}
