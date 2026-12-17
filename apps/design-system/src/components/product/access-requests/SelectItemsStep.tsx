'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import {
  Button,
  DataTable,
  DatePicker,
  EmptyState,
  Input,
  Menu,
  Tooltip,
  type Column,
} from '@ds/components';
import { TableSelectDrawer } from '@/components/product/automation/TableSelectDrawer';
import { EntityAvatar, RiskScoreChip } from '@/components/product/directory';
import type { AccessRequest, AccessRequestItem } from '@/data/access-request-types';
import { requestApplicationIds, requestItems, updateAccessRequest } from '@/data/access-requests';
import {
  listCataloguedApplications,
  listEntitlementRows,
  listTechnicalRoleRows,
  type ApplicationRow,
  type EntitlementRow,
  type RoleRow,
} from '@/data/directory';
import { requestTypeCopy } from './requestTypeCopy';
import { ApplicationAvatar } from '@/components/product/directory/appResources';
import { validUntilNote } from '@/components/product/certifications/ReviewParts';
import { EntityCatalogDrawer } from '@/components/product/automation/EntityCatalogDrawer';

export function persist(request: AccessRequest, items: AccessRequestItem[], applicationIds: string[]) {
  return updateAccessRequest(request.id, {
    items,
    applicationIds,
    itemName: items[0]?.entitlementName ?? '',
    appId: items[0]?.applicationId,
    appName: items[0]?.applicationName,
  });
}

/** Tomorrow, `YYYY-MM-DD`: the earliest temporary access can end. */
export function tomorrow() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** What the duration control saved, as item fields: Permanent clears the end date. */
export function durationPatch(day: string, time: string | undefined, permanent: boolean | undefined): Partial<AccessRequestItem> {
  return permanent
    ? { accessDurationKind: 'permanent', accessDurationUntil: undefined, accessDurationUntilTime: undefined }
    : { accessDurationKind: 'temporary', accessDurationUntil: day, accessDurationUntilTime: time };
}

