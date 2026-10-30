'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import SupervisorAccountOutlined from '@mui/icons-material/SupervisorAccountOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import {
  Avatar,
  Button,
  Dialog,
  DirectoryListPage,
  IdentityCell,
  Menu,
  Select,
  StatusChip,
  Tooltip,
  useToast,
  type Column,
  type FilterGroup,
} from '@ds/components';
import { listAppAccounts, listWorkforceIdentities, type UserIdentityRow } from '@/data/directory';
import { IDENTITY_STATUS, RiskScoreChip } from '@/components/product/directory';
import { identityProfile } from '@/data/identity-profile';
import { listCustomAttributes } from '@/data/custom-attributes';
import { getCustomValues, setCustomValues } from '@/data/custom-attribute-values';
import { EntitlementAddActions } from '@/components/product/directory/EntitlementAddActions';
import { AddUserIdentityDrawer } from '@/components/product/directory/AddUserIdentityDrawer';
import { ImportIdentitiesCsvModal } from '@/components/product/directory/ImportIdentitiesCsvModal';
import { EditUserIdentityDrawer, type EditUserIdentityValues } from '@/components/product/directory/EditUserIdentityDrawer';
import { applyIdentityEdit, getIdentityEdits, saveIdentityEdit, type IdentityEdit } from '@/data/identity-edits';
import { assignManager, getManagerOverrides, resolveManagerId } from '@/data/manager-assignment';
import { TableSelectDrawer } from '@/components/product/automation/TableSelectDrawer';

/** A plain text cell, truncating with the full value on hover; a grey dash when empty. */
function cellText(value: string | undefined) {
  const v = value?.trim();
  if (!v) return <span className="text-text-tertiary">—</span>;
  return (
    <span className="block truncate text-text-secondary" title={v}>
      {v}
    </span>
  );
}

/** Stable empty selection — a fresh `[]` each render would reset the picker. */
const NO_SELECTION: string[] = [];

/** The Workforce row, with its manager, employee type and account count merged on. */
type Row = UserIdentityRow & { managerId?: string; managerName?: string; employeeType?: string; accountCount: number };

