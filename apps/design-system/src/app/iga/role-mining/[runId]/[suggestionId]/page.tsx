'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import AddCircleOutlined from '@mui/icons-material/AddCircleOutlined';
import Assessment from '@mui/icons-material/Assessment';
import Badge from '@mui/icons-material/Badge';
import Check from '@mui/icons-material/Check';
import CompareArrows from '@mui/icons-material/CompareArrows';
import FileCopy from '@mui/icons-material/FileCopy';
import Gavel from '@mui/icons-material/Gavel';
import GppGoodOutlined from '@mui/icons-material/GppGoodOutlined';
import LaptopOutlined from '@mui/icons-material/LaptopOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { Button, Card, DataTable, EmptyState, InfoBanner, InfoRow, InfoRowGroup, Input, Legend, Meter, QuickFilter, StatusChip, useToast, type Column, type TabItem } from '@ds/components';
import { DetailNotFound, DetailShell, DetailShellSkeleton, EntityAvatar, RiskScoreChip, infoIcon } from '@/components/product/directory';
import { ApplicationCell } from '@/components/product/directory/appResources';
import { RowLink } from '@/components/product/directory/RowLink';
import { CreateRoleDrawer, RejectSuggestionModal } from '@/components/product/role-mining/DecideSuggestion';
import { PercentCell, PersonCell, SuggestionStatusChip, plural, scopeLabel } from '@/components/product/role-mining/miningParts';
import {
  createRoleFromSuggestion,
  editSuggestion,
  getMiningRun,
  miningResult,
  rejectSuggestion,
  reopenSuggestion,
  type MiningRun,
  type RoleEntitlement,
  type RoleMember,
  type RoleSuggestion,
} from '@/data/role-mining';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDateTime } from '@/lib/datetime';

const HAS = <Check sx={{ fontSize: 18 }} style={{ color: 'var(--ds-color-status-success-fg)' }} />;
const GAINS = <AddCircleOutlined sx={{ fontSize: 18 }} style={{ color: 'var(--ds-color-status-warning-fg)' }} />;

