'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import CheckOutlined from '@mui/icons-material/CheckOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import SyncOutlined from '@mui/icons-material/Sync';
import {
  Avatar,
  Button,
  DataTable,
  FilterButton,
  FilterDrawer,
  IdentityCell,
  InfoBanner,
  Input,
  Menu,
  Meter,
  StatusChip,
  Tabs,
  useToast,
  type Column,
  type FilterGroup,
  type FilterSelection,
} from '@ds/components';
import { ApplicationCell, ApplicationIcon } from '@/components/product/directory/appResources';
import { RiskScoreChip } from '@/components/product/directory/RiskScoreChip';
import { getCertification, type Certification } from '@/data/certifications';
import { listUserIdentities } from '@/data/directory';
import { decideItems, reviewState, type OwnerDecision } from '@/data/entitlement-owner-review';
import { listReviews } from '@/data/sod';
import {
  REVIEW_TYPES,
  decisionOf,
  progressOf,
  settledBy,
  summaryOf,
  unitOf,
  unitsOfRole,
  type AccessItem,
  type Decisions,
  type UserAccess,
} from '@/data/user-access-items';
import { managerReview, verificationOf, type DirectReport } from '@/data/user-manager-review';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDateTime } from '@/lib/datetime';
import { AccessReviewDrawer } from './AccessReviewDrawer';
import { Decided, TYPE_ICON, countOf, pathLabel, typeLabel } from './accessReviewParts';
import { ACCESS_DECISIONS, CONDITIONAL_DECISIONS, DECISION_LABEL, DecisionChip, EMPTY_DRAFT, type DecisionDraft } from './ReviewParts';
import { ReviewLoading, ReviewNotFound, useReviewExtension } from './ReviewShell';

type View = 'all' | 'to-review' | 'reviewed' | 'outcome';

const isOpen = (access: UserAccess, d: Decisions) => (i: AccessItem) => i.decidable && !decisionOf(access, i, d);

/** The applications an item reaches: its own, or every one a role grants access in. */
function applicationsOf(access: UserAccess, item: AccessItem): { id: string; name: string }[] {
  if (!item.roleId) return item.applicationId ? [{ id: item.applicationId, name: item.applicationName ?? '' }] : [];
  return [...new Map(unitsOfRole(access, item.roleId).map((u) => [u.applicationId, { id: u.applicationId, name: u.applicationName }])).values()];
}

/** The one fact that helps decide, under the name. */
function factOf(access: UserAccess, item: AccessItem): string {
  if (item.roleId) return `Grants ${countOf(unitsOfRole(access, item.roleId).length, 'entitlement')}`;
  if (item.inactiveDays != null) return item.inactiveDays >= 90 ? `Unused for ${countOf(item.inactiveDays, 'day')}` : 'Used in the last 90 days';
  const others = item.type === 'entitlement' ? (unitOf(access, item)?.paths ?? []).filter((p) => p.kind !== 'direct' && !p.ended) : [];
  if (others.length) return `Also granted by ${others.length === 1 ? others[0].sourceName : `${others.length} roles`}`;
  return item.description;
}

/**
 * One direct report's access in one table: roles, accounts, entitlements and licenses, one row each,
 * so it reads the same at 8 items or 800 (PDR-0015). Approve is one click on the row. Everything that
 * needs more (a reason, a date, a person, or the detail behind the access) opens in one drawer. What a
 * decision does follows PDR-0010.
 */
