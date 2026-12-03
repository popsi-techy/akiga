/**
 * CSV import jobs — an upload is not applied on the spot. It is checked in the background,
 * waits for an administrator to review the column mapping and every row, and only after
 * approval is it applied (also in the background). A job moves:
 *
 *   checking → review → importing → completed
 *                    ↘ discarded
 *
 * The prototype has no backend, so each background step finishes at a time stored on the job;
 * reading a job past that time advances it. Screens call these functions; they never touch
 * storage themselves.
 */
import { createUserIdentity } from './identity-create';
import { setAccountIdentity } from './app-accounts-store';
import { listAppAccounts, listBusinessRoleRows, listEntitlementRows, listTechnicalRoleRows, listWorkforceIdentities } from './directory';

export type ImportType =
  | 'identities'
  | 'accounts'
  | 'business-roles'
  | 'technical-roles'
  | 'technical-role-definitions'
  | 'technical-role-entitlements';

/**
 * The pages a CSV import starts from. Every import lands in one Imports list whatever page
 * started it; the source decides which imports a page offers, which ones its banner counts,
 * and the breadcrumb back.
 */
export type ImportSource = 'identities' | 'technical-roles' | 'business-roles';

export const IMPORT_SOURCES: Record<ImportSource, { label: string; href: string; types: ImportType[] }> = {
  identities: {
    label: 'Internal Identities',
    href: '/iga/directory/user-identities',
    types: ['identities', 'accounts', 'business-roles', 'technical-roles'],
  },
  'technical-roles': {
    label: 'Technical Roles',
    href: '/iga/directory/technical-roles',
    types: ['technical-role-definitions', 'technical-role-entitlements', 'technical-roles'],
  },
  'business-roles': {
    label: 'Business Roles',
    href: '/iga/directory/business-roles',
    types: ['business-roles'],
  },
};

export const IMPORTS_HREF = '/iga/imports';
/** The Imports list, filtered to what one page imports. */
export const importsHref = (from?: ImportSource) => (from ? `${IMPORTS_HREF}?from=${from}` : IMPORTS_HREF);

export interface ImportField {
  key: string;
  label: string;
  required?: boolean;
}

export interface ImportSpec {
  type: ImportType;
  label: string;
  /** What one row becomes — "user identity", "account link". */
  noun: string;
  nounPlural: string;
  fields: ImportField[];
  sample: string[];
  /** Headers of the review table, one per entry in `CheckedRow.cells`. */
  reviewColumns: string[];
}

