/**
 * User identity correlation — rules that match discovered application accounts
 * to identities.
 *
 * Rules are a library: a rule lives here, and applications *use* it by reference.
 * One application uses at most one rule; one rule can serve many applications, so
 * editing it changes matching for every application on it.
 *
 * Hybrid persistence: the seed primes an empty store on first visit, then
 * localStorage is the source of truth. Screens call these functions; they never
 * touch storage themselves.
 */

const STORE_KEY = 'iga.identityCorrelation.v1';
const SEED_VERSION = 4;

/** Names for the seeded rules — also what a v1 store is backfilled with. */
const SEED_NAMES: Record<string, string> = {
  'corr-okta': 'Okta email and name match',
  'corr-github': 'GitHub username match',
  'corr-salesforce': 'Salesforce email and employee ID',
  'corr-aws': 'AWS employee ID first',
  'corr-workday': 'Workday employee ID',
  'corr-google': 'Google Workspace email and name match',
};

export type CorrelationMatchingMode = 'multi' | 'chained';

export type CorrelationStrategyKind =
  | 'email'
  | 'email-local-part'
  | 'employee-id'
  | 'display-name';

export const CORRELATION_STRATEGY_OPTIONS: {
  value: CorrelationStrategyKind;
  label: string;
  description: string;
}[] = [
  {
    value: 'email',
    label: 'Email',
    description: 'Match account email to identity email.',
  },
  {
    value: 'email-local-part',
    label: 'Email local part',
    description: 'Match the part before @ when domains differ.',
  },
  {
    value: 'employee-id',
    label: 'Employee ID',
    description: 'Match the HR employee number on both records.',
  },
  {
    value: 'display-name',
    label: 'Display name',
    description: 'Match full name — a weaker fallback.',
  },
];

export const CORRELATION_MODE_OPTIONS: {
  value: CorrelationMatchingMode;
  label: string;
  description: string;
}[] = [
  {
    value: 'multi',
    label: 'Multi',
    description: 'Runs every enabled matcher and keeps matches at or above the confidence threshold.',
  },
  {
    value: 'chained',
    label: 'Chained',
    description: 'Tries matchers in priority order and stops at the first match at or above the threshold.',
  },
];

export function correlationStrategyLabel(kind: CorrelationStrategyKind): string {
  return CORRELATION_STRATEGY_OPTIONS.find((o) => o.value === kind)?.label ?? kind;
}

export function correlationModeLabel(mode: CorrelationMatchingMode): string {
  return CORRELATION_MODE_OPTIONS.find((o) => o.value === mode)?.label ?? mode;
}

export interface CorrelationStrategy {
  id: string;
  kind: CorrelationStrategyKind;
  /** Lower runs first when matching is chained. */
  priority: number;
  enabled: boolean;
}

