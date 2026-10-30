'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import SyncOutlined from '@mui/icons-material/SyncOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import RestoreOutlined from '@mui/icons-material/RestoreOutlined';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import {
  Button,
  Dialog,
  DirectoryListPage,
  IdentityCell,
  Menu,
  StatTile,
  StatusChip,
  TableSelectDrawer,
  Tooltip,
  useToast,
  type Column,
  type FilterGroup,
  type MenuActionItem,
} from '@ds/components';
import { listAppAccounts, listApplications, type AppAccountRow } from '@/data/directory';
import {
  ORPHAN_STATUS,
  lastOrphanSync,
  orphanStatusOf,
  recordOrphanSync,
  setOrphanStatus,
  type OrphanStatus,
} from '@/data/orphan-status';
import { formatDateTime } from '@/lib/datetime';
import { useLinkUserIdentity } from './LinkUserIdentity';
import { accountAvatarKind, appAccountColumns, accountDraft, ApplicationAvatar, ApplicationIcon } from './appResources';
import { AddAppAccountDrawer, type AppAccountDraft } from './AddAppAccountDrawer';

type Row = AppAccountRow & { orphanStatus: OrphanStatus };

const NO_SELECTION: string[] = [];

/**
 * Orphan Accounts — every account not linked to an identity, and what became of it.
 *
 * The tiles count the lifecycle (Orphan, Resolved, Ignored, Deleted); the list carries each
 * account's status in place of an owner, and its menu moves it on: link it to its owner
 * (Resolved), accept it as ownerless (Ignored), or remove it (Deleted, asked first). Manual Sync
 * re-checks chosen applications for new orphans and shows when each was last checked.
 */