const RISK_LABEL: Record<string, string> = { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical' };

export default function UserIdentitiesListPage() {
  const router = useRouter();
  const toast = useToast();

  // Profile edits made here persist in localStorage — read after mount, like the managers.
  const [edits, setEdits] = React.useState<Record<string, IdentityEdit>>({});
  // Bumped after an add or import, so the list re-reads the identities created by hand.
  const [version, setVersion] = React.useState(0);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setEdits(getIdentityEdits());
    setMounted(true);
  }, []);
  // The workforce only: external identities have their own list, with a sponsor and an end date.
  const base = React.useMemo(
    () => (mounted ? listWorkforceIdentities().map((r) => applyIdentityEdit(r, edits)) : []),
    [edits, mounted, version], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const accountCounts = React.useMemo(() => {
    const counts = new Map<string, number>();
    if (mounted) for (const a of listAppAccounts()) if (a.identityId) counts.set(a.identityId, (counts.get(a.identityId) ?? 0) + 1);
    return counts;
  }, [mounted, version]);
  const [addOpen, setAddOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const nameById = React.useMemo(() => new Map(base.map((r) => [r.id, r.name])), [base]);

  // Managers assigned from here persist in localStorage; read after mount and merge,
  // so the server and first client render agree on the seed defaults (no hydration flash).
  const [overrides, setOverrides] = React.useState<Record<string, string>>({});
  React.useEffect(() => setOverrides(getManagerOverrides()), []);

  const rows: Row[] = React.useMemo(
    () =>
      base.map((r) => {
        const managerId = resolveManagerId(r.id, overrides);
        return {
          ...r,
          managerId,
          managerName: managerId ? nameById.get(managerId) : undefined,
          employeeType: identityProfile(r.id)?.employeeType,
          accountCount: accountCounts.get(r.id) ?? 0,
        };
      }),
    [base, overrides, nameById, accountCounts],
  );

  // Row selection + the assign-manager dialog it drives.
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [assignOpen, setAssignOpen] = React.useState(false);
  const [managerChoice, setManagerChoice] = React.useState('');

  // Anyone on the payroll can be a manager — the pick list, minus the people being assigned.
  const managerOptions = React.useMemo(
    () =>
      base
        .filter((r) => r.kind === 'internal' && !selectedIds.includes(r.id))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((r) => ({ value: r.id, label: r.jobTitle ? `${r.name} · ${r.jobTitle}` : r.name })),
    [base, selectedIds],
  );

  // One person's manager, changed from the Manager cell — same picker as a sponsor.
  const [pickFor, setPickFor] = React.useState<Row | null>(null);
  const confirmPick = (ids: string[]) => {
    const managerId = ids[0];
    if (!pickFor || !managerId) return;
    const had = Boolean(pickFor.managerId);
    assignManager([pickFor.id], managerId);
    setOverrides(getManagerOverrides());
    setPickFor(null);
    toast.success(
      had
        ? `${nameById.get(managerId)} is now ${pickFor.name}'s manager.`
        : `${pickFor.name} now reports to ${nameById.get(managerId)}.`,
    );
  };
  const pickCandidates = React.useMemo(
    () =>
      base
        .filter((r) => r.kind === 'internal' && r.id !== pickFor?.id)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((r) => ({ id: r.id, name: r.name, description: r.email })),
    [base, pickFor],
  );

  // ---- Edit one identity ------------------------------------------------
  const [editing, setEditing] = React.useState<Row | null>(null);
  const departments = React.useMemo(
    () => Array.from(new Set(base.map((r) => r.department))).sort((a, b) => a.localeCompare(b)),
    [base],
  );
  const editManagerOptions = React.useMemo(
    () =>
      base
        .filter((r) => r.kind === 'internal' && r.id !== editing?.id)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((r) => ({ value: r.id, label: r.jobTitle ? `${r.name} · ${r.jobTitle}` : r.name })),
    [base, editing],
  );
  const saveEdit = (v: EditUserIdentityValues) => {
    if (!editing) return;
    saveIdentityEdit(editing.id, { name: v.name, email: v.email, jobTitle: v.jobTitle, department: v.department });
    // An empty choice is "no manager" — stored as an explicit unassignment over the seed.
    if (editing.kind === 'internal' && v.managerId !== (editing.managerId ?? '')) assignManager([editing.id], v.managerId);
    setCustomValues('identity', editing.id, v.custom);
    setEdits(getIdentityEdits());
    setOverrides(getManagerOverrides());
    setEditing(null);
    toast.success(`${v.name}'s profile is updated.`);
  };

  const openAssign = () => {
    setManagerChoice('');
    setAssignOpen(true);
  };

  const confirmAssign = () => {
    if (!managerChoice) {
      toast.error('Choose a manager to assign.');
      return;
    }
    const count = selectedIds.length;
    assignManager(selectedIds, managerChoice);
    setOverrides(getManagerOverrides());
    setAssignOpen(false);
    setSelectedIds([]);
    toast.success(
      `${count} ${count === 1 ? 'person' : 'people'} now report to ${nameById.get(managerChoice)}.`,
    );
  };

  const columns: Column<Row>[] = [
    {
      id: 'name',
      header: 'Name',
      sortable: true,
      width: 240,
      // Two lines — name over email — so it opts out of the single-line default.
      wrap: true,
      value: (r) => r.name,
      render: (r) => <IdentityCell name={r.name} email={r.email} />,
    },
    // Two columns, each truncating on its own — a long title ("Senior Lead Cloud Security
    // Infrastructure Engineer") never pushes the department out. Full text on hover.
    // Called job title, not role: a role in IGA is a business or technical role.
    {
      id: 'jobTitle',
      header: 'Job Title',
      sortable: true,
      width: 180,
      value: (r) => r.jobTitle,
      render: (r) => cellText(r.jobTitle),
    },
    {
      id: 'department',
      header: 'Department',
      sortable: true,
      width: 140,
      value: (r) => r.department,
      render: (r) => cellText(r.department),
    },
    {
      id: 'manager',
      header: 'Manager',
      sortable: true,
      width: 200,
      value: (r) => r.managerName ?? '',
      // Same cell as an external's Sponsor: the person, with a pencil to change them, or
      // "+ Add manager" when nobody is set. An external has a sponsor instead, so no manager.
      render: (r) => {
        if (r.kind === 'external') return <span className="text-text-tertiary">—</span>;
        return (
          <div className="flex min-w-0 items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
            {r.managerName ? (
              <>
                <span className="inline-flex min-w-0 flex-1 items-center gap-2">
                  <Avatar name={r.managerName} size="xs" kind="person" />
                  <span className="truncate text-body-sm text-text-primary" title={r.managerName}>
                    {r.managerName}
                  </span>
                </span>
                <Tooltip title="Change Manager">
                  <button
                    type="button"
                    onClick={() => setPickFor(r)}
                    aria-label={`Change manager for ${r.name}`}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-icon hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                  >
                    <EditOutlined sx={{ fontSize: 16 }} />
                  </button>
                </Tooltip>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setPickFor(r)}
                aria-label={`Add a manager for ${r.name}`}
                className="rounded-sm text-body-sm text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
              >
                + Add Manager
              </button>
            )}
          </div>
        );
      },
    },
    { id: 'employeeType', header: 'Employee Type', sortable: true, width: 132, value: (r) => r.employeeType ?? '', render: (r) => cellText(r.employeeType) },
    { id: 'risk', header: 'Risk Score', sortable: true, width: 128, value: (r) => r.riskScore, render: (r) => <RiskScoreChip score={r.riskScore} /> },
    {
      id: 'accounts',
      header: 'App Accounts',
      sortable: true,
      width: 116,
      align: 'right',
      value: (r) => r.accountCount,
      render: (r) => <span className={r.accountCount ? 'tabular-nums text-text-primary' : 'tabular-nums text-text-tertiary'}>{r.accountCount}</span>,
    },
    { id: 'status', header: 'Status', sortable: true, width: 110, wrap: true, value: (r) => IDENTITY_STATUS[r.status].label, render: (r) => <StatusChip intent={IDENTITY_STATUS[r.status].intent} label={IDENTITY_STATUS[r.status].label} /> },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 96,
      render: (r) => (
        <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
          <Menu
            ariaLabel={`Actions for ${r.name}`}
            items={[{ label: 'Edit', icon: <EditOutlined sx={{ fontSize: 18 }} />, onClick: () => setEditing(r) }]}
          />
        </div>
      ),
    },
  ];

  const distinct = (values: (string | undefined)[]) => Array.from(new Set(values.filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b));
  const filterGroups: FilterGroup[] = [
    { id: 'department', label: 'Department', options: distinct(rows.map((r) => r.department)).map((d) => ({ id: d, label: d })) },
    { id: 'employeeType', label: 'Employee Type', options: distinct(rows.map((r) => r.employeeType)).map((t) => ({ id: t, label: t })) },
    { id: 'manager', label: 'Manager', options: [{ id: 'has', label: 'Has a Manager' }, { id: 'none', label: 'No Manager' }] },
    { id: 'risk', label: 'Risk', options: ['critical', 'high', 'medium', 'low'].map((k) => ({ id: k, label: RISK_LABEL[k] })) },
    { id: 'status', label: 'Status', options: distinct(rows.map((r) => r.status)).map((st) => ({ id: st, label: IDENTITY_STATUS[st as keyof typeof IDENTITY_STATUS].label })) },
  ];

  return (
    <>
      <DirectoryListPage<Row>
        title="Workforce"
        description="Employees and contingent workers from HR, with who they report to and what they hold."
        searchPlaceholder="Search by name e.g. Priya Sharma"
        columns={columns}
        rows={rows}
        filterGroups={filterGroups}
        filterMatches={(r, sel) =>
          (!sel.department?.length || sel.department.includes(r.department)) &&
          (!sel.employeeType?.length || sel.employeeType.includes(r.employeeType ?? '')) &&
          (!sel.manager?.length || sel.manager.includes(r.managerId ? 'has' : 'none')) &&
          (!sel.risk?.length || sel.risk.includes(r.riskLevel)) &&
          (!sel.status?.length || sel.status.includes(r.status))
        }
        actions={<EntitlementAddActions noun="User Identity" nounPlural="User Identities" onAdd={() => setAddOpen(true)} onImportCsv={() => setImportOpen(true)} />}
        // Every column declares a share, so the longer "Workforce" chip cannot push
        // Status off the end the way it did under auto layout.
        layout="fixed"
        matches={(r, q) => r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q) || r.department.toLowerCase().includes(q) || r.jobTitle.toLowerCase().includes(q) || (r.managerName ?? '').toLowerCase().includes(q)}
        onOpen={(id) => router.push(`/iga/directory/user-identities/${id}`)}
        emptyTitle="No User Identities Found"
        emptyMessage="No people match your search."
        downloadable
        selectable
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        selectionActions={
          <Button
            variant="tertiary"
            size="sm"
            startIcon={<SupervisorAccountOutlined sx={{ fontSize: 18 }} />}
            onClick={openAssign}
          >
            Assign Manager
          </Button>
        }
      />

      <AddUserIdentityDrawer
        open={addOpen}
        people={base}
        onClose={() => setAddOpen(false)}
        onCreated={(id, name) => {
          setAddOpen(false);
          setVersion((n) => n + 1);
          toast.success(`${name} is added.`);
          router.push(`/iga/directory/user-identities/${id}`);
        }}
      />
      <ImportIdentitiesCsvModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(message) => {
          setImportOpen(false);
          setVersion((n) => n + 1);
          toast.success(message);
        }}
      />

      <EditUserIdentityDrawer
        open={editing !== null}
        identity={editing}
        managerId={editing?.managerId}
        customAttributes={editing ? listCustomAttributes() : []}
        customValues={editing ? getCustomValues('identity', editing.id) : undefined}
        departments={departments}
        managerOptions={editManagerOptions}
        onClose={() => setEditing(null)}
        onSave={saveEdit}
      />

      <TableSelectDrawer
        open={pickFor !== null}
        onClose={() => setPickFor(null)}
        title={pickFor?.managerId ? `Change ${pickFor.name}'s manager` : `Assign a manager to ${pickFor?.name ?? ''}`}
        subtitle="The manager answers for this person's access and reviews it in User Manager certifications."
        icon={<SupervisorAccountOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Name"
        descriptionHeader="Email"
        entity="manager"
        avatarKind="person"
        selectionMode="single"
        confirmLabel={pickFor?.managerId ? 'Change Manager' : 'Assign Manager'}
        showRisk={false}
        selectedIds={pickFor?.managerId ? [pickFor.managerId] : NO_SELECTION}
        rows={pickCandidates}
        onApply={confirmPick}
      />

      <Dialog
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title={`Assign a Manager to ${selectedIds.length} ${selectedIds.length === 1 ? 'Person' : 'People'}`}
        confirmLabel="Assign Manager"
        onConfirm={confirmAssign}
      >
        <p className="mb-4">Everyone selected will report to the manager you choose. This replaces any current manager.</p>
        <Select
          label="Manager"
          ariaLabel="Manager"
          placeholder="Select manager"
          options={managerOptions}
          value={managerChoice}
          onChange={setManagerChoice}
          required
        />
      </Dialog>
    </>
  );
}
