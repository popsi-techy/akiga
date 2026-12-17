'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { InfoBanner } from '@ds/components';
import { LicenseList } from '@/components/product/license/LicensesTab';
import type { LicensedApplication } from '@/data/license-governance';

/**
 * Application Resources › Licenses: what the application has bought and who holds it, to read only.
 * Reclaiming, dismissing and inactivity policies stay in License Governance (PDR-0009), so a decision
 * is made in one place.
 */
export function ApplicationLicensesView({ app }: { app: LicensedApplication }) {
  const router = useRouter();
  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {app.pending > 0 ? (
        <InfoBanner
          tone="warning"
          description={
            app.pending === 1
              ? '1 license is not used and waits for a decision.'
              : `${app.pending} licenses are not used and wait for a decision.`
          }
          actionLabel="Open License Governance"
          onAction={() => router.push(`/iga/license-governance/${app.id}?tab=reclaim`)}
        />
      ) : null}
      <LicenseList app={app} />
    </div>
  );
}
