'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import {
  DataTable,
  FilterButton,
  FilterDrawer,
  IdentityCell,
  Input,
  Tabs,
  countFilterSelection,
  type Column,
  type FilterGroup,
  type FilterSelection,
  type TabItem,
} from '@ds/components';
import { listMyReviews } from '@/data/sod';
import { hasV3Draft, v3ReviewerStatus } from '@/data/sod-resolution-v3-store';
import type { MyReviewRow } from '@/data/sod-types';
import { ReviewerStatusPillV3, AccessConflictPill, REVIEWER_STATUS_META_V3, formatDateTime } from '@/components/product/sod/labels';

/**
 * SoD Resolution V3 — policy-centric list with Active / Accepted Risk / Resolved tabs.
 * Active surfaces open violations; Accepted Risk shows submitted risk acceptances;
 * Resolved shows completed resolutions that carry no accepted risk.
 *
 * The Resolved tab keeps the internal key `history` — renaming it would reach into
 * `AccessConflictPill`'s shared `tab` union in labels.tsx, which V1/V2 also compile
 * against, for no user-visible gain.
 */
export default function SodResolutionV3ListPage() {
  const router = useRouter();
  const [rows, setRows] = React.useState<MyReviewRow[] | null>(null);
  const [search, setSearch] = React.useState('');
  const [tab, setTab] = React.useState<'active' | 'acceptedRisk' | 'history'>('active');
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [selection, setSelection] = React.useState<FilterSelection>({});

  /**
   * Which reviews have unsubmitted V3 work. Snapshotted here with the rows rather
   * than read per row: it is a localStorage parse, and this effect is already the
   * one client-only place that loads the list.
   */
  const [draftIds, setDraftIds] = React.useState<Set<string>>(() => new Set());

  React.useEffect(() => {
    const loaded = listMyReviews();
    setRows(loaded);
    setDraftIds(new Set(loaded.filter((r) => hasV3Draft(r.id)).map((r) => r.id)));
  }, []);

  /** Pending → In Progress → Completed, from the shared rule. */
  const statusOf = (r: MyReviewRow) =>
    v3ReviewerStatus({ submitted: r.reviewerStatus === 'completed', hasDraft: draftIds.has(r.id) });

  const all = rows ?? [];
  const isActive = (r: MyReviewRow) => r.reviewerStatus !== 'completed';
  const isAcceptedRisk = (r: MyReviewRow) => r.reviewerStatus === 'completed' && r.acceptedRiskCount > 0;
  const isHistory = (r: MyReviewRow) => r.reviewerStatus === 'completed' && r.acceptedRiskCount === 0;
  const activeCount = all.filter(isActive).length;
  const acceptedRiskCount = all.filter(isAcceptedRisk).length;
  const historyCount = all.filter(isHistory).length;

  const tabRows = all.filter((r) => {
    if (tab === 'active') return isActive(r);
    if (tab === 'acceptedRisk') return isAcceptedRisk(r);
    return isHistory(r);
  });
  const searched = tabRows.filter(
    (r) =>
      r.userName.toLowerCase().includes(search.trim().toLowerCase()) ||
      r.userEmail.toLowerCase().includes(search.trim().toLowerCase()) ||
      r.policyNames.some((p) => p.toLowerCase().includes(search.trim().toLowerCase())),
  );

  /** User, SoD Policy and Status, offered from the rows on the current tab only. */
  const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b));
  const filterGroups: FilterGroup[] = [
    {
      id: 'user',
      label: 'User',
      options: uniq(tabRows.map((r) => r.userName)).map((n) => ({ id: n, label: n })),
      searchPlaceholder: 'Search users e.g. Emma Clark',
    },
    {
      id: 'policy',
      label: 'SoD Policy',
      options: uniq(tabRows.flatMap((r) => r.policyNames)).map((n) => ({ id: n, label: n })),
      searchPlaceholder: 'Search policies e.g. Finance SoD Policy',
    },
    {
      id: 'status',
      label: 'Status',
      options: (['notStarted', 'inProgress', 'completed'] as const)
        .filter((st) => tabRows.some((r) => statusOf(r) === st))
        .map((st) => ({ id: st, label: REVIEWER_STATUS_META_V3[st].label })),
    },
  ];
  const matches = (r: MyReviewRow, sel: FilterSelection) =>
    (!sel.user?.length || sel.user.includes(r.userName)) &&
    (!sel.policy?.length || r.policyNames.some((p) => sel.policy.includes(p))) &&
    (!sel.status?.length || sel.status.includes(statusOf(r)));
  const filtered = searched.filter((r) => matches(r, selection));

  const tabs: TabItem[] = [
    { value: 'active', label: 'Active', count: activeCount },
    { value: 'acceptedRisk', label: 'Accepted Risk', count: acceptedRiskCount },
    { value: 'history', label: 'Resolved', count: historyCount },
  ];
  const open = (id: string) => router.push(`/iga/reviewer/sod-resolution-v3/${id}`);

  const accessConflictValue = (r: MyReviewRow) => {
    if (tab === 'acceptedRisk') return r.acceptedRiskCount;
    if (tab === 'history') return 0;
    return r.pendingCount;
  };

  const columns: Column<MyReviewRow>[] = [
    {
      id: 'user',
      header: 'User',
      width: 180,
      sortable: true,
      wrap: true,
      value: (r) => r.userName,
      render: (r) => <IdentityCell name={r.userName} email={r.userEmail} />,
    },
    {
      id: 'policy',
      header: 'SoD Policy',
      width: 150,
      render: (r) => (
        <span className="text-text-primary">
          {r.policyNames[0]}
          {r.policyNames.length > 1 && <span className="ml-1 text-text-tertiary">+{r.policyNames.length - 1}</span>}
        </span>
      ),
    },
    {
      id: 'assignee',
      header: 'Assignee',
      width: 180,
      sortable: true,
      wrap: true,
      value: (r) => r.assigneeName ?? '',
      render: (r) =>
        r.assigneeName ? (
          <IdentityCell name={r.assigneeName} email={r.assigneeEmail} />
        ) : (
          <span className="text-text-tertiary">Unassigned</span>
        ),
    },
    {
      id: 'status',
      header: 'Status',
      width: 115,
      sortable: true,
      value: (r) => statusOf(r),
      render: (r) => <ReviewerStatusPillV3 status={statusOf(r)} />,
    },
    {
      id: 'rules',
      header: 'Violated Combinations',
      width: 175,
      sortable: true,
      value: accessConflictValue,
      render: (r) => (
        <AccessConflictPill
          tab={tab}
          pendingCount={r.pendingCount}
          acceptedRiskCount={r.acceptedRiskCount}
        />
      ),
    },
    ...(tab === 'active'
      ? [
          {
            id: 'detected',
            width: 170,
            header: 'Detected At',
            sortable: true,
            value: (r: MyReviewRow) => r.detectedAt,
            render: (r: MyReviewRow) => (
              <span className="whitespace-nowrap text-text-secondary">{formatDateTime(r.detectedAt)}</span>
            ),
          } satisfies Column<MyReviewRow>,
        ]
      : [
          {
            id: 'submitted',
            width: 170,
            header: 'Submitted',
            sortable: true,
            value: (r: MyReviewRow) => r.submittedAt ?? '',
            render: (r: MyReviewRow) => (
              <span className="whitespace-nowrap text-text-secondary">{formatDateTime(r.submittedAt)}</span>
            ),
          } satisfies Column<MyReviewRow>,
        ]),
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="mb-5 shrink-0">
        <h1 className="text-h2 tracking-tight text-text-primary">SoD Policy Violations</h1>
        <p className="mt-1 text-body text-text-secondary">
          Resolve SoD policy violations assigned to you or review resolutions you have already submitted.
        </p>
      </div>

      <div className="mb-4 shrink-0">
        <Tabs items={tabs} value={tab} onChange={(v) => {
            setTab(v as 'active' | 'acceptedRisk' | 'history');
            // Options are built per tab, so a selection from another tab would only hide rows.
            setSelection({});
          }} aria-label="Review Status" />
      </div>

      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
        <div className="w-full max-w-sm">
          <Input
            placeholder="Search by user or policy e.g. Priya Sharma"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        <FilterButton count={countFilterSelection(selection)} onClick={() => setFilterOpen(true)} />
      </div>

      <div className="min-h-0 flex-1">
        <DataTable<MyReviewRow>
          layout="fixed"
          columns={columns}
          rows={filtered}
          loading={rows === null}
          onRowClick={(r) => open(r.id)}
          fillHeight
          defaultRowsPerPage={12}
          rowsPerPageOptions={[12, 24, 48]}
          emptyTitle={
            tab === 'active'
              ? 'No Active Violations'
              : tab === 'acceptedRisk'
                ? 'No Accepted-Risk Resolutions'
                : 'No Resolved Violations'
          }
          emptyMessage={
            tab === 'active'
              ? 'Policy violations assigned to you that are pending or in progress will appear here.'
              : tab === 'acceptedRisk'
                ? 'Resolutions you submitted with accepted residual risk will appear here.'
                : 'Violations you resolved by revoking access will appear here.'
          }
        />
      </div>

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        groups={filterGroups}
        value={selection}
        onApply={setSelection}
        subtitle="Narrow the policy violations list."
        renderStatus={(staged) => `${searched.filter((r) => matches(r, staged)).length} of ${searched.length} violations`}
      />
    </div>
  );
}
