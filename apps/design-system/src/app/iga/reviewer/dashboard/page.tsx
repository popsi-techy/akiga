'use client';

import * as React from 'react';
import AssignmentLate from '@mui/icons-material/AssignmentLate';
import Badge from '@mui/icons-material/Badge';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import Campaign from '@mui/icons-material/Campaign';
import CampaignOutlined from '@mui/icons-material/CampaignOutlined';
import DonutLarge from '@mui/icons-material/DonutLarge';
import GppMaybe from '@mui/icons-material/GppMaybe';
import PlaylistAddCheckCircle from '@mui/icons-material/PlaylistAddCheckCircle';
import PlaylistAddCheckOutlined from '@mui/icons-material/PlaylistAddCheckOutlined';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import TaskOutlined from '@mui/icons-material/TaskOutlined';
import { Avatar, Card, CardLink, DonutChart, Meter, StatTile, StatusChip } from '@ds/components';
import { ApplicationIcon } from '@/components/product/directory/appResources';
import { RiskScoreChip } from '@/components/product/directory/RiskScoreChip';
import { externalStatus } from '@/components/product/directory';
import { CustomizableDashboard } from '@/components/product/dashboard/CustomizableDashboard';
import { CARD_ROWS, DashboardEmpty, DashboardRow, DueLabel, isOverdue } from '@/components/product/dashboard/DashboardList';
import { REQUEST_TYPE_META } from '@/components/product/review-requests/labels';
import { listCompletedReviewRequests, listPendingReviewRequests } from '@/data/access-requests';
import type { ReviewRequestRow } from '@/data/access-request-types';
import { CURRENT_ACCOUNT } from '@/data/current-account';
import { REVIEWER_DASHBOARD, type ReviewerCardId, type ReviewerTileId } from '@/data/dashboard-layout';
import { accessEndingSoon, accessExpired, listSponsoredIdentities, type UserIdentityRow } from '@/data/directory';
import { changeDetails, oobTypeMeta, type OobChange } from '@/data/out-of-band';
import { listReviewerCertifications, listWorkItems, type ReviewRow } from '@/data/reviewer-queue';
import { listMyReviews } from '@/data/sod';
import type { MyReviewRow } from '@/data/sod-types';
import { formatDate } from '@/lib/datetime';

const REQUESTS = '/iga/reviewer/review-requests';
const CERTIFICATIONS = '/iga/reviewer/access-certification';
const WORK_ITEMS = '/iga/reviewer/work-items';
const VIOLATIONS = '/iga/reviewer/sod-resolution-v3';
const SPONSORED = '/iga/reviewer/sponsored-users';

interface Queue {
  requests: ReviewRequestRow[];
  decided: ReviewRequestRow[];
  certifications: ReviewRow[];
  workItems: OobChange[];
  violations: MyReviewRow[];
  sponsored: UserIdentityRow[];
  /** Sponsored users waiting for the sponsor's approval. */
  sponsorApprovals: number;
}

const EMPTY: Queue = { requests: [], decided: [], certifications: [], workItems: [], violations: [], sponsored: [], sponsorApprovals: 0 };

/** Only what still needs the reviewer, the earliest due first. */
function readQueue(): Queue {
  const byDue = <T,>(due: (x: T) => string) => (a: T, b: T) => due(a).localeCompare(due(b));
  const approvals = listSponsoredIdentities().filter((u) => u.status === 'pending-approval');
  const ending = listSponsoredIdentities()
    .filter((u) => accessExpired(u) || accessEndingSoon(u))
    .sort(byDue((u) => u.accessEndsOn ?? ''));
  return {
    requests: listPendingReviewRequests().sort(byDue((r) => r.dueAt)),
    decided: listCompletedReviewRequests(),
    certifications: listReviewerCertifications()
      .filter((c) => !c.submitted)
      .sort(byDue((c) => c.dueOn)),
    workItems: listWorkItems().filter((c) => c.status === 'open'),
    violations: listMyReviews()
      .filter((v) => v.reviewerStatus !== 'completed')
      .sort((a, b) => b.riskScore - a.riskScore),
    sponsored: [...approvals, ...ending],
    sponsorApprovals: approvals.length,
  };
}

