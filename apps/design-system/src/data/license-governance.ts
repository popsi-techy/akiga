/**
 * License governance: the licenses an application has bought, who holds them, and which ones nobody
 * uses (PDR-0009).
 *
 * An inactivity policy belongs to one application and says how many days without a sign-in make a
 * license unused. Detection checks every assignment against the active policies; what matches becomes
 * a reclaim candidate. An administrator reclaims it, which removes the license from the user, or
 * dismisses it, which leaves it with the user.
 *
 * Prototype: the purchases are seeded and the holders come from the Directory. Microsoft Entra ID,
 * Salesforce and GitHub use their app accounts. Google Workspace and Adobe have no seeded accounts,
 * so their holders are user identities. Decisions, policies and run times are kept in localStorage.
 */
import { listApplications } from '@/data/directory';
import { appAccounts, userIdentities, type SeedUserIdentity } from '@/data/seed';
import { daysSinceSignIn } from '@/data/sign-in-activity';
import { seedOf } from '@/lib/seed';

const DAY = 86_400_000;
/** The moment the seeded sign-in history is read at, so a reload shows the same dates. */
const SEED_NOW = Date.UTC(2026, 11, 16, 9, 0);
const CURRENT_ADMIN = 'Aman Kumar';

export const MIN_INACTIVE_DAYS = 1;
export const MAX_INACTIVE_DAYS = 365;

export type LicenseStatus = 'active' | 'suspended';

export interface LicenseProduct {
  id: string;
  name: string;
  description: string;
  /** Units bought. */
  total: number;
  status: LicenseStatus;
}

interface ProductSeed extends LicenseProduct {
  /** Main plans: each holder has one of them. Add-ons come on top. */
  plan?: boolean;
  /** How many holders out of 100 have it. Among plans, the shares add up to 100. */
  share: number;
}

export interface LicenseAssignment {
  id: string;
  applicationId: string;
  applicationName: string;
  licenseId: string;
  licenseName: string;
  /** The user identity's name, or the account's when it is linked to none. */
  holder: string;
  email: string;
  accountId: string;
  accountName: string;
  /** Null on an orphan account. */
  identityName: string | null;
  /** The user identity is inactive or suspended. */
  identityGone: boolean;
  /** Null when the user never signed in. */
  lastSignInAt: string | null;
  inactiveDays: number;
}

export interface InactivityPolicy {
  id: string;
  name: string;
  description: string;
  inactiveDays: number;
  /** Empty means every license. */
  licenseIds: string[];
  active: boolean;
  updatedAt: string;
}

export type CandidateStatus = 'pending' | 'reclaimed' | 'dismissed';

interface Decision {
  status: 'reclaimed' | 'dismissed';
  at: string;
  by: string;
  justification: string;
  /** Dismissed only: when detection may flag it again. Null leaves it out until it is restored. */
  until?: string | null;
}

interface Finding {
  policyName: string;
  inactiveDays: number;
  decision?: Decision;
}

export interface ReclaimCandidate extends LicenseAssignment {
  status: CandidateStatus;
  /** The policy that flagged it, as it stood then. */
  policyName: string;
  policyDays: number;
  decision?: Decision;
}

interface AppState {
  lastSyncedAt: string;
  lastDetectedAt: string | null;
  policies: InactivityPolicy[];
  /** By assignment id. */
  findings: Record<string, Finding>;
}

