'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import Assignment from '@mui/icons-material/Assignment';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import Bolt from '@mui/icons-material/Bolt';
import BusinessOutlined from '@mui/icons-material/BusinessOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';
import DonutLarge from '@mui/icons-material/DonutLarge';
import FactCheck from '@mui/icons-material/FactCheck';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import LaptopOutlined from '@mui/icons-material/LaptopOutlined';
import MoreTimeOutlined from '@mui/icons-material/MoreTimeOutlined';
import Person from '@mui/icons-material/Person';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import WatchLater from '@mui/icons-material/WatchLater';
import { Card, CardLink, DonutChart, IconTile, IdentityCell, InfoRow, InfoRowGroup, StatTile, StatusChip, TextAction, type StatusIntent } from '@ds/components';
import { EndUserRequestStatusChip } from '@/components/product/access-requests';
import { CustomizableDashboard } from '@/components/product/dashboard/CustomizableDashboard';
import { CARD_ROWS, DashboardEmpty, DashboardRow } from '@/components/product/dashboard/DashboardList';
import { ApplicationIcon } from '@/components/product/directory/appResources';
import { infoIcon } from '@/components/product/directory/infoIcons';
import { ExtendAccessDrawer, type ExtendItem } from '@/components/product/enduser/ExtendAccessDrawer';
import { REQUEST_TYPE_META } from '@/components/product/review-requests/labels';
import { createAccessRequestDraft, listEndUserRequests } from '@/data/access-requests';
import type { AccessRequestType, EndUserRequestRow } from '@/data/access-request-types';
import { CURRENT_ACCOUNT } from '@/data/current-account';
import { END_USER_DASHBOARD, type EndUserCardId, type EndUserTileId } from '@/data/dashboard-layout';
import { myApplications, myBusinessRoles, myEntitlements, myTechnicalRoles } from '@/data/my-assets';
import { formatDate } from '@/lib/datetime';

const REQUESTS = '/iga/enduser/access-requests';
const ASSETS = '/iga/enduser/my-assets';
const DAY = 86_400_000;
/** Access that ends within this many days, or ended within them, is worth extending now. */
const WINDOW_DAYS = 30;

interface Mine {
  counts: Record<EndUserTileId, number>;
  expiring: ExtendItem[];
  requests: EndUserRequestRow[];
}

const daysLeft = (iso: string) => Math.ceil((Date.parse(iso) - Date.now()) / DAY);

function readMine(): Mine {
  const apps = myApplications();
  const technical = myTechnicalRoles();
  const business = myBusinessRoles();
  const held: ExtendItem[] = [
    ...apps.map((a) => ({ id: a.id, name: a.name, kind: 'application' as const, source: 'Application', accessTill: a.accessTill })),
    ...technical.map((r) => ({ id: r.id, name: r.name, kind: 'role' as const, source: 'Technical Role', risk: r.risk, accessTill: r.accessTill })),
    ...business.map((r) => ({ id: r.id, name: r.name, kind: 'role' as const, source: 'Business Role', risk: r.risk, accessTill: r.accessTill })),
  ];
  // What is about to end comes first; what just ended follows, the latest first.
  const order = (i: ExtendItem) => {
    const d = daysLeft(i.accessTill!);
    return d > 0 ? d : WINDOW_DAYS - d;
  };
  return {
    counts: { 'my-applications': apps.length, 'my-entitlements': myEntitlements().length, 'my-technical-roles': technical.length, 'my-business-roles': business.length },
    expiring: held.filter((i) => i.accessTill && Math.abs(daysLeft(i.accessTill)) <= WINDOW_DAYS).sort((a, b) => order(a) - order(b)),
    requests: listEndUserRequests(),
  };
}

const TILE: Record<EndUserTileId, { label: string; icon: React.ReactNode; href: string }> = {
  'my-applications': { label: 'Applications', icon: <AppsOutlined sx={{ fontSize: 22 }} />, href: `${ASSETS}/applications` },
  // Entitlements are listed inside their application.
  'my-entitlements': { label: 'Entitlements', icon: <ShieldOutlined sx={{ fontSize: 22 }} />, href: `${ASSETS}/applications` },
  'my-technical-roles': { label: 'Technical Roles', icon: <LaptopOutlined sx={{ fontSize: 22 }} />, href: `${ASSETS}/technical-roles` },
  'my-business-roles': { label: 'Business Roles', icon: <BusinessOutlined sx={{ fontSize: 22 }} />, href: `${ASSETS}/business-roles` },
};

