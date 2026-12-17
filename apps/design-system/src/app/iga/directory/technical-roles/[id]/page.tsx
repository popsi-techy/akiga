'use client';

import * as React from 'react';
import Info from '@mui/icons-material/Info';
import { useParams, useRouter } from 'next/navigation';
import { Card, type TabItem } from '@ds/components';
import { getTechnicalRoleDetail, getUserIdentity, entityAccountable, type AccountableParty } from '@/data/directory';
import {
  DetailShell,
  DetailShellSkeleton,
  DetailNotFound,
  InfoRow,
  InfoRowGroup,
  RelationTable,
  EntityAvatar,
  EntityOwnersTab,
  RiskScoreChip,
  peopleColumns,
  entitlementColumns,
  infoIcon,
} from '@/components/product/directory';

const TABS: TabItem[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'owners', label: 'Assigned Owners' },
  { value: 'members', label: 'Internal Identities' },
  { value: 'entitlements', label: 'Entitlements' },
];

export default function TechnicalRoleDetailPage() {
  const id = String(useParams().id);
  const router = useRouter();
  const [tab, setTab] = React.useState('overview');
  /*
    Individuals and Governance Teams both, read after mount: the owner store and the team
    charter are session state, and the count here has to be the same number the Owners tab
    shows. Reading `role.ownerIds` was the seed — it ignored every owner added since, and
    every team accountable for this role.
  */
  const [accountable, setAccountable] = React.useState<AccountableParty[]>([]);
  // Undefined until mounted: a role created here lives in this browser, not in the seed.
  const [detail, setDetail] = React.useState<ReturnType<typeof getTechnicalRoleDetail> | undefined>();
  React.useEffect(() => {
    const d = getTechnicalRoleDetail(id);
    setDetail(d);
    setAccountable(d ? entityAccountable('technical-role', d.role.id, d.role.ownerIds) : []);
  }, [id]);

  if (detail === undefined) return <DetailShellSkeleton />;
  if (!detail) return <DetailNotFound title="Technical Role Not Found" backHref="/iga/directory/technical-roles" backLabel="Back to Technical Roles" />;
  const { role, members, entitlements } = detail;

  return (
    <DetailShell
      avatar={<EntityAvatar kind="technical-role" name={role.name} size="md" />}
      title={role.name}
      chips={<RiskScoreChip score={role.risk} />}
      description={role.description}
      tabs={TABS}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Information" icon={<Info />} padding="none">
            <InfoRowGroup>
              <InfoRow icon={infoIcon.risk} label="Risk Score" value={<RiskScoreChip score={role.risk} />} />
              <InfoRow icon={infoIcon.entitlement} label="Entitlements" value={entitlements.length} />
              <InfoRow icon={infoIcon.people} label="Assigned People" value={members.length} />
              <InfoRow icon={infoIcon.owner} label="Owners" value={accountable.length} />
            </InfoRowGroup>
          </Card>
        </div>
      )}
      {tab === 'owners' && <EntityOwnersTab entityType="technical-role" entityId={role.id} seedOwnerIds={role.ownerIds} label="Owner" />}
      {tab === 'members' && (
        <RelationTable
          columns={peopleColumns}
          rows={members}
          onRowClick={(r) => (getUserIdentity(r.id) ? router.push(`/iga/directory/user-identities/${r.id}`) : undefined)}
          emptyTitle="No User Identities"
          emptyMessage="No one is assigned this technical role yet."
        />
      )}
      {tab === 'entitlements' && (
        <RelationTable
          columns={entitlementColumns}
          rows={entitlements}
          onRowClick={(r) => router.push(`/iga/directory/entitlements/${r.id}`)}
          emptyTitle="No Entitlements"
          emptyMessage="This technical role bundles no entitlements yet."
        />
      )}
    </DetailShell>
  );
}
