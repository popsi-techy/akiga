'use client';

import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import {
  Card,
  DataTable,
  DatePicker,
  FacetFilterBar,
  Input,
  SegmentedControl,
  SelectionPanel,
  type Column,
  type FilterGroup,
  type FilterSelection,
} from '@ds/components';
import { EntityAvatar, RiskScoreChip } from '@/components/product/directory';
import { ApplicationCell, ApplicationIcon, applicationFilterOption } from '@/components/product/directory/appResources';
import { validUntilNote } from '@/components/product/certifications/ReviewParts';
import type { AccessRequest, AccessRequestItem } from '@/data/access-request-types';
import { CURRENT_END_USER, requestItems } from '@/data/access-requests';
import { listCataloguedApplications, listEntitlementRows, type EntitlementRow } from '@/data/directory';
import { CURRENT_USER_ID, myEntitlements, type MyEntitlement } from '@/data/my-assets';
import { formatDate } from '@/lib/datetime';
import { durationPatch, persist, toItem, tomorrow } from './SelectItemsStep';

/**
 * Step 2 of Entitlement V2, a demo (PDR-0008): every entitlement on the left, what was picked on the
 * right under its application. Picks stay when a search or filter hides their rows, because the panel
 * reads from the request and not from the table. The application filter only narrows the list; it does
 * not choose the application the request is for, so one request can hold several.
 *
 * Two tabs, one selection: New Access lists what the person does not have, Extend Current Access lists what
 * they have, to extend. One request can hold both.
 */
