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
  InfoBanner,
  Menu,
  Select,
  StatusChip,
  CellActions,
  useToast,
  TableColumnsMenu,
  type Column,
  type FilterGroup,
  type TableColumnOption,
} from '@ds/components';
import type { CustomAttribute } from '@/data/custom-attributes';
import { listOpenImportJobs, type ImportJob } from '@/data/import-jobs';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import { listAppAccounts, listWorkforceIdentities, type UserIdentityRow } from '@/data/directory';
import { IDENTITY_STATUS } from '@/components/product/directory';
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

/** One line for the open imports: the one that needs the reader first. */
function importBannerTitle(jobs: ImportJob[]) {
  const review = jobs.filter((j) => j.status === 'review').length;
  if (review) return `${review} import${review === 1 ? ' is' : 's are'} ready for your review`;
  const importing = jobs.filter((j) => j.status === 'importing').length;
  if (importing) return `${importing} import${importing === 1 ? ' is' : 's are'} being applied`;
  return `${jobs.length} import${jobs.length === 1 ? ' is' : 's are'} being checked`;
}

// v2: Job Title and Department joined the defaults, so earlier saved choices start fresh.
const COLUMN_STORAGE_KEY = 'iga.internalIdentities.columns.v2';
const DEFAULT_EXTRA_COLUMNS = ['jobTitle', 'department', 'employeeType', 'manager', 'updatedAt', 'status'] as const;

function formatCustomValue(attr: CustomAttribute, raw: string | undefined) {
  if (raw == null || raw === '') return undefined;
  if (attr.fieldType === 'toggle') return raw === 'true' ? 'Yes' : 'No';
  return raw;
}

