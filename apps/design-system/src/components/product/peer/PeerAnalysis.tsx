'use client';

import * as React from 'react';
import Link from 'next/link';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import { DataTable, EmptyState, QuickFilter, SegmentedControl, StatusChip, type Column } from '@ds/components';
import { RiskScoreChip } from '@/components/product/directory';
import {
  PEER_ATTRIBUTE_LABEL,
  PEER_CLASS,
  PEER_CLASS_ORDER,
  identityPeerStats,
  peerExplanation,
  peerGroupMembers,
  peerGroupsOf,
  type PeerClass,
  type PeerCriterion,
  type PeerGroup,
  type PeerStat,
} from '@/data/peer-groups';
import { formatDateTime } from '@/lib/datetime';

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

/**
 * Peer Analysis, as a tab on a user identity — not a drawer behind a header button.
 *
 * Which group (when a person is in several, by priority), what defines it, then everything the
 * person holds measured against those peers: worst first, a class filter with counts, and the
 * explanation in full. A reviewer reads one line per item: how many peers hold it.
 */
export function PeerAnalysisTab({ identityId }: { identityId: string }) {
  const groups = peerGroupsOf(identityId);
  const [groupId, setGroupId] = React.useState(groups[0]?.id ?? '');
  const [filter, setFilter] = React.useState<PeerClass | null>(null);
  const group = groups.find((g) => g.id === groupId) ?? groups[0];

  if (!group) {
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

  const stats = identityPeerStats(identityId, group);
  const shown = filter ? stats.filter((s) => s.peerClass === filter) : stats;
  const members = peerGroupMembers(group).length;

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      {groups.length > 1 ? (
        <div className="shrink-0">
          <SegmentedControl
            variant="view"
            ariaLabel="Peer group"
            value={group.id}
            onChange={(v) => {
              setGroupId(v);
              setFilter(null);
            }}
            options={groups.map((g) => ({ value: g.id, label: g.name }))}
          />
        </div>
      ) : null}

      {/* The group in one strip: what defines it, how big it is, how fresh the numbers are. */}
      <div className="grid shrink-0 gap-4 rounded-lg border border-border bg-surface px-5 py-4 md:grid-cols-[minmax(0,2fr)_auto_auto_auto] md:items-center">
        <div className="min-w-0">
          <p className="text-caption text-text-tertiary">Criteria</p>
          <div className="mt-1">
            <PeerCriteriaChips criteria={group.criteria} />
          </div>
        </div>
        <div>
          <p className="text-caption text-text-tertiary">Members</p>
          <p className="mt-1 text-body-sm-medium tabular-nums text-text-primary">{members}</p>
        </div>
        <div>
          <p className="text-caption text-text-tertiary">Last Computed</p>
          <p className="mt-1 text-body-sm text-text-primary">{formatDateTime(group.lastComputedAt)}</p>
        </div>
        <Link
          href={`/iga/peer-groups/${group.id}`}
          className="justify-self-start rounded-sm text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle md:justify-self-end"
        >
          Open Peer Group
        </Link>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <QuickFilter
          ariaLabel="Filter by classification"
          value={filter}
          onChange={setFilter}
          options={PEER_CLASS_ORDER.map((c) => ({ value: c, label: PEER_CLASS[c].label, count: stats.filter((s) => s.peerClass === c).length }))}
        />
        <div className="w-full max-w-[240px]">
          <PeerClassBar stats={stats} />
        </div>
      </div>

      <div className="min-h-0 flex-1">
        <DataTable
          fillHeight
          layout="fixed"
          columns={peerStatColumns(group)}
          rows={shown.map((s) => ({ ...s, id: s.key }))}
          emptyTitle={filter ? `No ${PEER_CLASS[filter].label} Access` : 'Holds No Access'}
          emptyMessage={filter ? 'Nothing this person holds falls in this class for the selected group.' : 'This user identity holds no access yet, so there is nothing to compare.'}
        />
      </div>
    </div>
  );
}
