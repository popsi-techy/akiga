'use client';

import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import { EntitlementNameWithInfo } from '@/components/product/sod/AccessDetails';
import { AppIcon, Drawer, EmptyState, Input, Button, Checkbox, DataTable, FilterPopover, NavList, SegmentedControl, SelectionPanel, Tooltip, type Column, type FilterGroup, type FilterSelection } from '@ds/components';
import type { EntitySelection } from '@/data/automation-types';
import { listApps } from '@/data/catalog';
import { EntityAvatar } from '@/components/product/directory';
import type { MyEntitlement } from '@/data/my-assets';
import { formatDate } from '@/lib/datetime';
import { ApplicationAvatar, ApplicationCell, ApplicationIcon, appTypeOf } from '@/components/product/directory/appResources';

type EntRow = { id: string; name: string; description: string; risk: number; appId: string; appName: string };

type DrawerTab = 'apps' | 'entitlements' | 'new' | 'current';

/**
 * Two-tab drawer: multi-select apps (cards), then their entitlements (table).
 *
 * For an access request, pass `current`, what the person already holds. The drawer then has two tables
 * instead: New Entitlements, every requestable entitlement across apps (what is already held is left out,
 * since asking for it again does nothing), and Extend Current Entitlements. One selection holds both (PDR-0016).
 *
 * `appPane` (request mode, V2) adds an application list on the left: pick one to narrow both tables to
 * it, with how many have been picked from each app beside its name. It replaces the Application filter.
 */
