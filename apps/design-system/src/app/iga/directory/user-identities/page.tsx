'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import SupervisorAccountOutlined from '@mui/icons-material/SupervisorAccountOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import {
  Avatar,
  Button,
  Dialog,
  DirectoryListPage,
  IdentityCell,
  Menu,
  Select,
  StatusChip,
  CellActions,
  useToast,
  type Column,
  type FilterGroup,
} from '@ds/components';
import { listAppAccounts, listWorkforceIdentities, type UserIdentityRow } from '@/data/directory';
import { IDENTITY_STATUS, IdentityKindChip } from '@/components/product/directory';
import { AssignManagerDrawer } from '@/components/product/directory/AssignManagerDrawer';
import { LastModified } from '@/components/product/LastModified';
import { identityProfile } from '@/data/identity-profile';
import { listCustomAttributes } from '@/data/custom-attributes';
import { getCustomValues, setCustomValues } from '@/data/custom-attribute-values';
import { EntitlementAddActions } from '@/components/product/directory/EntitlementAddActions';
import { personOptions } from '@/components/product/directory/personOptions';
import { ExportEntitlementsModal } from '@/components/product/directory/ExportEntitlementsModal';
import { AddUserIdentityDrawer } from '@/components/product/directory/AddUserIdentityDrawer';
import { IMPORT_TYPES, ImportIdentitiesCsvModal, type ImportType } from '@/components/product/directory/ImportIdentitiesCsvModal';
import { EditUserIdentityDrawer, type EditUserIdentityValues } from '@/components/product/directory/EditUserIdentityDrawer';
import { applyIdentityEdit, getIdentityEdits, saveIdentityEdit, type IdentityEdit, editableProfile } from '@/data/identity-edits';
import { assignManager, getManagerOverrides, resolveManagerId } from '@/data/manager-assignment';
import { TableSelectDrawer } from '@/components/product/automation/TableSelectDrawer';
import type { IdentityStatus } from '@/data/seed';
import AddOutlined from '@mui/icons-material/AddOutlined';
import { TextAction } from '@ds/components';

/** A workforce identity that is switched off reads "Disabled", as on its own page. */
const workforceStatus = (status: IdentityStatus) =>
  status === 'inactive' ? { label: 'Disabled', intent: 'neutral' as const } : IDENTITY_STATUS[status];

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

