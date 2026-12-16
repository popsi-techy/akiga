/**
 * IAM groups: groups in the identity provider (Microsoft Entra ID, Okta) that grant access to an
 * application discovered through it. Governing the group governs everyone it gives access to, so
 * the group links the accounts its members hold in that application.
 *
 * Prototype data, derived from the seeded app accounts so the linked accounts are real rows.
 */
import { listAppAccounts, type AppAccountRow } from '@/data/directory';
import { ENTRA_APP_ID } from '@/data/entra-accounts';
import { catalogApps } from '@/data/seed';

export type IamGroupStatus = 'active' | 'inactive';

export const IAM_GROUP_STATUS: Record<IamGroupStatus, { label: string; intent: 'success' | 'neutral' }> = {
  active: { label: 'Active', intent: 'success' },
  inactive: { label: 'Inactive', intent: 'neutral' },
};

export interface IamGroup {
  id: string;
  name: string;
  description: string;
  /** The identity provider the group lives in. */
  sourceId: string;
  sourceName: string;
  /** The application the group grants access to. */
  applicationId: string;
  applicationName: string;
  status: IamGroupStatus;
  /** Accounts the group's members hold in the application. */
  linkedAccounts: AppAccountRow[];
  updatedAt: string;
}

const SOURCES: Record<string, string> = { [ENTRA_APP_ID]: 'Microsoft Entra ID', 'app-okta': 'Okta' };

/** name, description, source, application, status, which of the app's accounts it links, last modified */
const PLAN: [string, string, string, string, IamGroupStatus, (i: number) => boolean, string][] = [
  ['SG-Salesforce-Sales', 'Sales users who get a Salesforce licence.', ENTRA_APP_ID, 'app-salesforce', 'active', (i) => i % 2 === 0, '2026-12-12T09:14:00.000Z'],
  ['SG-Salesforce-Admins', 'Salesforce system administrators.', ENTRA_APP_ID, 'app-salesforce', 'active', (i) => i === 1, '2026-12-08T15:40:00.000Z'],
  ['GitHub Engineering', 'Engineers with access to the company GitHub organisation.', 'app-okta', 'app-github', 'active', () => true, '2026-12-10T11:02:00.000Z'],
  ['GitHub Contractors', 'External contributors with time-boxed repository access.', 'app-okta', 'app-github', 'inactive', (i) => i % 3 === 2, '2026-11-21T08:30:00.000Z'],
  ['SG-Workday-All-Employees', 'Every employee, for Workday self-service.', ENTRA_APP_ID, 'app-workday', 'active', () => true, '2026-12-14T07:55:00.000Z'],
  ['SG-Workday-HR-Partners', 'HR business partners with Workday HR access.', ENTRA_APP_ID, 'app-workday', 'active', (i) => i % 3 === 0, '2026-12-02T13:20:00.000Z'],
  ['ServiceNow Fulfillers', 'IT staff who work ServiceNow tickets.', 'app-okta', 'app-servicenow', 'active', (i) => i % 2 === 1, '2026-12-11T16:45:00.000Z'],
  ['SG-NetSuite-Finance', 'Finance team with NetSuite access.', ENTRA_APP_ID, 'app-netsuite', 'active', () => true, '2026-12-05T10:10:00.000Z'],
  ['Jira Software Users', 'Everyone who uses Jira Software.', 'app-okta', 'app-jira', 'active', () => true, '2026-12-13T12:00:00.000Z'],
  ['Jira Admins (Legacy)', 'Former Jira administrators, kept until the migration ends.', 'app-okta', 'app-jira', 'inactive', () => false, '2026-10-30T09:00:00.000Z'],
];

export function listIamGroups(): IamGroup[] {
  const byApp = new Map<string, AppAccountRow[]>();
  for (const a of listAppAccounts()) byApp.set(a.applicationId, [...(byApp.get(a.applicationId) ?? []), a]);
  return PLAN.map(([name, description, sourceId, applicationId, status, takes, updatedAt], n) => {
    const accounts = byApp.get(applicationId) ?? [];
    return {
      id: `iam-group-${n + 1}`,
      name,
      description,
      sourceId,
      sourceName: SOURCES[sourceId] ?? sourceId,
      applicationId,
      applicationName: catalogApps.find((a) => a.id === applicationId)?.name ?? applicationId,
      status,
      linkedAccounts: accounts.filter((_, i) => takes(i)),
      updatedAt,
    };
  });
}

export function getIamGroup(id: string): IamGroup | null {
  return listIamGroups().find((g) => g.id === id) ?? null;
}
