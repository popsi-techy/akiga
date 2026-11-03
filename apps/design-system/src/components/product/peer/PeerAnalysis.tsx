'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import RefreshOutlined from '@mui/icons-material/RefreshOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined';
import { Avatar, Button, DataTable, DirectoryListPage, Drawer, EmptyState, InfoBanner, Input, QuickFilter, StatusChip, Tooltip, useToast, type Column, type FilterGroup } from '@ds/components';
import { RiskScoreChip } from '@/components/product/directory';
import {
  PEER_ATTRIBUTE_LABEL,
  PEER_CLASS,
  PEER_CLASS_ORDER,
  identityPeerStats,
  peerExplanation,
  peerGroupMembers,
  peerGroupsOf,
  syncPeerGroups,
  type PeerAttribute,
  type PeerClass,
  type PeerCriterion,
  type PeerGroup,
  type PeerStat,
} from '@/data/peer-groups';
import { formatDateTime } from '@/lib/datetime';

/** A group's priority: which group leads when a person is in several. Shared by every peer screen. */
export const PEER_PRIORITY: Record<PeerGroup['priority'], { label: string; intent: 'danger' | 'warning' | 'neutral' }> = {
  high: { label: 'High', intent: 'danger' },
  medium: { label: 'Medium', intent: 'warning' },
  low: { label: 'Low', intent: 'neutral' },
};

/** A peer classification: a classification, so no dot (ADR-0022). */
export function PeerClassChip({ peerClass }: { peerClass: PeerClass }) {
  const c = PEER_CLASS[peerClass];
  return <StatusChip intent={c.intent} dot={false} label={c.label} />;
}

/** "Department: Engineering" — what puts someone in the group. */
export function PeerCriteriaChips({ criteria }: { criteria: PeerCriterion[] }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {criteria.map((c) => (
        <StatusChip key={c.attribute} intent="neutral" dot={false} label={`${PEER_ATTRIBUTE_LABEL[c.attribute]}: ${c.value}`} />
      ))}
    </span>
  );
}

/** "1 of 13 · 7.7%" with a thin bar, so shares compare at a glance down the column. */
export function PeerShareCell({ stat }: { stat: PeerStat }) {
  return (
    <span className="block min-w-0">
      <span className="text-body-sm tabular-nums text-text-primary">
        {stat.holders} of {stat.members} <span className="text-text-tertiary">· {stat.share}%</span>
      </span>
      <span className="mt-1 block h-1.5 w-full max-w-[120px] overflow-hidden rounded-pill bg-subtle">
        <span className="block h-full rounded-pill bg-[var(--ds-color-chart-series1)]" style={{ width: `${Math.max(stat.share, 2)}%` }} />
      </span>
    </span>
  );
}

/** The class split of a set of items, as one stacked bar — the shape of a person's access. */
export function PeerClassBar({ stats }: { stats: PeerStat[] }) {
  const total = stats.length || 1;
  const colour: Record<PeerClass, string> = {
    common: 'var(--ds-color-status-success-mark)',
    uncommon: 'var(--ds-color-status-warning-mark)',
    rare: 'var(--ds-color-status-caution-mark)',
    extreme: 'var(--ds-color-status-danger-mark)',
  };
  return (
    <span className="flex h-2 w-full gap-0.5 overflow-hidden rounded-pill" aria-hidden>
      {[...PEER_CLASS_ORDER].reverse().map((c) => {
        const n = stats.filter((s) => s.peerClass === c).length;
        return n ? <span key={c} style={{ width: `${(n / total) * 100}%`, background: colour[c] }} /> : null;
      })}
    </span>
  );
}

