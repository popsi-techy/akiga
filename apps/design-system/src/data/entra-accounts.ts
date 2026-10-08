/**
 * Microsoft Entra ID accounts — the demo tenant's directory.
 *
 * Entra is the identity provider, so every identity in the organisation has an account
 * in it: generated from the identity seed rather than listed, so a new identity gets its
 * Entra account for free. Admin roles go to the people whose job is administration, and
 * three accounts belong to nobody — a service account, a legacy admin and a test user —
 * so the overview's orphan figure is a count of real rows, not a number typed in.
 *
 * No imports from `seed.ts` (which spreads this into `appAccounts`): the identities are
 * passed in.
 */
import type { SeedAppAccount, SeedUserIdentity } from './seed';

export const ENTRA_APP_ID = 'app-entra';

/** Entra directory roles — the entitlements this application grants. Risk ≥ 70 is privileged. */
export const ENTRA_ROLES = [
  { id: 'ent-entra-user', name: 'User', description: 'Standard cloud identity.', risk: 16 },
  { id: 'ent-entra-guest-inviter', name: 'Guest Inviter', description: 'Invite external users into the tenant.', risk: 34 },
  { id: 'ent-entra-security-reader', name: 'Security Reader', description: 'Read security reports and settings.', risk: 42 },
  { id: 'ent-entra-helpdesk-admin', name: 'Helpdesk Administrator', description: 'Reset passwords for non-administrators.', risk: 62 },
  { id: 'ent-entra-user-admin', name: 'User Administrator', description: 'Create and manage users and groups.', risk: 78 },
  { id: 'ent-entra-exchange-admin', name: 'Exchange Administrator', description: 'Manage mailboxes and mail flow.', risk: 80 },
  { id: 'ent-entra-app-admin', name: 'Application Administrator', description: 'Manage enterprise applications and app registrations.', risk: 84 },
  { id: 'ent-entra-pra', name: 'Privileged Role Administrator', description: 'Assign directory roles, including Global Administrator.', risk: 94 },
  { id: 'ent-entra-admin', name: 'Global Administrator', description: 'Full administration of the tenant.', risk: 96 },
] as const;

export const PRIVILEGED_RISK = 70;

/** Who holds which admin roles, beyond the User role everyone has. */
const ADMIN_ROLES: Record<string, string[]> = {
  'o-catherine': ['ent-entra-admin', 'ent-entra-security-reader'],
  'o-marcus': ['ent-entra-pra', 'ent-entra-user-admin'],
  'o-liam': ['ent-entra-app-admin', 'ent-entra-admin'],
  'o-frank': ['ent-entra-app-admin'],
  'o-henry': ['ent-entra-exchange-admin', 'ent-entra-helpdesk-admin'],
  'o-olivia': ['ent-entra-security-reader'],
  'o-grace': ['ent-entra-guest-inviter'],
  'o-hana': ['ent-entra-helpdesk-admin'],
  // An external with a standing admin role — the kind of grant a review should catch.
  'x-viktor': ['ent-entra-user-admin', 'ent-entra-pra'],
};

/** Accounts no identity claims. */
const ORPHANS: SeedAppAccount[] = [
  { id: 'aa-entra-svc-backup', accountName: 'svc-backup@acme.onmicrosoft.com', email: '', applicationId: ENTRA_APP_ID, identityId: null, entitlementIds: ['ent-entra-user', 'ent-entra-exchange-admin'] },
  { id: 'aa-entra-adm-legacy', accountName: 'adm-legacy@acme.onmicrosoft.com', email: '', applicationId: ENTRA_APP_ID, identityId: null, entitlementIds: ['ent-entra-user', 'ent-entra-admin'] },
  { id: 'aa-entra-test-user', accountName: 'test.user@acme.onmicrosoft.com', email: '', applicationId: ENTRA_APP_ID, identityId: null, entitlementIds: ['ent-entra-user'] },
];

/** Identities still waiting on approval have no tenant account yet. */
const NO_ACCOUNT_YET = new Set(['pending-approval', 'pending-sponsor']);

export function entraAccountsFor(identities: SeedUserIdentity[]): SeedAppAccount[] {
  const people = identities
    .filter((i) => !NO_ACCOUNT_YET.has(i.status))
    .map((i) => ({
      id: `aa-entra-${i.id}`,
      accountName: i.email,
      email: i.email,
      applicationId: ENTRA_APP_ID,
      identityId: i.id,
      entitlementIds: ['ent-entra-user', ...(ADMIN_ROLES[i.id] ?? [])],
    }));
  return [...people, ...ORPHANS];
}
