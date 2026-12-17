'use client';

import * as React from 'react';
import AddIcon from '@mui/icons-material/Add';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import EditOutlined from '@mui/icons-material/EditOutlined';
import PauseCircleOutlined from '@mui/icons-material/PauseCircleOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { Button, DataTable, Dialog, Input, Menu, StatusChip, useToast, type Column } from '@ds/components';
import {
  deleteInactivityPolicy,
  saveInactivityPolicy,
  setInactivityPolicyActive,
  type InactivityPolicy,
  type LicensedApplication,
  type PolicyInput,
} from '@/data/license-governance';
import { formatDateTime } from '@/lib/datetime';
import { InactivityPolicyDrawer } from './InactivityPolicyDrawer';
import { NameButton, plural } from './licenseParts';

/** The rules that decide when one of this application's licenses counts as unused. */
export function InactivityPoliciesTab({ app, onChanged }: { app: LicensedApplication; onChanged: () => void }) {
  const toast = useToast();
  const [query, setQuery] = React.useState('');
  // Null creates one; undefined keeps the drawer closed.
  const [editing, setEditing] = React.useState<InactivityPolicy | null | undefined>();
  const [deleting, setDeleting] = React.useState<InactivityPolicy | null>(null);

  const q = query.trim().toLowerCase();
  const rows = app.policies.filter((p) => !q || p.name.toLowerCase().includes(q));
  const appliesTo = (p: InactivityPolicy) =>
    p.licenseIds.length === 0
      ? 'All Licenses'
      : app.licenses
          .filter((l) => p.licenseIds.includes(l.id))
          .map((l) => l.name)
          .join(', ');

  const save = (input: PolicyInput) => {
    saveInactivityPolicy(app.id, input, editing?.id);
    toast.success(editing ? `“${input.name.trim()}” saved.` : `“${input.name.trim()}” created. It applies from the next detection.`);
    setEditing(undefined);
    onChanged();
  };
  const toggle = (p: InactivityPolicy) => {
    setInactivityPolicyActive(app.id, p.id, !p.active);
    toast.success(`“${p.name}” ${p.active ? 'deactivated' : 'activated'}.`);
    onChanged();
  };
  const remove = () => {
    if (!deleting) return;
    deleteInactivityPolicy(app.id, deleting.id);
    toast.success(`“${deleting.name}” deleted.`);
    setDeleting(null);
    onChanged();
  };

  const columns: Column<InactivityPolicy>[] = [
    {
      id: 'name',
      header: 'Policy Name',
      sortable: true,
      value: (p) => p.name,
      render: (p) => <NameButton name={p.name} description={p.description} onClick={() => setEditing(p)} />,
    },
    { id: 'days', header: 'Inactive For', sortable: true, width: 130, value: (p) => p.inactiveDays, render: (p) => plural(p.inactiveDays, 'day') },
    {
      id: 'applies',
      header: 'Applies To',
      width: 240,
      value: appliesTo,
      render: (p) => (
        <span className="block truncate text-text-secondary" title={appliesTo(p)}>
          {appliesTo(p)}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      width: 120,
      value: (p) => (p.active ? 'Active' : 'Inactive'),
      render: (p) => <StatusChip intent={p.active ? 'success' : 'neutral'} label={p.active ? 'Active' : 'Inactive'} />,
    },
    {
      id: 'updated',
      header: 'Last Updated',
      sortable: true,
      width: 190,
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
          ariaLabel={`Actions for ${p.name}`}
          items={[
            { label: 'Edit', icon: <EditOutlined sx={{ fontSize: 18 }} />, onClick: () => setEditing(p) },
            {
              label: p.active ? 'Deactivate' : 'Activate',
              icon: p.active ? <PauseCircleOutlined sx={{ fontSize: 18 }} /> : <CheckCircleOutlined sx={{ fontSize: 18 }} />,
              onClick: () => toggle(p),
              divider: true,
            },
            { label: 'Delete', icon: <DeleteOutline sx={{ fontSize: 18 }} />, danger: true, onClick: () => setDeleting(p) },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
        <div className="min-w-[200px] max-w-sm flex-1">
          <Input
            aria-label="Search policies"
            placeholder="Search by name e.g. Standard Inactivity"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        <div className="ml-auto">
          <Button startIcon={<AddIcon />} onClick={() => setEditing(null)}>
            Create Policy
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        <DataTable<InactivityPolicy>
          columns={columns}
          rows={rows}
          fillHeight
          emptyTitle={q ? 'No Matching Policies' : 'No Policies'}
          emptyMessage={
            q ? 'Nothing matches this search. Clear it to see every policy.' : 'Create a policy to find licenses that nobody uses.'
          }
        />
      </div>

      {editing !== undefined ? (
        <InactivityPolicyDrawer app={app} policy={editing} onClose={() => setEditing(undefined)} onSave={save} />
      ) : null}

      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        tone="danger"
        title={`Delete ${deleting?.name}?`}
        confirmLabel="Delete"
        onConfirm={remove}
      >
        Licenses it already flagged stay pending until the next detection. This cannot be undone.
      </Dialog>
    </div>
  );
}
