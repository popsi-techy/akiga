/**
 * Seed data — the prototype's single, deterministic source of runtime data.
 *
 * Per the Product Knowledge Base sample-data strategy: one coherent fictional
 * organisation, deterministic (no Date.now()/Math.random() at module scope), and
 * sized to exercise real UI. Screens never read this directly — they go through
 * the service functions (e.g. `data/dashboard.ts`), which mirror the future
 * repository/API layer so a real backend can be swapped in without UI changes.
 */

import { daysBetween, demoToday, shiftDate } from './demo-dates';
import { directoryListApps, directoryListProfiles } from './application-directory-list';
import { entraAccountsFor } from './entra-accounts';
import { GITHUB_FILE_ENTITLEMENTS } from './app-resources';

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type Tone = 'brand' | 'info' | 'success' | 'warning' | 'danger' | 'neutral';

/** Org-wide counts surfaced as dashboard KPIs. */
export const orgStats = {
  applications: 234,
  identities: 3413,
  entitlements: 34123,
  orphanAccounts: 32,
};

export interface SeedIdentity {
  id: string;
  name: string;
  title: string;
  app: string;
}

export const identities: SeedIdentity[] = [
  { id: 'u-scott', name: 'Scott William', title: 'SDE 1', app: 'WordPress' },
  { id: 'u-jessica', name: 'Jessica Liu', title: 'UX Designer', app: 'Figma' },
  { id: 'u-mohammed', name: 'Mohammed Ali', title: 'Product Manager', app: 'Trello' },
  { id: 'u-ananya', name: 'Ananya Patel', title: 'Data Scientist', app: 'Python' },
  { id: 'u-bob', name: 'Bob Smith', title: 'Finance Analyst', app: 'NetSuite' },
  { id: 'u-grace', name: 'Grace Lee', title: 'Support Lead', app: 'Zendesk' },
  { id: 'u-emily', name: 'Emily Davis', title: 'HR Manager', app: 'Workday' },
  { id: 'u-daniel', name: 'Daniel White', title: 'Sales Rep', app: 'Salesforce' },
];

export type CertDue = { tone: Extract<Tone, 'danger' | 'warning'>; label: string } | { date: string };
export interface SeedCertCampaign {
  id: string;
  name: string;
  scope: string;
  due: CertDue;
}

export const certificationCampaigns: SeedCertCampaign[] = [
  { id: 'c-fin', name: 'Quarterly Finance Review', scope: 'Financial data', due: { tone: 'danger', label: 'Expiring in 4 Hrs' } },
  { id: 'c-eng', name: 'Yearly Engineering Review', scope: 'Engineering access', due: { tone: 'warning', label: 'Expiring Tomorrow' } },
  { id: 'c-design', name: 'Quarterly Design Review', scope: 'Design team access', due: { date: '2026-10-24' } },
  { id: 'c-legal', name: 'Legal Review', scope: 'Legal team access', due: { date: '2026-10-24' } },
];

/** Access-certification status breakdown (donut). */
export const certificationStatus = { completed: 1180, inProgress: 520, readyToLaunch: 460, others: 240 };

/** SoD policy state breakdown (donut). */
export const sodPolicyStatus = { active: 86, draft: 20, violations: 12 };

export interface SeedSodPolicy {
  id: string;
  name: string;
  area: string;
  count: number;
}

export const highRiskSodPolicies: SeedSodPolicy[] = [
  { id: 's-grafana', name: 'Grafana Write + Delete', area: 'Observability access', count: 23 },
  { id: 's-bitbucket', name: 'BitBucket Write + Delete', area: 'Source control', count: 19 },
  { id: 's-aws', name: 'AWS Admin + Billing', area: 'Cloud infrastructure', count: 14 },
];

/** The current user's pending work — drives dashboard + nav badges. */
export const myWork = { approvals: 7, reviews: 12, requests: 3, reviewRequests: 6 };

/* ------------------------------------------------------------------ *
 * Emergency Access module
 * ------------------------------------------------------------------ */
export type EAStatus = 'draft' | 'active';

export interface SeedEmergencyAccess {
  id: string;
  name: string;
  initial: string;
  description: string;
  status: EAStatus;
  riskLevel?: RiskLevel;
  riskScore?: number;
  activeUsers?: number;
  maxDurationHrs: number;
  maxConcurrent: number;
  maxRequestsPerDay: number;
  cooldownHrs: number;
  /** ISO instants. Formatted for display at the call site — always in UTC. */
  createdOn: string;
  updatedOn: string;
}

export const emergencyAccessList: SeedEmergencyAccess[] = [
  { id: 'ea-bitbucket-prod', name: 'Bitbucket Production Env', initial: 'B', description: 'Break-glass access to the Bitbucket production environment.', status: 'draft', maxDurationHrs: 24, maxConcurrent: 24, maxRequestsPerDay: 5, cooldownHrs: 2, createdOn: '2026-04-20T14:32:00.000Z', updatedOn: '2026-04-20T14:32:00.000Z' },
  { id: 'ea-github-staging', name: 'GitHub Staging Env', initial: 'G', description: 'Emergency access to GitHub staging.', status: 'active', riskLevel: 'critical', riskScore: 94, activeUsers: 48, maxDurationHrs: 24, maxConcurrent: 24, maxRequestsPerDay: 5, cooldownHrs: 2, createdOn: '2026-04-18T09:15:00.000Z', updatedOn: '2026-04-20T16:48:00.000Z' },
  { id: 'ea-docker-local', name: 'Docker Localhost Setup', initial: 'D', description: 'Local Docker break-glass configuration.', status: 'draft', maxDurationHrs: 12, maxConcurrent: 10, maxRequestsPerDay: 3, cooldownHrs: 1, createdOn: '2026-04-19T11:05:00.000Z', updatedOn: '2026-04-19T11:05:00.000Z' },
  { id: 'ea-azure-dev', name: 'Azure Dev Environment', initial: 'A', description: 'Emergency access to the Azure development subscription.', status: 'active', riskLevel: 'critical', riskScore: 91, activeUsers: 60, maxDurationHrs: 24, maxConcurrent: 24, maxRequestsPerDay: 5, cooldownHrs: 2, createdOn: '2026-04-15T08:40:00.000Z', updatedOn: '2026-04-20T13:22:00.000Z' },
  { id: 'ea-gitlab-test', name: 'GitLab Testing Env', initial: 'G', description: 'Break-glass access to GitLab testing.', status: 'active', riskLevel: 'high', riskScore: 74, activeUsers: 36, maxDurationHrs: 24, maxConcurrent: 20, maxRequestsPerDay: 5, cooldownHrs: 2, createdOn: '2026-04-14T15:10:00.000Z', updatedOn: '2026-04-20T10:05:00.000Z' },
  { id: 'ea-aws-qa', name: 'AWS QA Environment', initial: 'A', description: 'Emergency access to the AWS QA account.', status: 'active', riskLevel: 'high', riskScore: 66, activeUsers: 24, maxDurationHrs: 24, maxConcurrent: 20, maxRequestsPerDay: 5, cooldownHrs: 2, createdOn: '2026-04-12T07:55:00.000Z', updatedOn: '2026-04-20T18:30:00.000Z' },
  { id: 'ea-salesforce', name: 'Emergency Access Salesforce', initial: 'A', description: 'Emergency access for salesforce', status: 'active', riskLevel: 'critical', riskScore: 94, activeUsers: 24, maxDurationHrs: 24, maxConcurrent: 24, maxRequestsPerDay: 5, cooldownHrs: 2, createdOn: '2026-04-20T09:02:00.000Z', updatedOn: '2026-04-20T20:14:00.000Z' },
  { id: 'ea-bitbucket-prod-2', name: 'Bitbucket Production Env', initial: 'B', description: 'Secondary break-glass access to Bitbucket production.', status: 'active', riskLevel: 'medium', riskScore: 48, activeUsers: 12, maxDurationHrs: 24, maxConcurrent: 24, maxRequestsPerDay: 5, cooldownHrs: 2, createdOn: '2026-04-10T12:20:00.000Z', updatedOn: '2026-04-20T11:47:00.000Z' },
];

/** Sessions shown on an emergency-access detail (reference seed identities). */
export interface SeedEASession {
  identityId: string;
  ongoing: boolean;
  when: string;
}
export const emergencySessions: SeedEASession[] = [
  { identityId: 'u-scott', ongoing: true, when: 'Ongoing · Ends in 4 hrs' },
  { identityId: 'u-jessica', ongoing: false, when: 'Ended Aug 16, 2026 12:09 PM' },
  { identityId: 'u-mohammed', ongoing: false, when: 'Ended Aug 16, 2026 12:09 PM' },
  { identityId: 'u-ananya', ongoing: false, when: 'Ended Aug 16, 2026 12:09 PM' },
];
export const emergencySessionsTotal = 24;

/* ------------------------------------------------------------------ *
 * Directory — canonical domain entities (User Identity is the primary
 * representation of a person; App Accounts link identities to applications).
 * ------------------------------------------------------------------ */
export type IdentityStatus =
  | 'active'
  | 'inactive'
  | 'leaver-pending'
  | 'terminated'
  /** External only — imported, but nobody here has claimed them yet. */
  | 'pending-sponsor'
  /** External only — a sponsor is named; access is not live until they approve. */
  | 'pending-approval'
  /** External only — onboarded, but access is temporarily paused by the sponsor. */
  | 'suspended';

/** The kind of outsider an external identity is — shown as the Type chip. */
export type ExternalType = 'vendor' | 'contractor' | 'partner' | 'auditor';

