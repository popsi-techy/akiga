/**
 * Destinations on the System Settings hub.
 *
 * Grouped by job, not by product module: general, identities, access, then sign-in.
 * Every destination here has its own route and form.
 */

export const SYSTEM_SETTINGS_GROUPS = [
  {
    id: 'general',
    title: 'General Settings',
    description: 'Tenant-wide defaults that are not specific to identity, access, or sign-in.',
  },
  {
    id: 'identities',
    title: 'Identity Data and Correlation',
    description: 'Identities, attributes, and account matching.',
  },
  {
    id: 'access',
    title: 'Access Lifecycle and Fulfillment',
    description: 'Access requests, reviews, discovery, provisioning, and fulfillment.',
  },
  {
    id: 'sign-in',
    title: 'Authentication',
    description: 'Sign-in, MFA, SSO, and how users authenticate to this tenant.',
  },
] as const;

export type SystemSettingsGroupId = (typeof SYSTEM_SETTINGS_GROUPS)[number]['id'];

export interface SystemSettingsSection {
  id: string;
  href: string;
  title: string;
  group: SystemSettingsGroupId;
  /** About fifteen words on the hub. */
  description: string;
  /** Verb for this setting when a destination list shows an action. */
  actionLabel: string;
  /** Lead on the destination page. */
  pageDescription: string;
  keywords: string[];
  /** False until the inner page has real settings. */
  implemented: boolean;
}

