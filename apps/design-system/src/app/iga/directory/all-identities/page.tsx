'use client';

import * as React from 'react';
import Link from 'next/link';
import Groups from '@mui/icons-material/Groups';
import LinkOff from '@mui/icons-material/LinkOff';
import SupervisorAccount from '@mui/icons-material/SupervisorAccount';
import SyncAlt from '@mui/icons-material/SyncAlt';
import ChevronRight from '@mui/icons-material/ChevronRight';
import PersonOff from '@mui/icons-material/PersonOff';
import EventBusy from '@mui/icons-material/EventBusy';
import NoAccounts from '@mui/icons-material/NoAccounts';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import { Avatar, Card, CardLink, DonutChart, EmptyState, StackedBar, StatusChip } from '@ds/components';
import {
  ORPHANS,
  byKind,
  identityExceptionLists,
  lifecycleThisMonth,
  managerCoverage,
  orphanAccountCount,
  orphanAccounts,
  type ExceptionPerson,
} from '@/data/identity-insights';
import { formatDate } from '@/lib/datetime';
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
 * nothing until you know whether the estate is 20 accounts or 20,000. Then who answers
 * for each person (manager coverage) beside the people holding SoD conflicts, then this
 * month's joiners, movers and leavers beside the identity exceptions.
 */
export default function AllIdentitiesPage() {
  useSetBreadcrumbs([{ label: 'Identities' }, { label: 'All Identities' }]);

  // Everything here reads stores that live in this browser (manager overrides, the orphan
  // lifecycle, created identities), so it is computed after mount — never on the server, where
  // it would count differently and fail hydration.
  const [data, setData] = React.useState<ReturnType<typeof snapshot> | null>(null);
  React.useEffect(() => setData(snapshot()), []);
  if (!data) return null;
  const { kinds, orphans, orphanTotal, managers, lifecycle, issues } = data;
  const runTotal = lifecycle.completed + lifecycle.inProgress + lifecycle.failed.length;
  const kindTotal = kinds.reduce((n, k) => n + k.value, 0);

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

      {/* ---- row 2: who answers for each person, and the conflicts they hold ---- */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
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
              thickness={14}
              centerValue={managers.total}
              centerLabel="active"
              ariaLabel={`${managers.total} active internal identities: ${managers.covered} with a manager, ${managers.total - managers.covered} with no manager`}
            />
          </div>
        </Card>

        {/* The people behind the open SoD violations: the same card as the main Dashboard's. */}
        <SodUsersCard />
      </div>

      {/* ---- row 3: what changed this month, and inactive people still holding access ---- */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card
          title="Joiners, Movers and Leavers"
          icon={<SyncAlt />}
          padding="none"
          action={<span className="text-caption text-text-secondary">{lifecycle.month}</span>}
        >
          <div className="px-1 pb-4 pt-3">
            {/* 1. What happened: the three lifecycle events. */}
            <div className="grid grid-cols-3 divide-x divide-border-subtle">
              {lifecycle.events.map((e, i) => (
                <div key={e.label} className={i === 0 ? 'pr-4' : 'px-4'}>
                  <div className="text-caption text-text-secondary">{e.label}</div>
                  <div className="mt-0.5 text-h3 tabular-nums text-text-primary">{e.count}</div>
                </div>
              ))}
            </div>

            {/* 2. How those runs ended: the same runs split by outcome, adding up to the total. */}
            <div className="mt-5">
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <h4 className="text-caption-strong text-text-secondary">Run Status</h4>
                <span className="text-caption tabular-nums text-text-secondary">{runTotal} runs</span>
              </div>
              <StackedBar
                size="sm"
                ariaLabel={`${runTotal} lifecycle runs: ${lifecycle.completed} completed, ${lifecycle.inProgress} in progress, ${lifecycle.failed.length} failed`}
                segments={[
                  { label: 'Completed', value: lifecycle.completed, color: 'var(--ds-color-status-success-fill)' },
                  { label: 'In Progress', value: lifecycle.inProgress, color: 'var(--ds-color-status-info-solid)' },
                  { label: 'Failed', value: lifecycle.failed.length, color: 'var(--ds-color-status-danger-solid)' },
                ]}
              />
            </div>
          </div>

          {/* 3. What needs a look: each failed run, whole row opens it. */}
          {lifecycle.failed.length > 0 && (
            <div className="border-t border-border">
              <h4 className="px-1 pb-1 pt-3 text-caption-strong text-text-secondary">
                Failed Runs ({lifecycle.failed.length})
              </h4>
              <ul>
                {lifecycle.failed.slice(0, 3).map((f) => (
                  <li key={f.id} className="border-b border-border-subtle last:border-b-0">
                    <Link
                      href={`/iga/automation/workflows/${f.workflowId}?tab=history`}
                      className="flex items-center gap-3 px-1 py-2.5 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
                    >
                      <Avatar name={f.name} size="sm" kind="person" />
                      <span className="min-w-0 flex-1 truncate text-body-sm-medium text-text-primary">{f.name}</span>
                      <StatusChip intent="neutral" dot={false} label={f.kind} />
                      <span className="w-[84px] shrink-0 text-right text-caption tabular-nums text-text-secondary">
                        {formatDate(f.startedAt)}
                      </span>
                      <ChevronRight sx={{ fontSize: 18 }} className="shrink-0 text-icon" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <ExceptionCard
          title="Inactive Internal Identities Still Holding Accounts"
          icon={<PersonOff />}
          people={issues.inactiveWithAccounts}
          href={USERS_HREF}
          empty={{ title: 'No Leftover Accounts', description: 'Every inactive identity has had its accounts removed.' }}
        />
      </div>

      {/* ---- row 4: access with no end in sight, and people with no access at all ---- */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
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
    </div>
  );
}


function snapshot() {
  return {
    kinds: byKind(),
    orphans: orphanAccounts(5),
    orphanTotal: orphanAccountCount(),
    managers: managerCoverage(),
    lifecycle: lifecycleThisMonth(),
    issues: identityExceptionLists(),
  };
}

const USERS_HREF = '/iga/directory/user-identities';

const EXTERNALS_HREF = '/iga/directory/external-identities';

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
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
