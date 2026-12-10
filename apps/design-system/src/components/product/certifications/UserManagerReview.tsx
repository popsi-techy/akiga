'use client';

import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined';
import HowToRegOutlined from '@mui/icons-material/HowToRegOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import * as React from 'react';
import ArrowBackOutlined from '@mui/icons-material/ArrowBack';
import CampaignOutlined from '@mui/icons-material/CampaignOutlined';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import HighlightOff from '@mui/icons-material/HighlightOff';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EditOutlined from '@mui/icons-material/EditOutlined';
import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PersonOutline from '@mui/icons-material/PersonOutline';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import Sync from '@mui/icons-material/Sync';
import {
  Avatar,
  Button,
  DataTable,
  Dialog,
  Modal,
  Drawer,
  EmptyState,
  IdentityCell,
  InfoBanner,
  Input,
  Meter,
  Select,
  StatusChip,
  Stepper,
  Tooltip,
  useToast,
  type Column,
} from '@ds/components';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDate, formatDateTime } from '@/lib/datetime';
import { getCertification, type Certification } from '@/data/certifications';
import { listUserIdentities, type EntitlementRow } from '@/data/directory';
import { grantPathsOf } from '@/data/access-grants';
import { decideItems, reviewState, submitReview, type OwnerDecision } from '@/data/entitlement-owner-review';
import {
  accountItemId,
  entitlementItemId,
  itemsOf,
  managerReview,
  setOwnership,
  verificationOf,
  type DirectReport,
  type Ownership,
  type ReportAccount,
} from '@/data/user-manager-review';
import { ApplicationCell } from '@/components/product/directory/appResources';
import { RiskScoreChip } from '@/components/product/directory/RiskScoreChip';
import {
  CONDITIONAL_DECISIONS,
  DECISION_LABEL,
  DecisionChip,
  DecisionForm,
  DecisionMark,
  GrantNotice,
  RejectEffect,
  RoleOnlyNotice,
  ROLE_ONLY_DISABLED,
  grantedOnlyByRole,
  EMPTY_DRAFT,
  draftComplete,
  type DecisionDraft,
  ReviewItemsLink,
} from './ReviewParts';
import { ExtendTimelineButton, ReviewLoading, ReviewNotFound, useReviewExtension } from './ReviewShell';

const STEPS = [{ label: 'User Verification' }, { label: 'Access Review' }];

type Decisions = ReturnType<typeof reviewState>['decisions'];

/** The tinted square buttons for a decision made straight from a row. */
function actionBtn(tone: 'success' | 'caution' | 'danger' | 'info', active: boolean) {
  const base =
    'grid h-8 w-8 place-items-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle disabled:pointer-events-none disabled:opacity-40';
  // Written out in full: Tailwind only generates classes it can read whole. Chosen = filled in the
  // status's solid colour with a white icon, so the decision reads at a glance down a column.
  if (tone === 'success')
    return `${base} ${active ? 'border-[var(--ds-color-status-success-solid)] bg-[var(--ds-color-status-success-solid)] text-text-inverse' : 'border-border bg-surface text-[var(--ds-color-status-success-fg)] hover:bg-[var(--ds-color-status-success-subtle)]'}`;
  if (tone === 'caution')
    return `${base} ${active ? 'border-[var(--ds-color-status-caution-solid)] bg-[var(--ds-color-status-caution-solid)] text-text-inverse' : 'border-border bg-surface text-[var(--ds-color-status-caution-fg)] hover:bg-[var(--ds-color-status-caution-subtle)]'}`;
  if (tone === 'danger')
    return `${base} ${active ? 'border-[var(--ds-color-status-danger-solid)] bg-[var(--ds-color-status-danger-solid)] text-text-inverse' : 'border-border bg-surface text-[var(--ds-color-status-danger-fg)] hover:bg-[var(--ds-color-status-danger-subtle)]'}`;
  return `${base} ${active ? 'border-[var(--ds-color-status-info-solid)] bg-[var(--ds-color-status-info-solid)] text-text-inverse' : 'border-border bg-surface text-[var(--ds-color-status-info-fg)] hover:bg-[var(--ds-color-status-info-subtle)]'}`;
}