const TILE: Record<ReviewerTileId, { label: string; icon: React.ReactNode; href: string }> = {
  requests: { label: 'Pending Requests', icon: <TaskOutlined sx={{ fontSize: 22 }} />, href: REQUESTS },
  certifications: { label: 'Open Certifications', icon: <CampaignOutlined sx={{ fontSize: 22 }} />, href: CERTIFICATIONS },
  'work-items': { label: 'Open Work Items', icon: <PlaylistAddCheckOutlined sx={{ fontSize: 22 }} />, href: WORK_ITEMS },
  violations: { label: 'Open SoD Violations', icon: <PolicyOutlined sx={{ fontSize: 22 }} />, href: VIOLATIONS },
  sponsored: { label: 'Sponsor Approvals', icon: <BadgeOutlined sx={{ fontSize: 22 }} />, href: SPONSORED },
};

const CARD_LABEL: Record<ReviewerCardId, string> = {
  'pending-requests': 'Pending Requests',
  'certification-progress': 'Open Certifications',
  'sod-violations': 'Open SoD Violations',
  'work-items-list': 'Open Work Items',
  'sponsored-users': 'Sponsored Users to Review',
  'request-decisions': 'Request Decisions',
};

/**
 * The reviewer's home: everything that waits for their decision, one tile and one card per queue in
 * the sidebar, the earliest due first. Each row opens the item itself (PDR-0011).
 */
