'use client';

import * as React from 'react';
import CampaignOutlined from '@mui/icons-material/CampaignOutlined';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';
import HowToRegOutlined from '@mui/icons-material/HowToRegOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { Avatar, Button, DataTable, Dialog, FilterButton, FilterDrawer, IdentityCell, InfoBanner, Input, Meter, StatusChip, Stepper, Tooltip, useToast, type Column, type FilterGroup, type FilterSelection } from '@ds/components';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDate, formatDateTime } from '@/lib/datetime';
import { getCertification, type Certification } from '@/data/certifications';
import { reviewState, submitReview } from '@/data/entitlement-owner-review';
import { itemsOf, managerReview, setOwnership, verificationOf, type DirectReport, type Ownership } from '@/data/user-manager-review';
import { ApplicationIcon } from '@/components/product/directory/appResources';
import { ReviewItemsLink } from './ReviewParts';
import { ExtendTimelineButton, ReviewLoading, ReviewNotFound, useReviewExtension } from './ReviewShell';
import { UserAccessReview } from './UserAccessReview';
import { countOf } from './accessReviewParts';

const STEPS = [{ label: 'User Verification' }, { label: 'Access Review' }];

/** The tinted square toggles for a decision made straight from a row. */
function actionBtn(tone: 'success' | 'danger', active: boolean) {
  const base =
    'grid h-8 w-8 place-items-center rounded-md border p-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle disabled:pointer-events-none disabled:opacity-40';
  // Written out in full: Tailwind only generates classes it can read whole. Chosen = filled in the
  // status's solid colour with a white icon, so the decision reads at a glance down a column.
  if (tone === 'success')
    return `${base} ${active ? 'border-[var(--ds-color-status-success-solid)] bg-[var(--ds-color-status-success-solid)] text-text-inverse' : 'border-border bg-surface text-[var(--ds-color-status-success-fg)] hover:bg-[var(--ds-color-status-success-subtle)]'}`;
  return `${base} ${active ? 'border-[var(--ds-color-status-danger-solid)] bg-[var(--ds-color-status-danger-solid)] text-text-inverse' : 'border-border bg-surface text-[var(--ds-color-status-danger-fg)] hover:bg-[var(--ds-color-status-danger-subtle)]'}`;
}

const PROGRESS = [
  { id: 'not-started', label: 'Not Started' },
  { id: 'in-progress', label: 'In Progress' },
  { id: 'reviewed', label: 'Reviewed' },
];
const ANSWERS = [
  { id: 'unanswered', label: 'Not Answered' },
  { id: 'mine', label: 'Yes' },
  { id: 'not-mine', label: 'No' },
];

/**
 * The reviewer's side of a User Manager Review, in the product's shape.
 *
 * Two steps. User Verification: the manager confirms each person listed really reports to them,
 * because a review by the wrong manager certifies nothing. Access Review: each confirmed report
 * opens in one drawer with everything they hold (`UserAccessReview`). Lock Certification
 * ends the review once every item is decided.
 */