export const IMPORT_SPECS: Record<ImportType, ImportSpec> = {
  identities: {
    type: 'identities',
    label: 'User Identities',
    noun: 'user identity',
    nounPlural: 'user identities',
    fields: [
      { key: 'first_name', label: 'First Name', required: true },
      { key: 'last_name', label: 'Last Name', required: true },
      { key: 'email', label: 'Email', required: true },
      { key: 'username', label: 'Username' },
      { key: 'employee_id', label: 'Employee ID' },
      { key: 'employee_type', label: 'Employee Type' },
      { key: 'job_title', label: 'Job Title' },
      { key: 'department', label: 'Department' },
      { key: 'location', label: 'Location' },
      { key: 'manager_email', label: 'Manager Email' },
    ],
    sample: ['Priya,Sharma,priya.sharma@acme.com,priya.sharma,EMP-1120,Full-time,Engineering Manager,Engineering,Bangalore,henry.taylor@acme.com'],
    reviewColumns: ['Name', 'Email', 'Job Title', 'Manager'],
  },
  accounts: {
    type: 'accounts',
    label: 'App Account Links',
    noun: 'account link',
    nounPlural: 'account links',
    fields: [
      { key: 'identity_email', label: 'Identity Email', required: true },
      { key: 'application', label: 'Application' },
      { key: 'account_name', label: 'Account Name', required: true },
    ],
    sample: ['marcus.lee@acme.com,Okta,svc-okta-provisioning'],
    reviewColumns: ['Account', 'Application', 'Linked To'],
  },
  'business-roles': {
    type: 'business-roles',
    label: 'Business Role Assignments',
    noun: 'role assignment',
    nounPlural: 'role assignments',
    fields: [
      { key: 'identity_email', label: 'Identity Email', required: true },
      { key: 'business_role', label: 'Business Role', required: true },
    ],
    sample: ['emily.davis@acme.com,Employee'],
    reviewColumns: ['Business Role', 'Assigned To'],
  },
  'technical-roles': {
    type: 'technical-roles',
    label: 'Technical Role Assignments',
    noun: 'role assignment',
    nounPlural: 'role assignments',
    fields: [
      { key: 'identity_email', label: 'Identity Email', required: true },
      { key: 'technical_role', label: 'Technical Role', required: true },
    ],
    sample: ['frank.wilson@acme.com,Developer'],
    reviewColumns: ['Technical Role', 'Assigned To'],
  },
  'technical-role-definitions': {
    type: 'technical-role-definitions',
    label: 'Technical Roles',
    noun: 'technical role',
    nounPlural: 'technical roles',
    fields: [
      { key: 'name', label: 'Name', required: true },
      { key: 'description', label: 'Description' },
      { key: 'owner_email', label: 'Owner Email' },
    ],
    sample: ['Release Manager,Ships production releases,henry.taylor@acme.com'],
    reviewColumns: ['Technical Role', 'Description', 'Owner'],
  },
  'technical-role-entitlements': {
    type: 'technical-role-entitlements',
    label: 'Technical Role Entitlements',
    noun: 'entitlement mapping',
    nounPlural: 'entitlement mappings',
    fields: [
      { key: 'technical_role', label: 'Technical Role', required: true },
      { key: 'application', label: 'Application' },
      { key: 'entitlement', label: 'Entitlement', required: true },
    ],
    sample: ['Developer,GitHub,Maintain'],
    reviewColumns: ['Technical Role', 'Entitlement', 'Application'],
  },
};

/** Field key → the CSV header it reads from, or '' when nothing is mapped. */
export type ImportMapping = Record<string, string>;

export type CheckedStatus = 'ready' | 'warning' | 'skipped';

export interface CheckedRow {
  id: string;
  /** Line in the file, counting the header as line 1. */
  line: number;
  cells: string[];
  status: CheckedStatus;
  /** Why a row is skipped, or what is imported differently for a warning. */
  reason?: string;
}

export type ImportJobStatus = 'checking' | 'review' | 'importing' | 'completed' | 'discarded';

export interface ImportJob {
  id: string;
  type: ImportType;
  /** The page the upload started from. Older jobs have none and read as Internal Identities. */
  source?: ImportSource;
  fileName: string;
  csv: string;
  headers: string[];
  rowCount: number;
  mapping: ImportMapping;
  sendInvite: boolean;
  status: ImportJobStatus;
  createdAt: string;
  /** When the background check finishes. */
  checkedAt: string;
  approvedAt?: string;
  /** When the background import finishes. */
  completedAt?: string;
  discardedAt?: string;
  /** The rows as they were checked when approved — what the finished import is reported against. */
  approvedRows?: CheckedRow[];
  result?: { imported: number; skipped: number };
}

const STORE_KEY = 'iga.importJobs.v1';
const hasWindow = () => typeof window !== 'undefined';

function read(): Record<string, ImportJob> {
  if (!hasWindow()) return {};
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, ImportJob>) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function write(store: Record<string, ImportJob>) {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const norm = (s: string) => s.trim().toLowerCase().replace(/[\s-]+/g, '_');

function splitCsv(text: string): string[][] {
  return text
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l) => l.split(',').map((c) => c.trim()));
}

/** Read the header and the data rows. */
export function readCsv(text: string): { headers: string[]; rows: string[][] } {
  const [headers = [], ...rows] = splitCsv(text);
  return { headers, rows };
}

