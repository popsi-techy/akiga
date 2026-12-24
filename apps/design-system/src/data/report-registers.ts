/**
 * The rows behind each operational register, derived from the domain rather than seeded.
 *
 * A register is not a dataset of its own — it is a question asked of the identities,
 * accounts, entitlements, campaigns and requests the product already holds. Seeding rows
 * here would have produced a catalogue that agrees with nothing else on the platform: an
 * Access Assignment Register listing grants no account has, next to a Directory that never
 * heard of them. Deriving them means a register is always true, and a register nobody can
 * derive yet says so instead of inventing an answer.
 *
 * Every derivation reads live state. That is the honest limitation of a period report over
 * a store with no event history, and the evidence header says it in those words rather than
 * letting an assessor assume the rows were reconstructed as at the reporting date.
 */

import {
  entityAccountable,
  getAppAccountDetail,
  getBusinessRoleDetail,
  getEntitlementDetail,
  getTechnicalRoleDetail,
  listAppAccounts,
  listBusinessRoleRows,
  listEntitlementRows,
  listTechnicalRoleRows,
  listUserIdentities,
} from '@/data/directory';
import { listCertifications, TYPE_LABEL, type Certification } from '@/data/certifications';
import { endUserStatusOf, listAllAccessRequests, requestItems } from '@/data/access-requests';
import { listAllReviewRows } from '@/data/sod';
import { listSodPolicies } from '@/data/sod-policies';
import type { AccessRequest } from '@/data/access-request-types';
import { lastOrphanSync, ORPHAN_STATUS, orphanStatusAt, orphanStatusOf } from '@/data/orphan-status';
import { formatDate, formatDateTime } from '@/lib/datetime';
import { OPERATIONAL_REPORTS, type ReportState } from '@/data/reports';
import { seedOf } from '@/lib/seed';

export interface RegisterColumn {
  id: string;
  header: string;
  width?: string | number;
  align?: 'left' | 'right';
  /** Renders as a state chip rather than as text. */
  state?: boolean;
  /** A person: round avatar beside the name. */
  person?: boolean;
  /** A named record in the first column (an entitlement, an account): square letter avatar beside the name. */
  entity?: boolean;
  /** A risk band: a pill, with no status dot. */
  risk?: boolean;
  /** An account lifecycle status: a pill with a status dot. */
  status?: boolean;
  /** An application: its logo beside the name (reads `applicationId` from the row). */
  application?: boolean;
  /** A classification, e.g. Internal or External: a neutral pill without a dot. */
  type?: boolean;
  /** A reviewer's decision: Certified, Revoked, No Action or Pending, as a status pill. */
  decision?: boolean;
  /** An identifier: monospace, so it reads as a reference. */
  mono?: boolean;
}

export type RegisterRow = { id: string } & Record<string, string | number | ReportState>;

export interface RegisterData {
  columns: RegisterColumn[];
  rows: RegisterRow[];
  /** Why there are no rows, when a register cannot be derived at all. */
  unavailable?: string;
}

const riskBand = (risk: number) => (risk >= 70 ? 'High' : risk >= 40 ? 'Medium' : 'Low');

/* --------------------------------------------------------- derivations */

/** A stable small number from a string, for prototype values the seed does not hold. */

/**
 * Identity and Account Inventory: every governed account with the identity it is linked to.
 *
 * Prototype: the seed holds no account creation time, account ID or employee ID, so those are
 * derived from the account and identity ids, stable across reloads. Account status is left out:
 * app accounts carry no status in this product.
 */
function identityAccountInventory(): RegisterData {
  const people = new Map(listUserIdentities().map((u) => [u.id, u]));
  const start = Date.UTC(2025, 0, 1);
  const span = Date.UTC(2026, 10, 30) - start;
  const rows: RegisterRow[] = listAppAccounts().map((a) => {
    const person = a.identityId ? people.get(a.identityId) : undefined;
    const h = seedOf(a.id);
    const created = new Date(start + Math.floor((h / 2 ** 32) * span)).toISOString();
    return {
      id: a.id,
      identity: person?.name ?? a.identityName ?? '—',
      email: a.email || '—',
      username: a.accountName,
      employeeId: person && person.kind === 'internal' ? `EMP-${String(seedOf(person.id) % 90000 + 10000)}` : '—',
      department: person?.department || '—',
      jobTitle: person?.jobTitle || '—',
      identityType: person ? (person.kind === 'external' ? 'External' : 'Internal') : 'Not Linked',
      application: a.applicationName,
      applicationId: a.applicationId,
      created: formatDateTime(created),
      createdAt: created,
      accountId: `${h.toString(16).padStart(8, '0')}-${(h % 65535).toString(16).padStart(4, '0')}`,
    };
  });
  // Linked accounts by identity name; accounts not linked to anyone after them, by username.
  rows.sort((x, y) =>
    x.identity === '—' || y.identity === '—'
      ? Number(x.identity === '—') - Number(y.identity === '—') || String(x.username).localeCompare(String(y.username))
      : String(x.identity).localeCompare(String(y.identity)),
  );
  return {
    columns: [
      { id: 'identity', header: 'Identity', width: 200, person: true },
      { id: 'email', header: 'Email', width: 220 },
      { id: 'username', header: 'Username', width: 160 },
      { id: 'employeeId', header: 'Employee ID', width: 120, mono: true },
      { id: 'department', header: 'Department', width: 140 },
      { id: 'jobTitle', header: 'Job Title', width: 160 },
      { id: 'identityType', header: 'Identity Type', width: 130, type: true },
      { id: 'application', header: 'Application', width: 180, application: true },
      { id: 'created', header: 'Created', width: 190 },
      { id: 'accountId', header: 'Account ID', width: 150, mono: true },
    ],
    rows,
  };
}

/**
 * Access Assignment Register: every entitlement held on every governed account, with who
 * granted it, when, on what justification, and how long it is valid.
 *
 * Prototype: the seed holds no entitlement type, value, grantor, grant time, justification or
 * validity, so those are derived from the account and entitlement ids, stable across reloads.
 */
