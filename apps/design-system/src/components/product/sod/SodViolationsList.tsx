'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import CheckCircleOutlineOutlined from '@mui/icons-material/CheckCircleOutlineOutlined';
import {
  Avatar,
  CellActions,
  DataTable,
  EmptyState,
  FacetFilterBar,
  FilterButton,
  FilterDrawer,
  IdentityCell,
  Input,
  QuickFilter,
  Tabs,
  TextAction,
  countFilterSelection,
  useToast,
  type Column,
  type FilterGroup,
  type FilterSelection,
  type TabItem,
} from '@ds/components';
import { assignReviewer, listAllReviewRows, listMyReviews, sodReviewers } from '@/data/sod';
import { AssignReviewerDrawer } from './AssignReviewerDrawer';
import { hasV3Draft, v3ReviewerStatus } from '@/data/sod-resolution-v3-store';
import type { MyReviewRow } from '@/data/sod-types';
import { ReviewerStatusPillV3, AccessConflictPill, formatDateTime } from '@/components/product/sod/labels';

export interface SodViolationsListProps {
  /** `mine`: the signed-in reviewer's queue. `all`: every violation, for administrators. */
  scope: 'mine' | 'all';
  /** Where the list lives; a row opens `${basePath}/${id}`. */
  basePath: string;
  description: string;
  /**
   * `drawer` (default): a search box and a Filter button that opens FilterDrawer.
   * `inline`: no search; the facets sit on the toolbar as a FacetFilterBar. The admin list
   * uses it: its facets already pick users and policies, so a search would be a second way
   * to do the same thing.
   */
  filterLayout?: 'drawer' | 'inline';
}

/**
 * SoD policy violations list with Active / Accepted Risk / Resolved tabs.
 * Active surfaces open violations; Accepted Risk shows submitted risk acceptances;
 * Resolved shows completed resolutions that carry no accepted risk.
 *
 * The Resolved tab keeps the internal key `history` — renaming it would reach into
 * `AccessConflictPill`'s shared `tab` union in labels.tsx, which V1/V2 also compile
 * against, for no user-visible gain.
 */
/** The Reviewer filter's option for violations with no reviewer. */
const UNASSIGNED = '__unassigned__';

/** What each tab holds, said once for the empty state. `mine` is the reviewer's queue. */
const EMPTY_COPY = {
  active: {
    title: 'No Active Violations',
    all: 'Pending and in-progress violations will appear here.',
    mine: 'Violations assigned to you that are pending or in progress will appear here.',
  },
  acceptedRisk: {
    title: 'No Accepted Risk',
    all: 'Violations resolved by accepting the risk will appear here.',
    mine: 'Resolutions you submitted with accepted risk will appear here.',
  },
  history: {
    title: 'No Resolved Violations',
    all: 'Violations resolved by revoking access will appear here.',
    mine: 'Violations you resolved by revoking access will appear here.',
  },
} as const;

