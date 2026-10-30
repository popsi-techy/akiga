'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Avatar, Card, DataTable, IdentityCell, InfoRow, InfoRowGroup, QuickFilter, StatusChip, type Column, type TabItem } from '@ds/components';
import { DetailNotFound, DetailShell, infoIcon } from '@/components/product/directory';
import { PEER_CLASS, PEER_CLASS_ORDER, getPeerGroup, peerGroupMembers, peerGroupStats, type PeerClass } from '@/data/peer-groups';
import { PeerClassBar, PeerCriteriaChips, peerStatColumns } from '@/components/product/peer/PeerAnalysis';
import type { UserIdentityRow } from '@/data/directory';
import { formatDateTime } from '@/lib/datetime';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';

const PRIORITY: Record<string, { label: string; intent: 'danger' | 'warning' | 'neutral' }> = {
  high: { label: 'High', intent: 'danger' },
  medium: { label: 'Medium', intent: 'warning' },
  low: { label: 'Low', intent: 'neutral' },
};

/**
 * One peer group: Overview (what defines it, and the shape of its access), Access Items (every
 * item any member holds, worst first, filterable by class) and Members (who matches now).
 */
export default function PeerGroupDetailPage() {
  const id = String(useParams().id);
  const router = useRouter();
  const [tab, setTab] = React.useState('overview');
  const [filter, setFilter] = React.useState<PeerClass | null>(null);
  const group = getPeerGroup(id);
  useSetBreadcrumbs(group ? [{ label: 'Peer Groups', href: '/iga/peer-groups' }, { label: group.name }] : null);

  if (!group) return <DetailNotFound title="Peer Group Not Found" backHref="/iga/peer-groups" backLabel="Back to Peer Groups" />;

  const members = peerGroupMembers(group);
  const stats = peerGroupStats(group);
  const shown = filter ? stats.filter((s) => s.peerClass === filter) : stats;
  const tabs: TabItem[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'items', label: 'Access Items', count: stats.length },
    { value: 'members', label: 'Members', count: members.length },
  ];
  const memberColumns: Column<UserIdentityRow>[] = [
    { id: 'name', header: 'User Identity', value: (r) => r.name, render: (r) => <IdentityCell name={r.name} email={r.email} /> },
    { id: 'jobTitle', header: 'Job Title', value: (r) => r.jobTitle || '—' },
    { id: 'department', header: 'Department', value: (r) => r.department || '—' },
  ];

  return (
    <DetailShell
      avatar={<Avatar name={group.name} initials={group.name.charAt(0).toUpperCase()} size="md" kind="entity" />}
      title={group.name}
      chips={<StatusChip intent={group.active ? 'success' : 'neutral'} label={group.active ? 'Active' : 'Inactive'} />}
      description="Access is classified by the share of these members who hold it."
      tabs={tabs}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Peer Group Details" padding="none">
            <InfoRowGroup>
              <InfoRow icon={infoIcon.policy} label="Criteria" value={<PeerCriteriaChips criteria={group.criteria} />} valueWrap />
              <InfoRow icon={infoIcon.risk} label="Priority" value={<StatusChip intent={PRIORITY[group.priority].intent} dot={false} label={PRIORITY[group.priority].label} />} />
              <InfoRow icon={infoIcon.people} label="Members" value={members.length} />
              <InfoRow icon={infoIcon.updated} label="Last Computed" value={formatDateTime(group.lastComputedAt)} />
            </InfoRowGroup>
          </Card>
          <Card title="Access by Classification" padding="none">
            <div className="px-5 pt-4">
              <PeerClassBar stats={stats} />
            </div>
            <InfoRowGroup>
              {PEER_CLASS_ORDER.map((c) => (
                <InfoRow
                  key={c}
                  icon={infoIcon.entitlement}
                  label={PEER_CLASS[c].label}
                  value={`${stats.filter((s) => s.peerClass === c).length} ${stats.filter((s) => s.peerClass === c).length === 1 ? 'item' : 'items'}`}
                />
              ))}
            </InfoRowGroup>
          </Card>
        </div>
      )}
      {tab === 'items' && (
        <div className="flex h-full min-h-0 flex-col gap-4">
          <div className="shrink-0">
            <QuickFilter
              ariaLabel="Filter by classification"
              value={filter}
              onChange={setFilter}
              options={PEER_CLASS_ORDER.map((c) => ({ value: c, label: PEER_CLASS[c].label, count: stats.filter((s) => s.peerClass === c).length }))}
            />
          </div>
          <div className="min-h-0 flex-1">
            <DataTable
              fillHeight
              layout="fixed"
              columns={peerStatColumns(group, { explain: false })}
              rows={shown.map((s) => ({ ...s, id: s.key }))}
              emptyTitle="No Access Items"
              emptyMessage={filter ? 'No item in this group falls in this class.' : 'No member of this group holds any access yet.'}
            />
          </div>
        </div>
      )}
      {tab === 'members' && (
        <DataTable
          fillHeight
          columns={memberColumns}
          rows={members}
          onRowClick={(r) => router.push(`/iga/directory/user-identities/${r.id}`)}
          emptyTitle="No Members"
          emptyMessage="No active user identity matches this group's criteria."
        />
      )}
    </DetailShell>
  );
}