/**
 * Where a person sits relative to the organisation.
 *
 * `internal` is on the payroll; `external` is everyone else who holds access —
 * contractors, vendor engineers, partner staff, auditors. The distinction is not
 * cosmetic: an external identity carries a sponsor and an end date, is excluded
 * from birthright access by default, and is the population a reviewer is asked
 * about first, because it is the one that leaves without an HR event to notice.
 */
export type IdentityKind = 'internal' | 'external';

export interface SeedUserIdentity {
  id: string;
  name: string;
  email: string;
  jobTitle: string;
  department: string;
  status: IdentityStatus;
  kind: IdentityKind;
  /** External only — the company they come from, and who sponsors them here. */
  organization?: string;
  sponsorId?: string;
  /** External only — vendor, contractor, partner or auditor. */
  externalType?: ExternalType;
  /** External only — the application they were onboarded through. */
  sourceApplicationId?: string;
  /** External only — ISO date the access begins (contract start). */
  accessStartsOn?: string;
  /** External only — ISO date the access is due to end. */
  accessEndsOn?: string;
  /** When this record last changed — ISO instant. */
  updatedAt?: string;
}

/** External access dates are written against August 18, 2026 and move with today. */
const externalDate = (iso: string) => shiftDate(iso, daysBetween('2026-08-18', demoToday()));

/** The canonical people directory. Owners/reviewers everywhere reference these. */
export const userIdentities: SeedUserIdentity[] = [
  // No job title or department yet — the HR feed has not filled them in, so lists show a dash.
  { id: 'o-liam', name: 'Liam Turner', email: 'liam.turner@acme.com', jobTitle: '', department: '', status: 'active', kind: 'internal', updatedAt: '2026-08-17T10:24:00.000Z' },
  { id: 'o-marcus', name: 'Marcus Lee', email: 'marcus.lee@acme.com', jobTitle: 'IT Administrator', department: 'IT', status: 'active', kind: 'internal', updatedAt: '2026-08-15T08:40:00.000Z' },
  { id: 'o-frank', name: 'Frank Wilson', email: 'frank.wilson@acme.com', jobTitle: 'DevOps Engineer', department: 'Engineering', status: 'active', kind: 'internal', updatedAt: '2026-08-14T13:05:00.000Z' },
  { id: 'o-priya', name: 'Priya Sharma', email: 'priya.sharma@acme.com', jobTitle: 'Engineering Manager', department: 'Engineering', status: 'active', kind: 'internal', updatedAt: '2026-08-12T09:30:00.000Z' },
  { id: 'o-bob', name: 'Bob Smith', email: 'bob.smith@acme.com', jobTitle: 'Finance Analyst', department: 'Finance', status: 'active', kind: 'internal', updatedAt: '2026-08-11T16:12:00.000Z' },
  { id: 'o-nathan', name: 'Nathan Green', email: 'nathan.green@acme.com', jobTitle: 'Data Engineer', department: 'Data', status: 'active', kind: 'internal', updatedAt: '2026-08-09T11:48:00.000Z' },
  { id: 'o-catherine', name: 'Catherine Brown', email: 'catherine.brown@acme.com', jobTitle: 'Security Analyst', department: 'Security', status: 'active', kind: 'internal', updatedAt: '2026-08-07T07:55:00.000Z' },
  { id: 'o-hana', name: 'Hana Kim', email: 'hana.kim@acme.com', jobTitle: 'Finance Manager', department: 'Finance', status: 'active', kind: 'internal', updatedAt: '2026-08-05T14:20:00.000Z' },
  { id: 'o-henry', name: 'Henry Taylor', email: 'henry.taylor@acme.com', jobTitle: 'Application Owner', department: 'IT', status: 'active', kind: 'internal', updatedAt: '2026-08-02T10:02:00.000Z' },
  { id: 'o-grace', name: 'Grace Lee', email: 'grace.lee@acme.com', jobTitle: 'Support Lead', department: 'Customer Support', status: 'active', kind: 'internal', updatedAt: '2026-07-30T15:36:00.000Z' },
  { id: 'o-emily', name: 'Emily Davis', email: 'emily.davis@acme.com', jobTitle: 'HR Manager', department: 'People', status: 'active', kind: 'internal', updatedAt: '2026-07-27T09:14:00.000Z' },
  { id: 'o-olivia', name: 'Olivia Martin', email: 'olivia.martin@acme.com', jobTitle: 'Compliance Officer', department: 'Compliance', status: 'inactive', kind: 'internal', updatedAt: '2026-07-23T12:45:00.000Z' },
  { id: 'o-sofia', name: 'Sofia Rossi', email: 'sofia.rossi@acme.com', jobTitle: 'Product Manager', department: 'Product', status: 'active', kind: 'internal', updatedAt: '2026-07-19T08:28:00.000Z' },
  { id: 'o-daniel', name: 'Daniel White', email: 'daniel.white@acme.com', jobTitle: 'Sales Representative', department: 'Sales', status: 'inactive', kind: 'internal', updatedAt: '2026-07-15T17:03:00.000Z' },
  // ---- external identities ----------------------------------------------
  // Not on the payroll, so nothing in the HR feed will announce their leaving.
  // Each carries the organisation it comes from, an internal sponsor, and the date
  // its access is due to end — the three fields that make an external reviewable.
  { id: 'x-arjun', name: 'Arjun Nair', email: 'arjun.nair@northwind-consulting.com', jobTitle: 'Integration Consultant', department: 'IT', status: 'active', kind: 'external', organization: 'Northwind Consulting', externalType: 'vendor', sourceApplicationId: 'app-servicenow', sponsorId: 'o-marcus', accessStartsOn: externalDate('2026-03-30'), accessEndsOn: externalDate('2026-09-30'), updatedAt: '2026-08-12T09:18:00.000Z' },
  { id: 'x-mei', name: 'Mei Chen', email: 'mei.chen@brightpath.io', jobTitle: 'Data Migration Engineer', department: 'Data', status: 'active', kind: 'external', organization: 'Brightpath', externalType: 'vendor', sourceApplicationId: 'app-snowflake', sponsorId: 'o-nathan', accessStartsOn: externalDate('2026-04-15'), accessEndsOn: externalDate('2026-10-15'), updatedAt: '2026-08-04T14:02:00.000Z' },
  { id: 'x-tomas', name: 'Tomas Blum', email: 'tomas.blum@ledgerwise.eu', jobTitle: 'External Auditor', department: 'Compliance', status: 'active', kind: 'external', organization: 'Ledgerwise', externalType: 'auditor', sourceApplicationId: 'app-sap', sponsorId: 'o-olivia', accessStartsOn: externalDate('2026-02-01'), accessEndsOn: externalDate('2026-08-31'), updatedAt: '2026-07-22T11:40:00.000Z' },
  // Onboarded, but the sponsor has paused access — the Suspended state.
  { id: 'x-fatima', name: 'Fatima Zahra', email: 'fatima.zahra@northwind-consulting.com', jobTitle: 'Change Manager', department: 'IT', status: 'suspended', kind: 'external', organization: 'Northwind Consulting', externalType: 'contractor', sourceApplicationId: 'app-servicenow', sponsorId: 'o-henry', accessStartsOn: externalDate('2026-06-01'), accessEndsOn: externalDate('2026-12-01'), updatedAt: '2026-08-01T08:10:00.000Z' },
  // Expired but still enabled — the case the list exists to surface.
  { id: 'x-viktor', name: 'Viktor Sorel', email: 'viktor.sorel@brightpath.io', jobTitle: 'QA Contractor', department: 'Engineering', status: 'active', kind: 'external', organization: 'Brightpath', externalType: 'contractor', sourceApplicationId: 'app-github', sponsorId: 'o-priya', accessStartsOn: externalDate('2026-01-31'), accessEndsOn: externalDate('2026-07-31'), updatedAt: '2026-08-18T07:05:00.000Z' },
  { id: 'x-lena', name: 'Lena Vogt', email: 'lena.vogt@partnerhub.de', jobTitle: 'Partner Support Agent', department: 'Customer Support', status: 'inactive', kind: 'external', organization: 'PartnerHub', externalType: 'partner', sourceApplicationId: 'app-salesforce', sponsorId: 'o-grace', accessStartsOn: externalDate('2026-01-01'), accessEndsOn: externalDate('2026-06-30'), updatedAt: '2026-07-01T16:22:00.000Z' },
  // Fetched, but nobody here has claimed them — the list's "Add sponsor" case.
  { id: 'x-jonas', name: 'Jonas Berg', email: 'jonas.berg@apex-partners.no', jobTitle: 'Platform Consultant', department: 'IT', status: 'pending-sponsor', kind: 'external', organization: 'Apex Partners', externalType: 'partner', sourceApplicationId: 'app-okta', accessStartsOn: externalDate('2026-05-30'), accessEndsOn: externalDate('2026-11-30'), updatedAt: '2026-09-16T10:04:00.000Z' },
  // A sponsor is named; they have not approved the access yet.
  { id: 'x-nina', name: 'Nina Okonkwo', email: 'nina.okonkwo@brightpath.io', jobTitle: 'Security Assessor', department: 'Security', status: 'pending-approval', kind: 'external', organization: 'Brightpath', externalType: 'auditor', sourceApplicationId: 'app-aws', sponsorId: 'o-catherine', accessStartsOn: externalDate('2026-04-30'), accessEndsOn: externalDate('2026-10-31'), updatedAt: '2026-09-14T13:51:00.000Z' },
  { id: 'x-rafael', name: 'Rafael Costa', email: 'rafael.costa@northwind-consulting.com', jobTitle: 'Network Engineer', department: 'IT', status: 'pending-approval', kind: 'external', organization: 'Northwind Consulting', externalType: 'contractor', sourceApplicationId: 'app-aws', sponsorId: 'o-marcus', accessStartsOn: externalDate('2026-05-15'), accessEndsOn: externalDate('2026-11-15'), updatedAt: '2026-09-15T09:20:00.000Z' },
];

