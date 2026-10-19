'use client';

import * as React from 'react';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import GroupAddOutlined from '@mui/icons-material/GroupAddOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import { DataTable, Drawer, Tabs, type Column } from '@ds/components';
import { formatDateTime } from '../sod/labels';
import type { ObjectTypeId, SyncDelta, SyncItem, SyncOutcome, SyncTrigger } from '@/data/reconciliation';

/** Which of a run's change lists the drawer is showing — any object type a connector reconciles. */
export type SyncChangeKind = ObjectTypeId;

/** The parts of a run the drawer reads. Both run shapes (per-collection and per-object-type) fit. */
interface DrawerRun {
  id: string;
  at: string;
  event: string;
  trigger: SyncTrigger;
  outcome: SyncOutcome;
  accounts?: SyncDelta;
  entitlements?: SyncDelta;
  applications?: SyncDelta;
}

/** Which part of that list — the three tabs. */
type Group = 'added' | 'removed' | 'unchanged';

// Outlined, per the iconography rule: filled is reserved for a Card header,
// where the glyph is forced to 15px and a 1px stroke stops reading. A Drawer's
// tile is 22px, so the stroke is fine and the filled twin would be the odd mark
// out among every other header in the product.
const KIND = {
  accounts: {
    title: 'Accounts',
    noun: 'account',
    icon: <PeopleOutlined sx={{ fontSize: 22 }} />,
    nameHeader: 'Account',
    detailHeader: 'Email',
    // Account names run long and are mostly login-shaped, so they need more of
    // the row than an entitlement name does.
    nameWidth: 200,
  },
  entitlements: {
    title: 'Entitlements',
    noun: 'entitlement',
    icon: <ShieldOutlined sx={{ fontSize: 22 }} />,
    nameHeader: 'Entitlement',
    detailHeader: 'Description',
    nameWidth: 170,
  },
  applications: {
    title: 'Applications',
    noun: 'application',
    icon: <AppsOutlined sx={{ fontSize: 22 }} />,
    nameHeader: 'Application',
    // Not "Description": what matters about a discovered application is what it is *and*
    // how the connection reaches it, and the row carries both.
    detailHeader: 'Integration',
    nameWidth: 170,
  },
  groups: {
    title: 'Groups',
    noun: 'group',
    icon: <GroupsOutlined sx={{ fontSize: 22 }} />,
    nameHeader: 'Group',
    detailHeader: 'Description',
    nameWidth: 170,
  },
  memberships: {
    title: 'Memberships',
    noun: 'membership',
    icon: <GroupAddOutlined sx={{ fontSize: 22 }} />,
    nameHeader: 'Member',
    detailHeader: 'Group',
    nameWidth: 170,
  },
  licenses: {
    title: 'Licenses',
    noun: 'license',
    icon: <WorkspacePremiumOutlined sx={{ fontSize: 22 }} />,
    nameHeader: 'License',
    detailHeader: 'Description',
    nameWidth: 190,
  },
} as const;

const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/**
 * What one sync run did to one of an application's collections — its accounts, its
 * entitlements, or, on an IAM or a vault, the applications it fronts.
 *
 * Opened from the delta chip in the Sync History row, which states the same
 * three numbers this drawer names. The counts answer "how much moved"; a
 * reviewer asked to sign off on a run needs "which ones", and until now that
 * was nowhere in the product.
 *
 * Three tabs rather than three stacked lists, because the groups are read one
 * at a time and are wildly uneven: an application with two new accounts and
 * ninety untouched ones would bury the two under the ninety, and the reader
 * would scroll past the only part of the run that changed anything. The counts
 * ride on the tabs, so the whole shape of the run is still legible at a glance
 * without opening any of them.
 */
