'use client';

/**
 * An app account's Effective Access: everything it holds, assigned directly and given through
 * links between entitlements (nested entitlements), with how each one is held and, for linked
 * access, the chain that grants it. The Entitlements tab stays the assigned list; this one answers
 * "what can this account actually do".
 *
 * Above the table, any link the account breaks: an entitlement that requires one it does not hold,
 * or half of a must-be-held-together pair.
 */
import * as React from 'react';
import { useRouter } from 'next/navigation';
import ChevronRight from '@mui/icons-material/ChevronRight';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { Avatar, DataTable, InfoBanner, Input, SegmentedControl, StatusChip, type Column } from '@ds/components';
import { effectiveAccess, linkFindings, type EffectiveEntry } from '@/data/entitlement-links';

type Filter = 'all' | 'direct' | 'link';

export function EffectiveAccessTab({ accountId }: { accountId: string }) {
  const router = useRouter();
  const [filter, setFilter] = React.useState<Filter>('all');
  const [query, setQuery] = React.useState('');
  const entries = React.useMemo(() => effectiveAccess(accountId), [accountId]);
  const findings = React.useMemo(() => linkFindings(accountId), [accountId]);
  const direct = entries.filter((e) => e.how === 'direct').length;
  const q = query.trim().toLowerCase();
  const rows = entries
    .filter((e) => filter === 'all' || e.how === filter)
    .filter((e) => !q || e.path.some((p) => p.name.toLowerCase().includes(q)))
    .map((e) => ({ ...e, id: e.entitlement.id }));

  const columns: Column<EffectiveEntry & { id: string }>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      width: '32%',
      sortable: true,
      value: (r) => r.entitlement.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar name={r.entitlement.name} size="s" kind="entity" />
          <span className="truncate">{r.entitlement.name}</span>
        </span>
      ),
    },
    {
      id: 'how',
      header: 'How Held',
      width: 140,
      sortable: true,
      value: (r) => r.how,
      render: (r) => <StatusChip intent={r.how === 'direct' ? 'neutral' : 'info'} dot={false} label={r.how === 'direct' ? 'Direct' : 'Via Link'} />,
    },
    {
      id: 'via',
      header: 'Granted Via',
      value: (r) => r.path.map((p) => p.name).join(' '),
      render: (r) =>
        r.how === 'direct' ? (
          <span className="text-text-secondary">Assigned directly</span>
        ) : (
          // The chain from the assigned entitlement to this one, minus this one (it is the row).
          <span className="flex min-w-0 items-center gap-0.5 text-text-secondary" title={r.path.map((p) => p.name).join(' › ')}>
            {r.path.slice(0, -1).map((p, i) => (
              <React.Fragment key={p.id}>
                {i > 0 && <ChevronRight sx={{ fontSize: 16 }} className="shrink-0 text-icon-subtle" aria-hidden />}
                <span className="truncate">{p.name}</span>
              </React.Fragment>
            ))}
          </span>
        ),
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <p className="shrink-0 text-body-sm text-text-secondary">
        Everything this account holds: assigned directly, and given through links between entitlements.
      </p>
      {findings.length > 0 && (
        <div className="shrink-0">
          <InfoBanner tone="warning" layout="stacked" title={`Link ${findings.length === 1 ? 'Check' : 'Checks'} Not Met (${findings.length})`} description={findings.join(' ')} />
        </div>
      )}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="w-full max-w-sm">
          <Input
            placeholder="Search by name e.g. PowerUserAccess"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
            aria-label="Search effective access"
          />
        </div>
        <SegmentedControl
          variant="inline"
          ariaLabel="Filter effective access"
          value={filter}
          onChange={(v) => setFilter(v as Filter)}
          options={[
            { value: 'all', label: `All Access (${entries.length})` },
            { value: 'direct', label: `Direct (${direct})` },
            { value: 'link', label: `Via Link (${entries.length - direct})` },
          ]}
        />
      </div>
      <div className="min-h-0 flex-1">
        <DataTable
          layout="fixed"
          fillHeight
          columns={columns}
          rows={rows}
          onRowClick={(r) => router.push(`/iga/directory/entitlements/${r.entitlement.id}`)}
          emptyTitle={entries.length ? 'No Matching Access' : 'No Access'}
          emptyMessage={entries.length ? 'Try a different search or filter.' : 'This account holds no entitlements yet.'}
        />
      </div>
    </div>
  );
}