/**
 * The reviewer's side of a User Manager Review, in the product's shape.
 *
 * Two steps. User Verification: the manager confirms each person listed really reports to them,
 * because a review by the wrong manager certifies nothing. Access Review: for each confirmed
 * report, a drawer with their accounts (decided as a whole: Approve, Reject or Reassign) and, one
 * level in, the entitlements on each account. Rejecting an account takes its entitlements with it,
 * so they count as reviewed. Lock Certification ends the review once every item is decided.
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
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [lockOpen, setLockOpen] = React.useState(false);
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
  const matches = (r: DirectReport) =>
    !q || [r.identity.name, r.identity.email, r.identity.jobTitle].some((v) => v?.toLowerCase().includes(q));

  const verify = (ids: string[], ownership: Ownership | null) => setVerified(setOwnership(campaign.id, ids, ownership));
  const decide = (ids: string[], decision: OwnerDecision, comment: string, to?: { id: string; name: string }, validUntil?: string) => {
    setState({ ...decideItems(campaign.id, ids, decision, comment, to, validUntil) });
    toast.success(`${ids.length === 1 ? 'Access' : `${ids.length} access items`} ${DECISION_LABEL[decision].toLowerCase()}.`);
  };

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
      header: 'Actions',
      width: 120,
      align: 'right',
      // Two icon buttons, as the account decisions further on: the chosen one stays filled in its
      // colour, and choosing it again clears it.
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
      id: 'accounts',
      header: 'Accounts',
      width: 110,
      align: 'right',
      value: (r) => r.accounts.length,
      render: (r) => <span className="tabular-nums">{r.accounts.length}</span>,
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
          onClick={() => setOpenId(r.identity.id)}
          disabled={r.accounts.length === 0}
          disabledReason="This user identity has no accounts in the review's applications"
        />
      ),
    },
  ];

  const open = mine.find((r) => r.identity.id === openId) ?? null;
  const people = listUserIdentities()
    .filter((u) => u.kind === 'internal' && u.id !== manager?.id)
    .map((u) => ({ id: u.id, name: u.name, email: u.email }));

  return (
    <div className="ds-bleed-x -my-6 flex h-[calc(100%+3rem)] flex-col bg-canvas">
      <div className="shrink-0 border-b border-border bg-canvas ds-gutter-x-tight py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={campaign.name} size="md" icon={<CampaignOutlined sx={{ fontSize: 20 }} />} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-h4 text-text-primary">{campaign.name}</h1>
                <StatusChip dot={false} intent="neutral" label="User Manager" />
              </div>
              <p className="mt-px flex items-center gap-1.5 text-body-sm text-text-secondary">
                <CalendarTodayOutlined sx={{ fontSize: 14 }} className="shrink-0 text-icon" aria-hidden />
                {formatDate(startsOn)} – {formatDate(dueOn)}
                {manager && <span className="text-text-tertiary">• Reviewing as {manager.name}</span>}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="w-[168px]">
              <Meter
                size="sm"
                tone={remaining <= 2 ? 'warning' : 'success'}
                value={remaining}
                max={Math.max(duration, 1)}
                label={`${remaining} day${remaining === 1 ? '' : 's'} remaining`}
              />
            </div>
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
              setStep(i);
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
              <Button endIcon={<ChevronRight />} disabled={!allVerified} onClick={() => setStep(1)}>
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
        <div className="mb-3 shrink-0">
          {locked ? (
            <InfoBanner tone="success" description={`Locked ${formatDateTime(state.submittedAt as string)}. The decisions can no longer be changed.`} />
          ) : step === 0 ? (
            <InfoBanner description="Confirm each user identity that reports to you with Belongs to Me, or mark it Does Not Belong to Me. Then review the access of the user identities that are yours." />
          ) : (
            <InfoBanner description="Review the access of each user identity that reports to you: decide on every account and the entitlements on it, then lock the certification." />
          )}
        </div>
        <div className="mb-3 flex shrink-0 items-center gap-3">
          <div className="min-w-[220px] max-w-sm flex-1">
            <Input
              size="sm"
              placeholder="Search user identities e.g. Liam Turner"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              aria-label="Search User Identities"
            />
          </div>
        </div>
        <div className="relative flex min-h-0 flex-1 flex-col pb-4">
          {step === 0 ? (
            <DataTable
              layout="fixed"
              columns={verifyColumns}
              rows={reports.filter(matches).map((r) => ({ ...r, id: r.identity.id }))}
              fillHeight
              emptyTitle={reports.length ? 'No Matching User Identities' : 'No Direct Reports'}
              emptyMessage={reports.length ? 'Try a different search.' : 'Nobody in this review reports to you.'}
            />
          ) : (
            <DataTable
              layout="fixed"
              columns={reviewColumns}
              rows={mine.filter(matches).map((r) => ({ ...r, id: r.identity.id }))}
              fillHeight
              onRowClick={(r) => r.accounts.length > 0 && setOpenId(r.identity.id)}
              emptyTitle={mine.length ? 'No Matching User Identities' : 'Nothing to Review'}
              emptyMessage={mine.length ? 'Try a different search.' : 'You marked nobody in this review as yours.'}
            />
          )}
        </div>
      </div>

      {open && (
        <ReportDrawer
          key={open.identity.id}
          report={open}
          decisions={state.decisions}
          locked={locked}
          people={people}
          bulkAction={campaign.outcome.bulkAction}
          conditionalAllowed={campaign.outcome.conditionalCertification}
          campaignEnd={dueOn}
          onClose={() => setOpenId(null)}
          onDecide={decide}
        />
      )}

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

/* ------------------------------------------------------------------ drawer */

