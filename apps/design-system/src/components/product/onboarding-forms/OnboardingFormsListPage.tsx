'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import AddOutlined from '@mui/icons-material/AddOutlined';
import { Avatar, Button, Dialog, DirectoryListPage, RowActions, type Column, useToast } from '@ds/components';
import { listIdentityTypes, type IdentityType } from '@/data/external-onboarding';
import {
  activeVersion,
  deleteOnboardingForm,
  draftVersion,
  listOnboardingForms,
  type OnboardingForm,
} from '@/data/onboarding-forms';
import { getSystemSettingsSection } from '@/data/system-settings-catalog';
import { SettingsDenied, SettingsLoading, useAdminSettings, useSettingsCrumbs } from '@/components/product/settings/SettingsChrome';
import { FormDetailsDrawer } from './FormDetailsDrawer';
import { formatFormDate, formHref, VersionChip } from './labels';

const SECTION = getSystemSettingsSection('onboarding-forms')!;

interface Row extends OnboardingForm {
  usedBy: IdentityType[];
}

/** The form library: every onboarding form, which version requesters get, and which identity types use it. */
export function OnboardingFormsListPage() {
  useSettingsCrumbs(SECTION.title);
  const allowed = useAdminSettings();
  const router = useRouter();
  const toast = useToast();
  const [rows, setRows] = React.useState<Row[] | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<Row | null>(null);

  const refresh = React.useCallback(() => {
    const types = listIdentityTypes();
    setRows(listOnboardingForms().map((f) => ({ ...f, usedBy: types.filter((t) => t.formId === f.id) })));
  }, []);
  React.useEffect(() => {
    refresh();
  }, [refresh]);

  if (!allowed) return <SettingsDenied />;
  if (!rows) return <SettingsLoading />;

  const columns: Column<Row>[] = [
    {
      id: 'name',
      header: 'Form',
      sortable: true,
      value: (r) => r.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar name={r.name} size="s" kind="entity" />
          <span title={r.description || undefined} className="truncate text-body-sm-strong text-text-primary">{r.name}</span>
        </span>
      ),
    },
    {
      id: 'version',
      header: 'Versions',
      width: 190,
      wrap: true,
      render: (r) => {
        const live = activeVersion(r);
        const draft = draftVersion(r);
        return (
          <span className="flex flex-wrap items-center gap-1.5">
            {live ? <VersionChip version={live} /> : null}
            {draft ? <VersionChip version={draft} /> : null}
          </span>
        );
      },
    },
    {
      id: 'fields',
      header: 'Fields',
      width: 100,
      sortable: true,
      value: (r) => (activeVersion(r) ?? draftVersion(r))?.fields.length ?? 0,
      render: (r) => <span className="text-text-primary">{(activeVersion(r) ?? draftVersion(r))?.fields.length ?? 0}</span>,
    },
    {
      id: 'usedBy',
      header: 'Used By',
      width: 170,
      sortable: true,
      value: (r) => r.usedBy.length,
      render: (r) =>
        r.usedBy.length ? (
          <span className="truncate text-text-primary">{r.usedBy.map((t) => t.name).join(', ')}</span>
        ) : (
          <span className="text-text-secondary">Not Used</span>
        ),
    },
    {
      id: 'updated',
      header: 'Last Updated',
      width: 130,
      sortable: true,
      value: (r) => r.updatedAt,
      render: (r) => <span className="text-text-primary">{formatFormDate(r.updatedAt)}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 88,
      wrap: true,
      render: (r) => (
        <RowActions
          onInfo={() => router.push(formHref(r.id))}
          infoLabel={`Edit ${r.name}`}
          infoTooltip="Edit"
          onRemove={() => setDeleteTarget(r)}
          removeLabel={`Delete ${r.name}`}
          removeTooltip="Delete"
        />
      ),
    },
  ];

  const inUse = (deleteTarget?.usedBy.length ?? 0) > 0;

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <DirectoryListPage<Row>
          title={SECTION.title}
          description={SECTION.pageDescription}
          hideTitle
          hideFilter
          searchPlaceholder="Search by name e.g. Contractor Onboarding"
          columns={columns}
          rows={rows}
          layout="fixed"
          matches={(r, q) => r.name.toLowerCase().includes(q)}
          onOpen={(id) => router.push(formHref(id))}
          emptyTitle="No Onboarding Forms"
          emptyMessage="Create a form to choose what a request to onboard an external person asks."
          actions={
            <Button startIcon={<AddOutlined />} onClick={() => setCreating(true)}>
              Create Form
            </Button>
          }
        />
      </div>

      <Dialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        tone={inUse ? 'default' : 'danger'}
        title={inUse ? `${deleteTarget?.name ?? ''} Is in Use` : `Delete ${deleteTarget?.name ?? ''}?`}
        confirmLabel={inUse ? 'Got It' : 'Delete'}
        hideCancel={inUse}
        onConfirm={() => {
          if (!deleteTarget) return;
          if (inUse) {
            setDeleteTarget(null);
            return;
          }
          const name = deleteTarget.name;
          deleteOnboardingForm(deleteTarget.id);
          setDeleteTarget(null);
          refresh();
          toast.success(`“${name}” form deleted.`);
        }}
      >
        {inUse
          ? `${deleteTarget?.usedBy.map((t) => t.name).join(', ')} ${deleteTarget?.usedBy.length === 1 ? 'uses' : 'use'} this form. Choose another form for ${deleteTarget?.usedBy.length === 1 ? 'it' : 'them'} first.`
          : 'Submitted requests keep the answers given on this form. Its versions are deleted.'}
      </Dialog>

      <FormDetailsDrawer
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(id) => router.push(formHref(id))}
      />
    </div>
  );
}
