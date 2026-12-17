'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import GavelOutlined from '@mui/icons-material/GavelOutlined';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import LayersOutlined from '@mui/icons-material/LayersOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { DataTable, InfoBanner, Input, OverflowChips, QuickFilter, StatTile, type Column, type TabItem } from '@ds/components';
import { DetailNotFound, DetailShell, DetailShellSkeleton, EntityAvatar, RiskScoreChip } from '@/components/product/directory';
import { ApplicationCell } from '@/components/product/directory/appResources';
import { PercentCell, PersonCell, SuggestionFlags, SuggestionStatusChip, SUGGESTION_STATUS, plural, scopeLabel } from '@/components/product/role-mining/miningParts';
import { COMMON_ACCESS_PERCENT, getMiningRun, miningResult, type MiningResult, type MiningRun, type Outlier, type RoleSuggestion, type SuggestionStatus } from '@/data/role-mining';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDateTime } from '@/lib/datetime';

const STATUSES: SuggestionStatus[] = ['pending', 'created', 'rejected'];

/** What one run found: the roles it suggests, the people it could not place, and access everyone has. */
export default function MiningRunPage() {
  const runId = String(useParams().runId);
  const router = useRouter();
  const [tab, setTab] = React.useState('roles');
  const [status, setStatus] = React.useState<SuggestionStatus | null>(null);
  const [query, setQuery] = React.useState('');
  // undefined while the store loads, null when there is no such run.
  const [data, setData] = React.useState<{ run: MiningRun; result: MiningResult } | null | undefined>();
  React.useEffect(() => {
    const run = getMiningRun(runId);
    setData(run ? { run, result: miningResult(run) } : null);
  }, [runId]);
  useSetBreadcrumbs(data ? [{ label: 'Role Mining', href: '/iga/role-mining' }, { label: scopeLabel(data.run) }] : null);

  if (data === undefined) return <DetailShellSkeleton />;
  if (!data) return <DetailNotFound title="Mining Run Not Found" backHref="/iga/role-mining" backLabel="Back to Role Mining" />;
  const { run, result } = data;
  const { suggestions, outliers, common } = result;
  const c = run.criteria;
  const q = query.trim().toLowerCase();

  const tabs: TabItem[] = [
    { value: 'roles', label: 'Suggested Roles', count: suggestions.length },
    { value: 'outliers', label: 'Outliers', count: outliers.length },
    { value: 'common', label: 'Common Access', count: common.length },
  ];

  const roleColumns: Column<RoleSuggestion>[] = [
    {
      id: 'name',
      header: 'Suggested Role',
      width: 280,
      sortable: true,
      value: (s) => s.name,
      render: (s) => (
        <Link href={`/iga/role-mining/${run.id}/${s.id}`} className="ds-row-link flex min-w-0 items-center gap-3">
          <EntityAvatar kind="technical-role" name={s.name} />
          <span className="min-w-0">
            <span className="block truncate text-body-sm-medium text-text-primary">{s.name}</span>
            <span className="block truncate text-caption text-text-secondary">{s.included.entitlements.map((e) => e.name).join(', ')}</span>
          </span>
        </Link>
      ),
    },
    { id: 'strength', header: 'Strength', sortable: true, width: 120, value: (s) => s.strength, render: (s) => <PercentCell value={s.strength} label={`${s.name} strength`} /> },
    { id: 'people', header: 'Identities', sortable: true, align: 'right', width: 115, value: (s) => s.included.members.length },
    { id: 'entitlements', header: 'Entitlements', sortable: true, align: 'right', width: 150, value: (s) => s.included.entitlements.length },
    { id: 'risk', header: 'Risk Score', sortable: true, width: 125, value: (s) => s.risk, render: (s) => <RiskScoreChip score={s.risk} /> },
    { id: 'checks', header: 'Needs Attention', width: 225, render: (s) => <SuggestionFlags suggestion={s} /> },
    { id: 'status', header: 'Status', sortable: true, width: 140, value: (s) => SUGGESTION_STATUS[s.status].label, render: (s) => <SuggestionStatusChip status={s.status} /> },
  ];

  const outlierColumns: Column<Outlier>[] = [
    { id: 'name', header: 'Identity', sortable: true, width: 260, value: (o) => o.name, render: (o) => <PersonCell person={o} /> },
    { id: 'job', header: 'Job Title', sortable: true, width: 190, value: (o) => o.jobTitle, render: (o) => <span className="text-text-secondary">{o.jobTitle || '—'}</span> },
    { id: 'access', header: 'Access', width: 240, value: (o) => o.access.length, render: (o) => <OverflowChips items={o.access.map((e) => ({ id: e.id, name: e.name }))} /> },
    {
      id: 'closest',
      header: 'Closest Role',
      sortable: true,
      width: 290,
      value: (o) => o.closest?.percent ?? 0,
      render: (o) =>
        o.closest ? (
          <span className="block min-w-0">
            <span className="block truncate text-text-primary">{o.closest.name}</span>
            <span className="block text-caption text-text-secondary">Has {o.closest.percent}% of its entitlements</span>
          </span>
        ) : (
          <span className="text-text-tertiary">None</span>
        ),
    },
  ];

  const commonColumns: Column<MiningResult['common'][number]>[] = [
    { id: 'name', header: 'Entitlement', sortable: true, width: 260, value: (e) => e.name, render: (e) => <span className="flex items-center gap-3"><EntityAvatar kind="entitlement" name={e.name} /><span className="text-body-sm-medium text-text-primary">{e.name}</span></span> },
    { id: 'app', header: 'Application', sortable: true, width: 230, value: (e) => e.applicationName, render: (e) => <ApplicationCell id={e.applicationId} name={e.applicationName} /> },
    { id: 'holders', header: 'Identities', sortable: true, align: 'right', width: 130, value: (e) => e.holders },
    { id: 'share', header: 'Share of Everyone', sortable: true, width: 190, value: (e) => e.percent, render: (e) => <PercentCell value={e.percent} label={`${e.name} share`} /> },
  ];

  const pending = suggestions.filter((s) => s.status === 'pending').length;
  const search = (label: string, placeholder: string) => (
    <div className="min-w-[200px] max-w-sm flex-1">
      <Input aria-label={label} placeholder={placeholder} value={query} onChange={(e) => setQuery(e.target.value)} startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />} />
    </div>
  );

  return (
    <DetailShell
      title={scopeLabel(run)}
      description={`Run ${formatDateTime(run.ranAt)} by ${run.ranBy} · At least ${c.minCoverage}% coverage, ${plural(c.minEntitlements, 'entitlement')} and ${plural(c.minIdentities, 'identity', 'identities')} per role`}
      tabs={tabs}
      tab={tab}
      onTab={(t) => {
        setQuery('');
        setTab(t);
      }}
    >
      {tab === 'roles' ? (
        <div className="flex h-full min-h-0 flex-col gap-5">
          <div className="grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Pending Roles" value={pending} icon={<HourglassEmptyOutlined />} tone="warning" />
            <StatTile label="Identities Covered" value={`${result.covered} of ${result.people}`} icon={<PeopleOutlined />} tone="info" />
            <StatTile
              label="Replaceable"
              value={suggestions.reduce((n, s) => n + s.replaces, 0)}
              icon={<LayersOutlined />}
              tone="info"
              info={{ title: 'Replaceable Assignments', description: 'Entitlements people have one by one today that these roles would give them together.' }}
            />
            <StatTile label="SoD Conflicts" value={suggestions.filter((s) => s.conflicts.length).length} icon={<GavelOutlined />} tone="danger" />
          </div>
          <div className="min-h-0 flex-1">
            <div className="flex h-full min-h-0 flex-col gap-3">
              <div className="flex shrink-0 flex-wrap items-center gap-3">
                {search('Search suggested roles', 'Search by role or entitlement e.g. Sales User')}
                <QuickFilter<SuggestionStatus>
                  ariaLabel="Status"
                  options={STATUSES.map((v) => ({ value: v, label: SUGGESTION_STATUS[v].label, count: suggestions.filter((s) => s.status === v).length }))}
                  value={status}
                  onChange={setStatus}
                />
              </div>
              <div className="min-h-0 flex-1">
                <DataTable<RoleSuggestion>
                  columns={roleColumns}
                  layout="fixed"
                  fillHeight
                  rows={suggestions.filter((s) => (!status || s.status === status) && (!q || `${s.name} ${s.included.entitlements.map((e) => e.name).join(' ')}`.toLowerCase().includes(q)))}
                  emptyTitle={suggestions.length ? 'No Matching Roles' : 'No Roles Found'}
                  emptyMessage={suggestions.length ? 'Nothing matches this search or filter.' : 'No group of people shares enough access. Run it again with lower minimums or more applications.'}
                />
              </div>
            </div>
          </div>
        </div>
      ) : tab === 'outliers' ? (
        <div className="flex h-full min-h-0 flex-col gap-3">
          <InfoBanner description="These people do not fit any suggested role. Check whether they still need their access." />
          <div className="flex shrink-0">{search('Search outliers', 'Search by name or job title e.g. Priya Sharma')}</div>
          <div className="min-h-0 flex-1">
            <DataTable<Outlier>
              columns={outlierColumns}
              layout="fixed"
              fillHeight
              rows={outliers.filter((o) => !q || `${o.name} ${o.email} ${o.jobTitle}`.toLowerCase().includes(q))}
              emptyTitle={outliers.length ? 'No Matching Identities' : 'No Outliers'}
              emptyMessage={outliers.length ? 'Nothing matches this search.' : 'Everyone fits a suggested role.'}
            />
          </div>
        </div>
      ) : (
        <div className="flex h-full min-h-0 flex-col gap-3">
          <InfoBanner
            description={`At least ${COMMON_ACCESS_PERCENT}% of people have this access, so it is left out of every role. A birthright policy can give it to everyone.`}
            actionLabel="Birthright Policies"
            onAction={() => router.push('/iga/birthright')}
          />
          <div className="min-h-0 flex-1">
            <DataTable columns={commonColumns} layout="fixed" fillHeight rows={common} emptyTitle="No Common Access" emptyMessage={`No entitlement in these applications is held by ${COMMON_ACCESS_PERCENT}% of people.`} />
          </div>
        </div>
      )}
    </DetailShell>
  );
}
