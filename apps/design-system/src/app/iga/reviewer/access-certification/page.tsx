'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Avatar, DataTable, Meter, StatusChip, type Column, type StatusIntent } from '@ds/components';
import { DetailShell } from '@/components/product/directory';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDate } from '@/lib/datetime';
import { listCertifications } from '@/data/certifications';
import { getReviewCampaign } from '@/data/reviewer-certification';
import { reviewState, reviewerEntitlements, signedInReviewer } from '@/data/entitlement-owner-review';
import { itemsOf, managerReview, verificationOf } from '@/data/user-manager-review';
import { campaignDueOn, campaignItems, personaReviewerId } from '@/data/campaign-review';
import { TYPE_LABEL } from '@/data/certifications';

interface ReviewRow {
  id: string;
  name: string;
  type: string;
  startsOn: string;
  dueOn: string;
  decided: number;
  total: number;
  submitted: boolean;
}

const STATUS: Record<string, StatusIntent> = { 'Not Started': 'neutral', 'In Progress': 'info', Submitted: 'success' };

const statusOf = (r: ReviewRow) => (r.submitted ? 'Submitted' : r.decided > 0 ? 'In Progress' : 'Not Started');

/**
 * The reviews assigned to the reviewer, as in the product's Review Campaigns: what each one is,
 * when it is due, and how far along it is. The name opens the review.
 */
export default function ReviewerCertificationsPage() {
  const router = useRouter();
  const [rows, setRows] = React.useState<ReviewRow[] | null>(null);
  useSetBreadcrumbs([{ label: 'Access Certification' }]);

  // Store-backed: read after mount.
  React.useEffect(() => {
    const owner = listCertifications()
      .filter((c) => c.type === 'entitlement-owner' && c.status === 'launched')
      .map((c): ReviewRow => {
        const me = signedInReviewer(c);
        const items = me ? reviewerEntitlements(c, me.reviewerId).flatMap((e) => e.items) : [];
        const state = reviewState(c.id);
        return {
          id: c.id,
          name: c.name,
          type: 'Entitlement Owner',
          startsOn: c.createdOn,
          dueOn: new Date(Date.parse(c.createdOn) + c.timeline.reviewDurationDays * 86400000).toISOString(),
          decided: items.filter((i) => state.decisions[i.id]).length,
          total: items.length,
          submitted: Boolean(state.submittedAt),
        };
      });
    const managers = listCertifications()
      .filter((c) => c.type === 'user-manager' && c.status === 'launched')
      .map((c): ReviewRow => {
        const review = managerReview(c);
        const verified = verificationOf(c.id);
        const state = reviewState(c.id);
        const totals = (review?.reports ?? [])
          .filter((r) => verified[r.identity.id] === 'mine')
          .reduce((t, r) => {
            const n = itemsOf(r, state.decisions);
            return { total: t.total + n.total, reviewed: t.reviewed + n.reviewed };
          }, { total: 0, reviewed: 0 });
        return {
          id: c.id,
          name: c.name,
          type: 'User Manager',
          startsOn: c.createdOn,
          dueOn: new Date(Date.parse(c.createdOn) + c.timeline.reviewDurationDays * 86400000).toISOString(),
          decided: totals.reviewed,
          total: totals.total,
          submitted: Boolean(state.submittedAt),
        };
      });
    // Application Owner, Role Owner and Orphan Account reviews: the persona's own items.
    const grouped = listCertifications()
      .filter((c) => (c.type === 'application-owner' || c.type === 'role-owner' || c.type === 'orphan-account') && c.status === 'launched')
      .map((c): ReviewRow => {
        const persona = personaReviewerId(c);
        const items = campaignItems(c).filter((i) => i.reviewerId === persona);
        const state = reviewState(c.id);
        const settled = items.filter(
          (i) => state.decisions[i.id] || (i.parentId && state.decisions[i.parentId]?.decision === 'reject'),
        ).length;
        return {
          id: c.id,
          name: c.name,
          type: TYPE_LABEL[c.type],
          startsOn: c.createdOn,
          dueOn: campaignDueOn(c),
          decided: settled,
          total: items.length,
          submitted: Boolean(state.submittedAt),
        };
      });
    const v = getReviewCampaign();
    const verification: ReviewRow = {
      id: v.id,
      name: v.name,
      type: 'Account Verification',
      startsOn: v.startsOn,
      dueOn: v.dueOn,
      decided: v.accounts.filter((a) => a.ownership).length,
      total: v.accounts.length,
      submitted: false,
    };
    setRows([...managers, ...owner, ...grouped, verification]);
  }, []);

  const columns: Column<ReviewRow>[] = [
    {
      id: 'name',
      header: 'Review',
      width: 300,
      sortable: true,
      value: (r) => r.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar name={r.name} size="s" kind="entity" />
          <span className="min-w-0 truncate text-body-sm-medium text-text-primary">{r.name}</span>
        </span>
      ),
    },
    // The review type in its own column, as in every certification table.
    { id: 'type', header: 'Type', width: 180, sortable: true, value: (r) => r.type, render: (r) => <StatusChip dot={false} intent="neutral" label={r.type} /> },
    { id: 'startsOn', header: 'Started On', width: 140, sortable: true, value: (r) => r.startsOn, render: (r) => formatDate(r.startsOn) },
    { id: 'dueOn', header: 'Due On', width: 140, sortable: true, value: (r) => r.dueOn, render: (r) => formatDate(r.dueOn) },
    {
      id: 'progress',
      header: 'Progress',
      width: 200,
      value: (r) => (r.total ? r.decided / r.total : 0),
      render: (r) => <Meter size="sm" tone="brand" value={r.decided} max={Math.max(r.total, 1)} label={`${r.decided} of ${r.total} decided`} />,
    },
    {
      id: 'status',
      header: 'Status',
      width: 140,
      value: (r) => statusOf(r),
      render: (r) => <StatusChip intent={STATUS[statusOf(r)]} label={statusOf(r)} />,
    },
  ];

  return (
    <DetailShell title="Access Certification" description="Access reviews assigned to you, with their due dates and progress." divided={false}>
      <div className="flex min-h-0 flex-1 flex-col">
        <DataTable<ReviewRow>
          layout="fixed"
          columns={columns}
          rows={rows ?? []}
          loading={!rows}
          fillHeight
          onRowClick={(r) => router.push(`/iga/reviewer/access-certification/${r.id}`)}
          emptyTitle="No Reviews Assigned"
          emptyMessage="Access reviews assigned to you appear here."
        />
      </div>
    </DetailShell>
  );
}