/** Owners assignable to an emergency access — a projection of the workforce. */
export interface SeedEAOwner {
  id: string;
  name: string;
  email: string;
}
const toOwner = (u: SeedUserIdentity): SeedEAOwner => ({ id: u.id, name: u.name, email: u.email });
export const emergencyOwners: SeedEAOwner[] = userIdentities.slice(0, 8).map(toOwner);
export const emergencyGovernanceTeamsCount = 4;

/**
 * Approval Policy seed — used only to prime an empty localStorage store on first
 * visit (the service owns persistence). A handful of mixed Active/Draft rows.
 * Builder trees start empty; users author them in the builder (M3+).
 */
export const approvalPolicySeed: import('./automation-types').ApprovalPolicy[] = [
  { id: 'ap-joiner-access', policyName: 'Joiner Access Approval', description: 'Standard approval for new-joiner access requests.', status: 'active', root: [], createdAt: '2026-02-11T09:00:00.000Z', updatedAt: '2026-06-30T14:20:00.000Z' },
  { id: 'ap-privileged', policyName: 'Privileged Access Review', description: 'Multi-level approval for privileged entitlements.', status: 'active', root: [], createdAt: '2026-03-04T10:30:00.000Z', updatedAt: '2026-06-18T11:05:00.000Z' },
  { id: 'ap-finance-apps', policyName: 'Finance Applications', description: 'Approval routing for finance-system access.', status: 'active', root: [], createdAt: '2026-01-22T08:15:00.000Z', updatedAt: '2026-05-27T16:40:00.000Z' },
  { id: 'ap-contractor', policyName: 'Contractor Onboarding', description: 'Time-boxed approval flow for contractors.', status: 'draft', root: [], createdAt: '2026-05-09T13:00:00.000Z', updatedAt: '2026-05-09T13:00:00.000Z' },
  { id: 'ap-saas-selfserve', policyName: 'SaaS Self-Service', description: 'Lightweight approval for low-risk SaaS apps.', status: 'draft', root: [], createdAt: '2026-06-12T09:45:00.000Z', updatedAt: '2026-06-15T10:10:00.000Z' },
  { id: 'ap-legacy-vpn', policyName: 'Legacy VPN Access', description: 'Retired approval flow for the old VPN; kept for audit.', status: 'inactive', root: [], createdAt: '2025-09-02T09:00:00.000Z', updatedAt: '2026-03-18T15:20:00.000Z' },
  { id: 'ap-emergency', policyName: 'Emergency Break-Glass', description: 'Expedited single-approver path for emergencies.', status: 'active', root: [], createdAt: '2026-04-01T07:20:00.000Z', updatedAt: '2026-06-02T09:00:00.000Z' },
];

/** Application + entitlement catalog — selectable in Assign Resources and the Directory.
    `ownerIds` reference workforce identities (see `userIdentities`). */
/**
 * How each application is *connected*, as opposed to what it contains.
 *
 * Kept beside `catalogApps` rather than inside it: the catalog entry is about
 * access (entitlements, owners) and these are integration facts — how we found
 * the app, whether we are cleared to manage it, and whether we push changes back.
 * They also change on a different cadence, from the connector rather than from
 * governance.
 */
export type AppDiscoverySource = 'IAM' | 'Direct' | 'PAM';
export type AppAuthorizationStatus = 'authorized' | 'pending';
export type AppExternalProvisioning = 'enabled' | 'disabled';
export type AppProvisioningType = 'manual' | 'auto';

export interface AppProfile {
  /**
   * The connector the instance was created from — Salesforce, Okta, AWS.
   *
   * Not a category (CRM, ERP): when the add-application flow lands, the user
   * picks a type from the application-type catalog and then types the *name* this
   * instance carries through IGA. Two Salesforce tenants therefore share one
   * type and differ by name. Every seeded app is currently named after its own
   * connector, so today the two columns read alike.
   */
  appType: string;
  discoverySource: AppDiscoverySource;
  authorizationStatus: AppAuthorizationStatus;
  externalProvisioning: AppExternalProvisioning;
  provisioningType: AppProvisioningType;
}

export const appProfiles: Record<string, AppProfile> = {
  ...directoryListProfiles,
  'app-okta': { appType: 'Okta', discoverySource: 'Direct', authorizationStatus: 'authorized', externalProvisioning: 'enabled', provisioningType: 'auto' },
  'app-salesforce': { appType: 'Salesforce', discoverySource: 'IAM', authorizationStatus: 'authorized', externalProvisioning: 'enabled', provisioningType: 'auto' },
  'app-github': { appType: 'GitHub', discoverySource: 'IAM', authorizationStatus: 'authorized', externalProvisioning: 'enabled', provisioningType: 'manual' },
  'app-aws': { appType: 'AWS', discoverySource: 'Direct', authorizationStatus: 'authorized', externalProvisioning: 'enabled', provisioningType: 'auto' },
  'app-sap': { appType: 'SAP', discoverySource: 'Direct', authorizationStatus: 'pending', externalProvisioning: 'disabled', provisioningType: 'manual' },
  'app-workday': { appType: 'Workday', discoverySource: 'IAM', authorizationStatus: 'authorized', externalProvisioning: 'enabled', provisioningType: 'auto' },
  'app-servicenow': { appType: 'ServiceNow', discoverySource: 'IAM', authorizationStatus: 'authorized', externalProvisioning: 'disabled', provisioningType: 'manual' },
  'app-snowflake': { appType: 'Snowflake', discoverySource: 'Direct', authorizationStatus: 'pending', externalProvisioning: 'disabled', provisioningType: 'manual' },
  'app-netsuite': { appType: 'NetSuite', discoverySource: 'IAM', authorizationStatus: 'authorized', externalProvisioning: 'enabled', provisioningType: 'auto' },
  'app-zoho-crm': { appType: 'Zoho CRM', discoverySource: 'Direct', authorizationStatus: 'authorized', externalProvisioning: 'enabled', provisioningType: 'auto' },
  'app-jira': { appType: 'Jira', discoverySource: 'IAM', authorizationStatus: 'authorized', externalProvisioning: 'enabled', provisioningType: 'manual' },
  // Not in the connector catalog. A system IGA does not recognise is a custom
  // app, never an unknown type.
  'app-cms': { appType: 'Custom app', discoverySource: 'Direct', authorizationStatus: 'pending', externalProvisioning: 'disabled', provisioningType: 'manual' },
  // Test fixture for out-of-band detection set up on the connection's fetch events (Manage
  // Connections), with a full set of accounts, connections, syncs and detected changes.
  'app-oob-test': { appType: 'Custom app', discoverySource: 'Direct', authorizationStatus: 'authorized', externalProvisioning: 'enabled', provisioningType: 'auto' },
};

/**
 * Falls back rather than throwing, so a newly-seeded app still lists.
 * The type is Custom app: every application is a catalog type or a custom one.
 */
export const appProfileFor = (id: string): AppProfile =>
  appProfiles[id] ?? { appType: 'Custom app', discoverySource: 'Direct', authorizationStatus: 'pending', externalProvisioning: 'disabled', provisioningType: 'manual' };

/**
 * Snowflake database roles: 10 databases x 25 schemas x 4 privileges = 1,000 roles, all granted to
 * SYSADMIN. The large case for linked entitlements: one parent with a thousand children, as a real
 * Snowflake role hierarchy has. Ids are stable (`ent-flake-db-<n>`), so links can point at them.
 */
export const SNOWFLAKE_DB_ROLES: { id: string; name: string; description: string; risk: number; ownerIds: string[] }[] = (() => {
  const dbs = ['ANALYTICS', 'FINANCE', 'SALES', 'MARKETING', 'HR', 'PRODUCT', 'SUPPORT', 'OPS', 'RISK', 'LEGAL'];
  const layers = ['RAW', 'STAGING', 'CURATED', 'REPORTING', 'SANDBOX'];
  const regions = ['CORE', 'US', 'EU', 'APAC', 'ARCHIVE'];
  const privs: { name: string; verb: string; base: number }[] = [
    { name: 'USAGE', verb: 'Use', base: 10 },
    { name: 'READ', verb: 'Read', base: 20 },
    { name: 'WRITE', verb: 'Write to', base: 46 },
    { name: 'OWNER', verb: 'Own', base: 70 },
  ];
  const out: { id: string; name: string; description: string; risk: number; ownerIds: string[] }[] = [];
  let n = 0;
  for (const db of dbs)
    for (const layer of layers)
      for (const region of regions)
        for (const p of privs) {
          // Sensitive databases score higher; the spread keeps a few Critical ones in a thousand.
          const bump = (db === 'FINANCE' || db === 'HR' || db === 'RISK' ? 8 : 0) + ((n * 7) % 9);
          out.push({
            id: `ent-flake-db-${n}`,
            name: `${db}_${layer}_${region}_${p.name}`,
            description: `${p.verb} the ${layer.toLowerCase()} ${region.toLowerCase()} schema of the ${db.toLowerCase()} database.`,
            risk: Math.min(96, p.base + bump),
            ownerIds: ['o-nathan'],
          });
          n++;
        }
  return out;
})();

