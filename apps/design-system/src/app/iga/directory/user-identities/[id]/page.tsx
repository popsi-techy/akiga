'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card, StatusChip, type TabItem } from '@ds/components';
import { getUserIdentityDetail } from '@/data/directory';
import { applyIdentityEdit, getIdentityEdits, type IdentityEdit } from '@/data/identity-edits';
import {
  DetailShell,
  DetailNotFound,
  InfoRow,
  InfoRowGroup,
  RelationTable,
  EntityAvatar,
  accountColumns,
  roleColumns,
  infoIcon,
  IDENTITY_STATUS,
} from '@/components/product/directory';

const TABS: TabItem[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'accounts', label: 'App Accounts' },
  { value: 'technical-roles', label: 'Technical Roles' },
  { value: 'business-roles', label: 'Business Roles' },
];

export default function UserIdentityDetailPage() {
  const id = String(useParams().id);
  const router = useRouter();
  const [tab, setTab] = React.useState('overview');
  const detail = getUserIdentityDetail(id);
  // Profile edits from the Workforce list, read after mount so the first render matches the server.
  const [edits, setEdits] = React.useState<Record<string, IdentityEdit>>({});
  React.useEffect(() => setEdits(getIdentityEdits()), []);

  if (!detail) return <DetailNotFound title="User Identity Not Found" backHref="/iga/directory/user-identities" backLabel="Back to Workforce" />;
  const { accounts, technicalRoles, businessRoles } = detail;
  const identity = applyIdentityEdit(detail.identity, edits);
  const status = IDENTITY_STATUS[identity.status];

  return (
    <DetailShell
      avatar={<EntityAvatar kind="user" name={identity.name} size="md" />}
      title={identity.name}
      chips={<StatusChip intent={status.intent} label={status.label} />}
      description={[identity.jobTitle, identity.department].filter(Boolean).join(' · ') || undefined}
      tabs={TABS}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Information" padding="none">
            <InfoRowGroup>
              <InfoRow icon={infoIcon.email} label="Email" value={identity.email} />
              <InfoRow icon={infoIcon.jobTitle} label="Job Title" value={identity.jobTitle || '—'} />
              <InfoRow icon={infoIcon.department} label="Department" value={identity.department || '—'} />
              <InfoRow icon={infoIcon.status} label="Status" value={<StatusChip intent={status.intent} label={status.label} />} />
            </InfoRowGroup>
          </Card>
          <Card title="Access Summary" padding="none">
            <InfoRowGroup>
              <InfoRow icon={infoIcon.account} label="App Accounts" value={accounts.length} />
              <InfoRow icon={infoIcon.technicalRole} label="Technical Roles" value={technicalRoles.length} />
              <InfoRow icon={infoIcon.businessRole} label="Business Roles" value={businessRoles.length} />
            </InfoRowGroup>
          </Card>
        </div>
      )}
      {tab === 'accounts' && (
        <RelationTable
          columns={accountColumns}
          rows={accounts}
          onRowClick={(r) => router.push(`/iga/directory/app-accounts/${r.id}`)}
          emptyTitle="No App Accounts"
          emptyMessage="This user has no application accounts yet."
        />
      )}
      {tab === 'technical-roles' && (
        <RelationTable
          columns={roleColumns('technical-role', 'Technical Role')}
          rows={technicalRoles}
          onRowClick={(r) => router.push(`/iga/directory/technical-roles/${r.id}`)}
          emptyTitle="No Technical Roles"
          emptyMessage="This user is assigned no technical roles yet."
        />
      )}
      {tab === 'business-roles' && (
        <RelationTable
          columns={roleColumns('business-role', 'Business Role')}
          rows={businessRoles}
          onRowClick={(r) => router.push(`/iga/directory/business-roles/${r.id}`)}
          emptyTitle="No Business Roles"
          emptyMessage="This user is assigned no business roles yet."
        />
      )}
    </DetailShell>
  );
}