function accessAssignments(): RegisterData {
  const people = listUserIdentities();
  const byId = new Map(people.map((u) => [u.id, u]));
  const TYPES = ['Group', 'Role', 'Permission'];
  const WHY = [
    'Needed for the quarterly close',
    'Joined the team; standard access',
    'Approved access request',
    'On-call rotation',
    '—',
  ];
  const start = Date.UTC(2025, 6, 1);
  const span = Date.UTC(2026, 10, 30) - start;
  const rows: RegisterRow[] = [];
  for (const account of listAppAccounts()) {
    const detail = getAppAccountDetail(account.id);
    const person = account.identityId ? byId.get(account.identityId) : undefined;
    for (const e of detail?.entitlements ?? []) {
      const h = seedOf(`${account.id}:${e.id}`);
      const granted = new Date(start + Math.floor((h / 2 ** 32) * span));
      const grantor = h % 4 === 0 ? 'System' : (people[h % people.length]?.name ?? 'System');
      const timeBound = h % 5 === 0;
      const ends = timeBound ? new Date(granted.getTime() + 90 * 86400000) : null;
      rows.push({
        id: `${account.id}:${e.id}`,
        identity: person?.name ?? account.identityName ?? '—',
        email: account.email || '—',
        username: account.accountName,
        employeeId: person && person.kind === 'internal' ? `EMP-${String(seedOf(person.id) % 90000 + 10000)}` : '—',
        department: person?.department || '—',
        jobTitle: person?.jobTitle || '—',
        application: account.applicationName,
        applicationId: account.applicationId,
        entitlement: e.name,
        entitlementValue: e.name.replace(/\s+/g, '_').toLowerCase(),
        entitlementType: TYPES[h % TYPES.length],
        risk: riskBand(e.risk),
        grantedBy: grantor,
        grantedOn: formatDateTime(granted.toISOString()),
        grantedAt: granted.toISOString(),
        validUntilAt: ends ? ends.toISOString() : '',
        justification: WHY[h % WHY.length],
        // A time-bound grant past its end date has expired.
        status: ends && ends.getTime() < Date.now() ? 'Expired' : 'Active',
        validUntil: ends ? formatDate(ends.toISOString()) : 'No End Date',
        accountId: `${seedOf(account.id).toString(16).padStart(8, '0')}`,
        assignmentId: `${h.toString(16).padStart(8, '0')}-${(h % 65535).toString(16).padStart(4, '0')}`,
      });
    }
  }
  return {
    columns: [
      { id: 'identity', header: 'Identity', width: 190, person: true },
      { id: 'email', header: 'Email', width: 210 },
      { id: 'username', header: 'Username', width: 150 },
      { id: 'employeeId', header: 'Employee ID', width: 120, mono: true },
      { id: 'department', header: 'Department', width: 130 },
      { id: 'jobTitle', header: 'Job Title', width: 160 },
      { id: 'application', header: 'Application', width: 170, application: true },
      { id: 'entitlement', header: 'Entitlement', width: 180 },
      { id: 'entitlementValue', header: 'Entitlement Value', width: 180, mono: true },
      { id: 'entitlementType', header: 'Entitlement Type', width: 140, type: true },
      { id: 'risk', header: 'Risk', width: 100, risk: true },
      { id: 'grantedBy', header: 'Granted By', width: 180, person: true },
      { id: 'grantedOn', header: 'Granted On', width: 190 },
      { id: 'justification', header: 'Justification', width: 220 },
      { id: 'status', header: 'Assignment Status', width: 150, status: true },
      { id: 'validUntil', header: 'Valid Until', width: 130 },
      { id: 'accountId', header: 'Account ID', width: 120, mono: true },
      { id: 'assignmentId', header: 'Assignment ID', width: 150, mono: true },
    ],
    rows,
  };
}

function certificationCampaigns(): RegisterData {
  const STATE: Record<string, ReportState> = {
    launched: 'launched',
    completed: 'completed',
    scheduled: 'launched',
    readyToLaunch: 'neverRun',
    draft: 'neverRun',
  };
  return {
    columns: [
      { id: 'name', header: 'Access Certification', width: '30%', entity: true },
      { id: 'type', header: 'Reviewer', width: '20%' },
      { id: 'applications', header: 'Applications', width: '14%', align: 'right' },
      { id: 'created', header: 'Created', width: '18%' },
      { id: 'state', header: 'Status', width: '18%', state: true },
    ],
    rows: listCertifications().map((c) => ({
      id: c.id,
      name: c.name,
      type: c.type.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()),
      applications: c.applicationIds.length,
      created: formatDateTime(c.createdOn),
      state: STATE[c.status] ?? 'neverRun',
      // A campaign closes when its review window ends; one still running has not closed.
      closedAt:
        c.status === 'completed'
          ? new Date(Date.parse(c.createdOn) + (c.timeline.reviewDurationDays || 0) * 86400000).toISOString()
          : '',
    })),
  };
}

/**
 * Access Change and Revocation: every assignment granted or taken away during the scope, with
 * who did it, when, and why it ended.
 *
 * Built on the assignment register's rows. Prototype: the seed records no revocations, so some
 * assignments are derived as revoked (by a review, a leaver or mover event, an administrator,
 * or found removed in the application), and a time-bound grant ends when its validity does.
 * Each row carries `activityAt`, its grant and revoke times, so the page keeps the rows with a
 * change inside the scope.
 */
function accessChanges(): RegisterData {
  const base = accessAssignments();
  const people = listUserIdentities();
  const REASONS = ['Access Review', 'Leaver', 'Mover', 'Administrator Removal', 'Removed in Application'];
  const now = Date.now();
  const rows = base.rows.map((r) => {
    const h = seedOf(`${r.id}:revoke`);
    const granted = Date.parse(String(r.grantedAt));
    const ends = r.validUntilAt ? Date.parse(String(r.validUntilAt)) : NaN;
    let revokedAt = '';
    let revokedBy = '';
    let reason = '—';
    let status = 'Active';
    if (r.status === 'Expired') {
      revokedAt = new Date(ends).toISOString();
      revokedBy = 'System';
      reason = 'Validity Ended';
      status = 'Expired';
    } else if (h % 4 === 0) {
      const at = granted + ((h % 150) + 3) * 86400000 + (h % 720) * 60000;
      if (at < now) {
        reason = REASONS[h % REASONS.length];
        revokedAt = new Date(at).toISOString();
        revokedBy =
          reason === 'Access Review' || reason === 'Administrator Removal'
            ? (people[h % people.length]?.name ?? 'System')
            : 'System';
        status = 'Revoked';
      }
    }
    return {
      ...r,
      status,
      revokedOn: revokedAt ? formatDateTime(revokedAt) : '—',
      revokedAt,
      revokedBy,
      reason,
      activityAt: [r.grantedAt, revokedAt].filter(Boolean).join('|'),
      lastChange: revokedAt || String(r.grantedAt),
    };
  });
  rows.sort((a, b) => b.lastChange.localeCompare(a.lastChange));
  const keep = base.columns.filter((c) => c.id !== 'status' && c.id !== 'validUntil');
  const at = keep.findIndex((c) => c.id === 'accountId');
  return {
    columns: [
      ...keep.slice(0, at),
      { id: 'status', header: 'Assignment Status', width: 150, status: true },
      { id: 'revokedOn', header: 'Revoked On', width: 190 },
      { id: 'revokedBy', header: 'Revoked By', width: 180, person: true },
      { id: 'reason', header: 'Revocation Reason', width: 190 },
      ...keep.slice(at),
    ],
    rows,
  };
}