/** Match each field to the header with the same name or label, so most files need no mapping. */
export function autoMapping(type: ImportType, headers: string[]): ImportMapping {
  const byNorm = new Map(headers.map((h) => [norm(h), h]));
  return Object.fromEntries(
    IMPORT_SPECS[type].fields.map((f) => [f.key, byNorm.get(f.key) ?? byNorm.get(norm(f.label)) ?? '']),
  );
}

/** Required fields with no column mapped. */
export function unmappedRequired(type: ImportType, mapping: ImportMapping): ImportField[] {
  return IMPORT_SPECS[type].fields.filter((f) => f.required && !mapping[f.key]);
}

interface Planned extends CheckedRow {
  apply?: () => void;
}

/** Check every row against what exists now, and plan what approving it will do. */
function plan(job: Pick<ImportJob, 'type' | 'csv' | 'mapping' | 'sendInvite'>): Planned[] {
  const { headers, rows } = readCsv(job.csv);
  const index = (key: string) => headers.indexOf(job.mapping[key] ?? '');
  const people = listWorkforceIdentities();
  const byEmail = new Map(people.map((p) => [p.email.toLowerCase(), p]));
  const seen = new Set<string>();

  return rows.map((cols, i) => {
    const at = (key: string) => {
      const ix = index(key);
      return ix >= 0 ? cols[ix]?.trim() ?? '' : '';
    };
    const base = { id: `r${i}`, line: i + 2 };

    if (job.type === 'identities') {
      const email = at('email');
      const name = `${at('first_name')} ${at('last_name')}`.trim();
      const managerEmail = at('manager_email');
      const manager = managerEmail ? byEmail.get(managerEmail.toLowerCase()) : undefined;
      const skip = !at('first_name') || !at('last_name')
        ? 'First and last name are required.'
        : !EMAIL.test(email)
          ? 'Email is not valid.'
          : byEmail.has(email.toLowerCase()) || seen.has(email.toLowerCase())
            ? 'A user identity already uses this email.'
            : undefined;
      seen.add(email.toLowerCase());
      const warn = !skip && managerEmail && !manager ? 'No internal identity has the manager email. Imported without a manager.' : undefined;
      return {
        ...base,
        cells: [name || '—', email || '—', at('job_title') || '—', manager?.name ?? (managerEmail || '—')],
        status: skip ? 'skipped' : warn ? 'warning' : 'ready',
        reason: skip ?? warn,
        apply: skip
          ? undefined
          : () =>
              createUserIdentity({
                firstName: at('first_name'),
                lastName: at('last_name'),
                email,
                username: at('username') || email.split('@')[0],
                employeeId: at('employee_id'),
                employeeType: at('employee_type') || 'Full-time',
                jobTitle: at('job_title'),
                department: at('department'),
                location: at('location'),
                managerId: manager?.id,
                consoleAccess: ['endUser'],
                sendInvite: job.sendInvite,
              }),
      };
    }

    if (job.type === 'technical-role-definitions') {
      const name = at('name');
      const owner = at('owner_email') ? byEmail.get(at('owner_email').toLowerCase()) : undefined;
      const exists = listTechnicalRoleRows().some((r) => r.name.toLowerCase() === name.toLowerCase());
      const skip = !name
        ? 'Name is required.'
        : exists || seen.has(name.toLowerCase())
          ? 'A technical role already uses this name.'
          : undefined;
      seen.add(name.toLowerCase());
      const warn = !skip && at('owner_email') && !owner ? 'No internal identity has the owner email. Imported without an owner.' : undefined;
      return {
        ...base,
        cells: [name || '—', at('description') || '—', owner?.name ?? (at('owner_email') || '—')],
        status: skip ? 'skipped' : warn ? 'warning' : 'ready',
        reason: skip ?? warn,
        // Technical roles have no create store in this prototype yet: they are checked, not applied.
        apply: skip ? undefined : () => undefined,
      };
    }

    if (job.type === 'technical-role-entitlements') {
      const role = listTechnicalRoleRows().find((r) => r.name.toLowerCase() === at('technical_role').toLowerCase());
      const ent = listEntitlementRows().find(
        (e) =>
          e.name.toLowerCase() === at('entitlement').toLowerCase() &&
          (!at('application') || e.applicationName.toLowerCase() === at('application').toLowerCase()),
      );
      const skip = !role ? 'No technical role with this name.' : !ent ? 'No entitlement with this name.' : undefined;
      return {
        ...base,
        cells: [role?.name ?? (at('technical_role') || '—'), ent?.name ?? (at('entitlement') || '—'), ent?.applicationName ?? (at('application') || '—')],
        status: skip ? 'skipped' : 'ready',
        reason: skip,
        // Role-to-entitlement mappings have no store in this prototype yet: checked, not applied.
        apply: skip ? undefined : () => undefined,
      };
    }

    const person = byEmail.get(at('identity_email').toLowerCase());
    if (job.type === 'accounts') {
      const account = listAppAccounts().find(
        (a) =>
          a.accountName.toLowerCase() === at('account_name').toLowerCase() &&
          (!at('application') || a.applicationName.toLowerCase() === at('application').toLowerCase()),
      );
      const skip = !person ? 'No internal identity has this email.' : !account ? 'No app account with this name.' : undefined;
      const warn = !skip && account?.identityId && account.identityId !== person?.id ? 'Already linked to someone else. Approving moves the link.' : undefined;
      return {
        ...base,
        cells: [at('account_name') || '—', account?.applicationName ?? (at('application') || '—'), person?.name ?? (at('identity_email') || '—')],
        status: skip ? 'skipped' : warn ? 'warning' : 'ready',
        reason: skip ?? warn,
        apply: skip || !account || !person ? undefined : () => setAccountIdentity(account.id, person.id),
      };
    }

    const roleKey = job.type === 'business-roles' ? 'business_role' : 'technical_role';
    const roles = job.type === 'business-roles' ? listBusinessRoleRows() : listTechnicalRoleRows();
    const role = roles.find((r) => r.name.toLowerCase() === at(roleKey).toLowerCase());
    const skip = !person ? 'No internal identity has this email.' : !role ? 'No role with this name.' : undefined;
    return {
      ...base,
      cells: [role?.name ?? (at(roleKey) || '—'), person?.name ?? (at('identity_email') || '—')],
      status: skip ? 'skipped' : 'ready',
      reason: skip,
      // Role assignments have no store in this prototype yet: they are checked, not applied.
      apply: skip ? undefined : () => undefined,
    };
  });
}

