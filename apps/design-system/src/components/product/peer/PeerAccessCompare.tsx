'use client';

import * as React from 'react';
import Link from 'next/link';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import { Avatar, DataTable, EmptyState, InfoBanner, Input, SegmentedControl, StatusChip, type Column } from '@ds/components';
import { infoIcon } from '@/components/product/directory/infoIcons';
import {
  PEER_MIN_COHORT,
  accessOf,
  identityPeerStats,
  isSmallCohort,
  peerGroupMembers,
  peerGroupsOf,
  type PeerClass,
  type PeerGroup,
  type PeerStat,
} from '@/data/peer-groups';
import { PeerClassChip, PeerCriteriaChips } from './PeerAnalysis';

const TYPE_ICON: Record<string, React.ReactNode> = {
  Application: infoIcon.application,
  Entitlement: infoIcon.entitlement,
  'Technical Role': infoIcon.technicalRole,
  'Business Role': infoIcon.businessRole,
};

/** The class colours, as the peer chips draw them, for the adoption bar. */
const CLASS_MARK: Record<PeerClass, string> = {
  extreme: 'var(--ds-color-status-danger-mark)',
  rare: 'var(--ds-color-status-caution-mark)',
  uncommon: 'var(--ds-color-status-warning-mark)',
  common: 'var(--ds-color-status-success-mark)',
};

/** An outlier is what a reviewer should look at first: held by fewer than half the group. */
const isOutlier = (s: PeerStat) => s.peerClass === 'extreme' || s.peerClass === 'rare';

export interface PeerGroupView {
  group: PeerGroup;
  /** What this person holds, measured against the group, most unusual first. */
  stats: PeerStat[];
  members: number;
  outliers: number;
  /** Too few members for the percentages to mean much. */
  small: boolean;
}

/**
 * Everything the Risk Analysis tab reads about a person's peer groups: each group with their
 * access measured against it, and the outliers counted once per item across the groups that
 * have enough members to trust. `version` is bumped by Recalculate so it is all read again.
 */