export function OrphanAccountsList() {
  const router = useRouter();
  const toast = useToast();
  const [rows, setRows] = React.useState<Row[]>([]);
  const refresh = React.useCallback(
    () =>
      setRows(
        listAppAccounts()
          .map((a) => ({ ...a, orphanStatus: orphanStatusOf(a) }))
          .filter((a): a is Row => a.orphanStatus !== null),
      ),
    [],
  );
  React.useEffect(refresh, [refresh]);
  const linking = useLinkUserIdentity(refresh);
  const [deleting, setDeleting] = React.useState<Row | null>(null);
  const [editing, setEditing] = React.useState<{ draft: AppAccountDraft; row: AppAccountRow } | undefined>(undefined);
  const [syncOpen, setSyncOpen] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);
  const [rowSyncing, setRowSyncing] = React.useState<string[]>([]);

  const move = (r: Row, status: OrphanStatus, message: string) => {
    setOrphanStatus(r.id, status);
    refresh();
    toast.success(message);
  };

  const actionsFor = (r: Row): MenuActionItem[] => {
    const link: MenuActionItem = { label: 'Link User Identity', icon: <PersonAddAltOutlined sx={{ fontSize: 18 }} />, onClick: () => linking.link(r) };
    const remove: MenuActionItem = { label: 'Delete Account', icon: <DeleteOutline sx={{ fontSize: 18 }} />, danger: true, divider: true, onClick: () => setDeleting(r) };
    switch (r.orphanStatus) {
      case 'orphan':
        return [link, { label: 'Ignore', icon: <VisibilityOffOutlined sx={{ fontSize: 18 }} />, onClick: () => move(r, 'ignored', `${r.accountName} is ignored. It stays unlinked on purpose.`) }, remove];
      case 'ignored':
        return [link, { label: 'Stop Ignoring', icon: <VisibilityOutlined sx={{ fontSize: 18 }} />, onClick: () => move(r, 'orphan', `${r.accountName} is an orphan account again.`) }, remove];
      case 'resolved':
        return [{ label: 'Unlink User Identity', icon: <LinkOffOutlined sx={{ fontSize: 18 }} />, danger: true, onClick: () => linking.unlink(r) }];
      default:
        return [{ label: 'Restore', icon: <RestoreOutlined sx={{ fontSize: 18 }} />, onClick: () => move(r, 'orphan', `${r.accountName} is restored as an orphan account.`) }];
    }
  };

  // The shared account columns, as in App Accounts: the status rides on the account (a chip
  // beside its name), and User Identity is the same column — the person with Unlink on hover,
  // Link on an orphan. Ignored and deleted accounts have nobody to show, so a dash.
  const base = appAccountColumns((r) => setEditing({ draft: accountDraft(r), row: r }), {
    showApplication: true,
    orphanTag: false,
    onLink: linking.link,
    onUnlink: linking.unlink,
  });
  const columns: Column<Row>[] = (base as Column<Row>[])
    .filter((c) => c.id !== 'manager' && c.id !== 'status')
    .map((c) => {
      if (c.id === 'name') {
        return {
          ...c,
          render: (r: Row) => (
            <IdentityCell
              name={r.accountName}
              email={r.email}
              kind={accountAvatarKind(r)}
              trailing={<StatusChip intent={ORPHAN_STATUS[r.orphanStatus].intent} label={ORPHAN_STATUS[r.orphanStatus].label} />}
            />
          ),
        };
      }
      if (c.id === 'identity') {
        return {
          ...c,
          render: (r: Row) =>
            r.identityName || r.orphanStatus === 'orphan' ? c.render!(r) : <span className="text-text-tertiary">—</span>,
        };
      }
      if (c.id === 'actions') {
        return {
          ...c,
          render: (r: Row) => (
            <span className="flex justify-end" onClick={(e) => e.stopPropagation()}>
              <Menu ariaLabel={`Actions for ${r.accountName}`} items={actionsFor(r)} />
            </span>
          ),
        };
      }
      return c;
    });

  const count = (s: OrphanStatus) => rows.filter((r) => r.orphanStatus === s).length;
  const tiles: { status: OrphanStatus; icon: React.ReactNode }[] = [
    { status: 'orphan', icon: <PersonOffOutlined /> },
    { status: 'resolved', icon: <TaskAltOutlined /> },
    { status: 'ignored', icon: <VisibilityOffOutlined /> },
    { status: 'deleted', icon: <DeleteOutline /> },
  ];

  const apps = React.useMemo(() => (syncOpen ? listApplications() : []), [syncOpen]);
  const filterGroups: FilterGroup[] = [
    { id: 'orphanStatus', label: 'Status', options: (Object.keys(ORPHAN_STATUS) as OrphanStatus[]).map((s) => ({ id: s, label: ORPHAN_STATUS[s].label })) },
    {
      id: 'application',
      label: 'Application',
      options: [...new Map(rows.map((r) => [r.applicationId, r.applicationName]))].map(([id, name]) => ({ id, label: name, icon: <ApplicationIcon id={id} name={name} /> })),
    },
  ];

  return (
    <>
      <DirectoryListPage<Row>
        title="Orphan Accounts"
        description="Accounts not linked to any identity, and what became of each: linked, accepted or removed."
        searchPlaceholder="Search by account e.g. svc-integration"
        layout="fixed"
        columns={columns}
        rows={rows}
        summary={
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {tiles.map((t) => (
              <StatTile key={t.status} label={ORPHAN_STATUS[t.status].label} value={count(t.status)} icon={t.icon} tone={t.status === 'orphan' ? 'warning' : t.status === 'resolved' ? 'success' : t.status === 'deleted' ? 'danger' : 'neutral'} />
            ))}
          </div>
        }
        matches={(r, q) => r.accountName.toLowerCase().includes(q) || r.email.toLowerCase().includes(q) || r.applicationName.toLowerCase().includes(q)}
        filterGroups={filterGroups}
        filterMatches={(r, sel) =>
          (!sel.orphanStatus?.length || sel.orphanStatus.includes(r.orphanStatus)) && (!sel.application?.length || sel.application.includes(r.applicationId))
        }
        onOpen={(id) => router.push(`/iga/directory/app-accounts/${id}`)}
        emptyTitle="No Orphan Accounts"
        emptyMessage="Every account is linked to an identity, and none has been ignored or removed."
        actions={
          <Button startIcon={<SyncOutlined className={syncing ? 'animate-spin' : undefined} />} disabled={syncing} onClick={() => setSyncOpen(true)}>
            {syncing ? 'Syncing' : 'Manual Sync'}
          </Button>
        }
      />

      {linking.element}

      <TableSelectDrawer
        open={syncOpen}
        onClose={() => setSyncOpen(false)}
        title="Manual Sync"
        subtitle="Choose applications to check for accounts not linked to any identity."
        icon={<SyncOutlined />}
        nameHeader="Application"
        renderAvatar={(r) => <ApplicationAvatar id={r.id} name={r.name} />}
        descriptionHeader="Type"
        descriptionPlacement="below-name"
        entity="application"
        avatarKind="entity"
        showRisk={false}
        selectionMode="multiple"
        confirmLabel="Sync"
        extraColumns={[{ id: 'lastSync', header: 'Last Synced', width: 200 }]}
        // One application at a time, without selecting it: syncs in place, the drawer stays open.
        rowActions={(row) => {
          const busy = rowSyncing.includes(row.id);
          return (
            <Tooltip title={busy ? 'Syncing' : 'Sync Now'}>
              <button
                type="button"
                disabled={busy}
                aria-label={`Sync ${row.name} now`}
                onClick={() => {
                  setRowSyncing((cur) => [...cur, row.id]);
                  window.setTimeout(() => {
                    recordOrphanSync([row.id]);
                    setRowSyncing((cur) => cur.filter((id) => id !== row.id));
                    toast.success(`${row.name} synced. No new orphan accounts.`);
                  }, 1400);
                }}
                className="grid h-7 w-7 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle disabled:cursor-default"
              >
                <SyncOutlined sx={{ fontSize: 18 }} className={busy ? 'animate-spin' : undefined} />
              </button>
            </Tooltip>
          );
        }}
        rows={apps.map((a) => {
          const at = lastOrphanSync(a.id);
          return { id: a.id, name: a.name, description: a.appType || 'Application', data: { lastSync: at ? formatDateTime(at) : 'Never synced' } };
        })}
        selectedIds={NO_SELECTION}
        onApply={(ids) => {
          setSyncOpen(false);
          if (!ids.length) return;
          setSyncing(true);
          toast.info(`Checking ${ids.length} application${ids.length === 1 ? '' : 's'} for orphan accounts.`);
          window.setTimeout(() => {
            recordOrphanSync(ids);
            setSyncing(false);
            refresh();
            toast.success(`Sync complete. No new orphan accounts in ${ids.length} application${ids.length === 1 ? '' : 's'}.`);
          }, 1400);
        }}
      />

      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`Delete ${deleting?.accountName}?`}
        confirmLabel="Delete Account"
        tone="danger"
        onConfirm={() => {
          if (!deleting) return;
          move(deleting, 'deleted', `${deleting.accountName} is deleted from ${deleting.applicationName}.`);
          setDeleting(null);
        }}
      >
        The account is removed from {deleting?.applicationName} and its access goes with it. It stays in this list as Deleted, for the record.
      </Dialog>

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
    </>
  );
}