const PRODUCTS: Record<string, ProductSeed[]> = {
  // The four licenses its Reconciliation tab fetches.
  'app-entra': [
    { id: 'lic-entra-e3', name: 'Microsoft 365 E3', description: 'Office apps, Exchange, SharePoint and Teams.', total: 25, status: 'active', plan: true, share: 70 },
    { id: 'lic-entra-e5', name: 'Microsoft 365 E5', description: 'E3 plus advanced security and analytics.', total: 10, status: 'active', plan: true, share: 30 },
    { id: 'lic-entra-p2', name: 'Entra ID P2', description: 'Identity protection and Privileged Identity Management.', total: 15, status: 'active', share: 35 },
    { id: 'lic-entra-pbi', name: 'Power BI Pro', description: 'Self-service analytics and sharing.', total: 10, status: 'active', share: 30 },
  ],
  'app-google-workspace': [
    { id: 'lic-gw-plus', name: 'Business Plus', description: 'Gmail, Drive, Meet and advanced security.', total: 20, status: 'active', plan: true, share: 75 },
    { id: 'lic-gw-standard', name: 'Business Standard', description: 'Gmail, Drive and Meet with recording.', total: 10, status: 'active', plan: true, share: 25 },
    { id: 'lic-gw-vault', name: 'Google Vault', description: 'Retention, holds and search for mail and files.', total: 10, status: 'active', share: 30 },
    { id: 'lic-gw-voice', name: 'Google Voice Starter', description: 'Business phone numbers. Not renewed for this term.', total: 5, status: 'suspended', share: 0 },
  ],
  'app-adobe': [
    { id: 'lic-adobe-cc', name: 'Creative Cloud All Apps', description: 'Photoshop, Illustrator, Premiere Pro and more.', total: 12, status: 'active', plan: true, share: 45 },
    { id: 'lic-adobe-acrobat', name: 'Acrobat Pro', description: 'Create, edit and sign PDF files.', total: 15, status: 'active', plan: true, share: 55 },
    { id: 'lic-adobe-stock', name: 'Adobe Stock', description: 'Licensed photos and video. Payment is overdue.', total: 5, status: 'suspended', share: 0 },
  ],
  'app-salesforce': [
    { id: 'lic-sf-sales', name: 'Sales Cloud Enterprise', description: 'Leads, opportunities and forecasting.', total: 8, status: 'active', plan: true, share: 60 },
    { id: 'lic-sf-service', name: 'Service Cloud Enterprise', description: 'Cases, knowledge and service console.', total: 5, status: 'active', plan: true, share: 40 },
    { id: 'lic-sf-tableau', name: 'Tableau Viewer', description: 'View and interact with published dashboards.', total: 5, status: 'active', share: 40 },
  ],
  'app-github': [
    { id: 'lic-gh-enterprise', name: 'GitHub Enterprise', description: 'Private repositories, SAML sign-on and audit log.', total: 10, status: 'active', plan: true, share: 100 },
    { id: 'lic-gh-security', name: 'GitHub Advanced Security', description: 'Code and secret scanning.', total: 5, status: 'active', share: 50 },
  ],
};

type PolicySeed = Omit<InactivityPolicy, 'updatedAt' | 'active'>;

/** GitHub has none, so the prototype also shows an application before its first policy. */
const POLICY_SEEDS: Record<string, PolicySeed[]> = {
  'app-entra': [
    { id: 'ip-entra-standard', name: 'Standard Inactivity', description: 'No sign-in for a quarter.', inactiveDays: 90, licenseIds: [] },
    { id: 'ip-entra-premium', name: 'Premium Licenses', description: 'The most expensive licenses are checked sooner.', inactiveDays: 45, licenseIds: ['lic-entra-e5', 'lic-entra-p2'] },
  ],
  'app-google-workspace': [
    { id: 'ip-gw-standard', name: 'Standard Inactivity', description: 'No sign-in for a quarter.', inactiveDays: 90, licenseIds: [] },
  ],
  'app-adobe': [
    { id: 'ip-adobe-creative', name: 'Creative Cloud Usage', description: 'Creative Cloud is in short supply.', inactiveDays: 60, licenseIds: ['lic-adobe-cc'] },
    { id: 'ip-adobe-standard', name: 'Standard Inactivity', description: 'No sign-in for a quarter.', inactiveDays: 90, licenseIds: [] },
  ],
  'app-salesforce': [
    { id: 'ip-sf-standard', name: 'Standard Inactivity', description: 'No sign-in for a quarter.', inactiveDays: 90, licenseIds: [] },
  ],
};

const iso = (daysAgo: number, minutes = 0) => new Date(SEED_NOW - daysAgo * DAY - minutes * 60_000).toISOString();

/* ------------------------------------------------------------------ who holds what */

