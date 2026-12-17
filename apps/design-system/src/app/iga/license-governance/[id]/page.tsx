'use client';

import * as React from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import type { TabItem } from '@ds/components';
import { DetailNotFound, DetailShell, DetailShellSkeleton } from '@/components/product/directory';
import { ApplicationAvatar } from '@/components/product/directory/appResources';
import { InactivityPoliciesTab } from '@/components/product/license/InactivityPoliciesTab';
import { LicensesTab } from '@/components/product/license/LicensesTab';
import { ReclaimCandidatesTab } from '@/components/product/license/ReclaimCandidatesTab';
import { getLicensedApplication, type CandidateStatus, type LicensedApplication } from '@/data/license-governance';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';

const TABS = ['licenses', 'reclaim', 'policies'];

/** One application's licenses, the ones to reclaim, and the policies that find them. `?tab=` opens a tab. */
function LicenseDetails() {
  const id = String(useParams().id);
  const requested = useSearchParams().get('tab') ?? '';
  const [tab, setTab] = React.useState(TABS.includes(requested) ? requested : 'licenses');
  const [status, setStatus] = React.useState<CandidateStatus>('pending');
  // undefined while the store loads, null when the application has no licenses.
  const [app, setApp] = React.useState<LicensedApplication | null | undefined>();
  const refresh = React.useCallback(() => setApp(getLicensedApplication(id)), [id]);
  React.useEffect(() => refresh(), [refresh]);
  useSetBreadcrumbs(app ? [{ label: 'License Governance', href: '/iga/license-governance' }, { label: app.name }] : null);

  if (app === undefined) return <DetailShellSkeleton />;
  if (!app) return <DetailNotFound title="Application Not Found" backHref="/iga/license-governance" backLabel="Back to License Governance" />;

  const tabs: TabItem[] = [
    { value: 'licenses', label: 'Licenses', count: app.licenses.length },
    { value: 'reclaim', label: 'Reclaim Candidates', count: app.pending },
    { value: 'policies', label: 'Policies', count: app.policies.length },
  ];

  return (
    <DetailShell
      avatar={<ApplicationAvatar id={app.id} name={app.name} />}
      title={app.name}
      description="Track license usage and reclaim licenses that nobody uses."
      tabs={tabs}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'licenses' ? (
        <LicensesTab
          app={app}
          onChanged={refresh}
          onShowCandidates={(s) => {
            setStatus(s);
            setTab('reclaim');
          }}
        />
      ) : tab === 'reclaim' ? (
        <ReclaimCandidatesTab app={app} status={status} onStatus={setStatus} onChanged={refresh} onShowPolicies={() => setTab('policies')} />
      ) : (
        <InactivityPoliciesTab app={app} onChanged={refresh} />
      )}
    </DetailShell>
  );
}

/** Under Suspense: `useSearchParams` fails the static build without a boundary. */
export default function LicenseDetailsPage() {
  return (
    <React.Suspense fallback={<DetailShellSkeleton />}>
      <LicenseDetails />
    </React.Suspense>
  );
}