export const SYSTEM_SETTINGS_SECTIONS: SystemSettingsSection[] = [
  {
    id: 'mfa',
    href: '/iga/configurations/mfa',
    title: 'MFA',
    group: 'sign-in',
    description: 'Enforce a second factor at login and set which roles must complete it.',
    actionLabel: 'Manage',
    pageDescription:
      'Enforce extra security checks during login and customize authentication requirements by user role.',
    keywords: ['otp', 'email', '2fa', 'factor', 'end user', 'reviewer', 'mfa', 'login'],
    implemented: true,
  },
  {
    id: 'sso-oauth',
    href: '/iga/configurations/sso-oauth',
    title: 'SSO OAuth Login',
    group: 'sign-in',
    description: 'Let tenant users sign in through an external identity provider instead of local credentials.',
    actionLabel: 'Configure',
    pageDescription:
      'Register an external identity provider (name, provider, client ID and secret, redirect URI) so tenant users sign in through your IdP instead of local credentials.',
    keywords: ['idp', 'oauth', 'sso', 'client', 'redirect', 'login', 'provider'],
    implemented: true,
  },
  {
    id: 'micro-certification',
    href: '/iga/configurations/micro-certification',
    title: 'Micro Certification',
    group: 'access',
    description: 'Choose when daily system events are collected and launched as a certification.',
    actionLabel: 'Configure',
    pageDescription:
      'System events are collected throughout the day and processed at your scheduled time.',
    keywords: ['timezone', 'schedule', 'daily', 'launch', 'micro', 'certification', 'events'],
    implemented: true,
  },
  {
    id: 'access-request',
    href: '/iga/configurations/access-request',
    title: 'Access Request',
    group: 'access',
    description: 'Set defaults for how access is requested, approved, and notified by email.',
    actionLabel: 'Manage defaults',
    pageDescription:
      'General, application, entitlement, role, and notification defaults for how access is requested.',
    keywords: [
      'on behalf',
      'entitlement',
      'role',
      'application',
      'notification',
      'approval',
      'requestable',
      'email template',
    ],
    implemented: true,
  },
  {
    id: 'entitlement-types',
    href: '/iga/configurations/entitlement-types',
    title: 'Entitlement Types',
    group: 'access',
    description: 'Define the categories of access this tenant recognizes, such as group, permission, and role.',
    actionLabel: 'Manage types',
    pageDescription: 'Manage the types of entitlements available in your system',
    keywords: ['group', 'permission', 'role', 'classify', 'category'],
    implemented: true,
  },
  {
    id: 'provisioning-task',
    href: '/iga/configurations/provisioning-task',
    title: 'Provisioning Task',
    group: 'access',
    description: 'Require evidence upload when an admin completes a manual provisioning grant or removal.',
    actionLabel: 'Configure evidence',
    pageDescription:
      'Configure evidence upload requirements for manual provisioning tasks.',
    keywords: ['evidence', 'upload', 'manual', 'audit', 'grant', 'remove'],
    implemented: true,
  },
  {
    id: 'role-mining',
    href: '/iga/configurations/role-mining',
    title: 'Role Mining',
    group: 'access',
    description: 'Set coverage and size thresholds that control automated discovery of candidate roles.',
    actionLabel: 'Configure thresholds',
    pageDescription:
      'Configure automated role mining schedules and algorithm thresholds.',
    keywords: ['mining', 'coverage', 'threshold', 'candidate', 'discovery', 'algorithm'],
    implemented: true,
  },
  {
    id: 'custom-attributes',
    href: '/iga/configurations/custom-attributes',
    title: 'Custom Attributes',
    group: 'identities',
    description: 'Add extra fields on identities and accounts that source systems do not already provide.',
    actionLabel: 'Manage fields',
    pageDescription:
      'Define custom attribute schemas. Values can be set on both user identities and accounts.',
    keywords: ['cost center', 'employee type', 'attribute', 'field', 'identity', 'account'],
    implemented: true,
  },
  {
    id: 'identity-types',
    href: '/iga/configurations/identity-types',
    title: 'Identity Types',
    group: 'identities',
    description: 'Set how long each type of person can have access, and who can onboard external people.',
    actionLabel: 'Manage types',
    pageDescription:
      'Set how long each type can have access, who may onboard its people, and what the onboarding form asks.',
    keywords: ['contractor', 'vendor', 'partner', 'external', 'onboarding', 'sponsor', 'contract', 'identity type'],
    implemented: true,
  },
  {
    id: 'identity-correlation',
    href: '/iga/configurations/identity-correlation',
    title: 'User Identity Correlation',
    group: 'identities',
    description: 'Match discovered application accounts to the right identity and flag leftover orphans.',
    actionLabel: 'Manage rules',
    pageDescription:
      'Rules that match accounts discovered in applications to the right identity (by email, display name, and similar) with a confidence threshold. Determines what becomes owned access versus an orphan account.',
    keywords: ['orphan', 'match', 'email', 'display name', 'confidence', 'correlation', 'account'],
    implemented: true,
  },
  {
    id: 'email',
    href: '/iga/configurations/email',
    title: 'Email',
    group: 'general',
    description: 'Compose the notification emails this tenant sends, and control which ones are live.',
    actionLabel: 'Manage',
    pageDescription:
      'Every email the product can send, grouped by area. Keep our default wording or write your own, then switch it on.',
    keywords: [
      'email',
      'notification',
      'template',
      'message',
      'compose',
      'smtp',
      'mail',
      'subject',
      'body',
    ],
    implemented: true,
  },
  {
    id: 'email-v2',
    href: '/iga/configurations/email-v2',
    title: 'Email v2',
    group: 'general',
    description: 'The same emails, with the templates of each email in one sortable table.',
    actionLabel: 'Manage',
    pageDescription:
      'Every email the product sends, and the template applied to each. Open an email to see all its templates in a table.',
    keywords: ['email', 'notification', 'template', 'message', 'mail', 'v2', 'table'],
    implemented: true,
  },
  {
    id: 'branding-v2',
    href: '/iga/configurations/branding-v2',
    title: 'Branding',
    group: 'general',
    description: 'Edit the product name, logo, monogram and favicon beside a live preview.',
    actionLabel: 'Manage',
    pageDescription:
      'The logo, monogram and product name your people see in the navigation, edited beside a live preview.',
    keywords: ['brand', 'branding', 'logo', 'monogram', 'icon', 'name', 'theme', 'white label', 'v2', 'preview'],
    implemented: true,
  },
  {
    id: 'locale-regional',
    href: '/iga/configurations/locale-regional',
    title: 'General Settings',
    group: 'general',
    description: 'Usage location, nested entitlements and other tenant-wide defaults.',
    actionLabel: 'Manage',
    pageDescription:
      'Tenant-wide defaults: the usage location, and whether entitlements can be linked to each other.',
    keywords: [
      'general',
      'usage location',
      'nested entitlements',
      'child entitlements',
      'entitlement hierarchy',
      'iso',
      'country',
      'location',
      'm365',
      'license',
      'locale',
      'region',
    ],
    implemented: true,
  },
  {
    id: 'onboarding-forms',
    href: '/iga/configurations/onboarding-forms',
    title: 'External Onboarding Forms',
    group: 'general',
    description: 'Build the forms people fill in to onboard an external person, and keep their versions.',
    actionLabel: 'Manage forms',
    pageDescription:
      'Build the forms people fill in to onboard an external person. Each identity type uses one form, and only a form’s active version reaches requesters.',
    keywords: ['form', 'onboarding', 'fields', 'contractor', 'vendor', 'version', 'request form', 'questions'],
    implemented: true,
  },
];

export function getSystemSettingsSection(id: string): SystemSettingsSection | undefined {
  return SYSTEM_SETTINGS_SECTIONS.find((s) => s.id === id);
}

function haystack(parts: string[]): string {
  return parts.join(' ').toLowerCase();
}

/** Groups with matching sections. A query that hits a group title keeps every item in it. */
export function filterSystemSettingsGroups(query: string) {
  const q = query.trim().toLowerCase();
  return SYSTEM_SETTINGS_GROUPS.map((group) => {
    const byGroup = SYSTEM_SETTINGS_SECTIONS.filter((s) => s.group === group.id);
    if (!q) return { group, items: byGroup };
    const groupHit = haystack([group.title, group.description]).includes(q);
    const items = groupHit
      ? byGroup
      : byGroup.filter((s) => haystack([s.title, s.description, ...s.keywords]).includes(q));
    return { group, items };
  }).filter((g) => g.items.length > 0);
}