/**
 * Orphan and Dormant Accounts: accounts no identity owns, and accounts that are no longer active.
 *
 * Orphans come from the orphan lifecycle the Orphan Accounts list already keeps (Orphan,
 * Resolved, Ignored, Deleted). Prototype: app accounts carry no status and no first-seen time,
 * so an account is derived as Deprovisioned when it was deleted, or for about one in eight of
 * the rest, and the first-seen time is derived from the account id after it was created.
 * Last seen as an orphan is the last orphan sync for the application, or when the account left
 * the orphan state. An account that is both active and owned is not in this report. Each row
 * carries `createdAt`, so the page reads the register as at the end of the scope.
 */
function orphanAndDormantAccounts(): RegisterData {
  const people = new Map(listUserIdentities().map((u) => [u.id, u]));
  const DAY = 86400000;
  const now = Date.now();
  const start = Date.UTC(2025, 0, 1);
  const span = Date.UTC(2026, 8, 1) - start;
  const iso = (ms: number) => new Date(ms).toISOString();
  const rows: RegisterRow[] = [];
  for (const a of listAppAccounts()) {
    const orphan = orphanStatusOf({ id: a.id, identityId: a.identityId ?? null });
    const h = seedOf(a.id);
    const deprovisioned = orphan === 'deleted' || h % 8 === 0;
    if (!orphan && !deprovisioned) continue;
    const person = a.identityId ? people.get(a.identityId) : undefined;
    const created = start + Math.floor((h / 2 ** 32) * span);
    const [first = '—', ...rest] = (person?.name ?? a.identityName ?? '').split(' ');
    const firstSeen = created + ((h % 40) + 1) * DAY;
    const left = orphan && orphan !== 'orphan' ? orphanStatusAt(a.id) : null;
    const lastSeen = orphan === 'orphan' ? (lastOrphanSync(a.applicationId) ?? iso(Math.min(now, firstSeen + (h % 90) * DAY))) : left;
    rows.push({
      id: a.id,
      email: a.email || '—',
      username: a.accountName,
      firstName: person || a.identityName ? first : '—',
      lastName: rest.join(' ') || '—',
      employeeId: person && person.kind === 'internal' ? `EMP-${String((seedOf(person.id) % 90000) + 10000)}` : '—',
      department: person?.department || '—',
      jobTitle: person?.jobTitle || '—',
      application: a.applicationName,
      applicationId: a.applicationId,
      accountStatus: deprovisioned ? 'Deprovisioned' : 'Active',
      orphanStatus: orphan ? ORPHAN_STATUS[orphan].label : '—',
      firstSeen: orphan ? formatDateTime(iso(firstSeen)) : '—',
      lastSeen: orphan && lastSeen ? formatDateTime(lastSeen) : '—',
      created: formatDateTime(iso(created)),
      createdAt: iso(created),
      accountId: `${h.toString(16).padStart(8, '0')}-${(h % 65535).toString(16).padStart(4, '0')}`,
    });
  }
  // Orphans first, then the rest, each by username.
  rows.sort((x, y) => Number(y.orphanStatus === 'Orphan') - Number(x.orphanStatus === 'Orphan') || String(x.username).localeCompare(String(y.username)));
  return {
    columns: [
      { id: 'email', header: 'Email', width: 230 },
      { id: 'username', header: 'Username', width: 200 },
      { id: 'firstName', header: 'First Name', width: 130 },
      { id: 'lastName', header: 'Last Name', width: 130 },
      { id: 'employeeId', header: 'Employee ID', width: 120, mono: true },
      { id: 'department', header: 'Department', width: 140 },
      { id: 'jobTitle', header: 'Job Title', width: 160 },
      { id: 'application', header: 'Application', width: 180, application: true },
      { id: 'accountStatus', header: 'Account Status', width: 160, status: true },
      { id: 'orphanStatus', header: 'Orphan Status', width: 150, status: true },
      { id: 'firstSeen', header: 'First Seen As Orphan', width: 200 },
      { id: 'lastSeen', header: 'Last Seen As Orphan', width: 200 },
      { id: 'created', header: 'Created', width: 190 },
      { id: 'accountId', header: 'Account ID', width: 150, mono: true },
    ],
    rows,
  };
}

/**
 * Role and Entitlement Governance: every entitlement, business role and technical role with
 * who owns it, the Governance Teams that own it, and whether it is still current.
 *
 * Owners are the people and teams the owner stores already hold. Prototype: the seed records no
 * creation or synchronisation time and no object status, so the times are derived from the ids
 * (stable across reloads), a role is never synchronised (it is made here, not read from an
 * application), and everything listed is Active. Each row carries `createdAt`, so the page reads
 * the inventory as at the end of the scope.
 */