const integrationCatalogApps: { id: string; name: string; description: string; ownerIds: string[]; entitlements: { id: string; name: string; description: string; risk: number; ownerIds: string[] }[] }[] = [
  { id: 'app-okta', name: 'Okta', description: 'Workforce identity & single sign-on.', ownerIds: ['o-marcus', 'o-henry'], entitlements: [
    { id: 'ent-okta-admin', name: 'Super Admin', description: 'Full tenant administration and user management.', risk: 88, ownerIds: ['o-marcus'] },
    { id: 'ent-okta-ro', name: 'Read-only Admin', description: 'View-only access to admin console.', risk: 32, ownerIds: ['o-henry'] },
    { id: 'ent-okta-user', name: 'Standard User', description: 'Standard sign-in access for end users.', risk: 8, ownerIds: ['o-henry'] },
    // The Okta admin hierarchy: Super Admin and Organization Admin each give narrower admin roles.
    { id: 'ent-okta-org-admin', name: 'Organization Admin', description: 'Manages users, groups and org settings.', risk: 72, ownerIds: ['o-marcus'] },
    { id: 'ent-okta-app-admin', name: 'Application Admin', description: 'Creates and configures app integrations.', risk: 60, ownerIds: ['o-marcus'] },
    { id: 'ent-okta-group-admin', name: 'Group Admin', description: 'Manages group membership and group rules.', risk: 48, ownerIds: ['o-henry'] },
    { id: 'ent-okta-helpdesk', name: 'Help Desk Admin', description: 'Resets passwords and MFA factors.', risk: 40, ownerIds: ['o-henry'] },
    { id: 'ent-okta-report-admin', name: 'Report Admin', description: 'Views reports and the system log.', risk: 22, ownerIds: ['o-henry'] },
    // Demo fixture: the entitlement whose App Accounts tab compares three ways
    // of revealing an account's details. Held by a deliberate spread — orphan,
    // no email, long name — so each variation is judged against awkward rows
    // rather than tidy ones.
    { id: 'ent-testent', name: 'testent', description: 'Test entitlement used to compare account-detail interactions.', risk: 45, ownerIds: ['o-henry'] },
  ] },
  { id: 'app-salesforce', name: 'Salesforce', description: 'CRM for sales, service, and marketing teams.', ownerIds: ['o-bob', 'o-henry'], entitlements: [
    { id: 'ent-sf-admin', name: 'System Administrator', description: 'Manage org configuration, users, and data.', risk: 84, ownerIds: ['o-bob'] },
    { id: 'ent-sf-sales', name: 'Sales User', description: 'Access leads, opportunities, and accounts.', risk: 40, ownerIds: ['o-bob'] },
    { id: 'ent-sf-service', name: 'Service Cloud User', description: 'Handle cases and service console.', risk: 38, ownerIds: ['o-henry'] },
    // Salesforce permission sets that nest into each other: the seeded deep hierarchy for nested
    // entitlements (links in `entitlement-links.ts`). Five levels deep, with diamonds and shared children.
    { id: 'ent-sf-modify-all', name: 'Modify All Data', description: 'Create, edit and delete every record in the org.', risk: 92, ownerIds: ['o-bob'] },
    { id: 'ent-sf-view-all', name: 'View All Data', description: 'Read every record in the org, regardless of sharing.', risk: 70, ownerIds: ['o-bob'] },
    { id: 'ent-sf-api', name: 'API Enabled', description: 'Call the Salesforce APIs with this user.', risk: 55, ownerIds: ['o-bob'] },
    { id: 'ent-sf-mfa', name: 'MFA Enforced Login', description: 'Multi-factor authentication required at every sign-in.', risk: 5, ownerIds: ['o-henry'] },
    { id: 'ent-sf-dc-admin', name: 'Data Cloud Admin', description: 'Administer Data Cloud setup, data streams and identity resolution.', risk: 82, ownerIds: ['o-bob'] },
    { id: 'ent-sf-dc-architect', name: 'Data Cloud Architect', description: 'Design data models, mappings and calculated insights.', risk: 64, ownerIds: ['o-bob'] },
    { id: 'ent-sf-dc-specialist', name: 'Data Cloud Data Aware Specialist', description: 'Build segments and activations on governed data.', risk: 48, ownerIds: ['o-henry'] },
    { id: 'ent-sf-dc-user', name: 'Data Cloud User', description: 'View Data Cloud data and segment results.', risk: 26, ownerIds: ['o-henry'] },
    { id: 'ent-sf-dcm-admin', name: 'Data Cloud for Marketing Admin', description: 'Administer Data Cloud features for Marketing Cloud.', risk: 74, ownerIds: ['o-bob'] },
    { id: 'ent-sf-dcm-manager', name: 'Data Cloud for Marketing Manager', description: 'Manage marketing segments, journeys and their data.', risk: 58, ownerIds: ['o-henry'] },
    { id: 'ent-sf-dcm-specialist', name: 'Data Cloud for Marketing Specialist', description: 'Build and publish marketing segments.', risk: 42, ownerIds: ['o-henry'] },
    { id: 'ent-sf-dcm-data-aware', name: 'Data Cloud for Marketing Data Aware Specialist', description: 'Work with marketing data under data-space restrictions.', risk: 36, ownerIds: ['o-henry'] },
    { id: 'ent-sf-mc-admin', name: 'Marketing Cloud Admin', description: 'Administer Marketing Cloud business units and users.', risk: 78, ownerIds: ['o-bob'] },
    { id: 'ent-sf-mc-user', name: 'Marketing Cloud User', description: 'Send emails and run journeys in Marketing Cloud.', risk: 30, ownerIds: ['o-henry'] },
    { id: 'ent-sf-report-builder', name: 'Report Builder', description: 'Create and edit reports and dashboards.', risk: 34, ownerIds: ['o-henry'] },
    { id: 'ent-sf-report-viewer', name: 'Report Viewer', description: 'Run reports and view dashboards.', risk: 14, ownerIds: ['o-henry'] },
    { id: 'ent-sf-cpq-admin', name: 'CPQ Admin', description: 'Configure products, price rules and quote templates.', risk: 66, ownerIds: ['o-bob'] },
    { id: 'ent-sf-cpq-user', name: 'CPQ User', description: 'Build quotes from the product catalog.', risk: 28, ownerIds: ['o-bob'] },
    { id: 'ent-sf-chatter', name: 'Chatter Free User', description: 'Collaborate in Chatter without CRM data access.', risk: 6, ownerIds: ['o-henry'] },
    { id: 'ent-sf-org-owner', name: 'Org Owner', description: 'Full control of the org, including billing, licenses and administration.', risk: 95, ownerIds: ['o-bob'] },
    { id: 'ent-sf-login-as', name: 'Login As Any User', description: 'Sign in as any user in the org to troubleshoot their access.', risk: 80, ownerIds: ['o-bob'] },
    { id: 'ent-sf-audit-trail', name: 'View Setup Audit Trail', description: 'Read the log of every configuration change in the org.', risk: 20, ownerIds: ['o-henry'] },
    // Hana's account holds about 40 of these, so every Granted By and link case shows at once.
    { id: 'ent-sf-flow-admin', name: 'Manage Flows', description: 'Build and activate record-triggered and scheduled flows.', risk: 62, ownerIds: ['o-bob'] },
    { id: 'ent-sf-experience', name: 'Experience Cloud Admin', description: 'Administer partner and customer portals.', risk: 64, ownerIds: ['o-bob'] },
    { id: 'ent-sf-billing', name: 'Revenue Cloud Billing', description: 'Generate invoices and post payments.', risk: 52, ownerIds: ['o-henry'] },
    { id: 'ent-sf-apex-author', name: 'Author Apex', description: 'Write and change Apex classes and triggers.', risk: 76, ownerIds: ['o-bob'] },
    { id: 'ent-sf-deploy', name: 'Deploy Change Sets', description: 'Deploy metadata from a sandbox to production.', risk: 68, ownerIds: ['o-bob'] },
    { id: 'ent-sf-sandbox', name: 'Sandbox Access', description: 'Sign in to the full and developer sandboxes.', risk: 22, ownerIds: ['o-henry'] },
    { id: 'ent-sf-export-weekly', name: 'Weekly Data Export', description: 'Schedule the weekly export of every object.', risk: 58, ownerIds: ['o-bob'] },
    { id: 'ent-sf-data-loader', name: 'Data Loader Access', description: 'Bulk insert, update and delete records with Data Loader.', risk: 50, ownerIds: ['o-bob'] },
    { id: 'ent-sf-manage-users', name: 'Manage Users', description: 'Create, edit and freeze users.', risk: 72, ownerIds: ['o-bob'] },
    { id: 'ent-sf-reset-pw', name: 'Reset User Passwords', description: 'Reset passwords and unlock users.', risk: 46, ownerIds: ['o-henry'] },
    { id: 'ent-sf-perm-set-assign', name: 'Assign Permission Sets', description: 'Assign and remove permission sets on users.', risk: 70, ownerIds: ['o-bob'] },
    { id: 'ent-sf-sharing', name: 'Manage Sharing', description: 'Edit sharing rules and organization-wide defaults.', risk: 60, ownerIds: ['o-bob'] },
    { id: 'ent-sf-territory', name: 'Manage Territories', description: 'Edit territory models and assignment rules.', risk: 44, ownerIds: ['o-henry'] },
    { id: 'ent-sf-forecast', name: 'Collaborative Forecasts', description: 'View and adjust team forecasts.', risk: 24, ownerIds: ['o-henry'] },
    { id: 'ent-sf-pipeline', name: 'Pipeline Inspection', description: 'Inspect pipeline changes and deal health.', risk: 18, ownerIds: ['o-henry'] },
    { id: 'ent-sf-einstein', name: 'Einstein Activity Capture', description: 'Sync email and calendar activity to records.', risk: 32, ownerIds: ['o-henry'] },
    { id: 'ent-sf-knowledge', name: 'Knowledge User', description: 'Read and publish knowledge articles.', risk: 12, ownerIds: ['o-henry'] },
    { id: 'ent-sf-omni', name: 'Omni-Channel Supervisor', description: 'Monitor agents and reroute work in Omni-Channel.', risk: 36, ownerIds: ['o-henry'] },
    { id: 'ent-sf-field-service', name: 'Field Service Dispatcher', description: 'Schedule and dispatch field service appointments.', risk: 40, ownerIds: ['o-henry'] },
    { id: 'ent-sf-fs-mobile', name: 'Field Service Mobile', description: 'Use the Field Service mobile app on site.', risk: 16, ownerIds: ['o-henry'] },
    { id: 'ent-sf-shield', name: 'Shield Event Monitoring', description: 'Read event logs for logins, exports and API calls.', risk: 54, ownerIds: ['o-bob'] },
    { id: 'ent-sf-encryption', name: 'Manage Encryption Keys', description: 'Generate, rotate and destroy tenant secrets.', risk: 88, ownerIds: ['o-bob'] },
    { id: 'ent-sf-connected-apps', name: 'Manage Connected Apps', description: 'Create connected apps and set their OAuth policies.', risk: 74, ownerIds: ['o-bob'] },
    { id: 'ent-sf-tableau', name: 'CRM Analytics', description: 'Build and share CRM Analytics dashboards.', risk: 38, ownerIds: ['o-henry'] },
    { id: 'ent-sf-slack', name: 'Slack Sales Elevate', description: 'See Salesforce deals and alerts in Slack.', risk: 10, ownerIds: ['o-henry'] },
  ] },
  { id: 'app-github', name: 'GitHub', description: 'Source control and CI for engineering.', ownerIds: ['o-priya', 'o-frank'], entitlements: [
    { id: 'ent-gh-org-admin', name: 'Org Admin', description: 'Owner of the organization and its repos.', risk: 80, ownerIds: ['o-priya'] },
    { id: 'ent-gh-maintain', name: 'Maintain', description: 'Manage a repository without admin rights.', risk: 52, ownerIds: ['o-frank'] },
    { id: 'ent-gh-write', name: 'Write', description: 'Push to repositories and open PRs.', risk: 45, ownerIds: ['o-frank'] },
    ...GITHUB_FILE_ENTITLEMENTS,
  ] },
  { id: 'app-aws', name: 'AWS', description: 'Cloud infrastructure and services.', ownerIds: ['o-liam', 'o-marcus'], entitlements: [
    { id: 'ent-aws-admin', name: 'AdministratorAccess', description: 'Full access to all AWS services.', risk: 95, ownerIds: ['o-marcus'] },
    { id: 'ent-aws-power', name: 'PowerUserAccess', description: 'Full access except IAM management.', risk: 68, ownerIds: ['o-liam'] },
    { id: 'ent-aws-ro', name: 'ReadOnlyAccess', description: 'View-only across AWS resources.', risk: 22, ownerIds: ['o-nathan'] },
  ] },
  // `ownerIds: []` below is deliberate, not an oversight: SAP is the seeded
  // ownership gap the Governance Model reports as a finding.
  { id: 'app-sap', name: 'SAP S/4HANA Finance', description: 'Core finance, accounting, and procurement system.', ownerIds: [], entitlements: [
    { id: 'ent-sap-pay', name: 'Payment Release', description: 'Release outgoing vendor payments.', risk: 85, ownerIds: [] },
    { id: 'ent-sap-journal', name: 'Journal Post', description: 'Post journal entries to the general ledger.', risk: 68, ownerIds: ['o-hana'] },
    { id: 'ent-sap-vendor', name: 'Vendor Maintain', description: 'Create and edit vendor master data.', risk: 60, ownerIds: ['o-hana'] },
    { id: 'ent-sap-report', name: 'Finance Reporting', description: 'Read-only access to finance reports.', risk: 18, ownerIds: ['o-hana'] },
  ] },
  { id: 'app-workday', name: 'Workday', description: 'Core HR, payroll, and workforce records.', ownerIds: ['o-emily'], entitlements: [
    { id: 'ent-wday-admin', name: 'HR Administrator', description: 'Administer worker records and organizational structure.', risk: 76, ownerIds: ['o-emily'] },
    { id: 'ent-wday-comp', name: 'Compensation Analyst', description: 'View and model compensation data.', risk: 58, ownerIds: ['o-emily'] },
    { id: 'ent-wday-ess', name: 'Employee Self-Service', description: 'View and update your own worker profile.', risk: 6, ownerIds: ['o-emily'] },
  ] },
  { id: 'app-servicenow', name: 'ServiceNow', description: 'IT service management, change, and request fulfillment.', ownerIds: ['o-henry'], entitlements: [
    { id: 'ent-snow-admin', name: 'Platform Admin', description: 'Full administration of the ServiceNow instance.', risk: 82, ownerIds: ['o-henry'] },
    { id: 'ent-snow-change', name: 'Change Approver', description: 'Approve normal and emergency change requests.', risk: 54, ownerIds: ['o-grace'] },
    { id: 'ent-snow-fulfiller', name: 'Fulfiller', description: 'Work and resolve assigned service tickets.', risk: 28, ownerIds: ['o-grace'] },
  ] },
  { id: 'app-snowflake', name: 'Snowflake', description: 'Cloud data warehouse for analytics workloads.', ownerIds: ['o-nathan'], entitlements: [
    { id: 'ent-flake-acct', name: 'ACCOUNTADMIN', description: 'Highest-privilege role in the Snowflake account.', risk: 92, ownerIds: ['o-nathan'] },
    { id: 'ent-flake-sys', name: 'SYSADMIN', description: 'Create and manage warehouses, databases, and schemas.', risk: 70, ownerIds: ['o-nathan'] },
    { id: 'ent-flake-read', name: 'Analyst Read', description: 'Query curated analytics datasets.', risk: 24, ownerIds: ['o-nathan'] },
    ...SNOWFLAKE_DB_ROLES,
  ] },
  { id: 'app-netsuite', name: 'NetSuite', description: 'Billing, revenue, and subsidiary accounting.', ownerIds: ['o-hana'], entitlements: [
    { id: 'ent-ns-controller', name: 'Controller', description: 'Close periods and post adjusting entries.', risk: 74, ownerIds: ['o-hana'] },
    { id: 'ent-ns-ap', name: 'AP Clerk', description: 'Enter supplier bills and payment runs.', risk: 46, ownerIds: ['o-hana'] },
    { id: 'ent-ns-viewer', name: 'Financial Viewer', description: 'Read-only access to financial records.', risk: 14, ownerIds: ['o-hana'] },
  ] },
  // Zoho CRM's own access model: every user holds one profile (what they can do) and one role (whose
  // records they can see). Profiles bundle permissions; roles form the data-sharing hierarchy, where a
  // role sees the records of every role under it. Both are seeded as nested entitlements
  // (links in `entitlement-links.ts`).
  { id: 'app-zoho-crm', name: 'Zoho CRM', description: 'CRM for leads, deals, pipelines and customer support.', ownerIds: ['o-bob', 'o-henry'], entitlements: [
    // Profiles: the two Zoho defaults, and custom profiles cloned from Standard.
    { id: 'ent-zc-admin', name: 'Administrator', description: 'Zoho default profile. Full access to every module, setup and user administration.', risk: 88, ownerIds: ['o-henry'] },
    { id: 'ent-zc-standard', name: 'Standard', description: 'Zoho default profile. Work with modules and records, with no setup or admin permissions.', risk: 28, ownerIds: ['o-bob'] },
    { id: 'ent-zc-sales-manager', name: 'Sales Manager', description: 'Custom profile. Standard plus forecasts, mass updates, imports and exports.', risk: 56, ownerIds: ['o-bob'] },
    { id: 'ent-zc-support', name: 'Support Agent', description: 'Custom profile. Cases, solutions and contacts, with no access to deals.', risk: 22, ownerIds: ['o-henry'] },
    { id: 'ent-zc-read-only', name: 'Read Only', description: 'Custom profile. View records and reports, with no create, edit or delete.', risk: 8, ownerIds: ['o-bob'] },
    // Profile permissions that carry real risk, governed on their own.
    { id: 'ent-zc-manage-users', name: 'Manage Users', description: 'Add, deactivate and change the profile or role of CRM users.', risk: 80, ownerIds: ['o-henry'] },
    { id: 'ent-zc-mass-delete', name: 'Mass Delete', description: 'Delete records in bulk from any module the profile can see.', risk: 72, ownerIds: ['o-bob'] },
    { id: 'ent-zc-export', name: 'Export Records', description: 'Export module records to CSV, including customer contact data.', risk: 64, ownerIds: ['o-bob'] },
    { id: 'ent-zc-import', name: 'Import Records', description: 'Import leads, contacts and accounts from files.', risk: 40, ownerIds: ['o-bob'] },
    { id: 'ent-zc-forecasts', name: 'Manage Forecasts', description: 'Set and adjust sales forecast targets for the team.', risk: 34, ownerIds: ['o-bob'] },
    // Roles: the data-sharing hierarchy, CEO at the top as in every Zoho org.
    { id: 'ent-zc-role-ceo', name: 'CEO', description: 'Zoho default role at the top of the hierarchy. Sees every record in the org.', risk: 74, ownerIds: ['o-henry'] },
    { id: 'ent-zc-role-vp-sales', name: 'VP Sales', description: 'Role under CEO. Sees the records of every sales role below it.', risk: 58, ownerIds: ['o-bob'] },
    { id: 'ent-zc-role-rsm', name: 'Regional Sales Manager', description: 'Role under VP Sales. Sees the records of the sales representatives in the region.', risk: 44, ownerIds: ['o-bob'] },
    { id: 'ent-zc-role-rep', name: 'Sales Representative', description: 'Role at the base of the sales hierarchy. Sees own records and shared records.', risk: 18, ownerIds: ['o-bob'] },
    { id: 'ent-zc-role-support', name: 'Support Lead', description: 'Role under CEO for the support team. Sees support records only.', risk: 20, ownerIds: ['o-henry'] },
    // Groups: used in sharing rules to open records across the hierarchy.
    { id: 'ent-zc-group-key-accounts', name: 'Key Accounts Team', description: 'Group shared on strategic accounts and their deals across regions.', risk: 36, ownerIds: ['o-bob'] },
  ] },
  { id: 'app-jira', name: 'Jira', description: 'Work tracking for product and engineering teams.', ownerIds: ['o-sofia'], entitlements: [
    { id: 'ent-jira-admin', name: 'Site Admin', description: 'Administer the Jira site, users, and permissions.', risk: 64, ownerIds: ['o-sofia'] },
    { id: 'ent-jira-project', name: 'Project Admin', description: 'Configure workflows and boards for a project.', risk: 38, ownerIds: ['o-sofia'] },
    { id: 'ent-jira-contrib', name: 'Contributor', description: 'Create, comment on, and transition issues.', risk: 12, ownerIds: ['o-sofia'] },
  ] },
  { id: 'app-oob-test', name: 'OutOfBandTest', description: 'Custom application for testing out-of-band change detection on its connections.', ownerIds: ['o-henry', 'o-catherine'], entitlements: [
    { id: 'ent-oob-admin', name: 'Tenant Admin', description: 'Full control of the tenant, its users and settings.', risk: 90, ownerIds: ['o-catherine'] },
    { id: 'ent-oob-billing', name: 'Billing Admin', description: 'Manages invoices, payment methods and plans.', risk: 74, ownerIds: ['o-hana'] },
    { id: 'ent-oob-user-admin', name: 'User Admin', description: 'Creates, edits and disables user accounts.', risk: 66, ownerIds: ['o-henry'] },
    { id: 'ent-oob-auditor', name: 'Auditor', description: 'Reads the audit log and exports reports.', risk: 34, ownerIds: ['o-catherine'] },
    { id: 'ent-oob-editor', name: 'Editor', description: 'Creates and edits records in every workspace.', risk: 28, ownerIds: ['o-henry'] },
    { id: 'ent-oob-viewer', name: 'Viewer', description: 'Reads records in every workspace.', risk: 12, ownerIds: ['o-henry'] },
    { id: 'ent-oob-api', name: 'API Access', description: 'Calls the tenant API with a personal token.', risk: 52, ownerIds: ['o-catherine'] },
    { id: 'ent-oob-support', name: 'Support Agent', description: 'Handles support tickets and customer conversations.', risk: 22, ownerIds: ['o-grace'] },
  ] },
  { id: 'app-cms', name: 'Content Hub', description: 'Managed system pages for marketing and product content.', ownerIds: ['o-sofia'], entitlements: [
    { id: 'ent-cms-write', name: 'WRITE_ACCESS', description: 'Create, edit, and publish content on managed system pages.', risk: 94, ownerIds: ['o-sofia'] },
  ] },
];