export function peerStatColumns(group: PeerGroup, { explain = true }: { explain?: boolean } = {}): Column<PeerStat & { id: string }>[] {
  return [
    {
      id: 'name',
      header: 'Access Item',
      sortable: true,
      width: '24%',
      wrap: true,
      value: (r) => r.name,
      render: (r) => (
        <span className="block min-w-0">
          <span className="block truncate text-body-sm-medium text-text-primary" title={r.name}>
            {r.name}
          </span>
          {r.context ? <span className="block truncate text-caption text-text-secondary">{r.context}</span> : null}
        </span>
      ),
    },
    { id: 'type', header: 'Type', sortable: true, width: 136, value: (r) => r.type, render: (r) => <StatusChip intent="neutral" dot={false} label={r.type} /> },
    { id: 'share', header: 'Peer Share', sortable: true, width: 150, value: (r) => r.share, render: (r) => <PeerShareCell stat={r} /> },
    {
      id: 'class',
      header: 'Classification',
      sortable: true,
      width: 150,
      value: (r) => PEER_CLASS_ORDER.indexOf(r.peerClass),
      render: (r) => <PeerClassChip peerClass={r.peerClass} />,
    },
    {
      id: 'risk',
      header: 'Risk Score',
      sortable: true,
      width: 128,
      value: (r) => r.risk ?? -1,
      render: (r) => (r.risk === undefined ? <span className="text-text-tertiary">—</span> : <RiskScoreChip score={r.risk} />),
    },
    ...(explain
      ? [
          {
            id: 'why',
            header: 'Explanation',
            wrap: true,
            value: (r: PeerStat) => peerExplanation(r, group),
            // In full: the whole point of the column is the sentence.
            render: (r: PeerStat) => <span className="text-body-sm text-text-secondary">{peerExplanation(r, group)}</span>,
          },
        ]
      : []),
  ];
}

/** One labelled fact in the group's summary strip. */
function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 px-5 py-4 first:pl-0 last:pr-0">
      <p className="text-overline uppercase text-text-tertiary">{label}</p>
      <div className="mt-1.5 text-body-sm-strong text-text-primary">{children}</div>
    </div>
  );
}

/**
 * One peer group, measured for one person.
 *
 * A strip of four facts (what defines the group, its size, how much of the person's access is
 * rare in it, how fresh the numbers are), then the person's access, searchable and filtered by
 * class. Each row is one line: what a class means sits in the class chip's tooltip, not in a
 * column of the same sentence repeated down the table.
 */
export function PeerGroupDetail({ identityId, group }: { identityId: string; group: PeerGroup }) {
  const [filter, setFilter] = React.useState<PeerClass | null>(null);
  const [query, setQuery] = React.useState('');
  const stats = identityPeerStats(identityId, group);
  const q = query.trim().toLowerCase();
  const shown = stats.filter(
    (s) =>
      (!filter || s.peerClass === filter) &&
      (!q || s.name.toLowerCase().includes(q) || (s.context ?? '').toLowerCase().includes(q) || s.type.toLowerCase().includes(q)),
  );
  const members = peerGroupMembers(group).length;
  const rare = stats.filter((s) => s.peerClass === 'rare' || s.peerClass === 'extreme').length;

  const columns = peerStatColumns(group, { explain: false }).map((c) =>
    c.id === 'class'
      ? {
          ...c,
          render: (r: PeerStat & { id: string }) => (
            <Tooltip title={peerExplanation(r, group)}>
              <span className="inline-flex">
                <PeerClassChip peerClass={r.peerClass} />
              </span>
            </Tooltip>
          ),
        }
      : c,
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 divide-border-subtle rounded-lg bg-subtle px-5 md:grid-cols-[minmax(0,1.4fr)_auto_auto_auto] md:divide-x">
        <Fact label="Defined By">
          <PeerCriteriaChips criteria={group.criteria} />
        </Fact>
        <Fact label="Members">
          <span className="tabular-nums">{members}</span>
        </Fact>
        <Fact label="Rare Access">
          <span className="tabular-nums">{rare}</span> <span className="text-text-tertiary">of {stats.length}</span>
        </Fact>
        <Fact label="Last Computed">
          <span className="whitespace-nowrap">{formatDateTime(group.lastComputedAt)}</span>
        </Fact>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full max-w-xs">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name e.g. Org Admin"
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
            aria-label="Search access items"
          />
        </div>
        <QuickFilter
          ariaLabel="Filter by classification"
          value={filter}
          onChange={setFilter}
          options={PEER_CLASS_ORDER.map((c) => ({ value: c, label: PEER_CLASS[c].label, count: stats.filter((s) => s.peerClass === c).length }))}
        />
      </div>

      <DataTable
        layout="fixed"
        columns={columns}
        rows={shown.map((s) => ({ ...s, id: s.key }))}
        emptyTitle={q || filter ? 'No Matching Access' : 'Holds No Access'}
        emptyMessage={
          q || filter
            ? 'Nothing this user identity holds matches the search or filter.'
            : 'This user identity holds no access yet, so there is nothing to compare.'
        }
      />
    </div>
  );
}