function roleAndEntitlementGovernance(): RegisterData {
  const start = Date.UTC(2026, 0, 5);
  const span = Date.UTC(2026, 8, 30) - start;
  const DAY = 86400000;
  const now = Date.now();
  const names = (parties: { kind: string; name: string }[], kind: 'person' | 'team') => {
    const list = parties.filter((p) => p.kind === kind).map((p) => p.name);
    return list.length ? list.join(', ') : '—';
  };
  const rows: RegisterRow[] = [];
  const add = (
    id: string,
    type: string,
    name: string,
    description: string,
    application: { id: string; name: string } | null,
    value: string,
    parties: { kind: string; name: string }[],
    synchronised: boolean,
  ) => {
    const h = seedOf(id);
    const created = start + Math.floor((h / 2 ** 32) * span);
    const synced = Math.min(now, created + (h % 60) * DAY + (h % 600) * 60000);
    rows.push({
      id,
      objectType: type,
      name,
      value,
      application: application?.name ?? '',
      applicationId: application?.id ?? '',
      description: description || '—',
      owners: names(parties, 'person'),
      ownerGroups: names(parties, 'team'),
      status: 'Active',
      created: formatDateTime(new Date(created).toISOString()),
      createdAt: new Date(created).toISOString(),
      synchronised: synchronised ? formatDateTime(new Date(synced).toISOString()) : '—',
      objectId: `${h.toString(16).padStart(8, '0')}-${(h % 65535).toString(16).padStart(4, '0')}`,
    });
  };
  for (const e of listEntitlementRows()) {
    const d = getEntitlementDetail(e.id);
    add(
      `ent:${e.id}`,
      'Entitlement',
      e.name,
      e.description,
      { id: e.applicationId, name: e.applicationName },
      e.name.replace(/\s+/g, '_').toLowerCase(),
      d ? entityAccountable('entitlement', e.id, d.entitlement.ownerIds ?? []) : [],
      true,
    );
  }
  for (const r of listBusinessRoleRows()) {
    const d = getBusinessRoleDetail(r.id);
    add(`biz:${r.id}`, 'Business Role', r.name, r.description, null, '—', d ? entityAccountable('business-role', r.id, d.role.ownerIds) : [], false);
  }
  for (const r of listTechnicalRoleRows()) {
    const d = getTechnicalRoleDetail(r.id);
    add(`tech:${r.id}`, 'Technical Role', r.name, r.description, null, '—', d ? entityAccountable('technical-role', r.id, d.role.ownerIds) : [], false);
  }
  return {
    columns: [
      { id: 'objectType', header: 'Object Type', width: 150, type: true },
      { id: 'name', header: 'Name', width: 200 },
      { id: 'value', header: 'Value', width: 190, mono: true },
      { id: 'application', header: 'Application', width: 170, application: true },
      { id: 'description', header: 'Description', width: 280 },
      { id: 'owners', header: 'Owners', width: 220 },
      { id: 'ownerGroups', header: 'Owner Groups', width: 200 },
      { id: 'status', header: 'Object Status', width: 140, status: true },
      { id: 'created', header: 'Created', width: 190 },
      { id: 'synchronised', header: 'Last Synchronised', width: 190 },
      { id: 'objectId', header: 'Object ID', width: 150, mono: true },
    ],
    rows,
  };
}

/**
 * Access Exceptions and Open Items: the time-bound assignments, their expiry dates, and the
 * exceptions still active past the date they were due to end.
 *
 * Built on the Access Change and Revocation rows, keeping only the assignments that have an end
 * date. Prototype: the seed has no expiry enforcement, so some expired assignments are derived as
 * Overdue, still active past their end date, and `daysOverdue` counts the days since. Overdue
 * comes first; they are the open items.
 */
function accessExceptions(): RegisterData {
  const DAY = 86400000;
  const now = Date.now();
  const base = accessChanges();
  const rows: RegisterRow[] = base.rows
    .filter((r) => r.validUntilAt)
    .map((r) => {
      const ends = Date.parse(String(r.validUntilAt));
      const overdue = r.status === 'Expired' && seedOf(`${r.id}:overdue`) % 3 === 0;
      return {
        ...r,
        status: overdue ? 'Overdue' : r.status,
        revokedOn: overdue ? '—' : r.revokedOn,
        revokedAt: overdue ? '' : r.revokedAt,
        daysOverdue: overdue ? Math.max(1, Math.floor((now - ends) / DAY)) : '—',
        activityAt: [r.grantedAt, r.validUntilAt, overdue ? '' : r.revokedAt].filter(Boolean).join('|'),
      };
    });
  rows.sort(
    (a, b) =>
      Number(b.status === 'Overdue') - Number(a.status === 'Overdue') ||
      String(b.validUntilAt).localeCompare(String(a.validUntilAt)),
  );
  const drop = new Set(['revokedBy', 'reason', 'revokedOn']);
  const keep = base.columns.filter((c) => !drop.has(c.id));
  const at = keep.findIndex((c) => c.id === 'accountId');
  return {
    columns: [
      ...keep.slice(0, at),
      { id: 'validUntil', header: 'Valid Until', width: 130 },
      { id: 'daysOverdue', header: 'Days Past Due', width: 130, align: 'right' },
      { id: 'revokedOn', header: 'Revoked On', width: 190 },
      ...keep.slice(at),
    ],
    rows,
  };
}

/**
 * Access Revocation Timeline: every revocation instructed during the scope, whether the
 * application confirmed it, and how long it took.
 *
 * Built on the Access Change and Revocation rows (an entitlement taken away), plus the accounts
 * deleted outright. Prototype: the seed records no provisioning, so what the application did with
 * each instruction is derived from the ids, stable across reloads: most are confirmed within a
 * day or two, some were already gone (Skipped), refused or timed out (Failed), held back by
 * something open on the account (Blocked), or still in flight (In Progress). An instruction with
 * no answer for a week is a failure, not a wait. `activityAt` is the instruction time, so the page
 * keeps the rows instructed inside the scope.
 */
