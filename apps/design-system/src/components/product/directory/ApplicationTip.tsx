'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import { AppIcon, Tooltip } from '@ds/components';
import type { ApplicationRow } from '@/data/directory';

/**
 * An application, one hover away — the sibling of `IdentityTip` and `GovernanceTeamTip`, so an
 * app named inside a panel can be read about without leaving it. The card carries its own link
 * out, so reading and navigating stay separate decisions.
 */
export function ApplicationTip({ app }: { app: ApplicationRow }) {
  return (
    <Tooltip variant="card" placement="top" title={<ApplicationCard app={app} />}>
      {/* A `span`, not a button: this sits inside rows and panels that may themselves be
          clickable, and a button inside a button is invalid. */}
      <span
        tabIndex={0}
        aria-label={`Details for ${app.name}`}
        onClick={(e) => e.stopPropagation()}
        className="inline-grid shrink-0 cursor-help place-items-center rounded-full align-middle text-icon-subtle transition-colors hover:text-icon focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        <InfoOutlined sx={{ fontSize: 14 }} />
      </span>
    </Tooltip>
  );
}

function ApplicationCard({ app }: { app: ApplicationRow }) {
  const router = useRouter();
  return (
    <div className="w-[288px] text-left">
      <div className="flex items-center gap-2.5 px-3.5 pb-3 pt-3.5">
        <AppIcon app={app.name} logoFrom={app.appType} size={36} variant="outlined" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-h5 leading-tight text-text-primary">{app.name}</span>
          <span className="block truncate text-caption text-text-tertiary">Application</span>
        </span>
        <button
          type="button"
          onClick={() => router.push(`/iga/directory/applications/${app.id}`)}
          aria-label={`Open ${app.name}`}
          title="Open Application"
          className="-mr-1 shrink-0 rounded-md p-1 text-icon transition-colors hover:bg-surface-hover hover:text-text-brand"
        >
          <OpenInNewOutlined sx={{ fontSize: 16 }} />
        </button>
      </div>
      <div className="space-y-3 border-t border-border-subtle px-3.5 py-3">
        {app.description ? <p className="text-body-sm text-text-secondary">{app.description}</p> : null}
        <dl className="grid grid-cols-2 gap-3">
          <div>
            <dt className="text-caption text-text-tertiary">App Accounts</dt>
            <dd className="text-body-sm-strong tabular-nums text-text-primary">{app.accountCount}</dd>
          </div>
          <div>
            <dt className="text-caption text-text-tertiary">Entitlements</dt>
            <dd className="text-body-sm-strong tabular-nums text-text-primary">{app.entitlementCount}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