export function UserManagerReview({ campaignId }: { campaignId: string }) {
  const toast = useToast();
  const [campaign, setCampaign] = React.useState<Certification | null>(null);
  const [loaded, setLoaded] = React.useState(false);
  const [manager, setManager] = React.useState<{ id: string; name: string } | null>(null);
  const [reports, setReports] = React.useState<DirectReport[]>([]);
  const [verified, setVerified] = React.useState<Record<string, Ownership>>({});
  const [state, setState] = React.useState<ReturnType<typeof reviewState>>({ decisions: {} });
  const [step, setStep] = React.useState(0);
  const [query, setQuery] = React.useState('');
  const [filters, setFilters] = React.useState<FilterSelection>({});
  const [filterOpen, setFilterOpen] = React.useState(false);
  /** An answered row whose choices are shown again. */
  const [lockOpen, setLockOpen] = React.useState(false);
  /** The person whose access is open in the review drawer. */
  const [reviewing, setReviewing] = React.useState<string | null>(null);
  // One extension per cycle, kept across reloads (shared with every review screen).
  const { extension, extraDays, extend } = useReviewExtension(campaignId);

  // Store-backed: read after mount.
  React.useEffect(() => {
    const c = getCertification(campaignId);
    setCampaign(c);
    if (c) {
      const review = managerReview(c);
      setManager(review ? { id: review.managerId, name: review.managerName } : null);
      setReports(review?.reports ?? []);
      const v = verificationOf(c.id);
      setVerified(v);
      setState(reviewState(c.id));
      // A returning manager who already confirmed everyone lands on the review itself.
      if (review && review.reports.length > 0 && review.reports.every((r) => v[r.identity.id])) setStep(1);
    }
    setLoaded(true);
  }, [campaignId]);

  useSetBreadcrumbs([
    { label: 'Access Certification', href: '/iga/reviewer/access-certification' },
    { label: campaign?.name ?? 'Review' },
  ]);

  if (loaded && !campaign) return <ReviewNotFound />;
  if (!campaign) return <ReviewLoading />;

  const locked = Boolean(state.submittedAt);
  const verifiedCount = reports.filter((r) => verified[r.identity.id]).length;
  const allVerified = reports.length > 0 && verifiedCount === reports.length;
  const mine = reports.filter((r) => verified[r.identity.id] === 'mine');
  const totals = mine.reduce(
    (t, r) => {
      const c = itemsOf(r, state.decisions);
      return { total: t.total + c.total, reviewed: t.reviewed + c.reviewed };
    },
    { total: 0, reviewed: 0 },
  );
  const allReviewed = totals.total > 0 && totals.reviewed === totals.total;
  const startsOn = campaign.createdOn;
  const duration = campaign.timeline.reviewDurationDays + extraDays;
  const dueOn = new Date(Date.parse(startsOn) + duration * 86400000).toISOString();
  const remaining = Math.max(0, Math.ceil((Date.parse(dueOn) - Date.now()) / 86400000));
  const q = query.trim().toLowerCase();
  const active = Object.values(filters).reduce((n, v) => n + v.length, 0);
  const narrowed = Boolean(q || active);
  const progressOf = (r: DirectReport) => {
    const c = itemsOf(r, state.decisions);
    return c.reviewed === c.total ? 'reviewed' : c.reviewed ? 'in-progress' : 'not-started';
  };
  const matches = (r: DirectReport) => {
    const passes = (group: string, values: string[]) => !filters[group]?.length || values.some((v) => filters[group].includes(v));
    return (
      (!q || [r.identity.name, r.identity.email, r.identity.jobTitle].some((v) => v?.toLowerCase().includes(q))) &&
      passes('answer', [verified[r.identity.id] ?? 'unanswered']) &&
      passes('progress', [progressOf(r)]) &&
      passes('application', r.access.applications.map((a) => a.id)) &&
      passes('department', [r.identity.department ?? ''])
    );
  };
  // Each step lists different people with its own filters, so a new step starts with none set.
  const goTo = (next: number) => {
    setStep(next);
    setQuery('');
    setFilters({});
  };
  const listed = step === 0 ? reports : mine;
  const departments = [...new Set(listed.map((r) => r.identity.department).filter((d): d is string => Boolean(d)))].sort();
  const applications = [...new Map(listed.flatMap((r) => r.access.applications.map((a) => [a.id, a] as const))).values()].sort((a, b) => a.name.localeCompare(b.name));
  const filterGroups: FilterGroup[] = [
    ...(step === 0
      ? [{ id: 'answer', label: 'Reports to You', options: ANSWERS }]
      : [
          { id: 'progress', label: 'Progress', options: PROGRESS },
          { id: 'application', label: 'Application', searchPlaceholder: 'Search applications', options: applications.map((a) => ({ id: a.id, label: a.name, icon: <ApplicationIcon id={a.id} name={a.name} /> })) },
        ]),
    { id: 'department', label: 'Department', searchPlaceholder: 'Search departments', options: departments.map((d) => ({ id: d, label: d })) },
  ];

  const openReview = (r: DirectReport) => setReviewing(r.identity.id);
  const reviewed = mine.find((r) => r.identity.id === reviewing);
  // `null` clears an answer: choosing the filled toggle again.
  const verify = (ids: string[], ownership: Ownership | null) => {
    setVerified(setOwnership(campaign.id, ids, ownership));
  };
  // Only the rows on screen: answering for people a search or filter hides would be a surprise.
  const unverified = reports.filter((r) => !verified[r.identity.id] && matches(r));

  const verifyColumns: Column<DirectReport & { id: string }>[] = [
    {
      id: 'person',
      header: 'User Identity',
      width: 280,
      sortable: true,
      value: (r) => r.identity.name,
      render: (r) => <IdentityCell name={r.identity.name} email={r.identity.email} />,
    },
    { id: 'title', header: 'Job Title', width: 200, value: (r) => r.identity.jobTitle, render: (r) => r.identity.jobTitle || '—' },
    { id: 'department', header: 'Department', width: 160, value: (r) => r.identity.department, render: (r) => r.identity.department || '—' },
    {
      id: 'actions',
      header: 'Reports to You',
      width: 140,
      align: 'right',
      // Two icon toggles, as before: the chosen one stays filled in its colour, choosing the other
      // switches the answer, and choosing it again clears it.
      render: (r) => {
        const v = verified[r.identity.id];
        const set = (o: 'mine' | 'not-mine') => verify([r.identity.id], v === o ? null : o);
        return (
          <div className="flex items-center justify-end gap-1.5">
            <Tooltip title="Belongs to Me">
              <button
                type="button"
                disabled={locked}
                aria-label={`${r.identity.name} belongs to me`}
                aria-pressed={v === 'mine'}
                onClick={() => set('mine')}
                className={actionBtn('success', v === 'mine')}
              >
                <HowToRegOutlined sx={{ fontSize: 18 }} />
              </button>
            </Tooltip>
            <Tooltip title="Does Not Belong to Me">
              <button
                type="button"
                disabled={locked}
                aria-label={`${r.identity.name} does not belong to me`}
                aria-pressed={v === 'not-mine'}
                onClick={() => set('not-mine')}
                className={actionBtn('danger', v === 'not-mine')}
              >
                <PersonOffOutlined sx={{ fontSize: 18 }} />
              </button>
            </Tooltip>
          </div>
        );
      },
    },
  ];

  const reviewColumns: Column<DirectReport & { id: string }>[] = [
    {
      id: 'person',
      header: 'User Identity',
      width: 300,
      sortable: true,
      value: (r) => r.identity.name,
      render: (r) => <IdentityCell name={r.identity.name} email={r.identity.email} />,
    },
    {
      id: 'access',
      header: 'Access',
      width: 240,
      value: (r) => r.access.items.length,
      render: (r) => {
        const roles = r.access.items.filter((i) => i.roleId).length;
        return [roles ? countOf(roles, 'role') : '', countOf(r.access.applications.length, 'application')].filter(Boolean).join(' · ');
      },
    },
    {
      id: 'progress',
      header: 'Progress',
      width: 240,
      value: (r) => itemsOf(r, state.decisions).reviewed,
      render: (r) => {
        const c = itemsOf(r, state.decisions);
        return (
          <Meter
            size="sm"
            tone={c.total > 0 && c.reviewed === c.total ? 'success' : 'brand'}
            value={c.reviewed}
            max={Math.max(c.total, 1)}
            label={`${c.reviewed} of ${c.total} items reviewed`}
          />
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 164,
      align: 'right',
      render: (r) => (
        <ReviewItemsLink
          what="Access"
          locked={locked}
          onClick={() => openReview(r)}
          disabled={r.access.items.length === 0}
          disabledReason="This user identity has no access in the review's applications"
        />
      ),
    },
  ];

  return (
    <div className="ds-bleed-x -my-6 flex h-[calc(100%+3rem)] flex-col bg-canvas">
      <div className="shrink-0 border-b border-border bg-canvas ds-gutter-x-tight py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={campaign.name} size="md" icon={<CampaignOutlined sx={{ fontSize: 20 }} />} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-h3 text-text-primary">{campaign.name}</h1>
                <StatusChip dot={false} intent="neutral" label="User Manager" />
              </div>
              <p className="mt-px flex items-center gap-1.5 text-body-sm text-text-secondary">
                <CalendarTodayOutlined sx={{ fontSize: 14 }} className="shrink-0 text-icon" aria-hidden />
                {formatDate(startsOn)} – {formatDate(dueOn)}
                {!locked && <span className={remaining <= 2 ? 'font-emphasis text-text-primary' : undefined}>· {countOf(remaining, 'day')} remaining</span>}
                {manager && <span>· Reviewing as {manager.name}</span>}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {campaign.timeline.allowReviewersToExtend && !locked && (
              <ExtendTimelineButton
                extension={extension}
                onExtend={(days, why) => {
                  extend(days, why);
                  toast.success(`Review period extended by ${days} days.`);
                }}
              />
            )}
          </div>
        </div>
      </div>

      {/* The two steps, with progress and the action that advances or ends the review. */}
      <div className="flex shrink-0 items-center gap-4 border-b border-border bg-subtle ds-gutter-x-tight py-3">
        <div className="min-w-0 flex-1 overflow-hidden">
          <Stepper
            steps={STEPS}
            current={step}
            showBack={step > 0}
            onStepClick={(i) => {
              if (i === 1 && !allVerified) {
                toast.error('Verify every user identity before reviewing access.');
                return;
              }
              goTo(i);
            }}
          />
        </div>
        <div className="w-[220px] shrink-0">
          {step === 0 ? (
            <Meter size="sm" tone="success" value={verifiedCount} max={Math.max(reports.length, 1)} label={`${verifiedCount} of ${reports.length} verified`} />
          ) : (
            <Meter size="sm" tone="brand" value={totals.reviewed} max={Math.max(totals.total, 1)} label={`${totals.reviewed} of ${totals.total} items reviewed`} />
          )}
        </div>
        {step === 0 ? (
          <Tooltip title={allVerified ? '' : 'Verify every user identity first'} placement="bottom">
            <span className="inline-flex">
              <Button endIcon={<ChevronRight />} disabled={!allVerified} onClick={() => goTo(1)}>
                Proceed to Review
              </Button>
            </span>
          </Tooltip>
        ) : locked ? (
          <StatusChip intent="success" label="Locked" />
        ) : (
          <Tooltip title={allReviewed ? '' : 'Review every item first'} placement="bottom">
            <span className="inline-flex">
              <Button startIcon={<LockOutlined />} disabled={!allReviewed} onClick={() => setLockOpen(true)}>
                Lock Certification
              </Button>
            </span>
          </Tooltip>
        )}
      </div>

      <div className="ds-gutter-x-tight flex min-h-0 flex-1 flex-col pt-4">
        {locked && (
          <div className="mb-3 shrink-0">
            <InfoBanner tone="success" description={`Locked ${formatDateTime(state.submittedAt as string)}. The decisions can no longer be changed.`} />
          </div>
        )}
        <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <div className="w-[320px] max-w-full">
              <Input
                placeholder="Search by name or email e.g. Liam"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                aria-label="Search User Identities"
              />
            </div>
            <FilterButton count={active} onClick={() => setFilterOpen(true)} />
          </div>
          {step === 0 && !locked && unverified.length > 1 && (
            <Button variant="secondary" size="sm" onClick={() => verify(unverified.map((r) => r.identity.id), 'mine')}>
              {narrowed ? `Yes to Listed (${unverified.length})` : unverified.length === reports.length ? `Yes to All (${unverified.length})` : `Yes to Remaining (${unverified.length})`}
            </Button>
          )}
        </div>
        <div className="relative flex min-h-0 flex-1 flex-col pb-4">
          {step === 0 ? (
            <DataTable
              // A new search or filter starts on the first page.
              key={`${step}:${q}:${JSON.stringify(filters)}`}
              layout="fixed"
              columns={verifyColumns}
              rows={reports.filter(matches).map((r) => ({ ...r, id: r.identity.id }))}
              fillHeight
              emptyTitle={reports.length ? 'No Matching User Identities' : 'No Direct Reports'}
              emptyMessage={reports.length ? 'Nothing matches this search or filter. Clear them to see everyone.' : 'Nobody in this review reports to you.'}
            />
          ) : (
            <DataTable
              // A new search or filter starts on the first page.
              key={`${step}:${q}:${JSON.stringify(filters)}`}
              layout="fixed"
              columns={reviewColumns}
              rows={mine.filter(matches).map((r) => ({ ...r, id: r.identity.id }))}
              fillHeight
              onRowClick={(r) => r.access.items.length > 0 && openReview(r)}
              emptyTitle={mine.length ? 'No Matching User Identities' : 'Nothing to Review'}
              emptyMessage={mine.length ? 'Nothing matches this search or filter. Clear them to see everyone.' : 'You marked nobody in this review as yours.'}
            />
          )}
        </div>
      </div>

      {reviewed && (
        <UserAccessReview
          key={reviewed.identity.id}
          campaign={campaign}
          report={reviewed}
          managerId={manager?.id ?? ''}
          state={state}
          campaignEnd={dueOn}
          onState={setState}
          onClose={() => setReviewing(null)}
        />
      )}

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        groups={filterGroups}
        value={filters}
        onApply={setFilters}
        subtitle="Narrow the list by the criteria below."
      />

      <Dialog
        open={lockOpen}
        onClose={() => setLockOpen(false)}
        title="Lock Certification"
        confirmLabel="Lock"
        cancelLabel="Cancel"
        onConfirm={() => {
          setState({ ...submitReview(campaign.id) });
          setLockOpen(false);
          toast.success('Certification locked.');
        }}
      >
        <p className="text-body-sm text-text-secondary">
          Rejected access is removed, reassigned items go to their new reviewer, and the decisions can no longer be changed.
        </p>
      </Dialog>

    </div>
  );
}
