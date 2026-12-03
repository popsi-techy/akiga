'use client';

import * as React from 'react';
import Link from 'next/link';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import { DataTable, EmptyState, Input, StatusChip, Tooltip, type Column } from '@ds/components';
import { EntityAvatar, type EntityKind } from '@/components/product/directory/EntityAvatar';
import { PEER_CLASS_ORDER, type PeerClass, type PeerStat } from '@/data/peer-groups';
import { itemHref, usePeerRisk } from './PeerAccessCompare';
import { PeerClassChip } from './PeerAnalysis';

/** The access item's kind, so the row carries the same letter avatar as the directory. */
const ENTITY_KIND: Record<string, EntityKind> = {
  Application: 'application',
  Entitlement: 'entitlement',
  'Technical Role': 'technical-role',
  'Business Role': 'business-role',
};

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
 * a column per group with only its rarity chip. The table fills the drawer and scrolls inside
 * that height. The group's own page opens in a new tab from its column header.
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
      <div className="px-6 py-5">
        <EmptyState
          icon={<GroupsOutlined />}
          title="Not in Any Peer Group"
          description="Peer groups form from department, location, job title and employee type."
        />
      </div>
    );
  }

  const q = query.trim().toLowerCase();
  const shown = q
    ? rows.filter((r) => r.name.toLowerCase().includes(q) || r.type.toLowerCase().includes(q) || (r.context ?? '').toLowerCase().includes(q))
    : rows;

  const columns: Column<Row>[] = [
    {
      id: 'access',
      header: 'Access',
      render: (r) => {
        const href = itemHref(r.id);
        return (
          <span className="flex min-w-0 items-center gap-2.5">
            <EntityAvatar kind={ENTITY_KIND[r.type] ?? 'entitlement'} name={r.name} />
            <span className="min-w-0">
              {href ? (
                <Link href={href} className="block truncate text-body-sm-medium text-text-primary hover:underline">
                  {r.name}
                </Link>
              ) : (
                <span className="block truncate text-body-sm-medium text-text-primary">{r.name}</span>
              )}
              {r.context ? <span className="block truncate text-caption text-text-secondary">{r.context}</span> : null}
            </span>
          </span>
        );
      },
    },
    {
      id: 'type',
      header: 'Resource Type',
      width: 148,
      value: (r) => r.type,
      render: (r) => <StatusChip intent="neutral" dot={false} label={r.type} />,
    },
    ...views.map<Column<Row>>((v) => ({
      id: v.group.id,
      header: v.group.name,
      width: 168,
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
        return <PeerClassChip peerClass={s.peerClass} />;
      },
    })),
  ];

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-3 px-6 py-5">
      <div className="w-full shrink-0 sm:w-[280px]">
        <Input
          placeholder="Search by name e.g. Super Admin"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          aria-label="Search access"
        />
      </div>
      {/* The table fills the drawer and scrolls inside it, so the list never grows the panel. */}
      <div className="flex min-h-0 flex-1 flex-col">
        <DataTable<Row>
          layout="fixed"
          fillHeight
          columns={columns}
          rows={shown}
          stickyFirstColumn={false}
          paginated={shown.length > 10}
          emptyTitle="No Matches"
          emptyMessage="Try a different name."
        />
      </div>
    </div>
  );
}

export default PeerAccessMatrix;
