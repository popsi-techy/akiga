'use client';

import * as React from 'react';
import Link from 'next/link';
import Groups from '@mui/icons-material/Groups';
import LinkOff from '@mui/icons-material/LinkOff';
import SupervisorAccount from '@mui/icons-material/SupervisorAccount';
import PersonOff from '@mui/icons-material/PersonOff';
import EventBusy from '@mui/icons-material/EventBusy';
import NoAccounts from '@mui/icons-material/NoAccounts';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import { Avatar, Card, CardLink, DonutChart, EmptyState, IconTile, StatusChip, type IconTileTone } from '@ds/components';
import GppMaybe from '@mui/icons-material/GppMaybe';
import GppMaybeOutlined from '@mui/icons-material/GppMaybeOutlined';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined';
import { IDENTITY_STATUS } from '@/components/product/directory/identityStatus';
import {
  ORPHANS,
  byKind,
  identityExceptionLists,
  managerCoverage,
  orphanAccountCount,
  orphanAccounts,
  type ExceptionPerson,
} from '@/data/identity-insights';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { SodUsersCard } from '@/components/product/sod/SodUsersCard';
import { sodUsers } from '@/data/dashboard';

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
 * nothing until you know whether the estate is 20 accounts or 20,000. Then who answers
 * for each person (manager coverage) beside the people holding SoD conflicts, then this
 * the identity exceptions.
 */
/**
 * `v1` gives each risk its own card. `v2` folds the three risks an administrator acts on (orphan
 * accounts, user identities in SoD conflict, external identities past their end date) into one
 * Risk Analysis card, a row per risk like the Dashboard's Quick Actions, so the estate's problems
 * read in one place and the cards below stay about the population.
 */
