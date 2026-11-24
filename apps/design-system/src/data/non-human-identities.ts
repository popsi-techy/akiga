/**
 * Non-human identities — the accounts, keys, workloads, pipelines and AI agents that hold access
 * without a person behind each action. Governed like people where it counts (owners, access,
 * SoD, activity), with what a person has a manager for — accountability — carried by an owner.
 *
 * The model leaves room for the other kinds (service accounts, API keys, workload and CI/CD
 * identities); AI agents are the first one built.
 *
 * Seeded deterministically: the same ids, names and numbers on every load. Mutations (status,
 * revoked access) live in memory for the session, through the functions below — the screens never
 * touch the arrays directly.
 */
import { listGovernanceTeams } from './directory';
import { userIdentities } from './seed';

/**
 * PARKED: Non-Human Identities is hidden from the UI (sidebar, identity charts, findings)
 * but not deleted. The pages, data and routes stay; flip to true to bring it back.
 */
export const NHI_ENABLED = false;

export type NhiType = 'ai-agent';
export type NhiStatus = 'active' | 'inactive';

export interface NhiDetail {
  label: string;
  value: string;
  /** Render as a neutral chip — a name or version, not prose. */
  chip?: boolean;
}

export interface NonHumanIdentity {
  id: string;
  type: NhiType;
  name: string;
  /** The identifier in its source system. */
  externalId: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  status: NhiStatus;
  riskScore: number;
  /** Type-specific facts: model and framework for an agent, platform for a workload. */
  details: NhiDetail[];
}

export interface NhiOwner {
  id: string;
  name: string;
  kind: 'governance-team' | 'user-identity';
  assignedAt: string;
}

export interface NhiAccess {
  id: string;
  application: string;
  /** Entitlement names, with a stable id each (shown in the knowledge graph). */
  entitlements: { id: string; name: string; code: string }[];
  grantedAt: string;
}

export interface NhiSodViolation {
  id: string;
  title: string;
  description: string;
  severity: 'critical' | 'high' | 'medium';
  /** The two entitlements that together break the rule. */
  pair: [string, string];
  ruleset: string;
}

export interface NhiUser {
  identityId: string;
  name: string;
  email: string;
  role: string;
  accessLevel: string;
  usage: 'high' | 'medium' | 'low';
  lastActiveAt: string;
}

export interface NhiAttentionItem {
  id: string;
  severity: 'danger' | 'warning';
  title: string;
  description: string;
  tags: { label: string; intent: 'danger' | 'warning' | 'info' | 'caution' }[];
  at: string;
}

export interface NhiRule {
  id: string;
  name: string;
  description: string;
  action: 'Block' | 'Require Approval' | 'Alert';
  enabled: boolean;
}

export interface NhiTimelineEvent {
  id: string;
  kind: 'granted' | 'updated' | 'revoked';
  label: string;
  target: string;
  source: 'Autonomous' | 'Manual';
  at: string;
}

// ---- deterministic helpers -----------------------------------------------------------------

function hash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
  return h;
}
const pick = <T,>(list: T[], seed: string, salt = ''): T => list[hash(seed + salt) % list.length];
const between = (seed: string, lo: number, hi: number, salt = '') => lo + (hash(seed + salt) % (hi - lo + 1));

/** An ISO instant `days` before 2026-08-20 09:00 UTC, at a seeded hour and minute. */
function daysAgo(days: number, seed: string): string {
  const base = Date.UTC(2026, 7, 20, 9, 0, 0);
  const minutes = between(seed, 0, 9 * 60, 'min');
  return new Date(base - days * 86_400_000 - minutes * 60_000).toISOString();
}

// ---- seed ------------------------------------------------------------------------------------