export function SyncChangesDrawer({
  open,
  run,
  kind,
  applicationName,
  onClose,
  delta: deltaOverride,
}: {
  open: boolean;
  /** `null` between closing and the state clearing — the drawer keeps its last
   *  frame while it animates out. */
  run: DrawerRun | null;
  kind: SyncChangeKind;
  applicationName: string;
  onClose: () => void;
  /** The change list itself, for a run that carries one delta for its one object type. */
  delta?: SyncDelta;
}) {
  const meta = KIND[kind];
  const delta =
    deltaOverride ??
    (kind === 'accounts' || kind === 'entitlements' || kind === 'applications' ? run?.[kind] : undefined);
  const [group, setGroup] = React.useState<Group>('unchanged');

  // Open on All, the first tab — the whole list after this sync; Added and Removed narrow it.
  React.useEffect(() => {
    if (!delta) return;
    setGroup('unchanged');
    // Only when the drawer is pointed at a different list — not on every
    // re-render, which would fight the reader for control of the tabs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run?.id, kind]);

  const rows: Record<Group, SyncItem[]> = {
    added: delta?.addedItems ?? [],
    removed: delta?.removedItems ?? [],
    // All = what the application holds after this sync: what it already had, plus what
    // this sync added. Removed items are gone, so they are only under Removed.
    unchanged: [...(delta?.addedItems ?? []), ...(delta?.unchangedItems ?? [])],
  };

  const empty: Record<Group, { title: string; message: string }> = {
    added: {
      title: `No ${meta.noun}s added`,
      message: `This sync found nothing in ${applicationName} that IGA did not already hold.`,
    },
    removed: {
      title: `No ${meta.noun}s removed`,
      message: `Everything IGA held before this sync was still in ${applicationName} when it ran.`,
    },
    unchanged: {
      title: `No ${meta.noun}s`,
      message: `${applicationName} holds no ${meta.noun}s after this sync.`,
    },
  };

  // `fixed`, so the name column keeps its share and the two columns do not
  // resize as you move between tabs — three tables that jump about read as
  // three different tables rather than three views of one run.
  const columns: Column<SyncItem>[] = [
    {
      id: 'name',
      header: meta.nameHeader,
      width: meta.nameWidth,
      value: (r) => r.name,
      // `title` by hand: the table adds one only for a plain value, and a name
      // truncated to "svc-okta-provisio…" with no way to read the rest is not
      // an identification of anything.
      render: (r) => (
        <span title={r.name} className="text-body-sm-medium text-text-primary">
          {r.name}
        </span>
      ),
    },
    {
      id: 'detail',
      header: meta.detailHeader,
      // Wrapped, not truncated: a description cut at "Manage org configuration,
      // users, and…" is the part of the row worth reading, and there are few
      // enough rows here that ragged heights cost nothing.
      wrap: true,
      value: (r) => r.detail,
      render: (r) => <span className="text-text-secondary">{r.detail}</span>,
    },
  ];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={meta.icon}
      title={meta.title}
      subtitle={
        run
          ? `${run.event} · ${formatDateTime(run.at)} · ${run.trigger === 'manual' ? 'Manual' : 'Automatic'}`
          : undefined
      }
      width={520}
      toolbar={
        delta ? (
          <div>
            {run?.outcome === 'failed' ? (
              // Same anatomy as SettingsInfoBanner — container, icon, caption —
              // in danger tokens. Above the tabs: it explains why two of them
              // are empty, which is not a fact about whichever tab is open.
              <div
                role="alert"
                className="mb-2 flex items-start gap-2 rounded-md border border-[var(--ds-color-status-danger-border)] bg-[var(--ds-color-status-danger-subtle)] px-3 py-2.5"
              >
                <ErrorOutline
                  sx={{ fontSize: 18, color: 'var(--ds-color-status-danger-fg)', marginTop: '1px' }}
                  aria-hidden
                />
                <p className="text-caption leading-5 text-[var(--ds-color-status-danger-fg)]">
                  This sync failed, so nothing was added or removed. {applicationName} still holds
                  the {plural(delta.total, meta.noun)} it held before it ran.
                </p>
              </div>
            ) : null}
            <Tabs
              aria-label={`${meta.title} changed by this sync`}
              value={group}
              onChange={(v) => setGroup(v as Group)}
              items={[
                { value: 'unchanged', label: 'All', count: delta.addedItems.length + delta.unchangedItems.length },
                { value: 'added', label: 'Added', count: delta.added },
                { value: 'removed', label: 'Removed', count: delta.removed },
              ]}
            />
          </div>
        ) : undefined
      }
    >
      {delta && (
        <DataTable<SyncItem>
          layout="fixed"
          columns={columns}
          rows={rows[group]}
          // Short by construction — one group of one run — so the page-size
          // selector and a "1–2 of 2" range would be more chrome than table.
          paginated={false}
          emptyTitle={empty[group].title}
          emptyMessage={empty[group].message}
        />
      )}
    </Drawer>
  );
}
