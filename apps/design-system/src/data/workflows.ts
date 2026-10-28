/**
 * Workflows service — hybrid persistence (localStorage `iga.workflows.v1`).
 * The seed primes an empty store; thereafter localStorage is the source of
 * truth. Bump `SEED_VERSION` to top-up missing sample workflows without
 * overwriting ones the administrator already edited or created.
 */
import type {
  AutomationWorkflow,
  ConditionGroup,
  WorkflowEvent,
  WorkflowEventType,
  WorkflowNode,
  WorkflowRow,
} from './automation-types';
import { migrateSeq } from '@/lib/workflow-tree';
import { defaultNotificationConfig } from './notification-templates';

const STORE_KEY = 'iga.workflows.v1';
/** Bump to add newly-authored sample workflows to existing stores. */
const SEED_VERSION = 9;

/**
 * The finance joiner baseline the ELSE branch (`n4`) assigns — ten catalogue
 * entitlements. Execution history's seeded run of this block (WF-3074) grants
 * exactly these, so the canvas count and the run's cards agree.
 */
const FINANCE_BASELINE = [
  { id: 'ent-okta-user', name: 'Standard User', appName: 'Okta' },
  { id: 'ent-gw-user', name: 'User', appName: 'Google Workspace' },
  { id: 'ent-wday-ess', name: 'Employee Self-Service', appName: 'Workday' },
  { id: 'ent-ns-viewer', name: 'Financial Viewer', appName: 'NetSuite' },
  { id: 'ent-ns-ap', name: 'AP Clerk', appName: 'NetSuite' },
  { id: 'ent-sap-report', name: 'Finance Reporting', appName: 'SAP S/4HANA Finance' },
  { id: 'ent-sap-journal', name: 'Journal Post', appName: 'SAP S/4HANA Finance' },
  { id: 'ent-flake-read', name: 'Analyst Read', appName: 'Snowflake' },
  { id: 'ent-aws-ro', name: 'ReadOnlyAccess', appName: 'AWS' },
  { id: 'ent-jira-contrib', name: 'Contributor', appName: 'Jira' },
];

interface Store {
  version?: number;
  workflows: Record<string, AutomationWorkflow>;
}

const hasWindow = () => typeof window !== 'undefined';

/** Default label + description for each lifecycle event type. */
export const WORKFLOW_EVENT_META: Record<
  WorkflowEventType,
  { label: string; description: string }
> = {
  joiner: {
    label: 'Joiner',
    description: 'Starts when a new identity joins the organization.',
  },
  mover: {
    label: 'Mover',
    description: 'Starts when an identity changes role, department, or location.',
  },
  leaver: {
    label: 'Leaver',
    description: 'Starts when an identity leaves the organization.',
  },
};

export function eventFromType(type: WorkflowEventType): WorkflowEvent {
  const meta = WORKFLOW_EVENT_META[type];
  return { type, label: meta.label, description: meta.description };
}

function rule(id: string, attribute: string, value: string): ConditionGroup['children'][number] {
  return { kind: 'rule', id, attribute, operator: 'equals', value };
}

function orGroup(id: string, ...children: ConditionGroup['children']): ConditionGroup {
  return { kind: 'group', id, combinator: 'OR', children };
}

function andGroup(id: string, ...children: ConditionGroup['children']): ConditionGroup {
  return { kind: 'group', id, combinator: 'AND', children };
}

/**
 * The live joiner automation the Execution History already narrates.
 *
 * Node ids match `workflow-runs.ts` (`n1`…`n5`) so a run's step list and the
 * canvas are the same tree, not two stories about the same hire.
 */
const JOINER_ONBOARDING: AutomationWorkflow = {
  id: 'wf-joiner-onboarding',
  name: 'Joiner onboarding',
  description:
    'When a new identity joins Data, Finance or Engineering, grant the role-appropriate access and send a welcome.',
  status: 'active',
  event: eventFromType('joiner'),
  createdAt: '2026-03-12T09:00:00.000Z',
  updatedAt: '2026-08-09T06:02:00.000Z',
  root: [
    {
      id: 'n1',
      type: 'userFilter',
      name: 'User Filter',
      config: {
        condition: orGroup(
          'grp-depts',
          rule('r-data', 'department', 'Data'),
          rule('r-fin', 'department', 'Finance'),
          rule('r-eng', 'department', 'Engineering'),
        ),
      },
    },
    {
      id: 'n2',
      type: 'wfConditionalBranch',
      name: 'Conditional Branch',
      branches: [
        {
          id: 'br-if',
          label: 'IF',
          kind: 'if',
          condition: andGroup('grp-title', rule('r-title', 'jobTitle', 'Data Engineer')),
          seq: [
            {
              id: 'n3',
              type: 'assignEntities',
              name: 'Assign Resources',
              config: {
                entitlements: [{ id: 'ent-snow-read', name: 'Snowflake Read', appName: 'Snowflake' }],
                technicalRoles: [],
                businessRoles: [],
              },
            },
          ],
        },
        {
          id: 'br-else',
          label: 'ELSE',
          kind: 'else',
          locked: true,
          seq: [
            {
              id: 'n4',
              type: 'assignEntities',
              name: 'Assign Resources',
              config: {
                entitlements: FINANCE_BASELINE,
                technicalRoles: [],
                businessRoles: [],
              },
            },
          ],
        },
      ],
    },
    {
      id: 'n5',
      type: 'notification',
      name: 'Notification',
      config: {
        ...defaultNotificationConfig(),
        email: {
          enabled: true,
          template: {
            name: 'Joiner welcome',
            subject: 'Welcome to {{resource}}',
            body: '<p>Hi {{requester.name}},</p><p>Your joiner access has been granted. Check your email for next steps.</p>',
          },
        },
      },
    },
  ],
};

