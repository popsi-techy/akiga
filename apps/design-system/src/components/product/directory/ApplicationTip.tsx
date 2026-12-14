'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { AppIcon, HoverCard, InfoTip } from '@ds/components';
import type { ApplicationRow } from '@/data/directory';

/**
 * An application, one hover away — the sibling of `IdentityTip` and `GovernanceTeamTip`, so an
 * app named inside a panel can be read about without leaving it. The card carries its own link
 * out, so reading and navigating stay separate decisions.
 */
export function ApplicationTip({ app }: { app: ApplicationRow }) {
  const router = useRouter();
  return (
    <InfoTip
      label={`Details for ${app.name}`}
      content={
        <HoverCard
          leading={<AppIcon app={app.name} logoFrom={app.appType} size={36} variant="outlined" />}
          title={app.name}
          subtitle="Application"
          onOpen={() => router.push(`/iga/directory/applications/${app.id}`)}
          openLabel={`Open ${app.name}`}
          openTitle="Open Application"
          facts={[
            { label: 'App Accounts', value: <span className="tabular-nums">{app.accountCount}</span> },
            { label: 'Entitlements', value: <span className="tabular-nums">{app.entitlementCount}</span> },
          ]}
        >
          {app.description ? <p className="text-body-sm text-text-secondary">{app.description}</p> : null}
        </HoverCard>
      }
    />
  );
}
