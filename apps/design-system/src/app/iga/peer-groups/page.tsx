'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import SyncOutlined from '@mui/icons-material/SyncOutlined';
import { Avatar, Button, DirectoryListPage, StatusChip, useToast, type Column } from '@ds/components';
import { listPeerGroups, peerGroupMembers, syncPeerGroups, type PeerGroup } from '@/data/peer-groups';
import { PeerCriteriaChips } from '@/components/product/peer/PeerAnalysis';
import { formatDateTime } from '@/lib/datetime';

const PRIORITY: Record<PeerGroup['priority'], { label: string; intent: 'danger' | 'warning' | 'neutral' }> = {
  high: { label: 'High', intent: 'danger' },
  medium: { label: 'Medium', intent: 'warning' },
  low: { label: 'Low', intent: 'neutral' },
};

/**
 * Peer Groups — people who share attributes, used to judge whether a piece of access is normal
 * for someone. Members follow the criteria, so the list shows what defines each group, how big
 * it is now, and when its numbers were last computed; Sync recomputes them all.
 */
export default function PeerGroupsPage() {
  const router = useRouter();
  const toast = useToast();
  const [rows, setRows] = React.useState<(PeerGroup & { members: number })[]>([]);
  const read = React.useCallback(() => setRows(listPeerGroups().map((g) => ({ ...g, members: peerGroupMembers(g).length }))), []);
  React.useEffect(read, [read]);
  const [syncing, setSyncing] = React.useState(false);

  const columns: Column<PeerGroup & { members: number }>[] = [
    {
      id: 'name',
      header: 'Name',
      sortable: true,
      width: '22%',
      value: (r) => r.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-3">
          <Avatar name={r.name} initials={r.name.charAt(0).toUpperCase()} size="sm" kind="entity" />
          <span className="truncate text-body-sm-medium text-text-primary">{r.name}</span>
        </span>
      ),
    },
    { id: 'criteria', header: 'Criteria', wrap: true, value: (r) => r.criteria.map((c) => c.value).join(' '), render: (r) => <PeerCriteriaChips criteria={r.criteria} /> },
    { id: 'priority', header: 'Priority', sortable: true, width: 104, value: (r) => ['high', 'medium', 'low'].indexOf(r.priority), render: (r) => <StatusChip intent={PRIORITY[r.priority].intent} dot={false} label={PRIORITY[r.priority].label} /> },
    { id: 'members', header: 'Members', sortable: true, width: 104, align: 'right', value: (r) => r.members, render: (r) => <span className="tabular-nums text-text-primary">{r.members}</span> },
    { id: 'status', header: 'Status', sortable: true, width: 104, value: (r) => (r.active ? 'Active' : 'Inactive'), render: (r) => <StatusChip intent={r.active ? 'success' : 'neutral'} label={r.active ? 'Active' : 'Inactive'} /> },
    { id: 'computed', header: 'Last Computed', sortable: true, width: 184, value: (r) => r.lastComputedAt, render: (r) => <span className="text-text-secondary">{formatDateTime(r.lastComputedAt)}</span> },
  ];

  return (
    <DirectoryListPage
      title="Peer Groups"
      description="People who share attributes, and how common each piece of access is among them."
      searchPlaceholder="Search by name e.g. Engineering"
      columns={columns}
      rows={rows}
      layout="fixed"
      hideFilter
      matches={(r, q) => r.name.toLowerCase().includes(q) || r.criteria.some((c) => c.value.toLowerCase().includes(q))}
      onOpen={(id) => router.push(`/iga/peer-groups/${id}`)}
      emptyTitle="No Peer Groups"
      emptyMessage="No peer group has been defined yet."
      actions={
        <Button
          variant="secondary"
          startIcon={<SyncOutlined className={syncing ? 'animate-spin' : undefined} />}
          disabled={syncing}
          onClick={() => {
            setSyncing(true);
            window.setTimeout(() => {
              syncPeerGroups();
              read();
              setSyncing(false);
              toast.success('Peer groups recomputed.');
            }, 900);
          }}
        >
          {syncing ? 'Syncing' : 'Sync'}
        </Button>
      }
    />
  );
}
