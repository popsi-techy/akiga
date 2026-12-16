'use client';

import * as React from 'react';
import { listAppAccounts, listApplications, listEntitlementRows, listUserIdentities } from '@/data/directory';
import { IdentityTip } from './IdentityTip';
import { AccountTip } from './AccountTip';
import { EntitlementTip } from './EntitlementTip';
import { ApplicationTip } from './ApplicationTip';
import { fallbackRisk } from './SyncChangesDrawer';

/**
 * A record named in a details panel, with its hover card beside it: the value, then the ⓘ that
 * opens the record's card (IdentityTip, AccountTip, EntitlementTip, ApplicationTip). Each lookup
 * may fail (a record since removed, or one only the connector knows); the value then stands alone.
 */
export function WithRecordTip({ tip, children }: { tip: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="min-w-0">{children}</span>
      {tip}
    </span>
  );
}

export function IdentityTipFor({ id, name }: { id?: string | null; name?: string | null }) {
  const identity = listUserIdentities().find((u) => (id ? u.id === id : name ? u.name === name : false));
  return identity ? <IdentityTip identity={identity} /> : null;
}

export function AccountTipFor({ id, name, applicationId }: { id?: string | null; name?: string | null; applicationId?: string }) {
  const a = listAppAccounts().find((x) => (id ? x.id === id : x.accountName === name && (!applicationId || x.applicationId === applicationId)));
  if (!a) return null;
  const identity = a.identityId ? listUserIdentities().find((u) => u.id === a.identityId) : undefined;
  return (
    <AccountTip
      account={{
        id: a.id,
        accountName: a.accountName,
        email: a.email,
        applicationName: a.applicationName,
        identity: identity ? { name: identity.name, email: identity.email } : null,
        risk: fallbackRisk(`${a.applicationId}:${a.id}`),
      }}
    />
  );
}

export function EntitlementTipFor({ name, applicationId }: { name?: string | null; applicationId?: string }) {
  if (!name) return null;
  const e = listEntitlementRows().find((x) => x.name === name && (!applicationId || x.applicationId === applicationId));
  return e ? <EntitlementTip entitlement={e} /> : null;
}

export function ApplicationTipFor({ id }: { id?: string }) {
  const app = id ? listApplications().find((a) => a.id === id) : undefined;
  return app ? <ApplicationTip app={app} /> : null;
}
