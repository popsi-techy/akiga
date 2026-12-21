'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import GppMaybeOutlined from '@mui/icons-material/GppMaybeOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import {
  AppIcon,
  Button,
  DataTable,
  EmptyState,
  Input,
  NavList,
  StatusChip,
  Tooltip,
  type Column,
} from '@ds/components';
import { TableSelectDrawer } from '@/components/product/automation/TableSelectDrawer';
import { EntityAvatar, RiskScoreChip } from '@/components/product/directory';
import type { AccessRequest, AccessRequestItem } from '@/data/access-request-types';
import { requestItems, updateAccessRequest } from '@/data/access-requests';
import {
  listCataloguedApplications,
  listEntitlementRows,
  listTechnicalRoleRows,
  type ApplicationRow,
  type EntitlementRow,
  type RoleRow,
} from '@/data/directory';
import { currentAccessOf, requestSodConflicts } from '@/data/request-sod';
import { formatDate } from '@/lib/datetime';
import { DurationControl, DurationLabel, RequestKindChip, extensionItem } from './requestItemParts';
import { RequestSodViolations, RowViolationChip, suggestSodRemovals } from './RequestSodViolations';
import { EntitlementNameWithInfo } from '@/components/product/sod/AccessDetails';
import { requestTypeCopy } from './requestTypeCopy';
import { ApplicationAvatar, ApplicationCell, appTypeOf } from '@/components/product/directory/appResources';
import { EntityCatalogDrawer } from '@/components/product/automation/EntityCatalogDrawer';

function persist(request: AccessRequest, items: AccessRequestItem[], applicationIds: string[]) {
  return updateAccessRequest(request.id, {
    items,
    applicationIds,
    itemName: items[0]?.entitlementName ?? '',
    appId: items[0]?.applicationId,
    appName: items[0]?.applicationName,
  });
}