/** The six agents the reference names, first; the rest fill the tab to 23. */
const AGENTS: [string, string, string, string][] = [
  ['Finance_Chatbot', 'Banking Help', 'GPT-4.1', 'Semantic Kernel'],
  ['Healthcare_AI_Chatbot', 'Health Help', 'Claude Sonnet', 'LangChain'],
  ['AI_CodeReviewer_Alpha', 'Review Code', 'GPT-5.3 Codex', 'LangChain'],
  ['Flux-Reviewer', 'Deploy Application', 'Gemini 2.5 Pro', 'LangGraph'],
  ['Nova-Sync', 'Test Features', 'GPT-4.1 mini', 'CrewAI'],
  ['Guardian-Gate', 'Write Documentation', 'Claude Haiku', 'LlamaIndex'],
  ['HR_Onboarding_Assistant', 'Answer Onboarding Questions', 'GPT-4.1', 'Semantic Kernel'],
  ['Invoice_Matcher', 'Match Invoices to POs', 'Claude Sonnet', 'LangChain'],
  ['Ticket-Triage-Bot', 'Route Support Tickets', 'GPT-4.1 mini', 'LangGraph'],
  ['Sales_Forecaster', 'Forecast Pipeline', 'Gemini 2.5 Pro', 'CrewAI'],
  ['Contract-Reader', 'Summarize Contracts', 'Claude Sonnet', 'LlamaIndex'],
  ['Access-Reviewer-Assist', 'Suggest Review Decisions', 'GPT-5.3 Codex', 'LangChain'],
  ['Incident_Summarizer', 'Summarize Incidents', 'Claude Haiku', 'LangGraph'],
  ['Data-Quality-Scout', 'Flag Bad Records', 'GPT-4.1 mini', 'CrewAI'],
  ['Release-Notes-Writer', 'Draft Release Notes', 'Claude Sonnet', 'LangChain'],
  ['Expense_Auditor', 'Audit Expense Claims', 'GPT-4.1', 'Semantic Kernel'],
  ['Vendor-Risk-Analyst', 'Score Vendor Risk', 'Gemini 2.5 Pro', 'LlamaIndex'],
  ['Meeting_Notes_Bot', 'Take Meeting Notes', 'GPT-4.1 mini', 'LangGraph'],
  ['Query-Copilot', 'Write SQL Queries', 'GPT-5.3 Codex', 'LangChain'],
  ['Phishing-Hunter', 'Triage Phishing Reports', 'Claude Sonnet', 'CrewAI'],
  ['Payroll_Checker', 'Check Payroll Runs', 'GPT-4.1', 'Semantic Kernel'],
  ['Docs-Search-Agent', 'Answer from Internal Docs', 'Claude Haiku', 'LlamaIndex'],
  ['Cloud-Cost-Optimizer', 'Right-size Cloud Spend', 'Gemini 2.5 Pro', 'LangGraph'],
];

function make(type: NhiType, index: number, name: string, description: string, details: NhiDetail[]): NonHumanIdentity {
  const id = `nhi-${type}-${index + 1}`;
  const created = between(id, 120, 520, 'created');
  return {
    id,
    type,
    name,
    externalId: String(1_000_000 + (hash(id) % 8_999_999)),
    description,
    createdAt: daysAgo(created, id + 'c'),
    updatedAt: daysAgo(between(id, 1, Math.min(created - 1, 110), 'updated'), id + 'u'),
    // About one in eight disabled, so the status column is not uniform.
    status: hash(id + 'status') % 8 === 0 ? 'inactive' : 'active',
    riskScore: between(id, 12, 92, 'risk'),
    details,
  };
}

const SEED: NonHumanIdentity[] = [
  ...AGENTS.map(([name, description, model, framework], i) =>
    make('ai-agent', i, name, description, [
      { label: 'Model', value: model, chip: true },
      { label: 'Framework', value: framework, chip: true },
      { label: 'Version', value: `${between(name, 1, 3)}.${between(name, 0, 9, 'v')}.${between(name, 0, 9, 'p')}`, chip: true },
    ]),
  ),
];

// The reference's own agent, exactly as it reads there.
const alpha = SEED.find((n) => n.name === 'AI_CodeReviewer_Alpha')!;
alpha.externalId = '9821746';
alpha.riskScore = 76;
alpha.status = 'active';
alpha.details = [
  { label: 'Model', value: 'GPT-5.3 Codex', chip: true },
  { label: 'Framework', value: 'LangChain', chip: true },
  { label: 'Version', value: '2.4.2', chip: true },
];

