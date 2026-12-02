'use client';

import * as React from 'react';
import Assessment from '@mui/icons-material/Assessment';
import VpnKey from '@mui/icons-material/VpnKey';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { Button, Card, CopyValue, StatusChip, useToast, type TabItem } from '@ds/components';
import { getEntitlementDetail, entityAccountable, listEntitlementRows, type AccountableParty } from '@/data/directory';
import { formatDateTime } from '@/lib/datetime';
import {
  DetailShell,
  DetailShellSkeleton,
  DetailNotFound,
  InfoRow,
  InfoRowGroup,
  EntityAvatar,
  EntityOwnersTab,
  RiskScoreChip,
  AddEntitlementDrawer,
  infoIcon,
  AppAccountsPeek,
} from '@/components/product/directory';
import { EntitlementStatusChip, entitlementDraft, entitlementMeta } from '@/components/product/directory/appResources';
import { EntitlementHierarchy } from '@/components/product/directory/EntitlementHierarchy';
import { hierarchySize, linksOf } from '@/data/entitlement-links';
import { nestedEntitlementsEnabled } from '@/data/system-settings';


export default function EntitlementDetailPage() {
  const id = String(useParams().id);
  const toast = useToast();
  const [tab, setTab] = React.useState('overview');
  const [editOpen, setEditOpen] = React.useState(false);
  // Created and edited entitlements live in this browser's storage — read after mount, and
  // again after a save.
  const [version, setVersion] = React.useState(0);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  /*
    Individuals and Governance Teams both, read after mount: the owner store and the team
    charter are session state, and the count here has to be the same number the Owners tab
    shows. Reading `entitlement.ownerIds` was the seed — it ignored every owner added since, and
    every team accountable for this entitlement.
  */
  const [accountable, setAccountable] = React.useState<AccountableParty[]>([]);
  React.useEffect(() => {
    const d = getEntitlementDetail(id);
    setAccountable(d ? entityAccountable('entitlement', d.entitlement.id, d.entitlement.ownerIds) : []);
  }, [id]);

  const detail = React.useMemo(() => (mounted ? getEntitlementDetail(id) : null), [id, mounted, version]);
  // Nested entitlements (General Settings): off hides the links and the Hierarchy tab.
  const nested = mounted && nestedEntitlementsEnabled();
  const links = React.useMemo(() => (mounted ? linksOf(id) : { parents: [], children: [] }), [id, mounted, version]);
  const linkedCount = React.useMemo(() => (mounted ? hierarchySize(id) : 0), [id, mounted, version]);
  const TABS: TabItem[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'owners', label: 'Assigned Owners' },
    { value: 'accounts', label: 'App Accounts' },
    ...(nested ? [{ value: 'hierarchy', label: 'Hierarchy', count: linkedCount }] : []),
  ];
  const row = React.useMemo(() => (mounted ? listEntitlementRows().find((e) => e.id === id) : undefined), [id, mounted, version]);

  if (!mounted) return <DetailShellSkeleton />;
  if (!detail || !row) {
    return <DetailNotFound title="Entitlement Not Found" backHref="/iga/directory/entitlements" backLabel="Back to Entitlements" />;
  }
  const { entitlement, accounts, technicalRoles, businessRoles } = detail;
  const meta = entitlementMeta(row.id, row.name);

  return (
    <DetailShell
      avatar={<EntityAvatar kind="entitlement" name={row.name} size="md" />}
      title={row.name}
      chips={
        <>
          <RiskScoreChip score={row.risk} />
          <EntitlementStatusChip active={meta.active} />
        </>
      }
      description={row.description}
      actions={
        <Button variant="secondary" startIcon={<EditOutlined />} onClick={() => setEditOpen(true)}>
          Edit
        </Button>
      }
      tabs={TABS}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'overview' && (
        // Balanced: six rows about the entitlement itself, five about where it is used.
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Entitlement Details" icon={<VpnKey />} padding="none">
            <InfoRowGroup>
              <InfoRow icon={infoIcon.id} label="Value" value={<CopyValue value={meta.value} />} />
              <InfoRow
                icon={infoIcon.type}
                label="Entitlement Type"
                // A classification, so a neutral chip without a dot (ADR-0022).
                value={<StatusChip intent="neutral" dot={false} label={meta.type} />}
              />
              <InfoRow icon={infoIcon.risk} label="Risk Score" value={<RiskScoreChip score={row.risk} />} />
              <InfoRow icon={infoIcon.status} label="Status" value={<EntitlementStatusChip active={meta.active} />} />
              <InfoRow icon={infoIcon.requestable} label="Requestable" value={meta.requestable ? 'Yes' : 'No'} />
              <InfoRow icon={infoIcon.updated} label="Last Modified" value={formatDateTime(meta.modifiedAt)} />
              {nested && <InfoRow icon={infoIcon.link} label="Gets Access From" value={links.parents.length} />}
            </InfoRowGroup>
          </Card>
          <Card title="Usage" icon={<Assessment />} padding="none">
            <InfoRowGroup>
              <InfoRow
                icon={infoIcon.application}
                label="Application"
                value={
                  <Link href={`/iga/directory/applications/${row.applicationId}`} className="text-text-link hover:underline">
                    {row.applicationName}
                  </Link>
                }
              />
              <InfoRow icon={infoIcon.owner} label="Owners" value={accountable.length} />
              <InfoRow icon={infoIcon.account} label="App Accounts" value={accounts.length} />
              <InfoRow icon={infoIcon.technicalRole} label="Technical Roles" value={technicalRoles.length} />
              <InfoRow icon={infoIcon.businessRole} label="Business Roles" value={businessRoles.length} />
              {nested && <InfoRow icon={infoIcon.link} label="Gives Access To" value={links.children.length} />}
            </InfoRowGroup>
          </Card>
        </div>
      )}
      {tab === 'owners' && <EntityOwnersTab entityType="entitlement" entityId={entitlement.id} seedOwnerIds={entitlement.ownerIds} label="Owner" />}
      {tab === 'accounts' && <AppAccountsPeek accounts={accounts} />}
      {tab === 'hierarchy' && nested && <EntitlementHierarchy entitlement={row} onChanged={() => setVersion((v) => v + 1)} />}
      <AddEntitlementDrawer
        open={editOpen}
        // An entitlement belongs to its application; editing never moves it.
        lockedApplicationId={row.applicationId}
        editing={entitlementDraft(row)}
        onClose={() => setEditOpen(false)}
        onCreated={() => {
          setEditOpen(false);
          setVersion((v) => v + 1);
          toast.success('Entitlement saved.');
        }}
      />
    </DetailShell>
  );
}
