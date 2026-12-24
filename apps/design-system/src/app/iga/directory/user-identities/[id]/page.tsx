'use client';

import { DisableIdentityModal, responsibilitiesOf } from '@/components/product/directory/DisableIdentityModal';
import { OwnershipTab } from '@/components/product/directory/OwnershipTab';
import * as React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import GppBad from '@mui/icons-material/GppBad';
import GppGoodOutlined from '@mui/icons-material/GppGoodOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import LockResetOutlined from '@mui/icons-material/LockResetOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import HowToRegOutlined from '@mui/icons-material/HowToRegOutlined';
import Person from '@mui/icons-material/Person';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import Category from '@mui/icons-material/Category';
import CategoryOutlined from '@mui/icons-material/CategoryOutlined';
import SupervisorAccount from '@mui/icons-material/SupervisorAccount';
import SupervisorAccountOutlined from '@mui/icons-material/SupervisorAccountOutlined';
import { Button, Card, CardLink, CellActions, DataTable, Dialog, EmptyState, IdentityCell, InfoBanner, Menu, StatusChip, Tooltip, useToast, type TabItem } from '@ds/components';
import { getUserIdentityDetail, listWorkforceIdentities, type AppAccountRow } from '@/data/directory';
import { applyIdentityEdit, editableProfile, getIdentityEdits, saveIdentityEdit, type IdentityEdit } from '@/data/identity-edits';
import { assignManager, getManagerOverrides, resolveManagerId } from '@/data/manager-assignment';
import { AssignManagerDrawer } from '@/components/product/directory/AssignManagerDrawer';
import { personOptions } from '@/components/product/directory/personOptions';
import { listCustomAttributes } from '@/data/custom-attributes';
import { getCustomValues, setCustomValues } from '@/data/custom-attribute-values';
import { formatCustomValue } from '@/components/product/directory/CustomAttributeFields';
import {
  DetailShell,
  DetailNotFound,
  InfoRow,
  RelationTable,
  EntityAvatar,
  accountColumns,
  roleColumns,
  infoIcon,
  IDENTITY_STATUS,
  IdentityKindChip,
} from '@/components/product/directory';
import { EditUserIdentityDrawer, type EditUserIdentityValues } from '@/components/product/directory/EditUserIdentityDrawer';
import { AttributePreviewCard } from '@/components/product/directory/AttributePreviewCard';
import { riskReader } from '@/data/identity-risk';
import { useReturnToPage } from '@/lib/use-return-to-page';
import { RiskScoreChip } from '@/components/product/directory/RiskScoreChip';
import { RiskAnalysisTab } from '@/components/product/directory/RiskAnalysisTab';
import { IdentityAccountsTab, IdentityRolesTab } from '@/components/product/directory/IdentityRelationTabs';
import { formatDate, formatDateTime } from '@/lib/datetime';
import { listAllReviewRows } from '@/data/sod';
import AddOutlined from '@mui/icons-material/AddOutlined';

const muted = (text = '—') => <span className="text-text-tertiary">{text}</span>;

/**
 * A user identity — the padded object detail (visual-language §8.2).
 *
 * The person's name leads and the email sits under it. Overview is the first tab. Profile and
 * custom attributes show five rows; the rest open from Show All. One header
 * action (Edit) plus a menu for the rest, with Disable in red: the destructive action never sits
 * at the same weight as the everyday one. The manager is set in Edit, not inline. App accounts
 * open in a side panel, so the identity stays on screen; Peer Analysis is a tab, not a drawer.
 */
