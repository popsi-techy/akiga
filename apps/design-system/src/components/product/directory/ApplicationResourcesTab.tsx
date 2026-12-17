'use client';

import * as React from 'react';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import { Card, NavList } from '@ds/components';
import type { AppAccountRow, EntitlementRow } from '@/data/directory';
import { ApplicationAccountsTab, ApplicationEntitlementsTab } from './ApplicationInventoryTabs';
import { AppResourcesView } from './AppResourcesView';
import { ApplicationLicensesView } from './ApplicationLicensesView';
import { listAppResources } from '@/data/app-resources';
import { getLicensedApplication } from '@/data/license-governance';

export type ApplicationResourceView = 'accounts' | 'entitlements' | 'resources' | 'licenses';

/**
 * Application Resources — what this application holds, as its own tab beside Sync.
 *
 * The same shape as Owners: a NavList rail of resource types (Accounts, Entitlements, Resources, and Licenses
 * when the application has any, each with its count) and the selected type's list beside it, with search, export, add and import. Sync keeps
 * only how the inventory got here — its history — so "what is in it" and "how it was pulled
 * in" are two tabs, not two views of one.
 *
 */
export function ApplicationResourcesTab({
  applicationId,
  applicationName,
  appType,
  accounts,
  entitlements,
  provisioning,
  view: viewProp,
  onView,
  onChanged,
}: {
  applicationId: string;
  applicationName: string;
  /** The application type, which decides the resource types it has (Jira projects, GitHub repositories). */
  appType: string;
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
  const licensed = getLicensedApplication(applicationId);
  const asked = viewProp ?? uncontrolled;
  // A link can ask for licenses on an application that has none.
  const view = asked === 'licenses' && !licensed ? 'accounts' : asked;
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
              { id: 'resources', icon: <Inventory2Outlined sx={{ fontSize: 18 }} />, label: 'Resources', count: listAppResources(applicationId).length },
              ...(licensed
                ? [{ id: 'licenses', icon: <WorkspacePremiumOutlined sx={{ fontSize: 18 }} />, label: 'Licenses', count: licensed.licenses.length }]
                : []),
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
          ) : view === 'licenses' && licensed ? (
            <ApplicationLicensesView app={licensed} />
          ) : view === 'resources' ? (
            <AppResourcesView applicationId={applicationId} appType={appType} />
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