export interface CorrelationConfig {
  id: string;
  /** What people call the rule — how it is picked, listed and copied. */
  name: string;
  /** The applications using this rule. Empty is allowed — a rule waiting to be used. */
  applicationIds: string[];
  matchingMode: CorrelationMatchingMode;
  /** 1–100. Matches below this score are ignored. */
  confidenceThreshold: number;
  strategies: CorrelationStrategy[];
  autoLink: boolean;
  manualOverride: boolean;
  /** Create an identity when no matcher succeeds. */
  autoCreate: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CorrelationConfigDraft = Omit<CorrelationConfig, 'id' | 'createdAt' | 'updatedAt'>;

interface Store {
  version: number;
  configs: Record<string, CorrelationConfig>;
}

const hasWindow = () => typeof window !== 'undefined';

function nowIso() {
  return new Date().toISOString();
}

function newId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function seedStore(): Store {
  const stamp = '2026-08-18T10:00:00.000Z';
  const list: CorrelationConfig[] = [
    {
      id: 'corr-okta',
      name: SEED_NAMES['corr-okta'],
      applicationIds: ['app-okta'],
      matchingMode: 'multi',
      confidenceThreshold: 80,
      strategies: [
        { id: 's-okta-email', kind: 'email', priority: 1, enabled: true },
        { id: 's-okta-name', kind: 'display-name', priority: 2, enabled: true },
      ],
      autoLink: true,
      manualOverride: true,
      autoCreate: false,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'corr-github',
      name: SEED_NAMES['corr-github'],
      applicationIds: ['app-github'],
      matchingMode: 'chained',
      confidenceThreshold: 70,
      strategies: [
        { id: 's-gh-local', kind: 'email-local-part', priority: 1, enabled: true },
        { id: 's-gh-name', kind: 'display-name', priority: 2, enabled: true },
      ],
      autoLink: true,
      manualOverride: true,
      autoCreate: false,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'corr-salesforce',
      name: SEED_NAMES['corr-salesforce'],
      applicationIds: ['app-salesforce'],
      matchingMode: 'multi',
      confidenceThreshold: 85,
      strategies: [
        { id: 's-sf-email', kind: 'email', priority: 1, enabled: true },
        { id: 's-sf-eid', kind: 'employee-id', priority: 2, enabled: true },
      ],
      autoLink: true,
      manualOverride: false,
      autoCreate: false,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'corr-aws',
      name: SEED_NAMES['corr-aws'],
      applicationIds: ['app-aws'],
      matchingMode: 'chained',
      confidenceThreshold: 75,
      strategies: [
        { id: 's-aws-eid', kind: 'employee-id', priority: 1, enabled: true },
        { id: 's-aws-email', kind: 'email', priority: 2, enabled: true },
      ],
      autoLink: false,
      manualOverride: true,
      autoCreate: false,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'corr-workday',
      name: SEED_NAMES['corr-workday'],
      applicationIds: ['app-workday'],
      matchingMode: 'multi',
      confidenceThreshold: 90,
      strategies: [{ id: 's-wd-eid', kind: 'employee-id', priority: 1, enabled: true }],
      autoLink: true,
      manualOverride: true,
      autoCreate: true,
      createdAt: stamp,
      updatedAt: stamp,
    },
    {
      id: 'corr-google',
      name: SEED_NAMES['corr-google'],
      applicationIds: ['app-google-workspace'],
      // Workspace accounts are the person's work email, so email decides; display name is
      // the fallback for aliases and renamed accounts.
      matchingMode: 'chained',
      confidenceThreshold: 85,
      strategies: [
        { id: 's-gw-email', kind: 'email', priority: 1, enabled: true },
        { id: 's-gw-name', kind: 'display-name', priority: 2, enabled: true },
      ],
      autoLink: true,
      manualOverride: true,
      autoCreate: false,
      createdAt: stamp,
      updatedAt: stamp,
    },
  ];
  const configs: Record<string, CorrelationConfig> = {};
  for (const c of list) configs[c.id] = c;
  return { version: SEED_VERSION, configs };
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
    if (!parsed?.configs) {
      const s = seedStore();
      window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
      return s;
    }
    if (parsed.version !== SEED_VERSION) {
      // Forward-migrate rather than reseed, so rules an administrator created survive.
      // v1 → v2 added `name`; v2 → v3 turned one `applicationId` into `applicationIds`;
      // v3 → v4 seeds Google Workspace's rule, unless a rule already covers it.
      for (const c of Object.values(parsed.configs)) {
        if (!c.name) c.name = SEED_NAMES[c.id] ?? nextRuleName(Object.values(parsed.configs));
        const legacy = c as CorrelationConfig & { applicationId?: string };
        if (!Array.isArray(c.applicationIds)) c.applicationIds = legacy.applicationId ? [legacy.applicationId] : [];
        delete legacy.applicationId;
      }
      if ((parsed.version ?? 0) < 4) {
        const google = seedStore().configs['corr-google'];
        const covered = Object.values(parsed.configs).some((c) => c.applicationIds.includes('app-google-workspace'));
        if (google && !covered && !parsed.configs[google.id]) parsed.configs[google.id] = google;
      }
      parsed.version = SEED_VERSION;
      window.localStorage.setItem(STORE_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    return seedStore();
  }
}

function writeStore(s: Store): void {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
}

/** Newest activity first. */
export function listCorrelationConfigs(): CorrelationConfig[] {
  return Object.values(readStore().configs).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

const NUMBERED = /^Correlation rule (\d+)$/;

/** One past the highest "Correlation rule N" — never reuses a number a rule once had. */
function nextRuleName(configs: CorrelationConfig[]): string {
  const top = configs.reduce((n, c) => Math.max(n, Number(NUMBERED.exec(c.name ?? '')?.[1] ?? 0)), 0);
  return `Correlation rule ${top + 1}`;
}

/** The name a new rule starts with — "Correlation rule 1", "Correlation rule 2", … */
export function nextCorrelationRuleName(): string {
  return nextRuleName(listCorrelationConfigs());
}

export function getCorrelationConfig(id: string): CorrelationConfig | null {
  return readStore().configs[id] ?? null;
}

export function applicationHasCorrelation(applicationId: string, exceptId?: string): boolean {
  return listCorrelationConfigs().some((c) => c.applicationIds.includes(applicationId) && c.id !== exceptId);
}

/** The rule an application uses, if any. */
export function correlationRuleFor(applicationId: string): CorrelationConfig | null {
  return listCorrelationConfigs().find((c) => c.applicationIds.includes(applicationId)) ?? null;
}

/**
 * Point an application at a rule. An application uses one rule, so it leaves any
 * rule it was on; the rule itself is not copied or changed.
 */
export function assignCorrelationRule(ruleId: string, applicationId: string): CorrelationConfig | null {
  const s = readStore();
  const target = s.configs[ruleId];
  if (!target) return null;
  for (const c of Object.values(s.configs)) {
    if (c.id !== ruleId && c.applicationIds.includes(applicationId)) {
      c.applicationIds = c.applicationIds.filter((id) => id !== applicationId);
    }
  }
  if (!target.applicationIds.includes(applicationId)) target.applicationIds = [...target.applicationIds, applicationId];
  writeStore(s);
  return target;
}

export function emptyCorrelationDraft(): CorrelationConfigDraft {
  return {
    name: '',
    applicationIds: [],
    matchingMode: 'multi',
    confidenceThreshold: 80,
    strategies: [{ id: newId('s'), kind: 'email', priority: 1, enabled: true }],
    autoLink: true,
    manualOverride: true,
    autoCreate: false,
  };
}

export function addCorrelationStrategy(strategies: CorrelationStrategy[]): CorrelationStrategy[] {
  const used = new Set(strategies.map((s) => s.kind));
  const nextKind = CORRELATION_STRATEGY_OPTIONS.find((o) => !used.has(o.value))?.value;
  if (!nextKind) return strategies;
  const priority = strategies.reduce((m, s) => Math.max(m, s.priority), 0) + 1;
  return [...strategies, { id: newId('s'), kind: nextKind, priority, enabled: true }];
}

export function createCorrelationConfig(draft: CorrelationConfigDraft): CorrelationConfig {
  const s = readStore();
  const id = newId('corr');
  const stamp = nowIso();
  const config: CorrelationConfig = { ...draft, id, createdAt: stamp, updatedAt: stamp };
  s.configs[id] = config;
  writeStore(s);
  return config;
}

export function updateCorrelationConfig(id: string, draft: CorrelationConfigDraft): CorrelationConfig | null {
  const s = readStore();
  const existing = s.configs[id];
  if (!existing) return null;
  const config: CorrelationConfig = { ...existing, ...draft, id, updatedAt: nowIso() };
  s.configs[id] = config;
  writeStore(s);
  return config;
}

export function deleteCorrelationConfig(id: string): void {
  const s = readStore();
  delete s.configs[id];
  writeStore(s);
}