export function usePeerRisk(identityId: string, version: number) {
  return React.useMemo(() => {
    const views: PeerGroupView[] = peerGroupsOf(identityId)
      .map((group) => {
        const stats = identityPeerStats(identityId, group);
        const members = peerGroupMembers(group).length;
        return { group, stats, members, outliers: stats.filter(isOutlier).length, small: isSmallCohort(members) };
      })
      // Groups worth trusting first, then the one this person fits least.
      .sort((a, b) => Number(a.small) - Number(b.small) || b.outliers - a.outliers);

    // Each item once, at its worst class across the confident groups.
    const worst = new Map<string, PeerClass>();
    for (const v of views) {
      if (v.small) continue;
      for (const s of v.stats) {
        if (!isOutlier(s)) continue;
        if (worst.get(s.key) !== 'extreme') worst.set(s.key, s.peerClass);
      }
    }
    const classes = [...worst.values()];
    const computedAt = views.reduce<string | null>((max, v) => (!max || v.group.lastComputedAt > max ? v.group.lastComputedAt : max), null);
    const maxAccessRisk = accessOf(identityId).reduce((m, i) => Math.max(m, i.risk ?? 0), 0);
    return {
      views,
      outliers: worst.size,
      extreme: classes.filter((c) => c === 'extreme').length,
      rare: classes.filter((c) => c === 'rare').length,
      excludedGroups: views.filter((v) => v.small).length,
      computedAt,
      maxAccessRisk,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identityId, version]);
}

/** The page an access item opens, from its key (`app:`, `ent:`, `tr:`, `br:`). */
function itemHref(key: string): string | null {
  const [kind, ...rest] = key.split(':');
  const id = rest.join(':');
  if (!id) return null;
  const base = { app: 'applications', ent: 'entitlements', tr: 'technical-roles', br: 'business-roles' }[kind];
  return base ? `/iga/directory/${base}/${id}` : null;
}

const pct = (n: number) => `${+n.toFixed(1)}%`;

/** "11% · 3/28" with a thin bar, so adoption compares at a glance down the column. */
function AdoptionCell({ stat }: { stat: PeerStat }) {
  return (
    <span className="block min-w-0">
      <span className="block text-body-sm tabular-nums text-text-primary">
        {pct(stat.share)} <span className="text-text-tertiary">· {stat.holders}/{stat.members}</span>
      </span>
      <span className="mt-1 block h-1.5 w-full max-w-[120px] overflow-hidden rounded-pill bg-subtle" aria-hidden>
        <span className="block h-full rounded-pill" style={{ width: `${Math.max(stat.share, 2)}%`, background: CLASS_MARK[stat.peerClass] }} />
      </span>
    </span>
  );
}

type Row = PeerStat & { id: string; note: string };

/**
 * Peer Analysis, master-detail: the person's peer groups to choose from, and their access
 * measured against the one chosen. Side by side where there is room (xl), stacked below that.
 */
export function PeerAccessCompare({ views }: { views: PeerGroupView[] }) {
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  // null = the default for the group: outliers when it has any, everything when it has none.
  const [mode, setMode] = React.useState<'outliers' | 'all' | null>(null);
  const [query, setQuery] = React.useState('');

  if (views.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-surface">
        <EmptyState
          icon={<GroupsOutlined />}
          title="Not in Any Peer Group"
          description="No active peer group's criteria match this user identity's department, location, job title or employee type, so there is no baseline to compare its access with."
        />
      </div>
    );
  }

  const active = views.find((v) => v.group.id === selectedId) ?? views[0];
  const effective = mode ?? (active.outliers > 0 ? 'outliers' : 'all');
  const q = query.trim().toLowerCase();

  // Another group this person is in where the item is the norm: the outlier here may be routine there.
  const noteFor = (s: PeerStat): string => {
    if (s.peerClass === 'common') return '—';
    const elsewhere = views
      .filter((v) => v !== active && v.stats.some((x) => x.key === s.key && x.peerClass === 'common'))
      // A group with enough members to trust leads the note.
      .sort((a, b) => Number(a.small) - Number(b.small));
    if (!elsewhere.length) return '—';
    const first = elsewhere[0];
    const share = first.stats.find((x) => x.key === s.key)?.share ?? 0;
    return `Common in ${first.group.name} (${pct(share)})${first.small ? ' · small group' : ''}${elsewhere.length > 1 ? ` +${elsewhere.length - 1} more` : ''}`;
  };

  const all: Row[] = active.stats.map((s) => ({ ...s, id: s.key, note: noteFor(s) }));
  const rows = all.filter(
    (r) =>
      (effective === 'all' || isOutlier(r)) &&
      (!q || r.name.toLowerCase().includes(q) || r.type.toLowerCase().includes(q) || (r.context ?? '').toLowerCase().includes(q)),
  );

  const columns: Column<Row>[] = [
    {
      id: 'item',
      header: 'Access Item',
      sortable: true,
      wrap: true,
      value: (r) => r.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar name={r.name} size="s" kind="entity" icon={TYPE_ICON[r.type]} />
          <span className="block min-w-0">
            <span className="block truncate text-body-sm-medium text-text-primary" title={r.name}>
              {r.name}
            </span>
            <span className="block truncate text-caption text-text-secondary">
              {r.type}
              {r.context ? ` · ${r.context}` : ''}
            </span>
          </span>
        </span>
      ),
    },
    { id: 'adoption', header: 'Peer Adoption', sortable: true, width: 168, value: (r) => r.share, render: (r) => <AdoptionCell stat={r} /> },
    {
      id: 'note',
      header: 'Cross-Group Note',
      width: 220,
      wrap: true,
      render: (r) =>
        r.note === '—' ? <span className="text-text-tertiary">—</span> : <span className="text-body-sm text-text-secondary">{r.note}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      width: 148,
      value: (r) => ['extreme', 'rare', 'uncommon', 'common'].indexOf(r.peerClass),
      render: (r) => <PeerClassChip peerClass={r.peerClass} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 88,
      align: 'center',
      render: (r) => {
        const href = itemHref(r.key);
        return href ? (
          <Link
            href={href}
            // A new tab, so the identity being reviewed stays open behind it.
            target="_blank"
            rel="noopener noreferrer"
            title={`Open ${r.name}`}
            aria-label={`Open ${r.name} (opens in a new tab)`}
            className="grid h-7 w-7 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            <OpenInNewOutlined sx={{ fontSize: 16 }} />
          </Link>
        ) : null;
      },
    },
  ];

  const emptyOutliers = effective === 'outliers' && !q;

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[288px_minmax(0,1fr)]">
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1" aria-label="Peer groups">
        {views.map((v) => {
          const on = v === active;
          const worst = v.stats.some((s) => s.peerClass === 'extreme');
          return (
            <li key={v.group.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setSelectedId(v.group.id);
                  setMode(null);
                  setQuery('');
                }}
                className={[
                  'flex h-full w-full flex-col gap-2 rounded-lg border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
                  on ? 'border-brand-border bg-surface-selected' : 'border-border bg-surface hover:bg-surface-hover',
                ].join(' ')}
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block truncate text-body-sm-strong text-text-primary" title={v.group.name}>
                      {v.group.name}
                    </span>
                    <span className="block text-caption text-text-secondary">{v.members} members</span>
                  </span>
                  {v.small ? <StatusChip intent="neutral" dot={false} label="Small Group" /> : null}
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-caption text-text-secondary">Defined By</span>
                  <PeerCriteriaChips criteria={v.group.criteria} />
                </span>
                <span>
                  {v.outliers > 0 ? (
                    <StatusChip intent={worst ? 'danger' : 'caution'} dot={false} label={`${v.outliers} ${v.outliers === 1 ? 'Outlier' : 'Outliers'}`} />
                  ) : (
                    <StatusChip intent="success" dot={false} label="No Outliers" />
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <section aria-label={`Access compared with ${active.group.name}`} className="min-w-0 overflow-hidden rounded-lg border border-border bg-surface">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-body-strong text-text-primary">Access vs {active.group.name}</h3>
            <p className="text-caption text-text-secondary">
              {active.stats.length} {active.stats.length === 1 ? 'item' : 'items'} held · {active.members} members in the group
            </p>
          </div>
          <div className="w-full sm:w-[220px]">
            <Input
              size="sm"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search access"
              startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              aria-label="Search access items"
            />
          </div>
          <SegmentedControl
            variant="inline"
            ariaLabel="Which access to show"
            value={effective}
            onChange={setMode}
            options={[
              { value: 'outliers', label: 'Outliers Only', count: active.outliers },
              { value: 'all', label: 'All Access', count: active.stats.length },
            ]}
          />
        </div>

        {active.small ? (
          <div className="px-4 pb-3">
            <InfoBanner
              tone="warning"
              title="Small peer group"
              description={`Only ${active.members} members, fewer than the ${PEER_MIN_COHORT} needed for reliable percentages. These results are indicative and are left out of the outlier count and risk score.`}
            />
          </div>
        ) : null}

        <DataTable<Row>
          framed={false}
          columns={columns}
          rows={rows}
          defaultRowsPerPage={10}
          paginated={rows.length > 10}
          emptyTitle={
            active.stats.length === 0 ? 'No Access to Compare' : emptyOutliers ? 'No Outliers' : 'No Access Found'
          }
          emptyMessage={
            active.stats.length === 0
              ? 'This user identity holds no access to compare with this group.'
              : emptyOutliers
                ? `Every item they hold is held by half or more of ${active.group.name}.`
                : 'No access item matches the search.'
          }
        />
        {emptyOutliers && rows.length === 0 && active.stats.length > 0 ? (
          <p className="flex items-center justify-center gap-1.5 pb-4 text-caption text-text-tertiary">
            <TaskAltOutlined sx={{ fontSize: 14 }} aria-hidden /> Switch to All Access to see all {active.stats.length} items.
          </p>
        ) : null}
      </section>
    </div>
  );
}

export default PeerAccessCompare;