/** Every row of a job, checked against the directory as it is now. */
export function checkImportRows(job: Pick<ImportJob, 'type' | 'csv' | 'mapping' | 'sendInvite'>): CheckedRow[] {
  return plan(job).map(({ apply: _apply, ...row }) => row);
}

const checkMs = (rows: number) => Math.min(15_000, 5_000 + rows * 60);
const importMs = (rows: number) => Math.min(15_000, 4_000 + rows * 80);

/** Advance a job whose background step has finished. Applies an approved import exactly once. */
function settle(job: ImportJob, now = Date.now()): ImportJob {
  if (job.status === 'checking' && now >= Date.parse(job.checkedAt)) return { ...job, status: 'review' };
  if (job.status === 'importing' && job.completedAt && now >= Date.parse(job.completedAt)) {
    const planned = plan(job);
    const apply = planned.filter((r) => r.apply);
    apply.forEach((r) => r.apply?.());
    return { ...job, status: 'completed', result: { imported: apply.length, skipped: planned.length - apply.length } };
  }
  return job;
}

function settleAll(): Record<string, ImportJob> {
  const store = read();
  let changed = false;
  for (const [id, job] of Object.entries(store)) {
    const next = settle(job);
    if (next !== job) {
      store[id] = next;
      changed = true;
    }
  }
  if (changed) write(store);
  return store;
}

