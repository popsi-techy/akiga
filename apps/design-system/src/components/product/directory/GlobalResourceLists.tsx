'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import { Button, DirectoryListPage, Tooltip, useToast, type FilterGroup } from '@ds/components';
import { useLinkUserIdentity } from './LinkUserIdentity';
import { listAppAccounts, listEntitlementRows, type AppAccountRow, type EntitlementRow } from '@/data/directory';
import { APP_ACCOUNT_TYPES } from '@/data/app-accounts-store';
import { isAccountDeleted, orphanStatusOf } from '@/data/orphan-status';
import { AddAppAccountDrawer, type AppAccountDraft } from './AddAppAccountDrawer';
import { AddEntitlementDrawer } from './AddEntitlementDrawer';
import { EntitlementAddActions } from './EntitlementAddActions';
import { ExportEntitlementsModal } from './ExportEntitlementsModal';
import { ImportAccountsCsvModal } from './ImportAccountsCsvModal';
import { ImportEntitlementsCsvModal } from './ImportEntitlementsCsvModal';
import {
  accountDraft,
  accountMeta,
  appAccountColumns,
  appEntitlementColumns,
  applicationFilterOption,
  entitlementDraft,
  entitlementMeta,
} from './appResources';

/**
 * The global App Accounts, Orphan Accounts and Entitlements lists — the same rows, columns,
 * forms and import/export as an application's Application Resources tab, plus the
 * Application column and filter a list across every application needs. Adding from here
 * asks which application; editing keeps the record on its own.
 */

/** Applications that appear in these rows, as filter options with their badge. */
function applicationFilter(rows: { applicationId: string; applicationName: string }[]): FilterGroup {
  const apps = new Map(rows.map((r) => [r.applicationId, r.applicationName]));
  return {
    id: 'application',
    label: 'Application',
    optionHeader: 'Application',
    searchPlaceholder: 'Search by name e.g. Salesforce',
    options: [...apps].map(([id, name]) => applicationFilterOption(id, name, id)),
  };
}

function ExportButton({ noun, onClick }: { noun: string; onClick: () => void }) {
  return (
    <Tooltip title="Export">
      <span className="inline-flex">
        <Button variant="secondary" iconOnly aria-label={`Export ${noun}`} onClick={onClick}>
          <FileDownloadOutlined sx={{ fontSize: 18 }} />
        </Button>
      </span>
    </Tooltip>
  );
}

/** Rows read after mount: created and edited records live in this browser's storage. */
function useRows<T>(read: () => T[]) {
  const [rows, setRows] = React.useState<T[]>([]);
  const refresh = React.useCallback(() => setRows(read()), [read]);
  React.useEffect(refresh, [refresh]);
  return [rows, refresh] as const;
}

export function AppAccountsList({ orphansOnly = false, hideTitle = false }: { orphansOnly?: boolean; hideTitle?: boolean }) {
  const router = useRouter();
  const toast = useToast();
  // A deleted orphan is gone from the application; it stays only in Orphan Accounts' record.
  const read = React.useCallback(() => listAppAccounts().filter((a) => !isAccountDeleted(a.id) && (!orphansOnly || a.orphan)), [orphansOnly]);
  const [rows, refresh] = useRows<AppAccountRow>(read);
  const [addOpen, setAddOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<{ draft: AppAccountDraft; row: AppAccountRow } | undefined>(undefined);
  const linking = useLinkUserIdentity(refresh);

  const filterGroups: FilterGroup[] = [
    applicationFilter(rows),
    { id: 'type', label: 'Type', options: APP_ACCOUNT_TYPES.map((t) => ({ id: t, label: t })) },
    // Whether the account is linked to a user identity — Orphan narrows to the ones to fix.
    {
      id: 'link',
      label: 'User Identity',
      options: [
        { id: 'linked', label: 'Linked' },
        { id: 'orphan', label: 'Orphan' },
        { id: 'ignored', label: 'Ignored' },
      ],
    },
  ];

  return (
    <>
      <DirectoryListPage<AppAccountRow>
        title={orphansOnly ? 'Orphan Accounts' : 'App Accounts'}
        hideTitle={hideTitle}
        description={
          orphansOnly
            ? 'Application accounts with no owning user identity, to link or clean up.'
            : "A user identity's account within a specific application."
        }
        searchPlaceholder="Search by name e.g. priya.sharma"
        layout="fixed"
        columns={appAccountColumns((r) => setEditing({ draft: accountDraft(r), row: r }), {
          showApplication: true,
          onLink: linking.link,
          onUnlink: linking.unlink,
        })}
        rows={rows}
        matches={(r, q) =>
          r.accountName.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.applicationName.toLowerCase().includes(q)
        }
        filterGroups={filterGroups}
        filterMatches={(r, sel) => {
          const meta = accountMeta(r);
          return (
            (!sel.application?.length || sel.application.includes(r.applicationId)) &&
            (!sel.type?.length || sel.type.includes(meta.type)) &&
            (!sel.link?.length || sel.link.includes(r.identityId ? 'linked' : orphanStatusOf(r) ?? 'orphan'))
          );
        }}
        onOpen={(id) => router.push(`/iga/directory/app-accounts/${id}`)}
        emptyTitle={orphansOnly ? 'No Orphan Accounts' : 'No App Accounts Found'}
        emptyMessage={orphansOnly ? 'Every account is linked to a user identity.' : 'No accounts match your search.'}
        actions={
          <span className="flex items-center gap-2">
            <ExportButton noun="Accounts" onClick={() => setExportOpen(true)} />
            {/* An orphan is found by correlation, not created — Orphan Accounts only exports. */}
            {!orphansOnly && (
              <EntitlementAddActions noun="Account" onAdd={() => setAddOpen(true)} onImportCsv={() => setImportOpen(true)} />
            )}
          </span>
        }
      />
      {linking.element}
      <AddAppAccountDrawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={(id) => {
          setAddOpen(false);
          refresh();
          toast.success('App account created.');
          router.push(`/iga/directory/app-accounts/${id}`);
        }}
      />
      <AddAppAccountDrawer
        open={editing !== undefined}
        applicationId={editing?.row.applicationId}
        applicationName={editing?.row.applicationName}
        editing={editing?.draft}
        onClose={() => setEditing(undefined)}
        onCreated={() => {
          setEditing(undefined);
          refresh();
          toast.success('App account saved.');
        }}
      />
      <ImportAccountsCsvModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(count) => {
          setImportOpen(false);
          refresh();
          toast.success(`${count} account${count === 1 ? '' : 's'} imported.`);
        }}
      />
      <ExportEntitlementsModal open={exportOpen} onClose={() => setExportOpen(false)} total={rows.length} noun="account" />
    </>
  );
}

