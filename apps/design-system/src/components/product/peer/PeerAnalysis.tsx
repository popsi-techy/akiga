'use client';

import * as React from 'react';
import { infoIcon } from '@/components/product/directory/infoIcons';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import RefreshOutlined from '@mui/icons-material/RefreshOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import { OverflowChips, InfoRow, InfoRowGroup, ProgressRing, Avatar, Button, DataTable, DirectoryListPage, Drawer, EmptyState, Input, QuickFilter, StatusChip, Tooltip, useToast, type Column, type FilterGroup } from '@ds/components';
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

/** The attribute each criterion matches on, as the chip's leading icon. */
const CRITERION_ICON: Record<PeerCriterion['attribute'], React.ReactNode> = {
  department: infoIcon.department,
  location: infoIcon.location,
  jobTitle: infoIcon.jobTitle,
  employeeType: infoIcon.type,
};

/**
 * "Location: Pune +1": what puts someone in the group. The first criterion is named with its
 * attribute icon; the rest collapse into +n, listed on hover (DS OverflowChips), so a row
 * never grows with the number of criteria. Pass `max` to name more where there is room.
 */
export function PeerCriteriaChips({ criteria, max = 1 }: { criteria: PeerCriterion[]; max?: number }) {
  return (
    <OverflowChips
      max={max}
      items={criteria.map((c) => ({ ...c, id: c.attribute, name: `${PEER_ATTRIBUTE_LABEL[c.attribute]}: ${c.value}` }))}
      renderItem={(c) => (
        <StatusChip intent="neutral" dot={false} icon={CRITERION_ICON[c.attribute]} label={c.name} />
      )}
    />
  );
}

