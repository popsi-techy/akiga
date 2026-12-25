/**
 * Application types — what an application can be onboarded *from*.
 *
 * This is the type side of the App Type / App Name split: an admin picks a type
 * here, then names the instance it creates, so two Salesforce tenants share one
 * type and differ only by name (see `appProfiles` in the seed).
 *
 * Four categories: a direct type brings in one application, an IAM brings in
 * every application it already federates, a PAM brings in privileged accounts
 * rather than business access, and Custom is the blank type when nothing listed
 * matches.
 */

export type AppTypeCategory = 'application' | 'iam' | 'pam' | 'custom';
export type AppTypeStatus = 'available' | 'coming-soon';

export interface AppTypeOption {
  id: string;
  name: string;
  /** Ten words — every catalog tile uses the same length so the grid stays even. */
  summary: string;
  /** The one protocol it connects over — shown under the name on the catalog tile. */
  protocol: string;
  /**
   * IGA is the SCIM server this type pushes to. Listing SCIM as a protocol
   * is not enough — Google Workspace speaks SCIM outbound via Directory, and
   * must not show an inbound token.
   */
  inboundScim?: boolean;
  /**
   * Connection events are set up by attribute mapping rather than per-event
   * HTTP calls. Adobe (UMAPI) and Active Directory share this surface with
   * SCIM types: the rail item is Attribute mapping, and there is no
   * Advanced rail item. Listing SCIM as a protocol is not enough — Salesforce
   * and Google also speak SCIM but stay REST-driven here.
   */
  scimProvisioned?: boolean;
  /** What IGA can do once this type is connected. Shown in Preview. */
  capabilities: string[];
  /** What an administrator must have ready before connecting. Shown in Preview. */
  prerequisites: string[];
  category: AppTypeCategory;
  status: AppTypeStatus;
}

export const appTypeCategories: { id: AppTypeCategory; label: string; description: string }[] = [
  { id: 'application', label: 'Applications', description: 'Business applications onboarded directly into the product' },
  { id: 'iam', label: 'IAM Integrations', description: 'Connect an IAM to discover and onboard many apps at once' },
  { id: 'pam', label: 'PAM Integrations', description: 'Connect a vault to govern privileged and break-glass access' },
  { id: 'custom', label: 'Custom', description: 'A blank type when the catalog does not list the system' },
];

