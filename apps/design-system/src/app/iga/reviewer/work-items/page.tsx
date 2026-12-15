'use client';

import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import GavelOutlined from '@mui/icons-material/GavelOutlined';
import {
  Button,
  DataTable,
  FilterButton,
  FilterDrawer,
  Input,
  Tabs,
  useToast,
  type Column,
  type FilterGroup,
  type FilterSelection,
  type TabItem,
  TextAction,
} from '@ds/components';
import { listApplications } from '@/data/directory';
import {
  getOobSettings,
  listOobChanges,
  oobTypeMeta,
  resolveOobChanges,
  retryOobRevert,
  type OobChange,
  type OobResolveInput,
} from '@/data/out-of-band';
import { oobContext } from '@/data/out-of-band-context';
import { formatDateTime } from '@/lib/datetime';
import { riskTier, RISK_TIER_LABEL, type RiskTier } from '@/lib/risk';
import { ApplicationCell } from '@/components/product/directory/appResources';
import { RiskScoreChip } from '@/components/product/directory/RiskScoreChip';
import {
  OobChangeCell,
  OobResourceCell,
  OobStatusChip,
  OutOfBandResolveDrawer,
  oobChangeSummary,
  oobSentence,
} from '@/components/product/directory/OutOfBandResolveDrawer';

/**
 * A reviewer's Work Items: the decisions waiting on them that are not access requests. Today that is
 * out-of-band changes that name reviewers; other kinds can join the same queue without a new page.
 *
 * Pending first, then Completed, as on Review Requests. A row's action opens the same review drawer
 * the application's Reconciliation tab uses, so a decision reads and saves the same in both places.
 */

type Tab = 'pending' | 'completed';

/**
 * Held changes that name reviewers: a governance team or specific user identities set on the change
 * type in the application's detection settings. Changes left to owners and managers only stay on the
 * application's Reconciliation tab. Newest first.
 */
function listWorkItems(): OobChange[] {
  return listApplications()
    .flatMap((a) => {
      const settings = getOobSettings(a.id);
      if (!settings.detection.enabled) return [];
      return listOobChanges(a.id).filter((c) => {
        const rule = settings.notifications[c.type];
        return Boolean(rule && (rule.teamIds.length || rule.userIds.length));
      });
    })
    .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt));
}

/** The entitlement's risk for a grant or revoke; other changes carry none. */
const riskOf = (c: OobChange): number | null => oobContext(c).entitlementRisk;
const RISK_ORDER: RiskTier[] = ['critical', 'high', 'medium', 'low'];

