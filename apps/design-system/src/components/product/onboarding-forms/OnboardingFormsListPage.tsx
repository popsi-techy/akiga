'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import AddOutlined from '@mui/icons-material/AddOutlined';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import { Avatar, Button, Dialog, DirectoryListPage, RowActions, type Column, useToast } from '@ds/components';
import { listIdentityTypes, type IdentityType } from '@/data/external-onboarding';
import {
  activeVersion,
  createOnboardingForm,
  deleteOnboardingForm,
  formNameTaken,
  draftVersion,
  listOnboardingForms,
  type OnboardingForm,
} from '@/data/onboarding-forms';
import { getSystemSettingsSection } from '@/data/system-settings-catalog';
import { formatDateTime } from '@/lib/datetime';
import { SettingsDenied, SettingsLoading, useAdminSettings, useSettingsCrumbs } from '@/components/product/settings/SettingsChrome';
import { FORMS_HREF, formEditHref, formHref, VersionChip } from './labels';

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
      header: 'Status',
      width: 160,
      wrap: true,
      render: (r) => {
        const live = activeVersion(r);
        const draft = draftVersion(r);
        return (
          <span className="flex flex-wrap items-center gap-1.5">
            {live ? <VersionChip version={live} statusOnly /> : null}
            {draft ? <VersionChip version={draft} statusOnly /> : null}
          </span>
        );
      },
    },
    {
      id: 'updated',
      header: 'Last Updated',
      width: 180,
      sortable: true,
      value: (r) => r.updatedAt,
      render: (r) => <span className="text-text-primary">{formatDateTime(r.updatedAt)}</span>,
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
          menuItems={[{ label: 'Edit as New', icon: <EditNoteOutlined sx={{ fontSize: 18 }} />, onClick: () => editAsNew(r) }]}
        />
      ),
    },
  ];

  // A new form from this one's latest fields, opened straight in the builder.
  const editAsNew = (r: Row) => {
    let name = `${r.name} Copy`;
    for (let n = 2; formNameTaken(name); n++) name = `${r.name} Copy ${n}`;
    const latest = draftVersion(r) ?? activeVersion(r);
    const copy = createOnboardingForm({ name, description: r.description, fields: structuredClone(latest?.fields ?? []) });
    toast.success(`${name} created as a draft.`);
    router.push(formEditHref(copy.id));
  };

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
          emptyTitle="No External Onboarding Forms"
          emptyMessage="Create a form to choose what a request to onboard an external person asks."
          actions={
            <Button startIcon={<AddOutlined />} onClick={() => router.push(`${FORMS_HREF}/templates`)}>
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

    </div>
  );
}
