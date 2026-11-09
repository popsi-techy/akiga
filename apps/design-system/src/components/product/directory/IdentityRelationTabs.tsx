'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import { Button, DirectoryListPage, TableSelectDrawer as DsTableSelectDrawer, useToast } from '@ds/components';
import { TableSelectDrawer } from '@/components/product/automation/TableSelectDrawer';
import { listAppAccounts, type AppAccountRow, type RoleRow } from '@/data/directory';
import { listBusinessRoles, listTechnicalRoles } from '@/data/catalog';
import { setAccountIdentity } from '@/data/app-accounts-store';
import { orphanStatusOf, setOrphanStatus } from '@/data/orphan-status';
import { assignRoles } from '@/data/identity-role-assignments';
import { RISK_TIER_LABEL, riskTier, type RiskTier } from '@/lib/risk';
import { accountColumns, roleColumns } from './relationColumns';
import { ApplicationCell, applicationFilterOption } from './appResources';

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
  onOpen: (row: AppAccountRow) => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [adding, setAdding] = React.useState(false);
  // Only accounts linked to no identity can be added; linking one resolves it as an orphan.
  const candidates = React.useMemo(
    () => (adding ? listAppAccounts().filter((a) => !a.identityId && orphanStatusOf(a) === 'orphan') : []),
    [adding],
  );

  return (
    <>
      <DirectoryListPage<AppAccountRow>
        title="App Accounts"
        description=""
        hideTitle
        searchPlaceholder="Search by account e.g. hana.kim"
        columns={accountColumns}
        rows={accounts}
        layout="auto"
        matches={(r, q) => r.accountName.toLowerCase().includes(q) || r.email.toLowerCase().includes(q) || r.applicationName.toLowerCase().includes(q)}
        onOpen={(id) => {
          const row = accounts.find((a) => a.id === id);
          if (row) onOpen(row);
        }}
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
  onOpen: (id: string) => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const copy = ROLE_COPY[kind];
  const [adding, setAdding] = React.useState(false);
  const held = React.useMemo(() => new Set(roles.map((r) => r.id)), [roles]);
  const candidates = React.useMemo(
    () => (adding ? (kind === 'technical' ? listTechnicalRoles() : listBusinessRoles()).filter((r) => !held.has(r.id)) : []),
    [adding, kind, held],
  );

  return (
    <>
      <DirectoryListPage<RoleRow>
        title={copy.plural}
        description=""
        hideTitle
        searchPlaceholder={`Search by name e.g. ${kind === 'technical' ? 'Workspace Member' : 'Employee'}`}
        columns={roleColumns(copy.entity, copy.label)}
        rows={roles}
        layout="auto"
        matches={(r, q) => r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)}
        onOpen={onOpen}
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
    </>
  );
}
