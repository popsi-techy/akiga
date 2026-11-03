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
import { CellActions, Button, Card, DataTable, Dialog, IdentityCell, InfoBanner, Menu, PeekPanel, PeekSlot, StatusChip, useToast, type TabItem } from '@ds/components';
import { getUserIdentityDetail, listWorkforceIdentities, type AppAccountRow } from '@/data/directory';
import { applyIdentityEdit, editableProfile, getIdentityEdits, saveIdentityEdit, type IdentityEdit } from '@/data/identity-edits';
import { assignManager, getManagerOverrides, resolveManagerId } from '@/data/manager-assignment';
import { AssignManagerDrawer } from '@/components/product/directory/AssignManagerDrawer';
import { listCustomAttributes } from '@/data/custom-attributes';
import { getCustomValues, setCustomValues } from '@/data/custom-attribute-values';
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
  IdentityKindChip,
} from '@/components/product/directory';
import { AccountDetailsBody } from '@/components/product/directory/AccountDetailsBody';
import { EditUserIdentityDrawer, type EditUserIdentityValues } from '@/components/product/directory/EditUserIdentityDrawer';
import { PeerAnalysisTab } from '@/components/product/peer/PeerAnalysis';
import { PeerAnalysisV2Tab } from '@/components/product/peer/PeerAnalysisV2';
import { IdentityAccountsTab, IdentityRolesTab } from '@/components/product/directory/IdentityRelationTabs';
import { formatDateTime } from '@/lib/datetime';
import AddOutlined from '@mui/icons-material/AddOutlined';
import { TextAction } from '@ds/components';

const muted = (text = '—') => <span className="text-text-tertiary">{text}</span>;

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
  const [pickingManager, setPickingManager] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setEdits(getIdentityEdits());
    setOverrides(getManagerOverrides());
    setMounted(true);
  }, []);

  // Bumped when an account or role is added from a tab, so the tables re-read.
  const [version, setVersion] = React.useState(0);
  const refresh = () => setVersion((n) => n + 1);
  const detail = React.useMemo(() => (mounted ? getUserIdentityDetail(id) : null), [id, mounted, version]);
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
  const managerId = resolveManagerId(identity.id, overrides);
  const manager = managerId ? workforce.find((p) => p.id === managerId) : undefined;
  const customAttributes = listCustomAttributes();
  const customValues = getCustomValues('identity', identity.id);
  // Username and the HR attributes, with any edit from the Edit drawer laid over the record.
  const editable = editableProfile(identity, edits);
  const username = editable.username;
  const peerGroups = peerGroupsOf(identity.id);

  const tabs: TabItem[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'accounts', label: 'App Accounts', count: accounts.length },
    { value: 'technical-roles', label: 'Technical Roles', count: technicalRoles.length },
    { value: 'business-roles', label: 'Business Roles', count: businessRoles.length },
    { value: 'peers', label: 'Peer Analysis' },
    { value: 'peers-v2', label: 'Peer Analysis V2' },
  ];

  const saveEdit = (v: EditUserIdentityValues) => {
    saveIdentityEdit(identity.id, {
      name: v.name,
      email: v.email,
      jobTitle: v.jobTitle,
      department: v.department,
      username: v.username,
      employeeId: v.employeeId,
      employeeType: v.employeeType,
      location: v.location,
      company: v.company,
    });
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
          {/* Type first, the same chip as the Workforce list's Type column; then the status. */}
          <IdentityKindChip kind={identity.kind} />
          <StatusChip intent={status.intent} label={status.label} />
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
              <InfoRow icon={infoIcon.id} label="Employee ID" value={editable.employeeId || muted()} />
              <InfoRow icon={infoIcon.jobTitle} label="Job Title" value={identity.jobTitle || muted()} />
              <InfoRow icon={infoIcon.department} label="Department" value={identity.department || muted()} />
              <InfoRow icon={infoIcon.location} label="Location" value={editable.location || muted()} />
              <InfoRow icon={infoIcon.department} label="Company" value={editable.company || muted()} />
              <InfoRow icon={infoIcon.type} label="Employee Type" value={editable.employeeType || muted()} />
              <InfoRow
                icon={infoIcon.people}
                label="Manager"
                // The same control as the Workforce list's Manager cell: the person with a pencil to
                // change them, or "+ Assign Manager". An external has a sponsor instead.
                value={
                  identity.kind === 'external' ? (
                    muted()
                  ) : manager ? (
                    // The DS value action (ADR-0033): pencil at the row's right edge, shown on hover.
                    <CellActions
                      actions={[
                        {
                          label: 'Change Manager',
                          ariaLabel: `Change manager for ${identity.name}`,
                          icon: <EditOutlined sx={{ fontSize: 16 }} />,
                          onClick: () => setPickingManager(true),
                        },
                      ]}
                    >
                      <IdentityCell name={manager.name} />
                    </CellActions>
                  ) : (
                    <TextAction onClick={() => setPickingManager(true)} icon={<AddOutlined />}>
                      Assign Manager
                    </TextAction>
                  )
                }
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
            <IdentityAccountsTab
              identityId={identity.id}
              identityName={identity.name}
              accounts={accounts}
              canAdd={!disabled}
              onOpen={setPeek}
              onChanged={refresh}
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
        <IdentityRolesTab
          kind="technical"
          identityId={identity.id}
          identityName={identity.name}
          roles={technicalRoles}
          canAdd={!disabled}
          onOpen={(roleId) => router.push(`/iga/directory/technical-roles/${roleId}`)}
          onChanged={refresh}
          emptyMessage={disabled ? goneMessage : 'This user identity is assigned no technical roles yet.'}
        />
      )}
      {tab === 'business-roles' && (
        <IdentityRolesTab
          kind="business"
          identityId={identity.id}
          identityName={identity.name}
          roles={businessRoles}
          canAdd={!disabled}
          onOpen={(roleId) => router.push(`/iga/directory/business-roles/${roleId}`)}
          onChanged={refresh}
          emptyMessage={disabled ? goneMessage : 'This user identity is assigned no business roles yet.'}
        />
      )}
      {tab === 'peers' && <PeerAnalysisTab identityId={identity.id} />}
      {tab === 'peers-v2' && <PeerAnalysisV2Tab identityId={identity.id} name={identity.name} />}

      <EditUserIdentityDrawer
        open={editOpen}
        identity={identity}
        profile={editable}
        managerId={managerId}
        people={workforce}
        customAttributes={customAttributes}
        customValues={customValues}
        managerOptions={workforce
          .filter((p) => p.id !== identity.id)
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((p) => ({ value: p.id, label: p.jobTitle ? `${p.name} · ${p.jobTitle}` : p.name }))}
        onClose={() => setEditOpen(false)}
        onSave={saveEdit}
      />
      <AssignManagerDrawer
        person={pickingManager ? { id: identity.id, name: identity.name, managerId: managerId ?? undefined } : null}
        candidates={workforce.map((p) => ({ id: p.id, name: p.name, email: p.email, jobTitle: p.jobTitle, department: p.department }))}
        onClose={() => setPickingManager(false)}
        onAssign={(next) => {
          const had = Boolean(managerId);
          assignManager([identity.id], next);
          setOverrides(getManagerOverrides());
          const name = workforce.find((p) => p.id === next)?.name ?? 'the manager';
          toast.success(had ? `${name} is now ${identity.name}'s manager.` : `${identity.name} now reports to ${name}.`);
        }}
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
