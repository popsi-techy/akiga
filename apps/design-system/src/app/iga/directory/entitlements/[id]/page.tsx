'use client';

import * as React from 'react';
import Assessment from '@mui/icons-material/Assessment';
import VpnKey from '@mui/icons-material/VpnKey';
import AccountTree from '@mui/icons-material/AccountTree';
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
import { EntitlementRelationships } from '@/components/product/directory/EntitlementRelationships';
import { linkCounts } from '@/data/entitlement-links';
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
  // Linked Entitlements (General Settings): off hides the links and the Linked Entitlements tab.
  const nested = mounted && nestedEntitlementsEnabled();
  // The same counts as the tab's rail, so the Overview and the tab never disagree.
  const counts = React.useMemo(() => (mounted ? linkCounts(id) : null), [id, mounted, version]);
  const TABS: TabItem[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'owners', label: 'Assigned Owners' },
    { value: 'accounts', label: 'App Accounts' },
    ...(nested
      ? [
          // Hierarchy and Dependencies, switched by the rail inside the tab.
          { value: 'linked', label: 'Linked Entitlements', count: counts?.total ?? 0 },
        ]
      : []),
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
            </InfoRowGroup>
          </Card>
          {nested && (
            // Nesting and dependencies together, so both counts read in one place, under the two cards.
            <div className="lg:col-span-2">
              <Card title="Linked Entitlements" icon={<AccountTree />} padding="none">
                {/* Five rows, balanced: the left column takes the extra one. */}
                <div className="grid lg:grid-cols-2 lg:gap-x-5">
                  <InfoRowGroup>
                    <InfoRow icon={infoIcon.hierarchy} label="Parents" value={counts?.parents ?? 0} />
                    <InfoRow icon={infoIcon.hierarchy} label="Children" value={counts?.children ?? 0} />
                    <InfoRow icon={infoIcon.dependency} label="Paired With" value={counts?.paired ?? 0} />
                  </InfoRowGroup>
                  <InfoRowGroup>
                    <InfoRow icon={infoIcon.dependency} label="Prerequisites" value={counts?.prerequisites ?? 0} />
                    <InfoRow icon={infoIcon.dependency} label="Required For" value={counts?.requiredFor ?? 0} />
                  </InfoRowGroup>
                </div>
              </Card>
            </div>
          )}
        </div>
      )}
      {tab === 'owners' && <EntityOwnersTab entityType="entitlement" entityId={entitlement.id} seedOwnerIds={entitlement.ownerIds} label="Owner" />}
      {tab === 'accounts' && <AppAccountsPeek accounts={accounts} />}
      {tab === 'linked' && nested && <EntitlementRelationships entitlement={row} onChanged={() => setVersion((v) => v + 1)} />}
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