export function listImportJobs(): ImportJob[] {
  return Object.values(settleAll()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getImportJob(id: string): ImportJob | undefined {
  return settleAll()[id];
}

/** Jobs that still need something: being checked, waiting for review, or being imported. */
export function listOpenImportJobs(): ImportJob[] {
  return listImportJobs().filter((j) => j.status === 'checking' || j.status === 'review' || j.status === 'importing');
}

export function createImportJob(input: { type: ImportType; source: ImportSource; fileName: string; csv: string; sendInvite: boolean }): ImportJob {
  const { headers, rows } = readCsv(input.csv);
  const now = new Date();
  const job: ImportJob = {
    id: `IMP-${now.getTime().toString(36).toUpperCase()}`,
    type: input.type,
    source: input.source,
    fileName: input.fileName,
    csv: input.csv,
    headers,
    rowCount: rows.length,
    mapping: autoMapping(input.type, headers),
    sendInvite: input.sendInvite,
    status: 'checking',
    createdAt: now.toISOString(),
    checkedAt: new Date(now.getTime() + checkMs(rows.length)).toISOString(),
  };
  const store = read();
  store[job.id] = job;
  write(store);
  return job;
}

function update(id: string, change: (job: ImportJob) => ImportJob): ImportJob | undefined {
  const store = settleAll();
  const job = store[id];
  if (!job) return undefined;
  store[id] = change(job);
  write(store);
  return store[id];
}

export function setImportMapping(id: string, mapping: ImportMapping): ImportJob | undefined {
  return update(id, (job) => (job.status === 'review' ? { ...job, mapping } : job));
}

/** Approve: the import starts in the background and the ready rows are applied when it finishes. */
export function approveImportJob(id: string): ImportJob | undefined {
  return update(id, (job) => {
    if (job.status !== 'review') return job;
    const now = new Date();
    return {
      ...job,
      status: 'importing',
      approvedRows: checkImportRows(job),
      approvedAt: now.toISOString(),
      completedAt: new Date(now.getTime() + importMs(job.rowCount)).toISOString(),
    };
  });
}

export function discardImportJob(id: string): ImportJob | undefined {
  return update(id, (job) => (job.status === 'review' || job.status === 'checking' ? { ...job, status: 'discarded', discardedAt: new Date().toISOString() } : job));
}

/** How far a background step is, 0–1, for a progress bar. */
export function importProgress(job: ImportJob, now = Date.now()): number {
  const [from, to] =
    job.status === 'checking'
      ? [job.createdAt, job.checkedAt]
      : job.status === 'importing' && job.approvedAt && job.completedAt
        ? [job.approvedAt, job.completedAt]
        : [null, null];
  if (!from || !to) return 1;
  const span = Date.parse(to) - Date.parse(from);
  return span > 0 ? Math.max(0, Math.min(1, (now - Date.parse(from)) / span)) : 1;
}

/** The page a job started from; jobs saved before sources existed came from Internal Identities. */
export const sourceOf = (job: Pick<ImportJob, 'source'>): ImportSource => job.source ?? 'identities';

/** Open jobs a page started, for its banner. */
export function listOpenImportJobsFor(source: ImportSource): ImportJob[] {
  return listOpenImportJobs().filter((j) => sourceOf(j) === source);
}

const csvCell = (v: string | number) => {
  const t = String(v);
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/**
 * The results file: every row of the upload with what happened to it and why, so an
 * administrator can fix the skipped rows and upload them again.
 */
export function importResultsCsv(job: ImportJob, rows: CheckedRow[]): string {
  const spec = IMPORT_SPECS[job.type];
  const done = job.status === 'completed';
  const label = (r: CheckedRow) =>
    r.status === 'skipped'
      ? 'Skipped'
      : r.status === 'warning'
        ? done ? 'Imported with Warning' : 'Ready with Warning'
        : done ? 'Imported' : 'Ready';
  const header = ['Line', ...spec.reviewColumns, 'Result', 'Reason'];
  const lines = rows.map((r) => [r.line, ...r.cells, label(r), r.reason ?? ''].map(csvCell).join(','));
  return [header.map(csvCell).join(','), ...lines].join('\n') + '\n';
}