let store: NonHumanIdentity[] = SEED.map((n) => ({ ...n, details: n.details.map((d) => ({ ...d })) }));

// ---- repository ------------------------------------------------------------------------------

export function listAiAgents(): NonHumanIdentity[] {
  return store.filter((n) => n.type === 'ai-agent');
}

export function getNonHumanIdentity(id: string): NonHumanIdentity | null {
  return store.find((n) => n.id === id) ?? null;
}

export function setNonHumanIdentityStatus(id: string, status: NhiStatus): NonHumanIdentity | null {
  store = store.map((n) => (n.id === id ? { ...n, status, updatedAt: new Date().toISOString() } : n));
  return getNonHumanIdentity(id);
}

// ---- relations ---------------------------------------------------------------------------------

/** Applications and the entitlements each grants, by what the identity does. */
const ACCESS_POOL: { application: string; entitlements: [string, string][] }[] = [
  { application: 'Jira', entitlements: [['READ:JIRA-WORK', 'ET-466'], ['WRITE:JIRA-WORK', 'ET-001'], ['ISSUE_EDIT', 'ET-435']] },
  { application: 'Bitbucket', entitlements: [['MERGE_PR', 'ET-934'], ['REPO_PUSH', 'ET-953']] },
  { application: 'AWS', entitlements: [['PROD_DEPLOY', 'ET-342'], ['GET_OBJECT', 'ET-345'], ['GET_FINDINGS', 'ET-451']] },
  { application: 'Slack', entitlements: [['POST:DEV-ALERTS', 'ET-534']] },
  { application: 'Jenkins', entitlements: [['TRIGGER:BUILD-JOBS', 'ET-345']] },
  { application: 'Salesforce', entitlements: [['READ:OPPORTUNITY', 'ET-612'], ['API_ENABLED', 'ET-618']] },
  { application: 'Snowflake', entitlements: [['ANALYST_READ', 'ET-702'], ['WAREHOUSE_USAGE', 'ET-705']] },
  { application: 'ServiceNow', entitlements: [['INCIDENT_WRITE', 'ET-811']] },
  { application: 'GitHub', entitlements: [['CONTENTS:WRITE', 'ET-904'], ['ACTIONS:WRITE', 'ET-907']] },
  { application: 'Workday', entitlements: [['HR_DATA_READ', 'ET-221']] },
];

const accessCache = new Map<string, NhiAccess[]>();

export function nhiAccess(id: string): NhiAccess[] {
  const cached = accessCache.get(id);
  if (cached) return cached;
  const n = getNonHumanIdentity(id);
  if (!n) return [];
  let apps: (typeof ACCESS_POOL)[number][];
  if (n.name === 'AI_CodeReviewer_Alpha') {
    apps = ['Jira', 'Bitbucket', 'AWS', 'Slack', 'Jenkins'].map((a) => ACCESS_POOL.find((p) => p.application === a)!);
  } else {
    const count = between(id, 1, 4, 'apps');
    const start = hash(id + 'pool') % ACCESS_POOL.length;
    apps = Array.from({ length: count }, (_, i) => ACCESS_POOL[(start + i * 3) % ACCESS_POOL.length]);
  }
  const rows = apps.map((p, i) => ({
    id: `${id}-acc-${i}`,
    application: p.application,
    entitlements: p.entitlements
      .slice(0, n.name === 'AI_CodeReviewer_Alpha' ? undefined : between(id, 1, p.entitlements.length, p.application))
      .map(([name, code]) => ({ id: `${id}-${code}-${name}`, name, code })),
    grantedAt: daysAgo(between(id, 10, 300, p.application + 'g'), id + p.application),
  }));
  accessCache.set(id, rows);
  return rows;
}

export function revokeNhiAccess(id: string, accessId: string): NhiAccess[] {
  const next = nhiAccess(id).filter((a) => a.id !== accessId);
  accessCache.set(id, next);
  return next;
}