function loadExtraColumnIds(valid: Set<string>): string[] {
  if (typeof window === 'undefined') return [...DEFAULT_EXTRA_COLUMNS];
  try {
    const raw = localStorage.getItem(COLUMN_STORAGE_KEY);
    if (!raw) return [...DEFAULT_EXTRA_COLUMNS];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [...DEFAULT_EXTRA_COLUMNS];
    // The old Type column became Employee Type; carry a saved choice across.
    const kept = parsed
      .map((id) => (id === 'type' ? 'employeeType' : id))
      .filter((id, i, all): id is string => typeof id === 'string' && valid.has(id) && all.indexOf(id) === i);
    return kept.length ? kept : [...DEFAULT_EXTRA_COLUMNS];
  } catch {
    return [...DEFAULT_EXTRA_COLUMNS];
  }
}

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

  // Imports still being checked, waiting for review, or being applied — read after mount.
  const [openImports, setOpenImports] = React.useState<ImportJob[]>([]);
  const openCount = React.useRef(0);
  React.useEffect(() => {
    if (!mounted) return;
    const tick = () => {
      const next = listOpenImportJobs();
      // An import just finished: its records are in the stores now, so re-read the list.
      if (next.length < openCount.current) setVersion((n) => n + 1);
      openCount.current = next.length;
      setOpenImports(next);
    };
    tick();
    const timer = setInterval(tick, 2000);
    return () => clearInterval(timer);
  }, [mounted]);
  const customAttributes = React.useMemo(() => (mounted ? listCustomAttributes() : []), [mounted, version]);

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

  const columnCatalog = React.useMemo(() => {
    const map = new Map<string, Column<Row>>();
    map.set('name', {
      id: 'name',
      header: 'Name',
      sortable: true,
      width: 240,
      wrap: true,
      value: (r) => r.name,
      render: (r) => <IdentityCell name={r.name} email={r.email} />,
    });
    map.set('jobTitle', {
      id: 'jobTitle',
      header: 'Job Title',
      sortable: true,
      width: 200,
      value: (r) => r.jobTitle,
      render: (r) => cellText(r.jobTitle),
    });
    map.set('department', {
      id: 'department',
      header: 'Department',
      sortable: true,
      width: 180,
      value: (r) => r.department,
      render: (r) => cellText(r.department),
    });
    map.set('employeeType', {
      id: 'employeeType',
      header: 'Employee Type',
      sortable: true,
      width: 160,
      value: (r) => r.employeeType ?? '',
      // Every row here is internal, so a "Type: Internal" column said nothing; the employment
      // type is what tells these identities apart, shown as a type chip.
      render: (r) => (r.employeeType ? <StatusChip intent="neutral" dot={false} label={r.employeeType} /> : cellText(undefined)),
    });
    map.set('employeeId', {
      id: 'employeeId',
      header: 'Employee ID',
      sortable: true,
      width: 140,
      value: (r) => editableProfile(r, edits).employeeId,
      render: (r) => cellText(editableProfile(r, edits).employeeId),
    });
    map.set('username', {
      id: 'username',
      header: 'Username',
      sortable: true,
      width: 160,
      value: (r) => editableProfile(r, edits).username,
      render: (r) => cellText(editableProfile(r, edits).username),
    });
    map.set('location', {
      id: 'location',
      header: 'Location',
      sortable: true,
      width: 160,
      value: (r) => editableProfile(r, edits).location ?? '',
      render: (r) => cellText(editableProfile(r, edits).location),
    });
    map.set('company', {
      id: 'company',
      header: 'Company',
      sortable: true,
      width: 160,
      value: (r) => editableProfile(r, edits).company ?? '',
      render: (r) => cellText(editableProfile(r, edits).company),
    });
    map.set('accountCount', {
      id: 'accountCount',
      header: 'Accounts',
      sortable: true,
      width: 110,
      align: 'right',
      value: (r) => r.accountCount,
      render: (r) => <span className="tabular-nums text-body-sm text-text-primary">{r.accountCount}</span>,
    });
    map.set('manager', {
      id: 'manager',
      header: 'Manager',
      sortable: true,
      width: 200,
      value: (r) => r.managerName ?? '',
      render: (r) => {
        if (r.kind === 'external') return <span className="text-text-tertiary">—</span>;
        return (
          <div className="flex min-w-0 items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
            {r.managerName ? (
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
    });
    map.set('updatedAt', {
      id: 'updatedAt',
      header: 'Last Modified',
      sortable: true,
      width: 190,
      wrap: true,
      value: (r) => r.updatedAt ?? '',
      render: (r) => (r.updatedAt ? <LastModified at={r.updatedAt} /> : <span className="text-text-tertiary">—</span>),
    });
    map.set('status', {
      id: 'status',
      header: 'Status',
      sortable: true,
      width: 110,
      wrap: true,
      value: (r) => workforceStatus(r.status).label,
      render: (r) => <StatusChip intent={workforceStatus(r.status).intent} label={workforceStatus(r.status).label} />,
    });
    map.set('actions', {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 64,
      render: (r) => (
        <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
          <Menu
            ariaLabel={`Actions for ${r.name}`}
            items={[{ label: 'Edit', icon: <EditOutlined sx={{ fontSize: 18 }} />, onClick: () => setEditing(r) }]}
          />
        </div>
      ),
    });
    for (const attr of customAttributes) {
      const id = `custom:${attr.id}`;
      map.set(id, {
        id,
        header: attr.displayName,
        width: 160,
        value: (r) => {
          const raw = getCustomValues('identity', r.id)[attr.attributeName];
          return formatCustomValue(attr, raw) ?? '';
        },
        render: (r) => {
          const raw = getCustomValues('identity', r.id)[attr.attributeName];
          return cellText(formatCustomValue(attr, raw));
        },
      });
    }
    return map;
  }, [customAttributes, edits]);

  const columnOptions = React.useMemo((): TableColumnOption[] => {
    const identity: TableColumnOption[] = [
      { id: 'name', label: 'Name', locked: true },
      { id: 'jobTitle', label: 'Job Title', group: 'Standard Attributes' },
      { id: 'department', label: 'Department', group: 'Standard Attributes' },
      { id: 'employeeType', label: 'Employee Type', group: 'Standard Attributes' },
      { id: 'employeeId', label: 'Employee ID', group: 'Standard Attributes' },
      { id: 'username', label: 'Username', group: 'Standard Attributes' },
      { id: 'location', label: 'Location', group: 'Standard Attributes' },
      { id: 'company', label: 'Company', group: 'Standard Attributes' },
      { id: 'accountCount', label: 'Accounts', group: 'Standard Attributes' },
      { id: 'manager', label: 'Manager', group: 'Standard Attributes' },
      { id: 'updatedAt', label: 'Last Modified', group: 'Standard Attributes' },
      { id: 'status', label: 'Status', group: 'Standard Attributes' },
      { id: 'actions', label: 'Actions', locked: true },
    ];
    const custom = customAttributes.map((attr) => ({
      id: `custom:${attr.id}`,
      label: attr.displayName,
      group: 'Custom Attributes',
    }));
    return [...identity, ...custom];
  }, [customAttributes]);

  const catalogIds = React.useMemo(() => new Set(columnCatalog.keys()), [columnCatalog]);
  const [extraColumnIds, setExtraColumnIds] = React.useState<string[]>([...DEFAULT_EXTRA_COLUMNS]);
  React.useEffect(() => {
    if (mounted) setExtraColumnIds(loadExtraColumnIds(catalogIds));
  }, [mounted, catalogIds]);

  const saveColumns = React.useCallback(
    (ids: string[]) => {
      const valid = ids.filter((id) => catalogIds.has(id));
      setExtraColumnIds(valid);
      if (typeof window !== 'undefined') localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(valid));
    },
    [catalogIds],
  );

  const columns = React.useMemo((): Column<Row>[] => {
    const middle = extraColumnIds.filter((id) => catalogIds.has(id));
    const ordered = ['name', ...middle, 'actions'];
    return ordered
      .map((id) => columnCatalog.get(id))
      .filter((c): c is Column<Row> => Boolean(c))
      .map((c) =>
        c.id === 'actions'
          ? {
              ...c,
              headerAction: (
                <TableColumnsMenu
                  options={columnOptions}
                  visibleIds={middle}
                  onChange={saveColumns}
                  defaultIds={[...DEFAULT_EXTRA_COLUMNS]}
                />
              ),
            }
          : c,
      );
  }, [columnCatalog, catalogIds, extraColumnIds, columnOptions, saveColumns]);

  const distinct = (values: (string | undefined)[]) => Array.from(new Set(values.filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b));
  const filterGroups: FilterGroup[] = [
    { id: 'employeeType', label: 'Employee Type', options: distinct(rows.map((r) => r.employeeType)).map((t) => ({ id: t, label: t })) },
    { id: 'manager', label: 'Manager', options: [{ id: 'has', label: 'Has a Manager' }, { id: 'none', label: 'No Manager' }] },
    { id: 'status', label: 'Status', options: distinct(rows.map((r) => r.status)).map((st) => ({ id: st, label: workforceStatus(st as IdentityStatus).label })) },
  ];

  return (
    <>
      <DirectoryListPage<Row>
        // Name stays first and Actions last; everything between can be dragged into place.
        onReorderColumns={(ids) => saveColumns(ids.filter((id) => id !== 'name' && id !== 'actions'))}
        title="Internal Identities"
        description="Employees and contingent workers from HR, with who they report to and what they hold."
        searchPlaceholder="Search by name e.g. Priya Sharma"
        columns={columns}
        rows={rows}
        filterGroups={filterGroups}
        filterMatches={(r, sel) =>
          (!sel.employeeType?.length || sel.employeeType.includes(r.employeeType ?? '')) &&
          (!sel.manager?.length || sel.manager.includes(r.managerId ? 'has' : 'none')) &&
          (!sel.status?.length || sel.status.includes(r.status))
        }
        actions={
          <EntitlementAddActions
            noun="Internal Identity"
            nounPlural="Internal Identities"
            onAdd={() => setAddOpen(true)}
            imports={[
              ...IMPORT_TYPES.map((t, i) => ({
                label: t.label,
                icon: <span className="inline-flex [&>svg]:!text-[18px]">{t.icon}</span>,
                onClick: () => setImportType(t.value),
                divider: i === IMPORT_TYPES.length - 1,
              })),
              {
                label: 'View All Imports',
                icon: <HistoryOutlined sx={{ fontSize: 18 }} />,
                onClick: () => router.push('/iga/directory/imports'),
              },
            ]}
          />
        }
        summary={
          openImports.length > 0 ? (
            <InfoBanner
              tone={openImports.some((j) => j.status === 'review') ? 'warning' : 'info'}
              title={importBannerTitle(openImports)}
              description="Imported records appear here once an import is approved and finishes."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    router.push(openImports.length === 1 ? `/iga/directory/imports/${openImports[0].id}` : '/iga/directory/imports')
                  }
                >
                  {openImports.length === 1 ? 'Open Import' : 'View Imports'}
                </Button>
              }
            />
          ) : undefined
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
        onQueued={(job) => {
          setImportOpen(false);
          toast.success(`Checking ${job.rowCount} row${job.rowCount === 1 ? '' : 's'} from ${job.fileName}. Nothing is imported until you approve it.`);
          router.push(`/iga/directory/imports/${job.id}`);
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