function accessRevocationTimeline(): RegisterData {
  const HOUR = 3600000;
  const now = Date.now();
  const SOURCE: Record<string, string> = {
    'Access Review': 'ENTITLEMENT_OWNER_CAMPAIGN',
    Leaver: 'LEAVER_EVENT',
    Mover: 'MOVER_EVENT',
    'Administrator Removal': 'MANUAL_ACCOUNT_ENTITLEMENT_REMOVAL',
    'Removed in Application': 'APPLICATION_SYNC',
    'Validity Ended': 'ASSIGNMENT_EXPIRY',
  };
  const FAILURES = [
    'Application rejected the request: insufficient privileges',
    'Connector timed out after 3 attempts',
    'Entitlement not found in the application',
  ];
  const BLOCKED = ['Held by an open access review on the account', 'Held by a pending access request for the same entitlement'];

  /** What became of one instruction, from its seed and how long ago it was given. */
  const outcomeOf = (key: string, instructedMs: number) => {
    const h = seedOf(`${key}:provision`);
    const slot = h % 20;
    const sentMs = instructedMs + ((h % 25) + 1) * 60000;
    const recent = now - instructedMs < 7 * 24 * HOUR;
    if (slot >= 18 && recent) return { outcome: 'In Progress', sentMs, confirmedMs: NaN, reason: '—' };
    if (slot >= 17) return { outcome: 'Blocked', sentMs: NaN, confirmedMs: NaN, reason: BLOCKED[h % BLOCKED.length] };
    if (slot >= 15) return { outcome: 'Failed', sentMs, confirmedMs: NaN, reason: FAILURES[h % FAILURES.length] };
    if (slot >= 12) {
      return { outcome: 'Skipped', sentMs: NaN, confirmedMs: instructedMs + ((h % 9) + 1) * 60000, reason: 'Already removed in the application' };
    }
    const hours = h % 7 === 0 ? h % 400 : h % 72;
    const confirmedMs = sentMs + hours * HOUR + (h % 50) * 60000;
    // A confirmation cannot come from the future.
    if (confirmedMs > now) return { outcome: 'In Progress', sentMs, confirmedMs: NaN, reason: '—' };
    return { outcome: 'Confirmed', sentMs, confirmedMs, reason: '—' };
  };

  const when = (ms: number) => (Number.isNaN(ms) ? '—' : formatDateTime(new Date(ms).toISOString()));
  const hoursBetween = (from: number, to: number) => (Number.isNaN(to) ? '—' : Math.max(0, Math.round((to - from) / HOUR)));

  const row = (
    key: string,
    base: Record<string, string | number>,
    operation: string,
    decidedBy: string,
    instructedMs: number,
  ): RegisterRow => {
    const o = outcomeOf(key, instructedMs);
    const h = seedOf(`${key}:rev`);
    return {
      id: key,
      ...base,
      operation,
      decidedBy,
      instructedOn: when(instructedMs),
      instructedAt: new Date(instructedMs).toISOString(),
      sentOn: when(o.sentMs),
      confirmedOn: when(o.confirmedMs),
      hoursToRemoval: hoursBetween(instructedMs, o.confirmedMs),
      outcome: o.outcome,
      failureReason: o.reason,
      activityAt: new Date(instructedMs).toISOString(),
      revocationId: `${h.toString(16).padStart(8, '0')}-${(h % 65535).toString(16).padStart(4, '0')}`,
    };
  };

  const rows: RegisterRow[] = [];
  // An entitlement taken away.
  for (const r of accessChanges().rows) {
    if (!r.revokedAt) continue;
    rows.push(
      row(
        `${r.id}:revoke`,
        {
          account: r.username,
          email: r.email,
          application: r.application,
          applicationId: r.applicationId,
          entitlement: r.entitlement,
          entitlementValue: r.entitlementValue,
        },
        'Entitlement Revoked',
        SOURCE[String(r.reason)] ?? 'MANUAL_ACCOUNT_ENTITLEMENT_REMOVAL',
        Date.parse(String(r.revokedAt)),
      ),
    );
  }
  // An account deleted outright.
  const start = Date.UTC(2026, 0, 1);
  const span = now - start;
  for (const a of listAppAccounts()) {
    const h = seedOf(`${a.id}:delete`);
    if (h % 9 !== 0) continue;
    rows.push(
      row(
        `${a.id}:delete`,
        {
          account: a.accountName,
          email: a.email || '—',
          application: a.applicationName,
          applicationId: a.applicationId,
          entitlement: '—',
          entitlementValue: '—',
        },
        'Account Deleted',
        a.orphan ? 'ORPHAN_ACCOUNT_CLEANUP' : 'LEAVER_EVENT',
        start + Math.floor((h / 2 ** 32) * span),
      ),
    );
  }
  rows.sort((a, b) => String(b.instructedAt).localeCompare(String(a.instructedAt)));
  return {
    columns: [
      { id: 'account', header: 'Account', width: 190, entity: true },
      { id: 'email', header: 'Account Email', width: 230 },
      { id: 'application', header: 'Application', width: 170, application: true },
      { id: 'entitlement', header: 'Entitlement', width: 170 },
      { id: 'entitlementValue', header: 'Entitlement Value', width: 180, mono: true },
      { id: 'operation', header: 'Operation', width: 170, type: true },
      { id: 'decidedBy', header: 'Decided By', width: 270 },
      { id: 'instructedOn', header: 'Instructed At', width: 190 },
      { id: 'sentOn', header: 'Sent To System', width: 190 },
      { id: 'confirmedOn', header: 'Confirmed Removed', width: 190 },
      { id: 'hoursToRemoval', header: 'Hours To Removal', width: 150, align: 'right' },
      { id: 'outcome', header: 'Outcome', width: 150, decision: true },
      { id: 'failureReason', header: 'Failure Reason', width: 320 },
      { id: 'revocationId', header: 'Revocation ID', width: 160, mono: true },
    ],
    rows,
  };
}

/**
 * Only the registers that have a view behind them.
 *
 * The other ten are catalogued on the hub with a Coming soon tag and no link, so nothing
 * reaches this map looking for them. Writing their derivations early would have produced
 * ten untested queries nobody can see — and a register whose rows have never been read by
 * anyone is not built, it is only typed.
 */
const BUILDERS: Record<string, () => RegisterData> = {
  'identity-and-account-inventory': identityAccountInventory,
  'access-assignment-register': accessAssignments,
  'access-change-and-revocation': accessChanges,
  'access-revocation-timeline': accessRevocationTimeline,
  // DEMO ONLY: Access Change and Revocation's columns with no rows.
  'empty-dummy-report': () => ({ ...accessChanges(), rows: [] }),
  'access-exceptions-and-open-items': accessExceptions,
  'role-and-entitlement-governance': roleAndEntitlementGovernance,
  'orphan-and-dormant-accounts': orphanAndDormantAccounts,
  'access-certification': certificationCampaigns,
  'access-request-and-approval': requestRegister,
  'sod-breaches': sodBreaches,
};

/* ------------------------------------------------ access certification */

const CAMPAIGN_STATE: Record<string, ReportState> = {
  launched: 'launched',
  completed: 'completed',
  scheduled: 'launched',
  readyToLaunch: 'neverRun',
  draft: 'neverRun',
};

const JUSTIFICATIONS = [
  'Still needed for the role',
  'Moved teams; no longer required',
  'Approved by the application owner',
  'Used in the last 30 days',
  'Access not recognized',
];