export function SelectItemsStep({
  request,
  onChange,
  layout = 'table',
}: {
  request: AccessRequest;
  onChange: (next: AccessRequest) => void;
  /**
   * `split` (V2, entitlement requests): applications on the left, that application's entitlements on
   * the right, and the Add Entitlements drawer with its own application list.
   */
  layout?: 'table' | 'split';
}) {
  if (request.type === 'application' || request.type === 'role') {
    return <CatalogItemsStep request={request} onChange={onChange} />;
  }

  const items = requestItems(request);
  const [catalogOpen, setCatalogOpen] = React.useState(false);
  const [entQuery, setEntQuery] = React.useState('');
  const current = React.useMemo(() => currentAccessOf(request.requestedForId), [request.requestedForId]);
  const heldById = React.useMemo(() => new Map(current.map((e) => [e.id, e])), [current]);
  const conflicts = requestSodConflicts(request, current);
  const inConflict = new Set(conflicts.flatMap((c) => c.access.map((a) => a.itemId)));

  // Changing who the request is for changes what is new and what is held, so picks that no longer fit go.
  React.useEffect(() => {
    const fits = items.filter((i) => Boolean(i.extendsFrom) === heldById.has(i.entitlementId));
    if (fits.length === items.length) return;
    const updated = persist(request, fits, [...new Set(fits.map((i) => i.applicationId))]);
    if (updated) onChange(updated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heldById]);

  // One table of everything requested, new and extended, across applications.
  const q = entQuery.trim().toLowerCase();
  const visibleEnts = q
    ? items.filter((i) => `${i.entitlementName} ${i.applicationName ?? ''} ${i.description ?? ''}`.toLowerCase().includes(q))
    : items;

  const rowsById = React.useMemo(() => new Map(listEntitlementRows().map((e) => [e.id, e])), []);
  /** An item as it stands before the drawer's changes: already in the request, held (an extension), or new. */
  const baseItem = (id: string): AccessRequestItem | null => {
    const kept = items.find((i) => i.entitlementId === id);
    if (kept) return kept;
    const held = heldById.get(id);
    if (held) return extensionItem(held);
    const row = rowsById.get(id);
    return row ? toItem(row) : null;
  };

  // How long each picked item lasts is set in the drawer, beside the pick; Cancel drops it.
  const [draft, setDraft] = React.useState<Record<string, Partial<AccessRequestItem>>>({});
  React.useEffect(() => {
    if (catalogOpen) setDraft({});
  }, [catalogOpen]);
  const durationColumn = {
    header: 'Access Duration',
    width: 184,
    render: (id: string, pick: () => void) => {
      const base = baseItem(id);
      if (!base) return null;
      return (
        <DurationControl
          item={{ ...base, ...draft[id] }}
          onChange={(patch) => {
            setDraft((d) => ({ ...d, [id]: { ...d[id], ...patch } }));
            pick();
          }}
        />
      );
    },
  };

  /** The drawer's picks become the item list, with the durations set there; apps follow. */
  const applyCatalog = (picked: { id: string }[]) => {
    const next = picked
      .map((p) => {
        const base = baseItem(p.id);
        return base ? { ...base, ...draft[p.id] } : null;
      })
      .filter((i): i is AccessRequestItem => i !== null);
    const nextAppIds = [...new Set(next.map((i) => i.applicationId))];
    const updated = persist(request, next, nextAppIds);
    if (updated) onChange(updated);
    setCatalogOpen(false);
  };

  const removeEntitlements = (ids: string[]) => {
    const next = items.filter((i) => !ids.includes(i.entitlementId));
    const updated = persist(request, next, [...new Set(next.map((i) => i.applicationId))]);
    if (updated) onChange(updated);
    setPicked((p) => p.filter((id) => !ids.includes(id)));
  };
  const removeEntitlement = (entitlementId: string) => removeEntitlements([entitlementId]);
  const [picked, setPicked] = React.useState<string[]>([]);
  const suggested = conflicts.length > 0 ? suggestSodRemovals(request, current) : [];
  const [violationFor, setViolationFor] = React.useState<string | null>(null);
  const split = layout === 'split';
  // V2: which application's entitlements the right pane shows ('all' for every application).
  const [appFocus, setAppFocus] = React.useState('all');
  // Which application the drawer opens on: the pane's + always opens all of them.
  const [catalogApp, setCatalogApp] = React.useState<string | undefined>(undefined);
  const [appQuery, setAppQuery] = React.useState('');
  const requestApps = React.useMemo(() => {
    const byId = new Map<string, { id: string; name: string; count: number; conflict: boolean }>();
    for (const i of items) {
      const a = byId.get(i.applicationId) ?? { id: i.applicationId, name: i.applicationName ?? i.applicationId, count: 0, conflict: false };
      a.count += 1;
      if (inConflict.has(i.entitlementId)) a.conflict = true;
      byId.set(i.applicationId, a);
    }
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, conflicts]);
  // Removing an application's last item leaves nothing to show for it: back to All Applications.
  React.useEffect(() => {
    if (appFocus !== 'all' && !requestApps.some((a) => a.id === appFocus)) setAppFocus('all');
  }, [appFocus, requestApps]);
  const focusedApp = appFocus === 'all' ? undefined : requestApps.find((a) => a.id === appFocus);

  if (items.length === 0) {
    return (
      // The DS empty state (ADR-0067), centred in the step.
      <div className="grid h-full place-items-center">
        <EmptyState
          size="md"
          icon={<ShieldOutlined />}
          title="No Entitlements Selected"
          description="Add the entitlements you need, or extend access you already have."
          action={
            <Button variant="secondary" startIcon={<AddOutlined />} onClick={() => setCatalogOpen(true)}>
              Add Entitlements
            </Button>
          }
        />
        <EntityCatalogDrawer
          open={catalogOpen}
          onClose={() => setCatalogOpen(false)}
          selected={[]}
          onApply={applyCatalog}
          current={current}
          selectedColumn={durationColumn}
          appPane={split}
        />
      </div>
    );
  }

  const columns: Column<AccessRequestItem & { id: string }>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      sortable: true,
      wrap: true,
      value: (r) => r.entitlementName,
      render: (r) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <EntityAvatar kind="entitlement" name={r.entitlementName} />
          <EntitlementNameWithInfo
            id={r.entitlementId}
            name={r.entitlementName}
            appId={r.applicationId}
            appName={r.applicationName ?? ''}
            description={r.description}
            risk={r.risk}
          >
            {inConflict.has(r.entitlementId) && (
              <RowViolationChip name={r.entitlementName} onOpen={() => setViolationFor(r.entitlementId)} />
            )}
          </EntitlementNameWithInfo>
        </div>
      ),
    },
    // In the split layout one application is chosen on the left, so its rows need no Application column.
    ...(split && appFocus !== 'all'
      ? []
      : [
          {
            id: 'application',
            header: 'Application',
            sortable: true,
            value: (r: AccessRequestItem) => r.applicationName ?? '',
            render: (r: AccessRequestItem) =>
              r.applicationId ? <ApplicationCell id={r.applicationId} name={r.applicationName ?? ''} /> : null,
          },
        ]),
    {
      id: 'request',
      header: 'Request',
      sortable: true,
      value: (r) => (r.extendsFrom ? 'Extension' : 'New Access'),
      render: (r) => <RequestKindChip item={r} />,
    },
    {
      id: 'duration',
      header: 'Access Duration',
      render: (r) => <DurationLabel item={r} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 88,
      render: (r) => (
        <Tooltip title={`Remove ${r.entitlementName}`}>
          <button
            type="button"
            aria-label={`Remove ${r.entitlementName}`}
            onClick={(e) => {
              e.stopPropagation();
              removeEntitlement(r.entitlementId);
            }}
            className="rounded-md p-1 text-icon-subtle transition-colors hover:bg-[var(--ds-color-status-danger-subtle)] hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            <DeleteOutline sx={{ fontSize: 18 }} />
          </button>
        </Tooltip>
      ),
    },
  ];


  // The split table has fixed widths (ADR-0056): the entitlement column takes the rest and truncates.
  // Its Application column shows under All Applications only; one chosen application needs none.
  // Beside the list the table is narrower: fixed widths for the short columns, the name takes the rest.
  const SPLIT_WIDTHS: Record<string, number> = { application: 160, request: 124, duration: 136, actions: 64 };
  const splitColumns: Column<AccessRequestItem & { id: string }>[] = columns.map((c) =>
    c.id === 'name'
      ? {
          ...c,
          // The violation sits beside the name on one line, its label giving way to an ellipsis (ⓘ kept,
          // full label on hover) when the column is tight. Only when not even a short chip fits does it
          // wrap under the name, so it is never hidden or drawn over the next column.
          render: (r) => (
            <div className="flex min-w-0 items-center gap-2.5">
              <EntityAvatar kind="entitlement" name={r.entitlementName} />
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <span className="flex min-w-0 max-w-full">
                  <EntitlementNameWithInfo
                    id={r.entitlementId}
                    name={r.entitlementName}
                    appId={r.applicationId}
                    appName={r.applicationName ?? ''}
                    description={r.description}
                    risk={r.risk}
                  />
                </span>
                {inConflict.has(r.entitlementId) && (
                  <span className="flex min-w-0 max-w-full shrink-0 grow basis-[96px]">
                    <RowViolationChip truncate name={r.entitlementName} onOpen={() => setViolationFor(r.entitlementId)} />
                  </span>
                )}
              </div>
            </div>
          ),
        }
      : { ...c, width: c.width ?? SPLIT_WIDTHS[c.id] },
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      {/* Above both panes: the two sides of a conflict can sit in different applications. */}
      {conflicts.length > 0 && (
        <div className="shrink-0">
          {/* The suggested fix sits in the banner and selects its rows in the table below. */}
          <RequestSodViolations
            conflicts={conflicts}
            onRemove={removeEntitlements}
            removals={suggested}
            // The suggested rows can sit in several applications: show them all so every selection is in view.
            onSelectRemovals={(ids) => {
              setAppFocus('all');
              setPicked(ids);
            }}
            focusItemId={violationFor}
            onFocusItem={setViolationFor}
          />
        </div>
      )}
      {split ? (
        // V2: applications on the left, the chosen application's entitlements on the right.
        <section className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 gap-4">
            <div className="flex w-[280px] shrink-0 flex-col">
            <nav aria-label="Applications in this request" className="flex min-h-0 flex-1 flex-col rounded-lg border border-border bg-surface">
              <h2 className="shrink-0 px-3 pt-3 text-body-sm-strong text-text-primary">Applications</h2>
              {/* Search over a subtle rule, as the drawer's application list and ReviewShell's side list. The add
                  beside it opens the drawer on all applications. */}
              <div className="flex shrink-0 items-center gap-2 border-b border-border-subtle p-2">
                <div className="min-w-0 flex-1">
                  <Input
                    size="sm"
                    placeholder="Search applications"
                    value={appQuery}
                    onChange={(e) => setAppQuery(e.target.value)}
                    startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                  />
                </div>
                <Tooltip title="Add Entitlements">
                  <Button
                    variant="secondary"
                    size="sm"
                    iconOnly
                    aria-label="Add Entitlements From Any Application"
                    onClick={() => {
                      setCatalogApp('all');
                      setCatalogOpen(true);
                    }}
                  >
                    <AddOutlined sx={{ fontSize: 18 }} />
                  </Button>
                </Tooltip>
              </div>
              <div className="ds-scroll min-h-0 flex-1 overflow-y-auto p-2">
              <NavList
                ariaLabel="Applications"
                value={appFocus}
                onChange={setAppFocus}
                items={[
                  { id: 'all', label: 'All Applications', icon: <AppsOutlined sx={{ fontSize: 18 }} />, count: items.length },
                  ...requestApps
                    .filter((a) => !appQuery.trim() || a.name.toLowerCase().includes(appQuery.trim().toLowerCase()))
                    .map((a) => ({
                    id: a.id,
                    label: (
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate">{a.name}</span>
                        {a.conflict && (
                          <Tooltip title="Has SoD Policy Violations">
                            <GppMaybeOutlined
                              aria-label="Has SoD policy violations"
                              sx={{ fontSize: 16 }}
                              className="shrink-0 text-[var(--ds-color-status-danger-fg)]"
                            />
                          </Tooltip>
                        )}
                      </span>
                    ),
                    icon: <AppIcon app={a.name} logoFrom={appTypeOf(a.id)} size={18} variant="plain" />,
                    count: a.count,
                  })),
                ]}
              />
              </div>
            </nav>
            </div>
            <div className="flex min-w-0 flex-1 flex-col">
              {/* What the table shows: the application chosen on the left, or all of them. Its top lines up
                  with the top of the applications card. */}
              <h2 className="mb-3 flex shrink-0 items-center gap-2 text-body-sm-strong text-text-primary">
                {focusedApp ? (
                  <AppIcon app={focusedApp.name} logoFrom={appTypeOf(focusedApp.id)} size={16} variant="plain" />
                ) : (
                  <ShieldOutlined sx={{ fontSize: 16 }} className="text-icon" />
                )}
                <span className="min-w-0 truncate">
                  {focusedApp ? `Selected ${focusedApp.name} Entitlements` : 'All Selected Entitlements'}
                </span>
              </h2>
              {/* Add sits with the search of the pane it fills; the drawer opens on the application chosen here. */}
              <div className="mb-3 flex shrink-0 items-center gap-2">
                <div className="w-full max-w-xs">
                  <Input
                    placeholder="Search by name e.g. Sales User"
                    value={entQuery}
                    onChange={(e) => setEntQuery(e.target.value)}
                    size="sm"
                  />
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="ml-auto"
                  startIcon={<AddOutlined />}
                  onClick={() => {
                    setCatalogApp(undefined);
                    setCatalogOpen(true);
                  }}
                >
                  Add Entitlements
                </Button>
              </div>
              <div className="min-h-0 flex-1">
                <DataTable<AccessRequestItem & { id: string }>
                  columns={splitColumns}
                  rows={visibleEnts
                    .filter((r) => appFocus === 'all' || r.applicationId === appFocus)
                    .map((r) => ({ ...r, id: r.entitlementId }))}
                  fillHeight
                  selectable
                  selectedIds={picked}
                  onSelectionChange={setPicked}
                  selectionToolbar={
                    <Button variant="tertiary" size="sm" startIcon={<DeleteOutline />} onClick={() => removeEntitlements(picked)}>
                      Remove
                    </Button>
                  }
                  emptyTitle="No Matches"
                  emptyMessage="Try a different name."
                />
              </div>
            </div>
          </div>
        </section>
      ) : (
      /* One table of the whole request: search and Add sit with it, as on the preview. */
      <section className="flex min-h-0 flex-1 flex-col">
        <h2 className="mb-3 shrink-0 text-h5 text-text-primary">Requested Entitlements ({items.length})</h2>
        <div className="mb-3 flex shrink-0 items-center gap-2">
          <div className="w-full max-w-xs">
            <Input
              placeholder="Search by name e.g. Sales User"
              value={entQuery}
              onChange={(e) => setEntQuery(e.target.value)}
              size="sm"
            />
          </div>
          <Button variant="secondary" size="sm" className="ml-auto" startIcon={<AddOutlined />} onClick={() => setCatalogOpen(true)}>
            Add Entitlements
          </Button>
        </div>
        <div className="min-h-0 flex-1">
          <DataTable<AccessRequestItem & { id: string }>
            layout="auto"
            columns={columns}
            rows={visibleEnts.map((r) => ({ ...r, id: r.entitlementId }))}
            fillHeight
            selectable
            selectedIds={picked}
            onSelectionChange={setPicked}
            selectionToolbar={
              <Button variant="tertiary" size="sm" startIcon={<DeleteOutline />} onClick={() => removeEntitlements(picked)}>
                Remove
              </Button>
            }
            emptyTitle="No Matches"
            emptyMessage="Try a different name."
          />
        </div>
      </section>
      )}

      {/* One drawer for all of it: new access by application, and extending what is held. */}
      <EntityCatalogDrawer
        open={catalogOpen}
        onClose={() => setCatalogOpen(false)}
        selected={items.map((i) => ({ id: i.entitlementId, name: i.entitlementName, appName: i.applicationName }))}
        onApply={applyCatalog}
        current={current}
        selectedColumn={durationColumn}
        appPane={split}
        initialApp={catalogApp ?? appFocus}
      />
    </div>
  );
}

