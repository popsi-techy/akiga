'use client';

import * as React from 'react';
import Info from '@mui/icons-material/Info';
import { useParams, useRouter } from 'next/navigation';
import { Card, type TabItem } from '@ds/components';
import { getGovernanceTeamDetail } from '@/data/directory';
import {
  DetailShell,
  DetailNotFound,
  InfoRow,
  InfoRowGroup,
  RelationTable,
  EntityAvatar,
  EntityOwnersTab,
  applicationColumns,
  entitlementColumns,
  roleColumns,
  infoIcon,
} from '@/components/product/directory';

const TABS: TabItem[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'reviewers', label: 'Reviewers' },
  { value: 'applications', label: 'Owned Applications' },
  { value: 'entitlements', label: 'Owned Entitlements' },
  { value: 'technical-roles', label: 'Owned Technical Roles' },
  { value: 'business-roles', label: 'Owned Business Roles' },
];

export default function GovernanceTeamDetailPage() {
  const id = String(useParams().id);
  const router = useRouter();
  const [tab, setTab] = React.useState('overview');
  /*
    The charter is store-backed, so it is re-read after mount and after the Reviewers tab
    writes: an application whose Owners tab just added this team has to show up in the
    owned lists here. The first paint uses the seed, which is what the server rendered.
  */
  const [detail, setDetail] = React.useState(() => getGovernanceTeamDetail(id));
  const refresh = React.useCallback(() => setDetail(getGovernanceTeamDetail(id)), [id]);
  React.useEffect(refresh, [refresh]);

  if (!detail) return <DetailNotFound title="Governance Team Not Found" backHref="/iga/directory/governance-teams" backLabel="Back to Governance Teams" />;
  const { team, reviewers, ownedApplications, ownedEntitlements, ownedTechnicalRoles, ownedBusinessRoles } = detail;

  return (
    <DetailShell
      avatar={<EntityAvatar kind="governance-team" name={team.name} size="md" />}
      title={team.name}
      description={team.description}
      tabs={TABS}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Information" icon={<Info />} padding="none">
            <InfoRowGroup>
              <InfoRow icon={infoIcon.reviewer} label="Reviewers" value={reviewers.length} />
              <InfoRow icon={infoIcon.application} label="Owned Applications" value={ownedApplications.length} />
              <InfoRow icon={infoIcon.entitlement} label="Owned Entitlements" value={ownedEntitlements.length} />
              <InfoRow icon={infoIcon.technicalRole} label="Owned Technical Roles" value={ownedTechnicalRoles.length} />
              <InfoRow icon={infoIcon.businessRole} label="Owned Business Roles" value={ownedBusinessRoles.length} />
            </InfoRowGroup>
          </Card>
        </div>
      )}
      {tab === 'reviewers' && (
        <EntityOwnersTab entityType="governance-team" entityId={team.id} seedOwnerIds={team.reviewerIds} label="Reviewer" emptyHint="Add people from the workforce as reviewers for this governance team." onChanged={refresh} />
      )}
      {tab === 'applications' && (
        <RelationTable
          columns={applicationColumns}
          rows={ownedApplications}
          onRowClick={(r) => router.push(`/iga/directory/applications/${r.id}`)}
          emptyTitle="No Owned Applications"
          emptyMessage="This team owns no applications yet."
        />
      )}
      {tab === 'entitlements' && (
        <RelationTable
          columns={entitlementColumns}
          rows={ownedEntitlements}
          onRowClick={(r) => router.push(`/iga/directory/entitlements/${r.id}`)}
          emptyTitle="No Owned Entitlements"
          emptyMessage="This team owns no entitlements yet."
        />
      )}
      {tab === 'technical-roles' && (
        <RelationTable
          columns={roleColumns('technical-role', 'Technical Role')}
          rows={ownedTechnicalRoles}
          onRowClick={(r) => router.push(`/iga/directory/technical-roles/${r.id}`)}
          emptyTitle="No Owned Technical Roles"
          emptyMessage="This team owns no technical roles yet."
        />
      )}
      {tab === 'business-roles' && (
        <RelationTable
          columns={roleColumns('business-role', 'Business Role')}
          rows={ownedBusinessRoles}
          onRowClick={(r) => router.push(`/iga/directory/business-roles/${r.id}`)}
          emptyTitle="No Owned Business Roles"
          emptyMessage="This team owns no business roles yet."
        />
      )}
    </DetailShell>
  );
}