const NEEDS_REVIEW: PeerClass[] = ['extreme', 'rare'];

type GroupRow = PeerGroup & { members: number; unusual: number; total: number };

/**
 * Peer Analysis, as a tab on a user identity: every peer group the person is in, as a table,
 * highest priority first. A row says how many of the person's access items are rare or an
 * outlier in that group; opening it shows the group in full in a drawer. A table holds two
 * groups or a hundred the same way, which a row of group tabs cannot. Search, filters and
 * Refresh come from the shared list frame (DirectoryListPage), as on every other list.
 */
export function PeerAnalysisTab({ identityId }: { identityId: string }) {
  const toast = useToast();
  const router = useRouter();
  // Bumped by Refresh: the groups are recomputed, so the rows are read again.
  const [version, setVersion] = React.useState(0);
  const [refreshing, setRefreshing] = React.useState(false);
  const groups = React.useMemo(() => peerGroupsOf(identityId), [identityId, version]);
  const [openId, setOpenId] = React.useState<string | null>(null);

  const rows = React.useMemo<GroupRow[]>(
    () =>
      groups.map((g) => {
        const stats = identityPeerStats(identityId, g);
        return {
          ...g,
          members: peerGroupMembers(g).length,
          unusual: stats.filter((s) => NEEDS_REVIEW.includes(s.peerClass)).length,
          total: stats.length,
        };
      }),
    [identityId, groups],
  );
  const open = groups.find((g) => g.id === openId) ?? null;

  if (!groups.length) {
    return (
      <div className="rounded-lg border border-border bg-surface">
        <EmptyState
          icon={<GroupsOutlined />}
          title="Not in Any Peer Group"
          description="No active peer group's criteria match this user identity's department, location, job title or employee type."
        />
      </div>
    );
  }

  const columns: Column<GroupRow>[] = [
    {
      id: 'name',
      header: 'Peer Group',
      sortable: true,
      value: (r) => r.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar name={r.name} size="s" kind="entity" />
          <span className="truncate text-body-sm-strong text-text-primary" title={r.name}>
            {r.name}
          </span>
        </span>
      ),
    },
    { id: 'criteria', header: 'Criteria', width: 220, wrap: true, value: (r) => r.criteria.map((c) => c.value).join(', '), render: (r) => <PeerCriteriaChips criteria={r.criteria} /> },
    {
      id: 'priority',
      header: 'Priority',
      sortable: true,
      width: 112,
      value: (r) => ['high', 'medium', 'low'].indexOf(r.priority),
      render: (r) => <StatusChip intent={PEER_PRIORITY[r.priority].intent} dot={false} label={PEER_PRIORITY[r.priority].label} />,
    },
    { id: 'members', header: 'Members', sortable: true, width: 96, value: (r) => r.members, render: (r) => <span className="tabular-nums">{r.members}</span> },
    {
      id: 'unusual',
      header: 'Rare Access',
      sortable: true,
      width: 120,
      value: (r) => r.unusual,
      render: (r) => (
        <span className="text-body-sm tabular-nums text-text-primary">
          {r.unusual} <span className="text-text-tertiary">of {r.total}</span>
        </span>
      ),
    },
    { id: 'computed', header: 'Last Computed', sortable: true, width: 184, value: (r) => r.lastComputedAt, render: (r) => formatDateTime(r.lastComputedAt) },
    {
      // The row opens the group too; the icon says so, for anyone who would not try a row.
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 88,
      render: (r) => (
        <Tooltip title="View Details">
          <Button variant="tertiary" size="sm" iconOnly aria-label={`View details for ${r.name}`} onClick={() => setOpenId(r.id)}>
            <InfoOutlined sx={{ fontSize: 18 }} />
          </Button>
        </Tooltip>
      ),
    },
  ];

  const attributes = Array.from(new Set(groups.flatMap((g) => g.criteria.map((c) => c.attribute))));
  const filterGroups: FilterGroup[] = [
    {
      id: 'priority',
      label: 'Priority',
      optionHeader: 'Priority',
      options: (['high', 'medium', 'low'] as const).map((p) => ({ id: p, label: PEER_PRIORITY[p].label })),
    },
    {
      id: 'attribute',
      label: 'Criteria',
      optionHeader: 'Attribute',
      options: attributes.map((a: PeerAttribute) => ({ id: a, label: PEER_ATTRIBUTE_LABEL[a] })),
    },
    {
      id: 'rare',
      label: 'Rare Access',
      optionHeader: 'Rare Access',
      options: [
        { id: 'some', label: 'Has rare access' },
        { id: 'none', label: 'No rare access' },
      ],
    },
  ];

  const refresh = () => {
    setRefreshing(true);
    window.setTimeout(() => {
      syncPeerGroups();
      setVersion((v) => v + 1);
      setRefreshing(false);
      toast.success('Peer groups recomputed.');
    }, 900);
  };

  return (
    <>
      <DirectoryListPage<GroupRow>
        hideTitle
        title="Peer Analysis"
        description="The peer groups this user identity belongs to."
        searchPlaceholder="Search by name e.g. New York Office"
        summary={
          <InfoBanner
            tone="info"
            title="Peer Analysis"
            description="Compares this user identity's access with the members of each peer group it belongs to. Access that few peers hold is flagged as rare; open a group to review each item."
          />
        }
        columns={columns}
        rows={rows}
        layout="fixed"
        matches={(r, q) => r.name.toLowerCase().includes(q) || r.criteria.some((c) => c.value.toLowerCase().includes(q))}
        onOpen={setOpenId}
        filterGroups={filterGroups}
        filterMatches={(r, sel) => {
          const pri = sel.priority ?? [];
          const att = sel.attribute ?? [];
          const rare = sel.rare ?? [];
          return (
            (!pri.length || pri.includes(r.priority)) &&
            (!att.length || r.criteria.some((c) => att.includes(c.attribute))) &&
            (!rare.length || rare.includes(r.unusual > 0 ? 'some' : 'none'))
          );
        }}
        emptyTitle="No Peer Groups Found"
        emptyMessage="No peer group matches the search or filters."
        actions={
          <Button
            variant="secondary"
            startIcon={<RefreshOutlined className={refreshing ? 'animate-spin' : undefined} />}
            disabled={refreshing}
            onClick={refresh}
          >
            {refreshing ? 'Refreshing' : 'Refresh'}
          </Button>
        }
      />
      <Drawer
        open={open !== null}
        onClose={() => setOpenId(null)}
        width={960}
        title={open?.name ?? ''}
        subtitle="Compares this user identity's access with the members of the group."
        icon={<GroupsOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        footer={
          open ? (
            <Button
              variant="secondary"
              endIcon={<ArrowForwardOutlined sx={{ fontSize: 16 }} />}
              onClick={() => router.push(`/iga/peer-groups/${open.id}`)}
            >
              Open Peer Group
            </Button>
          ) : null
        }
      >
        {open ? <PeerGroupDetail key={open.id} identityId={identityId} group={open} /> : null}
      </Drawer>
    </>
  );
}
