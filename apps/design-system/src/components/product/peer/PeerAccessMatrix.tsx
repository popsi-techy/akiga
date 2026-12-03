'use client';

import * as React from 'react';
import Link from 'next/link';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import { DataTable, EmptyState, Input, Tooltip, type Column } from '@ds/components';
import { PEER_CLASS_ORDER, type PeerClass, type PeerStat } from '@/data/peer-groups';
import { AdoptionCell, TYPE_ICON, itemHref, usePeerRisk } from './PeerAccessCompare';
import { PeerClassChip } from './PeerAnalysis';

interface Row {
  id: string;
  name: string;
  type: string;
  context?: string;
  /** This item measured against each group, by group id. */
  byGroup: Record<string, PeerStat>;
  /** Its most unusual class across the groups, for the sort. */
  worst: PeerClass;
}

/**
 * The person's access, measured against every peer group they belong to: a row per access item,
 * a column per group with its rarity and how many members share it. The group's own page opens
 * in a new tab from its column header, so the reviewer keeps their place here.
 */
export function PeerAccessMatrix({ identityId }: { identityId: string }) {
  const { views } = usePeerRisk(identityId, 0);
  const [query, setQuery] = React.useState('');

  const rows = React.useMemo(() => {
    const map = new Map<string, Row>();
    for (const v of views) {
      for (const s of v.stats) {
        const r = map.get(s.key) ?? { id: s.key, name: s.name, type: s.type, context: s.context, byGroup: {}, worst: 'common' as PeerClass };
        r.byGroup[v.group.id] = s;
        if (PEER_CLASS_ORDER.indexOf(s.peerClass) < PEER_CLASS_ORDER.indexOf(r.worst)) r.worst = s.peerClass;
        map.set(s.key, r);
      }
    }
    return [...map.values()].sort((a, b) => PEER_CLASS_ORDER.indexOf(a.worst) - PEER_CLASS_ORDER.indexOf(b.worst) || a.name.localeCompare(b.name));
  }, [views]);

  if (views.length === 0) {
    return (
      <EmptyState
        icon={<GroupsOutlined />}
        title="Not in Any Peer Group"
        description="Peer groups form from department, location, job title and employee type."
      />
    );
  }

  const q = query.trim().toLowerCase();
  const shown = q ? rows.filter((r) => r.name.toLowerCase().includes(q) || (r.context ?? '').toLowerCase().includes(q)) : rows;

  const columns: Column<Row>[] = [
    {
      id: 'access',
      header: 'Access',
      render: (r) => {
        const href = itemHref(r.id);
        return (
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="shrink-0 text-icon [&>svg]:!h-[18px] [&>svg]:!w-[18px]">{TYPE_ICON[r.type]}</span>
            <span className="min-w-0">
              {href ? (
                <Link href={href} className="block truncate text-body-sm-medium text-text-primary hover:underline">
                  {r.name}
                </Link>
              ) : (
                <span className="block truncate text-body-sm-medium text-text-primary">{r.name}</span>
              )}
              <span className="block truncate text-caption text-text-secondary">{r.context ? `${r.type} · ${r.context}` : r.type}</span>
            </span>
          </span>
        );
      },
    },
    ...views.map<Column<Row>>((v) => ({
      id: v.group.id,
      header: v.group.name,
      width: 230,
      headerAction: (
        <span className="flex min-w-0 items-center gap-1">
          <span className="min-w-0 truncate" title={`${v.group.name} · ${v.members} members`}>
            {v.group.name} ({v.members})
          </span>
          <Tooltip title="Open peer group">
            <a
              href={`/iga/peer-groups/${v.group.id}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${v.group.name} in a new tab`}
              className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              <OpenInNewOutlined sx={{ fontSize: 16 }} />
            </a>
          </Tooltip>
        </span>
      ),
      render: (r) => {
        const s = r.byGroup[v.group.id];
        if (!s) return <span className="text-text-tertiary">—</span>;
        return (
          <span className="flex min-w-0 flex-col items-start gap-1.5">
            <PeerClassChip peerClass={s.peerClass} />
            <AdoptionCell stat={s} />
          </span>
        );
      },
    })),
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="w-full sm:w-[280px]">
        <Input
          placeholder="Search by name e.g. Super Admin"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          aria-label="Search access"
        />
      </div>
      <DataTable<Row>
        layout="fixed"
        columns={columns}
        rows={shown}
        stickyFirstColumn={false}
        paginated={shown.length > 10}
        emptyTitle="No Matches"
        emptyMessage="Try a different name."
      />
    </div>
  );
}

export default PeerAccessMatrix;