export function SodViolationsList({ scope, basePath, description, filterLayout = 'drawer' }: SodViolationsListProps) {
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

  const load = React.useCallback(() => {
    const loaded = scope === 'all' ? listAllReviewRows() : listMyReviews();
    setRows(loaded);
    setDraftIds(new Set(loaded.filter((r) => hasV3Draft(r.id)).map((r) => r.id)));
  }, [scope]);
  React.useEffect(load, [load]);

  // Only administrators route work: the reviewer's own queue shows the assignee read-only.
  const toast = useToast();
  const [pickFor, setPickFor] = React.useState<MyReviewRow | null>(null);
  const confirmPick = (reviewerId: string) => {
    if (!pickFor) return;
    const reviewer = sodReviewers.find((p) => p.id === reviewerId);
    if (!reviewer) return;
    const had = Boolean(pickFor.assigneeId);
    assignReviewer(pickFor.id, reviewer);
    load();
    toast.success(
      had
        ? `${reviewer.name} is now reviewing ${pickFor.userName}'s violation.`
        : `${pickFor.userName}'s violation is assigned to ${reviewer.name}.`,
    );
  };

  /** Pending → In Progress → Completed, from the shared rule. */
  const statusOf = (r: MyReviewRow) =>
    v3ReviewerStatus({ submitted: r.reviewerStatus === 'completed', hasDraft: draftIds.has(r.id) });

  const all = rows ?? [];
  // The review task decides the tab. A revocation the app refused is a provisioning problem,
  // not an open review: it is shown on the violation's page, not here.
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
  const tabEmpty = rows !== null && tabRows.length === 0;
  const searched = tabRows.filter(
    (r) =>
      r.userName.toLowerCase().includes(search.trim().toLowerCase()) ||
      r.userEmail.toLowerCase().includes(search.trim().toLowerCase()) ||
      r.policyNames.some((p) => p.toLowerCase().includes(search.trim().toLowerCase())),
  );

  /** User, SoD Policy and Reviewer, offered from the rows on the current tab only. */
  const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b));
  const filterGroups: FilterGroup[] = [
    {
      id: 'user',
      label: 'User Identity',
      options: uniq(tabRows.map((r) => r.userName)).map((n) => ({
        id: n,
        label: n,
        avatar: 'person' as const,
        description: tabRows.find((r) => r.userName === n)?.userEmail,
      })),
      searchPlaceholder: 'Search user identities e.g. Emma Clark',
    },
    {
      id: 'policy',
      label: 'SoD Policy',
      options: uniq(tabRows.flatMap((r) => r.policyNames)).map((n) => ({ id: n, label: n, avatar: 'entity' as const })),
      searchPlaceholder: 'Search policies e.g. Finance SoD Policy',
    },
    ...(scope === 'all'
      ? [
          {
            id: 'assignee',
            label: 'Reviewer',
            options: [
              // First: violations nobody owns yet, marked by an empty-person disc rather than a
              // letter avatar, so it never reads as a reviewer named "Unassigned".
              ...(tabRows.some((r) => !r.assigneeName)
                ? [
                    {
                      id: UNASSIGNED,
                      label: 'Unassigned',
                      icon: (
                        <span className="grid h-7 w-7 place-items-center rounded-full bg-subtle text-icon">
                          <PersonOffOutlined sx={{ fontSize: 16 }} />
                        </span>
                      ),
                    },
                  ]
                : []),
              ...uniq(tabRows.flatMap((r) => (r.assigneeName ? [r.assigneeName] : []))).map((n) => ({
                id: n,
                label: n,
                avatar: 'person' as const,
                description: sodReviewers.find((p) => p.name === n)?.email,
              })),
            ],
          },
        ]
      : []),
  ];
  const accessConflictValue = (r: MyReviewRow) => {
    if (tab === 'acceptedRisk') return r.acceptedRiskCount;
    if (tab === 'history') return 0;
    return r.pendingCount;
  };
  /** Categories that do not earn a place on the bar: the inline layout's "More Filters" drawer. */
  const comboBucket = (n: number) => (n <= 3 ? '1-3' : n <= 6 ? '4-6' : '7+');
  const moreGroups: FilterGroup[] = [
    {
      id: 'severity',
      label: 'Risk Score',
      options: (['critical', 'high', 'medium', 'low'] as const)
        .filter((sv) => tabRows.some((r) => r.severity === sv))
        .map((sv) => ({ id: sv, label: sv[0].toUpperCase() + sv.slice(1) })),
    },
    {
      id: 'combos',
      label: 'Violated Combinations',
      options: [
        { id: '1-3', label: '1 to 3' },
        { id: '4-6', label: '4 to 6' },
        { id: '7+', label: '7 or More' },
      ].filter((o) => tabRows.some((r) => comboBucket(accessConflictValue(r)) === o.id)),
    },
  ];
  const [more, setMore] = React.useState<FilterSelection>({});
  const [moreOpen, setMoreOpen] = React.useState(false);
  const matches = (r: MyReviewRow, sel: FilterSelection) =>
    (!more.severity?.length || more.severity.includes(r.severity)) &&
    (!more.combos?.length || more.combos.includes(comboBucket(accessConflictValue(r)))) &&
    (!sel.user?.length || sel.user.includes(r.userName)) &&
    (!sel.policy?.length || r.policyNames.some((p) => sel.policy.includes(p))) &&
    (!sel.assignee?.length || sel.assignee.includes(r.assigneeName ?? UNASSIGNED));
  /** Unassigned is a state to act on, not a reviewer to pick: a one-click quick filter (admin only). */
  const [quick, setQuick] = React.useState<'unassigned' | null>(null);
  // Counted against the applied facets too, so the chip's number is the rows it will leave.
  const unassignedCount = searched.filter((r) => !r.assigneeName && matches(r, selection)).length;
  const passesQuick = (r: MyReviewRow) => quick !== 'unassigned' || !r.assigneeName;
  const filtered = searched.filter((r) => matches(r, selection) && passesQuick(r));
  const unassignedChip = (
    <QuickFilter
      ariaLabel="Quick filters"
      value={quick}
      onChange={setQuick}
      options={[{ value: 'unassigned', label: 'Unassigned', count: unassignedCount }]}
    />
  );

  const tabs: TabItem[] = [
    { value: 'active', label: 'Active', count: activeCount },
    { value: 'acceptedRisk', label: 'Accepted Risk', count: acceptedRiskCount },
    { value: 'history', label: 'Resolved', count: historyCount },
  ];
  const open = (id: string) => router.push(`${basePath}/${id}`);


  const columns: Column<MyReviewRow>[] = [
    {
      id: 'user',
      header: 'User Identity',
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
      header: 'Reviewer',
      width: 180,
      sortable: true,
      wrap: true,
      value: (r) => r.assigneeName ?? '',
      // The Workforce Manager cell: the person, a pencil on row hover to change them
      // (ADR-0033), or "+ Assign Reviewer" when nobody owns the violation.
      render: (r) => {
        const person = r.assigneeName ? (
          <span className="inline-flex min-w-0 items-center gap-2">
            <Avatar name={r.assigneeName} size="xs" kind="person" />
            <span className="truncate text-body-sm text-text-primary" title={r.assigneeName}>
              {r.assigneeName}
            </span>
          </span>
        ) : null;
        if (scope !== 'all') return person ?? <span className="text-text-tertiary">—</span>;
        return (
          <div className="flex min-w-0 items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
            {person ? (
              <CellActions
                actions={[
                  {
                    label: 'Change Reviewer',
                    ariaLabel: `Change reviewer for ${r.userName}`,
                    icon: <EditOutlined sx={{ fontSize: 16 }} />,
                    onClick: () => setPickFor(r),
                  },
                ]}
              >
                {person}
              </CellActions>
            ) : (
              <TextAction onClick={() => setPickFor(r)} ariaLabel={`Assign a reviewer to ${r.userName}`} icon={<AddOutlined />}>
                Assign Reviewer
              </TextAction>
            )}
          </div>
        );
      },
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
        <p className="mt-1 text-body text-text-secondary">{description}</p>
      </div>

      <div className="mb-4 shrink-0">
        <Tabs items={tabs} value={tab} onChange={(v) => {
            setTab(v as 'active' | 'acceptedRisk' | 'history');
            // Options are built per tab, so a selection from another tab would only hide rows.
            setSelection({});
            setQuick(null);
            setMore({});
          }} aria-label="Review Status" />
      </div>

      {/* A tab with nothing in it shows only the empty state: filters and column headers over
          zero rows are controls with nothing to act on. A filtered-to-nothing tab keeps them. */}
      {tabEmpty ? (
        <div className="grid min-h-0 flex-1 place-items-center">
          <EmptyState
            size="md"
            icon={tab === 'active' ? <TaskAltOutlined /> : tab === 'acceptedRisk' ? <ShieldOutlined /> : <CheckCircleOutlineOutlined />}
            title={EMPTY_COPY[tab].title}
            description={scope === 'all' ? EMPTY_COPY[tab].all : EMPTY_COPY[tab].mine}
          />
        </div>
      ) : (
      <>
      {filterLayout === 'inline' ? (
        <div className="mb-3 shrink-0">
          <FacetFilterBar
            ariaLabel="Filter violations"
            facets={filterGroups}
            value={selection}
            onChange={setSelection}
            more={<FilterButton label="More Filters" count={countFilterSelection(more)} onClick={() => setMoreOpen(true)} />}
            extraActive={quick !== null || countFilterSelection(more) > 0}
            onClearExtra={() => {
              setQuick(null);
              setMore({});
            }}
          >
            {scope === 'all' ? unassignedChip : null}
          </FacetFilterBar>
        </div>
      ) : (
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
          {scope === 'all' ? unassignedChip : null}
        </div>
      )}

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
          // Only reached when filters leave nothing: an empty tab never renders the table.
          emptyTitle="No Matching Violations"
          emptyMessage="No violation on this tab matches the filters. Clear them to see the rest."
        />
      </div>
      </>
      )}

      <AssignReviewerDrawer violation={pickFor} onClose={() => setPickFor(null)} onAssign={confirmPick} />

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        groups={filterGroups}
        value={selection}
        onApply={setSelection}
        subtitle="Narrow the policy violations list."
        renderStatus={(staged) => `${searched.filter((r) => matches(r, staged)).length} of ${searched.length} violations`}
      />

      <FilterDrawer
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="More Filters"
        groups={moreGroups}
        value={more}
        onApply={setMore}
        subtitle="Narrow the policy violations list further."
      />
    </div>
  );
}
