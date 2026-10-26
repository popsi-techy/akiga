'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import UpdateOutlined from '@mui/icons-material/UpdateOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import { Avatar, Button, DataTable, Drawer, EmptyState, Input, Menu, StatusChip, useToast, type Column } from '@ds/components';
import { EntityAvatar, RiskScoreChip } from '@/components/product/directory';
import { AppBadge } from '@/components/product/sod/labels';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDate } from '@/lib/datetime';
import {
  myApplications,
  myBusinessRoles,
  myEntitlements,
  myTechnicalRoles,
  type MyApplication,
  type MyEntitlement,
  type MyRole,
} from '@/data/my-assets';
import { ExtendAccessDrawer, type ExtendItem } from './ExtendAccessDrawer';

export type AssetView = 'applications' | 'technical' | 'business';

/** Per-view copy: the page title, its one-line description, search and the request button. */
const VIEW_META: Record<AssetView, { title: string; description: string; search: string; request: string }> = {
  applications: {
    title: 'Applications',
    description: 'The applications you have access to. Open one, or manage the access you hold in it.',
    search: 'Search by name e.g. Salesforce',
    request: 'Request Application',
  },
  technical: {
    title: 'Technical Roles',
    description: 'The technical roles assigned to you, and when each one lapses.',
    search: 'Search by name e.g. Change Approver',
    request: 'Request Technical Role',
  },
  business: {
    title: 'Business Roles',
    description: 'The business roles assigned to you, and when each one lapses.',
    search: 'Search by name e.g. Finance Analyst',
    request: 'Request Business Role',
  },
};

/** Days until an ISO date; negative once it has passed. */
const daysUntil = (iso: string) => Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000);

/**
 * My Assets — what the signed-in end user holds. Three views, one per sidebar sub-item:
 *
 * - **Applications** as cards: the reader's question is "where do I go to work", so each
 *   card leads with Open App, and keeps the access chores (Extend Access, View
 *   Entitlements) one step back in its menu. Entitlements are not a view of their own any
 *   more — they belong to an application, so they open from its card.
 * - **Technical / Business Roles** as tables: a role has no "open", only a name, a risk
 *   and an expiry to scan down, which is what a table is for.
 */
