'use client';

import * as React from 'react';
import Link from 'next/link';
import Groups from '@mui/icons-material/Groups';
import LinkOff from '@mui/icons-material/LinkOff';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import Policy from '@mui/icons-material/Policy';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import { Avatar, Card, CardLink, DonutChart, EmptyState } from '@ds/components';
import {
  ORPHANS,
  byKind,
  orphanAccountCount,
  orphanAccounts,
  sodByPopulation,
} from '@/data/identity-insights';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { SodUsersCard } from '@/components/product/sod/SodUsersCard';

/**
 * All Identities — the overview of who exists and what is wrong with it.
 *
 * ## The rule the whole page is built on
 *
 * **No number is a dead end.** Every tile, every queue row, every legend entry
 * carries the route that lists exactly those rows. The failure mode of most IGA
 * dashboards is a wall of figures with no verb: the reader learns there are four
 * orphan accounts and then has to go and rebuild that filter by hand on another
 * screen. A count that cannot be opened is decoration.
 *
 * ## Reading order: population, then what conflicts
 *
 * The population comes first because it is the denominator — "4 orphans" means
 * nothing until you know whether the estate is 20 accounts or 20,000. Then SoD: the
 * violations by identity type, and beside them the people behind them (the main
 * Dashboard's card).
 */
export default function AllIdentitiesPage() {
  useSetBreadcrumbs([{ label: 'Identities' }, { label: 'All Identities' }]);

  // Everything here reads stores that live in this browser (manager overrides, the orphan
  // lifecycle, created identities), so it is computed after mount — never on the server, where
  // it would count differently and fail hydration.
  const [data, setData] = React.useState<ReturnType<typeof snapshot> | null>(null);
  React.useEffect(() => setData(snapshot()), []);
  if (!data) return null;
  const { kinds, orphans, orphanTotal, sod } = data;
  const kindTotal = kinds.reduce((n, k) => n + k.value, 0);
  const sodTotal = sod.reduce((n, s) => n + s.value, 0);

  return (
    // No scroll container of its own: `<main>` in the IGA layout already scrolls.
    <div>
      {/* Why this page exists beside the main Dashboard: that one is the whole programme
          (certifications, requests, approvals); this one is the identity estate itself —
          every kind of identity, who answers for it, and what is wrong with it. */}
      <div className="mb-6">
        <h1 className="text-h2 text-text-primary">
          All Identities,{' '}
          <span className="font-normal text-text-secondary">
            Every identity type in one view
          </span>
        </h1>
      </div>

      {/* ---- row 1: who exists, and what nobody owns ---- */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Identity Classification" icon={<Groups />}>
          <div className="flex h-full items-center justify-center">
            <DonutChart
              segments={kinds}
              size={152}
              thickness={14}
              centerValue={kindTotal}
              centerLabel="identities"
              ariaLabel={`${kindTotal} identities: ${kinds.map((s) => `${s.label} ${s.value}`).join(', ')}`}
            />
          </div>
        </Card>

        <Card
          title="Orphan Accounts"
          icon={<LinkOff />}
          padding="none"
          action={orphanTotal > 0 ? <CardLink href={ORPHANS} label="Orphan Accounts" count={orphanTotal} /> : undefined}
        >
          {orphans.length === 0 ? (
            <div className="py-8">
              <EmptyState icon={<LinkOffOutlined />} title="No Orphan Accounts" description="Every account found is linked to an identity." />
            </div>
          ) : (
            <ul>
              {orphans.map((a) => (
                <li key={a.id} className="border-b border-border last:border-b-0">
                  <Link
                    href={`/iga/directory/app-accounts/${a.id}`}
                    className="flex items-center gap-3 px-1 py-3 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
                  >
                    <Avatar name={a.accountName} size="sm" kind="entity" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body-sm-medium text-text-primary">{a.accountName}</span>
                      <span className="block truncate text-caption text-text-secondary">{a.applicationName}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* ---- row 2: SoD risk by identity type, and what needs attention ---- */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="SoD Violations by Identity Type" icon={<Policy />} action={<CardLink href={SOD_HREF} label="SoD Resolution" />}>
          {sod.every((b) => b.value === 0) ? (
            <EmptyState icon={<PolicyOutlined />} title="No Open SoD Violations" description="No identity holds a conflicting pair of access." />
          ) : (
            // The same donut as Identity Classification, in the same population colours, so a
            // wedge here reads as the same group as the wedge in the card above.
            <div className="flex h-full items-center justify-center">
              <DonutChart
                segments={sod}
                size={152}
                thickness={14}
                centerValue={sodTotal}
                centerLabel="violations"
                ariaLabel={`${sodTotal} open SoD violations: ${sod.map((s) => `${s.label} ${s.value}`).join(', ')}`}
              />
            </div>
          )}
        </Card>

        {/* Beside the SoD donut: the people behind those violations — the same card as the
            main Dashboard's. */}
        <SodUsersCard />
      </div>
    </div>
  );
}

const SOD_HREF = '/iga/reviewer/sod-resolution-v3';

function snapshot() {
  return {
    kinds: byKind(),
    orphans: orphanAccounts(5),
    orphanTotal: orphanAccountCount(),
    sod: sodByPopulation(),
  };
}