const CARD_LABEL: Record<EndUserCardId, string> = {
  'expiring-access': 'Expiring Access',
  'my-requests': 'My Requests',
  'request-access': 'Request Access',
  'item-decisions': 'Recent Decisions',
  'request-status': 'Request Status',
  profile: 'Profile',
};

const REQUEST_TYPES: { type: AccessRequestType; label: string; hint: string; icon: React.ReactNode }[] = [
  { type: 'application', label: 'Application', hint: 'A new account in an application', icon: <AppsOutlined /> },
  { type: 'entitlement', label: 'Entitlement', hint: 'More access in an application you use', icon: <ShieldOutlined /> },
  { type: 'role', label: 'Technical Role', hint: 'The access a project or duty needs', icon: <LaptopOutlined /> },
];

const OUTCOME: Record<'approved' | 'rejected' | 'failed', { label: string; intent: StatusIntent }> = {
  approved: { label: 'Approved', intent: 'success' },
  rejected: { label: 'Rejected', intent: 'danger' },
  failed: { label: 'Failed', intent: 'danger' },
};

const requestHref = (r: EndUserRequestRow) => `${REQUESTS}/${r.id}?step=${r.status === 'draft' ? (r.items.length ? 'items' : 'for-whom') : 'preview'}`;

/** What was asked for, by name: "Write and 1 more". A draft may hold nothing yet. */
function requestTitle(r: EndUserRequestRow): string {
  const names = r.items.map((i) => i.entitlementName || i.applicationName).filter(Boolean);
  if (!names.length) return `New ${REQUEST_TYPE_META[r.type].label} Request`;
  return names.length === 1 ? names[0] : `${names[0]} and ${names.length - 1} more`;
}

/**
 * The end user's home: access that is about to end, their requests and how they were decided, and a
 * way to ask for more (PDR-0011).
 */
