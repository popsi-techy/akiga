'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import EditOutlined from '@mui/icons-material/EditOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Avatar, Button, Dialog, DirectoryListPage, Menu, StatusChip, useToast, type Column } from '@ds/components';
import { canDeletePolicy, type AppPolicy } from '@/data/policy-store';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDateTime } from '@/lib/datetime';
import { PolicyDetailsDrawer } from './PolicyDetailsDrawer';
import { POLICY_STATUS, type PolicyKind } from './policyKind';

/** The list of one kind of application policy: create, edit, delete and open. */
export function PolicyListScreen<T extends AppPolicy>({ kind }: { kind: PolicyKind<T> }) {
  const router = useRouter();
  const toast = useToast();
  // The sidebar may shorten the name; the breadcrumb gives the page's own.
  useSetBreadcrumbs([{ label: 'Policies', href: '/iga/policies' }, { label: kind.namePlural }]);
  const [rows, setRows] = React.useState<T[]>([]);
  const refresh = React.useCallback(() => setRows(kind.store.list()), [kind]);
  React.useEffect(() => refresh(), [refresh]);

  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<T | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<T | null>(null);

  const openDrawer = (policy: T | null) => {
    setEditing(policy);
    setDrawerOpen(true);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    kind.store.remove(deleteTarget.id);
    toast.success(`“${deleteTarget.name}” deleted.`);
    setDeleteTarget(null);
    refresh();
  };

  const columns: Column<T>[] = [
    {
      id: 'name',
      header: 'Policy Name',
      sortable: true,
      // A width on every column: a narrow window scrolls the table instead of crushing the name.
      width: 220,
      value: (p) => p.name,
      render: (p) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={p.name} size="s" kind="entity" />
          <span className="min-w-0 truncate text-body-sm-strong text-text-primary">{p.name}</span>
        </div>
      ),
    },
    {
      id: 'description',
      header: 'Description',
      width: 280,
      value: (p) => p.description,
      render: (p) => (
        <span className="block truncate text-text-secondary" title={p.description || undefined}>
          {p.description || '—'}
        </span>
      ),
    },
    {
      id: 'applications',
      header: 'Applications',
      sortable: true,
      align: 'right',
      width: 145,
      value: (p) => kind.coveredIds(p).length,
      render: (p) => <span className="tabular-nums text-text-primary">{kind.coveredIds(p).length}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      width: 120,
      value: (p) => p.status,
      render: (p) => <StatusChip intent={POLICY_STATUS[p.status].intent} label={POLICY_STATUS[p.status].label} />,
    },
    {
      id: 'updated',
      header: 'Last Updated',
      sortable: true,
      width: 180,
      value: (p) => p.updatedAt,
      render: (p) => <span className="text-text-secondary">{formatDateTime(p.updatedAt)}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 90,
      render: (p) => (
        <Menu
          items={[
            {
              label: 'View Details',
              icon: <InfoOutlined sx={{ fontSize: 18 }} />,
              onClick: () => router.push(`${kind.href}/${p.id}`),
            },
            {
              label: 'Edit Details',
              icon: <EditOutlined sx={{ fontSize: 18 }} />,
              onClick: () => openDrawer(p),
              divider: !p.isDefault,
            },
            // A default policy is the fallback, so it offers no Delete at all.
            ...(p.isDefault
              ? []
              : [
                  {
                    label: 'Delete',
                    icon: <DeleteOutline sx={{ fontSize: 18 }} />,
                    danger: true,
                    disabled: !canDeletePolicy(p),
                    onClick: () => setDeleteTarget(p),
                  },
                ]),
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <DirectoryListPage<T>
        title={kind.namePlural}
        description={kind.lead}
        searchPlaceholder={`Search by name e.g. ${kind.example.name}`}
        layout="fixed"
        columns={columns}
        rows={rows}
        matches={(p, q) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)}
        filterGroups={[
          {
            id: 'status',
            label: 'Status',
            options: (['active', 'inactive', 'draft'] as const).map((v) => ({ id: v, label: POLICY_STATUS[v].label })),
          },
        ]}
        filterMatches={(p, sel) => !sel.status?.length || sel.status.includes(p.status)}
        onOpen={(id) => router.push(`${kind.href}/${id}`)}
        emptyTitle={`No ${kind.namePlural}`}
        emptyMessage="No policy matches this search or filter."
        actions={
          <Button startIcon={<AddIcon />} onClick={() => openDrawer(null)}>
            Create Policy
          </Button>
        }
      />

      <PolicyDetailsDrawer
        kind={kind}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        policy={editing}
        onSaved={(saved) => {
          setDrawerOpen(false);
          // A new policy does nothing until its settings and applications are set, so it opens.
          if (editing) refresh();
          else router.push(`${kind.href}/${saved.id}`);
        }}
      />

      <Dialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        tone="danger"
        title={`Delete ${deleteTarget?.name}?`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
      >
        {deleteTarget?.status === 'active' ? 'It is active, so it is deactivated first and then deleted. ' : ''}
        Its applications {kind.fallback.plural}. This cannot be undone.
      </Dialog>
    </>
  );
}
