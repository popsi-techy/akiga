'use client';

import * as React from 'react';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import AssignmentLate from '@mui/icons-material/AssignmentLate';
import BusinessCenterOutlined from '@mui/icons-material/BusinessCenterOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import WorkOutlineOutlined from '@mui/icons-material/WorkOutlineOutlined';
import Badge from '@mui/icons-material/Badge';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import Campaign from '@mui/icons-material/Campaign';
import CampaignOutlined from '@mui/icons-material/CampaignOutlined';
import DonutLarge from '@mui/icons-material/DonutLarge';
import GppMaybe from '@mui/icons-material/GppMaybe';
import SwapHorizontalCircle from '@mui/icons-material/SwapHorizontalCircle';
import CompareArrowsOutlined from '@mui/icons-material/CompareArrowsOutlined';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import TaskOutlined from '@mui/icons-material/TaskOutlined';
import { Avatar, Card, CardLink, DonutChart, StatTile, StatusChip } from '@ds/components';
import { ApplicationIcon } from '@/components/product/directory/appResources';
import { RiskScoreChip } from '@/components/product/directory/RiskScoreChip';
import { externalStatus } from '@/components/product/directory';
import { CustomizableDashboard } from '@/components/product/dashboard/CustomizableDashboard';
import { DashboardGreeting } from '@/components/product/dashboard/DashboardGreeting';
import { CARD_ROWS, DashboardEmpty, DashboardRow, DueLabel, isOverdue } from '@/components/product/dashboard/DashboardList';
import { REQUEST_TYPE_META } from '@/components/product/review-requests/labels';
import { REVIEWER_DASHBOARD, type ReviewerCardId, type ReviewerTileId } from '@/data/dashboard-layout';
import { accessEndingSoon, listApplications, listBusinessRoleRows, listEntitlementRows, listTechnicalRoleRows } from '@/data/directory';
import { listCertifications } from '@/data/certifications';
import { changeDetails, oobTypeMeta } from '@/data/out-of-band';
import { EMPTY_REVIEWER_QUEUE, listReviewerCertifications, readReviewerQueue, type ReviewRow, type ReviewerQueue } from '@/data/reviewer-queue';
import { formatDate } from '@/lib/datetime';

const REQUESTS = '/iga/reviewer/review-requests';
const CERTIFICATIONS = '/iga/reviewer/access-certification';
const WORK_ITEMS = '/iga/reviewer/work-items';
const VIOLATIONS = '/iga/reviewer/sod-resolution-v3';
const SPONSORED = '/iga/reviewer/sponsored-users';

// As on the product's Governance Dashboard: what the organization governs, counted. Read-only for a reviewer.
const TILE: Record<ReviewerTileId, { label: string; icon: React.ReactNode }> = {
  applications: { label: 'Applications', icon: <AppsOutlined sx={{ fontSize: 22 }} /> },
  'business-roles': { label: 'Business Roles', icon: <BusinessCenterOutlined sx={{ fontSize: 22 }} /> },
  'technical-roles': { label: 'Technical Roles', icon: <WorkOutlineOutlined sx={{ fontSize: 22 }} /> },
  entitlements: { label: 'Entitlements', icon: <ShieldOutlined sx={{ fontSize: 22 }} /> },
};

const CARD_LABEL: Record<ReviewerCardId, string> = {
  'certification-status': 'Access Certification',
  'certification-progress': 'Pending Access Certifications',
  'request-decisions': 'Access Request',
  'pending-requests': 'Pending Access Requests',
  'work-items-list': 'Out-of-Band Changes',
  'sponsored-users': 'Sponsored Users to Review',
  'sod-violations': 'Open SoD Policy Violations',
};

/** A chart sits beside a list that takes twice its width, as on the product. */
const WIDE: ReviewerCardId[] = ['certification-progress', 'pending-requests'];

/** The reviewer's certifications: done, still open, and those whose recurrence has ended. */
function certificationStatus(rows: ReviewRow[]) {
  const ended = new Set(
    listCertifications()
      .filter((c) => c.timeline.recurrenceEndOn && Date.parse(c.timeline.recurrenceEndOn) < Date.now())
      .map((c) => c.id),
  );
  return {
    completed: rows.filter((r) => r.submitted).length,
    pending: rows.filter((r) => !r.submitted).length,
    stopped: rows.filter((r) => ended.has(r.id)).length,
  };
}

