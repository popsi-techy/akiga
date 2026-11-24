'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import { AccountDetailsBody } from './AccountDetailsBody';
import { RoleDetailsBody } from './RoleDetailsBody';
import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined';
import LaptopOutlined from '@mui/icons-material/LaptopOutlined';
import BusinessOutlined from '@mui/icons-material/BusinessOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
import { Button, Dialog, DirectoryListPage, EmptyState, PeekPanel, PeekSlot, StatusChip, TableSelectDrawer as DsTableSelectDrawer, Tooltip, useToast, type Column } from '@ds/components';
import { useLinkUserIdentity } from './LinkUserIdentity';
import { TableSelectDrawer } from '@/components/product/automation/TableSelectDrawer';
import { listAppAccounts, type AppAccountRow, type RoleRow } from '@/data/directory';
import { listBusinessRoles, listTechnicalRoles } from '@/data/catalog';
import { setAccountIdentity } from '@/data/app-accounts-store';
import { orphanStatusOf, setOrphanStatus } from '@/data/orphan-status';
import { assignRoles, assignedRoleIds, removeRole } from '@/data/identity-role-assignments';
import { businessRoles as seedBusinessRoles } from '@/data/seed';
import { formatDateTime } from '@/lib/datetime';
import { EntityAvatar } from './EntityAvatar';
import { RiskScoreChip } from './RiskScoreChip';
import { RISK_TIER_LABEL, riskTier, type RiskTier } from '@/lib/risk';
import { accountColumns } from './relationColumns';
import { ApplicationCell, accountMeta, applicationFilterOption } from './appResources';

/*
 * The App Accounts, Technical Roles and Business Roles tabs of a user identity: the same list
 * page as everywhere else (search, Filter, one Add action) without its page title, and an Add
 * drawer that is a table to pick from — the way Link User Identity works on an account.
 */

