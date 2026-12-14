'use client';

import * as React from 'react';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import RefreshOutlined from '@mui/icons-material/RefreshOutlined';
import WatchLaterOutlined from '@mui/icons-material/WatchLaterOutlined';
import { formatDateTime } from '@/lib/datetime';
import { Avatar, Button, EmptyState, FilterButton, FilterDrawer, Input, ProgressRing, StatusChip, Tooltip, useToast, type FilterGroup, type FilterSelection } from '@ds/components';
import { infoIcon } from '@/components/product/directory/infoIcons';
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
  type PeerGroup,
  type PeerStat,
} from '@/data/peer-groups';
import { PEER_PRIORITY, PeerClassChip, PeerCriteriaChips } from './PeerAnalysis';

const TYPE_ICON: Record<string, React.ReactNode> = {
  Application: infoIcon.application,
  Entitlement: infoIcon.entitlement,
  'Technical Role': infoIcon.technicalRole,
  'Business Role': infoIcon.businessRole,
};

/** Items in a group that need a look: Extreme Outlier and Rare. */
const unusualCount = (stats: PeerStat[]) => stats.filter((x) => x.peerClass === 'extreme' || x.peerClass === 'rare').length;

/** Filters: groups whose access includes a class, and groups defined by an attribute. */
const FILTER_GROUPS: FilterGroup[] = [
  {
    id: 'class',
    label: 'Classification',
    optionHeader: 'Classification',
    options: PEER_CLASS_ORDER.map((c) => ({ id: c, label: PEER_CLASS[c].label })),
  },
  {
    id: 'attribute',
    label: 'Criteria',
    optionHeader: 'Attribute',
    options: (Object.keys(PEER_ATTRIBUTE_LABEL) as PeerAttribute[]).map((a) => ({ id: a, label: PEER_ATTRIBUTE_LABEL[a] })),
  },
];

/**
 * Peer Analysis V2 — every peer group the person is in, as its own list in one card. Each group
 * leads with what defines it, how the person's access splits across the classes and one
 * the person's access, most unusual first, ten rows at a time.
 */
export function PeerAnalysisV2Tab({
  identityId,
  embedded = false,
}: {
  identityId: string;
  /** Inside another tab (Risk Analysis): no scroll region of its own; the page scrolls. */
  embedded?: boolean;
}) {
  const [query, setQuery] = React.useState('');
  const [sel, setSel] = React.useState<FilterSelection>({});
  const [filtering, setFiltering] = React.useState(false);
  const toast = useToast();
  // Bumped by Refresh: the groups are recomputed, so everything is read again.
  const [version, setVersion] = React.useState(0);
  const [refreshing, setRefreshing] = React.useState(false);
  const refresh = () => {
    setRefreshing(true);
    window.setTimeout(() => {
      syncPeerGroups();
      setVersion((v) => v + 1);
      setRefreshing(false);
      toast.success('Peer groups recomputed.');
    }, 900);
  };

  // Most Extreme Outlier and Rare items first: the group this person fits least leads.
  const groups = React.useMemo(
    () =>
      peerGroupsOf(identityId)
        .map((g) => {
          const stats = identityPeerStats(identityId, g);
          return { group: g, stats, members: peerGroupMembers(g).length, unusual: unusualCount(stats) };
        })
        .sort((a, b) => b.unusual - a.unusual),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [identityId, version],
  );

  // The most recent computation across this person's groups.
  const lastUpdated = groups.reduce<string | null>((max, g) => (!max || g.group.lastComputedAt > max ? g.group.lastComputedAt : max), null);
  const q = query.trim().toLowerCase();
  const classes = sel.class ?? [];
  const attributes = sel.attribute ?? [];
  const shown = groups.filter(
    ({ group, stats }) =>
      (!q ||
        group.name.toLowerCase().includes(q) ||
        group.criteria.some((c) => c.value.toLowerCase().includes(q)) ||
        stats.some((st) => st.name.toLowerCase().includes(q))) &&
      (!classes.length || stats.some((st) => classes.includes(st.peerClass))) &&
      (!attributes.length || group.criteria.some((c) => attributes.includes(c.attribute))),
  );
  const activeCount = classes.length + attributes.length;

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

  return (
    <div className={embedded ? 'flex flex-col gap-3' : 'ds-scroll flex h-full min-h-0 flex-col gap-3 overflow-y-auto'}>
      {/* Search, then the filter beside it, left-aligned like every list toolbar. */}
      <div className="flex shrink-0 items-center gap-3">
        <div className="w-full sm:w-[280px]">
          <Input
            size="sm"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name e.g. New York Office"
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
            aria-label="Search peer groups"
          />
        </div>
        <FilterButton count={activeCount} onClick={() => setFiltering(true)} />
        <div className="ml-auto flex items-center gap-4">
          {/* When the groups were last computed: the same clock as LastRunBar, beside the action
              that recomputes them. */}
          {lastUpdated ? (
            <span className="flex items-center gap-1.5 text-caption text-text-secondary">
              <WatchLaterOutlined sx={{ fontSize: 16 }} className="text-icon" aria-hidden />
              Last Updated
              <time dateTime={lastUpdated} className="text-caption-strong tabular-nums text-text-primary">
                {formatDateTime(lastUpdated)}
              </time>
            </span>
          ) : null}
          <Button
            variant="secondary"
            startIcon={<RefreshOutlined className={refreshing ? 'animate-spin' : undefined} />}
            disabled={refreshing}
            onClick={refresh}
          >
            {refreshing ? 'Refreshing' : 'Refresh'}
          </Button>
        </div>
      </div>
      {shown.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            icon={<SearchOutlined />}
            title="No Peer Groups Found"
            description="No peer group matches the search or filters."
          />
        </div>
      ) : null}
      {shown.map((g) => (
        <PeerGroupCard key={g.group.id} group={g.group} stats={g.stats} members={g.members} defaultOpen={false} />
      ))}
      <FilterDrawer
        open={filtering}
        onClose={() => setFiltering(false)}
        groups={FILTER_GROUPS}
        value={sel}
        onApply={setSel}
        title="Filter Peer Groups"
      />
    </div>
  );
}