/** Integration fixtures plus the ten typed directory-list instances. */
export const catalogApps = [...directoryListApps, ...integrationCatalogApps];

/** Integration fixtures that also appear on the Applications list (test apps people open from it). */
export const LISTED_FIXTURE_APP_IDS: ReadonlySet<string> = new Set(['app-oob-test', 'app-github']);

export const technicalRoles: { id: string; name: string; description: string; risk: number; entitlementIds: string[]; memberIds: string[]; ownerIds: string[] }[] = [
  { id: 'tr-eng-baseline', name: 'Engineering Baseline', description: 'Standard tooling for engineers', risk: 25, entitlementIds: ['ent-gh-write', 'ent-okta-user'], memberIds: ['o-frank', 'o-sofia', 'o-priya'], ownerIds: ['o-priya'] },
  { id: 'tr-devops', name: 'DevOps Access', description: 'CI/CD and infrastructure access', risk: 74, entitlementIds: ['ent-aws-power', 'ent-gh-maintain', 'ent-aws-admin'], memberIds: ['o-frank', 'o-liam', 'o-marcus'], ownerIds: ['o-liam'] },
  { id: 'tr-data', name: 'Data Platform', description: 'Warehouse and BI access', risk: 56, entitlementIds: ['ent-aws-ro', 'ent-sf-service'], memberIds: ['o-nathan', 'o-bob'], ownerIds: ['o-nathan'] },
  { id: 'tr-sap-fin', name: 'SAP Finance Operations', description: 'Ledger posting and payment release in SAP', risk: 78, entitlementIds: ['ent-sap-journal', 'ent-sap-pay', 'ent-sap-vendor'], memberIds: ['o-bob', 'o-hana'], ownerIds: ['o-hana'] },
  { id: 'tr-workday-hr', name: 'Workday HR Administration', description: 'Worker records and organizational structure', risk: 66, entitlementIds: ['ent-wday-admin', 'ent-wday-comp'], memberIds: ['o-emily'], ownerIds: ['o-emily'] },
  { id: 'tr-sf-admin', name: 'Salesforce Administration', description: 'Org configuration and user management', risk: 70, entitlementIds: ['ent-sf-admin'], memberIds: ['o-bob'], ownerIds: ['o-henry'] },
  { id: 'tr-sf-revops', name: 'Revenue Operations Tooling', description: 'Forecasting, analytics and Slack deal alerts in Salesforce', risk: 34, entitlementIds: ['ent-sf-tableau', 'ent-sf-slack', 'ent-sf-territory'], memberIds: ['o-hana'], ownerIds: ['o-henry'] },
  { id: 'tr-itsm', name: 'ITSM Operations', description: 'Change approval and request fulfillment', risk: 44, entitlementIds: ['ent-snow-change', 'ent-snow-fulfiller'], memberIds: ['o-grace', 'o-henry'], ownerIds: ['o-henry'] },
  { id: 'tr-analytics', name: 'Analytics Platform', description: 'Warehouse administration and curated datasets', risk: 52, entitlementIds: ['ent-flake-sys', 'ent-flake-read'], memberIds: ['o-nathan'], ownerIds: ['o-nathan'] },
];
export const businessRoles: { id: string; name: string; description: string; risk: number; technicalRoleIds: string[]; entitlementIds: string[]; memberIds: string[]; ownerIds: string[] }[] = [
  { id: 'br-sales-rep', name: 'Sales Representative', description: 'Apps for the sales org', risk: 30, technicalRoleIds: ['tr-eng-baseline'], entitlementIds: ['ent-sf-sales'], memberIds: ['o-daniel', 'o-bob', 'o-hana'], ownerIds: ['o-henry'] },
  { id: 'br-support', name: 'Support Agent', description: 'Customer support toolset', risk: 28, technicalRoleIds: ['tr-data'], entitlementIds: ['ent-sf-service'], memberIds: ['o-grace'], ownerIds: ['o-henry'] },
  { id: 'br-finance', name: 'Finance Analyst', description: 'Finance systems bundle', risk: 62, technicalRoleIds: ['tr-data', 'tr-sap-fin'], entitlementIds: ['ent-aws-ro', 'ent-sf-sales', 'ent-sap-report', 'ent-sf-tableau'], memberIds: ['o-bob', 'o-hana'], ownerIds: ['o-bob'] },
  // `ownerIds: []` is deliberate — the seeded business-role ownership gap.
  { id: 'br-controller', name: 'Financial Controller', description: 'Period close, payment release, and statutory reporting', risk: 80, technicalRoleIds: ['tr-sap-fin'], entitlementIds: ['ent-ns-controller'], memberIds: ['o-hana'], ownerIds: [] },
  { id: 'br-hr-generalist', name: 'HR Generalist', description: 'Worker lifecycle and people operations', risk: 34, technicalRoleIds: ['tr-workday-hr'], entitlementIds: ['ent-wday-ess'], memberIds: ['o-emily'], ownerIds: ['o-emily'] },
  { id: 'br-security-analyst', name: 'Security Analyst', description: 'Threat monitoring and access investigation', risk: 68, technicalRoleIds: ['tr-devops'], entitlementIds: ['ent-okta-ro'], memberIds: ['o-catherine'], ownerIds: ['o-catherine'] },
  { id: 'br-cloud-engineer', name: 'Cloud Engineer', description: 'Infrastructure build and operations', risk: 72, technicalRoleIds: ['tr-devops', 'tr-eng-baseline'], entitlementIds: ['ent-aws-power', 'ent-aws-ro'], memberIds: ['o-liam', 'o-frank'], ownerIds: ['o-liam'] },
  { id: 'br-service-desk', name: 'IT Service Desk', description: 'First-line support and request fulfillment', risk: 30, technicalRoleIds: ['tr-itsm'], entitlementIds: ['ent-snow-fulfiller'], memberIds: ['o-grace'], ownerIds: ['o-henry'] },
];

