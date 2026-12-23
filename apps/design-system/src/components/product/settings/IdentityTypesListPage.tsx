'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import AddOutlined from '@mui/icons-material/AddOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import PauseCircleOutlined from '@mui/icons-material/PauseCircleOutlined';
import { Avatar, Button, Dialog, DirectoryListPage, OverflowChips, RowActions, SegmentedControl, StatusChip, TextAction, type Column, useToast } from '@ds/components';
import { LastModified } from '@/components/product/LastModified';
import { chooseFormHref, typeHref, typesHref } from '@/components/product/onboarding-forms/labels';
import { deleteIdentityType, listIdentityTypes, needsForm, onboardingFormOf, typeForm, type IdentityType } from '@/data/external-onboarding';
import { applicationsClassifyingAs } from '@/data/identity-classification';
import { draftVersion } from '@/data/onboarding-forms';
import { getSystemSettingsSection } from '@/data/system-settings-catalog';
import { IdentityTypeDrawer } from './IdentityTypeDrawer';
import { activateBlock, IdentityTypeStatusChip, IdentityTypeStatusDialog } from './IdentityTypeStatus';
import { SettingsDenied, SettingsLoading, useAdminSettings, useSettingsCrumbs } from './SettingsChrome';

const SECTION = getSystemSettingsSection('identity-types')!;

/** Who can onboard the type, or the way to add someone, as an application's Owner column. */
function RequestersCell({ t, onAdd }: { t: IdentityType; onAdd: () => void }) {
  if (!t.onboarding) return <StatusChip intent="neutral" label="Onboarding Disabled" />;
  if (!t.requesters.length) {
    return (
      <TextAction icon={<AddOutlined />} ariaLabel={`Add requesters for ${t.name}`} onClick={onAdd}>
        Add Requesters
      </TextAction>
    );
  }
  return <RequesterNames t={t} />;
}

/** The first requester by avatar and name, the rest behind +n. Also the type's own page. */
export function RequesterNames({ t }: { t: IdentityType }) {
  return (
    <OverflowChips
      items={t.requesters}
      overflowAs="pill"
      max={1}
      renderItem={(r) => (
        <span className="inline-flex min-w-0 items-center gap-2">
          <Avatar name={r.name} size="xs" kind="person" />
          <span className="truncate text-body-sm text-text-primary" title={r.name}>
            {r.name}
          </span>
        </span>
      )}
    />
  );
}

/** The version requests use, the draft before one is active, or a dash when no form is chosen. */
function FormCell({ t }: { t: IdentityType }) {
  const live = typeForm(t);
  if (live) return <span className="text-text-primary">Version {live.version}</span>;
  const form = onboardingFormOf(t);
  const draft = form && draftVersion(form);
  if (draft) return <span className="text-text-secondary">Version {draft.number}, Draft</span>;
  return (
    <span className="text-text-tertiary" aria-label="No Onboarding Form">
      —
    </span>
  );
}

/** What deleting a type changes, for the list and the type's own page. */
export function deleteTypeNote(t: IdentityType): string {
  const apps = applicationsClassifyingAs(t.id).length;
  return [
    'People of this type keep their access.',
    t.identityClass === 'external' && 'Its onboarding form is deleted, and nobody can be onboarded as this type until you add it again.',
    apps > 0 && `${apps} ${apps === 1 ? 'application gives' : 'applications give'} people this type and will need another one.`,
  ]
    .filter(Boolean)
    .join(' ');
}

const access = (days: (t: IdentityType) => number) => ({
  sortable: true,
  value: (r: IdentityType) => (r.permanent ? Number.MAX_SAFE_INTEGER : days(r)),
  render: (r: IdentityType) =>
    r.permanent ? (
      <span className="text-text-tertiary" aria-label="No End Date">
        —
      </span>
    ) : (
      <span className="text-text-primary">{days(r)} Days</span>
    ),
});

/**
 * External and internal types on their own tabs. An external type is about onboarding: who can ask
 * and which form they fill in. An internal one comes from the HR source and has neither, so its
 * columns say who it is for instead.
 */
