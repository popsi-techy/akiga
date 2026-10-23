'use client';

import * as React from 'react';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import { Card, NavList } from '@ds/components';
import type { AppAccountRow, EntitlementRow } from '@/data/directory';
import { ApplicationAccountsTab, ApplicationEntitlementsTab } from './ApplicationInventoryTabs';

export type ApplicationResourceView = 'accounts' | 'entitlements';

/**
 * Application Resources — what this application holds, as its own tab beside Sync.
 *
 * The same shape as Owners: a NavList rail of resource types (Accounts, Entitlements, each with
 * its count) and the selected type's list beside it, with search, export, add and import. Sync keeps
 * only how the inventory got here — its history — so "what is in it" and "how it was pulled
 * in" are two tabs, not two views of one.
 *
 */
export function ApplicationResourcesTab({
  applicationId,
  applicationName,
  accounts,
  entitlements,
  provisioning,
  view: viewProp,
  onView,
  onChanged,
}: {
  applicationId: string;
  applicationName: string;
  accounts: AppAccountRow[];
  entitlements: EntitlementRow[];
  /** Whether IGA provisions to this application. */
  provisioning: boolean;
  /** Which rail item is open; the page drives it so links can land on a type. */
  view?: ApplicationResourceView;
  onView?: (view: ApplicationResourceView) => void;
  onChanged: () => void;
}) {
  const [uncontrolled, setUncontrolled] = React.useState<ApplicationResourceView>('accounts');
  const view = viewProp ?? uncontrolled;
  const setView = (next: ApplicationResourceView) => {
    onView?.(next);
    if (viewProp === undefined) setUncontrolled(next);
  };
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="grid min-h-0 flex-1 grid-cols-[240px_minmax(0,1fr)] gap-5">
        <Card padding="2xs" className="h-full min-h-0 w-[240px]">
          <NavList
            ariaLabel="Application resource"
            value={view}
            onChange={(id) => setView(id as ApplicationResourceView)}
            items={[
              { id: 'accounts', icon: <PeopleOutlined sx={{ fontSize: 18 }} />, label: 'Accounts', count: accounts.length },
              { id: 'entitlements', icon: <ShieldOutlined sx={{ fontSize: 18 }} />, label: 'Entitlements', count: entitlements.length },
            ]}
          />
        </Card>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {view === 'accounts' ? (
            <ApplicationAccountsTab
              applicationId={applicationId}
              applicationName={applicationName}
              accounts={accounts}
              onChanged={onChanged}
            />
          ) : (
            <ApplicationEntitlementsTab
              applicationId={applicationId}
              entitlements={entitlements}
              onChanged={onChanged}
            />
          )}
        </div>
      </div>

    </div>
  );
}

export default ApplicationResourcesTab;