export function SelectEntitlementsSplitStep({
  request,
  onChange,
}: {
  request: AccessRequest;
  onChange: (next: AccessRequest) => void;
}) {
  const items = requestItems(request);
  const [query, setQuery] = React.useState('');
  const [filters, setFilters] = React.useState<FilterSelection>({});

  const [tab, setTab] = React.useState<'new' | 'current'>('new');

  // The signed-in end user's assets sit under their directory identity.
  const personId = request.requestedForId === CURRENT_END_USER.id ? CURRENT_USER_ID : request.requestedForId;
  // Access that has ended is not current, so it can be requested again.
  const current = React.useMemo(() => myEntitlements(personId).filter((e) => !e.accessTill || Date.parse(e.accessTill) > Date.now()), [personId]);
  const catalog = React.useMemo(() => {
    const offered = new Set(listCataloguedApplications().map((a) => a.id));
    const held = new Set(current.map((e) => e.id));
    return listEntitlementRows().filter((e) => offered.has(e.applicationId) && !held.has(e.id));
  }, [current]);
  const byId = React.useMemo(() => new Map(catalog.map((e) => [e.id, e])), [catalog]);
  const heldById = React.useMemo(() => new Map(current.map((e) => [e.id, e])), [current]);

  /** A row as a new request item: new access, or an extension of what the person has. */
  const itemFor = (id: string): AccessRequestItem | null => {
    const held = heldById.get(id);
    if (held) return held.accessTill ? extensionItem(held) : null;
    const row = byId.get(id);
    return row ? toItem(row) : null;
  };

  const save = (next: AccessRequestItem[]) => {
    const updated = persist(request, next, [...new Set(next.map((i) => i.applicationId))]);
    if (updated) onChange(updated);
  };
  /** The table reports every selected id. Kept items keep their duration; new ones go last. */
  const select = (ids: string[]) => {
    const had = new Set(items.map((i) => i.entitlementId));
    const added = ids.filter((id) => !had.has(id)).flatMap((id) => itemFor(id) ?? []);
    save([...items.filter((i) => ids.includes(i.entitlementId)), ...added]);
  };

  /** Setting a duration on a row that is not selected yet also selects it, so the choice is never lost. */
  const setDuration = (id: string, patch: Partial<AccessRequestItem>) => {
    if (items.some((i) => i.entitlementId === id)) {
      save(items.map((i) => (i.entitlementId === id ? { ...i, ...patch } : i)));
    } else {
      const item = itemFor(id);
      if (item) save([...items, { ...item, ...patch }]);
    }
  };

  // Changing who the request is for changes what is new and what is held, so picks that no longer fit go.
  React.useEffect(() => {
    const fits = items.filter((i) => Boolean(i.extendsFrom) === heldById.has(i.entitlementId));
    if (fits.length !== items.length) save(fits);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heldById]);
  const itemById = new Map(items.map((i) => [i.entitlementId, i]));

  const q = query.trim().toLowerCase();
  const matches = catalog.filter((e) => !q || [e.name, e.description, e.applicationName].some((v) => v?.toLowerCase().includes(q)));
  const picked = filters.application ?? [];
  const rows = matches.filter((e) => picked.length === 0 || picked.includes(e.applicationId));
  const heldMatches = current.filter((e) => !q || [e.name, e.application].some((v) => v.toLowerCase().includes(q)));
  const heldRows = heldMatches.filter((e) => picked.length === 0 || picked.includes(e.applicationId));
  // The filter offers the applications of the open tab.
  const onNew = tab === 'new';
  const tabApps: [string, string][] = onNew ? catalog.map((e) => [e.applicationId, e.applicationName]) : current.map((e) => [e.applicationId, e.application]);
  const tabMatches: { applicationId: string }[] = onNew ? matches : heldMatches;

  const facets: FilterGroup[] = [
    {
      id: 'application',
      label: 'Application',
      options: [...new Map(tabApps)]
        .sort((a, b) => a[1].localeCompare(b[1]))
        .map(([id, name]) => ({ ...applicationFilterOption(id, name, id), count: tabMatches.filter((e) => e.applicationId === id).length })),
    },
  ];

  const columns: Column<EntitlementRow>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      sortable: true,
      // Every column has a width, so a narrow table scrolls rather than cutting names short.
      width: 174,
      value: (r) => r.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <EntityAvatar kind="entitlement" name={r.name} />
          <span className="min-w-0">
            <span className="block truncate text-body-sm-medium text-text-primary" title={r.name}>
              {r.name}
            </span>
            {r.description ? (
              <span className="block truncate text-caption text-text-secondary" title={r.description}>
                {r.description}
              </span>
            ) : null}
          </span>
        </span>
      ),
    },
    {
      id: 'application',
      header: 'Application',
      sortable: true,
      width: 180,
      value: (r) => r.applicationName,
      render: (r) => <ApplicationCell id={r.applicationId} name={r.applicationName} />,
    },
    { id: 'risk', header: 'Risk Score', sortable: true, width: 126, value: (r) => r.risk, render: (r) => <RiskScoreChip score={r.risk} /> },
    {
      id: 'duration',
      header: 'Access Duration',
      width: 158,
      // The same value as in the selection on the right: changing one changes the other.
      render: (r) => <DurationControl item={itemById.get(r.id) ?? toItem(r)} onChange={(patch) => setDuration(r.id, patch)} />,
    },
  ];

  const heldColumns: Column<MyEntitlement>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      sortable: true,
      width: 174,
      value: (r) => r.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <EntityAvatar kind="entitlement" name={r.name} />
          <span className="min-w-0 truncate text-body-sm-medium text-text-primary" title={r.name}>
            {r.name}
          </span>
        </span>
      ),
    },
    {
      id: 'application',
      header: 'Application',
      sortable: true,
      width: 180,
      value: (r) => r.application,
      render: (r) => <ApplicationCell id={r.applicationId} name={r.application} />,
    },
    {
      id: 'ends',
      header: 'Current End',
      sortable: true,
      width: 126,
      // Permanent sorts last: the access that ends soonest is the one to extend.
      value: (r) => r.accessTill ?? '9999',
      render: (r) => <span className="text-text-secondary">{r.accessTill ? formatDate(r.accessTill) : 'Permanent'}</span>,
    },
    {
      id: 'extend',
      header: 'Extend Until',
      width: 158,
      render: (r) =>
        r.accessTill ? (
          <DurationControl item={itemById.get(r.id) ?? extensionItem(r)} onChange={(patch) => setDuration(r.id, patch)} />
        ) : (
          <span className="text-text-tertiary">—</span>
        ),
    },
  ];

  const groups = [...new Map(items.map((i) => [i.applicationId, i.applicationName]))].map(([id, name]) => ({
    id,
    label: name,
    icon: <ApplicationIcon id={id} name={name} />,
  }));

  return (
    // Side by side from `lg`; narrower, the selection goes under the table.
    <div className="flex h-full min-h-0 flex-col gap-4 max-lg:h-auto lg:flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 max-lg:h-[520px] max-lg:flex-none">
        <div className="shrink-0">
          <SegmentedControl<'new' | 'current'>
            variant="view"
            ariaLabel="Access to request"
            value={tab}
            onChange={(v) => {
              setTab(v);
              setFilters({});
            }}
            options={[
              { value: 'new', label: 'New Access' },
              { value: 'current', label: 'Extend Current Access', count: current.length },
            ]}
          />
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <div className="w-full max-w-sm">
            <Input
              aria-label="Search entitlements"
              placeholder="Search by name e.g. Journal Post"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
            />
          </div>
          <FacetFilterBar ariaLabel="Filter entitlements" facets={facets} value={filters} onChange={setFilters} />
        </div>
        <div className="min-h-0 flex-1">
          {onNew ? (
            <DataTable<EntitlementRow>
              key="new"
              columns={columns}
              rows={rows}
              fillHeight
              selectable
              selectionStrip={false}
              selectedIds={items.map((i) => i.entitlementId)}
              onSelectionChange={select}
              emptyTitle="No Matching Entitlements"
              emptyMessage="Nothing matches this search or filter. Entitlements already held are under Extend Current Access."
            />
          ) : (
            <DataTable<MyEntitlement>
              key="current"
              columns={heldColumns}
              rows={heldRows}
              fillHeight
              selectable
              selectionStrip={false}
              rowSelectDisabledReason={(r) => (r.accessTill ? undefined : 'This access is permanent, so there is nothing to extend.')}
              selectedIds={items.map((i) => i.entitlementId)}
              onSelectionChange={select}
              emptyTitle={current.length === 0 ? 'No Current Access' : 'No Matching Entitlements'}
              emptyMessage={
                current.length === 0
                  ? `${request.requestedForName} has no entitlements to extend.`
                  : 'Nothing matches this search or filter. Clear them to see all current access.'
              }
            />
          )}
        </div>
      </div>

      <aside
        aria-label="Selected entitlements"
        className="w-full shrink-0 max-lg:h-[420px] lg:w-[340px]"
      >
        {/* The body takes the card's height, so the picks scroll inside it. */}
        <Card padding="sm" className="h-full [&>div]:h-full">
        <SelectionPanel
          title="Selected Entitlements"
          groups={groups}
          items={items.map((i) => ({
            id: i.entitlementId,
            groupId: i.applicationId,
            label: i.entitlementName,
            sublabel: i.extendsFrom ? `Current access ends ${formatDate(i.extendsFrom)}` : undefined,
            control: (
              <div className="flex items-center gap-3">
                <span className="w-24 shrink-0 whitespace-nowrap text-caption text-text-secondary">{i.extendsFrom ? 'Extend Until' : 'Access Duration'}</span>
                <div className="min-w-0 flex-1">
                  <DurationControl item={i} onChange={(patch) => setDuration(i.entitlementId, patch)} />
                </div>
              </div>
            ),
          }))}
          onRemove={(id) => save(items.filter((i) => i.entitlementId !== id))}
          onRemoveGroup={(appId) => save(items.filter((i) => i.applicationId !== appId))}
          onClearAll={() => save([])}
          countLabel={(n) => `${n} from ${groups.length} ${groups.length === 1 ? 'application' : 'applications'}`}
          emptyTitle="No Entitlements Selected"
          emptyMessage="Select entitlements from the list. They appear here under their application."
        />
        </Card>
      </aside>
    </div>
  );
}