export function IdentityTypesListPage() {
  useSettingsCrumbs(SECTION.title);
  const allowed = useAdminSettings();
  const router = useRouter();
  // In the address, so Back from an internal type returns to its tab.
  const tab = useSearchParams().get('tab') === 'internal' ? 'internal' : 'external';
  const label = tab === 'external' ? 'External' : 'Internal';
  const toast = useToast();
  const [rows, setRows] = React.useState<IdentityType[] | null>(null);
  const [adding, setAdding] = React.useState(false);
  // The id stays while the drawer slides out, so it does not turn into Add on the way.
  const [editing, setEditing] = React.useState<{ id: string; open: boolean; startAt?: 'onboarding' } | null>(null);
  const [statusTarget, setStatusTarget] = React.useState<IdentityType | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<IdentityType | null>(null);

  const refresh = React.useCallback(() => setRows(listIdentityTypes()), []);
  React.useEffect(() => {
    refresh();
  }, [refresh]);

  if (!allowed) return <SettingsDenied />;
  if (!rows) return <SettingsLoading />;

  const name: Column<IdentityType> = {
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
  };
  const actions: Column<IdentityType> = {
    id: 'actions',
    header: 'Actions',
    align: 'right',
    width: 88,
    wrap: true,
    render: (r) => (
      <RowActions
        menuItems={[
          r.status === 'active'
            ? { label: 'Deactivate', icon: <PauseCircleOutlined sx={{ fontSize: 18 }} />, onClick: () => setStatusTarget(r) }
            : { label: 'Activate', icon: <CheckCircleOutlined sx={{ fontSize: 18 }} />, disabled: Boolean(activateBlock(r)), onClick: () => setStatusTarget(r) },
        ]}
        onRemove={() => setDeleteTarget(r)}
        removeLabel={`Delete ${r.name}`}
        removeTooltip="Delete"
      />
    ),
  };
  const status: Column<IdentityType> = {
    id: 'status',
    header: 'Status',
    width: 110,
    sortable: true,
    value: (r) => r.status,
    render: (r) => <IdentityTypeStatusChip status={r.status} />,
  };
  const length: Column<IdentityType>[] = [
    { id: 'default', header: 'Default Length', width: 150, ...access((r) => r.defaultDays) },
    { id: 'max', header: 'Maximum Length', width: 165, ...access((r) => r.maxDays) },
  ];
  const columns: Column<IdentityType>[] =
    tab === 'external'
      ? [
          name,
          status,
          ...length,
          { id: 'requesters', header: 'Requesters', width: 200, render: (r) => <RequestersCell t={r} onAdd={() => setEditing({ id: r.id, open: true, startAt: 'onboarding' })} /> },
          {
            id: 'form',
            header: 'Onboarding Form',
            width: 145,
            render: (r) => <FormCell t={r} />,
          },
          actions,
        ]
      : [
          { ...name, width: 220 },
          status,
          {
            id: 'description',
            header: 'Description',
            render: (r) => (
              <span className="block truncate text-text-secondary" title={r.description || undefined}>
                {r.description || 'No Description'}
              </span>
            ),
          },
          { id: 'updated', header: 'Last Modified', width: 210, sortable: true, value: (r) => r.updatedAt, render: (r) => <LastModified at={r.updatedAt} /> },
          actions,
        ];
  const count = (c: IdentityType['identityClass']) => rows.filter((r) => r.identityClass === c).length;

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <DirectoryListPage<IdentityType>
          key={tab}
          title="Identity Types"
          description={SECTION.pageDescription}
          hideTitle
          hideFilter
          searchPlaceholder={tab === 'external' ? 'Search by name e.g. Contractor' : 'Search by name e.g. Employee'}
          summary={
            <SegmentedControl
              variant="view"
              ariaLabel="Identity Types by Class"
              value={tab}
              onChange={(v) => router.replace(typesHref(v as IdentityType['identityClass']), { scroll: false })}
              options={[
                { value: 'external', label: 'External', count: count('external') },
                { value: 'internal', label: 'Internal', count: count('internal') },
              ]}
            />
          }
          columns={columns}
          rows={rows.filter((r) => r.identityClass === tab)}
          layout="fixed"
          matches={(r, q) => r.name.toLowerCase().includes(q)}
          // An internal type is a name and a length, all of it in the drawer; a page would be empty.
          onOpen={(id) => (tab === 'internal' ? setEditing({ id, open: true }) : router.push(typeHref(id)))}
          emptyTitle={`No ${label} Identity Types`}
          emptyMessage="Add a type to classify people and set how long their access can last."
          actions={
            <Button startIcon={<AddOutlined />} onClick={() => setAdding(true)}>
              Add {label} Identity Type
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
        {deleteTarget && deleteTypeNote(deleteTarget)}
      </Dialog>

      <IdentityTypeStatusDialog type={statusTarget} onClose={() => setStatusTarget(null)} onChanged={refresh} />

      <IdentityTypeDrawer
        open={adding}
        typeId={null}
        newClass={tab}
        onClose={() => setAdding(false)}
        // A type people will be onboarded as selects its form next; any other is done.
        onSaved={(t) => (needsForm(t) ? router.push(chooseFormHref(t.id)) : refresh())}
      />
      {editing && (
        <IdentityTypeDrawer
          open={editing.open}
          typeId={editing.id}
          startAt={editing.startAt}
          onClose={() => setEditing((e) => e && { ...e, open: false })}
          onSaved={refresh}
        />
      )}
    </div>
  );
}
