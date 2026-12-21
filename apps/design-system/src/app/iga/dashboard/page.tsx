'use client';

import * as React from 'react';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import VerifiedOutlined from '@mui/icons-material/VerifiedOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined';
import Campaign from '@mui/icons-material/Campaign';
import CampaignOutlined from '@mui/icons-material/CampaignOutlined';
import WatchLater from '@mui/icons-material/WatchLater';
import Bolt from '@mui/icons-material/Bolt';
import GppGood from '@mui/icons-material/GppGood';
import GppMaybe from '@mui/icons-material/GppMaybe';
import Groups from '@mui/icons-material/Groups';
import {
  StatTile,
  DonutChart,
  Card,
  CardLink,
  IconTile,
  StatusChip,
  Avatar,
  Button,
  Drawer,
  Input,
  useToast,
} from '@ds/components';
import { RiskScoreChip } from '@/components/product/directory/RiskScoreChip';
import { formatDate } from '@/lib/datetime';
import { getDashboardData } from '@/data/dashboard';
import { SodUsersCard } from '@/components/product/sod/SodUsersCard';
import type { Tone } from '@/data/seed';
import { ADMIN_DASHBOARD, type CardId, type TileId } from '@/data/dashboard-layout';
import { CustomizableDashboard } from '@/components/product/dashboard/CustomizableDashboard';
import { DashboardGreeting } from '@/components/product/dashboard/DashboardGreeting';

/* Presentation maps (data comes from the dashboard service). */
/** Where each KPI's population lives — a count that can be listed opens its list. */
const KPI_HREF: Record<string, string> = {
  applications: '/iga/directory/applications',
  identities: '/iga/directory/user-identities',
  entitlements: '/iga/directory/entitlements',
  orphans: '/iga/directory/app-accounts?tab=orphans',
};

const KPI_ICONS: Record<string, React.ReactNode> = {
  applications: <AppsOutlined sx={{ fontSize: 22 }} />,
  identities: <PeopleOutlined sx={{ fontSize: 22 }} />,
  entitlements: <VerifiedUserOutlined sx={{ fontSize: 22 }} />,
  orphans: <PersonOffOutlined sx={{ fontSize: 22 }} />,
};

// Donut segments are chart marks (`status.*.mark`) — the readable hue of each intent.
// `brand` is not a status and should not reach a donut; it falls back to neutral so a
// stray brand tone never paints a segment the product's own orange.
const DONUT_COLOR: Record<Tone, string> = {
  brand: 'var(--ds-color-status-neutral-mark)',
  info: 'var(--ds-color-status-info-mark)',
  success: 'var(--ds-color-status-success-mark)',
  warning: 'var(--ds-color-status-warning-mark)',
  danger: 'var(--ds-color-status-danger-mark)',
  neutral: 'var(--ds-color-status-neutral-mark)',
};

// Icons go in a DS IconTile, which sizes them — so no `sx` here. Each action has its own tone,
// so the four read apart at a glance; the KPI tiles above stay brand.
const QUICK_ACTIONS = [
  { id: 'onboard', label: 'Onboard Application', icon: <AppsOutlined />, tone: 'info' as const },
  { id: 'sod', label: 'Create SoD Policy', icon: <PolicyOutlined />, tone: 'danger' as const },
  { id: 'cert', label: 'Create Access Certification', icon: <CampaignOutlined />, tone: 'success' as const },
  { id: 'config', label: 'Configuration', icon: <SettingsOutlined />, tone: 'neutral' as const },
];


const CARD_LABEL: Record<CardId, string> = {
  'access-cert': 'Access Certification',
  deadlines: 'Upcoming Deadlines',
  'quick-actions': 'Quick Actions',
  'sod-policies': 'SoD Policies',
  'high-risk-sod': 'High-Risk SoD Policies',
  'sod-users': 'User Identities With SoD Policy Violations',
};

function ListRow({ children }: { children: React.ReactNode }) {
  // 4px in from the card's hairlines, like every card list row (the Overview's Recent Activity).
  return <div className="flex items-center gap-3 border-b border-border-subtle px-1 py-3 last:border-0">{children}</div>;
}

