'use client';

import * as React from 'react';
import Info from '@mui/icons-material/Info';
import { useParams, useRouter } from 'next/navigation';
import { Card, StatusChip, type TabItem } from '@ds/components';
import {
  DetailShell,
  DetailShellSkeleton,
  DetailNotFound,
  InfoRow,
  InfoRowGroup,
  RelationTable,
  EntityAvatar,
  accountColumns,
  infoIcon,
} from '@/components/product/directory';
import { ApplicationCell } from '@/components/product/directory/appResources';
import { getIamGroup, IAM_GROUP_STATUS, type IamGroup } from '@/data/iam-groups';
import { formatDateTime } from '@/lib/datetime';

/** An IAM group: the identity provider group, the application it grants, and the accounts it links. */
export default function IamGroupDetailPage() {
  const id = String(useParams().id);
  const router = useRouter();
  const [tab, setTab] = React.useState('overview');
  const [group, setGroup] = React.useState<IamGroup | null | undefined>(undefined);
  React.useEffect(() => setGroup(getIamGroup(id)), [id]);

  if (group === undefined) return <DetailShellSkeleton />;
  if (!group) return <DetailNotFound title="IAM Group Not Found" backHref="/iga/groups" backLabel="Back to IAM Groups" />;
  const status = IAM_GROUP_STATUS[group.status];

  const tabs: TabItem[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'accounts', label: 'Linked Accounts', count: group.linkedAccounts.length },
  ];

  return (
    <DetailShell
      avatar={<EntityAvatar kind="governance-team" name={group.name} size="md" />}
      title={group.name}
      chips={<StatusChip intent={status.intent} label={status.label} />}
      description={group.description}
      tabs={tabs}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Information" icon={<Info />} padding="none">
            <InfoRowGroup>
              <InfoRow icon={infoIcon.discovery} label="Identity Provider" value={group.sourceName} />
              <InfoRow
                icon={infoIcon.application}
                label="Grants Access To"
                value={<ApplicationCell id={group.applicationId} name={group.applicationName} />}
              />
              <InfoRow icon={infoIcon.status} label="Status" value={<StatusChip intent={status.intent} label={status.label} />} />
              <InfoRow icon={infoIcon.account} label="Linked Accounts" value={group.linkedAccounts.length} />
              <InfoRow icon={infoIcon.updated} label="Last Modified" value={formatDateTime(group.updatedAt)} />
            </InfoRowGroup>
          </Card>
        </div>
      )}
      {tab === 'accounts' && (
        <RelationTable
          columns={accountColumns}
          rows={group.linkedAccounts}
          onRowClick={(r) => router.push(`/iga/directory/app-accounts/${r.id}`)}
          emptyTitle="No Linked Accounts"
          emptyMessage={`No member of this group has an account in ${group.applicationName} yet.`}
        />
      )}
    </DetailShell>
  );
}