/** How full the priority ring is, and its colour, per level. */
const PRIORITY_RING: Record<PeerGroup['priority'], { level: number; colour: string }> = {
  high: { level: 3, colour: 'var(--ds-color-status-danger-mark)' },
  medium: { level: 2, colour: 'var(--ds-color-status-warning-mark)' },
  low: { level: 1, colour: 'var(--ds-color-text-tertiary)' },
};

/** Resources a group lists before Show More. */
const ROWS_SHOWN = 10;

function PeerGroupCard({
  group,
  stats,
  members,
  defaultOpen,
}: {
  group: PeerGroup;
  stats: PeerStat[];
  members: number;
  defaultOpen: boolean;
}) {
  // The resources open in place under the group's summary.
  const [open, setOpen] = React.useState(defaultOpen);
  // The first ten resources, then Show More for the rest.
  const [all, setAll] = React.useState(false);
  const shownStats = all ? stats : stats.slice(0, ROWS_SHOWN);
  const bodyId = `peer-${group.id}-resources`;

  return (
    <section aria-label={group.name} className="shrink-0 overflow-hidden rounded-lg border border-border bg-surface">
      <div className="flex items-start gap-4 px-5 py-4">
        <div className="min-w-0 flex-1">
          <h3 className="text-body-sm-strong text-text-primary">
            {group.name} <span className="text-body-sm text-text-tertiary">· {members} members</span>
          </h3>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 text-caption text-text-secondary">Defined By</span>
            <PeerCriteriaChips criteria={group.criteria} max={group.criteria.length} />
            <span aria-hidden className="mx-1 h-4 w-px bg-border" />
            {PEER_CLASS_ORDER.map((c) => {
              const n = stats.filter((s) => s.peerClass === c).length;
              return n ? <StatusChip key={c} intent={PEER_CLASS[c].intent} dot={false} label={`${n} ${PEER_CLASS[c].label}`} /> : null;
            })}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {/* Which group leads when this person is in several: a ring filled by level (High full,
              Medium two thirds, Low one third), with the level in words beside it. */}
          <span className="flex items-center gap-2" aria-label={`${PEER_PRIORITY[group.priority].label} priority`}>
            <ProgressRing
              value={PRIORITY_RING[group.priority].level}
              total={3}
              size={32}
              thickness={3}
              accent={PRIORITY_RING[group.priority].colour}
              className="text-icon-subtle"
            />
            <span className="leading-tight">
              <span className="block text-caption-strong text-text-primary">{PEER_PRIORITY[group.priority].label}</span>
              <span className="block text-caption text-text-tertiary">Priority</span>
            </span>
          </span>
          <Button
            variant="tertiary"
            size="sm"
            iconOnly
            aria-expanded={open}
            aria-controls={bodyId}
            aria-label={open ? `Hide resources for ${group.name}` : `Show resources for ${group.name}`}
            onClick={() => setOpen((o) => !o)}
          >
            <ChevronRightOutlined sx={{ fontSize: 20 }} className={['transition-transform', open ? 'rotate-90' : ''].join(' ')} />
          </Button>
        </div>
      </div>

      {open && (
        <div id={bodyId} className="border-t border-border px-2">
          {stats.length === 0 ? (
            <p className="px-3 py-3 text-body-sm text-text-secondary">This user identity holds no access to compare with this group.</p>
          ) : (
            <ul className="py-1">
              {shownStats.map((s) => {
                return (
                  <li
                    key={s.key}
                    className="grid grid-cols-[minmax(0,1.1fr)_132px_minmax(0,1fr)_120px] items-center gap-4 rounded-md px-3 py-2.5 transition-colors hover:bg-surface-hover"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={s.name} size="s" kind="entity" icon={TYPE_ICON[s.type]} />
                      <span className="truncate text-body-sm-medium text-text-primary" title={s.name}>
                        {s.name}
                      </span>
                      {s.context ? <span className="shrink-0 truncate text-caption text-text-tertiary">{s.context}</span> : null}
                    </span>
                    <span className="justify-self-start">
                      <PeerClassChip peerClass={s.peerClass} />
                    </span>
                    {/* What the class means for a reviewer, one line; the whole sentence on hover. */}
                    <Tooltip title={peerExplanation(s, group)}>
                      <span className="truncate text-body-sm text-text-secondary">{peerExplanation(s, group)}</span>
                    </Tooltip>
                    <span className="text-right text-body-sm tabular-nums text-text-primary">
                      {s.holders} of {s.members} <span className="text-text-tertiary">· {s.share}%</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {stats.length > ROWS_SHOWN && (
            <div className="flex justify-center pb-2">
              <Button
                variant="tertiary"
                size="sm"
                endIcon={<ChevronRightOutlined sx={{ fontSize: 18 }} className={all ? '-rotate-90' : 'rotate-90'} />}
                onClick={() => setAll((a) => !a)}
              >
                {all ? 'Show Less' : `Show More (${stats.length - ROWS_SHOWN})`}
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default PeerAnalysisV2Tab;