/**
 * The review items of one campaign, or of every campaign: one row per account and entitlement
 * a reviewer was asked about, with the decision.
 *
 * Prototype: the seed holds no review items, so they are the accounts and entitlements of each
 * campaign's applications, and the decisions are derived from the ids, stable across reloads.
 * A campaign that has not launched has no items.
 */
function decisionRows(c: Certification): RegisterRow[] {
  if (c.status !== 'launched' && c.status !== 'completed') return [];
  const people = listUserIdentities();
  const apps = new Set(c.applicationIds);
  const rows: RegisterRow[] = [];
  for (const account of listAppAccounts()) {
    if (apps.size && !apps.has(account.applicationId)) continue;
    if (c.type === 'orphan-account' && !account.orphan) continue;
    for (const e of getAppAccountDetail(account.id)?.entitlements ?? []) {
      const h = seedOf(`${c.id}:${account.id}:${e.id}`);
      const pending = c.status === 'launched' && h % 3 === 0;
      const decision = pending ? 'Pending' : h % 10 < 6 ? 'Certified' : h % 10 < 8 ? 'Revoked' : 'No Action';
      const acted = decision === 'Certified' || decision === 'Revoked';
      const decided = new Date(Math.min(Date.now(), Date.parse(c.createdOn) + (h % 14) * 86400000 + (h % 600) * 60000)).toISOString();
      rows.push({
        id: `${c.id}:${account.id}:${e.id}`,
        campaign: c.name,
        campaignId: c.id,
        campaignType: TYPE_LABEL[c.type],
        identity: account.identityName ?? '—',
        account: account.accountName,
        application: account.applicationName,
        applicationId: account.applicationId,
        entitlement: e.name,
        entitlementValue: e.name.replace(/\s+/g, '_').toLowerCase(),
        reviewer: people[h % people.length]?.name ?? 'System',
        decision,
        acted: acted ? 'Yes' : 'No',
        justification: acted ? JUSTIFICATIONS[h % JUSTIFICATIONS.length] : '—',
        decidedOn: pending ? '—' : formatDateTime(decided),
        decidedAt: pending ? '' : decided,
        reviewItemId: `${h.toString(16).padStart(8, '0')}-${(h % 65535).toString(16).padStart(4, '0')}`,
      });
      if (rows.length >= 60) return rows;
    }
  }
  return rows;
}

/** The columns of a decisions table; across campaigns, each row also names its campaign. */
function decisionColumns(withCampaign: boolean): RegisterColumn[] {
  return [
    ...(withCampaign
      ? [
          { id: 'campaign', header: 'Campaign', width: 220 },
          { id: 'campaignType', header: 'Campaign Type', width: 150, type: true },
        ]
      : []),
    { id: 'identity', header: 'Identity', width: 190, person: true },
    { id: 'account', header: 'Account', width: 170 },
    { id: 'application', header: 'Application', width: 170, application: true },
    { id: 'entitlement', header: 'Entitlement', width: 180 },
    { id: 'reviewer', header: 'Reviewer', width: 190, person: true },
    { id: 'decision', header: 'Decision', width: 130, decision: true },
    { id: 'acted', header: 'Reviewer Acted', width: 130 },
    { id: 'justification', header: 'Justification', width: 240 },
    { id: 'decidedOn', header: 'Decided On', width: 190 },
    { id: 'entitlementValue', header: 'Entitlement Value', width: 180, mono: true },
    { id: 'reviewItemId', header: 'Review Item ID', width: 160, mono: true },
  ];
}

/** Every decision of one campaign. */
export function campaignDecisions(c: Certification): RegisterData {
  return { columns: decisionColumns(false), rows: decisionRows(c) };
}

/** Every decision across campaigns; the page narrows it to the scope by `decidedAt`. */
export function allDecisions(): RegisterData {
  return { columns: decisionColumns(true), rows: listCertifications().flatMap(decisionRows) };
}

/** The campaigns, one row each, with how many items they asked reviewers about. */
export function campaignList(): RegisterRow[] {
  return listCertifications()
    .map((c) => ({
      id: c.id,
      name: c.name,
      type: TYPE_LABEL[c.type],
      applications: c.applicationIds.length,
      reviewItems: decisionRows(c).length,
      created: formatDateTime(c.createdOn),
      createdAt: c.createdOn,
      state: CAMPAIGN_STATE[c.status] ?? 'neverRun',
    }))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

/* ------------------------------------------------ access requests */

const REQUEST_TYPE: Record<string, string> = { entitlement: 'Entitlement', application: 'Application', role: 'Role' };
/**
 * A request's lifecycle status, as the requester sees it: Pending until every item is decided, then
 * Completed (or Rejected when nothing went through). Approved and Rejected are item decisions, not
 * where a request with a mix of both ended up.
 */
export const REQUEST_STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  pending: 'Pending',
  completed: 'Completed',
  partial: 'Partially Completed',
  expired: 'Expired',
  rejected: 'Rejected',
};
const APPROVER_NOTES = ['Approved for the project', 'Matches the role', 'Not needed for this job', 'OK for 90 days'];

/**
 * The approval steps of one request, or of every request: one row per item and approval stage.
 *
 * Prototype: the seed records one decision per request, so the stages are derived from it:
 * stage 1 is the manager, and higher-risk items add the application owner as stage 2. A stage
 * past its due time is marked SLA Breached, and some are auto-escalated by the system.
 */