/**
 * A straight line: assign one birthright policy, wait, then notify.
 * No filter and no branch — every joiner takes the same three blocks.
 * Node ids match the completed run in `workflow-runs.ts`.
 */
const BIRTHRIGHT_JOINER: AutomationWorkflow = {
  id: 'wf-birthright-joiner',
  name: 'Employee birthright',
  description: 'When someone joins, wait for their Okta user, assign their birthright access, wait a day, then send a welcome.',
  status: 'active',
  event: eventFromType('joiner'),
  createdAt: '2026-04-02T09:00:00.000Z',
  updatedAt: '2026-08-09T08:00:00.000Z',
  root: [
    {
      id: 'br0',
      type: 'waitForUser',
      name: 'Wait for user',
      // Okta is the identity source: access is only assigned once the joiner's Okta user exists.
      config: { days: 0, hours: 0, minutes: 5, maxRetries: 5, unlimitedRetries: false, connectionIds: ['app-okta'] },
    },
    {
      id: 'br1',
      type: 'assignEntities',
      name: 'Assign Resources',
      config: {
        // Access comes only through the birthright policies.
        entitlements: [],
        technicalRoles: [],
        businessRoles: [],
        // Ten policies; each decides for itself, by its eligibility criteria, whether this person
        // gets its access. A typical joiner matches two or three.
        birthrightPolicies: [
          { id: 'br-all-employees', name: 'All Employees' },
          { id: 'br-people-ops', name: 'People Operations Baseline' },
          { id: 'br-engineering', name: 'Engineering Baseline' },
          { id: 'br-london-office', name: 'London Office' },
          { id: 'br-finance', name: 'Finance Baseline' },
          { id: 'br-eng-managers', name: 'Engineering Managers' },
          { id: 'br-analytics-cc310', name: 'Analytics Cost Center' },
          { id: 'br-security', name: 'Security Baseline' },
          { id: 'br-contractor', name: 'Contractor Baseline' },
          { id: 'br-legacy-sales', name: 'Legacy Sales Onboarding' },
        ],
      },
    },
    {
      id: 'br2',
      type: 'delay',
      name: 'Delay',
      config: { days: 1, hours: 0, minutes: 0 },
    },
    {
      id: 'br3',
      type: 'notification',
      name: 'Notification',
      config: {
        ...defaultNotificationConfig(),
        email: {
          enabled: true,
          template: {
            name: 'Birthright welcome',
            subject: 'Your access is ready',
            body: '<p>Hi {{requester.name}},</p><p>The All Employees birthright has been assigned. Your welcome note follows the one-day wait.</p>',
          },
        },
      },
    },
  ],
};

const WORKFLOW_SEED: AutomationWorkflow[] = [JOINER_ONBOARDING, BIRTHRIGHT_JOINER];