interface Holder {
  key: string;
  accountId: string;
  accountName: string;
  email: string;
  identity: SeedUserIdentity | null;
}

const identityById = new Map(userIdentities.map((u) => [u.id, u]));

function holdersOf(applicationId: string): Holder[] {
  const accounts = appAccounts.filter((a) => a.applicationId === applicationId);
  if (accounts.length > 0) {
    return accounts.map((a) => ({
      key: a.id,
      accountId: a.id,
      accountName: a.accountName,
      email: a.email,
      identity: a.identityId ? (identityById.get(a.identityId) ?? null) : null,
    }));
  }
  return userIdentities
    .filter((u) => u.kind === 'internal')
    .map((u) => ({ key: `${applicationId}:${u.id}`, accountId: '', accountName: u.email, email: u.email, identity: u }));
}

function seedAssignments(applicationId: string, applicationName: string): LicenseAssignment[] {
  const products = PRODUCTS[applicationId] ?? [];
  const plans = products.filter((p) => p.plan);
  return holdersOf(applicationId).flatMap((h) => {
    const gone = h.identity?.status === 'inactive' || h.identity?.status === 'suspended';
    const days = daysSinceSignIn(h.key, gone || !h.identity);
    // A long-dormant account is sometimes one nobody ever used.
    const never = days > 90 && !gone && seedOf(`${h.key}:never`) % 3 === 0;
    let roll = seedOf(`${h.key}:plan`) % 100;
    const plan = plans.find((p) => (roll -= p.share) < 0) ?? plans[0];
    const held = products.filter((p) => p === plan || (!p.plan && seedOf(`${h.key}:${p.id}`) % 100 < p.share));
    return held.map((p) => ({
      id: `${h.key}:${p.id}`,
      applicationId,
      applicationName,
      licenseId: p.id,
      licenseName: p.name,
      holder: h.identity?.name ?? h.accountName,
      email: h.email,
      accountId: h.accountId,
      accountName: h.accountName,
      identityName: h.identity?.name ?? null,
      identityGone: gone,
      lastSignInAt: never ? null : iso(days, seedOf(h.key) % 600),
      inactiveDays: days,
    }));
  });
}

/* ------------------------------------------------------------------ detection */

/** The active policy that flags an assignment: the strictest one when several do. */
function matchingPolicy(a: LicenseAssignment, policies: InactivityPolicy[]): InactivityPolicy | null {
  const hits = policies.filter(
    (p) => p.active && (p.licenseIds.length === 0 || p.licenseIds.includes(a.licenseId)) && a.inactiveDays >= p.inactiveDays,
  );
  return hits.sort((x, y) => x.inactiveDays - y.inactiveDays)[0] ?? null;
}

const finding = (p: InactivityPolicy, decision?: Decision): Finding => ({ policyName: p.name, inactiveDays: p.inactiveDays, decision });

/** What earlier runs found and decided, so every status has something in it. */
function seedState(applicationId: string): AppState {
  const policies = (POLICY_SEEDS[applicationId] ?? []).map((p, i) => ({ ...p, active: true, updatedAt: iso(40 + i * 11, 95) }));
  const matched = seedAssignments(applicationId, '')
    .flatMap((a) => {
      const policy = matchingPolicy(a, policies);
      return policy ? [{ a, policy }] : [];
    })
    .sort((x, y) => seedOf(x.a.id) - seedOf(y.a.id));
  const findings: Record<string, Finding> = {};
  const gone = matched.filter((m) => m.a.identityGone);
  const staying = matched.filter((m) => !m.a.identityGone);
  const reclaimed = matched.length > 3 ? gone.slice(0, matched.length > 8 ? 2 : 1) : [];
  const dismissed = staying.length > 1 ? staying.slice(0, 1) : [];
  // One holder has passed the limit since the last run: the next detection finds it.
  const unseen = staying.length > 2 ? staying[staying.length - 1] : null;
  matched.forEach((m, i) => {
    if (m === unseen) return;
    const decision: Decision | undefined = reclaimed.includes(m)
      ? { status: 'reclaimed', at: iso(6 + i, 130), by: 'Marcus Lee', justification: 'Left the company. The license is no longer needed.' }
      : dismissed.includes(m)
        ? { status: 'dismissed', at: iso(9 + i, 45), by: 'Marcus Lee', justification: 'The manager confirmed it is needed again next quarter.', until: iso(-60) }
        : undefined;
    findings[m.a.id] = finding(m.policy, decision);
  });
  return { lastSyncedAt: iso(0, 150), lastDetectedAt: policies.length ? iso(2, 60) : null, policies, findings };
}