export function EntitlementsList() {
  const router = useRouter();
  const toast = useToast();
  const [rows, refresh] = useRows<EntitlementRow>(listEntitlementRows);
  const [addOpen, setAddOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<EntitlementRow | undefined>(undefined);

  const types = [...new Set(rows.map((r) => entitlementMeta(r.id).type))].sort();
  const filterGroups: FilterGroup[] = [
    applicationFilter(rows),
    { id: 'type', label: 'Type', options: types.map((t) => ({ id: t, label: t })) },
    {
      id: 'status',
      label: 'Status',
      options: [
        { id: 'Active', label: 'Active' },
        { id: 'Inactive', label: 'Inactive' },
      ],
    },
  ];

  return (
    <>
      <DirectoryListPage<EntitlementRow>
        title="Entitlements"
        description="Access rights within an application."
        searchPlaceholder="Search by name e.g. Journal Post"
        layout="fixed"
        columns={appEntitlementColumns(setEditing, { showApplication: true })}
        rows={rows}
        matches={(r, q) =>
          r.name.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.applicationName.toLowerCase().includes(q)
        }
        filterGroups={filterGroups}
        filterMatches={(r, sel) => {
          const meta = entitlementMeta(r.id);
          return (
            (!sel.application?.length || sel.application.includes(r.applicationId)) &&
            (!sel.type?.length || sel.type.includes(meta.type)) &&
            (!sel.status?.length || sel.status.includes(meta.active ? 'Active' : 'Inactive'))
          );
        }}
        onOpen={(id) => router.push(`/iga/directory/entitlements/${id}`)}
        emptyTitle="No Entitlements Found"
        emptyMessage="No entitlements match your search."
        actions={
          <span className="flex items-center gap-2">
            <ExportButton noun="Entitlements" onClick={() => setExportOpen(true)} />
            <EntitlementAddActions onAdd={() => setAddOpen(true)} onImportCsv={() => setImportOpen(true)} />
          </span>
        }
      />
      <AddEntitlementDrawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={(id) => {
          setAddOpen(false);
          refresh();
          toast.success('Entitlement created.');
          router.push(`/iga/directory/entitlements/${id}`);
        }}
      />
      <AddEntitlementDrawer
        open={editing !== undefined}
        // An entitlement belongs to its application; editing never moves it.
        lockedApplicationId={editing?.applicationId}
        editing={editing ? entitlementDraft(editing) : undefined}
        onClose={() => setEditing(undefined)}
        onCreated={() => {
          setEditing(undefined);
          refresh();
          toast.success('Entitlement saved.');
        }}
      />
      <ImportEntitlementsCsvModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(count) => {
          setImportOpen(false);
          refresh();
          toast.success(`${count} entitlement${count === 1 ? '' : 's'} imported.`);
        }}
      />
      <ExportEntitlementsModal open={exportOpen} onClose={() => setExportOpen(false)} total={rows.length} />
    </>
  );
}
