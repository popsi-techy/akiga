'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import { Avatar, AvatarGroup, Button, Dialog, DirectoryListPage, RowActions, StatusChip, type Column, useToast } from '@ds/components';
import { deleteIdentityType, listIdentityTypes, type IdentityType } from '@/data/external-onboarding';
import { getSystemSettingsSection } from '@/data/system-settings-catalog';
import { IdentityTypeDrawer } from './IdentityTypeDrawer';
import { SettingsDenied, SettingsLoading, useAdminSettings, useSettingsCrumbs } from './SettingsChrome';

const SECTION = getSystemSettingsSection('identity-types')!;

/** Who can onboard the type: their faces (the group adds +n past three), a nudge when nobody can yet, or why it does not apply. */
function RequestersCell({ t }: { t: IdentityType }) {
  if (t.identityClass === 'internal') return <span className="text-text-secondary">Not Applicable</span>;
  if (!t.onboarding) return <span className="text-text-secondary">Onboarding Off</span>;
  if (!t.requesters.length) return <StatusChip intent="caution" label="No Requesters" />;
  return <AvatarGroup names={t.requesters.map((r) => r.name)} kind="person" max={3} />;
}

export function IdentityTypesListPage() {
  useSettingsCrumbs(SECTION.title);
  const allowed = useAdminSettings();
  const toast = useToast();
  const [rows, setRows] = React.useState<IdentityType[] | null>(null);
  const [editor, setEditor] = React.useState<string | 'new' | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<IdentityType | null>(null);

  const refresh = React.useCallback(() => setRows(listIdentityTypes()), []);
  React.useEffect(() => {
    refresh();
  }, [refresh]);

  if (!allowed) return <SettingsDenied />;
  if (!rows) return <SettingsLoading />;

  const columns: Column<IdentityType>[] = [
    {
      id: 'name',
      header: 'Identity Type',
      sortable: true,
      value: (r) => r.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar name={r.name} size="s" kind="entity" />
          <span className="truncate text-body-sm-strong text-text-primary">{r.name}</span>
        </span>
      ),
    },
    {
      id: 'class',
      header: 'Class',
      sortable: true,
      value: (r) => r.identityClass,
      render: (r) => (
        <StatusChip intent={r.identityClass === 'external' ? 'warning' : 'info'} dot={false} label={r.identityClass === 'external' ? 'External' : 'Internal'} />
      ),
    },
    {
      id: 'default',
      header: 'Default Length',
      sortable: true,
      value: (r) => (r.permanent ? Number.MAX_SAFE_INTEGER : r.defaultDays),
      render: (r) => <span className="text-text-primary">{r.permanent ? 'No End Date' : `${r.defaultDays} Days`}</span>,
    },
    {
      id: 'max',
      header: 'Maximum Length',
      sortable: true,
      value: (r) => (r.permanent ? Number.MAX_SAFE_INTEGER : r.maxDays),
      render: (r) => <span className="text-text-primary">{r.permanent ? 'No End Date' : `${r.maxDays} Days`}</span>,
    },
    { id: 'requesters', header: 'Requesters', render: (r) => <RequestersCell t={r} /> },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 88,
      wrap: true,
      render: (r) => (
        <RowActions
          onInfo={() => setEditor(r.id)}
          infoLabel={`Edit ${r.name}`}
          infoTooltip="Edit"
          onRemove={() => setDeleteTarget(r)}
          removeLabel={`Delete ${r.name}`}
          removeTooltip="Delete"
        />
      ),
    },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <DirectoryListPage<IdentityType>
          title="Identity Types"
          description={SECTION.pageDescription}
          hideTitle
          hideFilter
          searchPlaceholder="Search by name e.g. Contractor"
          columns={columns}
          rows={rows}
          layout="fixed"
          matches={(r, q) => r.name.toLowerCase().includes(q)}
          onOpen={(id) => setEditor(id)}
          emptyTitle="No Identity Types"
          emptyMessage="Add a type to classify people and set how long their access can last."
          actions={
            <Button startIcon={<AddOutlined />} onClick={() => setEditor('new')}>
              Add Identity Type
            </Button>
          }
        />
      </div>

      <Dialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        tone="danger"
        title={`Delete ${deleteTarget?.name ?? ''}?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (!deleteTarget) return;
          const name = deleteTarget.name;
          deleteIdentityType(deleteTarget.id);
          setDeleteTarget(null);
          refresh();
          toast.success(`“${name}” identity type deleted.`);
        }}
      >
        People of this type keep their access. Nobody can be onboarded as this type until you add it again.
      </Dialog>

      <IdentityTypeDrawer
        key={editor ?? 'closed'}
        open={editor !== null}
        typeId={editor === 'new' || editor === null ? null : editor}
        onClose={() => setEditor(null)}
        onSaved={refresh}
      />
    </div>
  );
}