/** One suggested role: what it holds, who it is for and what would change, edited here before it is created. */
export default function SuggestedRolePage() {
  const { runId, suggestionId } = useParams() as { runId: string; suggestionId: string };
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = React.useState('overview');
  const [query, setQuery] = React.useState('');
  const [gainingOnly, setGainingOnly] = React.useState(false);
  const [deciding, setDeciding] = React.useState<'create' | 'reject' | null>(null);
  // undefined while the store loads, null when there is no such suggestion.
  const [data, setData] = React.useState<{ run: MiningRun; role: RoleSuggestion } | null | undefined>();
  const refresh = React.useCallback(() => {
    const run = getMiningRun(runId);
    const role = run && miningResult(run).suggestions.find((s) => s.id === suggestionId);
    setData(run && role ? { run, role } : null);
  }, [runId, suggestionId]);
  React.useEffect(refresh, [refresh]);
  useSetBreadcrumbs(
    data ? [{ label: 'Role Mining', href: '/iga/role-mining' }, { label: scopeLabel(data.run), href: `/iga/role-mining/${runId}` }, { label: data.role.name }] : null,
  );

  if (data === undefined) return <DetailShellSkeleton />;
  if (!data) return <DetailNotFound title="Suggested Role Not Found" backHref={`/iga/role-mining/${runId}`} backLabel="Back to Results" />;
  const { role } = data;
  const { entitlements, members } = role.included;
  const open = role.status === 'pending';
  const gaining = members.filter((m) => m.gains.length);
  const creatable = entitlements.length > 0 && members.length > 0;

  const edit = (change: { entitlements?: string[]; members?: string[] }) => {
    editSuggestion(runId, role, change);
    refresh();
  };

  const tabs: TabItem[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'entitlements', label: 'Entitlements', count: entitlements.length },
    { value: 'identities', label: 'Identities', count: members.length },
  ];

  const entitlementColumns: Column<RoleEntitlement>[] = [
    { id: 'name', header: 'Entitlement', sortable: true, width: 240, value: (e) => e.name, render: (e) => <span className="flex min-w-0 items-center gap-3"><EntityAvatar kind="entitlement" name={e.name} /><span className="truncate text-body-sm-medium text-text-primary">{e.name}</span></span> },
    { id: 'app', header: 'Application', sortable: true, width: 230, value: (e) => e.applicationName, render: (e) => <ApplicationCell id={e.applicationId} name={e.applicationName} /> },
    { id: 'coverage', header: 'Coverage', sortable: true, width: 140, value: (e) => e.coverage, render: (e) => <PercentCell value={e.coverage} label={`${e.name} coverage`} /> },
    { id: 'holders', header: 'Have It Today', sortable: true, align: 'right', width: 145, value: (e) => e.holders, render: (e) => <span className="tabular-nums">{`${e.holders} of ${role.members.length}`}</span> },
    { id: 'risk', header: 'Risk Score', sortable: true, width: 125, value: (e) => e.risk, render: (e) => <RiskScoreChip score={e.risk} /> },
    { id: 'suggested', header: 'Suggestion', sortable: true, width: 160, value: (e) => (e.suggested ? 0 : 1), render: (e) => <StatusChip intent={e.suggested ? 'success' : 'neutral'} dot={false} label={e.suggested ? 'Include' : 'Low Coverage'} /> },
  ];

  // One column per included entitlement: a check is access they have, a plus is access the role would add.
  const memberColumns: Column<RoleMember>[] = [
    { id: 'name', header: 'Identity', sortable: true, width: 250, value: (m) => m.name, render: (m) => <PersonCell person={m} /> },
    { id: 'job', header: 'Job Title', sortable: true, width: 230, value: (m) => m.jobTitle, render: (m) => <span className="text-text-secondary">{m.jobTitle || '—'}</span> },
    ...entitlements.map((e): Column<RoleMember> => {
      const gains = (m: RoleMember) => m.gains.some((g) => g.id === e.id);
      return {
        id: e.id,
        header: e.name,
        align: 'center',
        sortable: true,
        width: 160,
        value: (m) => (gains(m) ? 0 : 1),
        render: (m) => (
          <span role="img" aria-label={gains(m) ? 'Would gain' : 'Has it'} title={gains(m) ? 'Would gain' : 'Has it'} className="inline-flex align-middle">
            {gains(m) ? GAINS : HAS}
          </span>
        ),
      };
    }),
  ];

  const q = query.trim().toLowerCase();
  const people = (open ? role.members : members).filter((m) => (!gainingOnly || m.gains.length) && (!q || `${m.name} ${m.email} ${m.jobTitle}`.toLowerCase().includes(q)));

  return (
    <DetailShell
      avatar={<EntityAvatar kind="technical-role" name={role.name} size="md" />}
      title={role.name}
      chips={
        <>
          <SuggestionStatusChip status={role.status} />
          <RiskScoreChip score={role.risk} />
        </>
      }
      description={`${plural(entitlements.length, 'entitlement')} for ${plural(members.length, 'person', 'people')}`}
      actions={
        open ? (
          <>
            <Button variant="secondary" onClick={() => setDeciding('reject')}>
              Reject
            </Button>
            <Button disabled={!creatable} title={creatable ? undefined : 'Include at least one entitlement and one identity'} onClick={() => setDeciding('create')}>
              Create Role
            </Button>
          </>
        ) : role.status === 'rejected' ? (
          <Button
            variant="secondary"
            onClick={() => {
              reopenSuggestion(runId, role.id);
              refresh();
              toast.success(`${role.name} is pending again.`);
            }}
          >
            Reopen
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => router.push(`/iga/directory/technical-roles/${role.decision!.roleId}`)}>
            View Technical Role
          </Button>
        )
      }
      notice={
        role.decision?.status === 'rejected' ? (
          <InfoBanner title={`Rejected by ${role.decision.by} on ${formatDateTime(role.decision.at)}`} description={role.decision.reason} />
        ) : role.decision ? (
          <InfoBanner tone="success" description={`${role.decision.by} created this role on ${formatDateTime(role.decision.at)}.`} />
        ) : undefined
      }
      tabs={tabs}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'overview' ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="If You Create This Role" icon={<Assessment />} padding="none">
            <InfoRowGroup>
              <InfoRow icon={infoIcon.entitlement} label="Direct Assignments Replaced" value={role.replaces} />
              <InfoRow
                icon={infoIcon.people}
                label="People Who Get New Access"
                value={
                  gaining.length ? (
                    <span className="flex items-center gap-3">
                      {`${gaining.length} of ${members.length}`}
                      <RowLink
                        onClick={() => {
                          setGainingOnly(true);
                          setTab('identities');
                        }}
                      >
                        Show People
                      </RowLink>
                    </span>
                  ) : (
                    'None'
                  )
                }
              />
              <InfoRow icon={infoIcon.risk} label="Highest Entitlement Risk" value={<RiskScoreChip score={role.risk} />} />
              <InfoRow icon={<CompareArrows sx={{ fontSize: 18 }} />} label="Strength" value={`${role.strength}% of this access exists today`} />
            </InfoRowGroup>
          </Card>

          <Card title="What These People Share" icon={<Badge />}>
            {role.shared.length ? (
              <div className="flex flex-col gap-5">
                {role.shared.map((a) => (
                  <Meter key={a.label} value={a.percent} color="var(--ds-color-chart-series1)" label={`${a.label}: ${a.value}`} valueLabel={`${a.percent}%`} ariaLabel={`${a.value}: ${a.percent}%`} />
                ))}
              </div>
            ) : (
              <EmptyState icon={<PeopleOutlined />} title="Nothing in Common" description="They share access, but not a job title, department or location." />
            )}
          </Card>

          <Card title="SoD Conflicts" icon={<Gavel />}>
            {role.conflicts.length ? (
              <div className="flex flex-col gap-4">
                {role.conflicts.map((c) => (
                  <InfoBanner key={c.id} layout="stacked" tone="danger" title={c.name} description={`One person must not have ${c.access.join(' and ')}. Leave one of them out of this role.`} actionLabel={open ? 'Edit Entitlements' : undefined} onAction={open ? () => setTab('entitlements') : undefined} />
                ))}
              </div>
            ) : (
              <EmptyState icon={<GppGoodOutlined />} title="No Conflicts" description="No active SoD policy forbids this combination." />
            )}
          </Card>

          <Card title="Similar Roles" icon={<FileCopy />} padding={role.similar.length ? 'none' : 'md'}>
            {role.similar.length ? (
              <ul className="divide-y divide-border-subtle">
                {role.similar.map((r) => (
                  <li key={r.id} className="flex items-start gap-3 py-3">
                    <EntityAvatar kind="technical-role" name={r.name} />
                    <div className="min-w-0 flex-1">
                      <p className="text-body-sm-medium text-text-primary">{r.name}</p>
                      <p className="text-caption text-text-secondary">
                        {[`${r.percent}% the same`, r.missing.length ? `does not have ${r.missing.join(', ')}` : '', r.extra.length ? `also has ${r.extra.join(', ')}` : ''].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <RowLink href={`/iga/directory/technical-roles/${r.id}`} ariaLabel={`View ${r.name}`}>
                      View
                    </RowLink>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={<LaptopOutlined />} title="No Similar Roles" description="No technical role already covers this access." />
            )}
          </Card>
        </div>
      ) : tab === 'entitlements' ? (
        <div className="flex h-full min-h-0 flex-col gap-3">
          {open ? <InfoBanner description="Select what the role gives. Entitlements below the minimum coverage start out unselected." /> : null}
          <div className="min-h-0 flex-1">
            <DataTable<RoleEntitlement>
              columns={entitlementColumns}
              layout="fixed"
              fillHeight
              rows={open ? role.entitlements : entitlements}
              selectable={open}
              selectedIds={entitlements.map((e) => e.id)}
              onSelectionChange={(ids) => edit({ entitlements: ids })}
              selectionStrip={false}
              highlightSelectedRows={false}
            />
          </div>
        </div>
      ) : (
        <div className="flex h-full min-h-0 flex-col gap-3">
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <div className="min-w-[200px] max-w-sm flex-1">
              <Input aria-label="Search identities" placeholder="Search by name or job title e.g. Priya Sharma" value={query} onChange={(e) => setQuery(e.target.value)} startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />} />
            </div>
            <QuickFilter ariaLabel="Access" options={[{ value: 'gain', label: 'Would Get New Access', count: role.members.filter((m) => m.gains.length && (open || m.included)).length }]} value={gainingOnly ? 'gain' : null} onChange={(v) => setGainingOnly(v === 'gain')} />
            <Legend className="ml-auto" items={[{ mark: HAS, label: 'Has It Today' }, { mark: GAINS, label: 'Would Gain' }]} />
          </div>
          <div className="min-h-0 flex-1">
            <DataTable<RoleMember>
              columns={memberColumns}
              fillHeight
              stickyFirstColumn
              rows={people}
              selectable={open}
              selectedIds={members.map((m) => m.id)}
              onSelectionChange={(ids) => edit({ members: ids })}
              selectionStrip={false}
              highlightSelectedRows={false}
              emptyTitle="No Matching Identities"
              emptyMessage="Nothing matches this search or filter."
            />
          </div>
        </div>
      )}

      {deciding === 'create' ? (
        <CreateRoleDrawer
          suggestion={role}
          onClose={() => setDeciding(null)}
          onCreate={(input) => {
            createRoleFromSuggestion(runId, role, input);
            setDeciding(null);
            refresh();
            toast.success(input.assign ? `${input.name.trim()} created and assigned to ${plural(members.length, 'person', 'people')}.` : `${input.name.trim()} created.`);
          }}
        />
      ) : null}
      {deciding === 'reject' ? (
        <RejectSuggestionModal
          suggestion={role}
          onClose={() => setDeciding(null)}
          onReject={(reason) => {
            rejectSuggestion(runId, role.id, reason);
            setDeciding(null);
            refresh();
            toast.success(`${role.name} rejected.`);
          }}
        />
      ) : null}
    </DetailShell>
  );
}