/** Governance teams — reviewers/owners that govern access. `members` = reviewer count. */
export const governanceTeams: { id: string; name: string; description: string; members: number; reviewerIds: string[]; ownedApplicationIds: string[]; ownedEntitlementIds: string[]; ownedTechnicalRoleIds: string[]; ownedBusinessRoleIds: string[] }[] = [
  { id: 'gt-secops', name: 'Security Operations', description: 'Owns privileged access and reviews security-sensitive entitlements.', members: 2, reviewerIds: ['o-catherine', 'o-marcus'], ownedApplicationIds: ['app-okta'], ownedEntitlementIds: ['ent-okta-admin', 'ent-aws-admin', 'ent-flake-acct'], ownedTechnicalRoleIds: ['tr-devops'], ownedBusinessRoleIds: ['br-security-analyst'] },
  { id: 'gt-it-admins', name: 'IT Administrators', description: 'Owns infrastructure applications and administrator access.', members: 2, reviewerIds: ['o-marcus', 'o-henry'], ownedApplicationIds: ['app-aws', 'app-servicenow'], ownedEntitlementIds: ['ent-aws-power', 'ent-snow-admin'], ownedTechnicalRoleIds: ['tr-devops', 'tr-itsm'], ownedBusinessRoleIds: ['br-service-desk'] },
  { id: 'gt-compliance', name: 'Compliance Team', description: 'Reviews access for regulatory compliance.', members: 2, reviewerIds: ['o-olivia', 'o-catherine'], ownedApplicationIds: [], ownedEntitlementIds: ['ent-sf-admin'], ownedTechnicalRoleIds: [], ownedBusinessRoleIds: ['br-finance', 'br-controller'] },
  { id: 'gt-app-owners', name: 'Application Owners', description: 'Owns business applications and their role bundles.', members: 3, reviewerIds: ['o-henry', 'o-priya', 'o-bob'], ownedApplicationIds: ['app-salesforce', 'app-github', 'app-jira'], ownedEntitlementIds: [], ownedTechnicalRoleIds: ['tr-eng-baseline', 'tr-sf-admin'], ownedBusinessRoleIds: ['br-sales-rep', 'br-support'] },
  { id: 'gt-finance', name: 'Finance Approvers', description: 'Approves and owns finance-system access.', members: 2, reviewerIds: ['o-bob', 'o-hana'], ownedApplicationIds: ['app-netsuite'], ownedEntitlementIds: ['ent-sf-sales', 'ent-sap-pay'], ownedTechnicalRoleIds: ['tr-sap-fin'], ownedBusinessRoleIds: ['br-finance'] },
];

