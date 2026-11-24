'use client';

import * as React from 'react';
import Info from '@mui/icons-material/Info';
import { useParams, useRouter } from 'next/navigation';
import { Card, type TabItem } from '@ds/components';
import { getBusinessRoleDetail, entityAccountable, type AccountableParty } from '@/data/directory';
import {
  DetailShell,
  DetailNotFound,
  InfoRow,
  InfoRowGroup,
  RelationTable,
  EntityAvatar,
  EntityOwnersTab,
  RiskScoreChip,
  peopleColumns,
  entitlementColumns,
  roleColumns,
  infoIcon,
} from '@/components/product/directory';

const TABS: TabItem[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'owners', label: 'Assigned Owners' },
  { value: 'members', label: 'Internal Identities' },
  { value: 'technical-roles', label: 'Technical Roles' },
  { value: 'entitlements', label: 'Entitlements' },
];

export default function BusinessRoleDetailPage() {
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
  React.useEffect(() => {
    const d = getBusinessRoleDetail(id);
    setAccountable(d ? entityAccountable('business-role', d.role.id, d.role.ownerIds) : []);
  }, [id]);
  const detail = getBusinessRoleDetail(id);

  if (!detail) return <DetailNotFound title="Business Role Not Found" backHref="/iga/directory/business-roles" backLabel="Back to Business Roles" />;
  const { role, members, technicalRoles, entitlements } = detail;

  return (
    <DetailShell
      avatar={<EntityAvatar kind="business-role" name={role.name} size="md" />}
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
              <InfoRow icon={infoIcon.technicalRole} label="Technical Roles" value={technicalRoles.length} />
              <InfoRow icon={infoIcon.entitlement} label="Direct Entitlements" value={entitlements.length} />
              <InfoRow icon={infoIcon.people} label="Assigned People" value={members.length} />
              <InfoRow icon={infoIcon.owner} label="Owners" value={accountable.length} />
            </InfoRowGroup>
          </Card>
        </div>
      )}
      {tab === 'owners' && <EntityOwnersTab entityType="business-role" entityId={role.id} seedOwnerIds={role.ownerIds} label="Owner" />}
      {tab === 'members' && (
        <RelationTable
          columns={peopleColumns}
          rows={members}
          onRowClick={(r) => router.push(`/iga/directory/user-identities/${r.id}`)}
          emptyTitle="No User Identities"
          emptyMessage="No one is assigned this business role yet."
        />
      )}
      {tab === 'technical-roles' && (
        <RelationTable
          columns={roleColumns('technical-role', 'Technical Role')}
          rows={technicalRoles}
          onRowClick={(r) => router.push(`/iga/directory/technical-roles/${r.id}`)}
          emptyTitle="No Technical Roles"
          emptyMessage="This business role contains no technical roles yet."
        />
      )}
      {tab === 'entitlements' && (
        <RelationTable
          columns={entitlementColumns}
          rows={entitlements}
          onRowClick={(r) => router.push(`/iga/directory/entitlements/${r.id}`)}
          emptyTitle="No Entitlements"
          emptyMessage="This business role adds no entitlements directly."
        />
      )}
    </DetailShell>
  );
}