export function UserAccessReview({ campaignId, identityId }: { campaignId: string; identityId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [campaign, setCampaign] = React.useState<Certification | null | undefined>(undefined);
  const [reports, setReports] = React.useState<DirectReport[]>([]);
  const [managerId, setManagerId] = React.useState('');
  const [state, setState] = React.useState<ReturnType<typeof reviewState>>({ decisions: {} });
  const [view, setView] = React.useState<View>('all');
  /**
   * The decisions as they were when this list was last opened or narrowed. Rows are placed by these, so
   * a row just decided keeps its place and the next click does not land on a different one.
   */
  const [placed, setPlaced] = React.useState<Decisions>({});
  const [search, setSearch] = React.useState('');
  const [filters, setFilters] = React.useState<FilterSelection>({});
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [selected, setSelected] = React.useState<string[]>([]);
  /** The items open in the drawer, and the decision being made on them. */
  const [opened, setOpened] = React.useState<{ ids: string[]; draft: DecisionDraft } | null>(null);
  const { extraDays } = useReviewExtension(campaignId);

  // Store-backed: read after mount.
  React.useEffect(() => {
    const c = getCertification(campaignId);
    if (c) {
      const review = managerReview(c);
      const verified = verificationOf(c.id);
      const s = reviewState(c.id);
      setReports((review?.reports ?? []).filter((r) => verified[r.identity.id] === 'mine'));
      setManagerId(review?.managerId ?? '');
      setState(s);
      setPlaced({ ...s.decisions });
    }
    setCampaign(c);
  }, [campaignId, identityId]);

  const report = reports.find((r) => r.identity.id === identityId);
  useSetBreadcrumbs([
    { label: 'Access Certification', href: '/iga/reviewer/access-certification' },
    { label: campaign?.name ?? 'Review', href: `/iga/reviewer/access-certification/${campaignId}` },
    { label: report?.identity.name ?? 'User Identity' },
  ]);

  if (campaign === undefined) return <ReviewLoading />;
  if (!campaign || !report) return <ReviewNotFound />;

  const { identity, access } = report;
  const { decisions } = state;
  const locked = Boolean(state.submittedAt);
  const progress = progressOf(access, decisions);
  const complete = progress.reviewed === progress.total;
  const conflict = listReviews().some((r) => r.userName === identity.name && r.status !== 'completed');
  const campaignEnd = new Date(Date.parse(campaign.createdOn) + (campaign.timeline.reviewDurationDays + extraDays) * 86400000).toISOString();
  const people = listUserIdentities()
    .filter((u) => u.kind === 'internal' && u.id !== managerId && u.id !== identity.id)
    .map((u) => ({ id: u.id, name: u.name, email: u.email }));
  const listHref = `/iga/reviewer/access-certification/${campaignId}`;
  // The next person with something left, after this one first.
  const at = reports.indexOf(report);
  const nextReport = [...reports.slice(at + 1), ...reports.slice(0, at)].find((r) => r.access.items.some(isOpen(r.access, decisions)));

  const items = access.items.filter((i) => i.decidable);

  /** Places the rows again, for a new view, search or filter. */
  const replace = () => {
    setPlaced({ ...decisions });
    setSelected([]);
  };
  const show = (next: View) => {
    setView(next);
    replace();
  };

  const q = search.trim().toLowerCase();
  const active = Object.values(filters).reduce((n, v) => n + v.length, 0);
  const picked = (id: string) => filters[id] ?? [];
  const wasOpen = isOpen(access, placed);
  const rows = items
    .filter((i) => view === 'all' || wasOpen(i) === (view === 'to-review'))
    .filter((i) => !picked('type').length || picked('type').includes(i.type))
    .filter((i) => !picked('application').length || applicationsOf(access, i).some((a) => picked('application').includes(a.id)))
    .filter((i) => {
      if (!q) return true;
      // A role is also found by what it grants, since that access has no row of its own.
      const granted = i.roleId ? unitsOfRole(access, i.roleId).map((u) => u.name) : [];
      return [i.name, typeLabel(i.type), ...applicationsOf(access, i).map((a) => a.name), ...granted].join(' ').toLowerCase().includes(q);
    })
    // What is left comes first; the data's own order (roles, then by application) holds within each part.
    .sort((a, b) => Number(wasOpen(b)) - Number(wasOpen(a)));

  const decide = (ids: string[], d: DecisionDraft) => {
    if (!d.decision) return;
    const s = decideItems(campaign.id, ids, d.decision, d.justification.trim(), people.find((p) => p.id === d.reassignTo), d.validUntil);
    setState({ ...s });
    setOpened(null);
    setSelected([]);
    if (ids.length > 1) toast.success(`${ids.length} items ${DECISION_LABEL[d.decision].toLowerCase()}.`);
    // The last decision leads to what they add up to; changing an earlier one leaves the reader where they are.
    const now = progressOf(access, s.decisions);
    if (!complete && now.reviewed === now.total) {
      setView('outcome');
      setPlaced({ ...s.decisions });
    }
  };

  /** Opens the drawer on these items, on a decision or on the one already made. */
  const open = (ids: string[], decision?: OwnerDecision) => {
    const saved = ids.length === 1 ? decisions[ids[0]] : undefined;
    const same = saved && (!decision || saved.decision === decision);
    setOpened({
      ids,
      draft: {
        ...EMPTY_DRAFT,
        decision: decision ?? saved?.decision ?? '',
        ...(same ? { justification: saved.comment ?? '', reassignTo: saved.reassignedTo?.id ?? '', validUntil: saved.validUntil ?? '' } : {}),
      },
    });
  };

  const columns: Column<AccessItem>[] = [
    {
      id: 'name',
      header: 'Access',
      width: 264,
      sortable: true,
      wrap: true,
      value: (i) => i.name,
      render: (i) => (
        <button type="button" onClick={() => open([i.id])} className="ds-row-link block w-full min-w-0 text-left">
          <IdentityCell kind="entity" name={i.name} email={factOf(access, i)} />
        </button>
      ),
    },
    { id: 'type', header: 'Type', width: 132, sortable: true, value: (i) => typeLabel(i.type) },
    {
      id: 'application',
      header: 'Application',
      width: 144,
      sortable: true,
      value: (i) => applicationsOf(access, i).map((a) => a.name).join(', '),
      render: (i) => {
        const apps = applicationsOf(access, i);
        return apps.length === 1 ? <ApplicationCell id={apps[0].id} name={apps[0].name} /> : countOf(apps.length, 'application');
      },
    },
    {
      id: 'risk',
      header: 'Risk Score',
      width: 120,
      sortable: true,
      value: (i) => i.risk ?? -1,
      render: (i) => (i.risk != null ? <RiskScoreChip score={i.risk} /> : '—'),
    },
    {
      id: 'decision',
      header: 'Decision',
      width: 252,
      wrap: true,
      render: (i) => {
        const decision = decisionOf(access, i, decisions);
        if (settledBy(access, i, decisions)) return <span className="text-text-secondary">Removed with the account</span>;
        if (decision) return <Decided chip={<DecisionChip decision={decision} />} what={i.name} onChange={locked ? undefined : () => open([i.id])} />;
        if (locked) return <DecisionChip />;
        return (
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              startIcon={<CheckOutlined />}
              aria-label={`Approve ${i.name}`}
              onClick={() => decide([i.id], { ...EMPTY_DRAFT, decision: 'approve' })}
            >
              Approve
            </Button>
            <Button variant="secondary" size="sm" startIcon={<CloseOutlined />} aria-label={`Reject ${i.name}`} onClick={() => open([i.id], 'reject')}>
              Reject
            </Button>
            <Menu
              ariaLabel={`More decisions for ${i.name}`}
              items={[
                ...(campaign.outcome.conditionalCertification
                  ? [{ label: 'Approve Until a Date', icon: <CalendarTodayOutlined />, onClick: () => open([i.id], 'conditional') }]
                  : []),
                { label: 'Reassign', icon: <SyncOutlined />, onClick: () => open([i.id], 'reassign') },
              ]}
            />
          </div>
        );
      },
    },
  ];

  const apps = new Map(items.flatMap((i) => applicationsOf(access, i)).map((a) => [a.id, a.name]));
  const filterGroups: FilterGroup[] = [
    {
      id: 'application',
      label: 'Application',
      searchPlaceholder: 'Search applications',
      options: [...apps].map(([id, name]) => ({ id, label: name, icon: <ApplicationIcon id={id} name={name} size={18} /> })),
    },
    {
      id: 'type',
      label: 'Type',
      searchPlaceholder: 'Search types',
      options: REVIEW_TYPES.filter((t) => items.some((i) => i.type === t.id)).map((t) => ({ id: t.id, label: t.label, icon: TYPE_ICON[t.id] })),
    },
  ];

  const openedItems = items.filter((i) => opened?.ids.includes(i.id));
  const narrowed = Boolean(q || active);

  return (
    <div className="ds-bleed-x -my-6 flex h-[calc(100%+3rem)] flex-col bg-canvas">
      <div className="ds-gutter-x-tight flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-border py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={identity.name} size="md" kind="person" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-h3 text-text-primary">{identity.name}</h1>
              {conflict && <StatusChip intent="danger" label="Open SoD Violation" />}
              {locked && <StatusChip intent="success" label="Locked" />}
            </div>
            <p className="mt-px truncate text-body-sm text-text-secondary">
              {[identity.email, identity.jobTitle, identity.department].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-5">
          <div className="w-[200px]">
            <Meter
              size="sm"
              tone={complete ? 'success' : 'brand'}
              value={progress.reviewed}
              max={Math.max(progress.total, 1)}
              label={`${progress.reviewed} of ${progress.total} items reviewed`}
            />
          </div>
          {complete && (
            <Button endIcon={<ChevronRight />} onClick={() => router.push(nextReport && !locked ? `${listHref}/${nextReport.identity.id}` : listHref)}>
              {nextReport && !locked ? `Next: ${nextReport.identity.name}` : 'Back to User Identities'}
            </Button>
          )}
        </div>
      </div>

      <div className="ds-gutter-x-tight flex min-h-0 flex-1 flex-col pb-4 pt-3">
        {locked && (
          <div className="mb-3 shrink-0">
            <InfoBanner tone="success" description={`Locked ${formatDateTime(state.submittedAt as string)}. The decisions can no longer be changed.`} />
          </div>
        )}
        <div className="mb-4 shrink-0">
          <Tabs
            aria-label="Access review status"
            value={view}
            onChange={(v) => show(v as View)}
            items={[
              { value: 'all', label: 'All', count: progress.total },
              { value: 'to-review', label: 'To Review', count: progress.total - progress.reviewed },
              { value: 'reviewed', label: 'Reviewed', count: progress.reviewed },
              { value: 'outcome', label: 'Outcome' },
            ]}
          />
        </div>

        {view === 'outcome' ? (
          <Outcome access={access} decisions={decisions} name={identity.name} onReview={() => show('to-review')} />
        ) : (
          <>
            <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
              <div className="min-w-[200px] max-w-sm flex-1">
                <Input
                  aria-label="Search Access"
                  placeholder="Search by access or application e.g. GitHub"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    replace();
                  }}
                  startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                />
              </div>
              <FilterButton count={active} onClick={() => setFilterOpen(true)} />
            </div>
            <div className="min-h-0 flex-1">
              <DataTable<AccessItem>
                // A new view, search or filter starts on the first page.
                key={`${view}:${q}:${JSON.stringify(filters)}`}
                columns={columns}
                rows={rows}
                fillHeight
                // On a narrow window the middle columns scroll; the decision stays in reach.
                stickyLastColumn
                defaultRowsPerPage={25}
                selectable={campaign.outcome.bulkAction && !locked}
                selectedIds={selected}
                onSelectionChange={setSelected}
                rowSelectDisabledReason={(i) => (settledBy(access, i, decisions) ? 'Removed with the account' : undefined)}
                selectionToolbar={
                  <>
                    <Button
                      variant="tertiary"
                      size="sm"
                      startIcon={<CheckOutlined />}
                      onClick={() => decide(selected, { ...EMPTY_DRAFT, decision: 'approve' })}
                    >
                      Approve
                    </Button>
                    <Button variant="tertiary" size="sm" startIcon={<CloseOutlined />} onClick={() => open(selected, 'reject')}>
                      Reject
                    </Button>
                    <Button variant="tertiary" size="sm" startIcon={<SyncOutlined />} onClick={() => open(selected, 'reassign')}>
                      Reassign
                    </Button>
                  </>
                }
                emptyTitle={narrowed ? 'No Matching Access' : view === 'to-review' ? 'Nothing Left to Review' : 'Nothing Reviewed Yet'}
                emptyMessage={
                  narrowed
                    ? 'Nothing matches this search or filter. Clear them to see everything.'
                    : view === 'to-review'
                      ? `Every item ${identity.name} holds has a decision.`
                      : 'Items appear here once you decide on them.'
                }
              />
            </div>
          </>
        )}
      </div>

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        groups={filterGroups}
        value={filters}
        onApply={(next) => {
          setFilters(next);
          replace();
        }}
        subtitle="Narrow the list by the criteria below."
      />

      {opened && openedItems.length > 0 && (
        <AccessReviewDrawer
          access={access}
          items={openedItems}
          decisions={decisions}
          draft={opened.draft}
          locked={locked}
          options={campaign.outcome.conditionalCertification ? CONDITIONAL_DECISIONS : ACCESS_DECISIONS}
          people={people}
          campaignEnd={campaignEnd}
          onDraft={(draft) => setOpened((o) => o && { ...o, draft })}
          onSubmit={() => decide(opened.ids, opened.draft)}
          onClose={() => setOpened(null)}
          onOpenRole={(roleId) => {
            const role = items.find((i) => i.roleId === roleId);
            if (role) open([role.id], 'reject');
          }}
        />
      )}
    </div>
  );
}

