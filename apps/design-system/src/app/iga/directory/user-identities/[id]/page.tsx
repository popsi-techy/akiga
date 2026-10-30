'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import EditOutlined from '@mui/icons-material/EditOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import LockResetOutlined from '@mui/icons-material/LockResetOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import HowToRegOutlined from '@mui/icons-material/HowToRegOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import Person from '@mui/icons-material/Person';
import Category from '@mui/icons-material/Category';
import Inventory2 from '@mui/icons-material/Inventory2';
import {
  Button,
  Card,
  DataTable,
  Dialog,
  IdentityCell,
  InfoBanner,
  Menu,
  PeekPanel,
  PeekSlot,
  StatusChip,
  useToast,
  type TabItem,
} from '@ds/components';
import { getUserIdentityDetail, listWorkforceIdentities, type AppAccountRow } from '@/data/directory';
import { applyIdentityEdit, getIdentityEdits, saveIdentityEdit, type IdentityEdit } from '@/data/identity-edits';
import { assignManager, getManagerOverrides, resolveManagerId } from '@/data/manager-assignment';
import { identityProfile } from '@/data/identity-profile';
import { listCustomAttributes } from '@/data/custom-attributes';
import { getCustomValues, setCustomValues } from '@/data/custom-attribute-values';
import { getCreatedIdentity } from '@/data/identity-create';
import { formatCustomValue } from '@/components/product/directory/CustomAttributeFields';
import { peerGroupsOf } from '@/data/peer-groups';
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
import { AccountDetailsBody } from '@/components/product/directory/AccountDetailsBody';
import { EditUserIdentityDrawer, type EditUserIdentityValues } from '@/components/product/directory/EditUserIdentityDrawer';
import { PeerAnalysisTab } from '@/components/product/peer/PeerAnalysis';
import { formatDateTime } from '@/lib/datetime';

const muted = (text = 'Not set') => <span className="text-text-tertiary">{text}</span>;

/**
 * A user identity — the padded object detail (visual-language §8.2).
 *
 * The person's name leads and the email sits under it. Overview is the first tab, so profile
 * and custom attributes can grow without pushing the access tabs down the page. One header
 * action (Edit) plus a menu for the rest, with Disable in red: the destructive action never sits
 * at the same weight as the everyday one. The manager is set in Edit, not inline. App accounts
 * open in a side panel, so the identity stays on screen; Peer Analysis is a tab, not a drawer.
 */