/** The Workforce row, with its manager, employee type and account count merged on. */
type Row = UserIdentityRow & { managerId?: string; managerName?: string; employeeType?: string; accountCount: number };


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
  const [exportOpen, setExportOpen] = React.useState(false);
  // Which CSV import is open, picked from the Add menu. The type stays set while the modal
  // closes, so its title does not change mid-animation.
  const [importOpen, setImportOpen] = React.useState(false);
  const [importType, setImportTypeState] = React.useState<ImportType>('identities');
  const setImportType = (t: ImportType) => {
    setImportTypeState(t);
    setImportOpen(true);
  };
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
    () => personOptions(base.filter((r) => r.kind === 'internal' && !selectedIds.includes(r.id))),
    [base, selectedIds],
  );

  // One person's manager, changed from the Manager cell — same picker as a sponsor.
  const [pickFor, setPickFor] = React.useState<Row | null>(null);
  const confirmPick = (managerId: string) => {
    if (!pickFor) return;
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
  // Unlink: the person keeps no manager until one is assigned again. Confirms first.
  const [unlinkFor, setUnlinkFor] = React.useState<Row | null>(null);
  const confirmUnlink = () => {
    if (!unlinkFor) return;
    assignManager([unlinkFor.id], ''); // '' = explicitly unassigned
    setOverrides(getManagerOverrides());
    toast.success(`${unlinkFor.managerName} is no longer ${unlinkFor.name}'s manager.`);
    setUnlinkFor(null);
  };

  const pickCandidates = React.useMemo(
    () => base.filter((r) => r.kind === 'internal').map((r) => ({ id: r.id, name: r.name, email: r.email, jobTitle: r.jobTitle, department: r.department })),
    [base],
  );

  // ---- Edit one identity ------------------------------------------------
  const [editing, setEditing] = React.useState<Row | null>(null);
  const editManagerOptions = React.useMemo(
    () => personOptions(base.filter((r) => r.kind === 'internal' && r.id !== editing?.id)),
    [base, editing],
  );
  const saveEdit = (v: EditUserIdentityValues) => {
    if (!editing) return;
    saveIdentityEdit(editing.id, {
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
    { id: 'type', header: 'Type', width: 150, wrap: true, value: () => 'Internal', render: () => <IdentityKindChip kind="internal" /> },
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
              // The pencil shows on row hover (ADR-0033).
              <CellActions
                actions={[
                  {
                    label: 'Change Manager',
                    ariaLabel: `Change manager for ${r.name}`,
                    icon: <EditOutlined sx={{ fontSize: 16 }} />,
                    onClick: () => setPickFor(r),
                  },
                  {
                    label: 'Unlink Manager',
                    ariaLabel: `Unlink ${r.managerName} as manager of ${r.name}`,
                    icon: <LinkOffOutlined sx={{ fontSize: 16 }} />,
                    tone: 'danger',
                    onClick: () => setUnlinkFor(r),
                  },
                ]}
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  <Avatar name={r.managerName} size="xs" kind="person" />
                  <span className="truncate text-body-sm text-text-primary" title={r.managerName}>
                    {r.managerName}
                  </span>
                </span>
              </CellActions>
            ) : (
              <TextAction onClick={() => setPickFor(r)} ariaLabel={`Assign a manager to ${r.name}`} icon={<AddOutlined />}>
                Assign Manager
              </TextAction>
            )}
          </div>
        );
      },
    },
    {
      id: 'updatedAt',
      header: 'Last Modified',
      sortable: true,
      width: 190,
      wrap: true,
      value: (r) => r.updatedAt ?? '',
      render: (r) => (r.updatedAt ? <LastModified at={r.updatedAt} /> : <span className="text-text-tertiary">—</span>),
    },
    { id: 'status', header: 'Status', sortable: true, width: 110, wrap: true, value: (r) => workforceStatus(r.status).label, render: (r) => <StatusChip intent={workforceStatus(r.status).intent} label={workforceStatus(r.status).label} /> },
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
    { id: 'status', label: 'Status', options: distinct(rows.map((r) => r.status)).map((st) => ({ id: st, label: workforceStatus(st as IdentityStatus).label })) },
  ];

  return (
    <>
      <DirectoryListPage<Row>
        title="Internal Identities"
        description="Employees and contingent workers from HR, with who they report to and what they hold."
        searchPlaceholder="Search by name e.g. Priya Sharma"
        columns={columns}
        rows={rows}
        filterGroups={filterGroups}
        filterMatches={(r, sel) =>
          (!sel.department?.length || sel.department.includes(r.department)) &&
          (!sel.employeeType?.length || sel.employeeType.includes(r.employeeType ?? '')) &&
          (!sel.manager?.length || sel.manager.includes(r.managerId ? 'has' : 'none')) &&
          (!sel.status?.length || sel.status.includes(r.status))
        }
        actions={
          <EntitlementAddActions
            noun="Internal Identity"
            nounPlural="Internal Identities"
            onAdd={() => setAddOpen(true)}
            imports={IMPORT_TYPES.map((t) => ({
              label: t.label,
              icon: <span className="inline-flex [&>svg]:!text-[18px]">{t.icon}</span>,
              onClick: () => setImportType(t.value),
            }))}
          />
        }
        // Every column declares a share, so the longer "Workforce" chip cannot push
        // Status off the end the way it did under auto layout.
        layout="fixed"
        matches={(r, q) => r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q) || r.department.toLowerCase().includes(q) || r.jobTitle.toLowerCase().includes(q) || (r.managerName ?? '').toLowerCase().includes(q)}
        onOpen={(id) => router.push(`/iga/directory/user-identities/${id}`)}
        emptyTitle="No User Identities Found"
        emptyMessage="No people match your search."
        downloadable
        onExport={() => setExportOpen(true)}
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
        type={importType}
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
        profile={editing ? editableProfile(editing, edits) : null}
        people={base}
        managerId={editing?.managerId}
        customAttributes={editing ? listCustomAttributes() : []}
        customValues={editing ? getCustomValues('identity', editing.id) : undefined}
        managerOptions={editManagerOptions}
        onClose={() => setEditing(null)}
        onSave={saveEdit}
      />

      <ExportEntitlementsModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        total={rows.length}
        noun="internal identity"
        nounPlural="internal identities"
      />
      <AssignManagerDrawer
        person={pickFor}
        candidates={pickCandidates}
        onClose={() => setPickFor(null)}
        onAssign={confirmPick}
        onRemove={() => {
          if (!pickFor) return;
          assignManager([pickFor.id], ''); // '' = explicitly unassigned
          setOverrides(getManagerOverrides());
          toast.success(`${pickFor.managerName} is no longer ${pickFor.name}'s manager.`);
          setPickFor(null);
        }}
      />
      <Dialog
        open={Boolean(unlinkFor)}
        onClose={() => setUnlinkFor(null)}
        title="Unlink Manager?"
        tone="danger"
        confirmLabel="Unlink Manager"
        cancelLabel="Cancel"
        onConfirm={confirmUnlink}
      >
        {unlinkFor
          ? `${unlinkFor.name} will have no manager. Requests and access reviews that route to a manager will have no one to go to until a new manager is assigned.`
          : null}
      </Dialog>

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
          searchable
          searchPlaceholder="Search by name or email"
          options={managerOptions}
          value={managerChoice}
          onChange={setManagerChoice}
          required
        />
      </Dialog>
    </>
  );
}