export default function ReviewerDashboardPage() {
  // Store-backed: read after mount.
  const [queue, setQueue] = React.useState<Queue>(EMPTY);
  const [loaded, setLoaded] = React.useState(false);
  React.useEffect(() => {
    setQueue(readQueue());
    setLoaded(true);
  }, []);

  const renderTile = (id: ReviewerTileId) => {
    const t = TILE[id];
    const value = { requests: queue.requests.length, certifications: queue.certifications.length, 'work-items': queue.workItems.length, violations: queue.violations.length, sponsored: queue.sponsorApprovals }[id];
    const late = {
      requests: queue.requests.filter((r) => isOverdue(r.dueAt)).length,
      certifications: queue.certifications.filter((c) => isOverdue(c.dueOn)).length,
      violations: queue.violations.filter((v) => v.dueDate && isOverdue(v.dueDate)).length,
      'work-items': null,
      sponsored: null,
    }[id];
    return <StatTile label={t.label} value={loaded ? value : '–'} icon={t.icon} tone="brand" href={t.href} hint={late ? `${late} overdue` : undefined} />;
  };

  const renderCard = (id: ReviewerCardId) => {
    const title = CARD_LABEL[id];
    switch (id) {
      case 'pending-requests':
        return (
          <Card hoverElevate title={title} icon={<AssignmentLate />} action={queue.requests.length > 0 && <CardLink href={REQUESTS} label="Review Requests" count={queue.requests.length} />} padding="none">
            {loaded && queue.requests.length === 0 && <DashboardEmpty icon={<TaskOutlined />} title="No Pending Requests" description="Access requests that need your approval appear here." />}
            {queue.requests.slice(0, CARD_ROWS).map((r) => (
              <DashboardRow
                key={r.id}
                href={`${REQUESTS}/${r.id}`}
                leading={<Avatar name={r.requestedForName} size="sm" kind="person" />}
                title={r.requestedForName}
                subtitle={`${r.itemName} · ${REQUEST_TYPE_META[r.type].label}`}
                trailing={<DueLabel date={r.dueAt} />}
              />
            ))}
          </Card>
        );
      case 'certification-progress':
        return (
          <Card hoverElevate title={title} icon={<Campaign />} action={queue.certifications.length > 0 && <CardLink href={CERTIFICATIONS} label="Access Certification" count={queue.certifications.length} />} padding="none">
            {loaded && queue.certifications.length === 0 && <DashboardEmpty icon={<CampaignOutlined />} title="No Open Certifications" description="Access reviews assigned to you appear here." />}
            {queue.certifications.slice(0, CARD_ROWS).map((c) => (
              <DashboardRow
                key={c.id}
                href={`${CERTIFICATIONS}/${c.id}`}
                leading={<Avatar name={c.name} size="sm" kind="entity" />}
                title={c.name}
                subtitle={<Meter size="sm" tone="brand" value={c.decided} max={Math.max(c.total, 1)} label={`${c.decided} of ${c.total} decided`} />}
                trailing={<DueLabel date={c.dueOn} />}
              />
            ))}
          </Card>
        );
      case 'sod-violations':
        return (
          <Card hoverElevate title={title} icon={<GppMaybe />} action={queue.violations.length > 0 && <CardLink href={VIOLATIONS} label="SoD Policy Violation" count={queue.violations.length} />} padding="none">
            {loaded && queue.violations.length === 0 && <DashboardEmpty icon={<PolicyOutlined />} title="No Open Violations" description="SoD violations assigned to you appear here." />}
            {queue.violations.slice(0, CARD_ROWS).map((v) => (
              <DashboardRow
                key={v.id}
                href={`${VIOLATIONS}/${v.id}`}
                leading={<Avatar name={v.userName} size="sm" kind="person" />}
                title={v.userName}
                subtitle={v.policyNames.join(', ')}
                trailing={<RiskScoreChip score={v.riskScore} />}
              />
            ))}
          </Card>
        );
      case 'work-items-list':
        return (
          <Card hoverElevate title={title} icon={<PlaylistAddCheckCircle />} action={queue.workItems.length > 0 && <CardLink href={WORK_ITEMS} label="Work Items" count={queue.workItems.length} />} padding="none">
            {loaded && queue.workItems.length === 0 && <DashboardEmpty icon={<PlaylistAddCheckOutlined />} title="No Open Work Items" description="Changes made outside the product that need your decision appear here." />}
            {queue.workItems.slice(0, CARD_ROWS).map((c) => (
              <DashboardRow
                key={c.id}
                href={WORK_ITEMS}
                leading={<ApplicationIcon id={c.applicationId} name={c.applicationName} size={28} />}
                title={oobTypeMeta(c.type).changeLabel}
                subtitle={[c.accountName, changeDetails(c)].filter(Boolean).join(' · ')}
                trailing={formatDate(c.detectedAt)}
              />
            ))}
          </Card>
        );
      case 'sponsored-users':
        return (
          <Card hoverElevate title={title} icon={<Badge />} action={<CardLink href={SPONSORED} label="Sponsored Users" />} padding="none">
            {loaded && queue.sponsored.length === 0 && <DashboardEmpty icon={<BadgeOutlined />} title="No Sponsored Users to Review" description="Users who need your approval, or whose access is ending, appear here." />}
            {queue.sponsored.slice(0, CARD_ROWS).map((u) => {
              const status = externalStatus(u);
              const ending = accessEndingSoon(u);
              return (
                <DashboardRow
                  key={u.id}
                  href={`${SPONSORED}/${u.id}`}
                  leading={<Avatar name={u.name} size="sm" kind="person" />}
                  title={u.name}
                  subtitle={u.accessEndsOn ? `${ending ? 'Access ends' : 'Access ended'} ${formatDate(u.accessEndsOn)}` : u.email}
                  trailing={<StatusChip dot={false} intent={ending ? 'warning' : status.intent} label={ending ? 'Ending Soon' : status.label} />}
                />
              );
            })}
          </Card>
        );
      case 'request-decisions': {
        const of = (s: string) => queue.decided.filter((r) => r.status === s).length;
        return (
          <Card hoverElevate title={title} icon={<DonutLarge />} action={<CardLink href={REQUESTS} label="Review Requests" />}>
            <div className="grid h-full place-items-center py-2">
              <DonutChart
                size={148}
                segments={[
                  { label: 'Pending', value: queue.requests.length, color: 'var(--ds-color-status-warning-mark)' },
                  { label: 'Approved', value: of('approved'), color: 'var(--ds-color-status-success-mark)' },
                  { label: 'Rejected', value: of('rejected'), color: 'var(--ds-color-status-danger-mark)' },
                ]}
                centerValue={String(queue.requests.length + queue.decided.length)}
                centerLabel="Total"
                ariaLabel="Access requests by decision"
              />
            </div>
          </Card>
        );
      }
    }
  };

  return (
    <CustomizableDashboard
      spec={REVIEWER_DASHBOARD}
      title={`Welcome, ${CURRENT_ACCOUNT.firstName}`}
      renderTile={renderTile}
      renderCard={renderCard}
      tileLabel={(id) => TILE[id].label}
      cardLabel={(id) => CARD_LABEL[id]}
    />
  );
}