export function MyAssetsScreen({ view }: { view: AssetView }) {
  const meta = VIEW_META[view];
  useSetBreadcrumbs([{ label: 'My Assets' }, { label: meta.title }]);
  const toast = useToast();
  const [query, setQuery] = React.useState('');

  // Seed-backed, read after mount so server and first client render agree.
  const [apps, setApps] = React.useState<MyApplication[]>([]);
  const [ents, setEnts] = React.useState<MyEntitlement[]>([]);
  const [techRoles, setTechRoles] = React.useState<MyRole[]>([]);
  const [bizRoles, setBizRoles] = React.useState<MyRole[]>([]);
  React.useEffect(() => {
    setApps(myApplications());
    setEnts(myEntitlements());
    setTechRoles(myTechnicalRoles());
    setBizRoles(myBusinessRoles());
  }, []);

  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [extendItems, setExtendItems] = React.useState<ExtendItem[] | null>(null);
  const [entitlementsOf, setEntitlementsOf] = React.useState<MyApplication | null>(null);

  const q = query.trim().toLowerCase();
  const has = (...fields: string[]) => !q || fields.some((f) => f.toLowerCase().includes(q));
  const shownApps = apps.filter((r) => has(r.name, r.description));
  const roles = view === 'technical' ? techRoles : bizRoles;
  const shownRoles = roles.filter((r) => has(r.name, r.description));

  const extendApp = (a: MyApplication) =>
    setExtendItems([{ id: a.id, name: a.name, kind: 'application', source: 'Application', accessTill: a.accessTill }]);
  const extendEntitlement = (e: MyEntitlement) =>
    setExtendItems([
      { id: e.id, name: e.name, kind: 'entitlement', source: e.application, application: e.application, risk: e.risk, accessTill: e.accessTill },
    ]);
  const extendRoles = (ids: string[]) => {
    const source = view === 'technical' ? 'Technical role' : 'Business role';
    const items = shownRoles
      .filter((r) => ids.includes(r.id))
      .map((r) => ({ id: r.id, name: r.name, kind: 'role' as const, source, risk: r.risk, accessTill: r.accessTill }));
    if (items.length) setExtendItems(items);
  };

  const requestNew = () => toast.info(`${meta.request} is not available in this prototype yet.`);

  const roleColumns: Column<MyRole>[] = [
    {
      id: 'name',
      header: 'Role',
      sortable: true,
      width: 280,
      value: (r) => r.name,
      render: (r) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={r.name} size="s" kind="entity" />
          <div className="min-w-0">
            <div className="truncate text-body-sm-strong text-text-primary">{r.name}</div>
            <div className="truncate text-caption text-text-secondary">{r.description}</div>
          </div>
        </div>
      ),
    },
    {
      id: 'risk',
      header: 'Risk Score',
      width: 140,
      wrap: true,
      sortable: true,
      value: (r) => r.risk,
      render: (r) => <RiskScoreChip score={r.risk} />,
    },
    {
      id: 'accessTill',
      header: 'Access Until',
      width: 160,
      sortable: true,
      value: (r) => (r.accessTill ? new Date(r.accessTill).getTime() : Number.MAX_SAFE_INTEGER),
      render: (r) => (
        <span className="tabular-nums text-text-secondary">{r.accessTill ? formatDate(r.accessTill) : 'Permanent'}</span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 130,
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={() => extendRoles([r.id])}
          aria-label={`Extend access for ${r.name}`}
          className="rounded-sm text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
        >
          Extend Access
        </button>
      ),
    },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0">
        <h1 className="text-h2 tracking-tight text-text-primary">{meta.title}</h1>
        <p className="mt-1 text-body text-text-secondary">{meta.description}</p>
      </div>

      <div className="mb-4 mt-5 flex shrink-0 flex-wrap items-center gap-3">
        <div className="w-full sm:w-[280px]">
          <Input
            size="sm"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={meta.search}
            aria-label={meta.search}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        <div className="ml-auto">
          <Button startIcon={<AddOutlined />} onClick={requestNew}>
            {meta.request}
          </Button>
        </div>
      </div>

      {view === 'applications' ? (
        shownApps.length === 0 ? (
          <div className="grid min-h-0 flex-1 place-items-center">
            <EmptyState
              size="md"
              icon={<AppsOutlined />}
              title={apps.length === 0 ? 'No Applications Yet' : 'No Applications Match'}
              description={
                apps.length === 0 ? 'Applications you have access to will appear here.' : 'Try a different search term.'
              }
            />
          </div>
        ) : (
          <div className="ds-scroll min-h-0 flex-1 overflow-y-auto pb-1">
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {shownApps.map((a) => (
                <AppCard
                  key={a.id}
                  app={a}
                  onOpen={() => toast.info(`Opening ${a.name} is not available in this prototype yet.`)}
                  onExtend={() => extendApp(a)}
                  onEntitlements={() => setEntitlementsOf(a)}
                />
              ))}
            </div>
          </div>
        )
      ) : (
        // Selection and its docked strip are DataTable's own; the bulk action is the strip's toolbar.
        <div className="flex min-h-0 flex-1 flex-col">
          <DataTable<MyRole>
            layout="fixed"
            columns={roleColumns}
            rows={shownRoles}
            fillHeight
            selectable
            selectedIds={selectedIds}
            onSelectionChange={setSelectedIds}
            highlightSelectedRows={false}
            selectionToolbar={
              <Button size="sm" variant="tertiary" startIcon={<UpdateOutlined />} onClick={() => extendRoles(selectedIds)}>
                Extend Access
              </Button>
            }
            emptyTitle={roles.length === 0 ? `No ${meta.title} Yet` : `No ${meta.title} Match`}
            emptyMessage={
              roles.length === 0
                ? `${meta.title} assigned to you will appear here.`
                : 'Try a different search term.'
            }
          />
        </div>
      )}

      <AppEntitlementsDrawer
        app={entitlementsOf}
        entitlements={entitlementsOf ? ents.filter((e) => e.applicationId === entitlementsOf.id) : []}
        onClose={() => setEntitlementsOf(null)}
        onExtend={extendEntitlement}
      />

      <ExtendAccessDrawer
        open={extendItems !== null}
        items={extendItems ?? []}
        onClose={() => setExtendItems(null)}
        onSubmitted={() => setSelectedIds([])}
      />
    </div>
  );
}

/** When access ends, said as a fact; a warning chip once it is within 30 days. */
function AccessUntil({ accessTill }: { accessTill: string | null }) {
  if (!accessTill) return <>Permanent</>;
  const days = daysUntil(accessTill);
  if (days <= 30) {
    return (
      <StatusChip
        intent="warning"
        dot={false}
        label={days <= 0 ? 'Expired' : `Expires in ${days} ${days === 1 ? 'day' : 'days'}`}
      />
    );
  }
  return <span className="tabular-nums">{formatDate(accessTill)}</span>;
}

/**
 * One application the user can reach — the same card shape as an emergency-access profile:
 * the logo with the ⋮ menu across from it, the name and what the app is for, then the facts
 * about the access in a grey panel (label left, value right), then Open App.
 *
 * Open App is the card's one button; Extend Access and View Entitlements are chores, so they
 * sit in the ⋮ menu. The entitlement count in the panel opens the same list.
 */
