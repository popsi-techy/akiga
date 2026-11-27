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

import { getAppAccountDetail, listAppAccounts } from '@/data/directory';
import { listCertifications } from '@/data/certifications';
import { formatDate, formatDateTime } from '@/lib/datetime';
import { OPERATIONAL_REPORTS, type ReportState } from '@/data/reports';

export interface RegisterColumn {
  id: string;
  header: string;
  width?: string | number;
  align?: 'left' | 'right';
  /** Renders as a state chip rather than as text. */
  state?: boolean;
  /** A person: round avatar beside the name. */
  person?: boolean;
  /** A risk band: a pill, with no status dot. */
  risk?: boolean;
  /** An account lifecycle status: a pill with a status dot. */
  status?: boolean;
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

function accessAssignments(): RegisterData {
  const rows: RegisterRow[] = [];
  for (const account of listAppAccounts()) {
    const detail = getAppAccountDetail(account.id);
    for (const e of detail?.entitlements ?? []) {
      rows.push({
        id: `${account.id}:${e.id}`,
        email: account.email,
        account: account.accountName,
        identity: account.identityName ?? '—',
        application: account.applicationName,
        entitlement: e.name,
        risk: riskBand(e.risk),
        status: account.orphan ? 'Orphaned' : 'Active',
      });
    }
  }
  return {
    columns: [
      { id: 'identity', header: 'Identity', width: '18%', person: true },
      { id: 'email', header: 'Email', width: '16%' },
      { id: 'account', header: 'Account', width: '13%' },
      { id: 'application', header: 'Application', width: '15%' },
      { id: 'entitlement', header: 'Entitlement', width: '16%' },
      { id: 'risk', header: 'Risk', width: '11%', risk: true },
      { id: 'status', header: 'Status', width: '11%', status: true },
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
      { id: 'name', header: 'Campaign', width: '30%' },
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
    })),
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
  'access-assignment-register': accessAssignments,
  'access-certification': certificationCampaigns,
};

/** A register's columns and rows, or an honest statement that it is not built yet. */
export function buildRegister(id: string): RegisterData {
  const builder = BUILDERS[id];
  if (builder) return builder();
  return {
    columns: [],
    rows: [],
    unavailable: 'This register is cataloged but not yet built.',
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