export default function UserIdentityDetailPage() {
  const id = String(useParams().id);
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = React.useState('overview');
  const [editOpen, setEditOpen] = React.useState(false);
  const [confirmDisable, setConfirmDisable] = React.useState(false);
  const [confirmEnable, setConfirmEnable] = React.useState(false);
  const [reassigning, setReassigning] = React.useState(false);

  // Edits and managers live in this browser's storage — read after mount, and again after a save.
  const [edits, setEdits] = React.useState<Record<string, IdentityEdit>>({});
  const [overrides, setOverrides] = React.useState<Record<string, string>>({});
  const [pickingManager, setPickingManager] = React.useState(false);
  const [unlinkingManager, setUnlinkingManager] = React.useState(false);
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
  // The score and the violations are often changed in another tab, so both are read again on return.
  const returns = useReturnToPage();
  const riskScore = React.useMemo(() => (detail ? riskReader()(detail.identity.id, detail.identity.email).score : null), [detail, returns]); // eslint-disable-line react-hooks/exhaustive-deps
  // Open violations first, then the most recent — the order the Risk Analysis tab lists them in.
  const sodViolations = React.useMemo(() => {
    const email = detail?.identity.email.toLowerCase();
    if (!email) return [];
    return listAllReviewRows()
      .filter((r) => r.userEmail.toLowerCase() === email)
      .sort(
        (a, b) =>
          Number(a.reviewerStatus === 'completed') - Number(b.reviewerStatus === 'completed') ||
          b.detectedAt.localeCompare(a.detectedAt),
      );
  }, [detail, returns]); // eslint-disable-line react-hooks/exhaustive-deps

  if (mounted && !detail) {
    return <DetailNotFound title="User Identity Not Found" backHref="/iga/directory/user-identities" backLabel="Back to Internal Identities" />;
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

  // What this person owns, reviews or manages. Read on every render: Reassign Work bumps `version`.
  const ownership = mounted ? responsibilitiesOf(identity.id) : [];
  const ownershipCount = ownership.reduce((n, g) => n + g.items.length, 0);

  const tabs: TabItem[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'accounts', label: 'App Accounts', count: accounts.length },
    { value: 'technical-roles', label: 'Technical Roles', count: technicalRoles.length },
    { value: 'business-roles', label: 'Business Roles', count: businessRoles.length },
    { value: 'ownership', label: 'Ownership', count: ownershipCount },
    { value: 'risk', label: 'Risk Analysis' },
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
          {riskScore !== null && !disabled && identity.kind !== 'external' && (
            <Tooltip title="Risk Score">
              <span className="inline-flex">
                <RiskScoreChip score={riskScore} />
              </span>
            </Tooltip>
          )}
        </>
      }
      description={identity.email}
      notice={
        disabled ? (
          <InfoBanner
            tone="danger"
            layout="stacked"
            title="User Identity Disabled"
            description={`${disabledOn ? `Disabled on ${disabledOn}${edit?.statusBy ? ` by ${edit.statusBy}` : ''}. ` : ''}Sign-in is blocked${removedText ? `, and ${removedText} were removed` : ', and linked app accounts, roles and entitlements were removed'}.`}
            details={
              <>
                <span className="text-body-sm-strong">If re-enabled:</span> sign-in is restored. App accounts, roles and
                entitlements come back automatically where a policy grants them; the rest need to be assigned again.
              </>
            }
          />
        ) : undefined
      }
      actions={
        <>
          <Button variant="secondary" startIcon={<EditOutlined />} onClick={() => setEditOpen(true)}>
            Edit
          </Button>
          {/* Disable is the action an administrator comes here for, so it sits beside Edit, not in
              the menu. A disabled identity's way back (Enable User) is in the banner above. */}
          {disabled && (
            <Button variant="secondary" startIcon={<HowToRegOutlined />} onClick={() => setConfirmEnable(true)}>
              Enable User
            </Button>
          )}
          {!disabled && (
            <>
              <Button variant="secondary" startIcon={<PersonOffOutlined />} onClick={() => setConfirmDisable(true)}>
                Disable User
              </Button>
              <Menu
                ariaLabel={`More actions for ${identity.name}`}
                items={[
                  { label: 'MFA Settings', icon: <LockOutlined sx={{ fontSize: 18 }} />, onClick: () => toast.info('MFA settings open in the identity provider.') },
                  { label: 'Reset Password', icon: <LockResetOutlined sx={{ fontSize: 18 }} />, onClick: () => toast.success(`A password reset link was sent to ${identity.email}.`) },
                ]}
              />
            </>
          )}
        </>
      }
      tabs={tabs}
      tab={tab}
      onTab={(v) => {
        setTab(v);
      }}
    >
      {tab === 'overview' && (
        // Balanced: the profile on the left; access and the tenant's own attributes on the right.
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <div className="grid content-start gap-5">
            {/* The manager as a person, not a field: who they are, and the two things to do. */}
            {identity.kind !== 'external' && (
              <Card title="Manager" icon={<SupervisorAccount />}>
                {manager ? (
                  // The person (name and email), with Change and Remove on hover, as in the list
                  // (ADR-0033, ADR-0036). role="row" is what CellActions reveals on.
                  <div role="row">
                    <CellActions
                      actions={
                        disabled
                          ? []
                          : [
                              {
                                label: 'Change Manager',
                                ariaLabel: `Change manager for ${identity.name}`,
                                icon: <EditOutlined sx={{ fontSize: 16 }} />,
                                onClick: () => setPickingManager(true),
                              },
                              {
                                label: 'Remove Manager',
                                ariaLabel: `Remove ${manager.name} as manager of ${identity.name}`,
                                icon: <LinkOffOutlined sx={{ fontSize: 16 }} />,
                                tone: 'danger',
                                onClick: () => setUnlinkingManager(true),
                              },
                            ]
                      }
                    >
                      <IdentityCell name={manager.name} email={manager.email} />
                    </CellActions>
                  </div>
                ) : (
                  <EmptyState
                    icon={<SupervisorAccountOutlined />}
                    title="No Manager"
                    description="Requests and access reviews that route to a manager have no one to go to."
                    action={
                      disabled ? undefined : (
                        <Button size="sm" startIcon={<AddOutlined sx={{ fontSize: 16 }} />} onClick={() => setPickingManager(true)}>
                          Assign Manager
                        </Button>
                      )
                    }
                  />
                )}
              </Card>
            )}
            <AttributePreviewCard
              title="Profile"
              icon={<Person />}
              drawerTitle="Profile Attributes"
              description="Every attribute recorded for this person. The overview shows the first five."
              drawerIcon={<PersonOutlined sx={{ fontSize: 22 }} />}
              rows={[
                <InfoRow key="username" icon={infoIcon.account} label="Username" value={username} />,
                <InfoRow key="email" icon={infoIcon.email} label="Email" value={identity.email} />,
                <InfoRow key="employeeId" icon={infoIcon.id} label="Employee ID" value={editable.employeeId || muted()} />,
                <InfoRow key="jobTitle" icon={infoIcon.jobTitle} label="Job Title" value={identity.jobTitle || muted()} />,
                <InfoRow key="department" icon={infoIcon.department} label="Department" value={identity.department || muted()} />,
                <InfoRow key="location" icon={infoIcon.location} label="Location" value={editable.location || muted()} />,
                <InfoRow key="company" icon={infoIcon.department} label="Company" value={editable.company || muted()} />,
                <InfoRow key="employeeType" icon={infoIcon.type} label="Employee Type" value={editable.employeeType || muted()} />,
                <InfoRow key="updated" icon={infoIcon.updated} label="Last Modified" value={identity.updatedAt ? formatDateTime(identity.updatedAt) : muted('—')} />,
              ]}
            />
          </div>
          <div className="grid content-start gap-5">
            {/* Access combinations a policy forbids. Definite, so it leads the risk cards. */}
            <Card
              title="SoD Policy Violations"
              icon={<GppBad />}
              padding={sodViolations.length ? 'none' : undefined}
              action={sodViolations.length ? <CardLink label="Risk Analysis" onClick={() => setTab('risk')} /> : undefined}
            >
              {sodViolations.length === 0 ? (
                <EmptyState
                  icon={<GppGoodOutlined />}
                  title="No SoD Policy Violations"
                  description="No segregation of duties policy finds a conflict in this user identity's access."
                />
              ) : (
                <ul>
                  {sodViolations.map((v) => (
                    <li key={v.id} className="border-b border-border last:border-b-0">
                      <Link
                        href={`/iga/sod-policy-violations/${v.id}`}
                        className="flex items-center gap-3 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-body-sm-medium text-text-primary" title={v.policyNames.join(', ')}>
                            {v.policyNames.join(', ')}
                          </span>
                          <span className="block truncate text-caption text-text-secondary">
                            {v.ruleCount} conflicting {v.ruleCount === 1 ? 'combination' : 'combinations'} · Detected {formatDate(v.detectedAt)}
                          </span>
                        </span>
                        {v.reviewerStatus === 'completed' ? (
                          <StatusChip dot={false} intent="neutral" label="Resolved" />
                        ) : (
                          <RiskScoreChip score={v.riskScore} />
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <AttributePreviewCard
              title="Custom Attributes"
              icon={<Category />}
              drawerTitle="Custom Attributes"
              description="Fields this tenant added. The overview shows the first five."
              drawerIcon={<CategoryOutlined sx={{ fontSize: 22 }} />}
              rows={customAttributes.map((a) => (
                <InfoRow key={a.id} icon={infoIcon.type} label={a.displayName} value={formatCustomValue(a, customValues[a.id]) ?? muted()} />
              ))}
            />
          </div>
        </div>
      )}

      {tab === 'accounts' && (
        <IdentityAccountsTab
          identityId={identity.id}
          identityName={identity.name}
          accounts={accounts}
          canAdd={!disabled}
          onChanged={refresh}
          emptyMessage={disabled ? goneMessage : 'This user identity has no application accounts yet.'}
        />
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
      {tab === 'ownership' && (
        <OwnershipTab
          identity={identity}
          groups={ownership}
          canReassign={!disabled}
          onReassign={() => setReassigning(true)}
          onChanged={() => {
            setOverrides(getManagerOverrides());
            refresh();
          }}
        />
      )}
      <DisableIdentityModal
        open={reassigning}
        mode="reassign"
        identity={identity}
        onClose={() => setReassigning(false)}
        onDone={() => {
          setReassigning(false);
          setOverrides(getManagerOverrides());
          refresh();
          toast.success(`Work reassigned from ${identity.name}.`);
        }}
      />
      {tab === 'risk' && <RiskAnalysisTab identityId={identity.id} email={detail.identity.email} name={identity.name} disabled={disabled} />}
      <EditUserIdentityDrawer
        open={editOpen}
        identity={identity}
        profile={editable}
        managerId={managerId}
        people={workforce}
        customAttributes={customAttributes}
        customValues={customValues}
        managerOptions={personOptions(workforce.filter((p) => p.id !== identity.id))}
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
        onRemove={() => {
          assignManager([identity.id], ''); // '' = explicitly unassigned
          setOverrides(getManagerOverrides());
          toast.success(`${manager?.name ?? 'The manager'} is no longer ${identity.name}'s manager.`);
        }}
      />
      <Dialog
        open={unlinkingManager}
        onClose={() => setUnlinkingManager(false)}
        title="Unlink Manager?"
        tone="danger"
        confirmLabel="Unlink Manager"
        cancelLabel="Cancel"
        onConfirm={() => {
          assignManager([identity.id], ''); // '' = explicitly unassigned
          setOverrides(getManagerOverrides());
          setUnlinkingManager(false);
          toast.success(`${manager?.name ?? 'The manager'} is no longer ${identity.name}'s manager.`);
        }}
      >
        {`${identity.name} will have no manager. Requests and access reviews that route to a manager will have no one to go to until a new manager is assigned.`}
      </Dialog>
      {/* Someone who owns or reviews things hands them over first; otherwise the short confirm. */}
      {ownership.length > 0 ? (
        <DisableIdentityModal
          open={confirmDisable}
          identity={identity}
          removedText={removedText}
          onClose={() => setConfirmDisable(false)}
          onDone={() => setStatus('inactive')}
          onReviewOwnership={() => {
            setConfirmDisable(false);
            setTab('ownership');
          }}
        />
      ) : (
      <Dialog
        open={confirmDisable}
        onClose={() => setConfirmDisable(false)}
        title={`Disable ${identity.name}?`}
        confirmLabel="Disable User"
        tone="danger"
        onConfirm={() => setStatus('inactive')}
      >
        Sign-in will be blocked{removedText ? ` and ${removedText} will be removed` : ''}. The user identity and its history will stay, so it can be enabled again.
      </Dialog>
      )}
      <Dialog
        open={confirmEnable}
        onClose={() => setConfirmEnable(false)}
        title={`Enable ${identity.name}?`}
        confirmLabel="Enable User"
        onConfirm={() => setStatus('active')}
      >
        Sign-in is restored. Access granted by birthright policies is assigned again automatically; access that was assigned manually has to be assigned again.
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