export function EntityCatalogDrawer({
  open,
  onClose,
  selected,
  onApply,
  current,
  selectedColumn,
  appPane = false,
  initialApp = 'all',
}: {
  open: boolean;
  onClose: () => void;
  selected: EntitySelection[];
  onApply: (entitlements: EntitySelection[]) => void;
  /** The access the person has today, to extend. Keep the array stable between renders. */
  current?: MyEntitlement[];
  /**
   * A column on every row of every table, pinned last, such as how long the access lasts, so it is
   * set where the access is picked. `pick` selects the row: setting a value on a row picks it.
   */
  selectedColumn?: { header: string; width?: number; render: (id: string, pick: () => void) => React.ReactNode };
  /** Request mode only: an application list on the left that narrows the tables (V2 layout). */
  appPane?: boolean;
  /** With `appPane`: the application to open on, such as the one chosen behind the drawer. */
  initialApp?: string;
}) {
  const apps = React.useMemo(() => {
    if (!current) return listApps();
    const held = new Set(current.map((e) => e.id));
    return listApps()
      .map((a) => ({ ...a, entitlements: a.entitlements.filter((e) => !held.has(e.id)) }))
      .filter((a) => a.entitlements.length > 0);
  }, [current]);
  // An access request picks entitlements directly from one table; there is no apps step.
  const requestMode = Boolean(current);
  const [tab, setTab] = React.useState<DrawerTab>(requestMode ? 'new' : 'apps');
  const [curSel, setCurSel] = React.useState<string[]>([]);
  const [curQuery, setCurQuery] = React.useState('');
  const [appSel, setAppSel] = React.useState<Set<string>>(new Set());
  const [entSel, setEntSel] = React.useState<string[]>([]);
  const [appQuery, setAppQuery] = React.useState('');
  const [entQuery, setEntQuery] = React.useState('');
  const [entFilters, setEntFilters] = React.useState<FilterSelection>({});
  const [curFilters, setCurFilters] = React.useState<FilterSelection>({});
  const withAppPane = appPane && Boolean(current);
  const [appFocus, setAppFocus] = React.useState('all');
  const [navQuery, setNavQuery] = React.useState('');

  React.useEffect(() => {
    if (!open) return;
    // Pre-select from the current config: select the entitlements and their apps.
    const entIds = selected.map((e) => e.id);
    const appIds = apps.filter((a) => a.entitlements.some((e) => entIds.includes(e.id))).map((a) => a.id);
    setEntSel(entIds.filter((id) => !current?.some((e) => e.id === id)));
    setCurSel(entIds.filter((id) => current?.some((e) => e.id === id)));
    setCurQuery('');
    setAppSel(new Set(requestMode ? [] : appIds));
    setTab(requestMode ? 'new' : 'apps');
    setAppQuery('');
    setEntQuery('');
    setAppFocus(initialApp);
    setNavQuery('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selected, apps, current, requestMode]);

  const toggleApp = (id: string) =>
    setAppSel((s) => {
      const n = new Set(s);
      if (n.has(id)) {
        n.delete(id);
        // drop entitlements that belonged to the de-selected app
        const gone = new Set(apps.find((a) => a.id === id)?.entitlements.map((e) => e.id));
        setEntSel((prev) => prev.filter((eid) => !gone.has(eid)));
      } else {
        n.add(id);
      }
      return n;
    });

  const entRows: EntRow[] = apps
    .filter((a) => requestMode || appSel.has(a.id))
    .flatMap((a) => a.entitlements.map((e) => ({ ...e, appId: a.id, appName: a.name })));
  const filteredApps = apps.filter((a) => a.name.toLowerCase().includes(appQuery.trim().toLowerCase()) || a.description.toLowerCase().includes(appQuery.trim().toLowerCase()));
  const q = entQuery.trim().toLowerCase();
  const entApps = entFilters.app ?? [];
  const filteredEnts = entRows
    .filter((e) => !withAppPane || appFocus === 'all' || e.appId === appFocus)
    .filter((e) => entApps.length === 0 || entApps.includes(e.appId))
    .filter((e) => e.name.toLowerCase().includes(q) || e.description.toLowerCase().includes(q) || e.appName.toLowerCase().includes(q));

  function pickedColumn<R extends { id: string }>(setPicked: React.Dispatch<React.SetStateAction<string[]>>): Column<R> {
    return {
      id: 'picked',
      header: selectedColumn!.header,
      width: selectedColumn!.width,
      render: (r) => selectedColumn!.render(r.id, () => setPicked((s) => (s.includes(r.id) ? s : [...s, r.id]))),
    };
  }

  const oneApp = withAppPane && appFocus !== 'all';
  // With one application chosen on the left, a tab with nothing in it for that application shows
  // an empty state on its own, never a search over an empty table.
  const focusName = oneApp ? apps.find((a) => a.id === appFocus)?.name : undefined;
  const nothingHeld = !(current ?? []).some((e) => !withAppPane || appFocus === 'all' || e.applicationId === appFocus);
  const nothingToRequest = !entRows.some((e) => !withAppPane || appFocus === 'all' || e.appId === appFocus);
  const tabEmpty = (tab === 'current' && nothingHeld) || (tab === 'new' && nothingToRequest);
  const entColumns: Column<EntRow>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      sortable: true,
      value: (r) => r.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <EntityAvatar kind="entitlement" name={r.name} />
          <span className="min-w-0">
            <EntitlementNameWithInfo id={r.id} name={r.name} appId={r.appId} appName={r.appName} description={r.description} risk={r.risk} insideControl />
          </span>
        </span>
      ),
    },
    // With one application chosen on the left, every row is that application: no column for it.
    ...(oneApp ? [] : [{ id: 'app', header: 'Application', sortable: true, value: (r: EntRow) => r.appName, render: (r: EntRow) => <ApplicationCell id={r.appId} name={r.appName} /> }]),
    ...(selectedColumn ? [pickedColumn<EntRow>(setEntSel)] : []),
  ];

  // Held access carries no description of its own; the catalog's entitlement has it.
  const descriptionOf = React.useMemo(
    () => new Map(listApps().flatMap((a) => a.entitlements.map((e) => [e.id, e.description] as const))),
    [],
  );
  const cq = curQuery.trim().toLowerCase();
  // What ends soonest is what to extend first; permanent access goes last.
  const curApps = curFilters.app ?? [];
  const currentRows = (current ?? [])
    .filter((e) => !withAppPane || appFocus === 'all' || e.applicationId === appFocus)
    .filter((e) => curApps.length === 0 || curApps.includes(e.applicationId))
    .filter((e) => `${e.name} ${e.application}`.toLowerCase().includes(cq))
    .sort((a, b) => (a.accessTill ?? '9999').localeCompare(b.accessTill ?? '9999'));
  const currentColumns: Column<MyEntitlement>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      sortable: true,
      value: (r) => r.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <EntityAvatar kind="entitlement" name={r.name} />
          <span className="min-w-0">
          <EntitlementNameWithInfo
            id={r.id}
            name={r.name}
            appId={r.applicationId}
            appName={r.application}
            description={descriptionOf.get(r.id)}
            risk={r.risk}
            insideControl
          />
          </span>
        </span>
      ),
    },
    ...(oneApp
      ? []
      : [{ id: 'app', header: 'Application', width: 164, sortable: true, value: (r: MyEntitlement) => r.application, render: (r: MyEntitlement) => <ApplicationCell id={r.applicationId} name={r.application} /> }]),
    { id: 'ends', header: 'Currently Ends', width: 152, sortable: true, value: (r) => r.accessTill ?? '9999', render: (r) => (r.accessTill ? formatDate(r.accessTill) : 'Permanent') },
    ...(selectedColumn ? [pickedColumn<MyEntitlement>(setCurSel)] : []),
  ];

  /**
   * Picks with no row here, such as a request item that is not in the catalog. They count, show in the
   * panel and are kept on Save, so the table's count and Save's always agree and nothing is dropped.
   */
  const entRowIds = new Set(entRows.map((e) => e.id));
  const outside = selected.filter((e) => entSel.includes(e.id) && !entRowIds.has(e.id));

  // The name leads: an application name in front of it pushed the entitlement out of a narrow panel.
  // Each row is two lines (name, application), so its mark is 28px, as in IdentityCell.
  const selectedItems = [
    ...apps
      .filter((a) => appSel.has(a.id))
      .map((a) => ({
        id: a.id,
        icon: <ApplicationIcon id={a.id} name={a.name} size={28} />,
        label: a.name,
        sublabel: 'Baseline access',
      })),
    ...entRows
      .filter((e) => entSel.includes(e.id))
      .map((e) => ({
        id: e.id,
        icon: <ApplicationIcon id={e.appId} name={e.appName} size={28} />,
        label: e.name,
        sublabel: e.appName,
        groupId: 'new',
      })),
    ...outside.map((e) => ({
      id: e.id,
      icon: <ApplicationIcon name={e.appName ?? e.name} size={28} />,
      label: e.name,
      sublabel: e.appName,
      groupId: 'new',
    })),
    ...(current ?? [])
      .filter((e) => curSel.includes(e.id))
      .map((e) => ({
        id: e.id,
        icon: <ApplicationIcon id={e.applicationId} name={e.application} size={28} />,
        label: e.name,
        // In an access request the part it sits in says it is an extension.
        sublabel: requestMode ? e.application : `Extension · ${e.application}`,
        groupId: 'current',
      })),
  ];

  const removeSelected = (id: string) => {
    if (appSel.has(id)) toggleApp(id);
    else {
      setEntSel((prev) => prev.filter((x) => x !== id));
      setCurSel((prev) => prev.filter((x) => x !== id));
    }
  };
  const clearSelected = () => {
    setAppSel(new Set());
    setEntSel([]);
    setCurSel([]);
  };
  const selectedCountLabel = () => {
    const appsN = appSel.size;
    const entsN = entSel.length;
    const parts: string[] = [];
    if (appsN > 0) parts.push(`${appsN} app${appsN === 1 ? '' : 's'}`);
    if (entsN > 0) parts.push(`${entsN} entitlement${entsN === 1 ? '' : 's'}`);
    if (curSel.length > 0) parts.push(`${curSel.length} ${curSel.length === 1 ? 'extension' : 'extensions'}`);
    return parts.length ? `${parts.join(', ')} selected` : '0 selected';
  };

  /**
   * What Add actually writes. An app chip is baseline access — every entitlement
   * on that app — unless the reader has already picked a subset on the Entitlements
   * tab. Add used to look only at `entSel`, so a panel full of "baseline access"
   * still left the button dead.
   */
  const toApply = (): EntitySelection[] => {
    const byId = new Map<string, EntitySelection>();
    for (const app of apps.filter((a) => appSel.has(a.id))) {
      const picked = app.entitlements.filter((e) => entSel.includes(e.id));
      const ents = picked.length > 0 ? picked : app.entitlements;
      for (const e of ents) {
        byId.set(e.id, { id: e.id, name: e.name, appName: app.name });
      }
    }
    for (const e of entRows.filter((row) => entSel.includes(row.id))) {
      if (!byId.has(e.id)) byId.set(e.id, { id: e.id, name: e.name, appName: e.appName });
    }
    for (const e of outside) if (!byId.has(e.id)) byId.set(e.id, e);
    for (const e of (current ?? []).filter((x) => curSel.includes(x.id))) byId.set(e.id, { id: e.id, name: e.name, appName: e.application });
    return [...byId.values()];
  };
  const applying = toApply();


  // The application list (V2): every app with something to request or extend, and how many are picked
  // from each so far, so the left pane doubles as a tally of the selection.
  const navApps = React.useMemo(() => {
    const byId = new Map<string, string>();
    for (const a of apps) byId.set(a.id, a.name);
    for (const e of current ?? []) if (!byId.has(e.applicationId)) byId.set(e.applicationId, e.application);
    return [...byId].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [apps, current]);
  const appOfPick = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const a of apps) for (const e of a.entitlements) m.set(e.id, a.id);
    for (const e of current ?? []) m.set(e.id, e.applicationId);
    return m;
  }, [apps, current]);
  const pickedIn = (appId: string) => [...entSel, ...curSel].filter((id) => appOfPick.get(id) === appId).length;
  const nq = navQuery.trim().toLowerCase();
  const navItems = [
    {
      id: 'all',
      label: 'All Applications',
      icon: <AppsOutlined sx={{ fontSize: 18 }} />,
      count: entSel.length + curSel.length || undefined,
    },
    ...navApps
      .filter((a) => !nq || a.name.toLowerCase().includes(nq))
      .map((a) => ({
        id: a.id,
        label: <span className="block truncate">{a.name}</span>,
        // The bare logo, as in a filter option: a small tile rounds off to a circle.
        icon: <AppIcon app={a.name} logoFrom={appTypeOf(a.id)} size={18} variant="plain" />,
        count: pickedIn(a.id) || undefined,
      })),
  ];

  const appCount = appSel.size;
  const tabs: { value: DrawerTab; label: string; count?: number }[] = requestMode
    ? [
        { value: 'new', label: 'New Entitlements', count: entSel.length || undefined },
        { value: 'current', label: 'Extend Current Entitlements', count: curSel.length || undefined },
      ]
    : [
        { value: 'apps', label: 'Apps', count: appCount || undefined },
        { value: 'entitlements', label: 'Entitlements', count: entSel.length || undefined },
      ];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={requestMode ? 'Add Entitlements' : 'Add Apps & Entitlements'}
      subtitle={current ? 'Request new access, or extend what is already held.' : 'Pick apps, then choose their entitlements.'}
      icon={<AppsOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
      width={requestMode && selectedColumn ? (withAppPane ? 1320 : 1080) : 860}
      disablePadding
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button disabled={applying.length === 0} onClick={() => { onApply(applying); onClose(); }}>{current ? 'Save' : 'Add'} {applying.length ? `(${applying.length})` : ''}</Button>
        </>
      }
    >
      <div className="flex h-full">
        {withAppPane && (
          // Applications first (V2): the left pane narrows both tables; the count is what is picked there.
          <div className="flex w-[248px] shrink-0 flex-col border-r border-border py-5">
            {/* A subtle rule under the search, as on the review's side list (ReviewShell). */}
            <div className="shrink-0 border-b border-border-subtle px-4 pb-3">
              <p className="mb-2 text-body-sm-strong text-text-primary">Applications</p>
              <Input
                size="sm"
                placeholder="Search applications"
                value={navQuery}
                onChange={(e) => setNavQuery(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
            <div className="ds-scroll min-h-0 flex-1 overflow-y-auto px-4 pt-3">
              <NavList ariaLabel="Applications" items={navItems} value={appFocus} onChange={setAppFocus} />
            </div>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col px-6 py-5">
          <div className="mb-3 flex shrink-0 flex-col gap-3">
            {/* An access request needs no note: the two tab names say what each table is for. */}
            {!requestMode && (
            <div
              role="note"
              className="flex items-start gap-2.5 rounded-lg border border-[var(--ds-color-status-info-border)] bg-[var(--ds-color-status-info-subtle)] px-3 py-2.5"
            >
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--ds-color-status-info-solid)] text-white">
                <InfoOutlined sx={{ fontSize: 14 }} aria-hidden />
              </span>
              <p className="min-w-0 text-body-sm text-[var(--ds-color-status-info-fg)]">
                {tab === 'current'
                  ? 'Select access to keep for longer. You set the new end date after you save.'
                  : tab === 'new'
                    ? 'Select the entitlements to request. Access already held is under Extend Current Entitlements.'
                    : 'Select apps to get baseline access, then open “Entitlements” to add more entitlements.'}
              </p>
            </div>
            )}
            {/* The Design System's segmented control: the selected choice in the inverse (navy) fill. */}
            <SegmentedControl
              variant="compact"
              ariaLabel="What to add"
              value={tab}
              onChange={setTab}
              options={tabs}
            />
            {!tabEmpty && (
            <div className="w-full">
              {tab === 'apps' ? (
                <Input placeholder="Search by name e.g. Salesforce" value={appQuery} onChange={(e) => setAppQuery(e.target.value)} startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />} />
              ) : tab === 'current' ? (
                <div className="flex items-center gap-2">
                  <div className="w-[400px] min-w-0 max-w-full">
                    <Input placeholder="Search by name e.g. Journal Post" value={curQuery} onChange={(e) => setCurQuery(e.target.value)} startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />} />
                  </div>
                  {!withAppPane && (
                    <FilterPopover groups={appFilter((current ?? []).map((e) => ({ id: e.applicationId, name: e.application })))} value={curFilters} onApply={setCurFilters} />
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="w-[400px] min-w-0 max-w-full">
                    <Input placeholder="Search by name e.g. Journal Post" value={entQuery} onChange={(e) => setEntQuery(e.target.value)} startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />} />
                  </div>
                  {!withAppPane && (
                    <FilterPopover groups={appFilter(entRows.map((e) => ({ id: e.appId, name: e.appName })))} value={entFilters} onApply={setEntFilters} />
                  )}
                </div>
              )}
            </div>
            )}
          </div>

          {tab === 'apps' ? (
            <div className="ds-scroll -mx-1 grid min-h-0 flex-1 grid-cols-2 content-start gap-3 overflow-y-auto px-1">
              {filteredApps.map((a) => {
                const on = appSel.has(a.id);
                const entCount = a.entitlements.length;
                return (
                  <div
                    key={a.id}
                    role="checkbox"
                    aria-checked={on}
                    tabIndex={0}
                    onClick={() => toggleApp(a.id)}
                    onKeyDown={(e) => {
                      if (e.key === ' ' || e.key === 'Enter') {
                        e.preventDefault();
                        toggleApp(a.id);
                      }
                    }}
                    className={[
                      'flex cursor-pointer flex-col gap-2 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
                      on ? 'border-brand bg-surface' : 'border-border bg-surface hover:border-border-strong',
                    ].join(' ')}
                  >
                    <div className="flex items-center gap-2.5">
                      {/* The vendor logo, and the app type under the name, as on the application pages. */}
                      <ApplicationAvatar id={a.id} name={a.name} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-body-sm-strong text-text-primary">{a.name}</span>
                        {appTypeOf(a.id) && (
                          <span className="block truncate text-caption text-text-secondary">{appTypeOf(a.id)}</span>
                        )}
                      </span>
                      {/* The card itself is the control — box only, no nested input. */}
                      <Checkbox checked={on} presentational />
                    </div>
                    <p className="truncate text-caption leading-5 text-text-secondary">{a.description}</p>
                    <Tooltip title={on ? 'View Entitlements' : 'Select this app first to view its entitlements'}>
                      <span
                        role={on ? 'link' : undefined}
                        tabIndex={on ? 0 : undefined}
                        aria-label={
                          on
                            ? `View ${entCount} entitlement${entCount === 1 ? '' : 's'}`
                            : `${entCount} entitlement${entCount === 1 ? '' : 's'}. Select this app first to view them.`
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          if (on) setTab('entitlements');
                        }}
                        onKeyDown={(e) => {
                          if (!on) return;
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            e.stopPropagation();
                            setTab('entitlements');
                          }
                        }}
                        className={[
                          'self-start rounded-pill px-2 py-0.5 text-caption-strong transition-colors',
                          on
                            ? 'cursor-pointer bg-[var(--ds-color-status-info-subtle)] text-[var(--ds-color-status-info-fg)] hover:bg-brand-subtle hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle'
                            : 'cursor-default bg-subtle text-text-tertiary',
                        ].join(' ')}
                      >
                        {entCount} entitlement{entCount === 1 ? '' : 's'}
                      </span>
                    </Tooltip>
                  </div>
                );
              })}
            </div>
          ) : tabEmpty ? (
            <div className="grid flex-1 place-items-center">
              <EmptyState
                size="md"
                icon={<ShieldOutlined />}
                title={tab === 'current' ? 'No Entitlements to Extend' : 'No Entitlements to Request'}
                description={
                  tab === 'current'
                    ? focusName
                      ? `You do not hold any entitlements in ${focusName} yet. Request them under New Entitlements.`
                      : 'You do not hold any entitlements yet. Request them under New Entitlements.'
                    : focusName
                      ? `${focusName} has no entitlements that can be requested.`
                      : 'There are no entitlements that can be requested.'
                }
              />
            </div>
          ) : tab === 'current' ? (
            <div className="min-h-0 flex-1">
              <DataTable<MyEntitlement>
                columns={currentColumns}
                rows={currentRows}
                selectable
                selectionStrip={false}
                stickyLastColumn={Boolean(selectedColumn)}
                rowSelectDisabledReason={(r) => (r.accessTill ? undefined : 'This access is permanent, so there is nothing to extend.')}
                selectedIds={curSel}
                onSelectionChange={setCurSel}
                fillHeight
                defaultRowsPerPage={25}
                emptyTitle={current?.length ? 'No Matching Entitlements' : 'No Current Access'}
                emptyMessage={current?.length ? 'Try a different search.' : 'There are no entitlements to extend.'}
              />
            </div>
          ) : tab === 'entitlements' && appSel.size === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-subtle text-icon"><AppsOutlined sx={{ fontSize: 24 }} /></span>
              <div className="text-body-strong text-text-primary">Select Apps First</div>
              <p className="max-w-[240px] text-caption leading-5 text-text-secondary">Choose one or more apps on the apps tab to see their entitlements here.</p>
            </div>
          ) : (
            <div className="min-h-0 flex-1">
              <DataTable<EntRow>
                layout="auto"
                columns={entColumns}
                rows={filteredEnts}
                selectable
                selectedIds={entSel}
                onSelectionChange={setEntSel}
                stickyLastColumn={Boolean(selectedColumn)}
                fillHeight
                defaultRowsPerPage={25}
                emptyTitle="No Entitlements"
                emptyMessage="No entitlements match your search."
              />
            </div>
          )}
        </div>

        <div className="w-[280px] shrink-0 border-l border-border px-6 py-5">
          <SelectionPanel
            title="Selected"
            items={selectedItems}
            {...(requestMode
              ? {
                  split: true,
                  groups: [
                    { id: 'new', label: 'New Entitlements' },
                    { id: 'current', label: 'Extensions' },
                  ],
                  onRemoveGroup: (id: string) => (id === 'new' ? setEntSel([]) : setCurSel([])),
                }
              : {})}
            onRemove={removeSelected}
            onClearAll={clearSelected}
            countLabel={() => selectedCountLabel()}
            emptyTitle="Nothing Selected Yet"
            emptyMessage={requestMode ? 'Select entitlements and they will appear here.' : 'Select apps and entitlements and they will appear here.'}
          />
        </div>
      </div>
    </Drawer>
  );
}

export default EntityCatalogDrawer;

/** The Application filter: each application the rows come from, once, by name. */
function appFilter(apps: { id: string; name: string }[]): FilterGroup[] {
  const byId = new Map(apps.map((a) => [a.id, a.name]));
  return [
    {
      id: 'app',
      label: 'Application',
      searchPlaceholder: 'Search applications',
      options: [...byId].sort((a, b) => a[1].localeCompare(b[1])).map(([id, label]) => ({ id, label, icon: <ApplicationIcon id={id} name={label} /> })),
    },
  ];
}
