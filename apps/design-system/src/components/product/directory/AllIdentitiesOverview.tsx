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
import { Avatar, Card, CardLink, DonutChart, EmptyState, IconTile, StatusChip, TextAction } from '@ds/components';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import GppGoodOutlined from '@mui/icons-material/GppGoodOutlined';
import ArrowForward from '@mui/icons-material/ArrowForward';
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
/** The checks the clean state reports on, each with where its rows would be. */
const CLEAR_CHECKS = [
  {
    title: 'No Orphan Accounts',
    text: 'Every app account is linked to a user identity.',
    link: 'App Accounts',
    href: '/iga/directory/app-accounts',
    icon: <LinkOutlined />,
  },
  {
    title: 'No SoD Violations',
    text: 'No user identity holds conflicting access.',
    link: 'SoD Violations',
    href: '/iga/sod-policy-violations',
    icon: <GppGoodOutlined />,
  },
];

export function AllIdentitiesOverview({ clearDemo = false, emptyCards = false }: { clearDemo?: boolean; emptyCards?: boolean }) {
  useSetBreadcrumbs([{ label: 'Identities' }, { label: 'All Identities' }]);

  // Everything here reads stores that live in this browser (manager overrides, the orphan
  // lifecycle, created identities), so it is computed after mount — never on the server, where
  // it would count differently and fail hydration.
  const [data, setData] = React.useState<ReturnType<typeof snapshot> | null>(null);
  React.useEffect(() => setData(snapshot()), []);
  if (!data) return null;
  const { kinds, managers, issues } = data;
  // The V2 demo: an estate with nothing orphaned and nobody in an SoD conflict.
  // The V3 demo keeps every card and shows the same clean estate as their empty states.
  const orphans = clearDemo || emptyCards ? [] : data.orphans;
  const orphanTotal = clearDemo || emptyCards ? 0 : data.orphanTotal;
  const kindTotal = kinds.reduce((n, k) => n + k.value, 0);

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
              thickness={14}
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

      {/* Nothing to act on: two slim full-width cards, one above the other, in place of two empty cards. */}
      {clearDemo && (
        <div className="mb-5 flex flex-col gap-3">
          {CLEAR_CHECKS.map((c) => (
            <section
              key={c.title}
              aria-label={c.title}
              className="flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3"
            >
              <IconTile icon={c.icon} tone="success" size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-body-sm-medium text-text-primary">{c.title}</p>
                <p className="text-caption text-text-secondary">{c.text}</p>
              </div>
              <TextAction icon={<ArrowForward />} iconPosition="end" href={c.href}>
                {c.link}
              </TextAction>
            </section>
          ))}
        </div>
      )}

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

        {!clearDemo && (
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
        )}
        {/* With nothing orphaned and nobody in conflict, the two charts share row 1. */}
        {clearDemo && managerCard}
      </div>

      {/* ---- row 2: who answers for each person, and the conflicts they hold ---- */}
      {!clearDemo && (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          {managerCard}
          {/* The people behind the open SoD violations: the same card as the main Dashboard's. */}
          <SodUsersCard empty={emptyCards} />
        </div>
      )}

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
    </div>
  );
}


function snapshot() {
  return {
    kinds: byKind(),
    orphans: orphanAccounts(4),
    orphanTotal: orphanAccountCount(),
    managers: managerCoverage(),
    issues: identityExceptionLists(),
  };
}

const USERS_HREF = '/iga/directory/user-identities';

const EXTERNALS_HREF = '/iga/directory/external-identities';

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
