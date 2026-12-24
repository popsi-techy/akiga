'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import EventBusy from '@mui/icons-material/EventBusy';
import NoAccounts from '@mui/icons-material/NoAccounts';
import PersonOff from '@mui/icons-material/PersonOff';
import Speed from '@mui/icons-material/Speed';
import SupervisorAccount from '@mui/icons-material/SupervisorAccount';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import { Avatar, Card, CardLink, DonutChart, NavCard } from '@ds/components';
import { CARD_ROWS, DashboardEmpty, DashboardRow } from '@/components/product/dashboard/DashboardList';
import { SodUsersCard } from '@/components/product/sod/SodUsersCard';
import { listWorkforceIdentities } from '@/data/directory';
import { identityExceptionLists, managerCoverage, population, type ExceptionPerson } from '@/data/identity-insights';
import { riskReader } from '@/data/identity-risk';
import { listAiAgents } from '@/data/non-human-identities';
import { adminGroup } from '@/lib/iga-navigation';
import { formatDate } from '@/lib/datetime';
import { RISK_TIER_LABEL, type RiskTier } from '@/lib/risk';
import { useReturnToPage } from '@/lib/use-return-to-page';

const INTERNAL = '/iga/directory/user-identities';
const EXTERNAL = '/iga/directory/external-identities';

/** The pages in the Identities group that hold identities. An account belongs to one and a group holds accounts, so neither is here. */
const IDENTITY_PAGES = ['user-identities', 'external-identities', 'non-human-identities'];

/**
 * Identities: which types of identity exist, each a card that opens its list, then what is wrong
 * with them, a dashboard card per risk (PDR-0020). Every count opens the list filtered to exactly
 * the rows it counted.
 */
export function AllIdentitiesOverview() {
  const router = useRouter();
  const returns = useReturnToPage();
  // The stores live in this browser, so everything is worked out after mount.
  const [data, setData] = React.useState<ReturnType<typeof snapshot> | null>(null);
  React.useEffect(() => setData(snapshot()), [returns]);
  if (!data) return null;
  const types = (adminGroup('identities')?.children ?? []).filter((p) => IDENTITY_PAGES.includes(p.id));

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h2 text-text-primary">
        Identities, <span className="font-normal text-text-secondary">Every identity type in one view</span>
      </h1>

      <div className={`grid gap-4 sm:grid-cols-2 ${types.length > 2 ? 'lg:grid-cols-3' : ''}`}>
        {types.map((page) => {
          const Icon = page.icon;
          return (
            <NavCard
              key={page.id}
              iconStyle="plain"
              icon={<Icon sx={{ fontSize: 18 }} />}
              title={page.label}
              count={data.counts[page.id]}
              countStyle="stat"
              description={page.description}
              onClick={() => router.push(page.href)}
            />
          );
        })}
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-h5 text-text-primary">Risks</h2>
        {/* Two to a row wherever each gets 300px, measured on the page, not the window: the sidebar opens and closes. */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(max(300px,calc(50%-8px)),1fr))] gap-4">
          <RiskLevelsCard levels={data.levels} />
          <SodUsersCard title="SoD Policy Violations" />
          {data.lists.map((list) => (
            <PeopleCard key={list.title} {...list} />
          ))}
        </div>
      </section>
    </div>
  );
}

/** The product's risk ramp, as chart marks. */
const LEVELS: { tier: RiskTier; color: string }[] = [
  { tier: 'critical', color: 'var(--ds-color-status-danger-mark)' },
  { tier: 'high', color: 'var(--ds-color-status-caution-mark)' },
  { tier: 'medium', color: 'var(--ds-color-status-warning-mark)' },
  { tier: 'low', color: 'var(--ds-color-status-info-mark)' },
];

interface PeopleCardProps {
  title: string;
  icon: React.ReactNode;
  people: ExceptionPerson[];
  /** The list, filtered to these people. */
  href: string;
  /** What the card says when nobody is on it. */
  empty: { title: string; description: string };
}

function snapshot() {
  const people = population();
  const issues = identityExceptionLists();
  const read = riskReader();
  // A disabled identity has no score, as on the list.
  const tiers = listWorkforceIdentities()
    .filter((p) => p.status !== 'inactive')
    .map((p) => read(p.id, p.email).tier);
  const lists: PeopleCardProps[] = [
    {
      title: 'Disabled With Accounts',
      icon: <PersonOff />,
      people: issues.inactiveWithAccounts,
      href: `${INTERNAL}?status=inactive&accounts=has`,
      empty: { title: 'No Disabled Identities With Accounts', description: 'No disabled identity still has an account.' },
    },
    {
      title: 'External Past Their End Date',
      icon: <EventBusy />,
      people: issues.expiredExternal,
      href: `${EXTERNAL}?status=Expired`,
      empty: { title: 'No External Identities Past Their End Date', description: 'No external identity is active after its end date.' },
    },
    {
      title: 'Internal With No Manager',
      icon: <SupervisorAccount />,
      people: managerCoverage().missing,
      href: `${INTERNAL}?status=active&manager=none`,
      empty: { title: 'Everyone Has a Manager', description: 'Every active internal identity has a manager.' },
    },
    {
      title: 'Internal With No Accounts',
      icon: <NoAccounts />,
      people: issues.noAccount,
      href: `${INTERNAL}?status=active&accounts=none`,
      empty: { title: 'Everyone Has an Account', description: 'Every active internal identity has at least one account.' },
    },
  ];
  return {
    counts: { 'user-identities': people.internal, 'external-identities': people.external, 'non-human-identities': listAiAgents().length } as Record<string, number>,
    levels: LEVELS.map(({ tier, color }) => ({
      label: RISK_TIER_LABEL[tier],
      value: tiers.filter((t) => t === tier).length,
      color,
      href: `${INTERNAL}?risk=${tier}`,
    })),
    lists,
  };
}

function RiskLevelsCard({ levels }: { levels: ReturnType<typeof snapshot>['levels'] }) {
  return (
    <Card hoverElevate title="Internal by Risk Level" icon={<Speed />} action={<CardLink href={INTERNAL} label="Internal Identities" />}>
      <DonutChart
        size={144}
        segments={levels}
        centerValue={String(levels.reduce((n, l) => n + l.value, 0))}
        centerLabel="Identities"
        legendPlacement="right"
        ariaLabel="Internal identities by risk level"
      />
    </Card>
  );
}

/** The people behind one risk. A risk with nobody in it stays, so the reader sees it was checked. */
function PeopleCard({ title, icon, people, href, empty }: PeopleCardProps) {
  return (
    <Card hoverElevate title={title} icon={icon} action={people.length > 0 ? <CardLink href={href} label={title} count={people.length} /> : undefined} padding="none">
      {people.length === 0 ? (
        <DashboardEmpty icon={<TaskAltOutlined />} {...empty} />
      ) : (
        people.slice(0, CARD_ROWS).map((p) => (
          <DashboardRow
            key={p.id}
            href={p.href}
            leading={<Avatar name={p.name} size="sm" kind="person" />}
            title={p.name}
            subtitle={p.note}
            trailing={p.endedOn ? `Ended ${formatDate(p.endedOn)}` : p.fact}
          />
        ))
      )}
    </Card>
  );
}