export default function WorkItemsPage() {
  const toast = useToast();
  const [tab, setTab] = React.useState<Tab>('pending');
  const [search, setSearch] = React.useState('');
  const [items, setItems] = React.useState<OobChange[]>([]);
  const [openIds, setOpenIds] = React.useState<string[]>([]);
  const [selected, setSelected] = React.useState<string[]>([]);
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [filters, setFilters] = React.useState<FilterSelection>({});

  const refresh = React.useCallback(() => setItems(listWorkItems()), []);
  React.useEffect(() => refresh(), [refresh]);

  const pending = items.filter((c) => c.status === 'open');
  const completed = items.filter((c) => c.status !== 'open');
  const risk = React.useMemo(() => new Map(items.map((c) => [c.id, riskOf(c)])), [items]);
  const pick = (id: string) => filters[id] ?? [];
  const q = search.trim().toLowerCase();
  const shown = (tab === 'pending' ? pending : completed)
    .filter((c) => pick('application').length === 0 || pick('application').includes(c.applicationId))
    .filter((c) => pick('type').length === 0 || pick('type').includes(c.type))
    .filter((c) => pick('resource').length === 0 || pick('resource').includes(c.accountName ? 'account' : 'entitlement'))
    .filter((c) => {
      if (pick('risk').length === 0) return true;
      const r = risk.get(c.id);
      return pick('risk').includes(r == null ? 'none' : riskTier(r));
    })
    .filter(
      (c) =>
        !q ||
        [c.accountName, c.entitlementName, c.applicationName, oobTypeMeta(c.type).changeLabel, oobChangeSummary(c)].some((v) =>
          v?.toLowerCase().includes(q),
        ),
    );
  const activeFilters = Object.values(filters).reduce((n, v) => n + v.length, 0);
  const uniq = <T,>(xs: T[]) => Array.from(new Set(xs));
  const filterGroups: FilterGroup[] = [
    {
      id: 'application',
      label: 'Application',
      options: uniq(items.map((c) => c.applicationId)).map((id) => ({ id, label: items.find((c) => c.applicationId === id)!.applicationName })),
    },
    { id: 'type', label: 'Change', options: uniq(items.map((c) => c.type)).map((t) => ({ id: t, label: oobTypeMeta(t).changeLabel })) },
    {
      id: 'resource',
      label: 'Affected Resource',
      options: [
        { id: 'account', label: 'Account' },
        { id: 'entitlement', label: 'Entitlement' },
      ],
    },
    {
      id: 'risk',
      label: 'Risk',
      options: [...RISK_ORDER.map((t) => ({ id: t, label: RISK_TIER_LABEL[t] })), { id: 'none', label: 'No Risk Score' }],
    },
  ];

  const tabs: TabItem[] = [
    { value: 'pending', label: 'Pending', count: pending.length },
    { value: 'completed', label: 'Completed', count: completed.length },
  ];

  // What a reviewer scans for, left to right: what it touches, what happened, where, how risky,
  // when. Status only on Completed: every Pending row would say the same thing.
  const columns: Column<OobChange>[] = [
    {
      id: 'resource',
      header: 'Affected Resource',
      width: 280,
      sortable: true,
      value: (c) => c.accountName ?? c.entitlementName ?? '',
      render: (c) => <OobResourceCell change={c} />,
    },
    {
      id: 'change',
      header: 'Change',
      width: 220,
      sortable: true,
      value: (c) => oobTypeMeta(c.type).changeLabel,
      render: (c) => <OobChangeCell change={c} />,
    },
    {
      id: 'entitlement',
      header: 'Entitlement',
      width: 170,
      sortable: true,
      value: (c) => (c.accountName ? c.entitlementName ?? '' : ''),
      // The access an account gained or lost; an entitlement row already names it.
      render: (c) =>
        c.accountName && c.entitlementName ? (
          <span className="block truncate text-body-sm text-text-primary" title={c.entitlementName}>
            {c.entitlementName}
          </span>
        ) : (
          <span className="text-text-tertiary">—</span>
        ),
    },
    {
      id: 'risk',
      header: 'Risk',
      width: 130,
      sortable: true,
      value: (c) => risk.get(c.id) ?? -1,
      render: (c) => {
        const r = risk.get(c.id);
        return r == null ? <span className="text-text-tertiary">—</span> : <RiskScoreChip score={r} />;
      },
    },
    {
      id: 'application',
      header: 'Application',
      width: 170,
      sortable: true,
      value: (c) => c.applicationName,
      render: (c) => <ApplicationCell id={c.applicationId} name={c.applicationName} />,
    },
    {
      id: 'detected',
      header: 'Detected On',
      width: 180,
      sortable: true,
      value: (c) => c.detectedAt,
      render: (c) => <span className="whitespace-nowrap text-text-secondary">{formatDateTime(c.detectedAt)}</span>,
    },
    ...(tab === 'completed'
      ? [
          {
            id: 'status',
            header: 'Status',
            width: 130,
            sortable: true,
            value: (c: OobChange) => c.status,
            render: (c: OobChange) => <OobStatusChip status={c.status} />,
          },
        ]
      : []),
    {
      id: 'actions',
      header: 'Actions',
      width: 96,
      align: 'right',
      render: (c) => (
        // A text action in link blue, as on the Reconciliation tab's table.
        <div className="flex justify-end">
          <TextAction
            ariaLabel={`${c.status === 'open' ? 'Resolve' : 'View'}: ${oobSentence(c)}`}
            onClick={() => setOpenIds([c.id])}
          >
            {c.status === 'open' ? 'Resolve' : 'View'}
          </TextAction>
        </div>
      ),
    },
  ];

  const opened = openIds.flatMap((id) => items.find((c) => c.id === id) ?? []);
  const open = opened.length === 1 ? opened[0] : undefined;

  // Submit & Next opens the next pending change in the list as shown, wrapping to the top.
  const nextAfter = (id: string) => {
    const queue = shown.filter((c) => c.status === 'open');
    const i = queue.findIndex((c) => c.id === id);
    return queue.length > 1 ? queue[(i + 1) % queue.length] : undefined;
  };

  // A bulk decision can span applications: each application's changes are saved in its own store.
  const resolve = (ids: string[], input: OobResolveInput, next?: boolean) => {
    const following = next && open ? nextAfter(open.id) : undefined;
    const byApp = new Map<string, string[]>();
    for (const id of ids) {
      const c = items.find((x) => x.id === id);
      if (c) byApp.set(c.applicationId, [...(byApp.get(c.applicationId) ?? []), id]);
    }
    const done = Array.from(byApp).flatMap(([appId, appIds]) => resolveOobChanges(appId, appIds, input));
    setOpenIds(following ? [following.id] : []);
    setSelected([]);
    refresh();
    const reverting = done.filter((c) => c.status === 'reverting').length;
    toast.success(
      done.length > 1
        ? `${done.length} decisions saved.${reverting ? ` ${reverting} ${reverting === 1 ? 'change is' : 'changes are'} being reverted in the application.` : ''}`
        : reverting
          ? 'Decision saved. The change is being reverted in the application.'
          : 'Decision saved. The change is accepted into IGA.',
    );
  };

  const retry = (c: OobChange) => {
    retryOobRevert(c.applicationId, c.id);
    setOpenIds([]);
    refresh();
    toast.info('Retrying the revert. The change shows as Reverting until it finishes.');
  };

  return (
    <div className="flex h-full flex-col">
      <div className="mb-5 shrink-0">
        <h1 className="text-h2 tracking-tight text-text-primary">Work Items</h1>
        <p className="mt-1 text-body text-text-secondary">Decisions assigned to you outside access requests.</p>
      </div>

      <div className="mb-4 shrink-0">
        <Tabs
          items={tabs}
          value={tab}
          onChange={(v) => {
            setTab(v as Tab);
            setSelected([]);
          }}
          aria-label="Work item status"
        />
      </div>

      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
        <div className="min-w-[200px] max-w-sm flex-1">
          <Input
            aria-label="Search work items"
            placeholder="Search by account or entitlement e.g. bob.smith"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        <FilterButton count={activeFilters} onClick={() => setFilterOpen(true)} />
      </div>

      <div className="min-h-0 flex-1">
        <DataTable<OobChange>
          layout="fixed"
          columns={columns}
          rows={shown}
          fillHeight
          // Bulk decisions on pending changes only; completed ones are read, not decided.
          selectable={tab === 'pending'}
          selectedIds={selected}
          onSelectionChange={setSelected}
          selectionToolbar={
            <Button variant="tertiary" size="sm" startIcon={<GavelOutlined sx={{ fontSize: 16 }} />} onClick={() => setOpenIds(selected)}>
              Resolve ({selected.length})
            </Button>
          }
          emptyTitle={
            q || activeFilters ? 'No Matching Work Items' : tab === 'pending' ? 'No Pending Work Items' : 'No Completed Work Items'
          }
          emptyMessage={
            q || activeFilters
              ? 'Nothing matches this search or filter. Clear them to see every work item.'
              : tab === 'pending'
                ? 'Changes waiting for your decision appear here.'
                : 'Changes you have accepted or reverted appear here.'
          }
        />
      </div>

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        groups={filterGroups}
        value={filters}
        onApply={setFilters}
        subtitle="Narrow the list by the criteria below."
      />

      <OutOfBandResolveDrawer
        open={opened.length > 0}
        changes={opened}
        onClose={() => setOpenIds([])}
        onResolve={resolve}
        onRetry={retry}
        hasNext={Boolean(open && open.status === 'open' && nextAfter(open.id))}
      />
    </div>
  );
}