/** App Accounts — a User Identity's login within an application (identityId null = orphan). */
export interface SeedAppAccount {
  id: string;
  accountName: string;
  email: string;
  applicationId: string;
  identityId: string | null;
  entitlementIds: string[];
}
export const appAccounts: SeedAppAccount[] = [
  // OutOfBandTest: ten linked accounts and one orphan, spread across its entitlements.
  { id: 'aa-marcus-oob', accountName: 'marcus.lee', email: 'marcus.lee@acme.com', applicationId: 'app-oob-test', identityId: 'o-marcus', entitlementIds: ['ent-oob-admin', 'ent-oob-user-admin'] },
  { id: 'aa-catherine-oob', accountName: 'catherine.brown', email: 'catherine.brown@acme.com', applicationId: 'app-oob-test', identityId: 'o-catherine', entitlementIds: ['ent-oob-auditor', 'ent-oob-api'] },
  { id: 'aa-hana-oob', accountName: 'hana.kim', email: 'hana.kim@acme.com', applicationId: 'app-oob-test', identityId: 'o-hana', entitlementIds: ['ent-oob-billing', 'ent-oob-viewer'] },
  { id: 'aa-bob-oob', accountName: 'bob.smith', email: 'bob.smith@acme.com', applicationId: 'app-oob-test', identityId: 'o-bob', entitlementIds: ['ent-oob-viewer'] },
  { id: 'aa-priya-oob', accountName: 'priya.sharma', email: 'priya.sharma@acme.com', applicationId: 'app-oob-test', identityId: 'o-priya', entitlementIds: ['ent-oob-editor', 'ent-oob-api'] },
  { id: 'aa-frank-oob', accountName: 'frank.wilson', email: 'frank.wilson@acme.com', applicationId: 'app-oob-test', identityId: 'o-frank', entitlementIds: ['ent-oob-editor'] },
  { id: 'aa-grace-oob', accountName: 'grace.lee', email: 'grace.lee@acme.com', applicationId: 'app-oob-test', identityId: 'o-grace', entitlementIds: ['ent-oob-support'] },
  { id: 'aa-sofia-oob', accountName: 'sofia.rossi', email: 'sofia.rossi@acme.com', applicationId: 'app-oob-test', identityId: 'o-sofia', entitlementIds: ['ent-oob-editor'] },
  { id: 'aa-nathan-oob', accountName: 'nathan.green', email: 'nathan.green@acme.com', applicationId: 'app-oob-test', identityId: 'o-nathan', entitlementIds: ['ent-oob-api', 'ent-oob-viewer'] },
  { id: 'aa-emily-oob', accountName: 'emily.davis', email: 'emily.davis@acme.com', applicationId: 'app-oob-test', identityId: 'o-emily', entitlementIds: ['ent-oob-viewer'] },
  { id: 'aa-orphan-oob', accountName: 'svc-reporting', email: 'reporting@acme.com', applicationId: 'app-oob-test', identityId: null, entitlementIds: ['ent-oob-auditor'] },
  { id: 'aa-marcus-okta', accountName: 'marcus.lee', email: 'marcus.lee@acme.com', applicationId: 'app-okta', identityId: 'o-marcus', entitlementIds: ['ent-okta-admin', 'ent-okta-org-admin'] },
  { id: 'aa-marcus-aws', accountName: 'mlee', email: 'marcus.lee@acme.com', applicationId: 'app-aws', identityId: 'o-marcus', entitlementIds: ['ent-aws-admin'] },
  { id: 'aa-liam-aws', accountName: 'lturner', email: 'liam.turner@acme.com', applicationId: 'app-aws', identityId: 'o-liam', entitlementIds: ['ent-aws-power', 'ent-aws-admin', 'ent-aws-ro'] },
  { id: 'aa-liam-github', accountName: 'liam-t', email: 'liam.turner@acme.com', applicationId: 'app-github', identityId: 'o-liam', entitlementIds: ['ent-gh-org-admin'] },
  { id: 'aa-priya-github', accountName: 'priya-s', email: 'priya.sharma@acme.com', applicationId: 'app-github', identityId: 'o-priya', entitlementIds: ['ent-gh-maintain'] },
  { id: 'aa-priya-aws', accountName: 'psharma', email: 'priya.sharma@acme.com', applicationId: 'app-aws', identityId: 'o-priya', entitlementIds: ['ent-aws-power'] },
  { id: 'aa-frank-github', accountName: 'frank-w', email: 'frank.wilson@acme.com', applicationId: 'app-github', identityId: 'o-frank', entitlementIds: ['ent-gh-write'] },
  { id: 'aa-nathan-aws', accountName: 'ngreen', email: 'nathan.green@acme.com', applicationId: 'app-aws', identityId: 'o-nathan', entitlementIds: ['ent-aws-ro'] },
  { id: 'aa-nathan-sf', accountName: 'nathan.green@acme.com', email: 'nathan.green@acme.com', applicationId: 'app-salesforce', identityId: 'o-nathan', entitlementIds: ['ent-sf-service'] },
  { id: 'aa-bob-sf', accountName: 'bob.smith@acme.com', email: 'bob.smith@acme.com', applicationId: 'app-salesforce', identityId: 'o-bob', entitlementIds: ['ent-sf-sales'] },
  { id: 'aa-bob-aws', accountName: 'bsmith', email: 'bob.smith@acme.com', applicationId: 'app-aws', identityId: 'o-bob', entitlementIds: ['ent-aws-ro'] },
  { id: 'aa-daniel-sf', accountName: 'daniel.white@acme.com', email: 'daniel.white@acme.com', applicationId: 'app-salesforce', identityId: 'o-daniel', entitlementIds: ['ent-sf-sales', 'ent-sf-mc-admin'] },
  { id: 'aa-grace-sf', accountName: 'grace.lee@acme.com', email: 'grace.lee@acme.com', applicationId: 'app-salesforce', identityId: 'o-grace', entitlementIds: ['ent-sf-service'] },
  { id: 'aa-emily-okta', accountName: 'emily.davis', email: 'emily.davis@acme.com', applicationId: 'app-okta', identityId: 'o-emily', entitlementIds: ['ent-okta-user', 'ent-testent'] },
  // Three and four entitlements, so the chip row's `+n` overflow is reachable.
  { id: 'aa-catherine-okta', accountName: 'catherine.brown', email: 'catherine.brown@acme.com', applicationId: 'app-okta', identityId: 'o-catherine', entitlementIds: ['ent-okta-ro', 'ent-okta-user', 'ent-testent'] },
  { id: 'aa-catherine-aws', accountName: 'cbrown', email: 'catherine.brown@acme.com', applicationId: 'app-aws', identityId: 'o-catherine', entitlementIds: ['ent-aws-ro'] },
  { id: 'aa-henry-okta', accountName: 'henry.taylor', email: 'henry.taylor@acme.com', applicationId: 'app-okta', identityId: 'o-henry', entitlementIds: ['ent-okta-ro', 'ent-okta-user', 'ent-okta-admin', 'ent-testent'] },
  // Awkward rows for the demo: no owning identity, and no email.
  { id: 'aa-orphan-okta', accountName: 'svc-okta-provisioning', email: '', applicationId: 'app-okta', identityId: null, entitlementIds: ['ent-testent'] },
  { id: 'aa-sofia-github', accountName: 'sofia-r', email: 'sofia.rossi@acme.com', applicationId: 'app-github', identityId: 'o-sofia', entitlementIds: ['ent-gh-write'] },
  { id: 'aa-hana-sf', accountName: 'hana.kim@acme.com', email: 'hana.kim@acme.com', applicationId: 'app-salesforce', identityId: 'o-hana', entitlementIds: [
    'ent-sf-admin',
    // Hana's account shows every link case. Nothing assigned here is also passed on by another
    // assignment: an entitlement a parent already gives is left to the parent, so no row is held
    // both directly and through a parent.
    'ent-sf-api',
    // The full spread: roles (technical, business, business through technical), prerequisite
    // chains, met and broken pairs, loops, and missing prerequisites.
    'ent-sf-audit-trail',
    'ent-sf-login-as',
    'ent-sf-org-owner',
    'ent-sf-mc-admin',
    'ent-sf-flow-admin',
    'ent-sf-experience',
    'ent-sf-billing',
    'ent-sf-apex-author',
    'ent-sf-deploy',
    'ent-sf-sandbox',
    'ent-sf-export-weekly',
    'ent-sf-data-loader',
    'ent-sf-manage-users',
    'ent-sf-perm-set-assign',
    'ent-sf-sharing',
    'ent-sf-forecast',
    'ent-sf-knowledge',
    'ent-sf-omni',
    'ent-sf-field-service',
    'ent-sf-shield',
    'ent-sf-encryption',
    'ent-sf-connected-apps',
    'ent-sf-tableau',
    'ent-sf-slack',
  ] },
  { id: 'aa-orphan-sf', accountName: 'svc-integration', email: 'integration@acme.com', applicationId: 'app-salesforce', identityId: null, entitlementIds: ['ent-sf-service'] },
  // Orphans left by people, so bulk linking has likely owners to offer: an exact email, a mailbox
  // on an old domain, and a login written as initial + surname.
  { id: 'aa-orphan-zc-sofia', accountName: 'sofia.rossi@acme.com', email: 'sofia.rossi@acme.com', applicationId: 'app-zoho-crm', identityId: null, entitlementIds: ['ent-zc-sales-manager', 'ent-zc-role-rsm'] },
  { id: 'aa-orphan-sf-henry', accountName: 'henry.taylor', email: 'henry.taylor@acme-legacy.com', applicationId: 'app-salesforce', identityId: null, entitlementIds: ['ent-sf-sales'] },
  { id: 'aa-orphan-gh-hkim', accountName: 'hkim', email: '', applicationId: 'app-github', identityId: null, entitlementIds: ['ent-gh-write'] },
  // Zoho CRM: every account holds one profile and one role, as Zoho requires.
  { id: 'aa-henry-zc', accountName: 'henry.taylor@acme.com', email: 'henry.taylor@acme.com', applicationId: 'app-zoho-crm', identityId: 'o-henry', entitlementIds: ['ent-zc-admin', 'ent-zc-role-ceo'] },
  { id: 'aa-bob-zc', accountName: 'bob.smith@acme.com', email: 'bob.smith@acme.com', applicationId: 'app-zoho-crm', identityId: 'o-bob', entitlementIds: ['ent-zc-sales-manager', 'ent-zc-role-rsm', 'ent-zc-group-key-accounts'] },
  { id: 'aa-daniel-zc', accountName: 'daniel.white@acme.com', email: 'daniel.white@acme.com', applicationId: 'app-zoho-crm', identityId: 'o-daniel', entitlementIds: ['ent-zc-standard', 'ent-zc-role-rep'] },
  { id: 'aa-hana-zc', accountName: 'hana.kim@acme.com', email: 'hana.kim@acme.com', applicationId: 'app-zoho-crm', identityId: 'o-hana', entitlementIds: ['ent-zc-standard', 'ent-zc-role-rep', 'ent-zc-export'] },
  { id: 'aa-grace-zc', accountName: 'grace.lee@acme.com', email: 'grace.lee@acme.com', applicationId: 'app-zoho-crm', identityId: 'o-grace', entitlementIds: ['ent-zc-support', 'ent-zc-role-support'] },
  { id: 'aa-orphan-zc', accountName: 'zoho-sync', email: 'crm-sync@acme.com', applicationId: 'app-zoho-crm', identityId: null, entitlementIds: ['ent-zc-admin', 'ent-zc-role-ceo'] },
  { id: 'aa-orphan-aws', accountName: 'legacy-admin', email: '', applicationId: 'app-aws', identityId: null, entitlementIds: ['ent-aws-power'] },
  { id: 'aa-hana-sap', accountName: 'HKIM', email: 'hana.kim@acme.com', applicationId: 'app-sap', identityId: 'o-hana', entitlementIds: ['ent-sap-journal', 'ent-sap-pay'] },
  { id: 'aa-bob-sap', accountName: 'BSMITH', email: 'bob.smith@acme.com', applicationId: 'app-sap', identityId: 'o-bob', entitlementIds: ['ent-sap-journal', 'ent-sap-vendor'] },
  { id: 'aa-olivia-sap', accountName: 'OMARTIN', email: 'olivia.martin@acme.com', applicationId: 'app-sap', identityId: 'o-olivia', entitlementIds: ['ent-sap-report'] },
  { id: 'aa-orphan-sap', accountName: 'BATCH_POST', email: '', applicationId: 'app-sap', identityId: null, entitlementIds: ['ent-sap-journal'] },
  { id: 'aa-emily-workday', accountName: 'emily.davis', email: 'emily.davis@acme.com', applicationId: 'app-workday', identityId: 'o-emily', entitlementIds: ['ent-wday-admin', 'ent-wday-comp'] },
  { id: 'aa-priya-workday', accountName: 'priya.sharma', email: 'priya.sharma@acme.com', applicationId: 'app-workday', identityId: 'o-priya', entitlementIds: ['ent-wday-ess'] },
  { id: 'aa-daniel-workday', accountName: 'daniel.white', email: 'daniel.white@acme.com', applicationId: 'app-workday', identityId: 'o-daniel', entitlementIds: ['ent-wday-ess'] },
  { id: 'aa-henry-snow', accountName: 'henry.taylor', email: 'henry.taylor@acme.com', applicationId: 'app-servicenow', identityId: 'o-henry', entitlementIds: ['ent-snow-admin'] },
  { id: 'aa-grace-snow', accountName: 'grace.lee', email: 'grace.lee@acme.com', applicationId: 'app-servicenow', identityId: 'o-grace', entitlementIds: ['ent-snow-change', 'ent-snow-fulfiller'] },
  { id: 'aa-marcus-snow', accountName: 'marcus.lee', email: 'marcus.lee@acme.com', applicationId: 'app-servicenow', identityId: 'o-marcus', entitlementIds: ['ent-snow-fulfiller'] },
  { id: 'aa-nathan-flake', accountName: 'NGREEN', email: 'nathan.green@acme.com', applicationId: 'app-snowflake', identityId: 'o-nathan', entitlementIds: ['ent-flake-acct', 'ent-flake-sys'] },
  { id: 'aa-bob-flake', accountName: 'BSMITH', email: 'bob.smith@acme.com', applicationId: 'app-snowflake', identityId: 'o-bob', entitlementIds: ['ent-flake-read'] },
  { id: 'aa-hana-netsuite', accountName: 'hana.kim', email: 'hana.kim@acme.com', applicationId: 'app-netsuite', identityId: 'o-hana', entitlementIds: ['ent-ns-controller'] },
  { id: 'aa-bob-netsuite', accountName: 'bob.smith', email: 'bob.smith@acme.com', applicationId: 'app-netsuite', identityId: 'o-bob', entitlementIds: ['ent-ns-ap'] },
  { id: 'aa-sofia-jira', accountName: 'sofia.rossi', email: 'sofia.rossi@acme.com', applicationId: 'app-jira', identityId: 'o-sofia', entitlementIds: ['ent-jira-admin'] },
  { id: 'aa-frank-jira', accountName: 'frank.wilson', email: 'frank.wilson@acme.com', applicationId: 'app-jira', identityId: 'o-frank', entitlementIds: ['ent-jira-project'] },
  { id: 'aa-priya-jira', accountName: 'priya.sharma', email: 'priya.sharma@acme.com', applicationId: 'app-jira', identityId: 'o-priya', entitlementIds: ['ent-jira-contrib'] },
  // External identities — contractors hold real accounts, which is why the list
  // has to name the applications beside the sponsor and the end date.
  // Entra is the identity provider: every identity has an account there (see entra-accounts).
  ...entraAccountsFor(userIdentities),
];

/** People directory — candidates for "Add Owners". The full canonical people set. */
export const ownerDirectory: SeedEAOwner[] = userIdentities.map(toOwner);