export default function DashboardPage() {
  const toast = useToast();
  const [onboardOpen, setOnboardOpen] = React.useState(false);
  const [onboardName, setOnboardName] = React.useState('');
  const data = getDashboardData();

  const certSegments = data.certification.segments.map((s) => ({
    label: s.label,
    value: s.value,
    color: DONUT_COLOR[s.tone],
  }));
  const sodSegments = data.sod.segments.map((s) => ({
    label: s.label,
    value: s.value,
    color: DONUT_COLOR[s.tone],
  }));

  const runQuickAction = (id: string) => {
    if (id === 'onboard') {
      setOnboardName('');
      return setOnboardOpen(true);
    }
    toast.info('This flow is not built yet — coming soon.');
  };

  const KPI_BY_KEY = new Map(data.kpis.map((k) => [k.key, k]));
  const renderTile = (id: TileId) => {
    const k = KPI_BY_KEY.get(id);
    // One tone for the row of KPIs: brand, so no figure looks more alarming than another.
    return k ? <StatTile label={k.label} value={k.value} icon={KPI_ICONS[k.key]} tone="brand" href={KPI_HREF[k.key]} /> : null;
  };

  const renderCard = (id: CardId) => {
    switch (id) {
      case 'access-cert':
      return (
          <Card
            hoverElevate
            title="Access Certification"
            icon={<Campaign />}
            // A chart: the arrow (ADR-0031).
            action={<CardLink href="/iga/certifications" label="Access Certification" />}
          >
            <div className="py-2">
              <DonutChart
                size={144}
                thickness={14}
                segments={certSegments}
                centerValue={String(data.certification.total)}
                centerLabel="Total"
                ariaLabel="Access certification status breakdown"
              />
            </div>
          </Card>
      );
      case 'deadlines':
      return (
          <Card
            hoverElevate
            title="Upcoming Deadlines"
            icon={<WatchLater />}
            // A list: Show All (n) (ADR-0031).
            action={<CardLink href="/iga/certifications" label="Access Certification" count={data.deadlines.length} />}
            padding="none"
          >
            <div>
              {data.deadlines.map((d) => (
                <ListRow key={d.id}>
                  <Avatar name={d.name} initials={d.name[0]} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-body-medium text-text-primary">{d.name}</div>
                    <div className="truncate text-caption text-text-secondary">{d.scope}</div>
                  </div>
                  {'tone' in d.due ? (
                    <StatusChip intent={d.due.tone} dot={false} label={d.due.label} />
                  ) : (
                    <span className="text-body-sm text-text-secondary">{formatDate(d.due.date)}</span>
                  )}
                </ListRow>
              ))}
            </div>
          </Card>
      );
      case 'quick-actions':
      return (
          <Card hoverElevate title="Quick Actions" icon={<Bolt />} padding="none">
            <div>
              {QUICK_ACTIONS.map((a) => (
                <button
                  key={a.id}
                  onClick={() => runQuickAction(a.id)}
                  className="flex w-full items-center gap-3 border-b border-border-subtle px-1 py-3.5 text-left last:border-0 hover:bg-surface-hover"
                >
                  <IconTile icon={a.icon} tone={a.tone} />
                  <span className="flex-1 text-body-medium text-text-primary">{a.label}</span>
                  <ChevronRightOutlined sx={{ fontSize: 20, color: 'var(--ds-color-icon-default)' }} />
                </button>
              ))}
            </div>
          </Card>
      );
      case 'sod-policies':
      return (
          <Card
            hoverElevate
            title="SoD Policies"
            icon={<GppGood />}
            action={<CardLink href="/iga/sod-policies" label="SoD Policies" />}
          >
            <div className="py-2">
              <DonutChart
                size={144}
                thickness={14}
                segments={sodSegments}
                centerValue={String(data.sod.total)}
                centerLabel="Policies"
                ariaLabel="SoD policy status breakdown"
              />
            </div>
          </Card>
      );
      case 'high-risk-sod':
      return (
          <Card
            hoverElevate
            title="High-Risk SoD Policies"
            icon={<GppMaybe />}
            action={<CardLink href="/iga/sod-policies" label="SoD Policies" count={data.sod.highRisk.length} />}
            padding="none"
          >
            <div>
              {data.sod.highRisk.map((p) => (
                <ListRow key={p.id}>
                  <Avatar name={p.name} initials={p.name[0]} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-body-medium text-text-primary">{p.name}</div>
                    <div className="truncate text-caption text-text-secondary">{p.area}</div>
                  </div>
                  {/* A count of violations, not a risk score — said as one. */}
                  <StatusChip intent="danger" dot={false} label={`${p.count} Violations`} />
                </ListRow>
              ))}
            </div>
          </Card>
      );
      case 'sod-users':
        return <SodUsersCard />;
    }
  };

  return (
    <div>
      <CustomizableDashboard
        spec={ADMIN_DASHBOARD}
        title={<DashboardGreeting />}
        renderTile={renderTile}
        renderCard={renderCard}
        tileLabel={(id) => KPI_BY_KEY.get(id)?.label ?? id}
        cardLabel={(id) => CARD_LABEL[id]}
        // The list cards are a little wider, so their names and chips fit.
        cardWeight={(id) => (id === 'deadlines' || id === 'high-risk-sod' ? 1.25 : 1)}
      />

      {/* Onboard Application drawer */}
      <Drawer
        open={onboardOpen}
        onClose={() => setOnboardOpen(false)}
        title="Onboard Application"
        subtitle="Register an application to govern its access."
        icon={<AppsOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOnboardOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!onboardName.trim()}
              onClick={() => {
                if (!onboardName.trim()) return;
                setOnboardOpen(false);
                toast.success('Application onboarding started.');
              }}
            >
              Continue
            </Button>
          </>
        }
      >
        <>
          <Input label="Application Name" required placeholder="Enter the application name e.g. Salesforce" size="sm" value={onboardName} onChange={(e) => setOnboardName(e.target.value)} />
          <Input label="Owner" required placeholder="Enter the owner's email e.g. amelia.ford@acme.com" size="sm" />
          <Input label="Description" placeholder="Describe what it is used for e.g. CRM for the Sales team" size="sm" multiline minRows={3} />
        </>
      </Drawer>
    </div>
  );
}