function AppCard({
  app,
  onOpen,
  onExtend,
  onEntitlements,
}: {
  app: MyApplication;
  onOpen: () => void;
  onExtend: () => void;
  onEntitlements: () => void;
}) {
  return (
    <article className="flex h-full flex-col rounded-xl border border-border bg-surface p-5 transition-shadow duration-200 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <AppBadge app={app.name} size={40} appearance="logo" />
        <span className="-mr-2 -mt-1 shrink-0">
          <Menu
            ariaLabel={`More actions for ${app.name}`}
            items={[
              { label: 'Extend Access', icon: <UpdateOutlined sx={{ fontSize: 18 }} />, onClick: onExtend },
              { label: 'View Entitlements', icon: <ShieldOutlined sx={{ fontSize: 18 }} />, onClick: onEntitlements },
            ]}
          />
        </span>
      </div>

      <h3 className="mt-3 truncate text-body-strong text-text-primary">{app.name}</h3>
      <p className="mt-0.5 truncate text-body-sm text-text-secondary" title={app.description}>
        {app.description}
      </p>

      <dl className="mt-4 flex flex-col gap-2.5 rounded-lg border border-border-subtle bg-subtle px-4 py-3">
        <FactRow icon={<ShieldOutlined sx={{ fontSize: 16 }} />} label="Entitlements">
          <button
            type="button"
            onClick={onEntitlements}
            aria-label={`View ${app.entitlementCount} entitlements in ${app.name}`}
            className="rounded-sm tabular-nums text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            {app.entitlementCount}
          </button>
        </FactRow>
        <FactRow icon={<ScheduleOutlined sx={{ fontSize: 16 }} />} label="Access Until">
          <AccessUntil accessTill={app.accessTill} />
        </FactRow>
      </dl>

      <div className="mt-auto pt-4">
        {/* The app's own sign-in page; a placeholder until each app carries its launch URL. */}
        <Button fullWidth size="sm" variant="secondary" endIcon={<OpenInNewOutlined sx={{ fontSize: 16 }} />} onClick={onOpen}>
          Open App
        </Button>
      </div>
    </article>
  );
}

/** One fact in the card's grey panel: icon and label on the left, the value beside them. */
function FactRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-6 items-center gap-2">
      <span className="flex shrink-0 text-icon-subtle" aria-hidden>
        {icon}
      </span>
      <dt className="w-28 shrink-0 text-body-sm text-text-secondary">{label}</dt>
      <dd className="min-w-0 flex-1 truncate text-body-sm text-text-primary">{children}</dd>
    </div>
  );
}

/** The entitlements the user holds in one application, each with its own Extend Access. */
function AppEntitlementsDrawer({
  app,
  entitlements,
  onClose,
  onExtend,
}: {
  app: MyApplication | null;
  entitlements: MyEntitlement[];
  onClose: () => void;
  onExtend: (e: MyEntitlement) => void;
}) {
  return (
    <Drawer
      open={app !== null}
      onClose={onClose}
      leading={app ? <AppBadge app={app.name} size={44} appearance="logo" /> : undefined}
      title={`Entitlements (${entitlements.length})`}
      subtitle={app ? `What you hold in ${app.name}.` : undefined}
      // Wide enough for the table's four columns without a sideways scroll.
      width={600}
      footer={
        <Button variant="tertiary" onClick={onClose}>
          Close
        </Button>
      }
    >
      {entitlements.length === 0 ? (
        <EmptyState
          size="md"
          icon={<ShieldOutlined />}
          title="No Entitlements"
          description="You have an account here, but no entitlements on it."
        />
      ) : (
        <DataTable<MyEntitlement>
          layout="fixed"
          paginated={false}
          rows={entitlements}
          columns={[
            {
              id: 'name',
              header: 'Entitlement',
              sortable: true,
              width: 200,
              value: (e) => e.name,
              render: (e) => (
                <div className="flex min-w-0 items-center gap-2.5">
                  <EntityAvatar kind="entitlement" name={e.name} />
                  <span className="min-w-0 truncate text-body-sm-strong text-text-primary" title={e.name}>
                    {e.name}
                  </span>
                </div>
              ),
            },
            {
              id: 'risk',
              header: 'Risk Score',
              sortable: true,
              width: 124,
              wrap: true,
              value: (e) => e.risk,
              render: (e) => <RiskScoreChip score={e.risk} />,
            },
            {
              id: 'accessTill',
              header: 'Access Until',
              sortable: true,
              width: 132,
              value: (e) => (e.accessTill ? Date.parse(e.accessTill) : Number.MAX_SAFE_INTEGER),
              render: (e) => (
                <span className="tabular-nums text-text-secondary">
                  {e.accessTill ? formatDate(e.accessTill) : 'Permanent'}
                </span>
              ),
            },
            {
              id: 'actions',
              header: 'Actions',
              align: 'right',
              width: 88,
              render: (e) => (
                <button
                  type="button"
                  onClick={() => onExtend(e)}
                  aria-label={`Extend access for ${e.name}`}
                  className="rounded-sm text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                >
                  Extend
                </button>
              ),
            },
          ]}
        />
      )}
    </Drawer>
  );
}

export default MyAssetsScreen;