/** "1 of 13 · 7.7%" with a thin bar, so shares compare at a glance down the column. */
export function PeerShareCell({ stat }: { stat: PeerStat }) {
  return (
    // The share as a small ring beside the count: how many of the group hold it.
    <span className="flex min-w-0 items-center gap-2.5">
      <ProgressRing
        value={stat.holders}
        total={stat.members}
        size={24}
        thickness={3}
        accent="var(--ds-color-chart-series1)"
        className="text-icon-subtle"
      />
      <span className="text-body-sm tabular-nums text-text-primary">
        {stat.holders} of {stat.members} <span className="text-text-tertiary">· {stat.share}%</span>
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

/** One icon per resource type, from the shared set, for the mixed-type Resource column. */
const TYPE_ICON: Record<string, React.ReactNode> = {
  Application: infoIcon.application,
  Entitlement: infoIcon.entitlement,
  'Technical Role': infoIcon.technicalRole,
  'Business Role': infoIcon.businessRole,
};

export function peerStatColumns(group: PeerGroup, { explain = true }: { explain?: boolean } = {}): Column<PeerStat & { id: string }>[] {
  return [
    {
      id: 'name',
      header: 'Resource',
      sortable: true,
      width: '28%',
      wrap: true,
      value: (r) => r.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          {/* Mixed types in one column, so the avatar carries the type icon, not a letter. */}
          <Avatar name={r.name} size="s" kind="entity" icon={TYPE_ICON[r.type]} />
          <span className="block min-w-0">
            <span className="block truncate text-body-sm-medium text-text-primary" title={r.name}>
              {r.name}
            </span>
            {r.context ? <span className="block truncate text-caption text-text-secondary">{r.context}</span> : null}
          </span>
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

/**
 * One peer group, measured for one person.
 *
 * A strip of four facts (what defines the group, its size, how much of the person's access is
 * rare in it, how fresh the numbers are), then the person's access, searchable and filtered by
 * class. Each row is one line: what a class means sits in the class chip's tooltip, not in a
 * column of the same sentence repeated down the table.
 */
export function PeerGroupDetail({
  identityId,
  group,
  fillHeight = false,
}: {
  identityId: string;
  group: PeerGroup;
  /** Let the table take the remaining height and scroll its own body (inside a drawer). */
  fillHeight?: boolean;
}) {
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

  // No Risk Score here: the drawer is about how unusual the access is, not how risky. The
  // explanation gets its own column, one line each, the full sentence on hover.
  // Tighter widths for the drawer: the chips need little room, the explanation needs the most.
  const DRAWER_WIDTH: Record<string, string | number> = { name: '25%', type: 124, share: 132, class: 120 };
  const columns = peerStatColumns(group, { explain: true })
    .filter((c) => c.id !== 'risk')
    .map((c) => (DRAWER_WIDTH[c.id] !== undefined ? { ...c, width: DRAWER_WIDTH[c.id] } : c))
    .map((c) =>
      c.id === 'why'
        ? {
            ...c,
            wrap: false,
            render: (r: PeerStat & { id: string }) => {
              const why = peerExplanation(r, group);
              return (
                <Tooltip title={why}>
                  <span className="block truncate text-body-sm text-text-secondary">{why}</span>
                </Tooltip>
              );
            },
          }
        : c,
    );

  return (
    // Rhythm: 20px between regions (facts, then the list), 12px from the toolbar to its table.
    <div className={['flex flex-col', fillHeight ? 'h-full min-h-0' : ''].join(' ')}>
      {/* The group in four facts: the DS label-and-value rows, two balanced columns. */}
      <div className="mb-5 grid shrink-0 gap-x-8 rounded-lg border border-border px-4 md:grid-cols-2">
        <InfoRowGroup icons={false}>
          <InfoRow label="Defined By" value={<PeerCriteriaChips criteria={group.criteria} max={group.criteria.length} />} valueWrap />
          <InfoRow label="Members" value={members} />
        </InfoRowGroup>
        <InfoRowGroup icons={false}>
          <InfoRow label="Rare Access" value={`${rare} of ${stats.length}`} />
          <InfoRow label="Last Computed" value={formatDateTime(group.lastComputedAt)} />
        </InfoRowGroup>
      </div>

      {/* Search, then the class filters beside it, left-aligned like every list toolbar. */}
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
        <div className="w-full sm:w-[280px]">
          <Input
            size="sm"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name e.g. Org Admin"
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
            aria-label="Search resources"
          />
        </div>
        <QuickFilter
          ariaLabel="Filter by classification"
          value={filter}
          onChange={setFilter}
          options={PEER_CLASS_ORDER.map((c) => ({ value: c, label: PEER_CLASS[c].label, count: stats.filter((s) => s.peerClass === c).length }))}
        />
      </div>

      <div className={fillHeight ? 'min-h-0 flex-1' : ''}>
      <DataTable
        layout="fixed"
        fillHeight={fillHeight}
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
    { id: 'members', header: 'Members', sortable: true, width: 96, value: (r) => r.members, render: (r) => <span className="tabular-nums">{r.members}</span> },
    {
      id: 'unusual',
      header: 'Rare Access',
      sortable: true,
      // Room for the header and its sort arrow; at 120 the arrow truncated to "..".
      width: 140,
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
        columns={columns}
        rows={rows}
        layout="fixed"
        matches={(r, q) => r.name.toLowerCase().includes(q) || r.criteria.some((c) => c.value.toLowerCase().includes(q))}
        onOpen={setOpenId}
        filterGroups={filterGroups}
        filterMatches={(r, sel) => {
          const att = sel.attribute ?? [];
          const rare = sel.rare ?? [];
          return (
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
        disablePadding
        footer={
          open ? (
            <>
              <Button variant="secondary" onClick={() => setOpenId(null)}>
                Close
              </Button>
              <Button
                variant="secondary"
                endIcon={<OpenInNewOutlined sx={{ fontSize: 16 }} />}
                // A new tab, so the identity and this comparison stay where they are.
                onClick={() => window.open(`/iga/peer-groups/${open.id}`, '_blank', 'noopener,noreferrer')}
              >
                Open Peer Group
              </Button>
            </>
          ) : null
        }
      >
        {open ? (
          <div className="flex min-h-0 flex-1 flex-col px-6 py-5">
            <PeerGroupDetail key={open.id} identityId={identityId} group={open} fillHeight />
          </div>
        ) : null}
      </Drawer>
    </>
  );
}