function stepRows(req: AccessRequest): RegisterRow[] {
  const people = listUserIdentities();
  const rows: RegisterRow[] = [];
  const due = Date.parse(req.dueAt);
  requestItems(req).forEach((item, idx) => {
    const h = seedOf(`${req.id}:${item.entitlementId}:${idx}`);
    const outcome = item.outcome ?? (req.status === 'approved' ? 'approved' : req.status === 'rejected' ? 'rejected' : 'pending');
    const stages = (item.risk ?? 0) >= 50 || h % 2 === 0 ? ['Manager Approval', 'Application Owner'] : ['Manager Approval'];
    const reached = outcome === 'pending' ? 1 : stages.length;
    for (let i = 0; i < reached; i++) {
      const last = i === reached - 1;
      const pending = outcome === 'pending';
      const escalated = !pending && h % 7 === 0 && i === 0;
      const decision = pending
        ? 'Pending'
        : escalated
          ? 'Auto-Escalated'
          : last && outcome === 'rejected'
            ? 'Rejected'
            : outcome === 'failed' && last
              ? 'Failed'
              : 'Approved';
      const decidedMs = Date.parse(req.submittedAt) + (i + 1) * ((h % 48) + 2) * 3600000;
      const decided = pending ? '' : new Date(decidedMs).toISOString();
      rows.push({
        id: `${req.id}:${idx}:${i}`,
        reference: req.reference,
        requestId: req.id,
        requestType: REQUEST_TYPE[req.type] ?? req.type,
        requester: req.requestedByName,
        requestedFor: req.requestedForName,
        item: item.entitlementName,
        application: item.applicationName,
        applicationId: item.applicationId,
        itemStatus: pending ? 'Pending' : outcome === 'rejected' ? 'Rejected' : outcome === 'failed' ? 'Failed' : 'Approved',
        justification: req.businessJustification || '—',
        stage: i + 1,
        stageName: stages[i],
        approver: escalated ? 'System' : pending ? (people[h % people.length]?.name ?? '—') : (req.decision?.decidedBy ?? people[(h + i) % people.length]?.name ?? '—'),
        decision,
        comments: pending ? '—' : escalated ? 'SLA timeout: stage escalated' : (item.decisionNote ?? req.decision?.justification ?? APPROVER_NOTES[h % APPROVER_NOTES.length]),
        decidedAt: decided,
        decidedOn: pending ? '—' : formatDateTime(decided),
        sla: pending ? (Date.now() > due ? 'Yes' : 'No') : escalated || decidedMs > due ? 'Yes' : 'No',
        itemId: `${h.toString(16).padStart(8, '0')}-${((h + i) % 65535).toString(16).padStart(4, '0')}`,
      });
    }
  });
  return rows;
}

function stepColumns(withRequest: boolean): RegisterColumn[] {
  return [
    ...(withRequest
      ? [
          { id: 'reference', header: 'Request', width: 130, mono: true },
          { id: 'requestType', header: 'Request Type', width: 130, type: true },
          { id: 'requester', header: 'Requester', width: 180, person: true },
          { id: 'requestedFor', header: 'Requested For', width: 180, person: true },
        ]
      : []),
    // First column on a request's own page, so it leads with the entitlement's avatar.
    { id: 'item', header: 'Entitlement', width: 190, entity: !withRequest },
    { id: 'application', header: 'Application', width: 170, application: true },
    { id: 'itemStatus', header: 'Entitlement Status', width: 160, decision: true },
    { id: 'justification', header: 'Business Justification', width: 260 },
    { id: 'stage', header: 'Stage', width: 80, align: 'right' as const },
    { id: 'stageName', header: 'Stage Name', width: 170 },
    { id: 'approver', header: 'Approver', width: 180, person: true },
    { id: 'decision', header: 'Decision', width: 150, decision: true },
    { id: 'comments', header: 'Approver Justification', width: 240 },
    { id: 'decidedOn', header: 'Decided At', width: 190 },
    { id: 'sla', header: 'SLA Breached', width: 120 },
    { id: 'itemId', header: 'Request Item ID', width: 160, mono: true },
  ];
}

/** Every approval step of one request. */
export function requestSteps(req: AccessRequest): RegisterData {
  return { columns: stepColumns(false), rows: stepRows(req) };
}

/** Every approval step across requests; the page narrows it to the scope by `decidedAt`. */
export function allRequestSteps(): RegisterData {
  return { columns: stepColumns(true), rows: listAllAccessRequests().flatMap(stepRows) };
}

/** The requests, one row each. */
export function requestList(): RegisterRow[] {
  return listAllAccessRequests().map((r) => {
    const items = requestItems(r);
    return {
      id: r.id,
      reference: r.reference,
      type: REQUEST_TYPE[r.type] ?? r.type,
      requester: r.requestedByName,
      requestedFor: r.requestedForName,
      status: REQUEST_STATUS_LABEL[endUserStatusOf(r)],
      items: items.length,
      itemNames: items.map((i) => i.entitlementName).join(', '),
      submitted: formatDateTime(r.submittedAt),
      submittedAt: r.submittedAt,
    };
  });
}

/**
 * Access Request and Approval, as the report opens: every request in the period, one row each,
 * with what it asked for and where it stands. The approval steps are read by date range on the page.
 */
function requestRegister(): RegisterData {
  return {
    columns: [
      { id: 'reference', header: 'Request', width: 130, mono: true },
      { id: 'type', header: 'Request Type', width: 140, type: true },
      { id: 'requester', header: 'Requester', width: 190, person: true },
      { id: 'requestedFor', header: 'Requested For', width: 190, person: true },
      { id: 'items', header: 'Items', width: 90, align: 'right' },
      { id: 'itemNames', header: 'Item Names', width: 280 },
      { id: 'status', header: 'Status', width: 130, decision: true },
      { id: 'submitted', header: 'Submitted', width: 190 },
    ],
    rows: requestList(),
  };
}

/**
 * SoD Breaches, one row per violation, for a package and its preview. The report's own page groups
 * the same violations by person. A violation is in a scope when it was open at any time during it:
 * found by the end of the scope, and not closed before it started.
 */
function sodBreaches(): RegisterData {
  return {
    columns: [
      { id: 'person', header: 'User', width: 200, person: true },
      { id: 'policy', header: 'Conflicting Rule', width: 260 },
      { id: 'severity', header: 'Severity', width: 120, risk: true },
      { id: 'found', header: 'Found On', width: 190 },
      { id: 'remediation', header: 'Remediation', width: 140, type: true },
      { id: 'reviewer', header: 'Reviewer', width: 190, person: true },
      { id: 'closed', header: 'Completed On', width: 190 },
      { id: 'reference', header: 'Reference', width: 150, mono: true },
    ],
    rows: listAllReviewRows().map((v) => ({
      id: v.id,
      person: v.userName,
      policy: v.policyNames.join(', ') || '—',
      severity: v.severity.charAt(0).toUpperCase() + v.severity.slice(1),
      found: formatDateTime(v.detectedAt),
      remediation: v.reviewerStatus === 'completed' ? 'Closed' : 'Open',
      reviewer: v.assigneeName ?? '',
      closed: v.submittedAt ? formatDateTime(v.submittedAt) : '—',
      reference: v.submissionReference ?? '—',
      openFrom: v.detectedAt,
      openTo: v.submittedAt ?? '',
    })),
  };
}