export default function UserIdentityDetailPage() {
  const id = String(useParams().id);
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = React.useState('overview');
  const [peek, setPeek] = React.useState<AppAccountRow | null>(null);
  const [editOpen, setEditOpen] = React.useState(false);
  const [confirmDisable, setConfirmDisable] = React.useState(false);
  const [confirmEnable, setConfirmEnable] = React.useState(false);

  // Edits and managers live in this browser's storage — read after mount, and again after a save.
  const [edits, setEdits] = React.useState<Record<string, IdentityEdit>>({});
  const [overrides, setOverrides] = React.useState<Record<string, string>>({});
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setEdits(getIdentityEdits());
    setOverrides(getManagerOverrides());
    setMounted(true);
  }, []);

  const detail = React.useMemo(() => (mounted ? getUserIdentityDetail(id) : null), [id, mounted]);
  const workforce = React.useMemo(() => (mounted ? listWorkforceIdentities() : []), [mounted]);

  if (mounted && !detail) {
    return <DetailNotFound title="User Identity Not Found" backHref="/iga/directory/user-identities" backLabel="Back to Workforce" />;
  }
  if (!detail) return null;

  const identity = applyIdentityEdit({ ...detail.identity }, edits);
  const edit = edits[identity.id];
  const disabled = identity.status === 'inactive';
  // Disabling removes the access, so a disabled identity holds none; what it held is kept on the
  // edit record and named in the notice.
  const accounts = disabled ? [] : detail.accounts;
  const technicalRoles = disabled ? [] : detail.technicalRoles;
  const businessRoles = disabled ? [] : detail.businessRoles;
  const removed = edit?.removedAccess ?? {
    accounts: detail.accounts.length,
    technicalRoles: detail.technicalRoles.length,
    businessRoles: detail.businessRoles.length,
  };
  const disabledOn = edit?.status === 'inactive' && edit.statusAt ? formatDateTime(edit.statusAt) : null;
  const removedText = describeRemoved(removed);
  const goneMessage = disabledOn ? `Removed when this user identity was disabled on ${disabledOn}.` : 'Removed when this user identity was disabled.';
  const status = disabled ? { label: 'Disabled', intent: 'neutral' as const } : IDENTITY_STATUS[identity.status];
  const profile = identityProfile(identity.id);
  const managerId = resolveManagerId(identity.id, overrides);
  const manager = managerId ? workforce.find((p) => p.id === managerId) : undefined;
  const customAttributes = listCustomAttributes();
  const customValues = getCustomValues('identity', identity.id);
  const username = getCreatedIdentity(identity.id)?.username ?? identity.email.split('@')[0];
  const peerGroups = peerGroupsOf(identity.id);

  const tabs: TabItem[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'accounts', label: 'App Accounts', count: accounts.length },
    { value: 'technical-roles', label: 'Technical Roles', count: technicalRoles.length },
    { value: 'business-roles', label: 'Business Roles', count: businessRoles.length },
    { value: 'peers', label: 'Peer Analysis' },
  ];

  const saveEdit = (v: EditUserIdentityValues) => {
    saveIdentityEdit(identity.id, { name: v.name, email: v.email, jobTitle: v.jobTitle, department: v.department });
    if (v.managerId !== (managerId ?? '')) assignManager([identity.id], v.managerId);
    setCustomValues('identity', identity.id, v.custom);
    setEdits(getIdentityEdits());
    setOverrides(getManagerOverrides());
    setEditOpen(false);
    toast.success(`${v.name}'s profile is updated.`);
  };

  const setStatus = (next: 'active' | 'inactive') => {
    saveIdentityEdit(identity.id, {
      status: next,
      statusAt: new Date().toISOString(),
      statusBy: 'Amelia Ross',
      removedAccess:
        next === 'inactive'
          ? { accounts: detail.accounts.length, technicalRoles: detail.technicalRoles.length, businessRoles: detail.businessRoles.length }
          : undefined,
    });
    setEdits(getIdentityEdits());
    setConfirmDisable(false);
    setConfirmEnable(false);
    toast.success(next === 'inactive' ? `${identity.name} is disabled.` : `${identity.name} is enabled again.`);
  };

  return (
    <DetailShell
      avatar={<EntityAvatar kind="user" name={identity.name} size="md" />}
      title={identity.name}
      chips={
        <>
          <StatusChip intent={status.intent} label={status.label} />
          {profile?.employeeType ? <StatusChip intent="neutral" dot={false} label={profile.employeeType} /> : null}
        </>
      }
      description={identity.email}
      notice={
        disabled ? (
          <InfoBanner
            tone="warning"
            layout="stacked"
            actionPlacement="end"
            title="User Identity Disabled"
            description={`${disabledOn ? `Disabled on ${disabledOn}${edit?.statusBy ? ` by ${edit.statusBy}` : ''}. ` : ''}Sign-in is blocked${removedText ? `, and ${removedText} were removed` : ''}.`}
            action={
              <Button variant="secondary" startIcon={<HowToRegOutlined />} onClick={() => setConfirmEnable(true)}>
                Enable User
              </Button>
            }
          />
        ) : undefined
      }
      actions={
        <>
          <Button variant="secondary" startIcon={<EditOutlined />} onClick={() => setEditOpen(true)}>
            Edit
          </Button>
          <Menu
            ariaLabel={`More actions for ${identity.name}`}
            // Sign-in actions mean nothing while sign-in is blocked, so a disabled identity's menu
            // carries only the way back.
            items={
              disabled
                ? [{ label: 'Enable User', icon: <HowToRegOutlined sx={{ fontSize: 18 }} />, onClick: () => setConfirmEnable(true) }]
                : [
                    { label: 'MFA Settings', icon: <LockOutlined sx={{ fontSize: 18 }} />, onClick: () => toast.info('MFA settings open in the identity provider.') },
                    { label: 'Reset Password', icon: <LockResetOutlined sx={{ fontSize: 18 }} />, onClick: () => toast.success(`A password reset link was sent to ${identity.email}.`) },
                    { label: 'Disable User', icon: <PersonOffOutlined sx={{ fontSize: 18 }} />, danger: true, divider: true, onClick: () => setConfirmDisable(true) },
                  ]
            }
          />
        </>
      }
      tabs={tabs}
      tab={tab}
      onTab={(v) => {
        setTab(v);
        setPeek(null);
      }}
    >
      {tab === 'overview' && (
        // Balanced: the profile on the left; access and the tenant's own attributes on the right.
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Profile" icon={<Person />} padding="none">
            <InfoRowGroup>
              <InfoRow icon={infoIcon.account} label="Username" value={username} />
              <InfoRow icon={infoIcon.email} label="Email" value={identity.email} />
              <InfoRow icon={infoIcon.id} label="Employee ID" value={profile?.employeeId || muted()} />
              <InfoRow icon={infoIcon.jobTitle} label="Job Title" value={identity.jobTitle || muted()} />
              <InfoRow icon={infoIcon.department} label="Department" value={identity.department || muted()} />
              <InfoRow icon={infoIcon.location} label="Location" value={profile?.location || muted()} />
              <InfoRow icon={infoIcon.department} label="Company" value={profile?.company || muted()} />
              <InfoRow icon={infoIcon.type} label="Employee Type" value={profile?.employeeType || muted()} />
              <InfoRow
                icon={infoIcon.people}
                label="Manager"
                // A person, or a plain "Not set": the manager is changed in Edit, not from here.
                value={manager ? <IdentityCell name={manager.name} /> : muted()}
              />
              <InfoRow icon={infoIcon.updated} label="Last Modified" value={identity.updatedAt ? formatDateTime(identity.updatedAt) : muted('—')} />
            </InfoRowGroup>
          </Card>
          <div className="grid content-start gap-5">
            <Card title="Access Summary" icon={<Inventory2 />} padding="none">
              <InfoRowGroup>
                <InfoRow icon={infoIcon.account} label="App Accounts" value={accounts.length} />
                <InfoRow icon={infoIcon.technicalRole} label="Technical Roles" value={technicalRoles.length} />
                <InfoRow icon={infoIcon.businessRole} label="Business Roles" value={businessRoles.length} />
                <InfoRow icon={infoIcon.people} label="Peer Groups" value={peerGroups.length ? peerGroups.map((g) => g.name).join(', ') : muted('None')} valueWrap />
              </InfoRowGroup>
            </Card>
            <Card title="Custom Attributes" icon={<Category />} padding="none">
              <InfoRowGroup>
                {customAttributes.map((a) => (
                  <InfoRow key={a.id} icon={infoIcon.type} label={a.displayName} value={formatCustomValue(a, customValues[a.id]) ?? muted()} />
                ))}
              </InfoRowGroup>
            </Card>
          </div>
        </div>
      )}

      {tab === 'accounts' && (
        // The account opens beside the list, so the identity stays on screen.
        <div className="flex h-full min-h-0 gap-5">
          <div className="min-h-0 min-w-0 flex-1">
            <DataTable
              fillHeight
              layout="auto"
              columns={accountColumns}
              rows={accounts}
              onRowClick={setPeek}
              emptyTitle="No App Accounts"
              emptyMessage={disabled ? goneMessage : 'This user identity has no application accounts yet.'}
            />
          </div>
          <PeekSlot open={peek !== null}>
            {peek && (
              <PeekPanel
                avatar={<EntityAvatar kind="account" name={peek.accountName} size="panel" person />}
                title={peek.accountName}
                onClose={() => setPeek(null)}
                footer={
                  <Button
                    variant="secondary"
                    fullWidth
                    startIcon={<OpenInNewOutlined sx={{ fontSize: 18 }} />}
                    onClick={() => router.push(`/iga/directory/app-accounts/${peek.id}`)}
                  >
                    Open Account Page
                  </Button>
                }
              >
                <AccountDetailsBody account={peek} surface="bare" />
              </PeekPanel>
            )}
          </PeekSlot>
        </div>
      )}
      {tab === 'technical-roles' && (
        <RelationTable
          columns={roleColumns('technical-role', 'Technical Role')}
          rows={technicalRoles}
          onRowClick={(r) => router.push(`/iga/directory/technical-roles/${r.id}`)}
          emptyTitle="No Technical Roles"
          emptyMessage={disabled ? goneMessage : 'This user identity is assigned no technical roles yet.'}
        />
      )}
      {tab === 'business-roles' && (
        <RelationTable
          columns={roleColumns('business-role', 'Business Role')}
          rows={businessRoles}
          onRowClick={(r) => router.push(`/iga/directory/business-roles/${r.id}`)}
          emptyTitle="No Business Roles"
          emptyMessage={disabled ? goneMessage : 'This user identity is assigned no business roles yet.'}
        />
      )}
      {tab === 'peers' && <PeerAnalysisTab identityId={identity.id} />}

      <EditUserIdentityDrawer
        open={editOpen}
        identity={identity}
        managerId={managerId}
        customAttributes={customAttributes}
        customValues={customValues}
        departments={Array.from(new Set(workforce.map((p) => p.department).filter(Boolean))).sort()}
        managerOptions={workforce
          .filter((p) => p.id !== identity.id)
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((p) => ({ value: p.id, label: p.jobTitle ? `${p.name} · ${p.jobTitle}` : p.name }))}
        onClose={() => setEditOpen(false)}
        onSave={saveEdit}
      />
      <Dialog
        open={confirmDisable}
        onClose={() => setConfirmDisable(false)}
        title={`Disable ${identity.name}?`}
        confirmLabel="Disable User"
        tone="danger"
        onConfirm={() => setStatus('inactive')}
      >
        Sign-in is blocked{removedText ? `, and ${removedText} are removed` : ''}. The user identity and its history stay, so it can be enabled again.
      </Dialog>
      <Dialog
        open={confirmEnable}
        onClose={() => setConfirmEnable(false)}
        title={`Enable ${identity.name}?`}
        confirmLabel="Enable User"
        onConfirm={() => setStatus('active')}
      >
        Sign-in is restored. Access granted by birthright policies is assigned again automatically; access that was assigned by hand has to be assigned again.
      </Dialog>
    </DetailShell>
  );
}

/** "3 app accounts, 2 technical roles and 1 business role" — only the kinds it held. */
function describeRemoved(r: { accounts: number; technicalRoles: number; businessRoles: number }): string {
  const part = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : null);
  const parts = [
    part(r.accounts, 'app account', 'app accounts'),
    part(r.technicalRoles, 'technical role', 'technical roles'),
    part(r.businessRoles, 'business role', 'business roles'),
  ].filter((x): x is string => x !== null);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0] ?? '';
}