/** Access the person has, as an item that extends it. Starts permanent, like new access. */
function extensionItem(e: MyEntitlement): AccessRequestItem {
  return {
    entitlementId: e.id,
    entitlementName: e.name,
    applicationId: e.applicationId,
    applicationName: e.application,
    risk: e.risk,
    accessDurationKind: 'permanent',
    extendsFrom: e.accessTill ?? undefined,
  };
}

/** An extension cannot end before the access it extends: the day after it ends is the earliest. */
function earliest(item: AccessRequestItem) {
  if (!item.extendsFrom) return tomorrow();
  const next = new Date(Date.parse(item.extendsFrom) + 86_400_000).toISOString().slice(0, 10);
  return next > tomorrow() ? next : tomorrow();
}

/** The certification "Valid Until" control: a Permanent switch, or an end date and time. */
function DurationControl({ item, onChange }: { item: AccessRequestItem; onChange: (patch: Partial<AccessRequestItem>) => void }) {
  return (
    <DatePicker
      ariaLabel={`${item.extendsFrom ? 'Extend until' : 'Access duration'} for ${item.entitlementName}`}
      value={item.accessDurationUntil ?? ''}
      time={item.accessDurationUntilTime ?? ''}
      allowPermanent
      permanent={item.accessDurationKind === 'permanent'}
      timeNote={validUntilNote}
      min={earliest(item)}
      onChange={(day, time, permanent) => onChange(durationPatch(day, time, permanent))}
    />
  );
}
