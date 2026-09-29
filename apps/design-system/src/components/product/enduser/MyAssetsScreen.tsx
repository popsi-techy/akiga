'use client';

import * as React from 'react';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import LaptopOutlined from '@mui/icons-material/LaptopOutlined';
import BusinessOutlined from '@mui/icons-material/BusinessOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import UpdateOutlined from '@mui/icons-material/UpdateOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import { Button, DataTable, Input, Menu, Tabs, useToast, type Column } from '@ds/components';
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
  const [tab, setTab] = React.useState<AssetTab>('applications');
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

  // Extending access is a stub for now — one row or a bulk selection, same toast.
  const extend = (n: number) =>
    toast.info(`Extending access for ${n} ${n === 1 ? 'item' : 'items'} isn’t available in this prototype yet.`);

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
          {r.accessTill ? formatDate(r.accessTill) : 'No expiry'}
        </span>
      ),
    };
  }
  function actionsCol<T extends { id: string; name: string }>(): Column<T> {
    return {
      id: 'actions',
      header: '',
      width: 60,
      align: 'right',
      render: (r) => (
        <Menu
          ariaLabel={`Actions for ${r.name}`}
          items={[
            { label: 'Extend access', icon: <UpdateOutlined sx={{ fontSize: 18 }} />, onClick: () => extend(1) },
          ]}
        />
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

  // Selection spans the visible rows of the active tab; the bar docks over the table.
  const visibleRows =
    tab === 'applications' ? shownApps : tab === 'entitlements' ? shownEnts : tab === 'technical' ? shownTech : shownBiz;
  const visibleIds = visibleRows.map((r) => r.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
  const showSelectionBar = selectedIds.length > 0;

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
        emptyTitle={bizRoles.length === 0 ? 'No business roles yet' : 'No business roles match'}
        emptyMessage={
          bizRoles.length === 0
            ? 'Business roles assigned to you will appear here.'
            : 'Try a different search term.'
        }
      />
    );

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
            { value: 'applications', label: 'Applications', count: apps.length },
            { value: 'entitlements', label: 'Entitlements', count: ents.length },
            { value: 'technical', label: 'Technical Role', count: techRoles.length },
            { value: 'business', label: 'Business Role', count: bizRoles.length },
          ]}
        />
      </div>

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

      <div className="relative flex min-h-0 flex-1 flex-col">
        {showSelectionBar ? (
          // Selection docks a bar over the table — the same pattern the access
          // certification review uses — with the table's own border stripped so the
          // bar and rows read as one object.
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border-strong">
            <div
              role="region"
              aria-label={`${selectedIds.length} selected`}
              className="flex shrink-0 items-center gap-2 border-b border-border bg-surface px-4 py-2"
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <p className="shrink-0 text-body-sm" role="status">
                  <span className="text-body-medium tabular-nums text-text-primary">{selectedIds.length} selected</span>
                  {visibleIds.length > 0 && (
                    <>
                      {' '}
                      <button
                        type="button"
                        onClick={() => (allVisibleSelected ? setSelectedIds([]) : setSelectedIds(visibleIds))}
                        className="text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                      >
                        ({allVisibleSelected ? 'Clear all' : `Select all ${visibleIds.length}`})
                      </button>
                    </>
                  )}
                </p>
                <span className="hidden h-4 w-px shrink-0 bg-border sm:block" aria-hidden />
                <Button
                  size="sm"
                  variant="secondary"
                  startIcon={<UpdateOutlined />}
                  onClick={() => extend(selectedIds.length)}
                >
                  Extend access
                </Button>
              </div>
              <button
                type="button"
                aria-label="Clear selection"
                onClick={() => setSelectedIds([])}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-sm text-icon hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
              >
                <CloseOutlined sx={{ fontSize: 18 }} aria-hidden />
              </button>
            </div>
            <div className="min-h-0 flex-1 [&>div]:flex [&>div]:h-full [&>div]:min-h-0 [&>div]:flex-col [&>div>div]:min-h-0 [&>div>div]:flex-1 [&>div>div]:rounded-none [&>div>div]:border-0">
              {activeTable}
            </div>
          </div>
        ) : (
          <div className="min-h-0 flex-1">{activeTable}</div>
        )}
      </div>
    </div>
  );
}

export default MyAssetsScreen;