/** Entitlement pairs that, held together, let one identity act without independent review. */
const SOD_RULES: Omit<NhiSodViolation, 'id'>[] = [
  {
    title: 'Requirement-to-Release Manipulation',
    description: 'Granting this lets the identity change a ticket’s scope and push the code for it, with no independent check.',
    severity: 'high',
    pair: ['ISSUE_EDIT', 'REPO_PUSH'],
    ruleset: 'Software Delivery',
  },
  {
    title: 'Code-to-Cloud Bypass',
    description: 'Granting this creates a critical risk of unreviewed production deployments.',
    severity: 'high',
    pair: ['MERGE_PR', 'PROD_DEPLOY'],
    ruleset: 'Software Delivery',
  },
  {
    title: 'Pipeline Self-Approval',
    description: 'The identity can both change a workflow and trigger it, so a change can run before anyone reviews it.',
    severity: 'medium',
    pair: ['CONTENTS:WRITE', 'ACTIONS:WRITE'],
    ruleset: 'Software Delivery',
  },
];

export function nhiSodViolations(id: string): NhiSodViolation[] {
  const held = new Set(nhiAccess(id).flatMap((a) => a.entitlements.map((e) => e.name)));
  return SOD_RULES.filter((r) => held.has(r.pair[0]) && held.has(r.pair[1])).map((r, i) => ({ ...r, id: `${id}-sod-${i}` }));
}

/** Entitlements involved in any violation, for marking them in the graph and access list. */
export function nhiConflictingEntitlements(id: string): Set<string> {
  return new Set(nhiSodViolations(id).flatMap((v) => v.pair));
}

export function nhiOwners(id: string): NhiOwner[] {
  const n = getNonHumanIdentity(id);
  if (!n) return [];
  const teams = listGovernanceTeams();
  // One in nine has no owner at all — the governance gap the tab exists to surface.
  if (hash(id + 'owner') % 9 === 0 || !teams.length) return [];
  const team = n.name === 'AI_CodeReviewer_Alpha' ? teams[0] : pick(teams, id, 'team');
  const owners: NhiOwner[] = [{ id: team.id, name: team.name, kind: 'governance-team', assignedAt: daysAgo(between(id, 20, 200, 'oa'), id + 'oa') }];
  if (hash(id + 'second') % 3 === 0) {
    const u = pick(userIdentities, id, 'owner-user');
    owners.push({ id: u.id, name: u.name, kind: 'user-identity', assignedAt: daysAgo(between(id, 5, 120, 'ob'), id + 'ob') });
  }
  return owners;
}

const ACCESS_LEVELS = ['End User', 'Developer', 'Administrator'];

/** People who use an AI agent. */
export function nhiUsers(id: string): NhiUser[] {
  const n = getNonHumanIdentity(id);
  if (!n || n.type !== 'ai-agent') return [];
  const count = between(id, 2, 6, 'users');
  const start = hash(id + 'u0') % userIdentities.length;
  return Array.from({ length: count }, (_, i) => {
    const u = userIdentities[(start + i * 4) % userIdentities.length];
    return {
      identityId: u.id,
      name: u.name,
      email: u.email,
      role: u.jobTitle || 'Not Set',
      accessLevel: pick(ACCESS_LEVELS, id + u.id),
      usage: pick(['high', 'medium', 'low'] as const, id + u.id, 'usage'),
      lastActiveAt: daysAgo(between(id + u.id, 0, 30), id + u.id),
    };
  });
}

export function nhiRules(id: string): NhiRule[] {
  const n = getNonHumanIdentity(id);
  if (!n) return [];
  const rules: NhiRule[] = [
    { id: 'r1', name: 'Business Hours Only', description: 'Actions outside 08:00–20:00 local time need approval.', action: 'Require Approval', enabled: true },
    { id: 'r2', name: 'No Production Changes Without Review', description: 'Any change to a production system is blocked unless a linked change request is approved.', action: 'Block', enabled: true },
    { id: 'r3', name: 'Alert on First-Time Access', description: 'Notify owners the first time the identity touches a resource.', action: 'Alert', enabled: true },
    { id: 'r4', name: 'Rate Limit', description: 'Alert when calls exceed three times the 30-day hourly average.', action: 'Alert', enabled: hash(id + 'r4') % 2 === 0 },
  ];
  return rules.map((r) => ({ ...r, id: `${id}-${r.id}` }));
}