/**
 * The reviewer's home: everything that waits for their decision, one tile and one card per queue in
 * the sidebar, the earliest due first. Each row opens the item itself (PDR-0011).
 */
export default function ReviewerDashboardPage() {
  // Store-backed: read after mount.
  const [queue, setQueue] = React.useState<ReviewerQueue>(EMPTY_REVIEWER_QUEUE);
  const [loaded, setLoaded] = React.useState(false);
  const [counts, setCounts] = React.useState<Record<ReviewerTileId, number> | null>(null);
  const [certs, setCerts] = React.useState({ completed: 0, pending: 0, stopped: 0 });
  React.useEffect(() => {
    setQueue(readReviewerQueue());
    setCounts({
      applications: listApplications().length,
      'business-roles': listBusinessRoleRows().length,
      'technical-roles': listTechnicalRoleRows().length,
      entitlements: listEntitlementRows().length,
    });
    setCerts(certificationStatus(listReviewerCertifications()));
    setLoaded(true);
  }, []);

  const renderTile = (id: ReviewerTileId) => {
    const t = TILE[id];
    return <StatTile label={t.label} value={counts ? counts[id] : '–'} icon={t.icon} tone="brand" />;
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
                subtitle={`${c.decided} of ${c.total} decided`}
                trailing={<DueLabel date={c.dueOn} />}
              />
            ))}
          </Card>
        );
      case 'sod-violations':
        return (
          <Card hoverElevate title={title} icon={<GppMaybe />} action={queue.violations.length > 0 && <CardLink href={VIOLATIONS} label="SoD Policy Violation" count={queue.violations.length} />} padding="none">
            {loaded && queue.violations.length === 0 && <DashboardEmpty icon={<PolicyOutlined />} title="No Open Violations" description="SoD policy violations assigned to you appear here." />}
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
          <Card hoverElevate title={title} icon={<SwapHorizontalCircle />} action={queue.workItems.length > 0 && <CardLink href={WORK_ITEMS} label="Out-of-Band Changes" count={queue.workItems.length} />} padding="none">
            {loaded && queue.workItems.length === 0 && <DashboardEmpty icon={<CompareArrowsOutlined />} title="No Open Out-of-Band Changes" description="Changes made outside the product that need your decision appear here." />}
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
      case 'certification-status':
        return (
          <Card hoverElevate title={title} icon={<Campaign />} action={<CardLink href={CERTIFICATIONS} label="Access Certification" />}>
            <div className="grid h-full place-items-center py-2">
              <DonutChart
                size={144}
                thickness={14}
                segments={[
                  { label: 'Completed', value: certs.completed, color: 'var(--ds-color-status-success-mark)' },
                  { label: 'Pending', value: certs.pending, color: 'var(--ds-color-status-warning-mark)' },
                  { label: 'Stopped Recurrences', value: certs.stopped, color: 'var(--ds-color-status-danger-mark)' },
                ]}
                centerValue={String(certs.completed + certs.pending)}
                centerLabel="Total"
                ariaLabel="Access certifications by status"
              />
            </div>
          </Card>
        );
      case 'request-decisions':
        return (
          <Card hoverElevate title={title} icon={<DonutLarge />} action={<CardLink href={REQUESTS} label="Review Requests" />}>
            <div className="grid h-full place-items-center py-2">
              <DonutChart
                size={144}
                thickness={14}
                segments={[
                  { label: 'Completed', value: queue.decided.length, color: 'var(--ds-color-status-success-mark)' },
                  { label: 'Pending', value: queue.requests.length, color: 'var(--ds-color-status-warning-mark)' },
                ]}
                centerValue={String(queue.requests.length + queue.decided.length)}
                centerLabel="Total"
                ariaLabel="Access requests by decision"
              />
            </div>
          </Card>
        );
    }
  };

  return (
    <CustomizableDashboard
      spec={REVIEWER_DASHBOARD}
      title={<DashboardGreeting />}
      renderTile={renderTile}
      renderCard={renderCard}
      tileLabel={(id) => TILE[id].label}
      cardLabel={(id) => CARD_LABEL[id]}
      cardWeight={(id) => (WIDE.includes(id) ? 2 : 1)}
    />
  );
}