/** Available before coming-soon inside each category, so the actionable tiles lead. */
export const appTypes: AppTypeOption[] = [
  {
    id: 'at-custom',
    name: 'Custom app',
    summary: 'Connect any system that is not in the catalog yet.',
    protocol: 'REST API',
    capabilities: ['REST account import', 'Manual provisioning', 'Custom entitlement schema', 'Webhook fulfillment'],
    prerequisites: ['REST endpoint URL', 'API key or OAuth client'],
    category: 'custom',
    status: 'available',
  },
  {
    id: 'at-google-workspace',
    name: 'Google Workspace',
    summary: 'Connect mail, calendar, and drive so the product governs workforce accounts.',
    protocol: 'Directory',
    capabilities: [
      'Single Sign-On (SAML/OIDC)',
      'Automated SCIM Provisioning',
      'Account Schema Aggregation',
      'Identity Source / HR Sync',
    ],
    prerequisites: [
      'Google Workspace Service Account JSON Key',
      'Admin SDK API enabled in Google Cloud Console',
    ],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-scim',
    name: 'SCIM Application',
    summary: 'Connect any SCIM app so the product provisions and reconciles accounts.',
    protocol: 'SCIM',
    inboundScim: true,
    scimProvisioned: true,
    capabilities: [
      'Automated SCIM Provisioning',
      'Account Schema Aggregation',
      'Entitlement import',
      'Password sync',
    ],
    prerequisites: ['SCIM 2.0 endpoint URL', 'Bearer token or OAuth client'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-oracle-hcm',
    name: 'Oracle Fusion HCM',
    summary: 'Read workers from Oracle HCM and provision accounts back.',
    protocol: 'REST',
    capabilities: [
      'Identity Source / HR Sync',
      'Initial load from HCM Extract files',
      'Account and role provisioning',
      'Certificate sign-in',
    ],
    prerequisites: [
      'Fusion pod URL',
      'An integration user with the required roles',
      'Access to the Security Console to upload a certificate',
      'For Initial Load: an SFTP server that HCM Extract delivers to',
    ],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-active-directory',
    name: 'Active Directory',
    summary: 'Connect on-prem directory so the product governs domain users and groups.',
    protocol: 'LDAP',
    scimProvisioned: true,
    capabilities: [
      'Account Schema Aggregation',
      'Group import',
      'Password reset',
      'Identity Source / HR Sync',
    ],
    prerequisites: ['Domain controller host', 'Bind account with read rights'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-adobe',
    name: 'Adobe',
    summary: 'Connect Creative Cloud so the product assigns seats and application access.',
    protocol: 'UMAPI',
    scimProvisioned: true,
    capabilities: [
      'Automated SCIM Provisioning',
      'Product profile assignment',
      'Account Schema Aggregation',
      'License reconciliation',
    ],
    prerequisites: ['UMAPI credentials', 'Adobe Admin Console API access'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-salesforce',
    name: 'Salesforce',
    summary: 'Connect the CRM so the product governs users, profiles, and roles.',
    protocol: 'REST',
    capabilities: [
      'Single Sign-On (SAML/OIDC)',
      'Automated SCIM Provisioning',
      'Profile and permission-set import',
      'Account Schema Aggregation',
    ],
    prerequisites: ['Connected App', 'OAuth client with API enabled'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-zoho-crm',
    name: 'Zoho CRM',
    summary: 'Connect the CRM so the product governs users, profiles, and the role hierarchy.',
    protocol: 'REST',
    capabilities: ['Single Sign-On (SAML)', 'User import through the Zoho CRM API', 'Profile and role import', 'Account Schema Aggregation'],
    prerequisites: ['Zoho API Console client', 'OAuth scopes ZohoCRM.users.ALL and ZohoCRM.settings.ALL'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-slack',
    name: 'Slack',
    summary: 'Connect the workspace so the product governs members, channels, and guests.',
    protocol: 'SCIM',
    capabilities: [
      'Automated SCIM Provisioning',
      'Workspace member import',
      'Channel entitlement import',
      'Single Sign-On (SAML)',
    ],
    prerequisites: ['Slack Enterprise Grid', 'SCIM API token'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-github',
    name: 'GitHub Enterprise',
    summary: 'Connect the organization so the product governs members, teams, and repos.',
    protocol: 'REST',
    capabilities: [
      'Automated SCIM Provisioning',
      'Org member import',
      'Team entitlement import',
      'Single Sign-On (SAML)',
    ],
    prerequisites: ['GitHub Enterprise organization', 'Fine-grained PAT or GitHub App'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-servicenow',
    name: 'ServiceNow',
    summary: 'Connect the instance so the product governs fulfillers, roles, and groups.',
    protocol: 'REST',
    capabilities: [
      'Automated SCIM Provisioning',
      'Role and group import',
      'Account Schema Aggregation',
      'Ticket fulfillment hook',
    ],
    prerequisites: ['Instance URL', 'OAuth client or basic admin'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-entra',
    name: 'Microsoft Entra ID',
    summary: 'Connect the tenant so the product discovers cloud apps and identities.',
    protocol: 'Graph API',
    capabilities: [
      'Single Sign-On (SAML/OIDC)',
      'Automated SCIM Provisioning',
      'App discovery',
      'Identity Source / HR Sync',
    ],
    prerequisites: ['Tenant ID', 'App registration with Graph permissions'],
    category: 'iam',
    status: 'available',
  },
  {
    id: 'at-okta',
    name: 'Okta',
    summary: 'Connect the IAM so the product discovers federated apps and accounts.',
    protocol: 'SCIM',
    capabilities: [
      'Single Sign-On (SAML/OIDC)',
      'Automated SCIM Provisioning',
      'App discovery',
      'Identity Source / HR Sync',
    ],
    prerequisites: ['Okta org URL', 'API token with read apps'],
    category: 'iam',
    status: 'available',
  },
  {
    id: 'at-cyberark',
    name: 'CyberArk',
    summary: 'Connect the vault so the product governs privileged and break-glass access.',
    protocol: 'REST',
    capabilities: [
      'Privileged account import',
      'Vault reconciliation',
      'Break-glass checkout',
      'Session recording link',
    ],
    prerequisites: ['PVWA URL', 'CyberArk API credentials'],
    category: 'pam',
    status: 'available',
  },
  {
    id: 'at-hashicorp-vault',
    name: 'HashiCorp Vault',
    summary: 'Connect the vault so the product governs secrets and privileged access.',
    protocol: 'REST',
    capabilities: [
      'Secret engine discovery',
      'Privileged credential import',
      'Lease reconciliation',
      'Policy import',
    ],
    prerequisites: ['Vault address', 'AppRole or token with list rights'],
    category: 'pam',
    status: 'available',
  },
  {
    id: 'at-1password',
    name: '1Password',
    summary: 'Connect the password manager so the product governs vault members and groups.',
    protocol: 'SCIM',
    capabilities: ['Account Schema Aggregation', 'Entitlement import'],
    prerequisites: ['Admin credentials for the API'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-aws-identity-center',
    name: 'AWS Identity Center',
    summary: 'Connect AWS so the product governs organization accounts and permission sets.',
    protocol: 'Organizations · Permission Sets',
    capabilities: ['Account Schema Aggregation', 'Entitlement import'],
    prerequisites: ['Admin credentials for the API'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-bitbucket-cloud',
    name: 'Bitbucket Cloud',
    summary: 'Connect Bitbucket so the product governs workspace members and repository access.',
    protocol: 'REST · API token',
    capabilities: ['Account Schema Aggregation', 'Entitlement import'],
    prerequisites: ['Admin credentials for the API'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-jira-cloud',
    name: 'Jira Cloud',
    summary: 'Connect Jira so the product governs project roles and groups.',
    protocol: 'Projects · OAuth',
    capabilities: ['Account Schema Aggregation', 'Entitlement import'],
    prerequisites: ['Admin credentials for the API'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-zoho-directory',
    name: 'Zoho Directory',
    summary: 'Connect Zoho Directory so the product governs workforce users and groups.',
    protocol: 'SCIM',
    capabilities: ['Account Schema Aggregation', 'Entitlement import'],
    prerequisites: ['Admin credentials for the API'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-power-platform',
    name: 'Microsoft Power Platform',
    summary: 'Connect Power Platform so the product governs environment roles.',
    protocol: 'REST API',
    capabilities: ['Account Schema Aggregation', 'Entitlement import'],
    prerequisites: ['Admin credentials for the API'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-dynamics-365',
    name: 'Dynamics 365',
    summary: 'Connect Dynamics 365 so the product governs users and security roles.',
    protocol: 'REST API',
    capabilities: ['Account Schema Aggregation', 'Entitlement import'],
    prerequisites: ['Admin credentials for the API'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-workday',
    name: 'Workday',
    summary: 'Connect Workday as the source of worker records.',
    protocol: 'REST API',
    capabilities: ['Account Schema Aggregation', 'Entitlement import'],
    prerequisites: ['Admin credentials for the API'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-power-bi',
    name: 'Power BI',
    summary: 'Connect Power BI so the product governs workspace access.',
    protocol: 'REST API',
    capabilities: ['Account Schema Aggregation', 'Entitlement import'],
    prerequisites: ['Admin credentials for the API'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-sap-s4hana',
    name: 'SAP S/4HANA',
    summary: 'Connect SAP so the product governs users, roles and authorizations.',
    protocol: 'RFC · OData',
    capabilities: ['Account Schema Aggregation', 'Entitlement import'],
    prerequisites: ['Admin credentials for the API'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-miniorange',
    name: 'miniOrange',
    summary: 'Connect a miniOrange tenant so the product governs its users and groups.',
    protocol: 'REST API',
    capabilities: ['Account Schema Aggregation', 'Entitlement import'],
    prerequisites: ['Admin credentials for the API'],
    category: 'application',
    status: 'available',
  },
  {
    id: 'at-miniorange-iam',
    name: 'miniOrange IAM',
    summary: 'Connect miniOrange IAM to discover and onboard many apps at once.',
    protocol: 'Discovery · SCIM',
    capabilities: ['Account Schema Aggregation', 'Entitlement import'],
    prerequisites: ['Admin credentials for the API'],
    category: 'iam',
    status: 'available',
  },
  {
    id: 'at-delinea',
    name: 'Delinea Secret Server',
    summary: 'Connect Delinea to govern privileged secrets and sessions.',
    protocol: 'Secrets · Sessions',
    capabilities: ['Account Schema Aggregation', 'Entitlement import'],
    prerequisites: ['Admin credentials for the API'],
    category: 'pam',
    status: 'available',
  },
];

export function listAppTypes(): AppTypeOption[] {
  return appTypes;
}

/** Resolve a catalog type by id or display name. */
export function getAppType(nameOrId: string): AppTypeOption | undefined {
  return appTypes.find((t) => t.id === nameOrId || t.name === nameOrId);
}

/** True when this type speaks a given protocol (e.g. SCIM). */
export function appTypeHasProtocol(nameOrId: string, protocol: string): boolean {
  return getAppType(nameOrId)?.protocol === protocol;
}

/** True when IGA is the SCIM server this type pushes into. */
export function appTypeHasInboundScim(nameOrId: string): boolean {
  return getAppType(nameOrId)?.inboundScim === true;
}

/**
 * True when this type provisions over SCIM/UMAPI rather than configurable HTTP
 * calls — so its connection events are set up by attribute mapping alone.
 */
export function appTypeIsScimProvisioned(nameOrId: string): boolean {
  return getAppType(nameOrId)?.scimProvisioned === true;
}

/** The fallback type when the catalog has no match for a search. */
export function getCustomAppType(): AppTypeOption {
  return appTypes.find((t) => t.id === 'at-custom')!;
}

/** True when the type answers a free-text search of name or protocol. */
export function appTypeMatches(t: AppTypeOption, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    t.name.toLowerCase().includes(q) ||
    t.summary.toLowerCase().includes(q) ||
    t.protocol.toLowerCase().includes(q)
  );
}

/** Unique protocols on catalogued types, sorted, so a filter list stays stable. */
export function listAppTypeProtocols(): string[] {
  const seen = new Set<string>();
  for (const t of appTypes) seen.add(t.protocol);
  return [...seen].sort((a, b) => a.localeCompare(b));
}

/**
 * True when the type survives a FilterDrawer selection. An empty group is
 * unconstrained — same rule as every other catalog filter.
 */
export function appTypeMatchesFilters(
  t: AppTypeOption,
  selection: Record<string, string[]>,
): boolean {
  const cats = selection.category ?? [];
  const protocols = selection.protocol ?? [];
  if (cats.length > 0 && !cats.includes(t.category)) return false;
  if (protocols.length > 0 && !protocols.includes(t.protocol)) return false;
  return true;
}
