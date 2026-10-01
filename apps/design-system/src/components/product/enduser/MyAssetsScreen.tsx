'use client';

import * as React from 'react';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import LaptopOutlined from '@mui/icons-material/LaptopOutlined';
import BusinessOutlined from '@mui/icons-material/BusinessOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import UpdateOutlined from '@mui/icons-material/UpdateOutlined';
import { Button, DataTable, Input, Tabs, useToast, type Column } from '@ds/components';
import { RiskScoreChip } from '@/components/product/directory';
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

type AssetTab = 'applications' | 'entitlements' | 'technical' | 'business';

/** Per-tab copy for the toolbar — the search placeholder and the request button. */
const TAB_META: Record<AssetTab, { search: string; request: string }> = {
  applications: { search: 'Search applications', request: 'Request application' },
  entitlements: { search: 'Search entitlements', request: 'Request entitlement' },
  technical: { search: 'Search technical roles', request: 'Request technical role' },
  business: { search: 'Search business roles', request: 'Request business role' },
};

/**
 * My Assets — what the signed-in end user holds, split by kind: the applications
 * they have an account in, the entitlements on those accounts, and the technical
 * and business roles they belong to. One tab per kind, each a plain table.
 */
export function MyAssetsScreen() {
  const toast = useToast();
  // Only Entitlements is live for now; the other kinds are catalogued as "coming soon".
  const [tab, setTab] = React.useState<AssetTab>('entitlements');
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
  const switchTab = (next: AssetTab) => {
    setTab(next);
    setQuery('');
    setSelectedIds([]);
  };

  // Extend access opens a two-step drawer over the current selection (a single row
  // from its action menu, or the whole selection from the bar). Items are built
  // from the active tab so each carries the right source label and current expiry.
  const [extendItems, setExtendItems] = React.useState<ExtendItem[] | null>(null);
  const openExtend = (ids: string[]) => {
    const has = (r: { id: string }) => ids.includes(r.id);
    let items: ExtendItem[] = [];
    if (tab === 'applications') {
      items = shownApps.filter(has).map((r) => ({ id: r.id, name: r.name, source: 'Application', accessTill: r.accessTill }));
    } else if (tab === 'entitlements') {
      // Entitlements carry the parent application and a risk score, each its own column.
      items = shownEnts.filter(has).map((r) => ({
        id: r.id,
        name: r.name,
        source: r.application,
        application: r.application,
        risk: r.risk,
        accessTill: r.accessTill,
      }));
    } else if (tab === 'technical') {
      items = shownTech.filter(has).map((r) => ({ id: r.id, name: r.name, source: 'Technical role', risk: r.risk, accessTill: r.accessTill }));
    } else {
      items = shownBiz.filter(has).map((r) => ({ id: r.id, name: r.name, source: 'Business role', risk: r.risk, accessTill: r.accessTill }));
    }
    if (items.length) setExtendItems(items);
  };

  // Shared trailing columns — the access expiry and a per-row action menu.
  function accessTillCol<T extends { accessTill: string | null }>(): Column<T> {
    return {
      id: 'accessTill',
      header: 'Access Until',
      width: 150,
      sortable: true,
      value: (r) => (r.accessTill ? new Date(r.accessTill).getTime() : Number.MAX_SAFE_INTEGER),
      render: (r) => (
        <span className="tabular-nums text-text-secondary">
          {r.accessTill ? formatDate(r.accessTill) : 'Permanent'}
        </span>
      ),
    };
  }
  function actionsCol<T extends { id: string; name: string }>(): Column<T> {
    return {
      id: 'actions',
      header: 'Actions',
      width: 130,
      align: 'right',
      // One action per row, so a direct text link reads clearer than a kebab that
      // hides a single item behind an extra click.
      render: (r) => (
        <button
          type="button"
          onClick={() => openExtend([r.id])}
          aria-label={`Extend access for ${r.name}`}
          className="rounded-sm text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
        >
          Extend access
        </button>
      ),
    };
  }

  const q = query.trim().toLowerCase();
  const has = (...fields: string[]) => !q || fields.some((f) => f.toLowerCase().includes(q));
  const shownApps = apps.filter((r) => has(r.name, r.description));
  const shownEnts = ents.filter((r) => has(r.name, r.application));
  const shownTech = techRoles.filter((r) => has(r.name, r.description));
  const shownBiz = bizRoles.filter((r) => has(r.name, r.description));

  const requestNew = () => toast.info(`${TAB_META[tab].request} isn’t available in this prototype yet.`);

  const iconTile = (icon: React.ReactNode) => (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-brand-subtle text-icon-brand">{icon}</span>
  );

  const appColumns: Column<MyApplication>[] = [
    {
      id: 'name',
      header: 'Application',
      sortable: true,
      value: (r) => r.name,
      render: (r) => (
        <div className="flex items-center gap-3">
          {iconTile(<AppsOutlined sx={{ fontSize: 18 }} />)}
          <div className="min-w-0">
            <div className="truncate text-body-sm-strong text-text-primary">{r.name}</div>
            <div className="truncate text-caption text-text-secondary">{r.description}</div>
          </div>
        </div>
      ),
    },
    {
      id: 'entitlements',
      header: 'Entitlements',
      width: 130,
      align: 'right',
      sortable: true,
      value: (r) => r.entitlementCount,
      render: (r) => <span className="tabular-nums text-text-secondary">{r.entitlementCount}</span>,
    },
    accessTillCol<MyApplication>(),
    actionsCol<MyApplication>(),
  ];

  const entColumns: Column<MyEntitlement>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      sortable: true,
      value: (r) => r.name,
      render: (r) => (
        <div className="flex items-center gap-3">
          {iconTile(<ShieldOutlined sx={{ fontSize: 18 }} />)}
          <span className="truncate text-body-sm-strong text-text-primary">{r.name}</span>
        </div>
      ),
    },
    { id: 'application', header: 'Application', width: '28%', sortable: true, value: (r) => r.application, render: (r) => <span className="text-text-secondary">{r.application}</span> },
    {
      id: 'risk',
      header: 'Risk',
      width: 140,
      wrap: true,
      sortable: true,
      value: (r) => r.risk,
      render: (r) => <RiskScoreChip score={r.risk} />,
    },
    accessTillCol<MyEntitlement>(),
    actionsCol<MyEntitlement>(),
  ];

  const roleColumns = (icon: React.ReactNode): Column<MyRole>[] => [
    {
      id: 'name',
      header: 'Role',
      sortable: true,
      value: (r) => r.name,
      render: (r) => (
        <div className="flex items-center gap-3">
          {iconTile(icon)}
          <div className="min-w-0">
            <div className="truncate text-body-sm-strong text-text-primary">{r.name}</div>
            <div className="truncate text-caption text-text-secondary">{r.description}</div>
          </div>
        </div>
      ),
    },
    {
      id: 'risk',
      header: 'Risk',
      width: 140,
      wrap: true,
      sortable: true,
      value: (r) => r.risk,
      render: (r) => <RiskScoreChip score={r.risk} />,
    },
    accessTillCol<MyRole>(),
    actionsCol<MyRole>(),
  ];

  // The bulk action lives in DataTable's own selection strip (its selectionToolbar).
  const bulkBar = (
    <Button size="sm" variant="tertiary" startIcon={<UpdateOutlined />} onClick={() => openExtend(selectedIds)}>
      Extend access
    </Button>
  );

  const activeTable =
    tab === 'applications' ? (
      <DataTable<MyApplication>
        layout="fixed"
        columns={appColumns}
        rows={shownApps}
        fillHeight
        selectable
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        highlightSelectedRows={false}
        selectionToolbar={bulkBar}
        emptyTitle={apps.length === 0 ? 'No applications yet' : 'No applications match'}
        emptyMessage={
          apps.length === 0
            ? 'Applications you have an account in will appear here.'
            : 'Try a different search term.'
        }
      />
    ) : tab === 'entitlements' ? (
      <DataTable<MyEntitlement>
        layout="fixed"
        columns={entColumns}
        rows={shownEnts}
        fillHeight
        selectable
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        highlightSelectedRows={false}
        selectionToolbar={bulkBar}
        emptyTitle={ents.length === 0 ? 'No entitlements yet' : 'No entitlements match'}
        emptyMessage={
          ents.length === 0 ? 'Entitlements granted to you will appear here.' : 'Try a different search term.'
        }
      />
    ) : tab === 'technical' ? (
      <DataTable<MyRole>
        layout="fixed"
        columns={roleColumns(<LaptopOutlined sx={{ fontSize: 18 }} />)}
        rows={shownTech}
        fillHeight
        selectable
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        highlightSelectedRows={false}
        selectionToolbar={bulkBar}
        emptyTitle={techRoles.length === 0 ? 'No technical roles yet' : 'No technical roles match'}
        emptyMessage={
          techRoles.length === 0
            ? 'Technical roles assigned to you will appear here.'
            : 'Try a different search term.'
        }
      />
    ) : (
      <DataTable<MyRole>
        layout="fixed"
        columns={roleColumns(<BusinessOutlined sx={{ fontSize: 18 }} />)}
        rows={shownBiz}
        fillHeight
        selectable
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        highlightSelectedRows={false}
        selectionToolbar={bulkBar}
        emptyTitle={bizRoles.length === 0 ? 'No business roles yet' : 'No business roles match'}
        emptyMessage={
          bizRoles.length === 0
            ? 'Business roles assigned to you will appear here.'
            : 'Try a different search term.'
        }
      />
    );

  // The three kinds that aren't live yet render a "coming soon" panel instead of a table.
  const comingSoon: Partial<Record<AssetTab, { icon: React.ReactNode; title: string; message: string }>> = {
    applications: {
      icon: <AppsOutlined sx={{ fontSize: 26 }} />,
      title: 'Applications',
      message: 'The applications you have an account in will appear here.',
    },
    technical: {
      icon: <LaptopOutlined sx={{ fontSize: 26 }} />,
      title: 'Technical roles',
      message: 'The technical roles assigned to you will appear here.',
    },
    business: {
      icon: <BusinessOutlined sx={{ fontSize: 26 }} />,
      title: 'Business roles',
      message: 'The business roles assigned to you will appear here.',
    },
  };
  const soon = comingSoon[tab];

  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0">
        <h1 className="text-h2 tracking-tight text-text-primary">My Assets</h1>
        <p className="mt-1 text-body text-text-secondary">Applications, entitlements, and roles assigned to you.</p>
      </div>

      <div className="mb-4 mt-5 shrink-0">
        <Tabs
          aria-label="My assets"
          value={tab}
          onChange={(v) => switchTab(v as AssetTab)}
          items={[
            // Only Entitlements carries a count; the others are not live yet.
            { value: 'applications', label: 'Applications' },
            { value: 'entitlements', label: 'Entitlements', count: ents.length },
            { value: 'technical', label: 'Technical Role' },
            { value: 'business', label: 'Business Role' },
          ]}
        />
      </div>

      {soon ? (
        <ComingSoon icon={soon.icon} title={soon.title} message={soon.message} />
      ) : (
        <>
          {/* Search the current tab, and request more of that kind. Request is a stub. */}
          <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
            <div className="w-full sm:w-[280px]">
              <Input
                size="sm"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={TAB_META[tab].search}
                aria-label={TAB_META[tab].search}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
            <div className="ml-auto">
              <Button startIcon={<AddOutlined />} onClick={requestNew}>
                {TAB_META[tab].request}
              </Button>
            </div>
          </div>

          {/* Selection and its docked strip are DataTable's own; the bulk action is the
              strip's selectionToolbar. */}
          <div className="flex min-h-0 flex-1 flex-col">{activeTable}</div>
        </>
      )}

      <ExtendAccessDrawer
        open={extendItems !== null}
        items={extendItems ?? []}
        onClose={() => setExtendItems(null)}
        onSubmitted={() => setSelectedIds([])}
      />
    </div>
  );
}

/** Placeholder for a kind of asset that isn't live yet. */
function ComingSoon({ icon, title, message }: { icon: React.ReactNode; title: string; message: string }) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center">
      <div className="flex max-w-sm flex-col items-center rounded-xl border border-dashed border-border bg-subtle px-8 py-12 text-center">
        <span className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-surface text-icon-subtle" aria-hidden>
          {icon}
        </span>
        <p className="text-body-strong text-text-primary">{title} · coming soon</p>
        <p className="mt-1 text-body-sm text-text-secondary">{message}</p>
      </div>
    </div>
  );
}

export default MyAssetsScreen;