export interface NhiActivitySummary {
  highRiskActions: number;
  failedActions: number;
  anomalies: number;
  newAccessPatterns: number;
  attention: NhiAttentionItem[];
  /** How many attention items exist in all; the list shows the latest three. */
  attentionTotal: number;
}

export function nhiActivity(id: string): NhiActivitySummary {
  const n = getNonHumanIdentity(id);
  const name = n?.name ?? 'The identity';
  const access = nhiAccess(id);
  const app = access[0]?.application ?? 'an application';
  return {
    highRiskActions: between(id, 0, 30, 'hr'),
    failedActions: between(id, 0, 6, 'fa'),
    anomalies: between(id, 0, 5, 'an'),
    newAccessPatterns: between(id, 0, 5, 'np'),
    attentionTotal: between(id, 3, 9, 'at'),
    attention: [
      {
        id: `${id}-a1`,
        severity: 'danger',
        title: 'Privileged action at an unusual time (04:00)',
        description: `${name} acted in ${app} outside its usual window (10:00–18:00). This has not been seen before.`,
        tags: [
          { label: 'Privileged Action', intent: 'danger' },
          { label: 'Unusual Time', intent: 'warning' },
        ],
        at: daysAgo(0, id + 'at1'),
      },
      {
        id: `${id}-a2`,
        severity: 'danger',
        title: 'First-time access to a sensitive resource',
        description: `${name} accessed a resource in ${access[1]?.application ?? app} for the first time. It holds critical configuration.`,
        tags: [{ label: 'New Access', intent: 'info' }],
        at: daysAgo(0, id + 'at2'),
      },
      {
        id: `${id}-a3`,
        severity: 'warning',
        title: 'Failed action on a critical workflow',
        description: 'A write failed on a workflow marked critical. Repeated failures may need investigating.',
        tags: [{ label: 'Failed', intent: 'danger' }],
        at: daysAgo(1, id + 'at3'),
      },
    ],
  };
}

export interface NhiMetric {
  key: string;
  label: string;
  value: string;
  hint: string;
}

/** An agent's headline numbers for the Details tab: its run quality and its reach. */
export function nhiMetrics(id: string): NhiMetric[] {
  return [
    { key: 'pending', label: 'Manual Pending Tasks', value: String(between(id, 0, 30, 'pt')), hint: 'All time' },
    { key: 'success', label: 'Success Rate', value: `${(90 + (hash(id + 'sr') % 99) / 10).toFixed(1)}%`, hint: 'Last 30 days' },
    { key: 'latency', label: 'Avg. Response Time', value: `${between(id, 180, 900, 'lat')} ms`, hint: 'Last 30 days' },
    { key: 'apps', label: 'Linked Applications', value: String(nhiAccess(id).length), hint: 'Connected apps' },
  ];
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** API calls per day over the last week; weekends quieter, as real traffic is. */
export function nhiWeeklyActivity(id: string): { label: string; value: number }[] {
  const scale = between(id, 40, 5200, 'scale');
  return DAYS.map((d, i) => ({ label: d, value: Math.round(scale * (i >= 5 ? 0.35 : 0.7) + (hash(id + d) % Math.max(1, Math.round(scale * 0.4)))) }));
}

/** Access changes over time, newest first, for the knowledge graph's timeline. */
export function nhiTimeline(id: string): NhiTimelineEvent[] {
  return nhiAccess(id)
    .flatMap((a) =>
      a.entitlements.map((e, i): NhiTimelineEvent => ({
        id: `${e.id}-t`,
        kind: i % 3 === 1 ? 'updated' : 'granted',
        label: i % 3 === 1 ? 'Entitlement Updated' : 'Access Granted',
        target: `${a.application} · ${e.name}`,
        source: hash(e.id) % 2 === 0 ? 'Autonomous' : 'Manual',
        at: daysAgo(between(e.id, 1, 120), e.id),
      })),
    )
    .sort((x, y) => (x.at < y.at ? 1 : -1));
}