function seedStore(): Store {
  const workflows: Record<string, AutomationWorkflow> = {};
  for (const wf of WORKFLOW_SEED) workflows[wf.id] = structuredClone(wf);
  return { version: SEED_VERSION, workflows };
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
    if (!parsed || typeof parsed !== 'object' || !parsed.workflows) {
      const seeded = seedStore();
      window.localStorage.setItem(STORE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    if (parsed.version !== SEED_VERSION) {
      for (const wf of WORKFLOW_SEED) {
        if (!parsed.workflows[wf.id]) parsed.workflows[wf.id] = structuredClone(wf);
      }
      migrateFinanceBaseline(parsed);
      migrateBirthrightJoiner(parsed);
      migrateBlockNames(parsed);
      parsed.version = SEED_VERSION;
      window.localStorage.setItem(STORE_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    return seedStore();
  }
}

/**
 * v3 → v4: the birthright joiner's Assign Resources evaluates two policies (All Employees and
 * People Operations Baseline), to match its seeded run. v4 → v5: it waits for the Okta user first. v5 → v6 → v7: individual Zoom access was added, then removed — access comes only through policies. Replaced only while the stored copy is
 * still the untouched seed — an administrator's edit moves `updatedAt` and keeps their version.
 */
function migrateBirthrightJoiner(store: Store) {
  const stored = store.workflows[BIRTHRIGHT_JOINER.id];
  if (stored && stored.updatedAt === BIRTHRIGHT_JOINER.updatedAt) {
    store.workflows[BIRTHRIGHT_JOINER.id] = structuredClone(BIRTHRIGHT_JOINER);
  }
}

/**
 * v7 → v8: the "Assign Entities" block is "Assign Resources". A block still carrying the old
 * default name takes the new one; a name an administrator chose is left alone.
 */
function migrateBlockNames(store: Store) {
  const walk = (nodes: WorkflowNode[]) => {
    for (const n of nodes) {
      if (n.name === 'Assign Entities') n.name = 'Assign Resources';
      n.branches?.forEach((b) => walk(b.seq));
    }
  };
  Object.values(store.workflows).forEach((wf) => walk(wf.root));
}

/**
 * v1 → v2: the joiner's ELSE block went from two seeded items to the ten-entitlement
 * finance baseline. Rewritten only while it still holds the exact v1 seed — an
 * administrator who has edited the block keeps their edit.
 */
function migrateFinanceBaseline(store: Store) {
  const wf = store.workflows[JOINER_ONBOARDING.id];
  const n4 = wf?.root
    .flatMap((n) => n.branches?.flatMap((b) => b.seq) ?? [])
    .find((n) => n.id === 'n4');
  const cfg = n4?.config as
    | { entitlements?: { id: string }[]; technicalRoles?: unknown[]; businessRoles?: { id: string }[] }
    | undefined;
  const untouched =
    cfg?.entitlements?.length === 1 &&
    cfg.entitlements[0].id === 'ent-ns-read' &&
    (cfg.technicalRoles?.length ?? 0) === 0 &&
    cfg.businessRoles?.length === 1 &&
    cfg.businessRoles[0].id === 'br-fin-analyst';
  if (n4 && untouched) {
    n4.config = { ...cfg, entitlements: structuredClone(FINANCE_BASELINE), businessRoles: [] };
  }
}

function writeStore(store: Store): void {
  if (!hasWindow()) return;
  store.version = store.version ?? SEED_VERSION;
  window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
}
function nowIso() {
  return new Date().toISOString();
}
function makeId() {
  return `wf-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/** Fresh ids through a cloned tree, branches included. See `createWorkflow`. */
function remintIds(nodes: WorkflowNode[]): WorkflowNode[] {
  return nodes.map((n) => ({
    ...n,
    id: `wf-${Math.random().toString(36).slice(2, 9)}`,
    branches: n.branches?.map((b) => ({
      ...b,
      id: `br-${Math.random().toString(36).slice(2, 9)}`,
      seq: remintIds(b.seq),
    })),
  }));
}

export function listWorkflows(): WorkflowRow[] {
  const { workflows } = readStore();
  return Object.values(workflows)
    .map(({ id, name, status, createdAt, updatedAt, event }) => ({
      id,
      name,
      eventType: event?.type ?? null,
      status,
      createdAt,
      updatedAt,
    }))
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

export function getWorkflow(id: string): AutomationWorkflow | null {
  const wf = readStore().workflows[id];
  if (!wf) return null;
  return { ...wf, root: migrateSeq(wf.root) };
}

export function createWorkflow(input: {
  name?: string;
  description?: string;
  /** Optional — builders place the lifecycle event from the Events palette. */
  eventType?: WorkflowEventType;
  /**
   * A starting tree, from a template. Node ids are re-minted on the way in —
   * a template is read from module scope and shared by every preview, so storing
   * its ids would make two workflows created from one template share node
   * identity, and editing either would corrupt the other.
   */
  root?: WorkflowNode[];
}): AutomationWorkflow {
  const store = readStore();
  const ts = nowIso();
  const wf: AutomationWorkflow = {
    id: makeId(),
    name: input.name?.trim() || 'New Workflow',
    description: input.description?.trim() || '',
    status: 'draft',
    event: input.eventType ? eventFromType(input.eventType) : null,
    root: input.root ? remintIds(structuredClone(input.root)) : [],
    createdAt: ts,
    updatedAt: ts,
  };
  store.workflows[wf.id] = wf;
  writeStore(store);
  return wf;
}

export function updateWorkflow(wf: AutomationWorkflow): AutomationWorkflow {
  const store = readStore();
  const next = { ...wf, updatedAt: nowIso() };
  store.workflows[wf.id] = next;
  writeStore(store);
  return next;
}

export function deleteWorkflow(id: string): void {
  const store = readStore();
  delete store.workflows[id];
  writeStore(store);
}