export function AllIdentitiesOverview({ variant = 'v1' }: { variant?: 'v1' | 'v2' }) {
  useSetBreadcrumbs([{ label: 'Identities' }, { label: 'All Identities' }]);

  // Everything here reads stores that live in this browser (manager overrides, the orphan
  // lifecycle, created identities), so it is computed after mount — never on the server, where
  // it would count differently and fail hydration.
  const [data, setData] = React.useState<ReturnType<typeof snapshot> | null>(null);
  React.useEffect(() => setData(snapshot()), []);
  if (!data) return null;
  const { kinds, managers, issues, orphans, orphanTotal } = data;
  const kindTotal = kinds.reduce((n, k) => n + k.value, 0);

  const classificationCard = (
        <Card title="Identity Classification" icon={<Groups />}>
          <div className="flex h-full items-center justify-center">
            <DonutChart
              segments={kinds}
              size={152}
              centerValue={kindTotal}
              centerLabel="identities"
              ariaLabel={`${kindTotal} identities: ${kinds.map((s) => `${s.label} ${s.value}`).join(', ')}`}
            />
          </div>
        </Card>
  );

  const managerCard = (
        <Card
          title="Manager Coverage of Internal Identities"
          icon={<SupervisorAccount />}
          action={<CardLink href={USERS_HREF} label="Internal Identities" />}
        >
          {/* The same donut as Identity Classification: two groups, counts in the legend. */}
          <div className="flex h-full items-center justify-center">
            <DonutChart
              segments={[
                { label: 'With Manager', value: managers.covered, color: 'var(--ds-color-status-success-fill)' },
                { label: 'No Manager', value: managers.total - managers.covered, color: 'var(--ds-color-status-danger-solid)' },
              ]}
              size={152}
              centerValue={managers.total}
              centerLabel="active"
              ariaLabel={`${managers.total} active internal identities: ${managers.covered} with a manager, ${managers.total - managers.covered} with no manager`}
            />
          </div>
        </Card>
  );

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

      {variant === 'v2' ? (
        <>
          <div className="grid gap-5 lg:grid-cols-2">
            {classificationCard}
            <RiskAnalysisCard
              rows={[
                {
                  label: 'Orphan Accounts',
                  icon: <LinkOffOutlined />,
                  count: orphanTotal,
                  href: ORPHANS,
                  tone: 'warning',
                },
                {
                  label: 'User Identities With SoD Violations',
                  icon: <GppMaybeOutlined />,
                  count: data.sodTotal,
                  href: SOD_VIOLATIONS_HREF,
                  tone: 'danger',
                },
                {
                  label: 'External Identities Past Their End Date',
                  icon: <EventBusyOutlined />,
                  count: issues.expiredExternal.length,
                  href: EXTERNALS_HREF,
                  tone: 'warning',
                },
              ]}
            />
          </div>
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            {managerCard}
            <ExceptionCard
              title="Inactive Internal Identities Still Holding Accounts"
              icon={<PersonOff />}
              people={issues.inactiveWithAccounts}
              href={USERS_HREF}
              empty={{ title: 'No Leftover Accounts', description: 'Every inactive identity has had its accounts removed.' }}
            />
            <ExceptionCard
              title="Active Internal Identities with No Accounts"
              icon={<NoAccounts />}
              people={issues.noAccount}
              href={USERS_HREF}
              empty={{ title: 'Everyone Has an Account', description: 'Every active internal identity holds at least one account.' }}
            />
          </div>
        </>
      ) : (
        <>
      {/* ---- row 1: who exists, and what nobody owns ---- */}
      <div className="grid gap-5 lg:grid-cols-2">
        {classificationCard}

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

      {/* ---- row 2: who answers for each person, and the conflicts they hold ---- */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {managerCard}
        {/* The people behind the open SoD violations: the same card as the main Dashboard's. */}
        <SodUsersCard />
      </div>

      {/* ---- rows 3 and 4: the identity exceptions, two to a row ---- */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <ExceptionCard
          title="Inactive Internal Identities Still Holding Accounts"
          icon={<PersonOff />}
          people={issues.inactiveWithAccounts}
          href={USERS_HREF}
          empty={{ title: 'No Leftover Accounts', description: 'Every inactive identity has had its accounts removed.' }}
        />
        <ExceptionCard
          title="External Identities Past Their End Date"
          icon={<EventBusy />}
          people={issues.expiredExternal}
          href={EXTERNALS_HREF}
          empty={{ title: 'No Expired External Access', description: 'Every external identity is within its access dates.' }}
        />
        <ExceptionCard
          title="Active Internal Identities with No Accounts"
          icon={<NoAccounts />}
          people={issues.noAccount}
          href={USERS_HREF}
          empty={{ title: 'Everyone Has an Account', description: 'Every active internal identity holds at least one account.' }}
        />
      </div>
        </>
      )}
    </div>
  );
}


function snapshot() {
  return {
    kinds: byKind(),
    orphans: orphanAccounts(4),
    orphanTotal: orphanAccountCount(),
    managers: managerCoverage(),
    sodTotal: sodUsers().total,
    issues: identityExceptionLists(),
  };
}

const USERS_HREF = '/iga/directory/user-identities';

const EXTERNALS_HREF = '/iga/directory/external-identities';

const SOD_VIOLATIONS_HREF = '/iga/sod-policy-violations';

interface RiskRow {
  label: string;
  icon: React.ReactNode;
  count: number;
  href: string;
  /** How serious the risk is when it has anything in it. */
  tone: IconTileTone;
}

/**
 * The estate's open risks in one card, one row each, like the Dashboard's Quick Actions: the tile
 * says how serious, the count in brackets says how many, and the row opens the list behind it. A risk with
 * nothing in it stays on the card, calm and at 0, so the reader sees it was checked.
 */
function RiskAnalysisCard({ rows }: { rows: RiskRow[] }) {
  return (
    <Card title="Risk Analysis" icon={<GppMaybe />} padding="none">
      <ul>
        {rows.map((r) => (
          <li key={r.label} className="border-b border-border-subtle last:border-b-0">
            <Link
              href={r.href}
              className="flex items-center gap-3 px-1 py-3.5 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
            >
              <IconTile icon={r.icon} tone={r.count ? r.tone : 'success'} />
              <span className="min-w-0 flex-1 truncate text-body-medium text-text-primary">
                {r.label} ({r.count})
              </span>
              <ChevronRightOutlined sx={{ fontSize: 20, color: 'var(--ds-color-icon-default)' }} />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** How urgent days past an end date are: up to a week, up to a month, then beyond. */
function agingIntent(days: number): 'warning' | 'caution' | 'danger' {
  if (days <= 7) return 'warning';
  if (days <= 30) return 'caution';
  return 'danger';
}

/**
 * One identity exception as its own card: the people in it (up to five), each opening their
 * identity, with the full count in the header. Same shape as Orphan Accounts.
 */
function ExceptionCard({
  title,
  icon,
  people,
  href,
  empty,
}: {
  title: string;
  icon: React.ReactNode;
  people: ExceptionPerson[];
  href: string;
  empty: { title: string; description: string };
}) {
  return (
    <Card
      title={title}
      icon={icon}
      padding="none"
      action={people.length > 0 ? <CardLink href={href} label={title} count={people.length} /> : undefined}
    >
      {people.length === 0 ? (
        <div className="py-8">
          <EmptyState icon={<CheckCircleOutlined />} title={empty.title} description={empty.description} />
        </div>
      ) : (
        <ul>
          {people.slice(0, 5).map((person) => (
            <li key={person.id} className="border-b border-border last:border-b-0">
              <Link
                href={person.href}
                className="flex items-center gap-3 px-1 py-3 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
              >
                <Avatar name={person.name} size="sm" kind="person" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body-sm-medium text-text-primary">{person.name}</span>
                  <span className="block truncate text-caption text-text-secondary">{person.note}</span>
                </span>
                {/* A lifecycle status, so the chip keeps its dot (ADR-0022). */}
                {person.status ? (
                  <StatusChip intent={IDENTITY_STATUS[person.status].intent} label={IDENTITY_STATUS[person.status].label} />
                ) : null}
                {person.aside ? (
                  // Ages from yellow to red: a week past, a month past, beyond. A measure, not a
                  // lifecycle state, so no dot (ADR-0022).
                  <span className="shrink-0" title={person.title}>
                    <StatusChip intent={agingIntent(person.daysPast ?? 0)} dot={false} label={person.aside} />
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
