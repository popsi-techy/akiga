'use client';

import * as React from 'react';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import GroupAddOutlined from '@mui/icons-material/GroupAddOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { Avatar, DataTable, Drawer, Input, SegmentedControl, type Column } from '@ds/components';
import { formatDateTime } from '../sod/labels';
import type { ObjectTypeId, SyncDelta, SyncItem, SyncOutcome, SyncTrigger } from '@/data/reconciliation';
import { getApplicationDetail, getUserIdentityDetail } from '@/data/directory';
import { RiskScoreChip } from './RiskScoreChip';
import { EntitlementTip } from './EntitlementTip';
import { AccountTip, type AccountTipData } from './AccountTip';

/** A steady score for a row the catalogue does not hold (imported, or since removed). */
function fallbackRisk(seed: string): number {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return 10 + (h % 81);
}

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
    example: 'sofia.rossi',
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
    example: 'Finance Read',
    icon: <ShieldOutlined sx={{ fontSize: 22 }} />,
    nameHeader: 'Entitlement',
    detailHeader: 'Description',
    nameWidth: 170,
  },
  applications: {
    title: 'Applications',
    noun: 'application',
    example: 'Salesforce',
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
    example: 'Engineering',
    icon: <GroupsOutlined sx={{ fontSize: 22 }} />,
    nameHeader: 'Group',
    detailHeader: 'Description',
    nameWidth: 170,
  },
  memberships: {
    title: 'Memberships',
    noun: 'membership',
    example: 'Sofia Rossi',
    icon: <GroupAddOutlined sx={{ fontSize: 22 }} />,
    nameHeader: 'Member',
    detailHeader: 'Group',
    nameWidth: 170,
  },
  licenses: {
    title: 'Licenses',
    noun: 'license',
    example: 'Enterprise',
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
  applicationId,
  onClose,
  delta: deltaOverride,
}: {
  open: boolean;
  /** `null` between closing and the state clearing — the drawer keeps its last
   *  frame while it animates out. */
  run: DrawerRun | null;
  kind: SyncChangeKind;
  applicationName: string;
  /** Resolves accounts and entitlements to their records — risk score and hover card. */
  applicationId?: string;
  onClose: () => void;
  /** The change list itself, for a run that carries one delta for its one object type. */
  delta?: SyncDelta;
}) {
  const meta = KIND[kind];
  const delta =
    deltaOverride ??
    (kind === 'accounts' || kind === 'entitlements' || kind === 'applications' ? run?.[kind] : undefined);
  const [group, setGroup] = React.useState<Group>('unchanged');
  // One search across the tabs: it narrows whichever list is open, by name or detail.
  const [query, setQuery] = React.useState('');

  // Open on All, the first tab — the whole list after this sync; Added and Removed narrow it.
  React.useEffect(() => {
    if (!delta) return;
    setGroup('unchanged');
    setQuery('');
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

  const q = query.trim().toLowerCase();
  const shown = q
    ? rows[group].filter((r) => r.name.toLowerCase().includes(q) || (r.detail ?? '').toLowerCase().includes(q))
    : rows[group];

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
  /*
    Accounts and entitlements are records IGA holds, so each row gets its risk score and an
    info icon that opens its hover card. The other resources (groups, licenses, …) are plain
    names and keep the two-column list.
  */
  const rich = kind === 'accounts' || kind === 'entitlements';
  const records = React.useMemo(() => {
    const detail = applicationId && rich ? getApplicationDetail(applicationId) : null;
    return {
      entitlements: new Map((detail?.entitlements ?? []).map((e) => [e.id, e])),
      accounts: new Map((detail?.accounts ?? []).map((a) => [a.id, a])),
    };
  }, [applicationId, rich]);

  const accountOf = (r: SyncItem): AccountTipData => {
    const a = records.accounts.get(r.id);
    const identity = a?.identityId ? getUserIdentityDetail(a.identityId)?.identity ?? null : null;
    return {
      id: r.id,
      accountName: r.name,
      email: a?.email ?? (r.detail === 'No email' ? '' : r.detail),
      applicationName,
      identity: identity ? { name: identity.name, email: identity.email } : null,
      // An account carries the risk of the identity behind it; one with nobody behind it is scored on its own.
      risk: identity?.riskScore ?? fallbackRisk(`${applicationId}:${r.id}`),
    };
  };
  const entitlementOf = (r: SyncItem) =>
    records.entitlements.get(r.id) ?? {
      id: r.id,
      name: r.name,
      description: r.detail,
      applicationId: applicationId ?? '',
      applicationName,
      risk: fallbackRisk(`${applicationId}:${r.id}`),
    };
  const riskOf = (r: SyncItem) => (kind === 'accounts' ? accountOf(r).risk : entitlementOf(r).risk);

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
        <span className="flex min-w-0 items-center gap-1.5">
          {/* Letter avatar, as in every list's name column: round for an account (a person's), square for the rest. */}
          <span className="mr-1 shrink-0">
            <Avatar name={r.name} size="s" kind={kind === 'accounts' || kind === 'memberships' ? 'person' : 'entity'} />
          </span>
          <span title={r.name} className="min-w-0 truncate text-body-sm-medium text-text-primary">
            {r.name}
          </span>
          {kind === 'accounts' ? <AccountTip account={accountOf(r)} /> : null}
          {kind === 'entitlements' ? <EntitlementTip entitlement={entitlementOf(r)} /> : null}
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
    ...(rich
      ? [
          {
            id: 'risk',
            header: 'Risk Score',
            width: 120,
            value: (r: SyncItem) => riskOf(r),
            render: (r: SyncItem) => <RiskScoreChip score={riskOf(r)} />,
          } satisfies Column<SyncItem>,
        ]
      : []),
  ];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={meta.icon}
      title={meta.title}
      subtitle={
        run
          ? `${run.event} · ${formatDateTime(run.at)} · ${run.trigger === 'manual' ? 'Manual' : 'Auto'}`
          : undefined
      }
      // Wider when the risk score column joins name and detail.
      width={rich ? 680 : 520}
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
            {/* A view switch inside a drawer is a SegmentedControl, not page tabs; the search sits
                under it, narrowing whichever view is open. */}
            <div className="flex flex-col items-start gap-3">
              <SegmentedControl
                variant="view"
                ariaLabel={`${meta.title} changed by this sync`}
                value={group}
                onChange={(v) => setGroup(v as Group)}
                options={[
                  { value: 'unchanged', label: 'All', count: delta.addedItems.length + delta.unchangedItems.length },
                  { value: 'added', label: 'Added', count: delta.added },
                  { value: 'removed', label: 'Removed', count: delta.removed },
                ]}
              />
              <div className="w-full">
                <Input
                  size="sm"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${meta.noun}s e.g. ${meta.example}`}
                  aria-label={`Search ${meta.noun}s`}
                  startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                />
              </div>
            </div>
          </div>
        ) : undefined
      }
    >
      {delta && (
        <DataTable<SyncItem>
          layout="fixed"
          columns={columns}
          rows={shown}
          // Short by construction — one group of one run — so the page-size
          // selector and a "1–2 of 2" range would be more chrome than table.
          paginated={false}
          emptyTitle={q ? `No Matching ${meta.title}` : empty[group].title}
          emptyMessage={q ? `No ${meta.noun}s match "${query.trim()}". Try a different name.` : empty[group].message}
        />
      )}
    </Drawer>
  );
}