export default function EndUserDashboardPage() {
  const router = useRouter();
  // Store-backed: read after mount.
  const [mine, setMine] = React.useState<Mine | null>(null);
  React.useEffect(() => setMine(readMine()), []);
  const [extending, setExtending] = React.useState<ExtendItem | null>(null);

  const requests = mine?.requests ?? [];
  const expiring = mine?.expiring ?? [];
  const decisions = requests.flatMap((r) => r.items.flatMap((i) => (i.outcome ? [{ request: r, item: i, outcome: i.outcome }] : [])));

  /** Opens the empty draft already started for this type, so trying the card does not pile up drafts. */
  const startRequest = (type: AccessRequestType) => {
    const id = requests.find((r) => r.status === 'draft' && r.type === type && !r.items.length)?.id ?? createAccessRequestDraft(type).id;
    router.push(`${REQUESTS}/${id}?step=for-whom`);
  };

  const renderTile = (id: EndUserTileId) => <StatTile label={TILE[id].label} value={mine ? mine.counts[id] : '–'} icon={TILE[id].icon} tone="brand" href={TILE[id].href} />;

  const renderCard = (id: EndUserCardId) => {
    const title = CARD_LABEL[id];
    switch (id) {
      case 'expiring-access':
        return (
          <Card hoverElevate title={title} icon={<WatchLater />} padding="none">
            {mine && expiring.length === 0 && <DashboardEmpty icon={<ScheduleOutlined />} title="No Access Is Expiring" description={`Access that ends in the next ${WINDOW_DAYS} days appears here.`} />}
            {expiring.slice(0, CARD_ROWS).map((i) => {
              const days = daysLeft(i.accessTill!);
              return (
                <DashboardRow
                  key={i.id}
                  leading={
                    i.kind === 'application' ? (
                      <span className="grid h-9 w-9 shrink-0 place-items-center">
                        <ApplicationIcon id={i.id} name={i.name} size={28} />
                      </span>
                    ) : (
                      <IconTile icon={i.source === 'Business Role' ? <BusinessOutlined /> : <LaptopOutlined />} tone="neutral" />
                    )
                  }
                  title={i.name}
                  subtitle={`${i.source} · ${days > 0 ? `Ends in ${days} ${days === 1 ? 'day' : 'days'}` : `Ended ${formatDate(i.accessTill!)}`}`}
                  trailing={
                    <TextAction icon={<MoreTimeOutlined />} onClick={() => setExtending(i)} ariaLabel={`Extend access for ${i.name}`}>
                      Extend
                    </TextAction>
                  }
                />
              );
            })}
          </Card>
        );
      case 'my-requests':
        return (
          <Card hoverElevate title={title} icon={<Assignment />} action={requests.length > 0 && <CardLink href={REQUESTS} label="Access Requests" count={requests.length} />} padding="none">
            {mine && requests.length === 0 && <DashboardEmpty icon={<AssignmentOutlined />} title="No Requests Yet" description="Access you ask for appears here with its status." />}
            {requests.slice(0, CARD_ROWS).map((r) => (
              <DashboardRow
                key={r.id}
                href={requestHref(r)}
                leading={<IconTile icon={REQUEST_TYPES.find((t) => t.type === r.type)?.icon} tone="neutral" />}
                title={requestTitle(r)}
                subtitle={[r.reference, r.requestedForEmail === CURRENT_ACCOUNT.email ? '' : `For ${r.requestedForName}`].filter(Boolean).join(' · ')}
                trailing={<EndUserRequestStatusChip status={r.status} failedCount={r.items.filter((i) => i.outcome === 'failed').length} total={r.items.length} />}
              />
            ))}
          </Card>
        );
      case 'request-access':
        return (
          <Card hoverElevate title={title} icon={<Bolt />} padding="none">
            {REQUEST_TYPES.map((t) => (
              <DashboardRow
                key={t.type}
                onClick={() => startRequest(t.type)}
                leading={<IconTile icon={t.icon} tone="info" />}
                title={t.label}
                subtitle={t.hint}
                trailing={<ChevronRight sx={{ fontSize: 20 }} className="text-icon" />}
              />
            ))}
          </Card>
        );
      case 'item-decisions':
        return (
          <Card hoverElevate title={title} icon={<FactCheck />} padding="none">
            {mine && decisions.length === 0 && <DashboardEmpty icon={<FactCheckOutlined />} title="No Decisions Yet" description="Each item you request appears here once it is approved or rejected." />}
            {decisions.slice(0, CARD_ROWS).map(({ request, item, outcome }) => (
              <DashboardRow
                key={`${request.id}-${item.entitlementId}`}
                href={requestHref(request)}
                leading={<IconTile icon={REQUEST_TYPES.find((t) => t.type === request.type)?.icon} tone="neutral" />}
                title={item.entitlementName}
                subtitle={[item.applicationName, request.reference].filter(Boolean).join(' · ')}
                trailing={<StatusChip intent={OUTCOME[outcome].intent} label={OUTCOME[outcome].label} />}
              />
            ))}
          </Card>
        );
      case 'request-status': {
        const of = (...s: EndUserRequestRow['status'][]) => requests.filter((r) => s.includes(r.status)).length;
        return (
          <Card hoverElevate title={title} icon={<DonutLarge />} action={<CardLink href={REQUESTS} label="Access Requests" />}>
            <div className="grid h-full place-items-center py-2">
              <DonutChart
                size={148}
                segments={[
                  { label: 'Draft', value: of('draft'), color: 'var(--ds-color-status-info-mark)' },
                  { label: 'Pending', value: of('pending'), color: 'var(--ds-color-status-warning-mark)' },
                  { label: 'Completed', value: of('completed'), color: 'var(--ds-color-status-success-mark)' },
                  { label: 'Failed or Rejected', value: of('partial', 'rejected'), color: 'var(--ds-color-status-danger-mark)' },
                  { label: 'Expired', value: of('expired'), color: 'var(--ds-color-status-neutral-mark)' },
                ].filter((s) => s.value > 0)}
                centerValue={String(requests.length)}
                centerLabel="Total"
                ariaLabel="Your access requests by status"
              />
            </div>
          </Card>
        );
      }
      case 'profile':
        return (
          <Card hoverElevate title={title} icon={<Person />} padding="none">
            <div className="border-b border-border-subtle py-3">
              <IdentityCell name={CURRENT_ACCOUNT.name} email={CURRENT_ACCOUNT.email} />
            </div>
            <InfoRowGroup>
              <InfoRow icon={infoIcon.person} label="Username" value={CURRENT_ACCOUNT.username} />
              <InfoRow icon={infoIcon.jobTitle} label="Job Title" value={CURRENT_ACCOUNT.jobTitle} />
              <InfoRow icon={infoIcon.department} label="Department" value={CURRENT_ACCOUNT.department} />
            </InfoRowGroup>
          </Card>
        );
    }
  };

  return (
    <>
      <CustomizableDashboard
        spec={END_USER_DASHBOARD}
        title={`Welcome, ${CURRENT_ACCOUNT.firstName}`}
        renderTile={renderTile}
        renderCard={renderCard}
        tileLabel={(id) => TILE[id].label}
        cardLabel={(id) => CARD_LABEL[id]}
      />
      <ExtendAccessDrawer open={extending !== null} items={extending ? [extending] : []} onClose={() => setExtending(null)} />
    </>
  );
}