interface OutcomeRow {
  id: string;
  name: string;
  type: AccessItem['type'];
  application: string;
  /** Set when the access stays although it was rejected: what still grants it. */
  through?: string;
}

const OUTCOME_COLUMNS: Column<OutcomeRow>[] = [
  { id: 'name', header: 'Access', sortable: true, wrap: true, value: (r) => r.name, render: (r) => <IdentityCell kind="entity" name={r.name} /> },
  { id: 'type', header: 'Type', width: 160, sortable: true, value: (r) => typeLabel(r.type) },
  { id: 'application', header: 'Application', width: 200, sortable: true, value: (r) => r.application || '—' },
  {
    id: 'result',
    header: 'Result',
    width: 340,
    sortable: true,
    value: (r) => (r.through ? `Stays through ${r.through}` : 'Removed'),
    render: (r) =>
      r.through ? (
        <span className="flex min-w-0 items-center gap-2">
          <StatusChip intent="warning" label="Stays" />
          <span className="truncate text-text-secondary">{`Through ${r.through}`}</span>
        </span>
      ) : (
        <StatusChip intent="danger" label="Removed" />
      ),
  },
];

/** The decisions added up, so a rejection that another role undoes is seen before the review is locked. */
function Outcome({ access, decisions, name, onReview }: { access: UserAccess; decisions: Decisions; name: string; onReview: () => void }) {
  const s = summaryOf(access, decisions);
  // What was rejected but stays comes first: it is the one that may need another decision.
  const rows: OutcomeRow[] = [
    ...s.stays.map((r) => ({ id: r.id, name: r.name, type: r.type, application: r.applicationName ?? '', through: pathLabel(r.through) })),
    ...s.removed.map((r) => ({ id: r.id, name: r.name, type: r.type, application: r.applicationName ?? '' })),
  ];
  const left = s.pending.length;
  return (
    <>
      <p className="mb-3 shrink-0 text-body-sm text-text-primary">
        {left
          ? `${countOf(left, 'item')} left to review. This is the outcome so far.`
          : s.removed.length
            ? `${name} keeps ${countOf(s.kept + s.stays.length, 'item')} and loses ${s.removed.length}.`
            : `${name} keeps everything.`}
      </p>
      <div className="min-h-0 flex-1">
        <DataTable<OutcomeRow>
          columns={OUTCOME_COLUMNS}
          rows={rows}
          fillHeight
          defaultRowsPerPage={25}
          emptyTitle="Nothing Is Removed"
          emptyMessage={left ? 'Access you reject appears here, with what it changes.' : `${name} keeps all of this access.`}
          emptyAction={
            left ? (
              <Button variant="secondary" size="sm" onClick={onReview}>
                Review Access
              </Button>
            ) : undefined
          }
        />
      </div>
    </>
  );
}