export function SelectItemsStep({
  request,
  onChange,
}: {
  request: AccessRequest;
  onChange: (next: AccessRequest) => void;
}) {
  if (request.type === 'application' || request.type === 'role') {
    return <CatalogItemsStep request={request} onChange={onChange} />;
  }

  const items = requestItems(request);
  const appIds = requestApplicationIds(request);
  const apps = React.useMemo(
    () => listCataloguedApplications().filter((a) => appIds.includes(a.id)),
    [appIds],
  );
  const [selectedAppId, setSelectedAppId] = React.useState<string | null>(appIds[0] ?? null);
  const [catalogOpen, setCatalogOpen] = React.useState(false);
  const [entQuery, setEntQuery] = React.useState('');

  React.useEffect(() => {
    if (selectedAppId && appIds.includes(selectedAppId)) return;
    setSelectedAppId(appIds[0] ?? null);
  }, [appIds, selectedAppId]);

  const selectedApp = apps.find((a) => a.id === selectedAppId) ?? null;
  const appEntitlements = items.filter((i) => i.applicationId === selectedAppId);
  const q = entQuery.trim().toLowerCase();
  const visibleEnts = q
    ? appEntitlements.filter(
        (i) =>
          i.entitlementName.toLowerCase().includes(q) || (i.description ?? '').toLowerCase().includes(q),
      )
    : appEntitlements;

  /** The drawer's picks become the item list: kept items keep their duration; apps follow. */
  const applyCatalog = (picked: { id: string }[]) => {
    const rows = new Map(listEntitlementRows().map((e) => [e.id, e]));
    const current = new Map(items.map((i) => [i.entitlementId, i]));
    const next = picked
      .map((p) => current.get(p.id) ?? (rows.get(p.id) ? toItem(rows.get(p.id)!) : null))
      .filter((i): i is AccessRequestItem => i !== null);
    const nextAppIds = [...new Set(next.map((i) => i.applicationId))];
    const updated = persist(request, next, nextAppIds);
    if (updated) {
      onChange(updated);
      if (!selectedAppId || !nextAppIds.includes(selectedAppId)) setSelectedAppId(nextAppIds[0] ?? null);
    }
    setCatalogOpen(false);
  };

  const removeApp = (appId: string) => {
    const updated = persist(
      request,
      items.filter((i) => i.applicationId !== appId),
      appIds.filter((id) => id !== appId),
    );
    if (updated) onChange(updated);
  };

  const removeEntitlement = (entitlementId: string) => {
    const updated = persist(
      request,
      items.filter((i) => i.entitlementId !== entitlementId),
      appIds,
    );
    if (updated) onChange(updated);
  };

  const setDuration = (entitlementId: string, day: string, time: string | undefined, permanent: boolean | undefined) => {
    const updated = persist(
      request,
      items.map((i) => (i.entitlementId === entitlementId ? { ...i, ...durationPatch(day, time, permanent) } : i)),
      appIds,
    );
    if (updated) onChange(updated);
  };

  if (apps.length === 0) {
    return (
      // The DS empty state (ADR-0067), centred in the step.
      <div className="grid h-full place-items-center">
        <EmptyState
          size="md"
          icon={<AppsOutlined />}
          title="No Applications Selected"
          description="Choose applications within which you want entitlements."
          action={
            <Button variant="secondary" startIcon={<AddOutlined />} onClick={() => setCatalogOpen(true)}>
              Add Applications
            </Button>
          }
        />
        <EntityCatalogDrawer
          open={catalogOpen}
          onClose={() => setCatalogOpen(false)}
          selected={[]}
          onApply={applyCatalog}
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
          <div className="min-w-0">
            <div className="truncate text-body-sm-strong text-text-primary">{r.entitlementName}</div>
            {r.description && (
              <div className="truncate text-caption text-text-secondary">{r.description}</div>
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
      render: (r) => (
        // The certification "Valid Until" control: a Permanent switch, or an end date and time.
        <DatePicker
          ariaLabel={`Access duration for ${r.entitlementName}`}
          value={r.accessDurationUntil ?? ''}
          time={r.accessDurationUntilTime ?? ''}
          allowPermanent
          permanent={r.accessDurationKind === 'permanent'}
          timeNote={validUntilNote}
          min={tomorrow()}
          onChange={(day, time, permanent) => setDuration(r.entitlementId, day, time, permanent)}
        />
      ),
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


  return (
    <div className="flex h-full min-h-0 gap-4">
      <section className="flex w-[280px] shrink-0 flex-col rounded-xl border border-border bg-surface">
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-h5 text-text-primary">Applications</h2>
          <Button variant="tertiary" size="sm" startIcon={<AddOutlined />} onClick={() => setCatalogOpen(true)}>
            Add
          </Button>
        </div>
        <ul className="ds-scroll min-h-0 flex-1 overflow-y-auto p-2">
          {apps.map((app) => {
            const selected = app.id === selectedAppId;
            return (
              <li key={app.id}>
                <div
                  className={[
                    'flex items-center gap-2 rounded-lg border px-2.5 py-2',
                    selected ? 'border-brand bg-surface' : 'border-transparent hover:bg-surface-hover',
                  ].join(' ')}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedAppId(app.id)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <EntityAvatar kind="application" name={app.name} appType={app.appType} />
                    <span className="min-w-0 truncate text-body-sm-medium text-text-primary">{app.name}</span>
                  </button>
                  <Menu
                    ariaLabel={`Actions for ${app.name}`}
                    items={[{ label: 'Remove', danger: true, onClick: () => removeApp(app.id) }]}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Boxed like the Applications list beside it, so the two panes read as a pair. */}
      <section className="flex min-w-0 flex-1 flex-col rounded-xl border border-border bg-surface">
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            {selectedApp && <EntityAvatar kind="application" name={selectedApp.name} appType={selectedApp.appType} />}
            <h2 className="truncate text-h5 text-text-primary">
              {selectedApp ? `Entitlements in ${selectedApp.name} (${appEntitlements.length})` : 'Selected Entitlements'}
            </h2>
          </div>
        </div>
        {/* Search and add sit with the table they act on, not in the pane's title row. */}
        <div className="flex min-h-0 flex-1 flex-col gap-3 p-3">
          <div className="flex items-center gap-2">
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
              onClick={() => setCatalogOpen(true)}
            >
              Add Entitlements
            </Button>
          </div>
          <div className="min-h-0 flex-1">
          <DataTable<AccessRequestItem & { id: string }>
            layout="auto"
            columns={columns}
            rows={visibleEnts.map((r) => ({ ...r, id: r.entitlementId }))}
            fillHeight
            emptyTitle="No Entitlements Selected"
            emptyMessage="Add entitlements from this application to include them in the request."
            emptyAction={
              <Button variant="secondary" startIcon={<AddOutlined />} onClick={() => setCatalogOpen(true)}>
                Add Entitlements
              </Button>
            }
          />
          </div>
        </div>
      </section>

      {/* One drawer for both: pick apps, then their entitlements — the goal is entitlements. */}
      <EntityCatalogDrawer
        open={catalogOpen}
        onClose={() => setCatalogOpen(false)}
        selected={items.map((i) => ({ id: i.entitlementId, name: i.entitlementName, appName: i.applicationName }))}
        onApply={applyCatalog}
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

  const remove = (id: string) => {
    const nextItems = items.filter((i) => i.entitlementId !== id);
    const updated = persist(
      request,
      nextItems,
      isApp ? nextItems.map((i) => i.applicationId) : [],
    );
    if (updated) onChange(updated);
  };

  const setDuration = (id: string, day: string, time: string | undefined, permanent: boolean | undefined) => {
    const updated = persist(
      request,
      items.map((i) => (i.entitlementId === id ? { ...i, ...durationPatch(day, time, permanent) } : i)),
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
            <div className="truncate text-body-sm-strong text-text-primary">{r.entitlementName}</div>
            {r.description && (
              <div className="truncate text-caption text-text-secondary">{r.description}</div>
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
      render: (r) => (
        // The certification "Valid Until" control: a Permanent switch, or an end date and time.
        <DatePicker
          ariaLabel={`Access duration for ${r.entitlementName}`}
          value={r.accessDurationUntil ?? ''}
          time={r.accessDurationUntilTime ?? ''}
          allowPermanent
          permanent={r.accessDurationKind === 'permanent'}
          timeNote={validUntilNote}
          min={tomorrow()}
          onChange={(day, time, permanent) => setDuration(r.entitlementId, day, time, permanent)}
        />
      ),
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

export function toItem(e: EntitlementRow): AccessRequestItem {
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