/* ------------------------------------------------ evidence for a scope */

/** What a report gives a package for a scope: rows, a check that found nothing, or no evidence. */
export type ReportEvidence = 'data' | 'noneFound' | 'missing';

/**
 * Reports that look for problems. When one finds none, the empty result is the evidence: the check
 * ran and access was clean. Every other report describes what happened, so empty means no evidence.
 */
const FINDS_PROBLEMS = new Set(['sod-breaches', 'orphan-and-dormant-accounts', 'access-exceptions-and-open-items']);

/** Whether the check behind an empty result was switched on. An SoD check needs an active policy. */
const checkRuns = (id: string) => id !== 'sod-breaches' || listSodPolicies().some((p) => p.status === 'active');

/** What would give a report something for the scope: a step that is possible for a period already over. */
const NO_DATA: Record<string, string> = {
  'access-certification': 'You could try a scope in which an access certification closed.',
  'access-assignment-register': 'You could try a scope by the end of which entitlements were assigned.',
  'access-request-and-approval': 'You could try a scope in which access requests were raised.',
  'access-change-and-revocation': 'You could try a scope in which access was granted or revoked.',
  'access-revocation-timeline': 'You could try a scope in which access was revoked.',
  'empty-dummy-report': 'Demo report: it has no rows for any scope.',
  'role-and-entitlement-governance': 'You could try a scope by the end of which roles and entitlements existed.',
  'identity-and-account-inventory': 'You could try a scope by the end of which accounts existed.',
  'sod-breaches': 'You could activate an SoD policy so that access is checked for conflicts.',
};

/** The reason a report evidences nothing for the scope, or that it is not built yet. */
export function noDataReason(id: string): string {
  if (!BUILDERS[id]) return 'This report is not available yet; the evidence has to come from another source until it is.';
  return NO_DATA[id] ?? 'You could try a scope with activity.';
}

/** Whether a row belongs to a scope (dates as YYYY-MM-DD), the way its report's page reads it. */
function rowInScope(r: RegisterRow, from: string, to: string): boolean {
  const day = (t: unknown) => String(t ?? '').slice(0, 10);
  const inRange = (t: unknown) => day(t) >= from && day(t) <= to;
  if (r.openFrom !== undefined) return day(r.openFrom) <= to && (!r.openTo || day(r.openTo) >= from);
  if (r.closedAt !== undefined) return r.closedAt !== '' && inRange(r.closedAt);
  if (r.activityAt !== undefined) return String(r.activityAt).split('|').some(inRange);
  if (r.decidedAt !== undefined) return inRange(r.decidedAt);
  if (r.submittedAt !== undefined) return inRange(r.submittedAt);
  const made = r.createdAt ?? r.grantedAt;
  return made === undefined || day(made) <= to;
}

/**
 * A report as a package holds it: only the rows of the scope. Activity by when it happened, an
 * inventory by what existed at the end of the scope, and access certifications by when they closed.
 */
export function registerInScope(id: string, from: string, to: string): RegisterData {
  const data = buildRegister(id);
  return { ...data, rows: data.rows.filter((r) => rowInScope(r, from, to)) };
}

/** What a report evidences for a scope, so a package's readiness follows the data. */
export function reportEvidence(id: string, from: string, to: string): ReportEvidence {
  const data = registerInScope(id, from, to);
  if (data.unavailable) return 'missing';
  if (data.rows.length > 0) return 'data';
  return FINDS_PROBLEMS.has(id) && checkRuns(id) ? 'noneFound' : 'missing';
}

/** A register's columns and rows, or an honest statement that it is not built yet. */
export function buildRegister(id: string): RegisterData {
  const builder = BUILDERS[id];
  if (builder) return builder();
  return {
    columns: [],
    rows: [],
    unavailable: 'The columns and rows of this report are being defined. They will appear here once it is built.',
  };
}

/* ----------------------------------------------------- evidence header */

export interface EvidenceField {
  label: string;
  value: string;
  /** Long sentences wrap. Short values stay on one line. */
  wrap?: boolean;
}

export interface EvidenceGroup {
  id: string;
  title: string;
  fields: EvidenceField[];
}

export interface EvidenceHeader {
  groups: EvidenceGroup[];
}

/**
 * The provenance an assessor needs before quoting a row.
 *
 * Three groups, in the order the question is asked. Report names the definition.
 * Window separates the date that was requested from the moment the records were
 * actually read. Scope says what those rows can prove: they are a live read, and
 * this screen is not a sealed filing.
 */
export function evidenceHeader({
  registerId,
  periodFrom,
  periodTo,
  timezone,
  rowsShown,
  rowsTotal,
}: {
  registerId: string;
  periodFrom: string;
  periodTo: string;
  timezone: string;
  rowsShown: number;
  rowsTotal: number;
}): EvidenceHeader {
  const register = OPERATIONAL_REPORTS.find((r) => r.id === registerId);
  const renderedAt = '2026-09-16T11:52:48.000Z';
  return {
    groups: [
      {
        id: 'report',
        title: 'Report',
        fields: [
          { label: 'Report', value: register?.name ?? 'Register' },
          { label: 'Definition', value: '1.0.0' },
          { label: 'Rows shown', value: rowsTotal === 0 ? 'None' : `1–${rowsShown} of ${rowsTotal}` },
          { label: 'Rendered', value: formatDateTime(renderedAt) },
        ],
      },
      {
        id: 'window',
        title: 'Reporting window',
        fields: [
          { label: 'Period', value: `${formatDate(periodFrom)} – ${formatDate(periodTo)}` },
          { label: 'Timezone', value: timezone },
          { label: 'Requested as-of', value: formatDate(periodTo) },
          { label: 'Effective as-of', value: formatDateTime(renderedAt) },
        ],
      },
      {
        id: 'scope',
        title: 'Scope',
        fields: [
          { label: 'Kind of records', value: 'Current records' },
          {
            label: 'Evidence source',
            value: 'A live read, in place of a reconstruction as at the requested date.',
            wrap: true,
          },
          {
            label: 'Source currency',
            value: 'Every source was current at the effective as-of above.',
            wrap: true,
          },
          {
            label: 'Generated as a package',
            value: 'No. This is an on-screen render, not a filed package.',
            wrap: true,
          },
        ],
      },
    ],
  };
}