/* ------------------------------------------------------------------ store */

const STORE_KEY = 'iga.licenseGovernance.v1';
type Store = Record<string, AppState>;

function readStore(): Store {
  if (typeof window === 'undefined') return {};
  try {
    return (JSON.parse(window.localStorage.getItem(STORE_KEY) ?? 'null') as Store | null) ?? {};
  } catch {
    return {};
  }
}

const stateOf = (applicationId: string): AppState => readStore()[applicationId] ?? seedState(applicationId);

function change(applicationId: string, patch: (s: AppState) => Partial<AppState>): void {
  const current = stateOf(applicationId);
  window.localStorage.setItem(STORE_KEY, JSON.stringify({ ...readStore(), [applicationId]: { ...current, ...patch(current) } }));
}

/* ------------------------------------------------------------------ reads */

export interface LicenseUsage extends LicenseProduct {
  assigned: number;
  available: number;
  /** Candidates waiting for a decision. */
  pending: number;
  holders: LicenseAssignment[];
}

export interface LicensedApplication {
  id: string;
  name: string;
  appType: string;
  licenses: LicenseUsage[];
  candidates: ReclaimCandidate[];
  policies: InactivityPolicy[];
  total: number;
  assigned: number;
  pending: number;
  reclaimed: number;
  lastSyncedAt: string;
  lastDetectedAt: string | null;
}

const isReclaimed = (s: AppState, assignmentId: string) => s.findings[assignmentId]?.decision?.status === 'reclaimed';

export function getLicensedApplication(id: string): LicensedApplication | null {
  const app = PRODUCTS[id] ? listApplications().find((a) => a.id === id) : undefined;
  if (!app) return null;
  const state = stateOf(id);
  const assignments = seedAssignments(id, app.name);
  const candidates = assignments
    .flatMap((a): ReclaimCandidate[] => {
      const f = state.findings[a.id];
      return f ? [{ ...a, status: f.decision?.status ?? 'pending', policyName: f.policyName, policyDays: f.inactiveDays, decision: f.decision }] : [];
    })
    .sort((a, b) => (b.decision?.at ?? '').localeCompare(a.decision?.at ?? '') || b.inactiveDays - a.inactiveDays);
  const held = assignments.filter((a) => !isReclaimed(state, a.id));
  const pendingIn = (licenseId?: string) => candidates.filter((c) => c.status === 'pending' && (!licenseId || c.licenseId === licenseId)).length;
  const licenses = PRODUCTS[id].map((p): LicenseUsage => {
    const holders = held.filter((a) => a.licenseId === p.id);
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      total: p.total,
      status: p.status,
      assigned: holders.length,
      available: p.total - holders.length,
      pending: pendingIn(p.id),
      holders,
    };
  });
  return {
    id,
    name: app.name,
    appType: app.appType,
    licenses,
    candidates,
    policies: [...state.policies].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    total: licenses.reduce((n, l) => n + l.total, 0),
    assigned: held.length,
    pending: pendingIn(),
    reclaimed: candidates.filter((c) => c.status === 'reclaimed').length,
    lastSyncedAt: state.lastSyncedAt,
    lastDetectedAt: state.lastDetectedAt,
  };
}

/** Applications with licenses, the ones with the most to reclaim first. */
export function listLicensedApplications(): LicensedApplication[] {
  return Object.keys(PRODUCTS)
    .flatMap((id) => getLicensedApplication(id) ?? [])
    .sort((a, b) => b.pending - a.pending || a.name.localeCompare(b.name));
}