const distinct = (xs: string[]) => Array.from(new Set(xs.filter(Boolean))).sort((a, b) => a.localeCompare(b));
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function IdentityAccountsTab({
  identityId,
  identityName,
  accounts,
  canAdd,
  emptyMessage,
  onOpen,
  onChanged,
}: {
  identityId: string;
  identityName: string;
  accounts: AppAccountRow[];
  /** False for a disabled identity: nothing is added to someone who cannot sign in. */
  canAdd: boolean;
  emptyMessage: string;
  /** @deprecated The tab opens the account in its own side panel. */
  onOpen?: (row: AppAccountRow) => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [adding, setAdding] = React.useState(false);
  // The opened account, read in the side panel.
  const [peek, setPeek] = React.useState<AppAccountRow | null>(null);
  // One row action: Unlink, which confirms first; the account then becomes an orphan.
  const linking = useLinkUserIdentity(onChanged);
  const columns = React.useMemo<Column<AppAccountRow>[]>(
    () => [
      ...accountColumns,
      {
        id: 'type',
        header: 'Type',
        sortable: true,
        width: 120,
        value: (r) => accountMeta(r).type,
        // A classification, so a neutral chip without a dot (ADR-0022), as on the App Accounts list.
        render: (r) => <StatusChip intent="neutral" dot={false} label={accountMeta(r).type} />,
      },
      {
        id: 'actions',
        header: 'Actions',
        align: 'right',
        width: 96,
        render: (r) => (
          <RowIconAction label="Unlink" ariaLabel={`Unlink ${r.accountName}`} icon={<LinkOffOutlined sx={{ fontSize: 18 }} />} onClick={() => linking.unlink(r)} />
        ),
      },
    ],
    [linking],
  );
  // Only accounts linked to no identity can be added; linking one resolves it as an orphan.
  const candidates = React.useMemo(
    () => (adding ? listAppAccounts().filter((a) => !a.identityId && orphanStatusOf(a) === 'orphan') : []),
    [adding],
  );

  return (
    <>
      {/* The list, and the opened row beside it, so the identity stays on screen. */}
      <div className="flex h-full min-h-0 gap-5">
        <div className="min-h-0 min-w-0 flex-1">
          {accounts.length === 0 ? (
            // Nothing linked yet: a centred empty page with the way in, as on an account's
            // Entitlements tab, instead of an empty table under a toolbar.
            <div className="grid h-full place-items-center">
              <EmptyState
                size="md"
                icon={<ManageAccountsOutlined />}
                title="No App Accounts"
                description={emptyMessage}
                action={
                  canAdd ? (
                    <Button startIcon={<AddOutlined sx={{ fontSize: 18 }} />} onClick={() => setAdding(true)}>
                      Add App Accounts
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <DirectoryListPage<AppAccountRow>
              title="App Accounts"
              description=""
              hideTitle
              searchPlaceholder="Search by account e.g. hana.kim"
              columns={columns}
              rows={accounts}
              layout="fixed"
              matches={(r, q) => r.accountName.toLowerCase().includes(q) || r.email.toLowerCase().includes(q) || r.applicationName.toLowerCase().includes(q)}
              onOpen={(id) => setPeek(accounts.find((a) => a.id === id) ?? null)}
              filterGroups={[{ id: 'application', label: 'Application', options: distinct(accounts.map((a) => a.applicationName)).map((n) => applicationFilterOption(n, n, accounts.find((a) => a.applicationName === n)?.applicationId)) }]}
              filterMatches={(r, sel) => !sel.application?.length || sel.application.includes(r.applicationName)}
              actions={
                canAdd ? (
                  <Button startIcon={<AddOutlined sx={{ fontSize: 18 }} />} onClick={() => setAdding(true)}>
                    Add App Accounts
                  </Button>
                ) : undefined
              }
              emptyTitle="No App Accounts"
              emptyMessage={emptyMessage}
            />
          )}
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
                  endIcon={<OpenInNewOutlined sx={{ fontSize: 16 }} />}
                  onClick={() => window.open(`/iga/directory/app-accounts/${peek.id}`, '_blank', 'noopener,noreferrer')}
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
      <DsTableSelectDrawer
        open={adding}
        onClose={() => setAdding(false)}
        title={`Add App Accounts to ${identityName}`}
        subtitle="Accounts not linked to any user identity. Each one added is linked to this user identity."
        icon={<LinkOutlined />}
        nameHeader="Account"
        descriptionHeader="Application"
        renderDescription={(r) => <ApplicationCell id={r.data?.applicationId as string | undefined} name={r.description} />}
        entity="app account"
        entityPlural="app accounts"
        avatarKind="entity"
        showRisk={false}
        selectionMode="multiple"
        confirmLabel="Add App Accounts"
        rows={candidates.map((a) => ({ id: a.id, name: a.accountName, description: a.applicationName, data: { applicationId: a.applicationId } }))}
        selectedIds={[]}
        onApply={(ids) => {
          setAdding(false);
          if (!ids.length) return;
          for (const id of ids) {
            setAccountIdentity(id, identityId);
            setOrphanStatus(id, 'resolved');
          }
          toast.success(`${plural(ids.length, 'app account', 'app accounts')} linked to ${identityName}.`);
          onChanged();
        }}
        emptyTitle="No Accounts to Add"
        emptyMessage="Every app account is already linked to a user identity."
      />
      {linking.element}
    </>
  );
}

const ROLE_COPY = {
  technical: { label: 'Technical Role', plural: 'Technical Roles', one: 'technical role', many: 'technical roles', entity: 'technical-role' as const },
  business: { label: 'Business Role', plural: 'Business Roles', one: 'business role', many: 'business roles', entity: 'business-role' as const },
};
const RISK_ORDER: RiskTier[] = ['critical', 'high', 'medium', 'low'];

export function IdentityRolesTab({
  kind,
  identityId,
  identityName,
  roles,
  canAdd,
  emptyMessage,
  onOpen,
  onChanged,
}: {
  kind: 'technical' | 'business';
  identityId: string;
  identityName: string;
  roles: RoleRow[];
  canAdd: boolean;
  emptyMessage: string;
  /** @deprecated The tab opens the role in its own side panel. */
  onOpen?: (id: string) => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const copy = ROLE_COPY[kind];
  const [adding, setAdding] = React.useState(false);
  // The opened role, read in the side panel.
  const [peek, setPeek] = React.useState<RoleRow | null>(null);
  // One row action: Remove, which confirms first.
  const [removing, setRemoving] = React.useState<RoleRow | null>(null);
  // How each role reached this person, for the Assigned Through column.
  const sourceOf = React.useMemo(() => assignmentSources(identityId, kind), [identityId, kind, roles]);
  const columns = React.useMemo<Column<RoleRow>[]>(
    () => [
      {
        id: 'name',
        header: copy.label,
        sortable: true,
        width: '30%',
        value: (r) => r.name,
        // The description under the name, so it does not need a column of its own.
        render: (r) => (
          <span className="flex min-w-0 items-center gap-2.5">
            <EntityAvatar kind={copy.entity} name={r.name} />
            <span className="min-w-0">
              <span className="block truncate text-body-sm-strong text-text-primary">{r.name}</span>
              <span className="block truncate text-caption text-text-secondary" title={r.description}>
                {r.description}
              </span>
            </span>
          </span>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        width: 104,
        value: () => 'Active',
        render: () => <StatusChip intent="success" label="Active" />,
      },
      {
        id: 'through',
        header: 'Assigned Through',
        sortable: true,
        // Room for the header and its sort arrow.
        width: 176,
        value: (r) => sourceOf(r.id).label,
        render: (r) => {
          const src = sourceOf(r.id);
          return (
            <span className="block min-w-0">
              <span className="block truncate text-body-sm text-text-primary">{src.label}</span>
              {src.detail ? <span className="block truncate text-caption text-text-secondary">{src.detail}</span> : null}
            </span>
          );
        },
      },
      { id: 'risk', header: 'Risk', sortable: true, width: 120, value: (r) => r.risk, render: (r) => <RiskScoreChip score={r.risk} /> },
      {
        id: 'assigned',
        header: 'Assigned On',
        sortable: true,
        // Room for the header and its sort arrow.
        // Room for the date and time on one line.
        width: 200,
        value: (r) => assignedOn(identityId, r.id),
        render: (r) => formatDateTime(assignedOn(identityId, r.id)),
      },
      {
        id: 'ends',
        header: 'Access Ends',
        width: 120,
        value: () => 'Permanent',
        render: () => <span className="text-text-secondary">Permanent</span>,
      },
      {
        id: 'actions',
        header: 'Actions',
        align: 'right',
        width: 96,
        render: (r) => (
          <RowIconAction
            label="Remove"
            ariaLabel={`Remove ${r.name} from ${identityName}`}
            icon={<DeleteOutlineOutlined sx={{ fontSize: 18 }} />}
            danger
            onClick={() => setRemoving(r)}
          />
        ),
      },
    ],
    [copy, identityName],
  );
  const held = React.useMemo(() => new Set(roles.map((r) => r.id)), [roles]);
  const candidates = React.useMemo(
    () => (adding ? (kind === 'technical' ? listTechnicalRoles() : listBusinessRoles()).filter((r) => !held.has(r.id)) : []),
    [adding, kind, held],
  );

  return (
    <>
      {/* The list, and the opened row beside it, so the identity stays on screen. */}
      <div className="flex h-full min-h-0 gap-5">
        <div className="min-h-0 min-w-0 flex-1">
          {roles.length === 0 ? (
            <div className="grid h-full place-items-center">
              <EmptyState
                size="md"
                icon={kind === 'technical' ? <LaptopOutlined /> : <BusinessOutlined />}
                title={`No ${copy.plural}`}
                description={emptyMessage}
                action={
                  canAdd ? (
                    <Button startIcon={<AddOutlined sx={{ fontSize: 18 }} />} onClick={() => setAdding(true)}>
                      Assign {copy.plural}
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <DirectoryListPage<RoleRow>
              title={copy.plural}
              description=""
              hideTitle
              searchPlaceholder={`Search by name e.g. ${kind === 'technical' ? 'Workspace Member' : 'Employee'}`}
              // With the panel open the table is narrower: keep the name, why it is held, risk and actions.
              columns={peek ? columns.filter((c) => !['status', 'assigned', 'ends'].includes(c.id)) : columns}
              rows={roles}
              layout="fixed"
              matches={(r, q) => r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)}
              onOpen={(id) => setPeek(roles.find((x) => x.id === id) ?? null)}
              filterGroups={[{ id: 'risk', label: 'Risk', options: RISK_ORDER.map((t) => ({ id: t, label: RISK_TIER_LABEL[t] })) }]}
              filterMatches={(r, sel) => !sel.risk?.length || sel.risk.includes(riskTier(r.risk))}
              actions={
                canAdd ? (
                  <Button startIcon={<AddOutlined sx={{ fontSize: 18 }} />} onClick={() => setAdding(true)}>
                    Assign {copy.plural}
                  </Button>
                ) : undefined
              }
              emptyTitle={`No ${copy.plural}`}
              emptyMessage={emptyMessage}
            />
          )}
        </div>
        <PeekSlot open={peek !== null}>
          {peek && (
            <PeekPanel
              avatar={<EntityAvatar kind={copy.entity} name={peek.name} size="panel" />}
              title={peek.name}
              onClose={() => setPeek(null)}
              footer={
                <Button
                  variant="secondary"
                  fullWidth
                  endIcon={<OpenInNewOutlined sx={{ fontSize: 16 }} />}
                  onClick={() => window.open(`/iga/directory/${copy.entity}s/${peek.id}`, '_blank', 'noopener,noreferrer')}
                >
                  Open {copy.label} Page
                </Button>
              }
            >
              <RoleDetailsBody role={peek} kind={kind} />
            </PeekPanel>
          )}
        </PeekSlot>
      </div>
      <TableSelectDrawer
        open={adding}
        onClose={() => setAdding(false)}
        title={`Assign ${copy.plural} to ${identityName}`}
        subtitle={`Lists the ${copy.many} this user identity does not hold yet.`}
        icon={<AddOutlined />}
        nameHeader={copy.label}
        descriptionHeader="Description"
        descriptionPlacement="below-name"
        entity={copy.one}
        entityPlural={copy.many}
        avatarKind="entity"
        selectionMode="multiple"
        confirmLabel={`Assign ${copy.plural}`}
        rows={candidates.map((r) => ({ id: r.id, name: r.name, description: r.description, risk: r.risk }))}
        selectedIds={[]}
        onApply={(ids) => {
          setAdding(false);
          if (!ids.length) return;
          assignRoles(identityId, kind, ids);
          toast.success(`${plural(ids.length, copy.one, copy.many)} assigned to ${identityName}.`);
          onChanged();
        }}
        emptyTitle={`No ${copy.plural} to Assign`}
        emptyMessage={`This user identity already holds every ${copy.one}.`}
      />
      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={`Remove ${copy.label}?`}
        tone="danger"
        confirmLabel={`Remove ${copy.label}`}
        cancelLabel="Cancel"
        onConfirm={() => {
          if (!removing) return;
          removeRole(identityId, kind, removing.id);
          toast.success(`${removing.name} was removed from ${identityName}.`);
          setRemoving(null);
          onChanged();
        }}
      >
        {removing ? `${identityName} loses the access ${removing.name} grants.` : null}
      </Dialog>
    </>
  );
}

/** The single action in a relation tab's Actions column: an icon with a tooltip. */
function RowIconAction({
  label,
  ariaLabel,
  icon,
  onClick,
  danger = false,
}: {
  label: string;
  ariaLabel: string;
  icon: React.ReactNode;
  onClick: () => void;
  /** Neutral at rest, red on its own hover, as in CellActions. */
  danger?: boolean;
}) {
  return (
    <Tooltip title={label}>
      <button
        type="button"
        aria-label={ariaLabel}
        onClick={onClick}
        className={[
          'rounded-md p-1 text-icon-subtle transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-subtle',
          danger ? 'hover:text-danger' : 'hover:text-text-primary',
        ].join(' ')}
      >
        {icon}
      </button>
    </Tooltip>
  );
}

/**
 * Why a person holds a role: assigned directly on their page, inherited through a business role
 * that bundles it (technical roles only), or a member of it from the role itself.
 */
function assignmentSources(identityId: string, kind: 'technical' | 'business') {
  const direct = new Set(assignedRoleIds(identityId, kind));
  const viaBusiness = new Map<string, string>();
  if (kind === 'technical') {
    for (const br of seedBusinessRoles) {
      if (!br.memberIds.includes(identityId)) continue;
      for (const tid of br.technicalRoleIds) if (!viaBusiness.has(tid)) viaBusiness.set(tid, br.name);
    }
  }
  return (roleId: string): { label: string; detail?: string } => {
    if (direct.has(roleId)) return { label: 'Direct Assignment' };
    const br = viaBusiness.get(roleId);
    if (br) return { label: 'Business Role', detail: br };
    return { label: 'Role Membership' };
  };
}

/** A stable assignment date and time per person and role (the prototype records none for these). */
function assignedOn(identityId: string, roleId: string): string {
  let h = 0;
  for (const ch of identityId + roleId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  // A working-hours time on that day, in 5-minute steps (8:00 AM to 5:55 PM).
  const minutes = 8 * 60 + ((h >>> 8) % 120) * 5;
  const at = new Date(Date.UTC(2026, 0, 1) + (h % 220) * 86400000 + minutes * 60000);
  return at.toISOString();
}