interface ReportDrawerProps {
  report: DirectReport;
  decisions: Decisions;
  locked: boolean;
  people: { id: string; name: string; email?: string }[];
  bulkAction: boolean;
  /** The campaign allows Conditional Approve on a whole account. */
  conditionalAllowed: boolean;
  /** When the campaign ends (ISO), to check a conditional approval's date against. */
  campaignEnd: string;
  onClose: () => void;
  onDecide: (ids: string[], decision: OwnerDecision, comment: string, to?: { id: string; name: string }, validUntil?: string) => void;
}

/**
 * One report's access. First their accounts, each decided as a whole from its row; Review Items
 * on an account opens its entitlements, one at a time beside the decision form, with a way back.
 */
function ReportDrawer({ report, decisions, locked, people, conditionalAllowed, campaignEnd, onClose, onDecide }: ReportDrawerProps) {
  const [accountId, setAccountId] = React.useState<string | null>(null);
  const [accountQuery, setAccountQuery] = React.useState('');
  // A decision on a whole account, made from its row, waits here for its justification.
  const [pending, setPending] = React.useState<{ account: ReportAccount; draft: DecisionDraft } | null>(null);

  const current = report.accounts.find((a) => a.account.id === accountId) ?? null;

  const accountColumns: Column<ReportAccount & { id: string }>[] = [
    {
      id: 'account',
      header: 'Account',
      width: 240,
      value: (r) => r.account.accountName,
      render: (r) => <IdentityCell name={r.account.accountName} email={r.account.email || undefined} kind="entity" />,
    },
    {
      id: 'application',
      header: 'Application',
      width: 170,
      value: (r) => r.account.applicationName,
      render: (r) => <ApplicationCell id={r.account.applicationId} name={r.account.applicationName} />,
    },
    {
      id: 'decision',
      header: 'Account Decision',
      width: 170,
      render: (r) => {
        const prior = decisions[accountItemId(r.account.id)];
        const d = prior?.decision;
        // Opens the decision with what was saved before, so a change keeps its justification.
        const ask = (decision: OwnerDecision) =>
          setPending({ account: r, draft: { decision, justification: prior?.comment ?? '', reassignTo: prior?.reassignedTo?.id ?? '', validUntil: prior?.validUntil ?? '' } });
        return (
          <div className="flex items-center gap-1">
            <Tooltip title="Approve Account">
              <button type="button" disabled={locked} aria-label={`Approve ${r.account.accountName}`} aria-pressed={d === 'approve'} onClick={() => ask('approve')} className={actionBtn('success', d === 'approve')}>
                <CheckCircleOutline sx={{ fontSize: 18 }} />
              </button>
            </Tooltip>
            {conditionalAllowed && (
              <Tooltip title="Conditionally Approve Account">
                <button
                  type="button"
                  disabled={locked}
                  aria-label={`Conditionally approve ${r.account.accountName}`}
                  aria-pressed={d === 'conditional'}
                  onClick={() => ask('conditional')}
                  className={actionBtn('caution', d === 'conditional')}
                >
                  <CalendarTodayOutlined sx={{ fontSize: 18 }} />
                </button>
              </Tooltip>
            )}
            <Tooltip title="Reject Account">
              <button type="button" disabled={locked} aria-label={`Reject ${r.account.accountName}`} aria-pressed={d === 'reject'} onClick={() => ask('reject')} className={actionBtn('danger', d === 'reject')}>
                <HighlightOff sx={{ fontSize: 18 }} />
              </button>
            </Tooltip>
            <Tooltip title="Reassign Account">
              <button type="button" disabled={locked} aria-label={`Reassign ${r.account.accountName}`} aria-pressed={d === 'reassign'} onClick={() => ask('reassign')} className={actionBtn('info', d === 'reassign')}>
                <Sync sx={{ fontSize: 18 }} />
              </button>
            </Tooltip>
          </div>
        );
      },
    },
    {
      id: 'progress',
      header: 'Entitlements',
      width: 200,
      render: (r) => {
        const rejected = decisions[accountItemId(r.account.id)]?.decision === 'reject';
        const done = rejected ? r.entitlements.length : r.entitlements.filter((e) => decisions[entitlementItemId(r.account.id, e.id)]).length;
        return r.entitlements.length ? (
          <Meter size="sm" tone={done === r.entitlements.length ? 'success' : 'brand'} value={done} max={r.entitlements.length} label={`${done} of ${r.entitlements.length} reviewed`} />
        ) : (
          <span className="text-text-tertiary">None</span>
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 164,
      align: 'right',
      render: (r) => {
        const rejected = decisions[accountItemId(r.account.id)]?.decision === 'reject';
        return (
          <ReviewItemsLink
            what="Entitlements"
            locked={locked}
            onClick={() => setAccountId(r.account.id)}
            disabled={r.entitlements.length === 0 || rejected}
            disabledReason={rejected ? 'The account is rejected, so its entitlements go with it' : 'This account holds no entitlements'}
          />
        );
      },
    },
  ];

  const accountRows = report.accounts
    .filter((a) => !accountQuery.trim() || `${a.account.accountName} ${a.account.applicationName}`.toLowerCase().includes(accountQuery.trim().toLowerCase()))
    .map((a) => ({ ...a, id: a.account.id }));

  return (
    <Drawer
      open
      onClose={onClose}
      width={1040}
      disablePadding
      icon={<PersonOutline />}
      title={report.identity.name}
      subtitle={report.identity.email}
      footer={
        current ? undefined : (
          <div className="flex justify-end">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        )
      }
    >
      {current ? (
        <EntitlementPane
          report={report}
          account={current}
          decisions={decisions}
          locked={locked}
          people={people}
          conditionalAllowed={conditionalAllowed}
          campaignEnd={campaignEnd}
          onBack={() => setAccountId(null)}
          onDecide={onDecide}
        />
      ) : (
        <div className="flex h-full min-h-0 flex-col p-5">
          <div className="mb-3 max-w-sm shrink-0">
            <Input
              size="sm"
              placeholder="Search accounts e.g. Okta"
              value={accountQuery}
              onChange={(e) => setAccountQuery(e.target.value)}
              startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              aria-label="Search Accounts"
            />
          </div>
          <div className="relative flex min-h-0 flex-1 flex-col">
            <DataTable
              layout="fixed"
              columns={accountColumns}
              rows={accountRows}
              fillHeight
              emptyTitle="No Matching Accounts"
              emptyMessage="Try a different search."
            />
          </div>
        </div>
      )}

      {/* A side drawer over the account list, as the product does: the title names the account, the
          radios carry the decision, and they can never disagree. */}
      {pending && (
        <Drawer
          open
          onClose={() => setPending(null)}
          width={480}
          icon={<ManageAccountsOutlined />}
          title="Account Decision"
          subtitle={`${pending.account.account.accountName} · ${pending.account.account.applicationName}`}
          footer={
            <>
              <Button variant="secondary" onClick={() => setPending(null)}>
                Cancel
              </Button>
              <Button
                disabled={!draftComplete(pending.draft)}
                onClick={() => {
                  if (!draftComplete(pending.draft) || !pending.draft.decision) return;
                  const to = people.find((p) => p.id === pending.draft.reassignTo);
                  onDecide([accountItemId(pending.account.account.id)], pending.draft.decision, pending.draft.justification, to, pending.draft.validUntil);
                  setPending(null);
                }}
              >
                Save
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <DecisionForm
              draft={pending.draft}
              onChange={(draft) => setPending({ ...pending, draft })}
              people={people}
              framed={false}
              options={conditionalAllowed ? CONDITIONAL_DECISIONS : undefined}
              subject="account"
              campaignEnd={campaignEnd}
            />
            {pending.draft.decision === 'reject' && pending.account.entitlements.length > 0 && (
              <InfoBanner
                tone="warning"
                description={`Rejecting the account also removes its ${pending.account.entitlements.length} entitlement${pending.account.entitlements.length === 1 ? '' : 's'}.`}
              />
            )}
          </div>
        </Drawer>
      )}
    </Drawer>
  );
}

/** One account's entitlements: the list on the left, the decision on the right. */
function EntitlementPane({
  report,
  account,
  decisions,
  locked,
  people,
  conditionalAllowed,
  campaignEnd,
  onBack,
  onDecide,
}: {
  report: DirectReport;
  account: ReportAccount;
  decisions: Decisions;
  locked: boolean;
  people: { id: string; name: string; email?: string }[];
  conditionalAllowed: boolean;
  campaignEnd: string;
  onBack: () => void;
  onDecide: ReportDrawerProps['onDecide'];
}) {
  const ents = account.entitlements;
  const idOf = (e: EntitlementRow) => entitlementItemId(account.account.id, e.id);
  const [search, setSearch] = React.useState('');
  const [activeId, setActiveId] = React.useState((ents.find((e) => !decisions[idOf(e)]) ?? ents[0])?.id ?? '');
  const active = ents.find((e) => e.id === activeId) ?? ents[0];
  const saved = active ? decisions[idOf(active)] : undefined;
  const [draft, setDraft] = React.useState<DecisionDraft>(EMPTY_DRAFT);

  React.useEffect(() => {
    setDraft(saved ? { decision: saved.decision, justification: saved.comment ?? '', reassignTo: saved.reassignedTo?.id ?? '', validUntil: saved.validUntil ?? '' } : EMPTY_DRAFT);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  // How the user identity holds this access, and until when.
  const activePaths = active ? grantPathsOf(report.identity.id, account.account.id, active.id) : [];
  // No direct assignment: a role alone grants it, so Reject and Conditional Approve are off here.
  const roleOnly = grantedOnlyByRole(activePaths);

  const shown = ents.filter((e) => !search.trim() || e.name.toLowerCase().includes(search.trim().toLowerCase()));
  const canSave = !locked && Boolean(active) && draftComplete(draft);

  const save = (next: boolean) => {
    if (!canSave || !active || !draft.decision) return;
    const to = people.find((p) => p.id === draft.reassignTo);
    onDecide([idOf(active)], draft.decision, draft.justification, to, draft.validUntil);
    if (!next) return;
    const at = ents.findIndex((e) => e.id === active.id);
    const pendingE = (e: EntitlementRow) => !decisions[idOf(e)] && e.id !== active.id;
    const nextE = ents.slice(at + 1).find(pendingE) ?? ents.find(pendingE);
    if (nextE) setActiveId(nextE.id);
    else onBack();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-[320px] shrink-0 flex-col border-r border-border">
          <div className="shrink-0 border-b border-border-subtle p-4">
            {/* Back, then whose entitlements these are: the app account and its application, as one strip. */}
            <div className="flex items-center gap-2">
              <Tooltip title="All Accounts">
                <Button variant="secondary" size="sm" iconOnly aria-label="Back to all accounts" onClick={onBack}>
                  <ArrowBackOutlined sx={{ fontSize: 18 }} />
                </Button>
              </Tooltip>
              <div className="flex h-9 min-w-0 flex-1 items-center justify-between gap-3 rounded-md bg-subtle px-3">
                <span className="min-w-0 truncate text-body-sm-strong text-text-primary" title={`App account ${account.account.accountName}`}>
                  {account.account.accountName}
                </span>
                <span className="shrink-0 text-body-sm">
                  <ApplicationCell id={account.account.applicationId} name={account.account.applicationName} />
                </span>
              </div>
            </div>
            {/* The list's label sits with its search (8px), apart from the account strip above (20px). */}
            <div className="mt-5">
              <h3 className="mb-2 text-body-sm-strong text-text-primary">Entitlements ({ents.length})</h3>
              <Input
                size="sm"
                placeholder="Search entitlements e.g. Super Admin"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                aria-label="Search Entitlements"
              />
            </div>
          </div>
          <ul className="ds-scroll min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2">
            {shown.map((e) => {
              const isActive = e.id === active?.id;
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    aria-current={isActive}
                    onClick={() => setActiveId(e.id)}
                    className={[
                      'flex w-full items-center border gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
                      isActive ? 'border-brand' : 'border-transparent hover:bg-surface-hover',
                    ].join(' ')}
                  >
                    <ShieldOutlined sx={{ fontSize: 18 }} className="shrink-0 text-icon" aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-body-sm text-text-primary">{e.name}</span>
                    <DecisionMark decision={decisions[idOf(e)]?.decision} />
                    <ChevronRight sx={{ fontSize: 18 }} className="shrink-0 text-icon" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {active && (
          <section className="ds-scroll min-w-0 flex-1 space-y-4 overflow-y-auto p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={active.name} kind="entity" size="md" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-h5 text-text-primary">{active.name}</h3>
                    <RiskScoreChip score={active.risk} />
                  </div>
                  {active.description && <p className="mt-1 text-body-sm text-text-secondary">{active.description}</p>}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <DecisionChip decision={saved?.decision} />
              </div>
            </div>
            <GrantNotice paths={activePaths} />
            <DecisionForm
              draft={draft}
              onChange={setDraft}
              people={people}
              locked={locked}
              options={conditionalAllowed ? CONDITIONAL_DECISIONS : undefined}
              subject="access"
              campaignEnd={campaignEnd}
              disabledOptions={roleOnly ? ROLE_ONLY_DISABLED : undefined}
              notice={roleOnly ? <RoleOnlyNotice paths={activePaths} /> : draft.decision === 'reject' ? <RejectEffect paths={activePaths} /> : null}
            />
          </section>
        )}
      </div>

      {/* The drawer's footer for this level: its own, because it acts on the entitlement shown. */}
      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border px-5 py-3">
        <Button variant="secondary" onClick={onBack}>
          {locked ? 'Back' : 'Cancel'}
        </Button>
        {!locked && (
          <>
            <Button variant="secondary" disabled={!canSave} onClick={() => save(false)}>
              Save
            </Button>
            <Button disabled={!canSave} endIcon={<ChevronRight />} onClick={() => save(true)}>
              {draft.decision === 'reassign' ? 'Reassign and Next' : 'Save and Next'}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