/** How many assigned licenses a policy would flag, for the form before it is saved. */
export function countInactive(applicationId: string, inactiveDays: number, licenseIds: string[]): number {
  const app = getLicensedApplication(applicationId);
  if (!app) return 0;
  return app.licenses
    .filter((l) => licenseIds.length === 0 || licenseIds.includes(l.id))
    .reduce((n, l) => n + l.holders.filter((h) => h.inactiveDays >= inactiveDays).length, 0);
}

/* ------------------------------------------------------------------ actions */

export function syncLicenses(applicationId: string): void {
  change(applicationId, () => ({ lastSyncedAt: new Date().toISOString() }));
}

/**
 * Checks every assignment against the active policies. Decisions stay, except a dismissal whose time
 * is up; a pending candidate that no longer matches is dropped. Returns how many are new.
 */
export function detectInactive(applicationId: string): number {
  const now = new Date().toISOString();
  let found = 0;
  change(applicationId, (s) => {
    const findings: Record<string, Finding> = {};
    for (const a of seedAssignments(applicationId, '')) {
      const current = s.findings[a.id];
      const expired = current?.decision?.status === 'dismissed' && current.decision.until != null && current.decision.until <= now;
      if (current?.decision && !expired) {
        findings[a.id] = current;
        continue;
      }
      const policy = matchingPolicy(a, s.policies);
      if (!policy) continue;
      if (!current || expired) found += 1;
      findings[a.id] = finding(policy);
    }
    return { findings, lastDetectedAt: now };
  });
  return found;
}

function decide(applicationId: string, ids: string[], decision: Pick<Decision, 'status' | 'justification' | 'until'>): void {
  const full: Decision = { ...decision, justification: decision.justification.trim(), at: new Date().toISOString(), by: CURRENT_ADMIN };
  change(applicationId, (s) => ({
    findings: Object.fromEntries(Object.entries(s.findings).map(([id, f]) => [id, ids.includes(id) ? { ...f, decision: full } : f])),
  }));
}

export function reclaimLicenses(applicationId: string, ids: string[], justification: string): void {
  decide(applicationId, ids, { status: 'reclaimed', justification });
}

/** `days` null leaves them out of detection until someone restores them. */
export function dismissCandidates(applicationId: string, ids: string[], days: number | null, justification: string): void {
  decide(applicationId, ids, {
    status: 'dismissed',
    justification,
    until: days === null ? null : new Date(Date.now() + days * DAY).toISOString(),
  });
}

/** Puts a dismissed candidate back to pending. */
export function restoreCandidate(applicationId: string, id: string): void {
  change(applicationId, (s) => ({ findings: { ...s.findings, [id]: { ...s.findings[id], decision: undefined } } }));
}

export type PolicyInput = Pick<InactivityPolicy, 'name' | 'description' | 'inactiveDays' | 'licenseIds'>;

export function saveInactivityPolicy(applicationId: string, input: PolicyInput, id?: string): void {
  const updatedAt = new Date().toISOString();
  const clean = { ...input, name: input.name.trim(), description: input.description.trim(), updatedAt };
  change(applicationId, (s) => ({
    policies: id
      ? s.policies.map((p) => (p.id === id ? { ...p, ...clean } : p))
      : [...s.policies, { ...clean, id: `ip-${Date.now().toString(36)}`, active: true }],
  }));
}

export function setInactivityPolicyActive(applicationId: string, id: string, active: boolean): void {
  change(applicationId, (s) => ({
    policies: s.policies.map((p) => (p.id === id ? { ...p, active, updatedAt: new Date().toISOString() } : p)),
  }));
}

export function deleteInactivityPolicy(applicationId: string, id: string): void {
  change(applicationId, (s) => ({ policies: s.policies.filter((p) => p.id !== id) }));
}

/** Every reclaimed license, for Provisioning Tasks: each one is a change made in the application. */
export function listReclaimedLicenses(): (ReclaimCandidate & { decision: Decision })[] {
  return listLicensedApplications().flatMap((a) =>
    a.candidates.flatMap((c) => (c.status === 'reclaimed' && c.decision ? [{ ...c, decision: c.decision }] : [])),
  );
}