function CatalogItemsStep({
  request,
  onChange,
}: {
  request: AccessRequest;
  onChange: (next: AccessRequest) => void;
}) {
  const copy = requestTypeCopy(request.type);
  const items = requestItems(request);
  const [drawer, setDrawer] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const catalogApps = React.useMemo(() => listCataloguedApplications(), []);
  const catalogRoles = React.useMemo(() => listTechnicalRoleRows(), []);
  const isApp = request.type === 'application';
  const current = React.useMemo(() => currentAccessOf(request.requestedForId), [request.requestedForId]);
  const conflicts = requestSodConflicts(request, current);
  const inConflict = new Set(conflicts.flatMap((c) => c.access.map((x) => x.itemId)));
  const [picked, setPicked] = React.useState<string[]>([]);
  const suggested = conflicts.length > 0 ? suggestSodRemovals(request, current) : [];
  const [violationFor, setViolationFor] = React.useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const visible = q
    ? items.filter(
        (i) =>
          i.entitlementName.toLowerCase().includes(q) || (i.description ?? '').toLowerCase().includes(q),
      )
    : items;

  const apply = (ids: string[]) => {
    const nextItems = isApp
      ? catalogApps.filter((a) => ids.includes(a.id)).map(appToItem)
      : catalogRoles.filter((r) => ids.includes(r.id)).map(roleToItem);
    const updated = persist(
      request,
      nextItems,
      isApp ? nextItems.map((i) => i.applicationId) : [],
    );
    if (updated) onChange(updated);
    setDrawer(false);
  };

  const removeMany = (ids: string[]) => {
    const nextItems = items.filter((i) => !ids.includes(i.entitlementId));
    const updated = persist(request, nextItems, isApp ? nextItems.map((i) => i.applicationId) : []);
    if (updated) onChange(updated);
    setPicked((p) => p.filter((id) => !ids.includes(id)));
  };
  const remove = (id: string) => {
    const nextItems = items.filter((i) => i.entitlementId !== id);
    const updated = persist(
      request,
      nextItems,
      isApp ? nextItems.map((i) => i.applicationId) : [],
    );
    if (updated) onChange(updated);
  };

  const setDuration = (id: string, patch: Partial<AccessRequestItem>) => {
    const updated = persist(
      request,
      items.map((i) => (i.entitlementId === id ? { ...i, ...patch } : i)),
      isApp ? items.map((i) => i.applicationId) : [],
    );
    if (updated) onChange(updated);
  };

  const columns: Column<AccessRequestItem & { id: string }>[] = [
    {
      id: 'name',
      header: copy.nameHeader,
      sortable: true,
      wrap: true,
      value: (r) => r.entitlementName,
      render: (r) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <EntityAvatar kind={copy.avatarKind} name={r.entitlementName} />
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-body-sm-strong text-text-primary">{r.entitlementName}</span>
              {inConflict.has(r.entitlementId) && (
                <RowViolationChip name={r.entitlementName} onOpen={() => setViolationFor(r.entitlementId)} />
              )}
            </div>
            {(r.extendsFrom || r.description) && (
              <div className="truncate text-caption text-text-secondary">
                {r.extendsFrom ? `Extends access ending ${formatDate(r.extendsFrom)}` : r.description}
              </div>
            )}
          </div>
        </div>
      ),
    },
    {
      id: 'risk',
      header: 'Risk',
      sortable: true,
      value: (r) => r.risk ?? 0,
      render: (r) => (r.risk != null ? <RiskScoreChip score={r.risk} /> : <span className="text-text-secondary">—</span>),
    },
    {
      id: 'duration',
      header: 'Access Duration',
      render: (r) => <DurationControl item={r} onChange={(patch) => setDuration(r.entitlementId, patch)} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 88,
      render: (r) => (
        <Tooltip title={`Remove ${r.entitlementName}`}>
          <button
            type="button"
            aria-label={`Remove ${r.entitlementName}`}
            onClick={(e) => {
              e.stopPropagation();
              remove(r.entitlementId);
            }}
            className="rounded-md p-1 text-icon-subtle transition-colors hover:bg-[var(--ds-color-status-danger-subtle)] hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            <DeleteOutline sx={{ fontSize: 18 }} />
          </button>
        </Tooltip>
      ),
    },
  ];

  const picker = (
    <TableSelectDrawer
      open={drawer}
      onClose={() => setDrawer(false)}
      title={copy.drawerTitle}
      icon={isApp ? <AppsOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} /> : <BadgeOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
      subtitle={copy.drawerSubtitle}
      nameHeader={copy.nameHeader}
      entity={copy.entity}
      entityPlural={copy.plural}
      renderAvatar={
        isApp
          ? (r) => <ApplicationAvatar id={r.id} name={r.name} />
          : (r) => <EntityAvatar kind="technical-role" name={r.name} />
      }
      selectedIds={items.map((i) => i.entitlementId)}
      rows={
        isApp
          ? catalogApps.map((a) => ({ id: a.id, name: a.name, description: a.description }))
          : catalogRoles.map((r) => ({ id: r.id, name: r.name, description: r.description, risk: r.risk }))
      }
      showRisk={!isApp}
      onApply={apply}
    />
  );

  if (items.length === 0) {
    return (
      // The DS empty state (ADR-0067), centred in the step.
      <div className="grid h-full place-items-center">
        <EmptyState
          size="md"
          icon={isApp ? <AppsOutlined /> : <BadgeOutlined />}
          title={copy.emptyTitle}
          description={copy.emptyMessage}
          action={
            <Button variant="secondary" startIcon={<AddOutlined />} onClick={() => setDrawer(true)}>
              {copy.addLabel}
            </Button>
          }
        />
        {picker}
      </div>
    );
  }

  return (
    // No box around the table: DataTable carries its own frame (ADR-0054).
    <div className="flex h-full min-h-0 flex-col gap-3">
      {conflicts.length > 0 && (
        <div className="shrink-0">
          <RequestSodViolations
            conflicts={conflicts}
            onRemove={removeMany}
            removals={suggested}
            onSelectRemovals={setPicked}
            focusItemId={violationFor}
            onFocusItem={setViolationFor}
          />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="truncate text-h5 text-text-primary">
          Selected {copy.pluralTitle} ({items.length})
        </h2>
        <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2">
          <div className="w-full max-w-xs">
            <Input
              placeholder={copy.searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              size="sm"
            />
          </div>
          <Button variant="secondary" size="sm" startIcon={<AddOutlined />} onClick={() => setDrawer(true)}>
            {copy.addLabel}
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        <DataTable<AccessRequestItem & { id: string }>
          layout="auto"
          columns={columns}
          rows={visible.map((r) => ({ ...r, id: r.entitlementId }))}
          fillHeight
          selectable
          selectedIds={picked}
          onSelectionChange={setPicked}
          selectionToolbar={
            <Button variant="tertiary" size="sm" startIcon={<DeleteOutline />} onClick={() => removeMany(picked)}>
              Remove
            </Button>
          }
          emptyTitle={copy.emptyTitle}
          emptyMessage={copy.emptyMessage}
          emptyAction={
            <Button variant="secondary" startIcon={<AddOutlined />} onClick={() => setDrawer(true)}>
              {copy.addLabel}
            </Button>
          }
        />
      </div>
      {picker}
    </div>
  );
}

function appToItem(a: ApplicationRow): AccessRequestItem {
  return {
    entitlementId: a.id,
    entitlementName: a.name,
    applicationId: a.id,
    applicationName: a.name,
    description: a.description,
    accessDurationKind: 'permanent',
  };
}

function roleToItem(r: RoleRow): AccessRequestItem {
  return {
    entitlementId: r.id,
    entitlementName: r.name,
    applicationId: '',
    applicationName: '',
    description: r.description,
    risk: r.risk,
    accessDurationKind: 'permanent',
  };
}

function toItem(e: EntitlementRow): AccessRequestItem {
  return {
    entitlementId: e.id,
    entitlementName: e.name,
    applicationId: e.applicationId,
    applicationName: e.applicationName,
    description: e.description,
    risk: e.risk,
    accessDurationKind: 'permanent',
  };
}
